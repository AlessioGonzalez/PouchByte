// Pruebas de assets/js/progress.js: racha de secciones, contadores por dispositivo, unión de copias y borrado.
//   node scripts/test-progress.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
globalThis.window = globalThis;
await import(pathToFileURL(path.join(ROOT, 'assets/js/order.js')));
await import(pathToFileURL(path.join(ROOT, 'assets/js/progress.js')));
const P = globalThis.NibbleProgress;
const reload = s => P.totals(P.upgrade(JSON.parse(JSON.stringify(s))));
let clock = 1000;
const sec = (s, key, i, ok) => P.section(s, key, i, ok, ++clock);

test('la tabla de ejemplo de la racha', () => {
  const s = P.totals(P.upgrade(null));
  const L1 = 'python:0:0', L2 = 'python:0:1';
  for (let i = 0; i < 5; i++) sec(s, L1, i, true);
  assert.equal(s.run.cur, 5);
  sec(s, L1, 5, false); assert.equal(s.run.cur, 0);
  sec(s, L1, 5, true); assert.equal(s.run.cur, 1);
  sec(s, L1, 6, true); assert.equal(s.run.cur, 2);
  sec(s, L1, 7, true); assert.equal(s.run.cur, 3);
  P.levelDone(s, L1);
  sec(s, L2, 0, true); assert.equal(s.run.cur, 4);
  sec(s, L2, 1, true); assert.equal(s.run.cur, 5);
  assert.equal(s.run.best, 5);
});

test('cambiar de lenguaje no reinicia la racha', () => {
  const s = P.totals(P.upgrade(null));
  sec(s, 'python:0:0', 0, true); sec(s, 'java:0:0', 0, true); sec(s, 'cpp:3:2', 4, true);
  assert.equal(s.run.cur, 3);
});

test('una sección ya aprobada no suma otra vez, ni tras recargar', () => {
  let s = P.totals(P.upgrade(null));
  assert.equal(sec(s, 'js:1:0', 2, true), 'add');
  assert.equal(sec(s, 'js:1:0', 2, true), 'same');
  s = reload(s);
  assert.equal(sec(s, 'js:1:0', 2, true), 'same');
  assert.equal(s.run.cur, 1);
  // Un nivel completado cuenta como todas sus secciones aprobadas (también los de antes de esta versión).
  s.done['js:1:1'] = true;
  assert.equal(sec(s, 'js:1:1', 0, true), 'same');
  // Repetir un nivel y fallar sí reinicia.
  assert.equal(sec(s, 'js:1:1', 0, false), 'reset');
  assert.equal(s.run.cur, 0);
  assert.equal(s.run.best, 1);
});

test('dos dispositivos suman sus contadores al unirse', () => {
  const base = P.totals(P.upgrade(null)); base.savedAt = 1;
  const a = reload(base), b = reload(base);
  P.add(a, 'devA', { xp: 10, course: 'python', answered: 4, correct: 3, lessons: 1 }, '2026-11-26'); a.savedAt = 5;
  P.add(b, 'devB', { xp: 5, course: 'java', answered: 2, correct: 2, lessons: 1 }, '2026-11-26'); b.savedAt = 6;
  const m = P.merge(a, b);
  assert.equal(m.xp, 15);
  assert.deepEqual(m.courseXp, { python: 10, java: 5 });
  assert.equal(m.stats.answered, 6);
  assert.equal(m.stats.lessons, 2);
  // Unir otra vez lo mismo no cambia nada (idempotente), en cualquier orden.
  assert.equal(P.merge(m, a).xp, 15);
  assert.equal(P.merge(b, m).xp, 15);
  assert.equal(P.merge(m, m).stats.correct, 5);
});

test('estado de antes de esta versión: la cuenta base no se duplica', () => {
  const old = { v: 3, xp: 100, savedAt: 10, stats: { answered: 20, correct: 15, lessons: 4 }, courseXp: { python: 100 }, done: { 'python:0:0': true } };
  const a = P.totals(P.upgrade(old)), b = P.totals(P.upgrade(Object.assign({}, old, { savedAt: 11 })));
  assert.equal(a.xp, 100);
  assert.equal(P.merge(a, b).xp, 100);
  P.add(a, 'devA', { xp: 5 }); a.savedAt = 12;
  assert.equal(P.merge(a, old).xp, 105);
});

