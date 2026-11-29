// Pruebas de la restauración de copias (scripts/restore-backup.mjs), sin red: una copia de prueba con el formato
// que escribe export-backup.mjs y un fetch falso en lugar de Supabase.
//   node --test scripts/test-backup.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { check, restore } from './restore-backup.mjs';

const A = '00000000-0000-4000-8000-00000000000a', B = '00000000-0000-4000-8000-00000000000b', GONE = '00000000-0000-4000-8000-00000000000c';
function backup(files) {
  const dir = mkdtempSync(path.join(tmpdir(), 'nibble-backup-'));
  for (const [name, rows] of Object.entries(files)) writeFileSync(path.join(dir, name + '.json'), typeof rows === 'string' ? rows : JSON.stringify(rows));
  return dir;
}

test('una copia buena se da por restaurable y las filas malas se avisan sin pararlo todo', () => {
  const dir = backup({
    // Como las devuelve la API (select=*): con revision y fechas, que la restauración no usa.
    progress: [
      { user_id: A, state: { v: 4, xp: 120 }, revision: 7, updated_at: '2026-11-01T00:00:00Z', created_at: '2026-10-01T00:00:00Z' },
      { user_id: B, state: [], revision: 1 },
      { user_id: 'no-es-un-id', state: {} },
      { user_id: GONE, state: { v: 4 } },
    ],
    users: [{ id: A, email: 'a@nibble.test' }, { id: B, email: 'b@nibble.test' }],
    level_results: [], suggestions: [], events: '{roto',
  });
  try {
    const { rows, problems, counts } = check(dir);
    assert.deepEqual(rows, [{ user_id: A, state: { v: 4, xp: 120 } }]);
    assert.equal(counts.progress, 4);
    assert.equal(problems.length, 4, problems.join('\n'));
    assert.ok(problems.some(p => p.includes(B) && p.includes('no es un objeto')));
    assert.ok(problems.some(p => p.includes('user_id no válido')));
    assert.ok(problems.some(p => p.includes(GONE) && p.includes('users.json')));
    assert.ok(problems.some(p => p.startsWith('events.json no se puede leer')));
  } finally { rmSync(dir, { recursive: true }); }
});

test('sin progress.json la copia no sirve', () => {
  const dir = backup({ users: [] });
  try { const r = check(dir); assert.deepEqual(r.rows, []); assert.ok(r.problems.includes('falta progress.json')); }
  finally { rmSync(dir, { recursive: true }); }
});

test('restaurar: upsert por user_id con una revisión nueva para cada fila y los fallos se devuelven', async () => {
  const calls = [];
  const fake = async (url, opt) => { calls.push({ url, opt, body: JSON.parse(opt.body) }); return calls.length === 2 ? { ok: false, status: 409, text: async () => 'fk' } : { ok: true }; };
  const failed = await restore([{ user_id: A, state: { xp: 1 } }, { user_id: B, state: { xp: 2 } }], { base: 'https://x.supabase.co', key: 'k', fetch: fake, now: 1000 });
  assert.equal(calls.length, 2);
  assert.equal(calls[0].url, 'https://x.supabase.co/rest/v1/progress?on_conflict=user_id');
  assert.match(calls[0].opt.headers.Prefer, /resolution=merge-duplicates/);
  assert.deepEqual(calls[0].body, { user_id: A, state: { xp: 1 }, revision: 1000 });
  assert.equal(calls[1].body.revision, 1001);
  assert.deepEqual(failed, [`${B}: 409 fk`]);
});
