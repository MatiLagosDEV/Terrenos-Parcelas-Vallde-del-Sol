// Tarjetas de terreno + ventana de detalle (galería de fotos, datos y consulta).
// La usan la portada y la página de terrenos.


const FOTOS_EJEMPLO = [
  'linear-gradient(180deg,#0a2260 0%,#4a5fa0 32%,#f0cf6b 58%,#46512c 59%,#232d17 100%)',
  'linear-gradient(180deg,#9ab6e8 0%,#dfe8f7 50%,#6b8f4e 51%,#2f4a24 100%)',
  'linear-gradient(180deg,#1a2f78 0%,#e3bf55 70%,#3a4a28 71%,#1c2612 100%)',
  'linear-gradient(180deg,#bcd0ee 0%,#f3e7c4 55%,#8a9a54 56%,#4a5a2c 100%)',
];

const portada = t => (t.fotos && t.fotos[0]) ? `style="background-image:url('${esc(String(t.fotos[0]).replace(/'/g, '%27'))}')"` : '';
const slug = t => String(t.codigo || t.nombre || t.id).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function tarjetaTerreno(t) {
  const ha = t.superficie_m2 / 10000;
  const cantidad = (t.fotos || []).length;
  return `
  <article class="tarjeta ${t.estado === 'vendido' ? 'vendido' : ''}" data-id="${esc(t.id)}" tabindex="0" role="button"
           aria-label="Ver fotos y detalles de ${esc(t.nombre)}">
    <div class="tarjeta-foto ${cantidad ? '' : 'sin-foto'}" ${portada(t)}>
      <span class="estado estado-${esc(t.estado)}">${esc(ESTADOS[t.estado] || t.estado)}</span>
      ${cantidad ? `<span class="contador">${cantidad} foto${cantidad > 1 ? 's' : ''}</span>` : ''}
    </div>
    <div class="tarjeta-cuerpo">
      <div><span class="codigo">${esc(t.codigo)}</span><h3>${esc(t.nombre)}</h3></div>
      <div class="precio">${formatoUF(t.precio_uf)}<small>≈ ${aPesos(t.precio_uf, window.CFG.valor_uf)} CLP</small></div>
      <div class="datos">
        <div>Superficie<b>${hectareas(t.superficie_m2)} ha</b></div>
        <div>Valor por ha<b>${formatoUF(t.precio_uf / ha)}</b></div>
      </div>
      <span class="btn btn-oro">Ver fotos y detalles</span>
    </div>
  </article>`;
}

// ---------- Ventana de detalle ----------
let fotosActuales = [], posicion = 0, terrenoAbierto = null, inicioToque = null;

function montarModal() {
  if ($('modalTerreno')) return;
  document.body.insertAdjacentHTML('beforeend', `
  <div class="overlay oculto" id="modalTerreno" role="dialog" aria-modal="true" aria-label="Detalle del terreno">
    <div class="hoja">
      <button class="cerrar" id="mtCerrar" aria-label="Cerrar">✕</button>
      <div class="galeria">
        <div class="escenario" id="mtEscenario">
          <button class="flecha ant" id="mtAnt" aria-label="Foto anterior">‹</button>
          <button class="flecha sig" id="mtSig" aria-label="Foto siguiente">›</button>
          <button class="ampliar-foto" id="mtAmpliar" aria-label="Ver foto en pantalla completa" title="Ver foto en pantalla completa">⛶</button>
          <span class="etiqueta-ejemplo" id="mtEjemplo">Foto de ejemplo</span>
          <span class="contador" id="mtPos"></span>
        </div>
        <div class="miniaturas" id="mtMiniaturas"></div>
        <div class="descripcion-galeria" id="mtDescripcion" hidden></div>
      </div>
      <div class="ficha" id="mtFicha"></div>
    </div>
  </div>`);
  document.body.insertAdjacentHTML('beforeend', `
  <dialog class="visor-foto" id="mtVisor" aria-label="Foto del terreno en pantalla completa">
    <div class="visor-imagen" id="mtVisorImagen" role="img"></div>
    <button class="visor-flecha visor-flecha-ant" id="mtVisorAnt" aria-label="Foto anterior">‹</button>
    <button class="visor-flecha visor-flecha-sig" id="mtVisorSig" aria-label="Foto siguiente">›</button>
    <button class="visor-cerrar" id="mtVisorCerrar" aria-label="Cerrar foto">✕</button>
  </dialog>`);
  $('mtCerrar').onclick = cerrarTerreno;
  $('modalTerreno').addEventListener('click', e => { if (e.target === $('modalTerreno')) cerrarTerreno(); });
  $('mtAnt').onclick = () => mostrarFoto(posicion - 1);
  $('mtSig').onclick = () => mostrarFoto(posicion + 1);
  $('mtAmpliar').onclick = abrirFotoPantallaCompleta;
  $('mtEscenario').addEventListener('click', e => {
    if (!e.target.closest('button')) abrirFotoPantallaCompleta();
  });
  $('mtVisorAnt').onclick = () => mostrarFoto(posicion - 1);
  $('mtVisorSig').onclick = () => mostrarFoto(posicion + 1);
  $('mtVisorCerrar').onclick = () => $('mtVisor').close();
  $('mtMiniaturas').addEventListener('click', e => { const b = e.target.closest('button'); if (b) mostrarFoto(+b.dataset.k); });
  $('mtEscenario').addEventListener('touchstart', e => { inicioToque = e.touches[0].clientX; }, { passive: true });
  $('mtEscenario').addEventListener('touchend', e => {
    if (inicioToque === null) return;
    const dx = e.changedTouches[0].clientX - inicioToque; inicioToque = null;
    if (Math.abs(dx) > 50) mostrarFoto(posicion + (dx < 0 ? 1 : -1));
  });
  document.addEventListener('keydown', e => {
    if ($('modalTerreno').classList.contains('oculto')) return;
    if (e.key === 'Escape') {
      if ($('mtVisor').open) return;
      cerrarTerreno();
    }
    if (e.key === 'ArrowLeft') mostrarFoto(posicion - 1);
    if (e.key === 'ArrowRight') mostrarFoto(posicion + 1);
  });
}

