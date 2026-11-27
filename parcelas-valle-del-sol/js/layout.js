// Inyecta header, footer y botón de WhatsApp en todas las páginas y rellena
// los textos que vienen de la configuración editable ([data-cfg="clave"]).

const $ = id => document.getElementById(id);

function esc(str) {
  if (str === null || str === undefined) return '';
  return String(str).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const formatoUF = n => Math.round(Number(n || 0)).toLocaleString('es-CL') + ' UF';
const hectareas = m2 => (Number(m2 || 0) / 10000).toLocaleString('es-CL', { maximumFractionDigits: 1 });
const aPesos = (uf, valorUF) => '$' + Math.round(Number(uf || 0) * Number(valorUF || 0)).toLocaleString('es-CL');

function enlaceWA(texto) {
  const numero = String((window.CFG && window.CFG.whatsapp) || '').replace(/\D/g, '');
  return `https://wa.me/${numero}?text=${encodeURIComponent(texto || '')}`;
}

function enlaceRed(valor) {
  const url = String(valor || '').trim();
  return /^https?:\/\//i.test(url) ? url : '';
}

const ENLACES = [
  ['index.html', 'Inicio'],
  ['terrenos.html', 'Terrenos'],
  ['contacto.html', 'Contacto'],
];

function headerHTML(cfg, mostrarConsultas) {
  const actual = location.pathname.split('/').pop() || 'index.html';
  const enlaces = ENLACES.map(([url, texto]) =>
    `<a href="${url}"${url === actual ? ' aria-current="page"' : ''}>${texto}</a>`).join('');
  const cta = '<a class="btn btn-oro btn-pequeno" href="terrenos.html">Ver terrenos</a>';
  const consultas = mostrarConsultas ? `
      <a class="nav-consultas" id="navConsultas" href="admin.html#mensajes" aria-label="Consultas">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16v12H4z"/><path d="m4 7 8 6 8-6"/></svg>
        <span class="nav-consultas-cantidad" id="contadorNavConsultas">…</span>
      </a>` : '';
  return `
  <header class="nav">
    <div class="envoltorio nav-fila">
      <a class="nav-marca" href="index.html">
        <img src="img/emblema.png" alt="" height="34">
        <span><small>${esc(cfg.subtitulo)}</small>${esc(cfg.nombre_empresa)}</span>
      </a>
      <nav class="nav-links">${enlaces}${cta}</nav>
      <details class="menu-movil">
        <summary aria-label="Abrir menú">Menú</summary>
        <nav class="menu-panel">${enlaces}${cta}</nav>
      </details>
      ${consultas}
    </div>
  </header>`;
}

async function actualizarContadorConsultas() {
  const enlace = $('navConsultas');
  if (!enlace) return;
  const contador = $('contadorNavConsultas');
  try {
    const cantidad = (await Datos.mensajes()).length;
    contador.textContent = String(cantidad);
    enlace.setAttribute('aria-label', `${cantidad} consultas. Abrir panel de administración.`);
    enlace.title = `${cantidad} consultas`;
  } catch (error) {
    contador.textContent = '!';
    enlace.setAttribute('aria-label', 'No se pudo cargar el contador de consultas.');
    console.error('No se pudo cargar el contador de consultas.', error);
  }
}

function footerHTML(cfg) {
  return `
  <footer class="pie">
    <div class="envoltorio">
      <div class="pie-cols">
        <div>
          <h4>${esc(cfg.nombre_empresa)}</h4>
          <p>${esc(cfg.texto_footer)}</p>
        </div>
      </div>
      <p class="pie-legal">© ${esc(cfg.anio)} ${esc(cfg.legal)}
        <a class="pie-admin" href="login.html" rel="nofollow">Acceso equipo</a></p>
    </div>
  </footer>`;
}

const ICONO_WA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></svg>';

async function montarLayout() {
  const cfg = await Datos.config();
  window.CFG = cfg;
  const interna = document.body.dataset.interna === 'si';   // login y panel: sin header ni footer públicos
  const mostrarConsultas = !interna && await Datos.haySesion() && await Datos.esAdmin();

  if (MODO_DEMO) {
    document.body.insertAdjacentHTML('afterbegin',
      '<div class="cinta-demo">Modo demostración: los datos se guardan solo en este navegador</div>');
  }
  if (!interna) {
    document.body.insertAdjacentHTML('afterbegin', headerHTML(cfg, mostrarConsultas));
    actualizarContadorConsultas();
    document.body.insertAdjacentHTML('beforeend', footerHTML(cfg));
    document.body.insertAdjacentHTML('beforeend',
      `<a class="wa-flotante" href="${esc(enlaceWA('Hola, quiero información sobre ' + cfg.nombre_empresa))}" target="_blank" rel="noopener noreferrer" aria-label="Escribir por WhatsApp">${ICONO_WA}</a>`);
  }

  document.querySelectorAll('[data-cfg]').forEach(n => { n.textContent = cfg[n.dataset.cfg] || ''; });
  document.querySelectorAll('[data-wa]').forEach(n => {
    n.setAttribute('href', enlaceWA(n.dataset.wa || ('Hola, quiero información sobre ' + cfg.nombre_empresa)));
    n.setAttribute('target', '_blank');
    n.setAttribute('rel', 'noopener noreferrer');
  });
  document.dispatchEvent(new CustomEvent('layout-listo', { detail: cfg }));
}

document.addEventListener('DOMContentLoaded', montarLayout);
