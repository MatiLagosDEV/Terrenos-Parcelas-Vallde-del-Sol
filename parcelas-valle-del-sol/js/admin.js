let TERRENOS = [];

function aviso(texto, tipo) {
  $('mensajeAdmin').innerHTML = `<div class="mensaje ${tipo || 'ok'}">${esc(texto)}</div>`;
  clearTimeout(aviso.t);
  aviso.t = setTimeout(() => { $('mensajeAdmin').innerHTML = ''; }, 4000);
}

// Toda escritura rechazada por la base termina aquí. Caso típico: la persona
// inició sesión pero no está en la tabla `admins`, así que la RLS la bloquea.
window.addEventListener('unhandledrejection', e => {
  const detalle = (e.reason && e.reason.message) || 'error desconocido';
  aviso(/row-level security|policy|permission/i.test(detalle)
    ? 'La base rechazó el cambio: esta cuenta no tiene permisos de admin. Falta agregarla a la tabla `admins` (ver README, paso 3.3).'
    : 'No se pudo guardar: ' + detalle, 'error');
});

// --- Pestañas ---
document.querySelectorAll('.tab').forEach(tab => tab.addEventListener('click', () => {
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('activa'));
  document.querySelectorAll('.panel').forEach(p => p.classList.add('oculto'));
  tab.classList.add('activa');
  $('panel-' + tab.dataset.tab).classList.remove('oculto');
}));

$('btnLogout').addEventListener('click', async () => { await Datos.logout(); window.location.href = 'index.html'; });

// --- Terrenos ---
async function cargarTerrenos() {
  TERRENOS = await Datos.terrenos(true);
  renderTabla();
}

function terrenosFiltrados() {
  const texto = $('buscadorAdmin').value.trim().toLowerCase();
  const estado = $('filtroEstadoAdmin').value;
  return TERRENOS.filter(t => (!estado || t.estado === estado) &&
    (!texto || [t.nombre, t.codigo].some(v => (v || '').toLowerCase().includes(texto))));
}

const opcionesEstado = actual => Object.keys(ESTADOS).map(k =>
  `<option value="${k}"${k === actual ? ' selected' : ''}>${ESTADOS[k]}</option>`).join('');

function renderTabla() {
  const filas = terrenosFiltrados();
  $('tablaBody').innerHTML = filas.length ? filas.map(t => `
    <tr>
      <td><b>${esc(t.nombre)}</b><br><small>${esc(t.codigo)}</small></td>
      <td>${formatoUF(t.precio_uf)}</td>
      <td>${hectareas(t.superficie_m2)} ha</td>
      <td><select class="estado-select estado-${esc(t.estado)}" data-estado="${esc(t.id)}">${opcionesEstado(t.estado)}</select></td>
      <td>${(t.fotos || []).length}</td>
      <td><div class="acciones-fila">
        <button data-editar="${esc(t.id)}">Editar</button>
        <button data-borrar="${esc(t.id)}">Borrar</button>
      </div></td>
    </tr>`).join('') : '<tr><td colspan="6">No hay terrenos que coincidan.</td></tr>';
}

$('buscadorAdmin').addEventListener('input', renderTabla);
$('filtroEstadoAdmin').addEventListener('change', renderTabla);

$('tablaBody').addEventListener('click', async e => {
  const d = e.target.dataset || {};
  if (d.editar) return abrirForm(TERRENOS.find(t => t.id === d.editar));
  if (d.borrar) {
    if (!confirm('¿Borrar este terreno? No se puede deshacer.')) return;
    await Datos.borrarTerreno(d.borrar);
    aviso('Terreno borrado.');
    cargarTerrenos();
  }
});

// Cambiar el estado desde la tabla, sin abrir el formulario.
$('tablaBody').addEventListener('change', async e => {
  const id = e.target.dataset && e.target.dataset.estado;
  if (!id) return;
  await Datos.editarTerreno(id, { estado: e.target.value });
  aviso('Estado actualizado.');
  cargarTerrenos();
});

