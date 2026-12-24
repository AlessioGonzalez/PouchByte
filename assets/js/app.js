/* Nibble: núcleo de la interfaz. Depende de content-api.js, i18n.js, store.js y kibi.js.
   Las pantallas están en assets/js/app/ (un archivo por pantalla, en el orden de curso.html). Todos son scripts clásicos
   que comparten el ámbito global: lo de aquí (estado, utilidades, iconos, contenido y navegación) lo usan todos.
   Nada se ejecuta hasta boot(), al final de app/events.js. */
'use strict';
const VERSION = '4.40.1';
const Store = window.SintaxisStore;
const P = window.NibbleProgress;
const t = (k, v) => window.I18N.t(k, v);
// Cambia de idioma cuando su archivo está descargado (si falla, en español).
async function useLocale(l) {
  try { await window.I18N.load(l); } catch (e) { l = 'es'; await window.I18N.load('es').catch(() => {}); }
  window.I18N.set(l);
}
// Energía (antes vidas; el estado sigue llamándose hearts): cada sección de un nivel gasta 1, un nivel perfecto devuelve
// PERFECT_ENERGY, se recupera 1 cada HEART_MS y el nivel extra la llena.
const MAXH = Store.MAXH, HEART_MS = 2 * 60 * 1000, EXTRA_HEARTS = MAXH, PERFECT_ENERGY = 5, DAYS = 30, PER_DAY = 8, RETO = 7;
const LOCALES = ['es', 'en', 'fr', 'it'];
const COURSES = ['python', 'java', 'javascript', 'cpp'];
const META = {
  // btn: el color del curso con contraste AA (4,5:1) para texto encima (botones, insignias, bits encendidos).
  python: { name: 'Python', short: 'Py', color: '#3672B0', dark: '#244F7D', ink: '#FFFFFF', btn: '#3672B0' },
  java: { name: 'Java', short: 'Java', color: '#D9601A', dark: '#A24611', ink: '#FFFFFF', btn: '#BB5216' },
  javascript: { name: 'JavaScript', short: 'JS', color: '#E3B30F', dark: '#A98404', ink: '#2B2205', btn: '#E3B30F' },
  cpp: { name: 'C++', short: 'C++', color: '#16877F', dark: '#0D5E58', ink: '#FFFFFF', btn: '#137A73' },
};
const KW = {
  python: 'def return if elif else for while in not and or is None True False class import from as with try except finally raise lambda yield pass break continue global nonlocal self async await match case',
  java: 'public private protected static void int double float long char boolean byte short class interface enum new return if else for while do switch case break default continue extends implements this super true false null try catch finally throw throws final var record import package abstract synchronized',
  javascript: 'const let var function return if else for of in while do switch case break continue new class extends this true false null undefined typeof instanceof async await try catch finally throw import export default static get set yield',
  cpp: 'int double float char bool void auto const return if else for while do switch case break continue class struct enum public private protected virtual override new delete nullptr true false template typename namespace using static this mutable default operator noexcept constexpr explicit friend inline throw try catch sizeof unsigned long short',
};
for (const k in KW) KW[k] = new Set(KW[k].split(' '));

let S = Store.state;          // estado del usuario (se reasigna tras login)
let CUR = null;               // { course, loc, data, fallback } contenido cargado
let route = { v: 'map' };
let openPop = null, justDone = null, justUnlock = null, firstRender = true, confirmReset = false, L = null;