test('borrar el progreso no vuelve con la copia de otro dispositivo', () => {
  const old = P.totals(P.upgrade(null));
  P.add(old, 'devB', { xp: 50, lessons: 3 }); old.done = { 'python:0:0': true }; old.savedAt = 100;
  const reset = Object.assign(P.fresh(), { resetAt: 200, savedAt: 200 });
  for (const m of [P.merge(reset, old), P.merge(old, reset)]) {
    assert.equal(m.xp, 0);
    assert.deepEqual(m.done, {});
    assert.equal(m.resetAt, 200);
  }
});

test('la racha que gana es la del último cambio; el récord es el mayor', () => {
  const a = P.totals(P.upgrade(null)), b = P.totals(P.upgrade(null));
  a.savedAt = b.savedAt = 1;
  for (let i = 0; i < 6; i++) sec(a, 'python:2:0', i, true);
  sec(b, 'java:0:0', 0, true); sec(b, 'java:0:0', 1, false);
  const m = P.merge(a, b);
  assert.equal(m.run.cur, 0);
  assert.equal(m.run.best, 6);
  assert.equal(m.passed['python:2:0'], 0b111111);
  assert.equal(m.passed['java:0:0'], 1);
});

test('la meta diaria suma la XP de hoy de todos los dispositivos', () => {
  const s = P.totals(P.upgrade(null));
  P.add(s, 'a', { xp: 7 }, '2026-11-25');
  P.add(s, 'a', { xp: 4 }, '2026-11-26');
  P.add(s, 'b', { xp: 6 }, '2026-11-26');
  assert.deepEqual(s.daily, { day: '2026-11-26', xp: 10 });
  assert.equal(s.xp, 17);
});

test('conceptos: aciertos por tema, sumados entre dispositivos', () => {
  const base = P.totals(P.upgrade(null)); base.savedAt = 1;
  const a = reload(base), b = reload(base);
  P.add(a, 'A', { answered: 1, correct: 0, concept: 'python:py-dicts' });
  P.add(a, 'A', { answered: 1, correct: 0, concept: 'python:py-dicts' });
  P.add(b, 'B', { answered: 1, correct: 1, concept: 'python:py-dicts' });
  P.add(b, 'B', { answered: 3, correct: 3, concept: 'python:py-vars' });
  a.savedAt = 2; b.savedAt = 3;
  const m = P.merge(a, b);
  assert.deepEqual(m.skill['python:py-dicts'], [1, 3]);
  // weak() da el id y el número actual del día (py-dicts es el día 10).
  assert.deepEqual(P.weak(m, 'python', 3).map(w => [w.id, w.day]), [['py-dicts', 10]]);
  assert.deepEqual(P.weak(m, 'java', 1), []);
});

/* ---------- repaso espaciado ---------- */
// A las 10 de la mañana (hora local) del día n de noviembre de 2026.
const at = (n, h = 10) => new Date(2026, 10, n, h).getTime();
const fresh0 = () => { const s = P.totals(P.upgrade(null)); s.savedAt = 1; return s; };

test('repaso: un fallo toca mañana y cada acierto lo aleja 1, 3, 7 y 14 días; después, aprendido', () => {
  const s = fresh0(), ref = 'python:py-vars:2';
  P.miss(s, ref, at(1));
  assert.deepEqual(P.pending(s, 'python', at(1, 23)), [], 'el mismo día no toca');
  assert.deepEqual(P.pending(s, 'python', at(2, 0)), [ref], 'al día siguiente, desde primera hora');
  // Acertarlo antes de tiempo no adelanta el calendario.
  P.fix(s, ref, at(1, 12));
  assert.deepEqual(P.pending(s, 'python', at(2, 0)), [ref]);
  let day = 2;
  for (const gap of [1, 3, 7, 14]) {
    P.fix(s, ref, at(day));
    assert.deepEqual(P.pending(s, 'python', at(day + gap - 1, 23)), [], `tras el acierto del día ${day}, no toca antes de ${gap} días`);
    assert.deepEqual(P.pending(s, 'python', at(day + gap)), [ref], `tras el acierto del día ${day}, toca a los ${gap} días`);
    day += gap;
  }
  P.fix(s, ref, at(day));
  assert.deepEqual(P.pending(s, 'python', at(day + 400)), [], 'tras el quinto acierto, aprendido');
  assert.equal(P.fixedCount(s), 1);
  // Un fallo de un ejercicio aprendido vuelve a empezar: mañana.
  P.miss(s, ref, at(day + 1));
  assert.deepEqual(P.pending(s, 'python', at(day + 2)), [ref]);
  assert.equal(s.review[ref][3], 0);
});