// --- Fotos del terreno ---
// Se suben al confirmar el formulario, no al elegirlas: si se cancela no
// queda nada huérfano en el almacén.
let fotosForm = [];   // { url } ya guardada  |  { archivo, previa } pendiente

function renderFotos() {
  $('fotosForm').innerHTML = fotosForm.map((f, i) => `
    <div class="foto-item">
      <img src="${esc(f.url || f.previa)}" alt="Foto ${i + 1}">
      <div>
        ${i === 0 ? '<span class="etiqueta-portada">Portada</span>' : `<button type="button" data-portada="${i}">Hacer portada</button>`}
        <button type="button" data-quitar="${i}">Quitar</button>
      </div>
    </div>`).join('') || '<p class="nota-campo">Todavía no hay fotos.</p>';
}

$('formFotos').addEventListener('change', e => {
  [...e.target.files].forEach(archivo => fotosForm.push({ archivo, previa: URL.createObjectURL(archivo) }));
  e.target.value = '';
  renderFotos();
});

$('fotosForm').addEventListener('click', e => {
  const d = e.target.dataset || {};
  if (d.quitar !== undefined) fotosForm.splice(+d.quitar, 1);
  if (d.portada !== undefined) fotosForm.unshift(fotosForm.splice(+d.portada, 1)[0]);
  renderFotos();
});

function abrirForm(t) {
  $('formTitulo').textContent = t ? 'Editar terreno' : 'Nuevo terreno';
  $('btnGuardarForm').textContent = t ? 'Guardar cambios' : 'Crear terreno';
  $('formId').value = t ? t.id : '';
  $('fNombre').value = t ? t.nombre : '';
  $('fCodigo').value = (t && t.codigo) || '';
  $('fPrecio').value = t ? t.precio_uf : '';
  $('fSuperficie').value = t ? t.superficie_m2 : '';
  $('fEstado').innerHTML = opcionesEstado(t ? t.estado : 'disponible');
  $('fUbicacion').value = (t && t.ubicacion) || '';
  $('fDescripcion').value = (t && t.descripcion) || '';
  $('fCaracteristicas').value = ((t && t.caracteristicas) || []).join('\n');
  $('fNotas').value = (t && t.notas_internas) || '';
  fotosForm = ((t && t.fotos) || []).map(url => ({ url }));
  renderFotos();
  $('mensajeForm').innerHTML = '';
  $('overlayForm').classList.remove('oculto');
  $('fNombre').focus();
}

$('btnNuevo').addEventListener('click', () => abrirForm(null));
$('btnCancelarForm').addEventListener('click', () => $('overlayForm').classList.add('oculto'));

$('btnGuardarForm').addEventListener('click', async () => {
  const datos = {
    nombre: $('fNombre').value.trim(),
    codigo: $('fCodigo').value.trim() || null,
    precio_uf: parseInt($('fPrecio').value, 10),
    superficie_m2: parseInt($('fSuperficie').value, 10),
    estado: $('fEstado').value,
    ubicacion: $('fUbicacion').value.trim() || null,
    descripcion: $('fDescripcion').value.trim() || null,
    caracteristicas: $('fCaracteristicas').value.split('\n').map(l => l.trim()).filter(Boolean),
    notas_internas: $('fNotas').value.trim() || null,
  };
  if (!datos.nombre || !(datos.precio_uf >= 0) || !(datos.superficie_m2 > 0)) {
    $('mensajeForm').innerHTML = '<div class="mensaje error">Nombre, precio (UF) y superficie (m²) son obligatorios.</div>';
    return;
  }
  const id = $('formId').value;
  const boton = $('btnGuardarForm');
  boton.disabled = true;
  try {
    const urls = [];
    for (let i = 0; i < fotosForm.length; i++) {
      if (fotosForm[i].archivo) {
        boton.textContent = `Subiendo foto ${i + 1} de ${fotosForm.length}…`;
        fotosForm[i] = { url: await Datos.subirImagen(fotosForm[i].archivo) };
      }
      urls.push(fotosForm[i].url);
    }
    datos.fotos = urls;
    boton.textContent = 'Guardando…';
    if (id) await Datos.editarTerreno(id, datos); else await Datos.crearTerreno(datos);
  } catch (err) {
    $('mensajeForm').innerHTML = `<div class="mensaje error">${esc(err.message || 'No se pudo guardar.')}</div>`;
    return;
  } finally {
    boton.disabled = false; boton.textContent = id ? 'Guardar cambios' : 'Crear terreno';
  }
  $('overlayForm').classList.add('oculto');
  aviso(id ? 'Terreno actualizado.' : 'Terreno creado.');
  cargarTerrenos();
});

