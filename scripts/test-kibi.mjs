// Pruebas de Kibi, su ropa y los trofeos de liga (assets/js/kibi.js), sin navegador:
//   - el catálogo de piezas es coherente (id único, hueco válido, requisito con formato conocido, dibujo y nombre en 4 idiomas);
//   - con cualquier pieza puesta, Kibi conserva su silueta, sus ojos y sus colores, y el SVG está bien formado;
//   - hay un trofeo por liga y puesto, y el nombre accesible se escapa.
//   node --test scripts/test-kibi.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
globalThis.window = globalThis;
await import(pathToFileURL(path.join(ROOT, 'assets/js/kibi.js')));
await import(pathToFileURL(path.join(ROOT, 'assets/js/kibi-collection.js')));
await import(pathToFileURL(path.join(ROOT, 'assets/js/i18n.js')));
for (const l of ['es', 'en', 'fr', 'it']) await import(pathToFileURL(path.join(ROOT, `assets/js/i18n/${l}.js`)));
const K = globalThis.NibbleKibi, D = globalThis.I18N._dict;
const SLOTS = ['head', 'face', 'neck', 'body', 'sign'];
const REQ = /^(lv:\d+|st:\d+|shop:\d+|lgt:\d|egg_\w+|[a-z0-9]+)$/;

// Etiquetas equilibradas: cada <g>, <svg>, <clipPath>... que se abre se cierra, y en orden.
function balanced(svg) {
  const stack = [];
  for (const m of svg.matchAll(/<(\/?)([a-zA-Z]+)\b[^>]*?(\/?)>/g)) {
    const [, close, tag, self] = m;
    if (self) continue;
    if (!close) stack.push(tag);
    else if (stack.pop() !== tag) return false;
  }
  return stack.length === 0;
}

test('catálogo de piezas: id único, hueco válido, requisito conocido, dibujo y nombre en los 4 idiomas', () => {
  const ids = K.OUTFITS.map(r => r[0]);
  assert.equal(new Set(ids).size, ids.length, 'hay piezas con el mismo id');
  for (const [id, slot, req] of K.OUTFITS) {
    assert.ok(SLOTS.includes(slot), `${id}: hueco ${slot}`);
    assert.ok(req === null || REQ.test(req), `${id}: requisito ${req}`);
    if (req && req.startsWith('shop:')) assert.ok(+req.slice(5) > 0, `${id}: precio`);
    assert.ok(K.KIT[id], `${id}: sin dibujo`);
    for (const l of Object.keys(D)) assert.ok(D[l]['outfit.' + id], `${id}: sin nombre en ${l}`);
  }
  // Las piezas de la capa de detrás existen y son del cuello.
  for (const id of K.BACK) assert.equal(K.OUTFITS.find(r => r[0] === id)?.[1], 'neck', `${id}: capa de detrás`);
});

test('un disfraz exclusivo por liga (10) y todos son ropa', () => {
  assert.equal(K.LGC.length, 10);
  K.LGC.forEach((id, i) => assert.deepEqual(K.OUTFITS.find(r => r[0] === id).slice(1), ['body', 'lgt:' + i]));
});