test('repaso: un fallo a mitad del calendario lo devuelve a 1 día; los cursos no se mezclan', () => {
  const s = fresh0();
  P.miss(s, 'python:py-loops:0', at(1)); P.miss(s, 'java:java-intro:1', at(1));
  P.fix(s, 'python:py-loops:0', at(2)); P.fix(s, 'python:py-loops:0', at(3));
  assert.deepEqual(P.pending(s, 'python', at(4)), [], 'ahora toca a los 3 días');
  P.miss(s, 'python:py-loops:0', at(4));
  assert.deepEqual(P.pending(s, 'python', at(5)), ['python:py-loops:0']);
  assert.deepEqual(P.pending(s, 'java', at(5)), ['java:java-intro:1']);
  // Un acierto de algo que nunca se falló no crea un repaso.
  P.fix(s, 'python:py-intro:0', at(5));
  assert.equal(s.review['python:py-intro:0'], undefined);
});

test('repaso: merge() se queda con lo último de cada ejercicio sin perder repasos de otro dispositivo', () => {
  const a = fresh0(), b = fresh0(), ref = 'python:py-vars:2';
  P.miss(a, ref, at(1)); P.miss(b, ref, at(1));
  // El móvil hace los repasos de los días 2 y 3; el PC no se entera.
  P.fix(a, ref, at(2)); P.fix(a, ref, at(3));
  assert.deepEqual(P.pending(P.merge(b, a), 'python', at(4)), [], 'el repaso hecho en el móvil cuenta en el PC');
  assert.deepEqual(P.merge(b, a).review[ref], a.review[ref]);
  assert.deepEqual(P.merge(a, b).review[ref], a.review[ref], 'en los dos sentidos');
  // Después, el PC lo falla: lo último es el fallo, y vuelve a tocar al día siguiente.
  P.miss(b, ref, at(5));
  const m = P.merge(a, b);
  assert.deepEqual(P.pending(m, 'python', at(6)), [ref]);
  assert.equal(m.review[ref][1], a.review[ref][1], 'se conserva la fecha del último acierto');
  // Lo que solo está en un lado se une.
  P.miss(a, 'python:py-loops:1', at(5));
  assert.deepEqual(Object.keys(P.merge(a, b).review).sort(), ['python:py-loops:1', ref]);
});

test('repaso: las copias antiguas [fallado, arreglado] se convierten, y se unen con las nuevas', () => {
  const old = { v: 4, savedAt: 1, review: { 'python:py-vars:0': [at(1), 0], 'python:py-vars:1': [at(1), at(2)] } };
  const s = P.totals(P.upgrade(old));
  assert.deepEqual(P.pending(s, 'python', at(2)), ['python:py-vars:0'], 'el fallo sin arreglar toca al día siguiente');
  assert.equal(s.review['python:py-vars:1'][2], 0, 'el arreglado queda aprendido');
  const now = fresh0(); now.savedAt = 2;
  P.miss(now, 'python:py-vars:1', at(3));
  assert.deepEqual(P.pending(P.merge(old, now), 'python', at(4)), ['python:py-vars:0', 'python:py-vars:1']);
});

test('historial de actividad, tiempo y fechas de logros', () => {
  const s = P.totals(P.upgrade(null));
  P.add(s, 'A', { xp: 5, sec: 60, answered: 4, correct: 3 }, '2026-11-25');
  P.add(s, 'B', { xp: 2, sec: 30 }, '2026-11-26');
  const h = P.history(s, 3, new Date(2026, 10, 26));
  assert.deepEqual(h.map(r => r.xp), [0, 5, 2]);
  assert.equal(h[1].ok, 3);
  assert.equal(P.studySeconds(s), 90);
  assert.deepEqual(P.unlock(s, ['first', 'run10'], 500), ['first', 'run10']);
  assert.deepEqual(P.unlock(s, ['first'], 900), []);
  const other = P.totals(P.upgrade(null)); other.savedAt = 2; s.savedAt = 1; other.ach = { first: 300 };
  assert.equal(P.merge(s, other).ach.first, 300);
});

