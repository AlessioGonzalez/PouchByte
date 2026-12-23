// Nibble: Edge Function delete-account. Borra la cuenta del usuario que la llama (con su sesión) y, en cascada,
// todos sus datos: progreso, historial, sugerencias, cuota de ejecución, perfil de liga, amigos y reportes.
// La lógica (y sus pruebas) está en logic.js; aquí solo se conecta Supabase.
//
// Secretos (Supabase > Edge Functions > Secrets): ALLOWED_ORIGINS, los mismos orígenes que run-code.
// SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY los pone Supabase solo (la service_role nunca llega al navegador).
// Publicar: supabase functions deploy delete-account
import { createClient } from 'npm:@supabase/supabase-js@2.121.0';
import { handle } from './logic.js';

const env = Deno.env.toObject();
const admin = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });

Deno.serve(req => handle(req, {
  env,
  // El token lo firma Supabase Auth: getUser lo comprueba contra el servidor (no basta con decodificarlo).
  async getUser(token: string) {
    const { data, error } = await admin.auth.getUser(token);
    return error || !data.user ? null : { id: data.user.id };
  },
  async deleteUser(id: string) {
    const { error } = await admin.auth.admin.deleteUser(id);
    if (error) throw error;
  },
}));
