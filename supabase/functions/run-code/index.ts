// Nibble: Edge Function run-code. Ejecuta Java y C++ en Judge0 para usuarios con sesión, con cuota diaria.
// La lógica (y sus pruebas) está en logic.js; aquí solo se conectan Supabase y Judge0.
//
// Secretos (Supabase > Edge Functions > Secrets; nunca en el navegador ni en el repositorio):
//   JUDGE0_URL        p. ej. https://judge0-ce.p.rapidapi.com o la dirección de un Judge0 propio
//   JUDGE0_KEY        clave de RapidAPI (vacía si el Judge0 es propio y no la pide)
//   JUDGE0_HOST       cabecera X-RapidAPI-Host (solo con RapidAPI), p. ej. judge0-ce.p.rapidapi.com
//   JUDGE0_TOKEN      Judge0 propio: el mismo valor que AUTHN_TOKEN en su judge0.conf (va en la cabecera X-Auth-Token)
//   ALLOWED_ORIGINS   orígenes de la web separados por comas, p. ej. https://pouchbyte.com
//   RUN_DAILY_LIMIT   ejecuciones por usuario y día (50 si no se pone)
//   JUDGE0_JAVA_ID / JUDGE0_CPP_ID   ids de lenguaje si tu Judge0 no usa los de Judge0 CE (62 y 54)
// SUPABASE_URL, SUPABASE_ANON_KEY y SUPABASE_SERVICE_ROLE_KEY los pone Supabase solo.
// Publicar: supabase functions deploy run-code
import { createClient } from 'npm:@supabase/supabase-js@2.121.0';
import { handle, WALL_S } from './logic.js';

const env = Deno.env.toObject();
const admin = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });

Deno.serve(req => handle(req, {
  env,
  // El token lo firma Supabase Auth: getUser lo comprueba contra el servidor (no basta con decodificarlo).
  async getUser(token: string) {
    const { data, error } = await admin.auth.getUser(token);
    return error || !data.user ? null : { id: data.user.id };
  },
  async consume(userId: string, limit: number) {
    const { data, error } = await admin.rpc('consume_run_quota', { p_user: userId, p_limit: limit });
    if (error) throw error;
    return data as number;
  },
  async judge0(body: unknown) {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (env.JUDGE0_KEY) headers['X-RapidAPI-Key'] = env.JUDGE0_KEY;
    if (env.JUDGE0_HOST) headers['X-RapidAPI-Host'] = env.JUDGE0_HOST;
    if (env.JUDGE0_TOKEN) headers['X-Auth-Token'] = env.JUDGE0_TOKEN;
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), (WALL_S + 8) * 1000);
    try {
      const res = await fetch(`${env.JUDGE0_URL.replace(/\/$/, '')}/submissions?base64_encoded=true&wait=true`, { method: 'POST', headers, body: JSON.stringify(body), signal: ctl.signal });
      if (!res.ok) throw new Error('judge0 ' + res.status);
      return await res.json();
    } finally { clearTimeout(timer); }
  },
}));
