/* Cómo se arma cada nivel: secciones, programas, repaso, reto diario y examen. */
'use strict';
/* Secciones de cada nivel: el nivel 1 tiene 8, el 2 tiene 7, el 3 otra vez 8... (el reto, nivel 8, tiene 7).
   De cada tres secciones, una es de elegir (mc, out, fill; ordenar, solo si no queda otra) y dos de escribir código.
   En Python y JavaScript, además, hay programas que se ejecutan de verdad (t: 'run', ver addPrograms). */
const sectionsOf = k => (k % 2 ? 7 : 8);
const ORDER_Q = /^(ordena|order|arrange|put |remets|ordonne|ordina|metti)/i;
// Versión "escríbelo tú" de un ejercicio de opciones, o null si la respuesta no cabe en una línea.
function typedForm(ex) {
  if (ex.t === 'type') return ex;
  if (ex.t === 'fill') return { t: 'type', q: ex.q, c: ex.c, a: [ex.o[0]], e: ex.e };
  if (ex.t === 'out' && !ex.o[0].includes('\n') && ex.o[0].length <= 40) return { t: 'type', q: t('ex.q.outType'), c: ex.c, a: [ex.o[0]], e: ex.e, line: 'out' };
  if (ex.t === 'order' && !ORDER_Q.test(ex.q)) { const s = joinTokens(ex.w); if (s.length <= 70) return { t: 'type', q: ex.q, c: '', a: [s], e: ex.e, line: 'code' }; }
  return null;
}
// La versión escrita conserva de dónde viene el ejercicio (ref) y su familia (fam).
const asTyped = ex => { const r = typedForm(ex); return r && r !== ex ? Object.assign(r, { ref: ex.ref, fam: ex.fam, norun: ex.norun }) : r; };
/* Elige n secciones de `list` (en orden de preferencia) y usa cada ejercicio UNA sola vez,
   alternando elegir y escribir. Solo si no hay bastantes ejercicios distintos (el día 1 no tiene repaso)
   repite alguno, al final y en la otra forma. */