function actualizarVisorFoto() {
  const visor = $('mtVisor');
  if (!visor) return;
  const foto = fotosActuales[posicion];
  $('mtVisorImagen').style.background = foto.css + ' center/contain no-repeat';
  $('mtVisorImagen').setAttribute('aria-label', `Foto ${posicion + 1} de ${fotosActuales.length}`);
}

function abrirFotoPantallaCompleta() {
  actualizarVisorFoto();
  $('mtVisor').showModal();
}

function mostrarFoto(k) {
  posicion = (k + fotosActuales.length) % fotosActuales.length;
  const f = fotosActuales[posicion];
  $('mtEscenario').style.background = f.css + ' center/cover no-repeat';
  actualizarVisorFoto();
  $('mtPos').textContent = `${posicion + 1} / ${fotosActuales.length}`;
  $('mtEjemplo').hidden = !f.ejemplo;
  document.querySelectorAll('#mtMiniaturas button').forEach((b, i) => {
    b.classList.toggle('activa', i === posicion);
    if (i === posicion) b.scrollIntoView({ block: 'nearest', inline: 'center' });
  });
}

function abrirTerreno(t) {
  montarModal();
  terrenoAbierto = t;
  const reales = (t.fotos || []).map(u => ({ css: `url('${String(u).replace(/'/g, '%27')}')` }));
  fotosActuales = reales.length ? reales
    : (MODO_DEMO ? FOTOS_EJEMPLO.map(css => ({ css, ejemplo: true })) : [{ css: FOTOS_EJEMPLO[0], ejemplo: false }]);
  const varias = fotosActuales.length > 1;
  $('mtAnt').hidden = $('mtSig').hidden = $('mtMiniaturas').hidden = $('mtPos').hidden = !varias;
  $('mtVisorAnt').hidden = $('mtVisorSig').hidden = !varias;
  $('mtMiniaturas').innerHTML = fotosActuales.map((f, k) =>
    `<button data-k="${k}" aria-label="Foto ${k + 1}" style="background:${f.css} center/cover"></button>`).join('');
  const descripcion = String(t.descripcion || '').trim();
  $('mtDescripcion').hidden = !descripcion;
  $('mtDescripcion').innerHTML = descripcion
    ? `<h4>Descripción</h4><p>${esc(descripcion)}</p>`
    : '';

  const ha = t.superficie_m2 / 10000;
  const vendido = t.estado === 'vendido';
  const consulta = `Hola, quiero más información sobre el terreno ${t.nombre} (${t.codigo || 's/c'}).`;
  $('mtFicha').innerHTML = `
    <span class="estado estado-${esc(t.estado)} fijo">${esc(ESTADOS[t.estado] || t.estado)}</span>
    <div><span class="codigo">${esc(t.codigo)}</span><h2>${esc(t.nombre)}</h2></div>
    <div class="precio">${formatoUF(t.precio_uf)}<small>≈ ${aPesos(t.precio_uf, window.CFG.valor_uf)} CLP (UF a $${Number(window.CFG.valor_uf).toLocaleString('es-CL')})</small></div>
    <div class="datos">
      <div>Superficie<b>${hectareas(t.superficie_m2)} ha</b></div>
      <div>Superficie<b>${Number(t.superficie_m2).toLocaleString('es-CL')} m²</b></div>
      <div>Valor por ha<b>${formatoUF(t.precio_uf / ha)}</b></div>
      <div>Ubicación<b>${esc(t.ubicacion || '—')}</b></div>
    </div>
    ${(t.caracteristicas || []).length ? `<div><h4>Características</h4><ul class="checks">${t.caracteristicas.map(c => `<li>${esc(c)}</li>`).join('')}</ul></div>` : ''}
    ${vendido
      ? '<p class="nota-vendido"><b>Este terreno ya fue vendido.</b> Consúltanos por otras opciones disponibles.</p><button class="btn btn-oro" id="mtOtros">Ver otros terrenos</button>'
      : `<a class="btn btn-oro" target="_blank" rel="noopener noreferrer" href="${esc(enlaceWA(consulta))}">Consultar por WhatsApp</a>
         <details class="consulta">
           <summary>Prefiero que me contacten</summary>
           <form id="mtForm">
             <input id="mtNombre" placeholder="Tu nombre" autocomplete="name" required>
             <input id="mtContacto" placeholder="Email o teléfono" autocomplete="email" required>
             <textarea id="mtTexto" required>${esc(consulta)}</textarea>
             <div id="mtMensaje"></div>
             <button class="btn btn-linea" type="submit">Enviar consulta</button>
           </form>
         </details>`}`;
  const otros = $('mtOtros'); if (otros) otros.onclick = cerrarTerreno;
  const form = $('mtForm'); if (form) form.onsubmit = enviarConsulta;

  $('modalTerreno').classList.remove('oculto');
  document.body.style.overflow = 'hidden';
  $('modalTerreno').querySelector('.hoja').scrollTop = 0;
  mostrarFoto(0);
  history.replaceState(null, '', '#' + slug(t));
}

