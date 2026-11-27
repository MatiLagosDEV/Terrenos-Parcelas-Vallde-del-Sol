-- =========================================================
--  Parcelas Valle del Sol — setup completo de Supabase
--  Copia TODO este archivo y pégalo en:  Supabase -> SQL Editor -> Run
--  Se puede volver a correr sin romper nada.
-- =========================================================

-- ---------- 0. QUIÉN ES ADMIN ----------
-- La anon key es pública (va en js/config.js). Sin esta tabla, cualquiera que
-- se registre con ella quedaría como `authenticated` y podría editar terrenos.
-- El permiso no es "estar logueado": es "estar en esta lista".
CREATE TABLE IF NOT EXISTS admins (
  id        uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email     text,
  creado_at timestamptz DEFAULT now()
);

ALTER TABLE admins ENABLE ROW LEVEL SECURITY;

-- Cada admin solo puede verse a sí mismo; nadie se agrega desde el sitio.
DROP POLICY IF EXISTS admins_se_ve_a_si_mismo ON admins;
CREATE POLICY admins_se_ve_a_si_mismo ON admins
  FOR SELECT TO authenticated USING (id = auth.uid());

-- SECURITY DEFINER para consultar `admins` desde las políticas sin chocar con
-- su propia RLS. `SET search_path` es obligatorio (evita secuestro de la función).
CREATE OR REPLACE FUNCTION es_admin() RETURNS boolean AS $$
  SELECT EXISTS (SELECT 1 FROM public.admins WHERE id = auth.uid());
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp;

GRANT EXECUTE ON FUNCTION es_admin TO anon, authenticated;

-- ---------- 1. TERRENOS ----------
CREATE TABLE IF NOT EXISTS terrenos (
  id              uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  nombre          text NOT NULL,
  codigo          text,
  precio_uf       integer NOT NULL CHECK (precio_uf >= 0),
  superficie_m2   integer NOT NULL CHECK (superficie_m2 > 0),
  estado          text NOT NULL DEFAULT 'disponible',   -- disponible | reservado | vendido
  ubicacion       text,
  descripcion     text,
  caracteristicas text[] NOT NULL DEFAULT '{}',
  fotos           text[] NOT NULL DEFAULT '{}',         -- URLs; la primera es la portada
  notas_internas  text,                                 -- solo para el panel
  created_at      timestamptz DEFAULT now()
);

ALTER TABLE terrenos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS terrenos_lectura_publica ON terrenos;
CREATE POLICY terrenos_lectura_publica ON terrenos
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS terrenos_admin ON terrenos;
CREATE POLICY terrenos_admin ON terrenos
  FOR ALL TO authenticated USING (es_admin()) WITH CHECK (es_admin());

-- El estado lo valida la base, no el formulario.
ALTER TABLE terrenos DROP CONSTRAINT IF EXISTS terrenos_estado_valido;
ALTER TABLE terrenos ADD CONSTRAINT terrenos_estado_valido
  CHECK (estado IN ('disponible', 'reservado', 'vendido'));

-- La RLS filtra FILAS, no columnas. Para que el público no pueda pedir
-- ?select=* y llevarse `notas_internas`, se concede SELECT solo por columna.
REVOKE SELECT ON terrenos FROM anon;
GRANT  SELECT (id, nombre, codigo, precio_uf, superficie_m2, estado, ubicacion,
               descripcion, caracteristicas, fotos, created_at) ON terrenos TO anon;

-- ---------- 2. MENSAJES (contacto y consultas por terreno) ----------
CREATE TABLE IF NOT EXISTS mensajes (
  id         uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  nombre     text NOT NULL,
  contacto   text NOT NULL,          -- email o teléfono
  texto      text NOT NULL,
  terreno    text,                   -- "Lote 14 · Los Helechos" si viene desde un terreno
  created_at timestamptz DEFAULT now()
);

ALTER TABLE mensajes ENABLE ROW LEVEL SECURITY;

-- Cualquiera puede ESCRIBIR un mensaje, pero solo un admin puede LEERLOS.
DROP POLICY IF EXISTS mensajes_escritura_publica ON mensajes;
CREATE POLICY mensajes_escritura_publica ON mensajes
  FOR INSERT TO anon, authenticated WITH CHECK (
    length(nombre)   BETWEEN 1 AND 200 AND
    length(contacto) BETWEEN 3 AND 200 AND
    length(texto)    BETWEEN 1 AND 2000 AND
    (terreno IS NULL OR length(terreno) <= 300)
  );

DROP POLICY IF EXISTS mensajes_admin ON mensajes;
CREATE POLICY mensajes_admin ON mensajes
  FOR ALL TO authenticated USING (es_admin()) WITH CHECK (es_admin());

-- ---------- 3. CONFIGURACIÓN DEL SITIO ----------
CREATE TABLE IF NOT EXISTS configuracion (
  clave text PRIMARY KEY,
  valor text
);

