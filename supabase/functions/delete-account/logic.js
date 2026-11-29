// Nibble: lógica de la Edge Function delete-account ("Eliminar mi cuenta", bloque 22). Sin dependencias, para probarla con Node.
// Petición: POST { confirm: true } con la sesión del usuario (Authorization: Bearer ...).
// Borra el usuario de Supabase Auth; las tablas lo tienen con "on delete cascade", así que no queda ninguna fila suya.
// Respuestas: 200 { ok: true } | 400 confirm | 401 auth | 403 origin | 405 method | 500 delete.
import { corsHeaders } from '../run-code/logic.js';

const json = (status, body, cors) => new Response(JSON.stringify(body), { status, headers: Object.assign({ 'Content-Type': 'application/json' }, cors || {}) });

export async function handle(req, deps) {
  const allowed = String(deps.env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
  const origin = req.headers.get('origin');
  const cors = corsHeaders(origin, allowed);
  if (origin && !cors) return json(403, { error: 'origin' });
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors || {} });
  if (req.method !== 'POST') return json(405, { error: 'method' }, cors);
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const user = token ? await deps.getUser(token) : null;
  if (!user) return json(401, { error: 'auth' }, cors);
  let body = null;
  try { body = JSON.parse(await req.text()); } catch (e) { /* cuerpo vacío o no JSON */ }
  // La app pide escribir la palabra de confirmación; aquí se exige que la petición lo diga expresamente.
  if (!body || body.confirm !== true) return json(400, { error: 'confirm' }, cors);
  try { await deps.deleteUser(user.id); } catch (e) { return json(500, { error: 'delete' }, cors); }
  return json(200, { ok: true }, cors);
}
