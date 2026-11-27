// =====================================================================
//  Capa de datos única. Todo el sitio habla SOLO con `Datos`.
//  MODO_DEMO -> localStorage.  Si no -> Supabase real.
//  Las dos implementaciones exponen exactamente los mismos métodos.
// =====================================================================

const CONFIG_POR_DEFECTO = {
  nombre_empresa: 'Parcelas Valle del Sol',
  subtitulo: 'Propiedades',
  anio: '2026',
  email_contacto: 'contacto@ejemplo.cl',
  whatsapp: '+56912345678',
  telefono: '+56 9 1234 5678',
  ubicacion: 'Región del Biobío, Chile',
  instagram: '',
  facebook: '',
  valor_uf: '39000',
  titulo_home: 'Terrenos de 3 a 6 hectáreas con proyección de valorización',
  texto_home: 'Parcelas con rol propio, camino ripiado, luz y agua, en un entorno natural a minutos de la ciudad.',
  texto_footer: 'Terrenos en el sur de Chile para vivir, producir o invertir.',
  legal: 'Propiedades Parcelas Valle del Sol. Todos los derechos reservados.',
  faq1_pregunta: '¿De qué tamaño son los terrenos?',
  faq1_respuesta: 'Van desde las 3 hasta las 6 hectáreas.',
  faq2_pregunta: '¿Cuáles son los valores?',
  faq2_respuesta: 'Parten desde las 6.000 UF hasta las 11.000 UF.',
  faq3_pregunta: '¿Dónde están ubicados?',
  faq3_respuesta: 'Escribe aquí la ubicación exacta y la distancia a la ciudad y al aeropuerto.',
  faq4_pregunta: '¿Cuentan con luz y agua?',
  faq4_respuesta: 'Sí. Describe aquí la red eléctrica y de agua disponible.',
  faq5_pregunta: '¿Puedo comprar con más personas?',
  faq5_respuesta: 'Sí, se puede comprar entre familiares, amigos o socios.',
  faq6_pregunta: '¿Están listos para entrega?',
  faq6_respuesta: 'Todos cuentan con rol propio y están listos para entrega.',
};

const ESTADOS = { disponible: 'Disponible', reservado: 'Reservado', vendido: 'Vendido' };

// Columnas que puede ver cualquiera. `notas_internas` queda fuera a propósito;
// la lista blanca real está en el GRANT del SQL.
const COLUMNAS_PUBLICAS = 'id, nombre, codigo, precio_uf, superficie_m2, estado, ubicacion, descripcion, caracteristicas, fotos, created_at';
const CACHE_CONFIG = 'vds_cfg_v1';
const IMAGEN_MAX_BYTES = 3 * 1024 * 1024;
const IMAGEN_TIPOS = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

// Una foto de teléfono pesa 3-5 MB y en pantalla se ve a ~1000 px. Se reduce
// antes de subir para ahorrar espacio y tráfico (queda en ~100-200 KB).
async function reducirImagen(file, lado = 1600) {
  if (file.type === 'image/gif') return file;
  let url;
  try {
    url = URL.createObjectURL(file);
    const img = new Image();
    await new Promise((ok, falla) => {
      img.onload = ok;
      img.onerror = () => falla(new Error('El archivo no es una imagen válida.'));
      img.src = url;
    });
    const escala = Math.min(1, lado / Math.max(img.naturalWidth, img.naturalHeight));
    if (escala === 1 && file.size <= 400 * 1024) return file;
    const lienzo = document.createElement('canvas');
    lienzo.width = Math.round(img.naturalWidth * escala);
    lienzo.height = Math.round(img.naturalHeight * escala);
    lienzo.getContext('2d').drawImage(img, 0, 0, lienzo.width, lienzo.height);
    const blob = await new Promise(r => lienzo.toBlob(r, 'image/jpeg', 0.8));
    return blob && blob.size < file.size ? new File([blob], 'foto.jpg', { type: 'image/jpeg' }) : file;
  } catch (e) {
    return file;
  } finally {
    if (url) URL.revokeObjectURL(url);
  }
}

async function prepararImagen(file) {
  if (!file) throw new Error('No se eligió ningún archivo.');
  if (!IMAGEN_TIPOS.includes(file.type)) throw new Error('Formato no permitido: usa JPG, PNG, WEBP o GIF.');
  const lista = await reducirImagen(file);
  if (lista.size > IMAGEN_MAX_BYTES) throw new Error('La imagen pesa más de 3 MB incluso reducida. Achícala e inténtalo de nuevo.');
  return lista;
}

