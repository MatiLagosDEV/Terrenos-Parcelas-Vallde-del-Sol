$('formContacto').addEventListener('submit', async e => {
  e.preventDefault();
  const caja = $('mensajeContacto');
  const nombre = $('nombre').value.trim();
  const contacto = $('contacto').value.trim();
  const texto = $('mensaje').value.trim();

  if (!nombre || !contacto || !texto) {
    caja.innerHTML = '<div class="mensaje error">Completa tu nombre, un email o teléfono y tu mensaje.</div>';
    return;
  }
  const boton = e.target.querySelector('button[type="submit"]');
  boton.disabled = true; boton.textContent = 'Enviando…';
  try {
    await Datos.crearMensaje(nombre, contacto, texto.slice(0, 2000), null);
    e.target.reset();
    caja.innerHTML = '<div class="mensaje ok">¡Gracias! Tu mensaje ya llegó al equipo.</div>';
  } catch (err) {
    caja.innerHTML = '<div class="mensaje error">No se pudo enviar. Inténtalo de nuevo o escríbenos por WhatsApp.</div>';
  } finally {
    boton.disabled = false; boton.textContent = 'Enviar mensaje';
  }
});
