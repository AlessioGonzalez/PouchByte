/* Nibble: lógica del progreso, sin interfaz. La usan store.js y app.js, y se prueba en Node
   (scripts/test-progress.mjs).

   - Contadores por dispositivo (state.dev): cada navegador suma en su propia cuenta y al unir dos copias
     se toma el máximo de cada cuenta. Así, si juegas en el móvil y en el PC sin conexión, al sincronizar
     se suman los dos (con un único total, el máximo perdía lo de uno de ellos). Los totales que lee la
     interfaz (xp, stats, courseXp, daily) se recalculan con totals().
     La cuenta "base" guarda lo que había antes de esta versión y se une como antes (máximo).
   - Racha de secciones (state.run): secciones aprobadas seguidas, global entre cursos y niveles.
     Fallar una sección la pone a 0. Una sección ya aprobada (state.passed, o su nivel completado) no suma.
   - Borrar el progreso (resetAt): al unir copias, la copia anterior al último borrado se descarta.
   - Conceptos (dev[].k): aciertos y respuestas por tema, con clave 'curso:día' (el día que enseña el tema).
   - Repaso espaciado (state.review): ejercicios del temario fallados,
     { 'curso:día:índice': [último fallo, último acierto, próximo repaso, aciertos seguidos] } (fechas en ms).
     Un fallo lo pone para mañana; cada acierto en un repaso pendiente lo lleva a 1, 3, 7 y 14 días, y el
     siguiente lo da por aprendido (próximo repaso 0). Las copias antiguas guardaban solo [fallado, arreglado].
   - Logros (state.ach): fecha en que se consiguió cada uno.
   - Energía (state.hearts, heartsTs): como mucho MAXH. Cada sección de un nivel gasta 1 (app.js).
   - Semillas: se ganan en stats.seeds (contador por dispositivo, como la XP) y se gastan en la tienda de Kibi
     (state.shop: { disfraz: fecha de compra }). Lo que queda = ganadas - precio de lo comprado (balance()).
   - Racha con protectores (state.shields): { got: { 'inicio de la racha+día': fecha }, used: { 'día perdido': fecha } }.
     Se gana 1 cada 7 días seguidos (como mucho SHIELD_MAX guardados) y se gasta solo si falta un día. Con
     identificadores en vez de contadores, dos dispositivos que ganan o gastan el mismo protector no lo duplican.
   - Reto diario (state.dch): { 'AAAA-MM-DD': fecha } de los días en que se hizo (da XP una vez al día).
   - Taller de Kibi (state.ws): fecha de cada paso ('curso:ws:proyecto:paso') y proyecto ('curso:ws:proyecto') terminados;
     state.wsSol: pasos en los que se vio la solución (ya no dan XP).
   - v4: las claves usan el identificador del día (order.js), no su número: 'python:py-loops:3' en lugar de
     'python:9:3'. Así reordenar el temario no mueve el progreso. upgrade() convierte las copias v3 con el
     orden actual, y merge() acepta copias v3 y v4 (un dispositivo sin actualizar puede subir una v3). */