/* ---------- v4: progreso por identificador de día ---------- */
// Copia v3 realista: claves con el número de día (0-29) y temas con el día de 1 a 30.
const v3State = () => ({
  v: 3, course: 'python', xp: 70, savedAt: 10, resetAt: 0, lastDay: '2026-11-20', streak: 2,
  done: Object.fromEntries([...Array(8).keys()].map(k => [`python:0:${k}`, true]).concat([['python:1:0', true], ['java:0:0', true]])),
  passed: { 'python:1:1': 5 }, review: { 'python:2:4': [100, 0], 'java:0:3': [50, 60] },
  dev: { A: { xp: 70, c: { python: 65, java: 5 }, s: { lessons: 10 }, d: {}, k: { 'python:3': [1, 4], 'java:1': [2, 2] } } },
  run: { cur: 3, best: 9, at: 5 }, ach: { first: 1 },
});
const doneIn = (s, c) => Object.keys(s.done).filter(k => k.startsWith(c + ':') && s.done[k]).length;

test('v4: una copia v3 migrada muestra exactamente el mismo progreso', () => {
  const old = v3State(), m = P.totals(P.upgrade(old));
  assert.equal(m.v, 4);
  assert.equal(doneIn(m, 'python'), doneIn(old, 'python'));
  assert.equal(doneIn(m, 'java'), 1);
  assert.ok(m.done['python:py-intro:7'] && m.done['python:py-vars:0'] && m.done['java:java-intro:0']);
  assert.deepEqual(m.passed, { 'python:py-vars:1': 5 });
  assert.deepEqual(P.pending(m, 'python'), ['python:py-operators:4']);
  assert.deepEqual(P.pending(m, 'java'), []);
  // Los temas usaban el día de 1 a 30: 'python:3' es el día 3 (py-operators).
  assert.deepEqual(m.skill['python:py-operators'], [1, 4]);
  assert.deepEqual(m.skill['java:java-intro'], [2, 2]);
  assert.deepEqual(P.weak(m, 'python', 1).map(w => [w.id, w.day]), [['py-operators', 3]]);
  assert.equal(m.xp, 70); assert.equal(m.run.best, 9); assert.equal(m.streak, 2);
  // Volver a convertir no cambia nada.
  assert.deepEqual(P.upgrade(m).done, m.done);
});

test('v4: unir una copia v3 de otro dispositivo con una v4 no pierde nada', () => {
  const nuevo = P.totals(P.upgrade(v3State()));
  P.levelDone(nuevo, 'python:py-vars:1'); nuevo.savedAt = 20;
  const viejo = v3State(); viejo.done['python:1:2'] = true; viejo.savedAt = 15;
  for (const m of [P.merge(nuevo, viejo), P.merge(viejo, nuevo)]) {
    assert.equal(m.v, 4);
    for (const k of ['python:py-intro:0', 'python:py-vars:0', 'python:py-vars:1', 'python:py-vars:2', 'java:java-intro:0']) assert.ok(m.done[k], k);
    assert.ok(!Object.keys(m.done).some(k => /:\d+:/.test(k)), 'quedan claves con número de día');
    assert.deepEqual(P.pending(m, 'python'), ['python:py-operators:4']);
  }
});

test('v4: una copia v3 se convierte con el orden de entonces, no con el actual', () => {
  // En la v3, py-dicts era el día 8 (índice 7) y py-conditionals el 9 (índice 8); ahora son el 10 y el 5.
  const m = P.upgrade({ v: 3, savedAt: 1, done: { 'python:7:0': true, 'python:8:3': true }, dev: {} });
  assert.deepEqual(Object.keys(m.done).sort(), ['python:py-conditionals:3', 'python:py-dicts:0']);
});

