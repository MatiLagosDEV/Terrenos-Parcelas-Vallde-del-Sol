// =====================================================================
//  ÚNICO ARCHIVO QUE HAY QUE EDITAR PARA CONECTAR LA BASE DE DATOS
//
//  Estos valores son de EJEMPLO. Mientras la URL tenga "TU-PROYECTO" el
//  sitio funciona en MODO DEMO (los datos viven solo en el navegador).
//
//  Para pasar a MODO REAL pega tus credenciales de Supabase:
//  Supabase -> Settings -> API -> "Project URL" y "anon public key".
// =====================================================================

const SUPABASE_URL  = 'https://TU-PROYECTO.supabase.co';
const SUPABASE_ANON = 'TU_ANON_PUBLIC_KEY';

// No lo cambies: se decide solo según la URL de arriba.
const MODO_DEMO = SUPABASE_URL.includes('TU-PROYECTO');