// --- Importar planilla (.xlsx / .csv) ---
let porImportar = [];

$('btnImportar').addEventListener('click', () => {
  porImportar = [];
  $('archivoImportar').value = '';
  $('resumenImportar').innerHTML = '';
  $('btnConfirmarImportar').classList.add('oculto');
  $('overlayImportar').classList.remove('oculto');
});
$('btnCancelarImportar').addEventListener('click', () => $('overlayImportar').classList.add('oculto'));

function resumenHTML({ terrenos, errores, duplicados, columnasFaltantes }) {
  const NOMBRES = { nombre: 'Nombre', precio_uf: 'Precio (UF)', superficie_m2: 'Superficie (m² o ha)' };
  if (columnasFaltantes.length) {
    return `<div class="mensaje error">Faltan columnas obligatorias: <b>${columnasFaltantes.map(c => esc(NOMBRES[c])).join(', ')}</b>.
      Revisa que estén en la primera fila del archivo.</div>`;
  }
  const partes = [];
  if (terrenos.length) partes.push(`<div class="mensaje ok"><b>${terrenos.length}</b> terrenos listos para importar.</div>`);
  if (duplicados) partes.push(`<div class="mensaje">Se omitieron <b>${duplicados}</b> que ya existían (mismo código y nombre).</div>`);
  if (errores.length) {
    partes.push(`<div class="mensaje error"><b>${errores.length}</b> filas con problemas, no se importarán:<ul>
      ${errores.slice(0, 8).map(e => `<li>Fila ${e.fila}: ${esc(e.motivo)}</li>`).join('')}
      ${errores.length > 8 ? `<li>… y ${errores.length - 8} más.</li>` : ''}</ul></div>`);
  }
  if (!terrenos.length && !errores.length && !duplicados) partes.push('<div class="mensaje error">El archivo no trae filas con datos.</div>');
  if (terrenos.length) {
    partes.push(`<p class="nota-campo">Vista previa de los primeros:</p><div class="tabla-wrap"><table class="admin-tabla">
      <thead><tr><th>Nombre</th><th>Código</th><th>Precio</th><th>Superficie</th><th>Estado</th></tr></thead>
      <tbody>${terrenos.slice(0, 5).map(t => `<tr><td>${esc(t.nombre)}</td><td>${esc(t.codigo)}</td>
        <td>${formatoUF(t.precio_uf)}</td><td>${hectareas(t.superficie_m2)} ha</td><td>${esc(ESTADOS[t.estado])}</td></tr>`).join('')}</tbody></table></div>`);
  }
  return partes.join('');
}

$('archivoImportar').addEventListener('change', async e => {
  const archivo = e.target.files[0];
  if (!archivo) return;
  porImportar = [];
  $('btnConfirmarImportar').classList.add('oculto');
  $('resumenImportar').innerHTML = '<div class="mensaje">Leyendo el archivo…</div>';
  try {
    const libro = XLSX.read(await archivo.arrayBuffer(), { type: 'array' });
    const filas = XLSX.utils.sheet_to_json(libro.Sheets[libro.SheetNames[0]], { defval: '' });
    const resultado = prepararImportacion(filas, TERRENOS);
    porImportar = resultado.terrenos;
    $('resumenImportar').innerHTML = resumenHTML(resultado);
    $('btnConfirmarImportar').textContent = `Importar ${porImportar.length} terrenos`;
    $('btnConfirmarImportar').classList.toggle('oculto', !porImportar.length);
  } catch (err) {
    $('resumenImportar').innerHTML = `<div class="mensaje error">No se pudo leer el archivo: ${esc(err.message || 'formato no reconocido')}</div>`;
  }
});