test('días fusionados: su progreso pasa al día que los contiene', () => {
  // v3: py-tuples era el índice 5 y py-sets el 6; ahora py-sets forma parte de py-tuples.
  const m = P.totals(P.upgrade({
    v: 3, savedAt: 1, done: { 'python:5:0': true, 'python:6:0': true, 'python:6:1': true },
    passed: { 'python:6:2': 3, 'python:5:2': 4 }, review: { 'python:6:1': [5, 0], 'python:5:3': [5, 0] },
    dev: { A: { xp: 0, c: {}, s: {}, d: {}, k: { 'python:6': [1, 2], 'python:7': [3, 4] } } },
  }));
  assert.deepEqual(Object.keys(m.done).sort(), ['python:py-tuples:0', 'python:py-tuples:1']);
  assert.deepEqual(m.passed, { 'python:py-tuples:2': 7 });
  // El repaso del día fusionado apunta a ejercicios que ya no están: se descarta.
  assert.deepEqual(P.pending(m, 'python'), ['python:py-tuples:3']);
  assert.deepEqual(m.skill['python:py-tuples'], [4, 6]);
  assert.ok(!JSON.stringify(m).includes('py-sets'));
  // Una copia v4 con el id antiguo (un dispositivo sin actualizar) también se une sin perder nada.
  const v4 = { v: 4, savedAt: 2, done: { 'python:py-sets:5': true }, dev: {} };
  const u = P.merge(m, v4);
  assert.ok(u.done['python:py-tuples:5'] && u.done['python:py-tuples:0']);
  assert.deepEqual(P.upgrade(u).done, u.done);
});

test('JavaScript: las copias v3 usan el orden de entonces y los días fusionados pasan al que los contiene', () => {
  // v3: js-arrays era el índice 4, js-console el 12 y js-storage el 16.
  const m = P.upgrade({ v: 3, savedAt: 1, done: { 'javascript:4:0': true, 'javascript:12:3': true, 'javascript:16:1': true }, dev: {} });
  assert.deepEqual(Object.keys(m.done).sort(), ['javascript:js-arrays:0', 'javascript:js-intro:3', 'javascript:js-json:1']);
  for (const c of ['python', 'javascript', 'java', 'cpp']) assert.equal(new Set(globalThis.NibbleOrderV3[c]).size, 30, c);
});

test('borradores del editor: 4 KB como mucho, 20 como mucho y gana el más reciente al unir', () => {
  const a = P.totals(P.upgrade(null)), b = P.totals(P.upgrade(null));
  a.savedAt = 1; b.savedAt = 2;
  assert.ok(P.saveDraft(a, 'python:py-intro:lab:0', 'print(1)', 100));
  assert.equal(P.saveDraft(a, 'python:py-intro:lab:0', 'x'.repeat(4097), 200), false);
  assert.equal(P.draft(a, 'python:py-intro:lab:0'), 'print(1)');
  for (let i = 0; i < 25; i++) P.saveDraft(b, 'k' + i, 'n' + i, 1000 + i);
  assert.equal(Object.keys(b.drafts).length, 20);
  assert.equal(P.draft(b, 'k0'), null);
  assert.equal(Object.keys(P.merge(a, b).drafts).length, 20);
  const c = P.totals(P.upgrade(null)); c.savedAt = 3;
  P.saveDraft(c, 'python:py-intro:lab:0', 'print(2)', 50);
  assert.equal(P.draft(P.merge(a, c), 'python:py-intro:lab:0'), 'print(1)');
  P.saveDraft(c, 'python:py-intro:lab:0', 'print(3)', 300);
  assert.equal(P.draft(P.merge(a, c), 'python:py-intro:lab:0'), 'print(3)');
});

test('v4: los ids de order.js son únicos y hay 30 por curso', () => {
  for (const c of ['python', 'javascript', 'java', 'cpp']) {
    const ids = globalThis.NibbleOrder[c];
    assert.equal(ids.length, 30); assert.equal(new Set(ids).size, 30);
  }
});

test('Taller de Kibi: al unir copias se conservan los pasos de las dos y la fecha más antigua', () => {
  const base = P.totals(P.upgrade(null)); base.savedAt = 1;
  const a = reload(base), b = reload(base);
  a.ws = { 'python:ws:ticket:0': 100, 'python:ws:ticket:1': 300 }; a.savedAt = 5;
  b.ws = { 'python:ws:ticket:1': 200, 'java:ws:stock:0': 400 }; b.wsSol = { 'java:ws:stock:0': 1 }; b.savedAt = 6;
  const m = P.merge(a, b);
  assert.deepEqual(m.ws, { 'python:ws:ticket:0': 100, 'python:ws:ticket:1': 200, 'java:ws:stock:0': 400 });
  assert.deepEqual(m.wsSol, { 'java:ws:stock:0': 1 });
  assert.deepEqual(P.upgrade({ v: 4 }).ws, {});
});

