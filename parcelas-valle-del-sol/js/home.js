// Portada: cifras y terrenos destacados salen de los datos reales (Supabase o demo).
document.addEventListener('layout-listo', async () => {
  let lista = [];
  try { lista = await Datos.terrenos(); } catch (e) { /* se deja el estado de carga */ }

  const disponibles = lista.filter(t => t.estado === 'disponible');
  $('kDisponibles').textContent = disponibles.length;
  $('kDesde').textContent = disponibles.length ? formatoUF(Math.min(...disponibles.map(t => t.precio_uf))) : '—';
  $('kHectareas').textContent = hectareas(disponibles.reduce((s, t) => s + Number(t.superficie_m2), 0)) + ' ha';

  const destacados = (disponibles.length ? disponibles : lista).slice(0, 3);
  $('destacados').innerHTML = destacados.length
    ? destacados.map(tarjetaTerreno).join('')
    : '<p class="vacio">Pronto publicaremos nuevos terrenos.</p>';
  activarTarjetas($('destacados'), () => lista);
});
