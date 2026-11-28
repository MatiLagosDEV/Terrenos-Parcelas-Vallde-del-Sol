# Parcelas Valle del Sol — sitio web de terrenos

Sitio estático (HTML + CSS + JavaScript, sin compilar) para publicar terrenos con sus fotos y detalles, con panel de administración protegido por login.

Funciona de dos maneras **con el mismo código**:

| Modo | Cuándo | Dónde se guardan los datos |
|---|---|---|
| **Demo** | Copia `js/config.example.js` como `js/config.js` y conserva `TU-PROYECTO` | En el navegador (localStorage) |
| **Real** | Al pegar tus credenciales de Supabase | En tu base de datos Supabase |

## Estructura

```
index.html        Portada (cifras, razones, terrenos destacados)
terrenos.html     Lista con búsqueda, filtros por estado y orden
contacto.html     Formulario de contacto
login.html        Acceso al panel (Supabase Auth)
admin.html        Panel: terrenos, consultas y configuración
css/style.css     Estilos (azul marino y dorado del logo)
js/config.js      Configuración local (ignorada por Git)
js/config.example.js Plantilla segura para crear config.js
js/vendor/        Cliente Supabase local y su licencia MIT
js/datos.js       Capa de datos: demo y Supabase con los mismos métodos
js/layout.js      Encabezado, pie, botón de WhatsApp y textos editables
js/ui-terrenos.js Tarjetas y ventana de detalle (galería, datos, consulta)
js/importar.js    Importa terrenos desde .xlsx / .csv
sql/supabase-setup.sql   Tablas, permisos y bucket de fotos
test-demo.js      Prueba de la lógica (node test-demo.js)
img/              Logo y favicon
```

## 1. Verlo en tu computador (modo demo)

Después de clonar el repositorio, copia `js/config.example.js` como `js/config.js`.
Ese archivo local está en `.gitignore` y no se sube a GitHub.

```bash
python3 -m http.server 8000
```

Abre http://localhost:8000 (no con doble clic: algunos navegadores bloquean el guardado).
Panel: http://localhost:8000/login.html — usuario `demo@demo.com`, contraseña `demo123`.

Para borrar los datos de prueba: F12 → Application → Local Storage → borrar `vds_demo_v1`.

## 2. Conectar tu base de datos (modo real)

**Paso 1 — Proyecto.** Crea una cuenta en https://supabase.com y un proyecto nuevo.

**Paso 2 — Tablas.** SQL Editor → New query → pega TODO `sql/supabase-setup.sql` → Run. Debe terminar en "Success". Crea `terrenos`, `mensajes`, `configuracion`, `admins`, el bucket `imagenes` y las reglas de seguridad.

**Paso 3 — Usuario administrador** (las tres cosas son necesarias):

1. Authentication → Users → Add user → email y contraseña, con *Auto Confirm User*.
2. Authentication → Providers → Email → **apaga "Enable sign ups"**. La anon key es pública; con el registro abierto cualquiera podría crearse una cuenta.
3. Copia el UID del usuario y corre en el SQL Editor:

   ```sql
   INSERT INTO admins (id, email)
   VALUES ('PEGA-AQUI-EL-UID', 'correo@del-admin.cl')
   ON CONFLICT (id) DO NOTHING;
   ```

   Estar logueado y tener permisos son cosas distintas: el permiso lo da la tabla `admins`.

**Paso 4 — Credenciales.** Settings → API. Copia *Project URL* y la clave *publishable* (o *anon public*) en tu `js/config.js` local. El sitio pasa solo a modo real. Nunca pongas una clave *secret* o `service_role` en el sitio. Como es una web estática, la URL y la clave pública se envían al navegador; la seguridad depende de las políticas RLS.

## 3. Uso del panel

- **Terrenos:** crear, editar, borrar, cambiar el estado (disponible / reservado / vendido) desde la tabla, subir varias fotos (la primera es la portada), importar una planilla y exportar CSV.
- **Consultas:** mensajes del formulario y consultas hechas desde cada terreno.
- **Configuración:** nombre, textos de la portada, preguntas y respuestas frecuentes, WhatsApp, teléfono, email y valor de la UF.

Cada terreno tiene un enlace directo, por ejemplo `terrenos.html#lote-14`.

## Seguridad

- El público solo puede **ver** terrenos y **escribir** mensajes. Solo quien está en `admins` puede modificar o leer mensajes.
- `notas_internas` no es visible para el público: se restringe por columna en la base.
- El estado y el precio se validan en la base de datos, no solo en el formulario.
- Las fotos se reducen en el navegador antes de subir; el bucket limita tamaño (3 MB) y tipo.
