// Nibble: lógica de la Edge Function run-code (ejecuta Java y C++ en Judge0).
// Sin dependencias, para probarla en Node (scripts/test-run-code.mjs) con dependencias falsas.
// index.ts le pasa las reales: quién es el usuario, gastar cuota y llamar a Judge0.
//
// Petición:  POST { lang: 'java' | 'cpp', code, input } con la sesión del usuario (Authorization: Bearer ...).
// Respuesta: 200 { out, err, type, cut, remaining }  type: null | 'Compile' | 'Runtime' | 'Timeout' | 'Internal'
//            401 sin sesión · 403 origen no permitido · 413 código demasiado largo · 429 sin cuota · 502 Judge0 falló

export const MAX_CODE = 20 * 1024;   // bytes de código + entrada
export const MAX_OUT = 10 * 1024;    // salida y errores, cada uno
export const WALL_S = 10;            // tiempo real máximo de la ejecución
// Lenguajes de Judge0 CE (se pueden cambiar con JUDGE0_JAVA_ID y JUDGE0_CPP_ID).
export const LANG_IDS = { java: 62, cpp: 54 };

const enc = new TextEncoder();
const bytes = s => enc.encode(s).length;
const cut = s => { const b = enc.encode(String(s || '')); return b.length <= MAX_OUT ? [String(s || ''), false] : [new TextDecoder().decode(b.slice(0, MAX_OUT)), true]; };
const b64 = s => { let bin = ''; for (const c of enc.encode(s)) bin += String.fromCharCode(c); return btoa(bin); };
const unb64 = s => (s ? new TextDecoder().decode(Uint8Array.from(atob(s), c => c.charCodeAt(0))) : '');

// CORS solo para los orígenes de la web (ALLOWED_ORIGINS, separados por comas).
export function corsHeaders(origin, allowed) {
  const ok = !!origin && allowed.includes(origin);
  return ok ? { 'Access-Control-Allow-Origin': origin, 'Vary': 'Origin', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Max-Age': '600' } : null;
}

// Cuerpo para Judge0: sin red, con límites de CPU, memoria, tiempo y archivos.
export function submission(lang, code, input, env = {}) {
  const id = +(lang === 'java' ? env.JUDGE0_JAVA_ID || LANG_IDS.java : env.JUDGE0_CPP_ID || LANG_IDS.cpp);
  return { language_id: id, source_code: b64(code), stdin: b64(input || ''), cpu_time_limit: 5, wall_time_limit: WALL_S, memory_limit: 256000,
    max_file_size: 1024, enable_network: false, redirect_stderr_to_stdout: false };
}

// Respuesta de Judge0 -> lo que ve la app. status.id: 3 bien, 5 tiempo, 6 compilación, 7-12 error al ejecutar.
export function mapResult(r) {
  const st = (r && r.status && r.status.id) || 13;
  const [out, c1] = cut(unb64(r && r.stdout));
  let err = st === 6 ? unb64(r.compile_output) : unb64(r && r.stderr);
  if (!err && st >= 7 && st <= 12) err = (r.status && r.status.description) || 'Runtime error';
  const [e, c2] = cut(err);
  const type = st === 3 ? null : st === 6 ? 'Compile' : st === 5 ? 'Timeout' : st >= 7 && st <= 12 ? 'Runtime' : 'Internal';
  return { out, err: e, type, cut: c1 || c2 };
}

const json = (status, body, cors) => new Response(JSON.stringify(body), { status, headers: Object.assign({ 'Content-Type': 'application/json' }, cors || {}) });

/* deps: { env, getUser(token) -> { id } | null, consume(userId, limit) -> quedan (>= 0) o -1, judge0(body) -> respuesta de Judge0 } */
export async function handle(req, deps) {
  const { env } = deps;
  const allowed = String(env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
  const origin = req.headers.get('origin');
  const cors = corsHeaders(origin, allowed);
  if (origin && !cors) return json(403, { error: 'origin' });
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors || {} });
  if (req.method !== 'POST') return json(405, { error: 'method' }, cors);

  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const user = token ? await deps.getUser(token) : null;
  if (!user) return json(401, { error: 'auth' }, cors);

  // Un cuerpo enorme se rechaza por su cabecera, antes de leerlo en memoria.
  if (+req.headers.get('content-length') > MAX_CODE * 2) return json(413, { error: 'size' }, cors);
  const raw = await req.text();
  if (bytes(raw) > MAX_CODE * 2) return json(413, { error: 'size' }, cors);
  let body;
  try { body = JSON.parse(raw); } catch (e) { return json(400, { error: 'json' }, cors); }
  const { lang, code, input = '' } = body || {};
  if (!Object.hasOwn(LANG_IDS, lang) || typeof code !== 'string' || typeof input !== 'string' || !code.trim()) return json(400, { error: 'input' }, cors);
  if (bytes(code) + bytes(input) > MAX_CODE) return json(413, { error: 'size' }, cors);

  const limit = Math.max(1, +env.RUN_DAILY_LIMIT || 50);
  const remaining = await deps.consume(user.id, limit);
  if (remaining < 0) return json(429, { error: 'quota', limit }, cors);

  let r;
  try { r = await deps.judge0(submission(lang, code, input, env)); } catch (e) { return json(502, { error: 'runner' }, cors); }
  return json(200, Object.assign(mapResult(r), { remaining }), cors);
}