const TERRENOS_SEMILLA = [
  { nombre: 'Los Helechos', codigo: 'Lote 14', precio_uf: 10000, superficie_m2: 50500, estado: 'disponible',
    descripcion: 'Terreno de gran superficie con vegetación nativa y excelente exposición al sol. Ideal para un proyecto familiar, agricultura o inversión.' },
  { nombre: 'Los Treiles', codigo: 'Lote 24', precio_uf: 7500, superficie_m2: 31400, estado: 'disponible',
    descripcion: 'Parcela plana y despejada, perfecta para construir y dejar espacio para huerta o crianza de animales.' },
  { nombre: 'Los Caballos', codigo: 'Lote 34', precio_uf: 11000, superficie_m2: 51800, estado: 'reservado',
    descripcion: 'Amplia extensión con vistas abiertas al valle. Hoy está reservado: consulta por disponibilidad.' },
  { nombre: 'Los Coigües', codigo: 'Lote 02', precio_uf: 6000, superficie_m2: 30000, estado: 'vendido',
    descripcion: 'Terreno ya vendido.' },
].map(t => Object.assign({
  ubicacion: 'A 10 minutos de la ciudad',
  caracteristicas: ['Rol propio', 'Electricidad', 'Agua potable', 'Camino ripiado', 'Listo para entrega'],
  fotos: [], notas_internas: null,
}, t));

function uuid() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = Math.random() * 16 | 0;
    return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
  });
}

// ---------------------------------------------------------------- DEMO
function crearDatosDemo() {
  const CLAVE = 'vds_demo_v1';
  // Con doble clic (file://) algunos navegadores bloquean localStorage: se usa memoria.
  const memoria = {};
  const almacen = (() => {
    try {
      localStorage.setItem('__prueba__', '1');
      localStorage.removeItem('__prueba__');
      return localStorage;
    } catch (e) {
      return { getItem: k => (k in memoria ? memoria[k] : null), setItem: (k, v) => { memoria[k] = String(v); } };
    }
  })();

  function leer() {
    const guardado = almacen.getItem(CLAVE);
    if (guardado) return JSON.parse(guardado);
    const inicial = {
      config: Object.assign({}, CONFIG_POR_DEFECTO),
      terrenos: TERRENOS_SEMILLA.map(t => Object.assign({ id: uuid(), created_at: new Date().toISOString() }, t)),
      mensajes: [],
      sesion: false,
    };
    almacen.setItem(CLAVE, JSON.stringify(inicial));
    return inicial;
  }
  const guardar = d => almacen.setItem(CLAVE, JSON.stringify(d));
  const nuevo = t => Object.assign({
    id: uuid(), estado: 'disponible', caracteristicas: [], fotos: [], notas_internas: null,
    created_at: new Date().toISOString(),
  }, t);

  return {
    modo: 'demo',
    async config() { return Object.assign({}, CONFIG_POR_DEFECTO, leer().config || {}); },
    async guardarConfig(campos) { const d = leer(); Object.assign(d.config, campos); guardar(d); },

    async terrenos() { return leer().terrenos; },
    async crearTerreno(t) { const d = leer(); d.terrenos.push(nuevo(t)); guardar(d); },
    async crearTerrenos(lista) { const d = leer(); lista.forEach(t => d.terrenos.push(nuevo(t))); guardar(d); return lista.length; },
    async editarTerreno(id, campos) {
      const d = leer();
      d.terrenos = d.terrenos.map(t => t.id === id ? Object.assign({}, t, campos) : t);
      guardar(d);
    },
    async borrarTerreno(id) { const d = leer(); d.terrenos = d.terrenos.filter(t => t.id !== id); guardar(d); },

    async mensajes() { return leer().mensajes; },
    async crearMensaje(nombre, contacto, texto, terreno) {
      const d = leer();
      d.mensajes.unshift({ id: uuid(), nombre, contacto, texto, terreno: terreno || null, created_at: new Date().toISOString() });
      guardar(d);
    },
    async borrarMensaje(id) { const d = leer(); d.mensajes = d.mensajes.filter(m => m.id !== id); guardar(d); },

    // En demo no hay servidor: la imagen se guarda como data URL (máx. 400 KB
    // porque localStorage tiene ~5 MB en total).
    async subirImagen(file) {
      const imagen = await prepararImagen(file);
      if (imagen.size > 400 * 1024) throw new Error('En modo demo las imágenes deben pesar menos de 400 KB.');
      return new Promise((ok, falla) => {
        const lector = new FileReader();
        lector.onload = () => ok(lector.result);
        lector.onerror = () => falla(new Error('No se pudo leer el archivo.'));
        lector.readAsDataURL(imagen);
      });
    },

    async haySesion() { return leer().sesion === true; },
    async esAdmin() { return leer().sesion === true; },
    async login(email, password) {
      if (email !== 'demo@demo.com' || password !== 'demo123') {
        return { ok: false, error: 'En modo demo usa demo@demo.com / demo123' };
      }
      const d = leer(); d.sesion = true; guardar(d);
      return { ok: true };
    },
    async logout() { const d = leer(); d.sesion = false; guardar(d); },
  };
}

