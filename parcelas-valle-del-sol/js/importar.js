// =====================================================================
//  Convierte las filas de una planilla (.xlsx / .csv) en terrenos listos
//  para guardar. Sin DOM ni red: es una función pura (se prueba con node).
// =====================================================================

// Cada campo acepta varios nombres de columna, comparados sin tildes ni mayúsculas.
const COLUMNAS = {
  nombre:        ['nombre', 'terreno', 'nombre del terreno', 'parcela'],
  codigo:        ['codigo', 'lote', 'numero', 'n lote', 'rol'],
  precio_uf:     ['precio', 'precio uf', 'valor', 'valor uf', 'uf'],
  superficie_m2: ['superficie', 'superficie m2', 'm2', 'metros', 'metros cuadrados'],
  hectareas:     ['hectareas', 'ha', 'superficie ha'],
  ubicacion:     ['ubicacion', 'sector', 'direccion'],
  estado:        ['estado'],
  descripcion:   ['descripcion', 'detalle', 'detalles'],
};

const ESTADOS_IMPORT = {
  disponible: 'disponible', libre: 'disponible', 'en venta': 'disponible',
  reservado: 'reservado', reservada: 'reservado', 'en reserva': 'reservado',
  vendido: 'vendido', vendida: 'vendido',
};
const VACIOS = ['', 'na', 'n a', 'no aplica', 'ninguno', 'sin', 'sin datos', 'null', 'x'];
const MAX_FILAS = 2000;
const MAX_LARGO = 1000;

function normalizar(texto) {
  return String(texto === null || texto === undefined ? '' : texto)
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function limpiar(valor) {
  const texto = String(valor === null || valor === undefined ? '' : valor).trim().replace(/\s+/g, ' ');
  return VACIOS.includes(normalizar(texto)) ? '' : texto.slice(0, MAX_LARGO);
}

// "10.000 UF" -> 10000 · "5,05" -> 5.05 · 50500 -> 50500. Devuelve null si no es número.
function numero(valor) {
  if (typeof valor === 'number') return isFinite(valor) ? valor : null;
  let t = String(valor || '').toLowerCase().replace(/[^0-9.,]/g, '');
  if (!t) return null;
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
  const n = parseFloat(t);
  return isFinite(n) ? n : null;
}

function mapearColumnas(encabezados) {
  const mapa = {};
  encabezados.forEach(encabezado => {
    const normal = normalizar(encabezado);
    Object.keys(COLUMNAS).forEach(campo => {
      if (!mapa[campo] && COLUMNAS[campo].includes(normal)) mapa[campo] = encabezado;
    });
  });
  return mapa;
}

/**
 * filas:      arreglo de objetos {encabezado: valor}, como los entrega la planilla.
 * existentes: terrenos ya cargados, para no volver a subir los mismos.
 * Devuelve { terrenos, errores, duplicados, columnasFaltantes }.
 */
function prepararImportacion(filas, existentes) {
  const errores = [], terrenos = [];
  let duplicados = 0;
  if (!filas.length) return { terrenos, errores: [{ fila: 0, motivo: 'El archivo no tiene filas.' }], duplicados: 0, columnasFaltantes: [] };

  const mapa = mapearColumnas(Object.keys(filas[0]));
  const faltan = [];
  if (!mapa.nombre) faltan.push('nombre');
  if (!mapa.precio_uf) faltan.push('precio_uf');
  if (!mapa.superficie_m2 && !mapa.hectareas) faltan.push('superficie_m2');
  if (faltan.length) return { terrenos, errores, duplicados, columnasFaltantes: faltan };

  const clave = (codigo, nombre) => `${normalizar(codigo)}|${normalizar(nombre)}`;
  const vistos = new Set((existentes || []).map(t => clave(t.codigo, t.nombre)));

  filas.slice(0, MAX_FILAS).forEach((fila, i) => {
    const n = i + 2;   // la fila 1 son los encabezados
    const dato = campo => (mapa[campo] ? limpiar(fila[mapa[campo]]) : '');
    const nombre = dato('nombre');
    const precio = numero(mapa.precio_uf ? fila[mapa.precio_uf] : null);
    let m2 = mapa.superficie_m2 ? numero(fila[mapa.superficie_m2]) : null;
    if (m2 === null && mapa.hectareas) { const ha = numero(fila[mapa.hectareas]); m2 = ha === null ? null : Math.round(ha * 10000); }

    if (!nombre && precio === null && m2 === null) return;   // relleno del final de la planilla
    if (!nombre || precio === null || m2 === null || precio < 0 || m2 <= 0) {
      errores.push({ fila: n, motivo: 'Falta el nombre, o el precio o la superficie no son números válidos.' });
      return;
    }
    const estadoTexto = dato('estado');
    const estado = estadoTexto ? ESTADOS_IMPORT[normalizar(estadoTexto)] : 'disponible';
    if (!estado) { errores.push({ fila: n, motivo: `Estado no reconocido: "${estadoTexto}".` }); return; }

    const codigo = dato('codigo');
    const k = clave(codigo, nombre);
    if (vistos.has(k)) { duplicados++; return; }
    vistos.add(k);

    terrenos.push({
      nombre, codigo: codigo || null, precio_uf: Math.round(precio), superficie_m2: Math.round(m2), estado,
      ubicacion: dato('ubicacion') || null, descripcion: dato('descripcion') || null,
    });
  });

  if (filas.length > MAX_FILAS) errores.push({ fila: MAX_FILAS, motivo: `El archivo trae ${filas.length} filas; solo se leyeron las primeras ${MAX_FILAS}.` });
  return { terrenos, errores, duplicados, columnasFaltantes: [] };
}

if (typeof module !== 'undefined') module.exports = { prepararImportacion, normalizar, numero };
