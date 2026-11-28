// Portada: cifras y terrenos destacados salen de los datos reales (Supabase o demo).
function renderizarPreguntas(config) {
  const preguntas = Array.from({ length: 6 }, (_, i) => {
    const numero = i + 1;
    return {
      pregunta: String(config[`faq${numero}_pregunta`] || '').trim(),
      respuesta: String(config[`faq${numero}_respuesta`] || '').trim(),
    };
  }).filter(item => item.pregunta && item.respuesta);

  $('preguntasLista').innerHTML = preguntas.map(item =>
    `<details><summary>${esc(item.pregunta)}</summary><p>${esc(item.respuesta)}</p></details>`).join('');
  $('preguntas').hidden = preguntas.length === 0;
}

document.addEventListener('layout-listo', async () => {
  renderizarPreguntas(window.CFG);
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