(function (g) {
  'use strict';
  const MAXH = 25, SHIELD_MAX = 2;
  const STATS = ['answered', 'correct', 'lessons', 'perfect', 'extras', 'retos', 'seeds'];
  const KEEP_DAYS = 120; // días de actividad que se guardan por dispositivo
  const V = 4;
  const order = c => (g.NibbleOrder && g.NibbleOrder[c]) || [];
  // Las copias v3 se numeraron con el orden de entonces, no con el actual.
  const orderV3 = c => (g.NibbleOrderV3 && g.NibbleOrderV3[c]) || order(c);
  const ALIAS = () => g.NibbleAlias || {};

  const clone = o => JSON.parse(JSON.stringify(o));
  const zeroStats = () => Object.fromEntries(STATS.map(k => [k, 0]));
  const bucket = () => ({ xp: 0, c: {}, s: {}, d: {}, k: {} });
  const dayStr = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const today = () => dayStr(new Date());

  const fresh = () => ({
    v: V, course: 'python', locale: null, theme: 'auto', xp: 0, hearts: MAXH, heartsTs: 0,
    streak: 0, maxStreak: 0, lastDay: null, daily: { day: null, xp: 0 }, goal: 30,
    done: {}, courseXp: {}, sound: true, savedAt: 0, resetAt: 0,
    stats: zeroStats(), dev: {}, run: { cur: 0, best: 0, at: 0 }, passed: {}, review: {}, ach: {}, skill: {}, drafts: {}, ws: {}, wsSol: {},
    shop: {}, shields: { got: {}, used: {} }, dch: {},
  });

  // v3 → v4: cambia el número de día de cada clave ('curso:número:...') por su identificador. off: 0 si el
  // número empieza en 0 (done, passed, review) y 1 si empieza en 1 (aciertos por tema, dev[].k).
  function rekey(map, off) {
    const out = {};
    for (const k in map) {
      const p = k.split(':');
      if (p.length >= 2 && /^\d+$/.test(p[1])) { const id = orderV3(p[0])[+p[1] - off]; if (id) p[1] = id; }
      out[p.join(':')] = map[k];
    }
    return out;
  }
  // Un día que se fusionó con otro (NibbleAlias) pasa sus claves al día que lo contiene; join une dos valores
  // de la misma clave. Sin join, las claves del día fusionado se descartan (el repaso apunta a ejercicios que ya no están).
  function unalias(map, join) {
    const A = ALIAS(), out = {};
    for (const k in map) if (!(k.split(':')[1] in A)) out[k] = map[k];
    if (join) for (const k in map) {
      const p = k.split(':');
      if (!(p[1] in A)) continue;
      p[1] = A[p[1]];
      const nk = p.join(':');
      out[nk] = nk in out ? join(out[nk], map[k]) : map[k];
    }
    return out;
  }
  const sumPair = (a, b) => [a[0] + b[0], a[1] + b[1]];
  // Completa una copia del estado (de cualquier versión anterior) con los campos que falten.
  function upgrade(s) {
    const st = Object.assign(fresh(), s ? clone(s) : {});
    st.stats = Object.assign(zeroStats(), st.stats);
    st.run = Object.assign({ cur: 0, best: 0, at: 0 }, st.run);
    for (const k of ['passed', 'review', 'ach', 'drafts', 'ws', 'wsSol', 'shop', 'dch']) if (!st[k] || typeof st[k] !== 'object') st[k] = {};
    st.shields = { got: Object.assign({}, st.shields && st.shields.got), used: Object.assign({}, st.shields && st.shields.used) };
    if (!s || !s.dev || typeof s.dev !== 'object') {
      // Estado de antes de los contadores por dispositivo: lo que había pasa a la cuenta "base".
      st.dev = {};
      const had = st.xp || STATS.some(k => st.stats[k]);
      if (had) {
        const b = bucket();
        b.xp = st.xp || 0; b.c = Object.assign({}, st.courseXp); b.s = Object.assign({}, st.stats);
        if (st.daily && st.daily.day) b.d[st.daily.day] = { xp: st.daily.xp || 0 };
        st.dev.base = b;
      }
    }
    if (!s || s.v !== V) {
      st.done = rekey(st.done || {}, 0); st.passed = rekey(st.passed, 0); st.review = rekey(st.review, 0);
      for (const id in st.dev) if (st.dev[id] && st.dev[id].k) st.dev[id].k = rekey(st.dev[id].k, 1);
      st.v = V;
    }
    st.done = unalias(st.done, (a, b) => a || b);
    st.passed = unalias(st.passed, (a, b) => a | b);
    for (const k in st.passed) if (st.done[k]) delete st.passed[k];
    st.review = unalias(st.review, null);
    for (const k in st.review) st.review[k] = revEntry(st.review[k]);
    for (const id in st.dev) if (st.dev[id] && st.dev[id].k) st.dev[id].k = unalias(st.dev[id].k, sumPair);
    return st;
  }

  // Recalcula los totales a partir de las cuentas de cada dispositivo.
  function totals(s, day = today()) {
    s.xp = 0; s.courseXp = {}; s.stats = zeroStats(); s.skill = {};
    let dx = 0;
    for (const id in s.dev) {
      const b = s.dev[id];
      s.xp += b.xp || 0;
      for (const c in b.c) s.courseXp[c] = (s.courseXp[c] || 0) + b.c[c];
      for (const k of STATS) s.stats[k] += (b.s && b.s[k]) || 0;
      dx += (b.d && b.d[day] && b.d[day].xp) || 0;
      for (const c in b.k) { const a = s.skill[c] || (s.skill[c] = [0, 0]); a[0] += b.k[c][0]; a[1] += b.k[c][1]; }
    }
    s.daily = { day, xp: dx };
    return s;
  }

  const maxMap = (x = {}, y = {}) => { const m = Object.assign({}, x); for (const k in y) m[k] = Math.max(m[k] || 0, y[k] || 0); return m; };
  // Une mapas de pares [a, b] tomando el máximo de cada posición.
  const maxPairs = (x = {}, y = {}) => { const m = {}; for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) { const a = x[k] || [0, 0], b = y[k] || [0, 0]; m[k] = [Math.max(a[0], b[0]), Math.max(a[1], b[1])]; } return m; };
  function trimDays(d) {
    const keys = Object.keys(d).sort();
    for (const k of keys.slice(0, Math.max(0, keys.length - KEEP_DAYS))) delete d[k];
    return d;
  }
  function mergeBucket(x = bucket(), y = bucket()) {
    const d = {};
    for (const k of new Set([...Object.keys(x.d || {}), ...Object.keys(y.d || {})])) d[k] = maxMap(x.d && x.d[k], y.d && y.d[k]);
    return { xp: Math.max(x.xp || 0, y.xp || 0), c: maxMap(x.c, y.c), s: maxMap(x.s, y.s), d: trimDays(d), k: maxPairs(x.k, y.k) };
  }

  // Une dos copias del progreso del mismo usuario (la local y la de la nube) sin perder nada.
  function merge(a, b) {
    if (!b || (b.v !== 3 && b.v !== V)) return a;
    if (!a || !a.savedAt) return totals(upgrade(b));
    const A = upgrade(a), B = upgrade(b);
    // Si una copia es de antes del último "Borrar progreso", no se une: se queda la borrada.
    if ((A.resetAt || 0) !== (B.resetAt || 0)) return totals((A.resetAt || 0) > (B.resetAt || 0) ? A : B);
    const newer = (A.savedAt || 0) >= (B.savedAt || 0) ? A : B, older = newer === A ? B : A;
    const m = clone(newer);
    m.done = Object.assign({}, older.done, newer.done);
    m.dev = {};
    for (const id of new Set([...Object.keys(A.dev), ...Object.keys(B.dev)])) m.dev[id] = mergeBucket(A.dev[id], B.dev[id]);
    m.passed = {};
    for (const k of new Set([...Object.keys(A.passed), ...Object.keys(B.passed)])) if (!m.done[k]) m.passed[k] = (A.passed[k] || 0) | (B.passed[k] || 0);
    m.run = clone((A.run.at || 0) >= (B.run.at || 0) ? A.run : B.run);
    m.run.best = Math.max(A.run.best || 0, B.run.best || 0, m.run.cur || 0);
    m.maxStreak = Math.max(A.maxStreak || 0, B.maxStreak || 0);
    // Repaso: de cada ejercicio vale lo último que pasó en cualquiera de los dos dispositivos (un repaso hecho
    // en el otro no se pierde); las fechas del último fallo y del último acierto, las más recientes.
    m.review = {};
    for (const k of new Set([...Object.keys(A.review), ...Object.keys(B.review)])) {
      const a = A.review[k], b = B.review[k];
      if (!a || !b) { m.review[k] = (a || b).slice(); continue; }
      const last = r => Math.max(r[0], r[1]), w = last(b) > last(a) || (last(b) === last(a) && b[3] > a[3]) ? b : a;
      m.review[k] = [Math.max(a[0], b[0]), Math.max(a[1], b[1]), w[2], w[3]];
    }
    m.drafts = keepDrafts(Object.assign({}, A.drafts, ...Object.keys(B.drafts).filter(k => !A.drafts[k] || B.drafts[k][0] > A.drafts[k][0]).map(k => ({ [k]: B.drafts[k] }))));
    // Taller de Kibi: pasos y proyectos terminados (fecha) y soluciones vistas. Se une todo; la fecha, la más antigua.
    m.ws = {};
    for (const k of new Set([...Object.keys(A.ws), ...Object.keys(B.ws)])) m.ws[k] = Math.min(A.ws[k] || Infinity, B.ws[k] || Infinity);
    m.wsSol = Object.assign({}, A.wsSol, B.wsSol);
    m.ach = {};
    for (const k of new Set([...Object.keys(A.ach), ...Object.keys(B.ach)])) m.ach[k] = Math.min(A.ach[k] || Infinity, B.ach[k] || Infinity);
    const s = (A.lastDay || '') >= (B.lastDay || '') ? A : B;
    m.streak = s.streak; m.lastDay = s.lastDay;
    // Compras, protectores y retos diarios: se une todo; la fecha, la más antigua.
    const earliest = (x, y) => { const o = {}; for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) o[k] = Math.min(x[k] || Infinity, y[k] || Infinity); return o; };
    m.shop = earliest(A.shop, B.shop);
    m.shields = { got: earliest(A.shields.got, B.shields.got), used: earliest(A.shields.used, B.shields.used) };
    m.dch = trimDays(earliest(A.dch, B.dch));
    return totals(m);
  }

  /* Suma en la cuenta de este dispositivo.
     inc: { xp, course, sec, answered, correct, lessons, perfect, extras, retos, concept ('curso:día') } */
  function add(s, dev, inc, day = today()) {
    const b = s.dev[dev] || (s.dev[dev] = bucket());
    if (!b.k) b.k = {};
    if (inc.concept && inc.answered) { const k = b.k[inc.concept] || (b.k[inc.concept] = [0, 0]); k[0] += inc.correct || 0; k[1] += inc.answered; }
    const d = b.d[day] || (b.d[day] = {});
    if (inc.xp) {
      b.xp += inc.xp; d.xp = (d.xp || 0) + inc.xp;
      if (inc.course) b.c[inc.course] = (b.c[inc.course] || 0) + inc.xp;
    }
    for (const k of STATS) if (inc[k]) b.s[k] = (b.s[k] || 0) + inc[k];
    if (inc.answered) d.n = (d.n || 0) + inc.answered;
    if (inc.correct) d.ok = (d.ok || 0) + inc.correct;
    if (inc.sec) d.sec = (d.sec || 0) + inc.sec;
    trimDays(b.d);
    return totals(s, day);
  }

  /* Racha de secciones. key: 'curso:día:nivel' (como state.done), idx: posición de la sección en el nivel.
     Devuelve 'add' (sumó 1), 'same' (ya estaba aprobada) o 'reset' (fallo: racha a 0). */
  function section(s, key, idx, ok, now = Date.now()) {
    const r = s.run;
    if (!ok) { r.cur = 0; r.at = now; return 'reset'; }
    const bit = 1 << idx;
    if (s.done[key] || ((s.passed[key] || 0) & bit)) return 'same';
    s.passed[key] = (s.passed[key] || 0) | bit;
    r.cur += 1; r.best = Math.max(r.best || 0, r.cur); r.at = now;
    return 'add';
  }
  // Al completar un nivel, state.done ya dice que todas sus secciones están aprobadas.
  function levelDone(s, key) { s.done[key] = true; delete s.passed[key]; }

  /* ---------- repaso espaciado ---------- */
  const REVIEW_MAX = 300, REVIEW_DAYS = [1, 3, 7, 14];
  // Medianoche (hora local) de n días después de t: el repaso está listo desde primera hora de ese día.
  const dayAfter = (t, n) => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + n); return d.getTime(); };
  // Entrada de cualquier versión -> [fallo, acierto, próximo, aciertos]. La antigua [fallado, arreglado]: pendiente
  // desde el día siguiente al fallo si no se arregló; si se arregló, aprendida.
  function revEntry(r) {
    if (!Array.isArray(r)) return [0, 0, 0, REVIEW_DAYS.length + 1];
    const [m = 0, f = 0] = r;
    if (r.length >= 4) return [m, f, r[2] || 0, r[3] || 0];
    return m > f ? [m, f, dayAfter(m, 1), 0] : [m, f, 0, REVIEW_DAYS.length + 1];
  }
  function miss(s, ref, now = Date.now()) {
    const r = s.review[ref] = revEntry(s.review[ref]);
    r[0] = now; r[2] = dayAfter(now, 1); r[3] = 0;
    const keys = Object.keys(s.review);
    // Si sobran, se van primero los aprendidos y después los de actividad más antigua.
    const rank = k => (s.review[k][2] ? 1e15 : 0) + Math.max(s.review[k][0], s.review[k][1]);
    if (keys.length > REVIEW_MAX) keys.sort((a, b) => rank(a) - rank(b)).slice(0, keys.length - REVIEW_MAX).forEach(k => delete s.review[k]);
  }
  // Acierto: si el repaso tocaba, pasa al siguiente plazo (o se da por aprendido). Antes de tiempo no adelanta nada.
  function fix(s, ref, now = Date.now()) {
    const r = s.review[ref];
    if (!r || !r[2]) return;
    r[1] = now;
    if (r[2] > now) return;
    r[3] += 1;
    r[2] = r[3] > REVIEW_DAYS.length ? 0 : dayAfter(now, REVIEW_DAYS[r[3] - 1]);
  }
  // Repasos que tocan hoy en un curso: primero los que llevan más tiempo esperando.
  const pending = (s, course, now = Date.now()) => Object.keys(s.review).filter(k => k.startsWith(course + ':') && s.review[k][2] && s.review[k][2] <= now)
    .sort((a, b) => s.review[a][2] - s.review[b][2] || s.review[a][0] - s.review[b][0]);
  const fixedCount = s => Object.values(s.review).filter(r => r[1] > r[0]).length;

  // Temas con menos aciertos de un curso: [{ id, day, ok, n, acc }] (day: su número actual, de 1 a 30),
  // solo con al menos `min` respuestas. Un tema que ya no está en el temario no sale.
  function weak(s, course, min = 4, below = 0.7) {
    return Object.entries(s.skill).filter(([k, v]) => k.startsWith(course + ':') && v[1] >= min && v[0] / v[1] < below)
      .map(([k, v]) => { const id = k.split(':')[1]; return { id, day: order(course).indexOf(id) + 1, ok: v[0], n: v[1], acc: v[0] / v[1] }; })
      .filter(w => w.day > 0).sort((a, b) => a.acc - b.acc);
  }
  // Actividad de los últimos n días (suma de todos los dispositivos), del más antiguo a hoy.
  function history(s, n = 14, end = new Date()) {
    const out = [];
    for (let i = n - 1; i >= 0; i--) {
      const d = new Date(end); d.setDate(d.getDate() - i);
      const key = dayStr(d), row = { day: key, xp: 0, sec: 0, n: 0, ok: 0 };
      for (const id in s.dev) { const x = s.dev[id].d && s.dev[id].d[key]; if (x) for (const f of ['xp', 'sec', 'n', 'ok']) row[f] += x[f] || 0; }
      out.push(row);
    }
    return out;
  }
  const studySeconds = s => { let t = 0; for (const id in s.dev) for (const k in s.dev[id].d || {}) t += s.dev[id].d[k].sec || 0; return t; };
  // Guarda la fecha de los logros que se cumplen ahora y no tenían fecha. Devuelve los nuevos.
  function unlock(s, ids, now = Date.now()) { const fresh = ids.filter(id => !s.ach[id]); fresh.forEach(id => { s.ach[id] = now; }); return fresh; }

  /* ---------- racha y protectores ---------- */
  const parseDay = d => { const [y, m, dd] = d.split('-').map(Number); return Date.UTC(y, m - 1, dd); };
  const addDays = (d, n) => new Date(parseDay(d) + n * 864e5).toISOString().slice(0, 10);
  const dayGap = (a, b) => Math.round((parseDay(b) - parseDay(a)) / 864e5);
  const shieldsHeld = s => Math.max(0, Math.min(SHIELD_MAX, Object.keys(s.shields.got).length - Object.keys(s.shields.used).length));
  // Al abrir la app otro día. Si faltaron días y hay protectores para todos, se gastan y la racha sigue
  // (como si hubiera jugado ayer); si no, la racha se pierde. Devuelve los protectores gastados, o -1 si se perdió.
  function checkStreak(s, day = today(), now = Date.now()) {
    if (!s.lastDay || !s.streak) return 0;
    const missed = dayGap(s.lastDay, day) - 1;
    if (missed <= 0) return 0;
    if (missed > shieldsHeld(s)) { s.streak = 0; return -1; }
    for (let i = 1; i <= missed; i++) s.shields.used[addDays(s.lastDay, i)] = now;
    s.lastDay = addDays(day, -1);
    return missed;
  }
  // Primer nivel del día: la racha sube (o empieza). Cada 7 días seguidos se gana un protector si caben.
  // Devuelve true si la racha ha cambiado hoy.
  function bumpStreak(s, day = today(), now = Date.now()) {
    if (s.lastDay === day) return false;
    checkStreak(s, day, now);
    s.streak = s.lastDay === addDays(day, -1) ? s.streak + 1 : 1;
    s.lastDay = day; s.maxStreak = Math.max(s.maxStreak || 0, s.streak);
    if (s.streak % 7 === 0 && shieldsHeld(s) < SHIELD_MAX) s.shields.got[addDays(day, 1 - s.streak) + '+' + s.streak] = now;
    return true;
  }

  /* ---------- semillas y tienda ---------- */
  // Semillas que quedan: las ganadas menos el precio de lo comprado (prices: { disfraz: precio }).
  const balance = (s, prices) => (s.stats.seeds || 0) - Object.keys(s.shop).reduce((n, k) => n + (prices[k] || 0), 0);
  // Compra si hay semillas y no se tenía. Devuelve false si no se puede.
  function buy(s, id, prices, now = Date.now()) {
    if (s.shop[id] || !(id in prices) || balance(s, prices) < prices[id]) return false;
    s.shop[id] = now; return true;
  }

  /* ---------- borradores del editor ---------- */
  // { 'curso:día:lab:índice': [fecha, código] }. Límites por la fila de progreso en la nube (512 KB): 20 borradores de 4 KB.
  const DRAFT_MAX = 20, DRAFT_BYTES = 4096;
  const bytes = t => new TextEncoder().encode(t).length;
  function keepDrafts(d) {
    const keys = Object.keys(d).sort((a, b) => d[b][0] - d[a][0]);
    for (const k of keys.slice(DRAFT_MAX)) delete d[k];
    return d;
  }
  // Devuelve false si el código pasa de 4 KB (no se guarda y se conserva el borrador anterior).
  function saveDraft(s, key, code, now = Date.now()) {
    if (bytes(code) > DRAFT_BYTES) return false;
    s.drafts[key] = [now, code];
    keepDrafts(s.drafts);
    return true;
  }
  const draft = (s, key) => (s.drafts[key] ? s.drafts[key][1] : null);
  function dropDraft(s, key) { delete s.drafts[key]; }

  g.NibbleProgress = { MAXH, saveDraft, draft, dropDraft, DRAFT_MAX, DRAFT_BYTES, STATS, V, fresh, upgrade, totals, merge, add, section, levelDone, dayStr, today,
    miss, fix, pending, fixedCount, REVIEW_DAYS, SHIELD_MAX, shieldsHeld, checkStreak, bumpStreak, addDays, balance, buy, weak, history, studySeconds, unlock };
})(typeof window !== 'undefined' ? window : globalThis);