$('btnConfirmarImportar').addEventListener('click', async () => {
  if (!porImportar.length) return;
  const boton = $('btnConfirmarImportar');
  boton.disabled = true; boton.textContent = 'Importando…';
  try {
    await Datos.crearTerrenos(porImportar);
  } catch (err) {
    $('resumenImportar').innerHTML = `<div class="mensaje error">${esc(err.message || 'No se pudo importar.')}</div>`;
    return;
  } finally {
    boton.disabled = false;
  }
  $('overlayImportar').classList.add('oculto');
  aviso(`${porImportar.length} terrenos importados.`);
  porImportar = [];
  cargarTerrenos();
});

$('btnExportar').addEventListener('click', () => {
  const cols = ['nombre', 'codigo', 'precio_uf', 'superficie_m2', 'estado', 'ubicacion', 'descripcion'];
  const csv = [cols.join(',')].concat(terrenosFiltrados().map(t =>
    cols.map(c => `"${String(t[c] == null ? '' : t[c]).replace(/"/g, '""')}"`).join(','))).join('\n');
  const enlace = document.createElement('a');
  enlace.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' }));
  enlace.download = 'terrenos.csv';
  enlace.click();
});

// --- Consultas (mensajes de contacto) ---
async function cargarMensajes() {
  const lista = await Datos.mensajes();
  $('contadorMensajes').textContent = lista.length ? ` (${lista.length})` : '';
  $('listaMensajes').innerHTML = lista.map(m => {
    const esEmail = String(m.contacto).includes('@');
    const enlace = esEmail ? `mailto:${esc(m.contacto)}` : `tel:${esc(String(m.contacto).replace(/[^\d+]/g, ''))}`;
    return `
    <div class="item-lista">
      <div>
        <b>${esc(m.nombre)}</b> · <a href="${enlace}">${esc(m.contacto)}</a>
        ${m.terreno ? `<span class="etiqueta-terreno">${esc(m.terreno)}</span>` : ''}
        <p>${esc(m.texto)}</p>
        <small>${esc(String(m.created_at).replace('T', ' ').slice(0, 16))}</small>
      </div>
      <button data-borrar-msj="${esc(m.id)}">Borrar</button>
    </div>`;
  }).join('') || '<p class="vacio">Todavía no llegan consultas.</p>';
}

$('listaMensajes').addEventListener('click', async e => {
  const id = e.target.dataset && e.target.dataset.borrarMsj;
  if (!id) return;
  await Datos.borrarMensaje(id);
  cargarMensajes();
});

// --- Configuración del sitio ---
const CAMPOS_CONFIG = {
  nombre_empresa: ['Nombre de la empresa', 'texto'],
  subtitulo:      ['Texto sobre el nombre (ej. Propiedades)', 'texto'],
  titulo_home:    ['Título de la portada', 'largo'],
  texto_home:     ['Texto de la portada', 'largo'],
  faq1_pregunta:  ['FAQ 1 · Pregunta', 'texto'],
  faq1_respuesta: ['FAQ 1 · Respuesta', 'largo'],
  faq2_pregunta:  ['FAQ 2 · Pregunta', 'texto'],
  faq2_respuesta: ['FAQ 2 · Respuesta', 'largo'],
  faq3_pregunta:  ['FAQ 3 · Pregunta', 'texto'],
  faq3_respuesta: ['FAQ 3 · Respuesta', 'largo'],
  faq4_pregunta:  ['FAQ 4 · Pregunta', 'texto'],
  faq4_respuesta: ['FAQ 4 · Respuesta', 'largo'],
  faq5_pregunta:  ['FAQ 5 · Pregunta', 'texto'],
  faq5_respuesta: ['FAQ 5 · Respuesta', 'largo'],
  faq6_pregunta:  ['FAQ 6 · Pregunta', 'texto'],
  faq6_respuesta: ['FAQ 6 · Respuesta', 'largo'],
  telefono:       ['Teléfono visible', 'texto'],
  email_contacto: ['Email de contacto', 'texto'],
  ubicacion:      ['Ubicación', 'texto'],
  valor_uf:       ['Valor de la UF en pesos (para el precio de referencia)', 'texto'],
  whatsapp:       ['WhatsApp de Chile (+56 9 XXXX XXXX)', 'texto'],
  texto_footer:   ['Texto del pie de página', 'largo'],
  anio:           ['Año', 'texto'],
  legal:          ['Línea legal', 'texto'],
};