function mixSections(list, n, write = false) {
  const pool = [...new Set(list)], out = [], used = [];
  let slot = write ? 1 : 0;
  while (out.length < n && pool.length) {
    write = slot++ % 3 !== 0;
    let i = pool.findIndex(ex => (write ? asTyped(ex) : ex.t !== 'type' && ex.t !== 'order'));
    if (i < 0 && !write) i = pool.findIndex(ex => ex.t !== 'type');
    if (i < 0) i = 0;
    const ex = pool.splice(i, 1)[0], ty = write || ex.t === 'type' ? asTyped(ex) : null;
    out.push(ty || ex); used.push([ex, !!ty]);
  }
  for (const [ex, typed] of used) {
    if (out.length >= n) break;
    const other = typed ? (ex.t !== 'type' ? ex : null) : asTyped(ex);
    if (other) out.push(other);
  }
  for (let i = 0; out.length < n && used.length; i++) out.push(out[i]);
  return out;
}
// Aleatorio con semilla: el repaso de un día se baraja siempre igual y cada nivel recibe un trozo distinto.
const hash = s => { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; };
const rng = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let x = Math.imul(seed ^ (seed >>> 15), 1 | seed); x ^= x + Math.imul(x ^ (x >>> 7), 61 | x); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
// Pone m programas (ejercicios que se ejecutan) en secciones repartidas, sin tocar la primera.
function addPrograms(list, d, m) {
  const progs = window.NibblePractice && window.NibblePractice.programs ? window.NibblePractice.programs(CUR.course, d + 1, m, Math.random, t) : [];
  if (!progs.length) return list;
  // Hace hueco quitando secciones del final, pero nunca un "caza el bug" ni una revisión.
  const out = list.slice();
  for (let n = progs.length, i = out.length - 1; n > 0 && i >= 0; i--) if (out[i].t !== 'bug' && out[i].t !== 'review') { out.splice(i, 1); n--; }
  const step = Math.max(2, Math.floor(list.length / (progs.length + 1)));
  progs.forEach((ex, i) => out.splice(Math.min(out.length, step * (i + 1) - 1 + i), 0, ex));
  return out;
}
// Pone un "caza el bug" y, si both, una revisión en lugar de secciones de elegir generadas (las de escribir se quedan).
function addSpecial(list, d, both) {
  if (!window.NibblePractice || !window.NibblePractice.special) return list;
  const out = list.slice();
  const put = (ex, from) => {
    if (!ex) return;
    // Primero una de elegir generada; si no hay (las de elegir son del temario), una de escribir generada.
    const free = x => x.gen && x.t !== 'run' && x.t !== 'bug' && x.t !== 'review';
    const tries = [(x, j) => j >= from && free(x) && x.t !== 'type', x => free(x) && x.t !== 'type', (x, j) => j >= from && free(x), free];
    for (const f of tries) { const i = out.findIndex(f); if (i >= 0) { out[i] = ex; return; } }
  };
  put(window.NibblePractice.special(CUR.course, d + 1, 'bug', Math.random, t), 2);
  if (both) put(window.NibblePractice.special(CUR.course, d + 1, 'review', Math.random, t), 4);
  return out;
}
// Cada nivel va de lo más fácil a lo más difícil: elegir, luego ordenar y escribir, luego depurar y revisar, y al final
// los programas. Dentro de cada grupo se mantiene el orden al azar (distinto para cada persona).
const TIER = { mc: 0, out: 0, fill: 0, order: 1, type: 1, bug: 2, review: 2, run: 3, code: 3 };
const easyFirst = list => list.map((x, i) => [x, i]).sort((a, b) => (TIER[a[0].t] ?? 1) - (TIER[b[0].t] ?? 1) || a[1] - b[1]).map(p => p[0]);
function buildLevel(d, k, replay) {
  const days = CUR.data.days, own = days[d].x.slice(0, RETO), n = sectionsOf(k);
  // Semilla propia de cada persona (su cuenta o este navegador): el repaso se baraja distinto para cada una.
  const rnd = replay ? Math.random : rng(hash(`${CUR.course}:${CUR.loc}:${d}:${(Store.user && Store.user.id) || Store.dev}`));  // texto plano: semilla, no HTML
  // Orden al azar en cada partida: dos personas (o la misma al repetir) no ven las secciones en el mismo orden.
  // Reto: un ejercicio del día escrito a mano, el resto generado, y el reto final del día al acabar.
  if (k === RETO) return easyFirst(shuffle(addPrograms(addSpecial(mixSections([...(topicEx(d) ? [topicEx(d), topicEx(d)] : shuffle(own.slice(), rnd).slice(0, 3)), ...fresh(d, 8)], n - 1), d, false), d, 1))).concat(topicEx(d) || days[d].x[RETO]);
  /* Cada nivel: su práctica del día (x[k], que solo sale en este nivel), 1 o 2 de repaso de días
     anteriores (un trozo distinto para cada nivel) y el resto, ejercicios nuevos generados al azar
     sobre los temas ya vistos (practice.js): no se repiten entre niveles ni al volver a jugar. */
  // Para que cada persona tenga sus propias secciones (y no se puedan copiar las respuestas), el repaso de días
  // anteriores sale del generador, con valores al azar; del temario escrito a mano solo quedan el ejercicio propio
  // del nivel y los fallos pendientes de cada uno. Sin generador, se usa el repaso del temario de antes.
  const due = dueExercises(d, own[k]), want = n >= 8 ? 2 : 1;
  let rev = due.slice(0, want);
  if (!window.NibblePractice) {
    const near = d > 3 ? days.slice(d - 3, d) : days.slice(0, d), far = d > 3 ? days.slice(0, d - 3) : [];
    const prev = [...shuffle(near.flatMap(x => x.x.slice(0, RETO)), rnd), ...shuffle(far.flatMap(x => x.x.slice(0, RETO)), rnd)];
    const start = replay ? Math.floor(Math.random() * Math.max(1, prev.length)) : k * 2;
    rev = [...due, ...Array.from({ length: Math.min(want, prev.length) }, (_, i) => prev[(start + i) % prev.length]).filter(x => !due.includes(x))].slice(0, want);
  }
  // El ejercicio del tema del nivel: generado (distinto para cada persona); el del temario solo si ese día no tiene generador.
  const list = [topicEx(d) || own[k], ...fresh(d, n + 6)];
  rev.forEach((ex, i) => list.splice(2 + i * 3, 0, ex));
  // Si el generador no está disponible, completa con las demás prácticas del día.
  if (list.length < n) list.push(...[0, 2, 4, 6, 1, 3, 5].map(j => own[(k + j) % RETO]));
  return easyFirst(shuffle(addPrograms(addSpecial(mixSections(list, n, k % 2 === 1), d, n >= 8), d, n >= 8 ? 3 : 2)));
}
// Un ejercicio generado del tema que se enseña ese día (null si el día no tiene generador).
const topicEx = d => (window.NibblePractice && window.NibblePractice.topic ? window.NibblePractice.topic(CUR.course, d + 1, Math.random, t) : null);
// Ejercicios nuevos del generador; los temas con menos aciertos salen más a menudo.
const fresh = (d, count) => (window.NibblePractice ? window.NibblePractice.generate(CUR.course, d + 1, count, Math.random, t, P.weak(S, CUR.course).map(w => w.day)) : []);
// Fallos pendientes de repaso (del temario) de los días ya vistos, sin el ejercicio propio del nivel.
function dueExercises(d, skip) {
  // 'curso:día:índice' es un ejercicio del temario; 'curso:día:g:familia', uno generado: vuelve uno nuevo de esa familia.
  return P.pending(S, CUR.course).map(ref => { const [c, id, i, fam] = ref.split(':'), dd = dayPos(c, id); if (dd < 0 || dd > d) return null;
    if (i === 'g') return window.NibblePractice && window.NibblePractice.family ? window.NibblePractice.family(c, fam, Math.random, t) : null;
    return CUR.data.days[dd] ? CUR.data.days[dd].x[+i] : null; })
    .filter(x => x && x !== skip);
}
// Referencia de repaso: la del temario o, en uno generado, 'curso:día:g:familia' (el repaso trae otro de esa familia).
const reviewRef = ex => ex.ref || (ex.fam && window.NibblePractice && window.NibblePractice.UNLOCK_ID[L.course][ex.fam] ? `${L.course}:${window.NibblePractice.UNLOCK_ID[L.course][ex.fam]}:g:${ex.fam}` : null);
// Tema de un ejercicio: el día del temario en que se enseña ('curso:día', día de 1 a 30).
const conceptOf = ex => ex.ref ? `${L.course}:${ex.ref.split(':')[1]}`
  : ex.fam && window.NibblePractice && window.NibblePractice.UNLOCK_ID[L.course][ex.fam] ? `${L.course}:${window.NibblePractice.UNLOCK_ID[L.course][ex.fam]}` : null;
