// Pruebas de la Edge Function delete-account (supabase/functions/delete-account/logic.js) con dependencias falsas:
// solo borra con sesión y confirmación expresa, solo al propio usuario, y con CORS limitado a la web.
import test from 'node:test';
import assert from 'node:assert/strict';
import { handle } from '../supabase/functions/delete-account/logic.js';

const ORIGIN = 'https://nibble.example';
function deps(over = {}) {
  const deleted = [];
  return { deleted, env: { ALLOWED_ORIGINS: ORIGIN }, getUser: async tk => (tk === 'ok' ? { id: 'u1' } : null), deleteUser: async id => { deleted.push(id); }, ...over };
}
const req = (body, { token = 'ok', origin = ORIGIN, method = 'POST' } = {}) => new Request('https://x/functions/v1/delete-account', {
  method, headers: Object.assign({ 'content-type': 'application/json' }, token ? { authorization: 'Bearer ' + token } : {}, origin ? { origin } : {}),
  body: method === 'POST' ? JSON.stringify(body) : undefined,
});

test('delete-account: con sesión y confirm: true borra solo al propio usuario', async () => {
  const d = deps(), r = await handle(req({ confirm: true }), d);
  assert.equal(r.status, 200);
  assert.deepEqual(d.deleted, ['u1']);
  assert.equal(r.headers.get('access-control-allow-origin'), ORIGIN);
});

test('delete-account: sin sesión, sin confirmación u origen ajeno no borra nada', async () => {
  for (const [r, code] of [[req({ confirm: true }, { token: '' }), 401], [req({ confirm: true }, { token: 'malo' }), 401],
    [req({ confirm: 'si' }), 400], [req({}), 400], [req({ confirm: true }, { origin: 'https://malo.example' }), 403], [req(null, { method: 'GET' }), 405]]) {
    const d = deps();
    assert.equal((await handle(r, d)).status, code);
    assert.deepEqual(d.deleted, []);
  }
});

test('delete-account: si Supabase falla, responde 500 (la app no cierra la sesión)', async () => {
  const r = await handle(req({ confirm: true }), deps({ deleteUser: async () => { throw new Error('x'); } }));
  assert.equal(r.status, 500);
});

test('delete-account: responde al preflight CORS de la web', async () => {
  const r = await handle(new Request('https://x', { method: 'OPTIONS', headers: { origin: ORIGIN } }), deps());
  assert.equal(r.status, 204);
});