/* ---------- utilidades ---------- */
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// El código corto no se parte entre dos líneas (`7 * 6`); el largo sí, para no desbordar en el móvil.
const rich = s => esc(s).replace(/`([^`]+)`/g, (m, c) => `<code${c.length <= 24 ? ' class="nw"' : ''}>${c}</code>`);
const shuffle = (a, rnd = Math.random) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const reduceMotion = () => document.documentElement.dataset.motion === 'reduce' || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
const dayStr = P.dayStr;
const today = () => dayStr(new Date());
const fmtMs = ms => { const s = Math.ceil(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
function toast(msg) { const el = document.createElement('div'); el.className = 'toast'; el.textContent = msg; document.body.appendChild(el); setTimeout(() => el.remove(), 2200); }

// Cada token se queda en su línea (sin \n dentro) porque codeBlock envuelve cada línea en un <span>.
const HL = {
  python: /(#.*$)|("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')|(\b\d+(?:\.\d+)?\b)|([A-Za-z_]\w*)/gm,
  // C++: # es el preprocesador; (?<!\d) evita tomar 1'000'000 como un char.
  cpp: /(\/\/.*$|^[ \t]*#.*$)|("(?:\\.|[^"\\\n])*"|(?<!\d)'(?:\\.|[^'\\\n])*')|(\b\d+(?:\.\d+)?\b)|([A-Za-z_]\w*)/gm,
  // Java y JavaScript: una línea que empieza por # (un campo privado #saldo) no es preprocesador.
  other: /(\/\/.*$)|("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\\n])*`)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_]\w*)/gm,
};
function hl(code, lang) {
  const re = HL[lang] || HL.other;
  re.lastIndex = 0;
  let o = '', last = 0, m;
  while ((m = re.exec(code))) {
    o += esc(code.slice(last, m.index));
    const tk = m[0]; let cls = '';
    if (m[1]) cls = (tk.trim().startsWith('#') && lang !== 'python') ? 'pp' : 'cm';
    else if (m[2]) cls = 'st'; else if (m[3]) cls = 'nu';
    else if (KW[lang].has(tk)) cls = 'kw';
    else if (/^\s*\(/.test(code.slice(re.lastIndex))) cls = 'fn';
    else if (lang !== 'python' && /^[A-Z]/.test(tk)) cls = 'ty';
    o += cls ? `<span class="${cls}">${esc(tk)}</span>` : esc(tk);
    last = re.lastIndex;
  }
  return o + esc(code.slice(last));
}
function codeBlock(code, lang, blank) {
  const html = code.split('___').map(p => hl(p, lang)).join('\u0001');
  const lines = html.split('\n').map(l => `<span class="line">${l.replace('\u0001', blank || '___') || ' '}</span>`).join('');
  return `<pre class="code"><code>${lines}</code></pre>`;
}
const joinTokens = ts => { let s = ''; ts.forEach((x, i) => { const p = ts[i - 1]; if (i > 0 && !/^[().;:,\]]/.test(x) && !/[([.]$/.test(p)) s += ' '; s += x; }); return s; };
// Los teclados de iOS y Android cambian comillas, guiones y puntos ("puntuación inteligente"): se deshace antes de comparar.
const plain = s => s.replace(/[“”„‟″«»]/g, '"').replace(/[‘’‚‛′]/g, "'")
  .replace(/—/g, '--').replace(/–/g, '-').replace(/…/g, '...').replace(/[\u00A0\u202F]/g, ' ');
const norm = s => plain(s).trim().replace(/\s+/g, ' ').replace(/;$/, '');
// Por qué una respuesta escrita casi correcta no vale: mayúsculas, comillas, dos puntos o paréntesis. '' si no se sabe.
function whyWrong(answers, v) {
  const sq = x => norm(x).replace(/\s/g, ''), mine = sq(v), count = (x, c) => x.split(c).length - 1;
  if (!mine) return '';
  for (const a of answers.map(sq)) {
    if (a.toLowerCase() === mine.toLowerCase()) return 'ex.why.case';
    if (a.replace(/'/g, '"') === mine.replace(/'/g, '"')) return 'ex.why.quotes';
    if (a.endsWith(':') && a.slice(0, -1) === mine) return 'ex.why.colon';
  }
  if (['()', '[]', '{}'].some(([o, c]) => count(mine, o) !== count(mine, c))) return 'ex.why.brackets';
  if (count(mine, '"') % 2 || count(mine, "'") % 2) return 'ex.why.unclosed';
  return '';
}

/* ---------- iconos ---------- */
const sv = (p, f) => `<svg viewBox="0 0 24 24" width="24" height="24" ${f ? 'fill="currentColor"' : 'fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"'} aria-hidden="true">${p}</svg>`;
const I = {
  flame: sv('<path d="M12 2.5c.7 3.4 4.8 5.6 4.8 10.6A4.8 4.8 0 0 1 12 18a4.8 4.8 0 0 1-4.8-4.9c0-2 .9-3.4 2-4.4 0 1.9.9 2.9 1.9 2.9 0-2.8-.9-5.8.9-9.1zM12 21.5a7 7 0 0 1-7-7c0-.6.1-1.2.2-1.7a6.8 6.8 0 0 0 13.6 0c.1.5.2 1.1.2 1.7a7 7 0 0 1-7 7z"/>', 1),
  heart: sv('<path d="M12 21s-8.5-5.3-8.5-11.3A4.7 4.7 0 0 1 12 7a4.7 4.7 0 0 1 8.5 2.7C20.5 15.7 12 21 12 21z"/>', 1),
  lock: sv('<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>'),
  check: sv('<path d="M4.5 12.5l5 5 10-11"/>'),
  code: sv('<path d="M8 7l-5 5 5 5M16 7l5 5-5 5M13.5 4.5l-3 15"/>'),
  play: sv('<path d="M8 5.5v13l10.5-6.5z"/>', 1),
  map: sv('<path d="M9 4 3.5 6v14L9 18l6 2 5.5-2V4L15 6zM9 4v14M15 6v14"/>'),
  plus: sv('<path d="M12 5v14M5 12h14"/>'),
  book: sv('<path d="M4 19.5V5a2 2 0 0 1 2-2h14v15H6a2 2 0 0 0-2 2 2 2 0 0 0 2 2h14"/>'),
  grid: sv('<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>'),
  user: sv('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'),
  x: sv('<path d="M6 6l12 12M18 6 6 18"/>'),
  star: sv('<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.5 2.9 1-6.1L3.2 9.5l6.1-.9z"/>', 1),
  trophy: sv('<path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 5M17 6h3a3 3 0 0 1-3 5M12 14v4M8 21h8M9 18h6"/>'),
  crown: sv('<path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z"/>', 1),
  target: sv('<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>'),
  bolt: sv('<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>', 1),
  cal: sv('<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>'),
  sound: sv('<path d="M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>'),
  globe: sv('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>'),
  search: sv('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'),
  caret: sv('<path d="m6 9 6 6 6-6"/>').replace('<svg', '<svg class="caret"'),
  left: sv('<path d="m15 6-6 6 6 6"/>'),
  right: sv('<path d="m9 6 6 6-6 6"/>'),
  logout: sv('<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l-5-5 5-5M5 12h11"/>'),
  chat: sv('<path d="M20 12.5a7.5 7.5 0 0 1-11 6.6L4 20.5l1.4-4.6A7.5 7.5 0 1 1 20 12.5zM9 11h6M9 14.5h4"/>'),
  chain: sv('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'),
  sun: sv('<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/>'),
  store: sv('<path d="M4 9.5 5.5 4h13L20 9.5M4 9.5h16M4 9.5v10h16v-10M9.5 19.5v-5h5v5M4 9.5a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0"/>'),
  hanger: sv('<path d="M12 7.5a2.2 2.2 0 1 1 2.2-2.2c0 1.3-2.2 1.6-2.2 3.1V9l8.6 6.3a1.4 1.4 0 0 1-.8 2.6H4.2a1.4 1.4 0 0 1-.8-2.6L12 9"/>'),
  sparkle: sv('<path d="M12 3l1.9 5.6L19.5 10l-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.4zM18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/>', 1),
  energy: sv('<rect x="2.5" y="7" width="17" height="10" rx="2.6"/><path d="M21.5 10.5v3M12 8.6 8.8 12.4h4.4L10 15.4"/>'),
  seed: sv('<path d="M5 19C3.6 12.4 8.6 4.6 19 5c.4 10.4-7.4 15.4-14 14z"/><path d="M5.5 18.5 16 8M9 15.5l-.6-3.6M12.4 12.2l-.5-3.4"/>'),
  shield: sv('<path d="M12 2.8 19.5 6v5.6c0 4.6-3.2 8.2-7.5 9.6-4.3-1.4-7.5-5-7.5-9.6V6z"/><path d="M8.8 12.2l2.2 2.2 4.4-4.6"/>'),
  repeat: sv('<path d="M4.5 11a7.5 7.5 0 0 1 13-4.6L20 9M20 4v5h-5M19.5 13a7.5 7.5 0 0 1-13 4.6L4 15M4 20v-5h5"/>'),
  wifioff: sv('<path d="M3 3l18 18M8.5 16.5a5 5 0 0 1 7 0M5 13a10 10 0 0 1 5-2.7M19 13a10 10 0 0 0-2.4-1.8M2 9.5a15 15 0 0 1 4.5-2.9M22 9.5A15 15 0 0 0 10.5 5.1"/><circle cx="12" cy="20" r=".8"/>'),
  download: sv('<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/>'),
  flag: sv('<path d="M5.5 21V4h11l-2 4.5 2 4.5h-11"/>'),
  bulb: sv('<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/>'),
};

/* ---------- Kibi: sus dibujos, su ropa y los trofeos están en kibi.js (sin estado); aquí, lo que lleva puesto ---------- */
const KBX = window.NibbleKibi;
const { OUTFITS, LGC } = KBX;
const kibi = (mood = 'idle', size = 64, extra = '', fit) => KBX.draw(mood, size, extra, fit || wearing());
const isShop = r => !!r[2] && r[2].startsWith('shop:');
const SHOP_PRICES = Object.fromEntries(OUTFITS.filter(isShop).map(r => [r[0], +r[2].slice(5)]));
const seedsLeft = () => Math.max(0, P.balance(S, SHOP_PRICES));
// Tienda del día: todos los disfraces de tienda barajados con la fecha (igual para todos) y, de ellos, los SHOP_DAILY
// primeros que aún no tienes. Cambia a medianoche.
const SHOP_DAILY = 6;
const shopToday = (day = today()) => shuffle(OUTFITS.filter(isShop).map(r => r[0]), rng(hash('shop:' + day))).filter(k => !S.shop[k]).slice(0, SHOP_DAILY);
const msToMidnight = () => { const m = new Date(); m.setHours(24, 0, 0, 0); return m - Date.now(); };
const fmtHM = ms => { const m = Math.max(1, Math.ceil(ms / 60000)); return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`; };
// Requisito: un logro ('first', 'streak3'…) o 'lv:N' (N niveles completados).
const lvOf = r => (r && r.startsWith('lv:') ? +r.slice(3) : 0);
const stOf = r => (r && r.startsWith('st:') ? +r.slice(3) : 0);
const isEgg = r => !!r && r.startsWith('egg_');
const lgtOf = r => (r && r.startsWith('lgt:') ? +r.slice(4) : -1);
const hasTrophy = n => Object.keys(S.ach).some(k => k.startsWith('lg:') && +k.split(':')[2] === n);
const reqMet = r => !r || (lvOf(r) ? (S.stats.lessons || 0) >= lvOf(r) : stOf(r) ? (S.maxStreak || 0) >= stOf(r) : lgtOf(r) >= 0 ? hasTrophy(lgtOf(r)) : !!S.ach[r]);
const reqText = r => (lvOf(r) ? t('kibi.lockLv', { n: lvOf(r) }) : stOf(r) ? t('kibi.lockSt', { n: stOf(r) }) : lgtOf(r) >= 0 ? t('kibi.lockLg', { l: tierName(lgtOf(r)) }) : isEgg(r) ? t('kibi.secret') : t('ach.' + r));
const SLOTS = ['head', 'face', 'neck', 'body', 'sign'];
const outfitMap = new Map(OUTFITS.map(r => [r[0], r]));
const outfitOpen = id => { const r = outfitMap.get(id); return !!r && (isShop(r) ? !!S.shop[id] : reqMet(r[2])); };
// Lo que lleva puesto: solo piezas que existen, en su hueco y ya desbloqueadas (el estado puede venir de otra versión).
function wearing() {
  const o = (S && S.outfit) || {};
  return Object.fromEntries(SLOTS.map(sl => [sl, OUTFITS.some(([k, h]) => k === o[sl] && h === sl) && outfitOpen(o[sl]) ? o[sl] : null]));
}
/* Java y C++ en obras: el compilador (Judge0 propio) aún no está montado. Sus cursos se pueden abrir,
   pero ejecutar código no llama al servidor. Para quitar las obras, deja WIP vacío. */
const WIP = new Set(['java', 'cpp']);
const WIP_FIT = { head: 'helmet', body: 'hivis', sign: 'cone' };
const wipKibi = (size, mood = 'idle') => kibi(mood, size, 'still', WIP_FIT);
const wipSign = () => `<span class="wipsign" aria-hidden="true">${t('wip.tag')}</span>`;
function wipModal(c, open) {
  openModal(`<div class="center wipmodal">${wipKibi(120)}<h2>${t('wip.title', { c: META[c].name })}</h2><p>${t('wip.body', { c: META[c].name })}</p></div>
    <div class="acts"><button class="btn primary" data-course="${c}" ${open ? 'data-open="1"' : ''} data-wipok="1">${t('wip.enter')}</button><button class="btn ghost" data-act="close">${t('wip.back')}</button></div>`);
}

/* Secretos: guiños al turno de noche. Cada uno desbloquea piezas con requisito 'egg_…'. */
function eggUnlock(id, item) {
  if (S.ach[id]) return false;
  P.unlock(S, [id]); Store.save();
  toast(id.startsWith('egg_kb_') ? t('closet.found', { o: t('outfit.' + item) }) : t('egg.' + id)); sfx('win');
  if (route.v === 'kibi') render();
  return true;
}
let pokes = [], eggKeys = '';
const APP_HOUR = new Date().getHours();

// Lo que dice Kibi: primero lo que importa ahora (vidas, meta, racha); si no, un saludo según la hora. poke: una frase al azar.
function kibiSays(poke) {
  if (poke) return t('kibi.quip.' + Math.floor(Math.random() * 8));
  if (S.hearts === 0) return t('kibi.say.noHearts');
  if (dailyXp() >= S.goal) return t('kibi.say.goalDone');
  if (S.streak >= 2 && S.lastDay !== today()) return t('kibi.say.keepStreak', { n: S.streak });
  const hr = new Date().getHours();
  return t(hr < 6 || hr >= 21 ? 'kibi.say.night' : hr < 13 ? 'kibi.say.morning' : 'kibi.say.afternoon');
}
const bubble = html => `<div class="bubble" aria-live="polite"><span class="bubble-tag">kibi.say()</span><p>${html}</p></div>`;
const pokeKibi = (mood, size, cls = '') => `<button class="kibi-poke ${cls}" data-act="poke" aria-label="${t('kibi.poke')}">${kibi(mood, size)}</button>`;

/* ---------- sonido ---------- */
let AC = null;
// Bocina de juguete (secreto egg_honk).
function honk() {
  if (!S.sound) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume();
    const o = AC.createOscillator(), gn = AC.createGain(), t0 = AC.currentTime;
    o.type = 'sawtooth'; o.frequency.setValueAtTime(330, t0); o.frequency.exponentialRampToValueAtTime(220, t0 + .25);
    gn.gain.setValueAtTime(.0001, t0); gn.gain.exponentialRampToValueAtTime(.12, t0 + .02); gn.gain.exponentialRampToValueAtTime(.0001, t0 + .3);
    o.connect(gn).connect(AC.destination); o.start(t0); o.stop(t0 + .32);
  } catch (e) { /* sin sonido */ }
}
function sfx(kind) {
  if (!S.sound) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    if (AC.state === 'suspended') AC.resume(); // iOS lo crea en pausa hasta que se reanuda tras un toque
    const seq = { ok: [[660, 0], [990, .09]], bad: [[220, 0], [165, .12]], combo: [[784, 0], [988, .07], [1319, .14]], win: [[523, 0], [659, .1], [784, .2], [1046, .32], [1319, .44]], heart: [[880, 0], [1175, .1]] }[kind];
    seq.forEach(([f, tt]) => {
      const o = AC.createOscillator(), gn = AC.createGain(), t0 = AC.currentTime + tt;
      o.type = kind === 'bad' ? 'square' : 'triangle'; o.frequency.value = f;
      gn.gain.setValueAtTime(0.0001, t0);
      gn.gain.exponentialRampToValueAtTime(kind === 'bad' ? 0.045 : 0.12, t0 + 0.02);
      gn.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.24);
      o.connect(gn).connect(AC.destination); o.start(t0); o.stop(t0 + 0.26);
    });
  } catch (e) { /* sin audio */ }
}

/* ---------- vidas, racha y meta ---------- */
// Otro día: si faltó alguno, los protectores lo cubren (P.checkStreak); si no hay bastantes, la racha se pierde.
function normalizeDay() {
  const saved = P.checkStreak(S, today());
  if (saved > 0) { Store.save(); setTimeout(() => toast(t('streak.saved', { n: saved })), 600); }
  if (S.daily.day !== today()) P.totals(S, today());
}
function regen() {
  if (S.hearts >= MAXH) { S.hearts = MAXH; return 0; }
  if (!S.heartsTs) S.heartsTs = Date.now();
  const n = Math.floor((Date.now() - S.heartsTs) / HEART_MS);
  if (n > 0) { const b = S.hearts; S.hearts = Math.min(MAXH, S.hearts + n); S.heartsTs += n * HEART_MS; if (S.hearts >= MAXH) S.heartsTs = 0; return S.hearts - b; }
  return 0;
}
const loseHeart = () => { if (S.hearts >= MAXH) S.heartsTs = Date.now(); S.hearts = Math.max(0, S.hearts - 1); };
const addHearts = n => { const b = S.hearts; S.hearts = Math.min(MAXH, S.hearts + n); if (S.hearts >= MAXH) S.heartsTs = 0; return S.hearts - b; };
const nextHeartMs = () => S.hearts >= MAXH ? 0 : Math.max(0, HEART_MS - (Date.now() - S.heartsTs));
const timerText = () => S.hearts >= MAXH ? t('hearts.full') : t('hearts.next', { t: fmtMs(nextHeartMs()) });
const bumpStreak = () => P.bumpStreak(S, today());

/* ---------- progreso ---------- */
// El progreso se guarda por identificador de día (order.js); d es la posición del día (0-29) en el temario actual.
const ORDER = window.NibbleOrder;
const dayId = (c, d) => ORDER[c][d];
const dayPos = (c, id) => ORDER[c].indexOf(id);
const nodeKey = (c, d, k) => `${c}:${dayId(c, d)}:${k}`;
function currentIndex(c) { for (let i = 0; i < DAYS * PER_DAY; i++) if (!S.done[nodeKey(c, Math.floor(i / PER_DAY), i % PER_DAY)]) return i; return DAYS * PER_DAY; }
const doneCount = c => { let n = 0; for (let i = 0; i < DAYS * PER_DAY; i++) if (S.done[nodeKey(c, Math.floor(i / PER_DAY), i % PER_DAY)]) n++; return n; };
const dayDone = (c, d) => { let n = 0; for (let k = 0; k < PER_DAY; k++) if (S.done[nodeKey(c, d, k)]) n++; return n; };
const currentDay = c => Math.min(DAYS - 1, Math.floor(currentIndex(c) / PER_DAY));
// Un día con algún nivel hecho sigue abierto aunque el temario se haya reordenado y haya otro pendiente antes.
const dayUnlocked = (c, d) => d * PER_DAY <= currentIndex(c) || dayDone(c, d) > 0;
const phase = d => (d >= 20 ? 2 : d >= 10 ? 1 : 0);

/* ---------- contenido ---------- */
const pending = {};
// El generador de ejercicios no hace falta en la portada: se descarga al entrar en la app.
const loadPractice = () => (window.NibblePractice ? Promise.resolve() : loadScript('assets/js/practice.js').catch(() => null));
function loadScript(src) { return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => { s.remove(); rej(new Error(src)); }; document.head.appendChild(s); }); }
async function getContent(course, loc) {
  const C = window.Sintaxis.content;
  if (C[course]?.[loc]) return { course, loc, data: C[course][loc], fallback: false };
  const k = course + '/' + loc;
  if (!pending[k]) pending[k] = loadScript(`content/${course}/${loc}.js?v=${VERSION}`).catch(() => null);
  await pending[k];
  if (C[course]?.[loc]) return { course, loc, data: C[course][loc], fallback: false };
  if (loc !== 'es') { const r = await getContent(course, 'es'); return r && Object.assign({}, r, { fallback: true }); }
  return null;
}
async function loadCurrent() {
  const r = await getContent(S.course, S.locale);
  CUR = r ? r : { course: S.course, loc: S.locale, data: null, fallback: false };
  if (CUR.data) CUR.data.days.forEach((day, di) => day.x.forEach((x, i) => { x.ref = `${CUR.course}:${dayId(CUR.course, di)}:${i}`; }));
}
const dayData = d => CUR && CUR.data && CUR.data.days[d];
// Un curso puede estar a medio escribir: los días que faltan se muestran como "Próximamente".
const dayTitle = d => (dayData(d) ? dayData(d).t : t('day.soon'));

/* ---------- navegación ---------- */
function parseHash() {
  const h = location.hash.replace(/^#/, '');
  let m;
  if (h === 'taller') return { v: 'workshop' };
  if ((m = h.match(/^taller-([a-z]+)-(\d)$/))) return { v: 'code', ws: { pid: m[1], s: Math.max(0, +m[2] - 1) } };
  if ((m = h.match(/^day-(\d+)-try-(\d+)$/))) return { v: 'code', d: Math.max(0, Math.min(DAYS - 1, +m[1] - 1)), tryI: +m[2] };
  if ((m = h.match(/^day-(\d+)-code-(\d+)$/))) return { v: 'code', d: Math.max(0, Math.min(DAYS - 1, +m[1] - 1)), i: +m[2] };
  if ((m = h.match(/^day-(\d+)(?:-(guide|practice))?$/))) return { v: 'day', d: Math.max(0, Math.min(DAYS - 1, +m[1] - 1)), tab: m[2] || null };
  if (h === 'courses' || h === 'profile' || h === 'kibi') return { v: h };
  if (h === 'liga') return { v: 'league' };
  const pt = h.match(/^profile-(logros|ajustes)$/); if (pt) return { v: 'profile', ptab: pt[1] };
  if (h === 'sugerencias') return { v: 'suggest' };
  return { v: 'map' };
}
function go(hash) { if (location.hash === '#' + hash) render(true); else location.hash = hash; }
const dayHash = (d, tab) => `day-${d + 1}${tab ? '-' + tab : ''}`;