function startNode(key) {
  const [c, id, kk] = key.split(':'), d = dayPos(c, id), k = +kk, replay = !!S.done[key];
  startLesson({ mode: k === RETO ? 'reto' : 'practice', d, k, key, replay, ex: buildLevel(d, k, replay) });
}
function startExtra() {
  if (!CUR.data) return;
  statOpen = null;
  closeModal();
  if (L) { LS.hidden = true; LS.innerHTML = ''; L = null; lockPage(false); }
  const pool = CUR.data.days.slice(0, currentDay(S.course) + 1).flatMap(d => d.x), due = dueExercises(currentDay(S.course)).slice(0, 2);
  // Generado para cada persona; los ejercicios del temario solo si no hay generador.
  const gen = fresh(currentDay(S.course), 7);
  startLesson({ mode: 'extra', ex: mixSections(shuffle([...due, ...(gen.length ? gen : shuffle(pool.filter(x => !due.includes(x))).slice(0, Math.max(1, 3 - due.length)))]), 5) });
}
/* Repaso de hoy: los ejercicios fallados cuyo repaso toca (progress.js: 1, 3, 7 y 14 días), como mucho REPASO_MAX.
   La tarjeta del mapa solo sale si hay alguno. Sin vidas en juego; cada acierto a la primera da REPASO_XP. */
const REPASO_MAX = 10, REPASO_XP = 3;
const repasoList = () => (CUR.data ? dueExercises(currentDay(S.course)).slice(0, REPASO_MAX) : []);
function repasoCardHTML() {
  const n = repasoList().length;
  return n ? `<button class="task repcard" data-act="repaso"><span class="tico">${I.repeat}</span><span><b>${t('rep.title')}</b><small>${t('rep.desc', { n, xp: n * REPASO_XP })}</small></span>${I.right}</button>` : '';
}
function startRepaso() {
  const due = repasoList();
  if (!due.length) return;
  statOpen = null;
  startLesson({ mode: 'repaso', ex: mixSections(due, due.length) });
}
/* Reto diario (bloque 19): el mismo ejercicio para todos los de la misma semana del curso (practice.js, daily()),
   con XP y semillas una vez al día. La tarjeta desaparece cuando ya se ha hecho hoy. */
const DAILY_XP = 15, DAILY_SEEDS = 10;
const dailyEx = () => (window.NibblePractice ? window.NibblePractice.daily(S.course, today(), currentDay(S.course) + 1, t) : null);
function dailyCardHTML() {
  if (S.dch[today()] || !window.NibblePractice) return '';
  return `<button class="task dcard" data-act="daily"><span class="tico">${I.target}</span><span><b>${t('daily.title')}</b><small>${t('daily.desc', { xp: DAILY_XP, s: DAILY_SEEDS })}</small></span>${I.right}</button>`;
}
function startDaily() {
  const ex = dailyEx();
  if (!ex || S.dch[today()]) return;
  statOpen = null;
  startLesson({ mode: 'diario', ex: [ex] });
}
function startTest(d) {
  // Prueba de nivel: preguntas generadas de los temas ya vistos (distintas para cada persona); si faltan, del temario.
  const pool = CUR.data.days.slice(Math.max(0, d - 6), d).flatMap(x => x.x), gen = d > 0 ? fresh(d - 1, 12) : [];
  startLesson({ mode: 'test', d, ex: mixSections(gen.length >= 8 ? gen : [...gen, ...shuffle(pool.slice())], 8) });
}
const progress = () => (L.mode === 'test' || L.mode === 'reto') ? L.answered / L.total : L.correct / L.total;
const maxMistakes = () => L.mode === 'reto' ? 1 : L.mode === 'test' ? 2 : Infinity;