/* ---------- racha con protectores (bloque 19) ---------- */
// Juega los días indicados (AAAA-MM-DD a partir del 1 de noviembre de 2026: 1 = '2026-11-01').
const nov = n => P.addDays('2026-10-31', n);
const playDays = (s, days) => days.forEach(n => P.bumpStreak(s, nov(n), n));

test('racha: cada 7 días seguidos se gana un protector, como mucho 2', () => {
  const s = fresh0();
  playDays(s, [1, 2, 3, 4, 5, 6]);
  assert.equal(P.shieldsHeld(s), 0);
  P.bumpStreak(s, nov(7));
  assert.equal(s.streak, 7); assert.equal(P.shieldsHeld(s), 1);
  assert.equal(P.bumpStreak(s, nov(7)), false, 'el mismo día no suma');
  playDays(s, [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21]);
  assert.equal(s.streak, 21); assert.equal(P.shieldsHeld(s), 2, 'como mucho 2 aunque se llegue a 21');
});

test('racha: un día perdido gasta un protector y la racha sigue; sin protectores se pierde', () => {
  const s = fresh0();
  playDays(s, [1, 2, 3, 4, 5, 6, 7]);
  // No juega el día 8; el 9, el protector cubre el 8.
  assert.equal(P.checkStreak(s, nov(9)), 1);
  assert.equal(s.streak, 7); assert.equal(P.shieldsHeld(s), 0);
  assert.ok(s.shields.used[nov(8)]);
  P.bumpStreak(s, nov(9));
  assert.equal(s.streak, 8, 'el día cubierto no suma, pero la racha sigue');
  // Ahora falta el 10 y no quedan protectores: se pierde.
  assert.equal(P.checkStreak(s, nov(11)), -1);
  assert.equal(s.streak, 0);
  P.bumpStreak(s, nov(11));
  assert.equal(s.streak, 1);
});

test('racha: dos días perdidos con un solo protector la pierden (no se gasta en vano)', () => {
  const s = fresh0();
  playDays(s, [1, 2, 3, 4, 5, 6, 7]);
  assert.equal(P.checkStreak(s, nov(10)), -1);
  assert.equal(P.shieldsHeld(s), 1, 'el protector sigue guardado');
});

test('racha: unir dos dispositivos no duplica ni pierde protectores', () => {
  const a = fresh0(), b = fresh0();
  playDays(a, [1, 2, 3, 4, 5, 6, 7]); playDays(b, [1, 2, 3, 4, 5, 6, 7]);
  // Los dos ganaron el mismo protector (la misma racha, el día 7): al unir, es uno.
  assert.equal(P.shieldsHeld(P.merge(a, b)), 1);
  // El móvil gasta el protector el día 9 (cubre el 8); el PC no se entera y también lo gasta: sigue siendo uno.
  P.checkStreak(a, nov(9)); P.checkStreak(b, nov(9));
  const m = P.merge(a, b);
  assert.equal(Object.keys(m.shields.used).length, 1); assert.equal(P.shieldsHeld(m), 0);
  // Un protector ganado solo en un dispositivo no se pierde al unir.
  const c = fresh0(), d = fresh0(); c.savedAt = 5;
  playDays(c, [1, 2, 3, 4, 5, 6, 7]);
  assert.equal(P.shieldsHeld(P.merge(d, c)), 1);
  assert.equal(P.shieldsHeld(P.merge(c, d)), 1);
});

/* ---------- semillas y tienda ---------- */
test('tienda: se compra con semillas ganadas, una sola vez, y las compras se unen entre dispositivos', () => {
  const prices = { beret: 80, medal: 180 }, s = fresh0();
  P.add(s, 'A', { seeds: 100 });
  assert.equal(P.balance(s, prices), 100);
  assert.equal(P.buy(s, 'medal', prices), false, 'no llega');
  assert.equal(P.buy(s, 'nope', prices), false, 'no existe');
  assert.ok(P.buy(s, 'beret', prices, 7));
  assert.equal(P.balance(s, prices), 20);
  assert.equal(P.buy(s, 'beret', prices), false, 'ya se tiene');
  // Otro dispositivo gana semillas por su cuenta: se suman, y la compra se conserva.
  const o = fresh0(); o.savedAt = 2; P.add(o, 'B', { seeds: 200 });
  const m = P.merge(s, o);
  assert.equal(m.stats.seeds, 300); assert.equal(m.shop.beret, 7); assert.equal(P.balance(m, prices), 220);
});
