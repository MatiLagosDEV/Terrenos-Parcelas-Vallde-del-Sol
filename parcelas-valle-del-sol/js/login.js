document.addEventListener('layout-listo', async () => {
  if (MODO_DEMO) $('pistaDemo').classList.remove('oculto');
  if (await Datos.haySesion()) window.location.href = 'admin.html';
});

$('formLogin').addEventListener('submit', async e => {
  e.preventDefault();
  const caja = $('mensajeLogin');
  const boton = e.target.querySelector('button[type="submit"]');
  boton.disabled = true; boton.textContent = 'Ingresando…';
  const resultado = await Datos.login($('email').value.trim(), $('password').value);
  if (!resultado.ok) {
    caja.innerHTML = `<div class="mensaje error">${esc(resultado.error)}</div>`;
    boton.disabled = false; boton.textContent = 'Ingresar';
    return;
  }
  window.location.href = 'admin.html';
});