test('con cualquier pieza puesta, Kibi conserva su silueta, sus ojos y sus colores', () => {
  const silhouette = `<path d="${K.KB_BODY}" fill="${K.KB.fur}" stroke="${K.KB.line}"`;
  for (const mood of ['idle', 'happy', 'sad']) {
    const plain = K.draw(mood, 64, '', {});
    assert.ok(plain.includes(silhouette) && balanced(plain), `Kibi sin ropa (${mood})`);
  }
  for (const [id, slot] of K.OUTFITS) {
    const svg = K.draw('idle', 64, '', { [slot]: id });
    assert.ok(svg.includes(silhouette), `${id}: cambia la silueta de Kibi`);
    assert.equal((svg.match(/class="eye"/g) || []).length, 2, `${id}: tapa o cambia los ojos`);
    assert.ok(balanced(svg), `${id}: SVG mal formado`);
    assert.ok(!/undefined|NaN|\[object/.test(svg), `${id}: valor sin definir en el dibujo`);
  }
  // La ropa se recorta a la silueta (clipPath), así nunca se sale de Kibi.
  for (const [id] of K.OUTFITS.filter(r => r[1] === 'body')) assert.ok(K.draw('idle', 64, '', { body: id }).includes('clip-path="url(#'), `${id}: sin recortar`);
});

test('cada dibujo tiene ids propios: dos Kibi en la misma página no comparten recortes ni degradados', () => {
  const a = K.draw('idle', 64, '', { body: 'lg_acorn' }), b = K.draw('idle', 64, '', { body: 'lg_acorn' });
  const ids = s => [...s.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
  assert.ok(ids(a).length > 0);
  assert.deepEqual(ids(a).filter(x => ids(b).includes(x)), []);
});

test('trofeos: uno por liga y puesto, bien formados, con el puesto y el nombre accesible escapado', () => {
  assert.equal(K.LG_STYLE.length, 10);
  for (let tier = 0; tier < 10; tier++) for (let rank = 1; rank <= 3; rank++) {
    const svg = K.trophy(tier, rank, 48, '', `<b>liga ${tier}</b>`);
    assert.ok(balanced(svg), `trofeo ${tier}/${rank} mal formado`);
    assert.ok(svg.includes(`>${rank}</text>`), `trofeo ${tier}/${rank} sin puesto`);
    assert.ok(svg.includes(`aria-label="&lt;b&gt;liga ${tier}&lt;/b&gt;"`), 'el nombre del trofeo no se escapa');
    assert.ok(svg.includes(K.LG_STYLE[tier].c) && svg.includes(K.RANK_C[rank - 1][0]), `trofeo ${tier}/${rank}: colores`);
  }
});

test('nombres de las 10 ligas y de los textos de trofeos en los 4 idiomas', () => {
  for (const l of Object.keys(D)) {
    for (let i = 0; i < 10; i++) assert.ok(D[l]['lg.tier.' + i], `${l}: falta la liga ${i}`);
    for (const k of ['tr.title', 'tr.none', 'tr.won', 'tr.aria', 'lg.prizes', 'kibi.lockLg', 'kibi.lockedLg']) assert.ok(D[l][k], `${l}: falta ${k}`);
  }
});

test('500 cosméticos, 150 exclusivos de tienda, 50 secretos y 300 restantes', () => {
  const shop = K.OUTFITS.filter(r => r[2]?.startsWith('shop:'));
  const eggs = K.OUTFITS.filter(r => r[2]?.startsWith('egg_'));
  const added = K.OUTFITS.filter(([k]) => k.startsWith('kb_'));
  assert.equal(K.OUTFITS.length, 500);
  assert.equal(shop.length, 150);
  assert.equal(eggs.length, 50);
  assert.equal(K.OUTFITS.length - shop.length - eggs.length, 300);
  assert.equal(added.length, 356);
  assert.equal(new Set(added.map(([k]) => K.KIT[k])).size, added.length);
  assert.equal(shop.filter(([k]) => k.startsWith('kb_hood_') && K.HOODS[k]).length, 14);
  for (const [, , req] of eggs) {
    for (const lang of Object.keys(D)) assert.ok(D[lang]['clue.' + req], req + ' · ' + lang);
    if (req.startsWith('egg_kb_')) assert.ok(K.puzzles[req]?.length);
  }
  for (const [, , req] of added) assert.match(req, /^(lv:[1-9]\d*|shop:[1-9]\d*|egg_kb_\w+)$/);
});

test('la unión del progreso mantiene compras antiguas y nuevas y hallazgos sin duplicar el gasto', async () => {
  await import(pathToFileURL(path.join(ROOT, 'assets/js/order.js')));
  await import(pathToFileURL(path.join(ROOT, 'assets/js/progress.js')));
  const P = globalThis.NibbleProgress, web = P.totals(P.upgrade(null));
  const prices = Object.fromEntries(K.OUTFITS.filter(r => r[2]?.startsWith('shop:')).map(([id, , req]) => [id, Number(req.slice(5))]));
  P.add(web, 'web', { seeds: 400 });
  assert.ok(P.buy(web, 'beret', prices, 10));
  const mac = P.totals(P.upgrade(JSON.parse(JSON.stringify(web))));
  assert.ok(P.buy(mac, 'kb_hood_axolotl', prices, 20));
  P.unlock(web, ['egg_kb_stitch'], 30);
  P.unlock(mac, ['egg_87'], 40);
  web.savedAt = 30; mac.savedAt = 40;
  for (const merged of [P.merge(mac, web), P.merge(web, mac)]) {
    assert.equal(P.balance(merged, prices), 60);
    assert.equal(merged.shop.beret, 10);
    assert.equal(merged.shop.kb_hood_axolotl, 20);
    assert.equal(merged.ach.egg_kb_stitch, 30);
    assert.equal(merged.ach.egg_87, 40);
    assert.equal(P.buy(merged, 'kb_find_stitch', prices), false);
  }
});

test('web abierta: combina cambios del Mac, reintenta un conflicto y descarta lecturas de otra sesión', async () => {
  const { runInNewContext } = await import('node:vm');
  const { readFileSync } = await import('node:fs');
  const ctx = { localStorage: { getItem() {}, setItem() {} }, addEventListener() {} };
  ctx.window = ctx;
  for (const script of ['order', 'progress', 'store']) runInNewContext(readFileSync(path.join(ROOT, 'assets/js/' + script + '.js'), 'utf8'), ctx);
  const store = ctx.SintaxisStore, local = store.state;
  const remote = ctx.NibbleProgress.fresh();
  remote.savedAt = 30; remote.shop.kb_hood_axolotl = 10;
  remote.outfit = { body: 'kb_hood_axolotl' };
  let revision = 2, reads = 0, writes = 0;
  store.user = { id: 'web' }; store.rev = 1;
  store.client = {
    from() { return this; }, select() { return this; }, eq() { return this; },
    async maybeSingle() { reads++; return { data: { state: remote, revision } }; },
    async rpc(name, args) {
      assert.equal(name, 'save_progress');
      writes++;
      if (args.p_revision !== revision) return { data: null };
      assert.equal(args.p_state.ach.egg_kb_stitch, 35);
      assert.equal(args.p_state.shop.beret, 40);
      return { data: ++revision };
    },
  };
  assert.ok(await store.pull('refresh'));
  assert.equal(local.outfit.body, 'kb_hood_axolotl');
  assert.equal(store.rev, 2);
  assert.equal(writes, 0);
  remote.savedAt = 35; remote.ach.egg_kb_stitch = 35; revision++;
  local.savedAt = 40; local.shop.beret = 40;
  await store.push();
  assert.equal(store.state, local);
  assert.equal(local.shop.kb_hood_axolotl, 10);
  assert.equal(local.ach.egg_kb_stitch, 35);
  assert.equal(writes, 2);
  store._timer = 1;
  assert.equal(await store.pull('refresh'), false);
  assert.equal(reads, 2);
  store._timer = null;
  remote.ach.egg_wip = 55; revision++;
  const pending = store.pull('refresh');
  store.user = null;
  assert.equal(await pending, false);
  assert.equal(local.ach.egg_wip, undefined);
});