async function enviarConsulta(e) {
  e.preventDefault();
  const caja = $('mtMensaje');
  const nombre = $('mtNombre').value.trim(), contacto = $('mtContacto').value.trim(), texto = $('mtTexto').value.trim();
  if (!nombre || !contacto || !texto) { caja.innerHTML = '<div class="mensaje error">Completa tu nombre, un contacto y el mensaje.</div>'; return; }
  const boton = e.target.querySelector('button[type=submit]');
  boton.disabled = true; boton.textContent = 'Enviando…';
  try {
    await Datos.crearMensaje(nombre, contacto, texto.slice(0, 2000), `${terrenoAbierto.codigo || ''} · ${terrenoAbierto.nombre}`.trim());
    e.target.reset();
    caja.innerHTML = '<div class="mensaje ok">¡Gracias! Recibimos tu consulta y te contactaremos pronto.</div>';
  } catch (err) {
    caja.innerHTML = '<div class="mensaje error">No se pudo enviar. Inténtalo de nuevo o escríbenos por WhatsApp.</div>';
  } finally {
    boton.disabled = false; boton.textContent = 'Enviar consulta';
  }
}

function cerrarTerreno() {
  if ($('mtVisor') && $('mtVisor').open) $('mtVisor').close();
  $('modalTerreno').classList.add('oculto');
  document.body.style.overflow = '';
  terrenoAbierto = null;
  history.replaceState(null, '', location.pathname + location.search);
}

// Clic o Enter sobre una tarjeta -> abre su detalle. `lista` es el arreglo vigente.
function activarTarjetas(contenedor, obtenerLista) {
  const abrir = el => {
    const tarjeta = el.closest('.tarjeta');
    const t = tarjeta && obtenerLista().find(x => String(x.id) === tarjeta.dataset.id);
    if (t) abrirTerreno(t);
  };
  contenedor.addEventListener('click', e => abrir(e.target));
  contenedor.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrir(e.target); } });
}

// Enlace directo: terrenos.html#lote-14 abre ese terreno.
function abrirDesdeHash(lista) {
  const clave = location.hash.slice(1);
  const t = clave && lista.find(x => slug(x) === clave);
  if (t) abrirTerreno(t);
}
