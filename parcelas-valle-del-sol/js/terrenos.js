let TODOS = [];

async function cargar() {
  try {
    TODOS = await Datos.terrenos();
  } catch (e) {
    $('grid').innerHTML = '<p class="mensaje error">No se pudo cargar la lista. Recarga la página.</p>';
    return;
  }
  const cuenta = estado => TODOS.filter(t => t.estado === estado).length;
  $('resumen').innerHTML = `
    <span class="pildora"><b>${TODOS.length}</b> terrenos</span>
    <span class="pildora"><b>${cuenta('disponible')}</b> disponibles</span>
    <span class="pildora"><b>${cuenta('reservado')}</b> reservados</span>
    <span class="pildora"><b>${cuenta('vendido')}</b> vendidos</span>`;
  filtrar();
  abrirDesdeHash(TODOS);
}

const PRIORIDAD = { disponible: 0, reservado: 1, vendido: 2 };
const ORDENES = {
  recomendado: (a, b) => (PRIORIDAD[a.estado] - PRIORIDAD[b.estado]) || (a.precio_uf - b.precio_uf),
  'precio-asc': (a, b) => a.precio_uf - b.precio_uf,
  'precio-desc': (a, b) => b.precio_uf - a.precio_uf,
  'sup-desc': (a, b) => b.superficie_m2 - a.superficie_m2,
  'uf-ha': (a, b) => a.precio_uf / a.superficie_m2 - b.precio_uf / b.superficie_m2,
};

function filtrar() {
  const texto = $('buscador').value.trim().toLowerCase();
  const estado = $('filtroEstado').value;
  const lista = TODOS
    .filter(t => (!estado || t.estado === estado) &&
      (!texto || [t.nombre, t.codigo, t.ubicacion].some(v => (v || '').toLowerCase().includes(texto))))
    .sort(ORDENES[$('orden').value]);
  $('grid').innerHTML = lista.length ? lista.map(tarjetaTerreno).join('') : '<p class="vacio">Ningún terreno coincide con tu búsqueda.</p>';
}

['buscador', 'filtroEstado', 'orden'].forEach(id => {
  $(id).addEventListener('input', filtrar);
  $(id).addEventListener('change', filtrar);
});
activarTarjetas($('grid'), () => TODOS);
document.addEventListener('layout-listo', cargar);

// Si alguien pega un enlace con #lote-14 estando ya en la página, también se abre.
window.addEventListener('hashchange', () => abrirDesdeHash(TODOS));