ALTER TABLE configuracion ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS configuracion_lectura_publica ON configuracion;
CREATE POLICY configuracion_lectura_publica ON configuracion
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS configuracion_admin ON configuracion;
CREATE POLICY configuracion_admin ON configuracion
  FOR ALL TO authenticated USING (es_admin()) WITH CHECK (es_admin());

-- Valores de EJEMPLO (cámbialos después desde la pestaña Configuración del panel).
INSERT INTO configuracion (clave, valor) VALUES
  ('nombre_empresa', 'Parcelas Valle del Sol'),
  ('subtitulo',      'Propiedades'),
  ('anio',           '2026'),
  ('email_contacto', 'contacto@ejemplo.cl'),
  ('whatsapp',       '+56912345678'),
  ('telefono',       '+56 9 1234 5678'),
  ('ubicacion',      'Región del Biobío, Chile'),
  ('instagram',      ''),
  ('facebook',       ''),
  ('valor_uf',       '39000'),
  ('titulo_home',    'Terrenos de 3 a 6 hectáreas con proyección de valorización'),
  ('texto_home',     'Parcelas con rol propio, camino ripiado, luz y agua, en un entorno natural a minutos de la ciudad.'),
  ('texto_footer',   'Terrenos en el sur de Chile para vivir, producir o invertir.'),
  ('legal',          'Propiedades Parcelas Valle del Sol. Todos los derechos reservados.')
ON CONFLICT (clave) DO NOTHING;

-- ---------- 4. ALMACÉN DE FOTOS ----------
-- Bucket público. El tamaño y los tipos permitidos los impone el bucket, no el
-- formulario: saltarse la validación del navegador no sirve de nada.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('imagenes', 'imagenes', true, 3145728,
        ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
ON CONFLICT (id) DO UPDATE
  SET public = true,
      file_size_limit = 3145728,
      allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Cualquiera ve las imágenes; solo un admin puede subir, reemplazar o borrar.
DROP POLICY IF EXISTS imagenes_lectura_publica ON storage.objects;
CREATE POLICY imagenes_lectura_publica ON storage.objects
  FOR SELECT TO anon, authenticated USING (bucket_id = 'imagenes');

DROP POLICY IF EXISTS imagenes_admin ON storage.objects;
CREATE POLICY imagenes_admin ON storage.objects
  FOR ALL TO authenticated
  USING (bucket_id = 'imagenes' AND es_admin())
  WITH CHECK (bucket_id = 'imagenes' AND es_admin());

-- ---------- 5. CHEQUEO ----------
-- Si algo de lo anterior se rompiera, este bloque aborta con error.
DO $$
DECLARE
  rid uuid;
  estado_invalido boolean := false;
  precio_invalido boolean := false;
BEGIN
  INSERT INTO terrenos (nombre, precio_uf, superficie_m2)
  VALUES ('__test__', 100, 10000) RETURNING id INTO rid;

  BEGIN
    UPDATE terrenos SET estado = 'lo-que-sea' WHERE id = rid;
    estado_invalido := true;          -- si llega aquí, el CHECK no sirvió
  EXCEPTION WHEN check_violation THEN
    estado_invalido := false;
  END;

  BEGIN
    UPDATE terrenos SET precio_uf = -5 WHERE id = rid;
    precio_invalido := true;
  EXCEPTION WHEN check_violation THEN
    precio_invalido := false;
  END;

  DELETE FROM terrenos WHERE id = rid;

  ASSERT estado_invalido = false, 'terrenos.estado debe rechazar valores fuera de la lista';
  ASSERT precio_invalido = false, 'terrenos.precio_uf debe rechazar valores negativos';
  ASSERT es_admin() = false, 'es_admin() debe ser false para quien no está en la tabla admins';
END $$;

-- =========================================================
--  LISTO. Ahora crea el usuario admin (son 3 pasos):
--
--  1) Authentication -> Users -> Add user -> email + contraseña
--     (marca "Auto Confirm User").
--
--  2) Authentication -> Providers -> Email -> APAGA "Enable sign ups".
--     Si queda encendido, cualquiera puede crearse una cuenta con la anon key.
--
--  3) Copia el UID del usuario recién creado y corre esto en el SQL Editor,
--     reemplazando las dos cosas:
--
--        INSERT INTO admins (id, email)
--        VALUES ('PEGA-AQUI-EL-UID', 'correo@del-admin.cl')
--        ON CONFLICT (id) DO NOTHING;
--
--     Sin este INSERT la persona puede iniciar sesión pero NO puede editar
--     nada: entrar al panel y tener permisos son dos cosas distintas.
--
--  Para agregar otro admin: repite 1) y 3).
--  Para quitarle el acceso a alguien:  DELETE FROM admins WHERE email = '...';
-- =========================================================
