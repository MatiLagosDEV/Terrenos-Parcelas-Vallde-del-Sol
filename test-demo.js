// Chequeo de la lógica en modo demo:  node test-demo.js
const fs = require('fs');
const assert = require('assert');

const almacen = {};
global.localStorage = {
  getItem: k => (k in almacen ? almacen[k] : null),
  setItem: (k, v) => { almacen[k] = String(v); },
  removeItem: k => { delete almacen[k]; },
};
global.window = {};

// Corre SIEMPRE en modo demo: prueba la lógica, no la conexión.
const CONFIG_DE_PRUEBA = `
  const SUPABASE_URL = 'https://TU-PROYECTO.supabase.co';
  const SUPABASE_ANON = 'TU_ANON_PUBLIC_KEY';
  const MODO_DEMO = SUPABASE_URL.includes('TU-PROYECTO');
`;
eval(CONFIG_DE_PRUEBA + fs.readFileSync(__dirname + '/js/datos.js', 'utf8') + '\nglobal.Datos = Datos; global.ESTADOS = ESTADOS;');
const { prepararImportacion, numero } = require('./js/importar.js');

(async () => {
  assert.strictEqual(Datos.modo, 'demo');

  // La plantilla debe tener URL y clave pública, nunca una clave secreta.
  const config = fs.readFileSync(__dirname + '/js/config.example.js', 'utf8');
  assert.match(config, /const SUPABASE_URL\s*=\s*'https:\/\/[^']+\.supabase\.co'/, 'config.js debe tener la URL de Supabase');
  assert.match(config, /const SUPABASE_ANON\s*=\s*'[^']+'/, 'config.js debe tener una clave pública');
  assert.doesNotMatch(config, /sb_secret_/i, 'no se debe incluir una clave secreta en config.js');
  assert.match(config, /MODO_DEMO\s*=\s*SUPABASE_URL\.includes\('TU-PROYECTO'\)/);

  for (const pagina of ['index.html', 'admin.html', 'contacto.html', 'login.html', 'terrenos.html']) {
    const html = fs.readFileSync(__dirname + '/' + pagina, 'utf8');
    assert.match(html, /src="js\/vendor\/supabase\.js"/, `${pagina} debe cargar Supabase desde el sitio`);
    assert.doesNotMatch(html, /cdn\.jsdelivr\.net\/npm\/@supabase\/supabase-js/, `${pagina} no debe cargar Supabase desde jsDelivr`);
  }

  // Terrenos
  const lista = await Datos.terrenos();
  assert.ok(lista.length >= 4, 'faltan terrenos de ejemplo');
  assert.deepStrictEqual(Object.keys(ESTADOS), ['disponible', 'reservado', 'vendido']);

  await Datos.crearTerreno({ nombre: 'Prueba', precio_uf: 5000, superficie_m2: 30000, fotos: ['a.jpg', 'b.jpg'] });
  let creado = (await Datos.terrenos()).find(t => t.nombre === 'Prueba');
  assert.strictEqual(creado.estado, 'disponible');
  assert.deepStrictEqual(creado.fotos, ['a.jpg', 'b.jpg']);

  await Datos.editarTerreno(creado.id, { estado: 'vendido', precio_uf: 5100 });
  creado = (await Datos.terrenos()).find(t => t.id === creado.id);
  assert.strictEqual(creado.estado, 'vendido');
  assert.strictEqual(creado.precio_uf, 5100);

  await Datos.borrarTerreno(creado.id);
  assert.strictEqual((await Datos.terrenos()).length, lista.length);

  // Mensajes y consultas
  await Datos.crearMensaje('Ana', 'ana@test.cl', 'Hola', 'Lote 14 · Los Helechos');
  const mensajes = await Datos.mensajes();
  assert.strictEqual(mensajes.length, 1);
  assert.strictEqual(mensajes[0].terreno, 'Lote 14 · Los Helechos');

  // Configuración
  assert.strictEqual((await Datos.config()).nombre_empresa, 'Parcelas Valle del Sol');
  assert.strictEqual((await Datos.config()).whatsapp, '+56912345678');
  assert.strictEqual((await Datos.config()).faq1_pregunta, '¿De qué tamaño son los terrenos?');
  await Datos.guardarConfig({ whatsapp: '56999999999' });
  assert.strictEqual((await Datos.config()).whatsapp, '56999999999');
  await Datos.guardarConfig({ faq1_pregunta: '¿Se pueden editar las preguntas?' });
  assert.strictEqual((await Datos.config()).faq1_pregunta, '¿Se pueden editar las preguntas?');

  // Login
  assert.strictEqual(await Datos.haySesion(), false);
  assert.strictEqual(await Datos.esAdmin(), false);
  assert.strictEqual((await Datos.login('demo@demo.com', 'mala')).ok, false);
  assert.strictEqual((await Datos.login('demo@demo.com', 'demo123')).ok, true);
  assert.strictEqual(await Datos.haySesion(), true);
  assert.strictEqual(await Datos.esAdmin(), true);
  await Datos.logout();
  assert.strictEqual(await Datos.haySesion(), false);
  assert.strictEqual(await Datos.esAdmin(), false);

  // Importador
  assert.strictEqual(numero('10.000 UF'), 10000);
  assert.strictEqual(numero('5,05'), 5.05);
  assert.strictEqual(numero('50.500 m²'), 50500);
  const r = prepararImportacion([
    { Nombre: 'Los Pinos', Lote: 'L-1', 'Precio UF': '8.500', Hectáreas: '4,5', Estado: 'Libre' },
    { Nombre: 'Los Pinos', Lote: 'L-1', 'Precio UF': '8.500', Hectáreas: '4,5' },       // repetida
    { Nombre: 'Sin precio', Lote: 'L-2', 'Precio UF': '', Hectáreas: '3' },              // error
    { Nombre: '', Lote: '', 'Precio UF': '', Hectáreas: '' },                            // relleno
  ], []);
  assert.strictEqual(r.terrenos.length, 1);
  assert.strictEqual(r.terrenos[0].superficie_m2, 45000);
  assert.strictEqual(r.terrenos[0].precio_uf, 8500);
  assert.strictEqual(r.terrenos[0].estado, 'disponible');
  assert.strictEqual(r.duplicados, 1);
  assert.strictEqual(r.errores.length, 1);
  assert.deepStrictEqual(prepararImportacion([{ Foo: 1 }], []).columnasFaltantes, ['nombre', 'precio_uf', 'superficie_m2']);

  console.log('OK: todo en orden');
})().catch(e => { console.error('FALLÓ:', e.message); process.exit(1); });
