// Pruebas de la Edge Function run-code (supabase/functions/run-code/logic.js) con dependencias falsas:
// sin sesión 401, sin cuota 429, origen ajeno 403, tamaño 413, y cómo se traduce la respuesta de Judge0.
// También comprueba que ninguna clave de Judge0 ni la service_role aparece en lo que se sirve al navegador.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { handle, mapResult, submission, MAX_OUT } from '../supabase/functions/run-code/logic.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ORIGIN = 'https://nibble.example';
const b64 = s => Buffer.from(s, 'utf8').toString('base64');

function deps(over = {}) {
  const calls = { consume: 0, judge0: [] };
  return {
    calls,
    env: { ALLOWED_ORIGINS: ORIGIN, RUN_DAILY_LIMIT: '3' },
    getUser: async token => (token === 'ok' ? { id: 'u1' } : null),
    consume: async () => { calls.consume++; return 2; },
    judge0: async body => { calls.judge0.push(body); return { status: { id: 3 }, stdout: b64('Hola, Kibi\n42\n') }; },
    ...over,
  };
}
const req = (body, { token = 'ok', origin = ORIGIN, method = 'POST' } = {}) => new Request('https://x/functions/v1/run-code', {
  method, headers: Object.assign({ 'content-type': 'application/json' }, token ? { authorization: 'Bearer ' + token } : {}, origin ? { origin } : {}),
  body: method === 'POST' ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined,
});
const java = { lang: 'java', code: 'public class Main { public static void main(String[] a) { System.out.println(42); } }', input: '' };

test('sin sesión: 401 y no gasta cuota ni llama a Judge0', async () => {
  for (const token of ['', 'falso']) {
    const d = deps(), r = await handle(req(java, { token }), d);
    assert.equal(r.status, 401);
    assert.equal(d.calls.consume, 0);
    assert.equal(d.calls.judge0.length, 0);
  }
});

test('sin cuota: 429 con el límite y sin llamar a Judge0', async () => {
  const d = deps({ consume: async () => -1 }), r = await handle(req(java), d);
  assert.equal(r.status, 429);
  assert.deepEqual(await r.json(), { error: 'quota', limit: 3 });
  assert.equal(d.calls.judge0.length, 0);
});

test('CORS: solo el origen de la web; otro origen recibe 403', async () => {
  const ok = await handle(req(java), deps());
  assert.equal(ok.headers.get('access-control-allow-origin'), ORIGIN);
  assert.equal((await handle(req(java, { origin: 'https://malo.example' }), deps())).status, 403);
  const pre = await handle(req(null, { method: 'OPTIONS' }), deps());
  assert.equal(pre.status, 204);
});

test('entrada no válida o demasiado larga', async () => {
  assert.equal((await handle(req({ lang: 'python', code: 'x' }), deps())).status, 400);
  assert.equal((await handle(req('{no es json'), deps())).status, 400);
  assert.equal((await handle(req({ lang: 'cpp', code: 'x'.repeat(21 * 1024) }), deps())).status, 413);
  // Por la cabecera Content-Length, sin llegar a leer el cuerpo.
  const big = { method: 'POST', headers: new Headers({ authorization: 'Bearer ok', origin: ORIGIN, 'content-length': String(50 * 1024 * 1024) }), text: () => { throw new Error('ha leído el cuerpo'); } };
  assert.equal((await handle(big, deps())).status, 413);
});

test('ejecución correcta: salida, cuota restante y Judge0 sin red con límites', async () => {
  const d = deps(), r = await handle(req(java), d), body = await r.json();
  assert.equal(r.status, 200);
  assert.deepEqual(body, { out: 'Hola, Kibi\n42\n', err: '', type: null, cut: false, remaining: 2 });
  const sub = d.calls.judge0[0];
  assert.equal(sub.language_id, 62);
  assert.equal(sub.enable_network, false);
  assert.equal(sub.wall_time_limit, 10);
  assert.equal(Buffer.from(sub.source_code, 'base64').toString(), java.code);
  assert.equal(submission('cpp', 'int main(){}', '', {}).language_id, 54);
});

test('Judge0 caído: 502', async () => {
  assert.equal((await handle(req(java), deps({ judge0: async () => { throw new Error('x'); } }))).status, 502);
});

test('errores: compilación, ejecución y tiempo se distinguen; la salida se corta a 10 KB', () => {
  assert.deepEqual(mapResult({ status: { id: 6 }, compile_output: b64('Main.java:1: error: ; expected') }),
    { out: '', err: 'Main.java:1: error: ; expected', type: 'Compile', cut: false });
  const rt = mapResult({ status: { id: 11, description: 'Runtime Error (NZEC)' }, stdout: b64('antes\n'), stderr: b64('Exception in thread "main" java.lang.ArithmeticException: / by zero') });
  assert.equal(rt.type, 'Runtime');
  assert.equal(rt.out, 'antes\n');
  assert.match(rt.err, /ArithmeticException/);
  assert.equal(mapResult({ status: { id: 5 } }).type, 'Timeout');
  const big = mapResult({ status: { id: 3 }, stdout: b64('a'.repeat(MAX_OUT + 500)) });
  assert.equal(big.out.length, MAX_OUT);
  assert.equal(big.cut, true);
});

test('ninguna clave de Judge0 ni service_role en lo que se sirve al navegador', () => {
  const files = ['index.html', 'curso.html', 'sandbox.html', 'assets/site/site.js', 'assets/site/early.js', ...fs.readdirSync(path.join(ROOT, 'assets/js'), { recursive: true }).filter(f => f.endsWith('.js')).map(f => 'assets/js/' + f.split(path.sep).join('/'))];
  for (const f of files) {
    const s = fs.readFileSync(path.join(ROOT, f), 'utf8');
    // JWT con role service_role (en base64: c2VydmljZV9yb2xl) o clave secreta nueva de Supabase (sb_secret_).
    assert.doesNotMatch(s, /X-RapidAPI-Key|JUDGE0_|c2VydmljZV9yb2xl|sb_secret_/, f);
  }
});