const GRUPOS_CONFIG = [
  { titulo: 'Identidad del sitio', campos: ['nombre_empresa', 'subtitulo'] },
  { titulo: 'Portada', campos: ['titulo_home', 'texto_home'] },
  {
    titulo: 'Preguntas frecuentes',
    campos: [
      'faq1_pregunta', 'faq1_respuesta',
      'faq2_pregunta', 'faq2_respuesta',
      'faq3_pregunta', 'faq3_respuesta',
      'faq4_pregunta', 'faq4_respuesta',
      'faq5_pregunta', 'faq5_respuesta',
      'faq6_pregunta', 'faq6_respuesta',
    ],
  },
  { titulo: 'Contacto y valores', campos: ['telefono', 'email_contacto', 'ubicacion', 'valor_uf'] },
  { titulo: 'WhatsApp', campos: ['whatsapp'] },
  { titulo: 'Pie de página', campos: ['texto_footer', 'anio', 'legal'] },
];

async function cargarConfig() {
  const cfg = await Datos.config();
  $('formConfig').innerHTML = GRUPOS_CONFIG.map(grupo => {
    const campos = grupo.campos.map(clave => {
      const [etiqueta, tipo] = CAMPOS_CONFIG[clave];
      const id = `cfg_${clave}`;
      const valor = clave === 'whatsapp' && cfg[clave]
        ? `+${String(cfg[clave]).replace(/\D/g, '')}`
        : cfg[clave] || '';
      const control = tipo === 'largo'
        ? `<textarea id="${id}" data-clave="${clave}">${esc(valor)}</textarea>`
        : `<input type="text" id="${id}" data-clave="${clave}" value="${esc(valor)}">`;
      return `<div class="config-campo${tipo === 'largo' ? ' config-campo-largo' : ''}">
        <label for="${id}">${esc(etiqueta)}</label>${control}
      </div>`;
    }).join('');
    return `<fieldset class="config-grupo"><legend>${esc(grupo.titulo)}</legend><div class="config-campos">${campos}</div></fieldset>`;
  }).join('') + '<button class="btn btn-oro" type="submit">Guardar configuración</button>';
}

$('formConfig').addEventListener('submit', async e => {
  e.preventDefault();
  const campos = {};
  $('formConfig').querySelectorAll('[data-clave]').forEach(c => { campos[c.dataset.clave] = c.value.trim(); });
  campos.valor_uf = String(parseInt(String(campos.valor_uf).replace(/\D/g, ''), 10) || CONFIG_POR_DEFECTO.valor_uf);
  const whatsappDigitos = String(campos.whatsapp || '').replace(/\D/g, '');
  if (!/^569\d{8}$/.test(whatsappDigitos)) {
    aviso('Ingresa un número chileno válido con formato +56 9 XXXX XXXX.', 'error');
    $('cfg_whatsapp').focus();
    return;
  }
  campos.whatsapp = `+${whatsappDigitos}`;
  try {
    await Datos.guardarConfig(campos);
    aviso('Configuración guardada. Recarga el sitio para verla.');
  } catch (err) {
    aviso('No se pudo guardar la configuración.', 'error');
  }
});

document.addEventListener('layout-listo', async () => {
  if (!(await Datos.haySesion())) { window.location.href = 'login.html'; return; }
  cargarTerrenos();
  cargarMensajes();
  cargarConfig();
  if (location.hash === '#mensajes') document.querySelector('.tab[data-tab="mensajes"]').click();
});