// ------------------------------------------------------------ SUPABASE
function crearDatosSupabase() {
  const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON);
  // PostgREST no lanza excepciones: devuelve { error }. Si no se revisa, un
  // rechazo por permisos (RLS) se vería como "guardado con éxito".
  const ok = res => { if (res.error) throw new Error(res.error.message); return res; };
  const limpiarCache = () => { try { sessionStorage.removeItem(CACHE_CONFIG); } catch (e) { /* nada */ } };

  return {
    modo: 'supabase',

    // La pide cada página (header y pie): se cachea por visita para no repetir la consulta.
    async config() {
      try {
        const guardada = sessionStorage.getItem(CACHE_CONFIG);
        if (guardada) return Object.assign({}, CONFIG_POR_DEFECTO, JSON.parse(guardada));
      } catch (e) { /* sin sessionStorage: se pide siempre */ }
      const { data } = await sb.from('configuracion').select('clave, valor');
      const cfg = Object.assign({}, CONFIG_POR_DEFECTO);
      (data || []).forEach(f => { cfg[f.clave] = f.valor; });
      try { sessionStorage.setItem(CACHE_CONFIG, JSON.stringify(cfg)); } catch (e) { /* cuota llena */ }
      return cfg;
    },
    async guardarConfig(campos) {
      const filas = Object.keys(campos).map(clave => ({ clave, valor: campos[clave] }));
      ok(await sb.from('configuracion').upsert(filas, { onConflict: 'clave' }));
      limpiarCache();
    },

    // El sitio público NO pide `notas_internas`; solo el panel (terrenos(true)).
    async terrenos(comoAdmin) {
      const { data } = ok(await sb.from('terrenos')
        .select(comoAdmin ? '*' : COLUMNAS_PUBLICAS)
        .order('created_at', { ascending: true }));
      return data || [];
    },
    async crearTerreno(t) { ok(await sb.from('terrenos').insert(t)); },
    async crearTerrenos(lista) {
      for (let i = 0; i < lista.length; i += 500) ok(await sb.from('terrenos').insert(lista.slice(i, i + 500)));
      return lista.length;
    },
    async editarTerreno(id, campos) { ok(await sb.from('terrenos').update(campos).eq('id', id)); },
    async borrarTerreno(id) { ok(await sb.from('terrenos').delete().eq('id', id)); },

    async mensajes() {
      const { data } = ok(await sb.from('mensajes').select('*').order('created_at', { ascending: false }));
      return data || [];
    },
    async crearMensaje(nombre, contacto, texto, terreno) {
      ok(await sb.from('mensajes').insert({ nombre, contacto, texto, terreno: terreno || null }));
    },
    async borrarMensaje(id) { ok(await sb.from('mensajes').delete().eq('id', id)); },

    async subirImagen(file) {
      const imagen = await prepararImagen(file);
      const extension = (imagen.type.split('/')[1] || 'jpg').replace('jpeg', 'jpg');
      const nombre = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extension}`;   // nombre propio: no se confía en el del archivo
      ok(await sb.storage.from('imagenes').upload(nombre, imagen, { cacheControl: '31536000' }));
      return sb.storage.from('imagenes').getPublicUrl(nombre).data.publicUrl;
    },

    async haySesion() {
      const { data } = await sb.auth.getSession();
      return !!data.session;
    },
    async esAdmin() {
      const { data } = ok(await sb.rpc('es_admin'));
      return data === true;
    },
    async login(email, password) {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      return error ? { ok: false, error: 'Email o contraseña incorrectos.' } : { ok: true };
    },
    async logout() { await sb.auth.signOut(); },
  };
}

const Datos = MODO_DEMO ? crearDatosDemo() : crearDatosSupabase();
if (MODO_DEMO) console.info('MODO DEMO activo. Edita js/config.js con tus credenciales de Supabase para usar la base de datos real.');
