// Restaura el progreso desde una copia hecha con scripts/export-backup.mjs.
//
//   node scripts/restore-backup.mjs backups/2026-11-29                       comprueba la copia, sin tocar nada
//   node scripts/restore-backup.mjs backups/2026-11-29 --apply               sube el progreso de todas las cuentas
//   node scripts/restore-backup.mjs backups/2026-11-29 --apply --user <id>   solo el de esa cuenta
//
// --apply necesita las mismas variables que export-backup.mjs (SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY), solo en
// el entorno de tu terminal, nunca en el repositorio.
// Qué restaura: la fila de progress de cada cuenta que siga existiendo. revision pasa a un número nuevo: los
// dispositivos abiertos ven que cambió, vuelven a leer y unen su copia local con la restaurada en vez de pisarla.
// Qué no restaura: las cuentas y sus contraseñas (solo están en las copias de Supabase), ni level_results,
// suggestions o events: se quedan en la copia para consultarlos.
import { readFileSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_STATE = 524288; // el mismo límite que progress_state_ok en schema.sql

// Lee y comprueba la copia. Devuelve { rows (válidas), problems, counts }.
export function check(dir) {
  const problems = [], counts = {};
  const load = name => {
    const f = path.join(dir, name + '.json');
    if (!existsSync(f)) { problems.push(`falta ${name}.json`); return null; }
    try { const v = JSON.parse(readFileSync(f, 'utf8')); if (!Array.isArray(v)) throw new Error('no es una lista'); counts[name] = v.length; return v; }
    catch (e) { problems.push(`${name}.json no se puede leer: ${e.message}`); return null; }
  };
  const progress = load('progress') || [], users = load('users');
  for (const t of ['level_results', 'suggestions', 'events']) load(t);
  const known = users && new Set(users.map(u => u && u.id));
  const rows = [];
  progress.forEach((r, i) => {
    const where = `progress[${i}]`;
    if (!r || !UUID.test(r.user_id)) return problems.push(`${where}: user_id no válido`);
    if (!r.state || typeof r.state !== 'object' || Array.isArray(r.state)) return problems.push(`${where} (${r.user_id}): state no es un objeto`);
    if (Buffer.byteLength(JSON.stringify(r.state)) >= MAX_STATE) return problems.push(`${where} (${r.user_id}): state ocupa 512 KB o más`);
    if (known && !known.has(r.user_id)) return problems.push(`${where} (${r.user_id}): la cuenta no está en users.json (borrada: no se puede restaurar)`);
    rows.push({ user_id: r.user_id, state: r.state });
  });
  return { rows, problems, counts };
}

// Sube cada fila (upsert por user_id) con una revisión nueva. Devuelve los fallos.
export async function restore(rows, { base, key, fetch: f = fetch, now = Date.now() }) {
  const failed = [];
  for (const [i, r] of rows.entries()) {
    const res = await f(`${base}/rest/v1/progress?on_conflict=user_id`, {
      method: 'POST',
      headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify({ user_id: r.user_id, state: r.state, revision: now + i }),
    });
    if (!res.ok) failed.push(`${r.user_id}: ${res.status} ${(await res.text()).slice(0, 200)}`);
  }
  return failed;
}

async function main() {
  const args = process.argv.slice(2), apply = args.includes('--apply');
  const ui = args.indexOf('--user'), only = ui >= 0 ? args[ui + 1] : null;
  const dir = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--user');
  const fail = msg => { console.error('Error: ' + msg); process.exit(1); };
  if (!dir) fail('indica la carpeta de la copia, p. ej. backups/2026-11-29');
  if (only && !UUID.test(only)) fail('--user necesita el id de la cuenta (uuid)');
  const { rows, problems, counts } = check(path.resolve(dir));
  console.log(Object.entries(counts).map(([t, n]) => `${t}: ${n}`).join(' · '));
  problems.forEach(p => console.log('Aviso: ' + p));
  const todo = only ? rows.filter(r => r.user_id === only) : rows;
  console.log(`${todo.length} filas de progreso listas para restaurar.`);
  if (!apply) { console.log('Solo se ha comprobado la copia. Para subirla, añade --apply.'); return; }
  if (!todo.length) fail('no hay nada que restaurar');
  const base = (process.env.SUPABASE_URL || '').replace(/\/+$/, ''), key = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(base)) fail('SUPABASE_URL debe ser https://<id>.supabase.co (sin /rest/v1).');
  if (!key) fail('falta SUPABASE_SERVICE_ROLE_KEY.');
  const failed = await restore(todo, { base, key });
  failed.forEach(f => console.error('Falló ' + f));
  console.log(`Restauradas ${todo.length - failed.length} de ${todo.length}.`);
  if (failed.length) process.exit(1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) await main();
