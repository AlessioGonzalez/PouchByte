/* Nibble: interfaz. Depende de content-api.js, i18n.js y store.js. */
(function () {
'use strict';
const VERSION = '4.32.0';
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
const joinTokens = ts => { let s = ''; ts.forEach((x, i) => { const p = ts[i - 1]; if (i > 0 && !/^[().;:,\]]/.test(x) && !/[(.\[]$/.test(p)) s += ' '; s += x; }); return s; };
// Los teclados de iOS y Android cambian comillas, guiones y puntos ("puntuación inteligente"): se deshace antes de comparar.
const plain = s => s.replace(/[“”„‟″«»]/g, '"').replace(/[‘’‚‛′]/g, "'")
  .replace(/—/g, '--').replace(/–/g, '-').replace(/…/g, '...').replace(/[  ]/g, ' ');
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
const outfitOpen = id => { const r = OUTFITS.find(([k]) => k === id); return !!r && (isShop(r) ? !!S.shop[id] : reqMet(r[2])); };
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
function eggUnlock(id) {
  if (S.ach[id]) return false;
  P.unlock(S, [id]); Store.save();
  toast(t('egg.' + id)); sfx('win');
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

/* ---------- piezas comunes ---------- */
const THEMES = ['auto', 'light', 'dark'];
const FONTS = ['s', 'm', 'l'];
// Temas de color del código: el primero está siempre; los demás se desbloquean con un logro.
const CODE_THEMES = [['ink', null], ['phosphor', 'streak3'], ['paper', 'week'], ['amber', 'run50']];
const codeThemeOpen = id => { const r = CODE_THEMES.find(([k]) => k === id); return !!r && (!r[1] || !!S.ach[r[1]]); };
const darkMQ = window.matchMedia && matchMedia('(prefers-color-scheme: dark)');
// Tema, tamaño de letra, animaciones y tema del código. theme.js los aplica antes de pintar para que no parpadee.
function applyColorScheme() {
  const th = THEMES.includes(S.theme) ? S.theme : 'auto', de = document.documentElement;
  if (th === 'auto') delete de.dataset.theme; else de.dataset.theme = th;
  const fs = FONTS.includes(S.font) ? S.font : 'm';
  if (fs === 'm') delete de.dataset.font; else de.dataset.font = fs;
  if (S.motion === 'reduce') de.dataset.motion = 'reduce'; else delete de.dataset.motion;
  de.dataset.code = codeThemeOpen(S.codeTheme) ? S.codeTheme : 'ink';
  try { localStorage.setItem('nibble.theme', th); localStorage.setItem('nibble.font', fs); localStorage.setItem('nibble.motion', S.motion === 'reduce' ? 'reduce' : ''); } catch (e) { /* */ }
  const dark = th === 'dark' || (th === 'auto' && darkMQ && darkMQ.matches);
  const meta = document.querySelector('meta[name="theme-color"]'); if (meta) meta.content = dark ? '#0F1014' : '#F4F2EC';
}
if (darkMQ && darkMQ.addEventListener) darkMQ.addEventListener('change', () => applyColorScheme());
function applyTheme() {
  const m = META[S.course], r = document.documentElement.style;
  r.setProperty('--lang', m.color); r.setProperty('--lang-dark', m.dark); r.setProperty('--lang-ink', m.ink); r.setProperty('--lang-btn', m.btn);
  document.documentElement.lang = S.locale || window.I18N.get();
  applyColorScheme();
}
const badge = c => { const m = META[c]; return `<span class="badge" style="--c:${m.btn};--cd:${m.dark};--ci:${m.ink}">${esc(m.short)}</span>`; };
const dailyXp = () => (S.daily.day === today() ? S.daily.xp : 0);

/* Un día, un byte: cada nivel aprobado enciende un bit (el nivel 1 es el bit más alto). */
const byteOf = (c, d) => { let v = 0; for (let k = 0; k < PER_DAY; k++) if (S.done[nodeKey(c, d, k)]) v |= 128 >> k; return v; };
const hex = v => '0x' + v.toString(16).toUpperCase().padStart(2, '0');
function bitsHTML(c, d, cur = -1) {
  let h = '';
  for (let k = 0; k < PER_DAY; k++) h += `<i class="${S.done[nodeKey(c, d, k)] ? 'on' : ''}${k === cur ? ' cur' : ''}${k === RETO ? ' reto' : ''}"></i>`;
  return `<span class="bits" role="img" aria-label="${t('bits.aria', { n: dayDone(c, d), m: PER_DAY })}">${h}</span>`;
}
// Registro de 8 bits: el día como una placa con 8 luces (una por nivel, la 7 a la izquierda) y un visor con su byte.
// cur: nivel que toca ahora; just: nivel recién completado (su luz se enciende con una transición).
function registerHTML(c, d, o = {}) {
  const v = byteOf(c, d), bin = v.toString(2).padStart(8, '0');
  let leds = '';
  for (let k = 0; k < PER_DAY; k++) {
    const on = S.done[nodeKey(c, d, k)];
    leds += `<span class="led${on ? ' on' : ''}${k === RETO ? ' reto' : ''}${k === o.cur ? ' cur' : ''}${k === o.just ? ' just' : ''}"><i></i><small>${7 - k}</small></span>`;
  }
  return `<div class="register" role="img" aria-label="${t('bits.aria', { n: dayDone(c, d), m: PER_DAY })} · ${hex(v)}">
    <div class="reg-top"><span>${esc(META[c].short)}·${String(d + 1).padStart(2, '0')}</span><span class="screw"></span><span class="screw"></span><span>8 bit</span></div>
    <div class="reg-leds">${leds}</div>
    <div class="reg-lcd"><b>${hex(v)}</b><span>${bin.slice(0, 4)} ${bin.slice(4)}</span></div></div>`;
}
// Los 30 días de un curso en una tira: lleno, a medias o vacío.
function stripHTML(c) {
  let h = ''; for (let d = 0; d < DAYS; d++) { const n = dayDone(c, d); h += `<i class="${n === PER_DAY ? 'on' : n ? 'half' : ''}"></i>`; }
  return `<span class="strip" aria-hidden="true">${h}</span>`;
}
function heartsMeter(big) {
  return `<div class="hmeter ${big ? 'big' : ''}"><b>${I.energy}${S.hearts}<small>/${MAXH}</small></b>
    <span class="meter heart" role="meter" aria-valuemin="0" aria-valuemax="${MAXH}" aria-valuenow="${S.hearts}" aria-label="${t('hearts.aria', { n: S.hearts, m: MAXH })}"><i style="width:${S.hearts / MAXH * 100}%"></i></span></div>`;
}
function langPick() { return `<div class="langpick" role="group" aria-label="${t('profile.lang')}">${LOCALES.map(l => `<button class="${S.locale === l ? 'on' : ''}" data-locale="${l}" aria-pressed="${S.locale === l}" title="${t('lang.' + l)}">${l}</button>`).join('')}</div>`; }
function syncHTML() {
  const st = Store.sync;
  return `<div class="sync ${st === 'ok' ? 'ok' : st === 'busy' ? 'busy' : st === 'err' ? 'err' : ''}" data-sync><i></i>${t('sync.' + st)}</div>`;
}

// Cada entrada lleva su color (--c): el icono va en una pastilla de ese color. El nivel extra está en el panel de vidas;
// Sugerencias, al pie del lateral y en el perfil (en el móvil no cabe en el menú).
function navItems() {
  const cd = currentDay(S.course);
  return [
    ['map', t('nav.map'), I.map, '#map', 'var(--lang)'],
    ['today', t('nav.today'), I.play, '#' + dayHash(cd), 'var(--ok)'],
    ['courses', t('nav.courses'), I.grid, '#courses', 'var(--gem)'],
    ['workshop', t('nav.workshop'), I.store, '#taller', 'var(--heart)'],
    ['kibi', t('nav.kibi'), I.hanger, '#kibi', 'var(--kibi)'],
    ['league', t('nav.league'), I.trophy, '#liga', 'var(--gold)'],
    ['profile', t('nav.profile'), I.user, '#profile', 'var(--muted)'],
    ['suggest', t('nav.suggest'), I.chat, '#sugerencias', 'var(--muted)'],
  ];
}
const navOn = id => { const cd = currentDay(S.course); return (id === 'map' && route.v === 'map') || (id === 'today' && route.v === 'day' && route.d === cd) || id === route.v; };
const navBtn = ([id, label, ic, href, c], cls = '') => { const on = navOn(id);
  return `<button class="navbtn ${cls} ${on ? 'on' : ''}" style="--c:${c}" data-go="${href.slice(1)}" ${on ? 'aria-current="page"' : ''}><span class="nico">${ic}</span><span class="lbl">${label}</span></button>`; };
// Lateral: por secciones. Móvil (compact): cinco botones con Continuar en el centro, destacado.
function navHTML(compact) {
  const it = Object.fromEntries(navItems().map(r => [r[0], r]));
  if (compact) return ['map', 'league', 'today', 'kibi', 'profile'].map(id => navBtn(it[id], id === 'today' ? 'navcta' : '')).join('');
  return `<p class="navsec">${t('nav.sec.learn')}</p>${['map', 'today', 'workshop', 'courses'].map(id => navBtn(it[id])).join('')}
    <p class="navsec">${t('nav.sec.you')}</p>${['kibi', 'league', 'profile'].map(id => navBtn(it[id])).join('')}`;
}
// Selector de curso del lateral (en pantallas estrechas va en la barra superior).
function sideCourseHTML() {
  const c = S.course, p = Math.round(doneCount(c) / (DAYS * PER_DAY) * 100);
  return `<div class="dropwrap side-course"><button class="cswitch big" data-act="coursemenu" aria-haspopup="menu" aria-expanded="${menuOpen}">${badge(c)}
    <span class="cinfo"><b>${META[c].name}</b><small>${t('map.dayOf2', { d: currentDay(c) + 1 })} · ${p}%</small></span>${I.caret}</button>${menuOpen ? courseMenu() : ''}</div>`;
}

/* Indicadores de la barra superior: cada uno con su nombre accesible y una ficha al tocarlo que explica qué es. */
let statOpen = null;
function statsHTML() {
  return [['streak', I.flame, S.streak, S.lastDay === today()], ['xp', I.bolt, S.xp, true], ['seeds', I.seed, seedsLeft(), true], ['hearts', I.energy, S.hearts, S.hearts > 0]].map(([id, ic, n, on]) => {
    const unit = id === 'xp' ? 'XP' : id === 'hearts' ? `/${MAXH}` : t('stat.u.' + id, { n });
    return `<button class="stat ${id} ${on ? 'on' : ''}" data-stat="${id}" aria-expanded="${statOpen === id}" aria-label="${esc(t('stat.' + id))}: ${n} ${esc(unit)}" title="${esc(t('stat.' + id))}">${ic}<b>${n}</b></button>`;
  }).join('');
}
function statPopHTML() {
  const id = statOpen; if (!id) return '';
  let body;
  if (id === 'hearts') body = `${heartsMeter()}<p>${t('hearts.desc', { n: EXTRA_HEARTS })}</p><p class="timer" data-timer>${timerText()}</p>
    <button class="btn gold small block" data-act="extra">${I.plus}${t('hearts.extraBtn', { n: EXTRA_HEARTS })}</button>`;
  else if (id === 'streak') body = `<p>${t('stat.streak.d')}</p><p class="note">${S.lastDay === today() ? t('stat.streak.on') : t('stat.streak.off')}</p><p class="note shieldnote">${I.shield}${t('stat.shields', { n: P.shieldsHeld(S), m: P.SHIELD_MAX })}</p><p class="note">${I.chain} ${t('stat.run')}: <b>${S.run.cur}</b> · ${t('stat.run.best', { n: S.run.best || 0 })}</p>`;
  else if (id === 'seeds') body = `<p>${t('stat.seeds.d')}</p><button class="btn gold small block" data-go="kibi">${I.seed}${t('shop.open')}</button>`;
  else if (id === 'run') body = `<p>${t('stat.run.d')}</p><p class="note">${t('stat.run.best', { n: S.run.best || 0 })}</p>`;
  else body = `<p>${t('stat.xp.d')}</p><p class="note">${t('goal.today', { n: dailyXp(), m: S.goal })}</p>`;
  return `<div class="statpop ${id}" role="dialog" aria-label="${esc(t('stat.' + id))}"><h3>${t('stat.' + id)}</h3>${body}</div>`;
}
function courseMenu() {
  return `<div class="dropdown" role="menu"><p class="dh">${t('top.courses')}</p>${COURSES.map(c => {
    const p = Math.round(doneCount(c) / (DAYS * PER_DAY) * 100);
    return `<button class="ditem ${c === S.course ? 'on' : ''}" role="menuitem" data-course="${c}">${badge(c)}<span><b>${META[c].name}${WIP.has(c) ? ` <small class="wiptag">${t('wip.tag')}</small>` : ''}</b><span class="meter lang" style="--c:${META[c].color}"><i style="width:${p}%"></i></span></span><small>${p}%</small></button>`;
  }).join('')}</div>`;
}
let menuOpen = false;
function topbarHTML() {
  return `<div class="dropwrap"><button class="cswitch" data-act="coursemenu" aria-haspopup="menu" aria-expanded="${menuOpen}">${badge(S.course)}<span class="cname">${META[S.course].name}</span>${I.caret}</button>${menuOpen ? courseMenu() : ''}</div>
  <button class="searchbtn" data-act="palette" aria-label="${t('nav.search')}">${I.search}<span class="lbl">${t('nav.search')}</span><span class="kbd">Ctrl K</span></button>
  <span class="grow"></span>${navigator.onLine ? '' : `<span class="offpill" data-offline role="status" title="${t('net.off')}" aria-label="${t('net.off')}">${I.wifioff}<span class="lbl">${t('net.off')}</span></span>`}<div class="stats">${statsHTML()}${statPopHTML()}</div>`;
}
// "Hoy": la meta diaria y lo que toca hoy (reto diario, repaso, Taller). En pantalla ancha va en el panel derecho;
// en estrecha, en el mapa. Nunca en los dos sitios a la vez.
const WIDE = window.matchMedia ? matchMedia('(min-width: 1181px)') : { matches: false };
function todayHTML() {
  const dx = dailyXp(), pct = Math.min(100, dx / S.goal * 100);
  return `<section class="card todaycard"><div class="card-h"><h3>${t('today.title')}</h3><span class="mono">${dx}/${S.goal} XP</span></div>
    <span class="meter" role="progressbar" aria-label="${t('goal.title')}" aria-valuemin="0" aria-valuemax="${S.goal}" aria-valuenow="${dx}"><i style="width:${pct}%"></i></span>
    <p class="note">${dx >= S.goal ? t('goal.done') : t('goal.left', { n: S.goal - dx })}</p>
    <div class="tasks">${dailyCardHTML()}${repasoCardHTML()}${wsCardHTML(S.course)}</div></section>`;
}
const railHTML = () => (WIDE.matches ? todayHTML() : '');
function renderChrome() {
  $('#brand').innerHTML = `${kibi('idle', 36)}<span class="lbl">PouchByte</span>`;
  $('#sidenav').innerHTML = sideCourseHTML() + navHTML();
  $('#bottomnav').innerHTML = navHTML(true);
  $('#topbar').innerHTML = topbarHTML();
  $('#rail').innerHTML = railHTML();
  const who = Store.user ? `<div class="who"><span class="av">${esc((Store.user.email || '?')[0].toUpperCase())}</span><span class="em">${esc(Store.user.email || '')}${syncHTML()}</span><button class="iconbtn" data-act="signout" title="${t('profile.signout')}" aria-label="${t('profile.signout')}">${I.logout}</button></div>` : '';
  $('#sidefoot').innerHTML = navBtn(navItems().find(r => r[0] === 'suggest'), 'small') + langPick() + (Store.user ? '' : syncHTML()) + who;
}

/* ---------- vista: mapa ---------- */
function dayRow(c, d, cur, cd) {
  const n = dayDone(c, d), soon = !dayData(d), done = n === PER_DAY, isCur = d === cd && cur < DAYS * PER_DAY;
  const st = soon ? 'soon' : done ? 'done' : isCur ? 'cur' : !dayUnlocked(c, d) ? 'lock' : 'open';
  const end = st === 'done' ? I.check : st === 'lock' || st === 'soon' ? I.lock : st === 'cur' ? `<span class="go">${t('map.go')}</span>` : I.right;
  return `<button class="dayrow ${st}" data-go="${dayHash(d)}" style="--i:${d % 10}" aria-label="${t('day.n', { d: d + 1 })}: ${esc(dayTitle(d))}. ${t('bits.aria', { n, m: PER_DAY })}">
    <span class="dnum">${st === 'cur' ? kibi('idle', 30, 'still') : String(d + 1).padStart(2, '0')}</span><span class="dtitle">${esc(dayTitle(d))}</span>${st === 'lock' || st === 'soon' ? '<span class="nob"></span><span class="nob"></span>' : `${bitsHTML(c, d, st === 'cur' ? cur % PER_DAY : -1)}<code class="hex">${hex(byteOf(c, d))}</code>`}<span class="dend">${end}</span></button>`;
}
function renderMap() {
  const c = S.course, cur = currentIndex(c), cd = currentDay(c), dn = doneCount(c), all = cur >= DAYS * PER_DAY;
  let h = `<div class="wrap">`;
  if (CUR.fallback) h += `<p class="notice">${t('content.fallback')}</p>`;
  if (WIP.has(c)) h += `<div class="wipbanner"><div class="wiptape" aria-hidden="true"></div>${wipKibi(64)}<p><b>${t('wip.title', { c: META[c].name })}</b> ${t('wip.body', { c: META[c].name })}</p></div>`;
  h += `<section class="hero"><div class="hero-copy"><p class="eyebrow">${META[c].name} · ${t('map.dayOf2', { d: cd + 1 })}</p>
    <h1>${all ? t('map.allDone') : esc(dayTitle(cd))}</h1>
    <p class="lead">${all ? t('map.allDoneDesc') : esc(dayData(cd) ? dayData(cd).d : '')}</p>
    <div class="row"><button class="btn primary" data-go="${dayHash(cd)}">${I.play}${dn ? t('map.continue', { d: cd + 1 }) : t('map.start')}</button><small class="mono">${t('map.levels', { n: dn, m: DAYS * PER_DAY })}</small></div></div>
    <div class="hero-visual">${registerHTML(c, cd, { cur: all ? -1 : cur % PER_DAY })}</div>
    <span class="meter course" role="progressbar" aria-label="${t('map.title', { c: META[c].name })}" aria-valuemin="0" aria-valuemax="${DAYS * PER_DAY}" aria-valuenow="${dn}"><i style="width:${dn / (DAYS * PER_DAY) * 100}%"></i></span></section>`;
  if (S.stats.lessons === 0) h += `<div class="kibistrip">${pokeKibi('idle', 64)}${bubble(`<b>${t('map.welcomeTitle')}</b> ${t('map.welcome')}`)}<button class="btn small ghost" data-go="kibi">${I.hanger}<span>${t('kibi.dress')}</span></button></div>`;
  if (!WIDE.matches) h += todayHTML();
  // Un curso con semanas (NibbleWeeks) se agrupa por semana; el resto, en tres bloques de 10 días.
  const weeks = window.NibbleWeeks && NibbleWeeks[c];
  const groups = weeks ? weeks.map((b, i) => [i ? weeks[i - 1] : 0, b, t('phase.week', { n: i + 1 })]) : [0, 1, 2].map(p => [p * 10, p * 10 + 10, t('phase.' + p)]);
  for (const [a, b, name] of groups) {
    let full = 0; for (let d = a; d < b; d++) if (dayDone(c, d) === PER_DAY) full++;
    h += `<section class="phase"><div class="phase-h"><h2>${name}</h2><span class="mono">${t('phase.days', { a: a + 1, b })} · ${full}/${b - a}</span></div><div class="dayrows">`;
    for (let d = a; d < b; d++) h += dayRow(c, d, cur, cd);
    h += `</div></section>`;
  }
  return h + `</div>`;
}

/* ---------- vista: día ---------- */
function renderDay() {
  const c = S.course, d = route.d, day = dayData(d), cur = currentIndex(c), unlocked = dayUnlocked(c, d), n = dayDone(c, d);
  if (!day) return `<div class="wrap"><div class="nextday">${kibi('idle', 90, 'float')}<h2>${t('day.n', { d: d + 1 })}: ${t('day.soon')}</h2><p>${t('day.soonDesc')}</p>
    <button class="btn primary" data-go="map">${t('nav.map')}</button></div></div>`;
  const tab = route.tab || (unlocked && n > 0 ? 'practice' : 'guide');
  const curK = cur >= d * PER_DAY && cur < (d + 1) * PER_DAY ? cur % PER_DAY : -1;
  let h = `<div class="wrap">${CUR.fallback ? `<p class="notice">${t('content.fallback')}</p>` : ''}
   <header class="dayhead"><div class="top"><button class="crumb" data-go="map">${I.left}${t('nav.map')}</button>
     <div class="nav2"><button class="iconbtn" data-go="${dayHash(d - 1)}" ${d === 0 ? 'disabled' : ''} aria-label="${t('day.prev')}">${I.left}</button><button class="iconbtn" data-go="${dayHash(d + 1)}" ${d === DAYS - 1 ? 'disabled' : ''} aria-label="${t('day.next')}">${I.right}</button></div></div>
     <p class="eyebrow">${t('day.nOf', { d: d + 1 })} · ${t('lvl.' + phase(d))}</p><h1>${esc(day.t)}</h1><p class="lead">${esc(day.d)}</p>
     <div class="daybyte">${bitsHTML(c, d, curK)}<code class="hex">${hex(byteOf(c, d))}</code><small>${t('bits.aria', { n, m: PER_DAY })}</small></div></header>
   ${[7, 14, 21, 30].includes(d + 1) ? `<button class="wsbanner" data-go="taller">${I.store}<span>${t('ws.dayBanner')}</span><b>${t('ws.open')}</b></button>` : ''}
   <div class="tabs" role="tablist" data-tab="${tab}">
     <button role="tab" aria-selected="${tab === 'guide'}" class="${tab === 'guide' ? 'on' : ''}" data-go="${dayHash(d, 'guide')}">${I.book}${t('day.guide')}</button>
     <button role="tab" aria-selected="${tab === 'practice'}" class="${tab === 'practice' ? 'on' : ''}" data-go="${dayHash(d, 'practice')}">${I.target}${t('day.practice')}</button></div>`;
  if (tab === 'guide') {
    h += `<div class="readbar" aria-hidden="true"><i></i></div><div class="guide">${day.guide.map((s, i) => `<section class="gsec ${s.real ? 'real' : ''}">
      <h2>${esc(s.h)}${s.real ? `<span class="tag-real">${I.bulb}${t('day.real')}</span>` : ''}</h2>
      ${s.p.map(p => `<p>${rich(p)}</p>`).join('')}
      ${s.code ? `<div class="codewrap">${codeBlock(s.code, c)}<div class="codebtns"><button class="copybtn" data-copy="${d}:${i}">${t('day.copy')}</button><button class="copybtn try" data-go="day-${d + 1}-try-${i}">${I.play}${t('try.btn')}</button></div></div>` : ''}</section>`).join('')}
      ${(day.lab || []).map((ex, i) => `<section class="labcard"><span class="ex-kind write">${I.code}${t('code.kind')}</span><h2>${t('code.title')}</h2><p>${rich(ex.q)}</p>
        <button class="btn" data-go="${dayHash(d)}-code-${i}">${I.code}${t('code.open')}</button></section>`).join('')}
      <div class="guide-end">${kibi('happy', 64)}<p>${t('day.guideEnd')}</p><button class="btn primary" data-go="${dayHash(d, 'practice')}">${I.target}${t('day.startPractice')}</button></div></div>
      <div class="practice-fab" id="fab"><button class="btn primary block" data-go="${dayHash(d, 'practice')}">${I.target}${t('day.startPractice')}</button></div>`;
  } else if (!unlocked) {
    h += `<div class="nextday">${I.lock.replace('<svg', '<svg style="width:40px;height:40px"')}<h2>${t('day.locked')}</h2><p>${t('day.lockedDesc')}</p>
      <button class="btn gold" data-jump="${d}">${t('day.jump')}</button></div>`;
  } else {
    h += `<ol class="levels">`;
    for (let k = 0; k < PER_DAY; k++) {
      const gi = d * PER_DAY + k, key = nodeKey(c, d, k), st = S.done[key] ? 'done' : gi === cur ? 'current' : 'locked', isReto = k === RETO;
      const xp = st === 'done' ? (isReto ? 5 : 2) : isReto ? 20 : 5;
      const desc = st === 'locked' ? t('node.lockedDesc') : t(isReto ? 'node.retoDesc' : 'node.practiceDesc', { n: sectionsOf(k) }) + (st === 'done' ? ' ' + t('node.done') : '');
      h += `<li class="level ${st} ${isReto ? 'reto' : ''} ${justDone === key ? 'just' : ''} ${justUnlock === key ? 'unlock' : ''}">
        <span class="lbit" aria-hidden="true">${st === 'done' ? 1 : 0}</span>
        <div class="linfo">${st === 'locked' ? '' : `<span class="lk">${isReto ? I.crown : ''}${t('level.bit', { n: k + 1 })}</span>`}<b>${st === 'locked' && isReto ? I.crown : ''}${isReto ? t('node.reto') : t('node.practice', { n: k + 1 })}</b>${st === 'locked' ? '' : `<p>${desc}</p>`}</div>
        ${st === 'locked' ? `<span class="lstate" role="img" aria-label="${t('node.locked')}">${I.lock}</span>` : `<button class="btn small ${st === 'current' ? (isReto ? 'gold' : 'primary') : 'ghost'}" data-start="${key}">${st === 'done' ? t('node.replay', { xp }) : t('node.go', { xp })}</button>`}</li>`;
    }
    h += `</ol>`;
    if (S.done[nodeKey(c, d, RETO)]) h += `<div class="nextday done">${kibi('happy', 80)}<h2>${d === DAYS - 1 ? t('day.allDone') : t('day.complete')}</h2><p class="mono">${t('day.byteWritten', { h: hex(byteOf(c, d)) })}</p>${d < DAYS - 1 ? `<button class="btn primary" data-go="${dayHash(d + 1)}">${t('day.goNext', { d: d + 2 })}</button>` : ''}</div>`;
  }
  return h + `</div>`;
}
/* ---------- vista: escribir un programa (day.lab) ---------- */
// CodeMirror solo se descarga al abrir esta vista. Al cambiar de versión: node scripts/build-vendor.mjs y actualiza CM_SRC.
const CM_SRC = 'assets/vendor/codemirror-6.44.2.js';
const SYMBOLS = ['(', ')', '[', ']', '{', '}', ':', ';', '"', "'", '=', '<', '>', '\t'];
let cm = null, cmLoad = null, cmPending = null, draftTimer = 0;
const labKey = (c, d, i) => `${c}:${dayId(c, d)}:lab:${i}`;
const labEx = () => {
  if (route.ws) return wsReady() ? wsExercise(route.ws.pid, route.ws.s) : null;
  const day = dayData(route.d);
  if (route.tryI !== undefined) { const g = day && day.guide[route.tryI]; return g && g.code ? { q: t('try.q'), start: runnable(g.code, S.course), tests: [], sol: '', e: '', h: g.h } : null; }
  return day && day.lab ? day.lab[route.i] : null;
};
// Los ejemplos de Java y C++ de la guía suelen ser fragmentos: se meten en un programa completo para poder ejecutarlos.
// Las definiciones (clases y funciones, que empiezan en la columna 0) van fuera de main.
function runnable(code, lang) {
  if (lang === 'java' ? /class\s+Main\b/.test(code) : lang === 'cpp' ? /\bmain\s*\(/.test(code) : true) return code;
  const DEF = lang === 'java' ? /^(static |class |interface |record |enum |public class )/ : /^(class |struct |enum |template)|^(?!(if|for|while|switch|else|return)\b)[\w:<>]+[\s*&]+\w+\([^;]*\)\s*(const\s*)?\{$/;
  const defs = [], body = []; let inDef = false;
  for (const l of code.split('\n')) {
    if (!inDef && DEF.test(l)) inDef = true;
    (inDef ? defs : body).push(l);
    if (inDef && /^\};?$/.test(l)) inDef = false;
  }
  const inner = body.map(l => (l ? '        ' + l : l)).join('\n'), outer = defs.map(l => (l ? '    ' + l : l)).join('\n');
  return lang === 'java'
    ? `import java.util.*;\n\npublic class Main {\n${outer ? outer + '\n\n' : ''}    public static void main(String[] args) {\n${inner}\n    }\n}\n`
    : `#include <iostream>\n#include <string>\n#include <vector>\n#include <map>\n#include <algorithm>\n\n${defs.length ? defs.join('\n') + '\n\n' : ''}int main() {\n${body.map(l => (l ? '    ' + l : l)).join('\n')}\n    return 0;\n}\n`;
}
const curLabKey = () => (route.ws ? wsKey(S.course, route.ws.pid, route.ws.s) : route.tryI !== undefined ? `${S.course}:${dayId(S.course, route.d)}:try:${route.tryI}` : labKey(S.course, route.d, route.i));
function loadCM() {
  if (window.NibbleCM) return Promise.resolve(window.NibbleCM);
  return cmLoad || (cmLoad = new Promise((ok, ko) => {
    const s = document.createElement('script'); s.src = CM_SRC;
    s.onload = () => ok(window.NibbleCM);
    s.onerror = () => { cmLoad = null; s.remove(); ko(new Error('cm')); };
    document.head.append(s);
  }));
}
// Guarda el borrador pendiente (al escribir se espera un momento; al salir de la vista, al instante).
function flushDraft() {
  clearTimeout(draftTimer);
  if (!cmPending) return;
  const [key, start, code] = cmPending; cmPending = null;
  let ok = true;
  if (code === start) P.dropDraft(S, key); else ok = P.saveDraft(S, key, code);
  Store.save();
  const note = $('#draftNote'); if (note) note.textContent = ok ? t('code.saved') : t('code.tooLong');
}
function renderCode() {
  const c = S.course, d = route.d, ex = labEx(), canRun = true, server = c === 'java' || c === 'cpp';
  if (route.ws && (!ex || !wsOpen(c, ex.f.w))) return renderWorkshop();
  if (!ex) return renderDay();
  const head = route.ws
    ? `<header class="dayhead"><div class="top"><button class="crumb" data-go="taller">${I.left}${t('ws.title')}</button></div>
      <p class="eyebrow">${esc(wt('w.' + ex.f.w.id))} · ${t('ws.step', { n: ex.s + 1, m: ex.f.p.steps.length })}</p><h1>${esc(wt('p.' + ex.f.p.id))}</h1><p class="lead">${rich(ex.q)}</p></header>`
    : `<header class="dayhead"><div class="top"><button class="crumb" data-go="${dayHash(d, 'guide')}">${I.left}${esc(dayData(d).t)}</button></div>
      <p class="eyebrow">${t('day.nOf', { d: d + 1 })} · ${t(ex.h ? 'try.btn' : 'code.kind')}</p><h1>${ex.h ? esc(ex.h) : t('code.title')}</h1><p class="lead">${rich(ex.q)}</p></header>`;
  return `<div class="wrap codeview">${head}
    ${ex.tests.length && ex.tests[0].in ? `<div class="expect"><span>${t('run.input')}</span><pre>${esc(ex.tests[0].in.trimEnd())}</pre></div>` : ''}${ex.tests.length ? `<div class="expect"><span>${t('code.expected')}</span><pre>${esc(ex.tests[0].out)}</pre></div>` : ''}
    ${route.ws ? `<section class="hints" id="hints">${hintsHTML(ex, curLabKey())}</section>` : ''}
    <div class="editor" id="editor"><p class="editor-msg">${t('code.loading')}</p></div>
    <div class="symbar" role="toolbar" aria-label="${t('code.symbols')}">${SYMBOLS.map(s => `<button type="button" data-sym="${esc(s)}" aria-label="${s === '\t' ? t('code.tab') : esc(s)}">${s === '\t' ? '⇥' : esc(s)}</button>`).join('')}</div>
    <div class="code-actions"><small class="mono" id="draftNote" aria-live="polite">${P.draft(S, curLabKey()) !== null ? t('code.saved') : ''}</small>
      <button class="btn ghost" data-act="code-reset">${t('code.reset')}</button>
      ${canRun ? `${ex.tests.length ? `<button class="btn ghost" data-act="code-check">${I.check}${t('code.check')}</button>` : ''}<button class="btn primary" data-act="code-run">${I.play}${t('code.run')}</button>`
        : `<button class="btn primary" disabled data-soon title="${t('code.soon')}">${I.play}${t('code.run')}<small>${t('code.soon')}</small></button>`}</div>
    <section class="outpanel" id="outpanel" aria-live="polite"><h2>${t('code.output')}</h2><p>${canRun ? t('run.hint') : t('code.outputSoon')}</p>${server ? `<p class="note">${WIP.has(S.course) ? t('wip.note') : t(Store.user ? 'run.srv.note' : 'run.srv.auth')}</p>` : ''}</section></div>`;
}
async function mountEditor() {
  const host = $('#editor'), ex = labEx(); if (!host || !ex) return;
  const key = curLabKey();
  try {
    const CM = await loadCM();
    if (!host.isConnected) return;
    host.replaceChildren();
    cm = CM.create(host, { doc: P.draft(S, key) ?? ex.start, lang: S.course, label: t('code.editor'),
      onChange: code => { cmPending = [key, ex.start, code]; clearTimeout(draftTimer); draftTimer = setTimeout(flushDraft, 700); } });
  } catch (e) {
    host.innerHTML = `<p class="editor-msg">${t('code.loadError')}</p>`;
  }
}

/* ---------- ejecutar Python: Pyodide en un Worker (assets/js/py-worker.js) ---------- */
// Se crea al pulsar Ejecutar o Comprobar por primera vez. Un programa que pasa de RUN_MS se corta con terminate()
// y se prepara otro Worker al momento; la página nunca se congela.
const PY_MB = 13, RUN_MS = 5000;
const PYERR = ['NameError', 'SyntaxError', 'IndentationError', 'TabError', 'TypeError', 'ValueError', 'IndexError', 'KeyError', 'ZeroDivisionError',
  'AttributeError', 'EOFError', 'ModuleNotFoundError', 'ImportError', 'RecursionError', 'UnboundLocalError', 'AssertionError', 'FileNotFoundError', 'OverflowError'];
let pyW = null, pyBoot = null, pySeq = 0, runBusy = false;
function pyWorker() {
  if (pyW) return pyBoot;
  const w = pyW = new Worker('assets/js/py-worker.js', { type: 'module' });
  pyBoot = new Promise((ok, ko) => {
    w.onmessage = e => { if (e.data.ready) ok(); else if (e.data.bootError) ko(new Error(e.data.bootError)); };
    w.onerror = e => ko(new Error(e.message || 'worker'));
  });
  pyBoot.catch(() => { w.terminate(); if (pyW === w) pyW = null; });
  return pyBoot;
}
// El resultado lo puede falsear el propio código del alumno (postMessage desde el Worker o el iframe) y el servidor es
// otro sistema: solo pasan textos, un nombre de error con letras y números enteros. Así nada de ahí llega al HTML sin escapar.
const cleanRun = r => {
  r = r && typeof r === 'object' ? r : {};
  const type = r.type == null ? null : /^[A-Za-z_]w{0,59}$/.test(r.type) ? r.type : 'Error';
  return { out: String(r.out ?? ''), err: String(r.err ?? ''), type, line: Number.isInteger(r.line) && r.line > 0 ? r.line : null, cut: r.cut === true,
    remaining: Number.isInteger(r.remaining) ? r.remaining : undefined };
};
async function pyRun(code, input) {
  await pyWorker();
  const w = pyW, id = ++pySeq;
  return new Promise(ok => {
    const timer = setTimeout(() => { w.terminate(); if (pyW === w) { pyW = null; pyWorker().catch(() => {}); } ok({ type: 'Timeout', out: '', err: '' }); }, RUN_MS);
    w.onmessage = e => { if (e.data && e.data.id === id) { clearTimeout(timer); ok(cleanRun(e.data)); } };
    w.postMessage({ id, code, input });
  });
}
// Se compara la salida sin \r ni espacios al final de cada línea ni líneas vacías al final.
const normOut = s => String(s || '').replace(/\r\n?/g, '\n').split('\n').map(l => l.trimEnd()).join('\n').trimEnd();
const preOut = (txt, cls) => `<pre class="${cls}">${esc(txt)}</pre>`;
/* ---------- ejecutar JavaScript: iframe aislado (sandbox.html) con un Worker dentro ---------- */
// <iframe sandbox="allow-scripts">: origen opaco, sin sesión, localStorage, IndexedDB ni cookies de la web; sandbox.html
// tiene su propia CSP sin red. Solo se habla por postMessage. Si una ejecución pasa de RUN_MS, se destruye el iframe.
let jsF = null, jsReady = null;
function jsFrame() {
  if (jsF) return jsReady;
  const f = jsF = document.createElement('iframe');
  f.setAttribute('sandbox', 'allow-scripts'); f.src = 'sandbox.html'; f.hidden = true; f.title = 'sandbox'; f.setAttribute('aria-hidden', 'true'); f.tabIndex = -1;
  jsReady = new Promise((ok, ko) => {
    const onMsg = e => { if (e.source === f.contentWindow && e.data && e.data.ready) { removeEventListener('message', onMsg); ok(); } };
    addEventListener('message', onMsg);
    setTimeout(() => { removeEventListener('message', onMsg); ko(new Error('sandbox')); }, 10000);
  });
  jsReady.catch(() => { f.remove(); if (jsF === f) jsF = null; });
  document.body.append(f);
  return jsReady;
}
async function jsRun(code, input) {
  await jsFrame();
  const f = jsF, id = ++pySeq;
  return new Promise(ok => {
    const done = r => { clearTimeout(timer); removeEventListener('message', onMsg); ok(r); };
    const onMsg = e => { if (e.source === f.contentWindow && e.data && e.data.id === id) done(cleanRun(e.data)); };
    const timer = setTimeout(() => { f.remove(); if (jsF === f) jsF = null; done({ type: 'Timeout', out: '', err: '' }); }, RUN_MS);
    addEventListener('message', onMsg);
    f.contentWindow.postMessage({ id, code, input }, '*');
  });
}
const JSERR = ['ReferenceError', 'TypeError', 'SyntaxError', 'RangeError'];
// Lo que el entorno aislado no tiene (página, almacenamiento, cookies, red) se explica aparte.
const SANDBOXED = /localStorage|sessionStorage|indexedDB|document|window|cookie|fetch|XMLHttpRequest|NetworkError|Content Security Policy|SecurityError/i;
function errText(r) {
  if (S.course === 'java' || S.course === 'cpp') return t('srverr.' + (['Compile', 'Runtime', 'Timeout'].includes(r.type) ? r.type : 'other'), { type: r.type });
  const js = S.course === 'javascript';
  const k = r.type === 'Timeout' ? 'Timeout' : js && SANDBOXED.test(r.err || '') ? 'Sandbox' : (js ? JSERR : PYERR).includes(r.type) ? r.type : 'other';
  return (r.line ? t('run.line', { n: r.line }) + ' ' : '') + t((js ? 'jserr.' : 'pyerr.') + k, { type: r.type });
}
function errHelp(r) {
  if (S.course === 'java' || S.course === 'cpp') return `<div class="runhelp">${kibi('sad', 44)}${bubble(esc(errText(r)))}</div>`;
  const js = S.course === 'javascript';
  const k = r.type === 'Timeout' ? 'Timeout' : js && SANDBOXED.test(r.err || '') ? 'Sandbox' : (js ? JSERR : PYERR).includes(r.type) ? r.type : 'other';
  return `<div class="runhelp">${kibi('sad', 44)}${bubble(`${r.line ? `<b>${t('run.line', { n: r.line })}</b> ` : ''}${esc(t((js ? 'jserr.' : 'pyerr.') + k, { type: r.type }))}`)}</div>`;
}
function setOut(html) { const o = $('#outpanel'); if (o) o.innerHTML = `<h2>${t('code.output')}</h2>${html}`; }
function setRunBusy(on) { runBusy = on; document.querySelectorAll('.code-actions .btn').forEach(b => { if (!b.hasAttribute('data-soon')) b.disabled = on; }); }
// check: false ejecuta con la entrada del primer caso y enseña la salida; true pasa todos los casos y marca cada uno.
async function runCode(check) {
  const ex = labEx(); if (runBusy || !cm || !ex) return;
  setRunBusy(true); flushDraft();
  const code = cm.get(), py = S.course === 'python', server = S.course === 'java' || S.course === 'cpp';
  if (server && WIP.has(S.course)) { setOut(`<div class="runhelp">${wipKibi(44)}${bubble(esc(t('wip.run')))}</div>`); setRunBusy(false); return; }
  const run = py ? pyRun : server ? async (c, input) => cleanRun(await Store.runRemote(S.course, c, input)) : jsRun;
  if (py) {
    let first = true; try { first = !localStorage.getItem('nibble.py'); } catch (e) { /* */ }
    setOut(`<p class="runstate busy">${t(first && !pyW ? 'run.first' : 'run.loading', { mb: PY_MB })}</p>`);
  }
  if (!server) try { await (py ? pyWorker() : jsFrame()); if (py) try { localStorage.setItem('nibble.py', '1'); } catch (e) { /* */ } }
  catch (e) { setOut(`<p class="runstate bad">${t(py ? 'run.bootError' : 'run.jsError')}</p>`); setRunBusy(false); return; }
  setOut(`<p class="runstate busy">${t(server ? 'run.srv.running' : 'run.running')}</p>`);
  try {
  if (!check) {
    const t0 = performance.now(), r = await run(code, (ex.tests[0] && ex.tests[0].in) || ''), ms = Math.round(performance.now() - t0);
    setOut(`<p class="runstate ${r.type ? 'bad' : 'ok'}">${r.type ? t('run.failed') : t('run.done', { ms })}</p>${r.out ? preOut(r.out, 'stdout') : ''}${r.err ? preOut(r.err, 'stderr') : ''}
      ${r.cut ? `<p class="note">${t('run.cut')}</p>` : ''}${r.type ? errHelp(r) : r.out ? '' : `<p class="note">${t('run.empty', { fn: py ? 'print()' : S.course === 'javascript' ? 'console.log()' : S.course === 'java' ? 'System.out.println()' : 'std::cout' })}</p>`}${server && r.remaining !== undefined ? `<p class="note">${t('run.srv.left', { n: r.remaining })}</p>` : ''}`);
  } else {
    const rows = [];
    for (const tc of ex.tests) { const r = await run(code, tc.in || ''); rows.push({ tc, r, ok: !r.type && normOut(r.out) === normOut(tc.out) }); }
    const pass = rows.filter(x => x.ok).length, all = pass === rows.length, wsMsg = all && route.ws ? wsPassed() : '';
    setOut(`${wsMsg}<div class="runhelp">${kibi(all ? 'happy' : 'sad', 44)}${bubble(all ? t('run.allPass') : t('run.somePass', { n: pass, m: rows.length }))}</div>
      <ol class="cases">${rows.map(({ tc, r, ok }, i) => `<li class="case ${ok ? 'ok' : 'bad'}"><span class="mark">${ok ? I.check : I.x}</span><div><b>${t('run.case', { n: i + 1 })}</b>
        ${tc.in ? `<small>${t('run.input')}: <code>${esc(tc.in.trimEnd())}</code></small>` : ''}
        ${ok ? '' : `<div class="diff"><span>${t('run.expected')}</span>${preOut(tc.out, 'exp')}<span>${t('run.got')}</span>${preOut(r.out || ' ', 'got')}</div>${r.type ? errHelp(r) : ''}`}</div></li>`).join('')}</ol>`);
    sfx(all ? 'win' : 'bad');
  }
  } catch (e) {
    // Solo Java y C++ (servidor): sin conexión, sin sesión, sin cuota o el ejecutor no responde.
    const k = ['offline', 'auth', 'quota'].includes(e.message) ? e.message : 'runner';
    setOut(`<div class="runhelp">${kibi('sad', 44)}${bubble(esc(t('run.srv.' + k)))}</div>`);
  }
  setRunBusy(false);
}

// Indicador de lectura de la guía y botón fijo "Empezar la práctica" al acercarse al final.
function onScroll() {
  const g = document.querySelector('#main .guide'); if (!g) return;
  const r = g.getBoundingClientRect(), total = Math.max(1, r.height - innerHeight * 0.6), p = Math.min(1, Math.max(0, -r.top / total));
  const bar = document.querySelector('.readbar i'); if (bar) bar.style.transform = `scaleX(${p})`;
  const end = document.querySelector('#main .guide-end'), fab = $('#fab');
  if (fab && end) fab.classList.toggle('show', p > 0.4 && end.getBoundingClientRect().top > innerHeight - 40);
}
window.addEventListener('scroll', onScroll, { passive: true });


/* ---------- Taller de Kibi: proyectos de varios pasos (content/workshop/) ----------
   4 talleres (días 7, 14, 21 y 30) con 3 proyectos de 3 pasos cada uno. Cada paso parte del código del anterior
   (el del alumno si lo superó, si no la solución). Cada proyecto terminado añade una pieza a la tienda de Kibi. */
const WS_SEEDS = 5, WS_XP = 15;
const WSD = () => window.NibbleWorkshop;
const wsReady = () => !!(WSD() && WSD().text && WSD().text.es && WSD().workshops.length >= 4);
let wsLoad = null;
function loadWorkshop() {
  if (wsReady()) return Promise.resolve();
  return wsLoad || (wsLoad = Promise.all(['code-1', 'code-2', 'text'].map(f => loadScript(`content/workshop/${f}.js?v=${VERSION}`))).catch(e => { wsLoad = null; throw e; }));
}
const wsList = () => WSD().workshops.slice().sort((a, b) => a.day - b.day);
const wt = (k, v) => { const T = WSD().text, s = (T[S.locale] || T.es)[k] || T.es[k] || k; return v ? s.replace(/\{(\w+)\}/g, (m, x) => (x in v ? v[x] : m)) : s; };
function wsFind(pid) { for (const w of wsList()) for (const p of w.projects) if (p.id === pid) return { w, p }; return null; }
const wsKey = (c, pid, s) => `${c}:ws:${pid}` + (s === undefined ? '' : ':' + s);
const wsOpen = (c, w) => dayUnlocked(c, w.day - 1);
// Proyectos terminados del curso (sin cargar los datos: basta con el estado).
const wsDoneCount = c => Object.keys(S.ws || {}).filter(k => k.startsWith(c + ':ws:') && k.split(':').length === 3).length;
const WS_TOTAL = 12;
const WS_START = {
  python: c => `# ${c}\n`,
  javascript: c => `// ${c}\n`,
  java: c => `import java.util.Scanner;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        // ${c}\n    }\n}\n`,
  cpp: c => `#include <iostream>\n\nint main() {\n    // ${c}\n    return 0;\n}\n`,
};
// Pista 2: la primera línea nueva respecto al paso anterior que no sea estructura ni lectura de datos.
const BOILER = /^(import |#include|public class|public static void main|Scanner sc|int main\(|return 0;|[{}();]*$|\}?\s*else\s*[:{]?$)/;
const READS = /input\(|prompt\(|sc\.next|std::cin/;
function keyLine(sol, prev) {
  const old = new Set(prev.split('\n').map(l => l.trim()));
  const lines = sol.split('\n').map(l => l.trim()).filter(l => !old.has(l) && !BOILER.test(l));
  return lines.find(l => !READS.test(l)) || lines[0] || '';
}
function wsExercise(pid, s) {
  const f = wsFind(pid); if (!f || !f.p.steps[s]) return null;
  const c = S.course, st = f.p.steps[s], prev = s ? f.p.steps[s - 1].sol[c] : '';
  const start = s === 0 ? WS_START[c](t('gen.run.start')) : (S.ws[wsKey(c, pid, s - 1)] && P.draft(S, wsKey(c, pid, s - 1))) || prev + '\n';
  return { q: wt(`s.${pid}.${s}`), start, tests: st.tests, sol: st.sol[c], idea: wt(`s.${pid}.${s}.i`), key: keyLine(st.sol[c], prev), e: '', f, s };
}

// La tienda de Kibi: una pieza por proyecto (Kibi no cambia). [proyecto, caja del icono, dibujo]
const PIECES = [
  ['product', '14 4 292 40', [0, 1, 2, 3, 4, 5, 6, 7].map(i => `<rect x="${20 + i * 35}" y="8" width="35" height="20" fill="${i % 2 ? '#FBEFE2' : '#D9534F'}"/><path d="M${20 + i * 35} 28a17.5 9 0 0 0 35 0z" fill="${i % 2 ? '#FBEFE2' : '#D9534F'}"/>`).join('') + '<rect x="16" y="5" width="288" height="5" rx="2.5" fill="#8A5A33"/>'],
  ['inventory', '24 44 80 64', '<rect x="28" y="48" width="72" height="56" rx="4" fill="#CFE6FF" stroke="#8A6A43" stroke-width="3"/><path d="M64 48v56M28 76h72" stroke="#8A6A43" stroke-width="2.5"/><path d="M34 54l12 0M34 59l7 0" stroke="#fff" stroke-width="2" stroke-linecap="round"/>'],
  ['orders', '236 52 62 120', '<rect x="240" y="56" width="54" height="114" rx="4" fill="#B57A45" stroke="#6E4423" stroke-width="2.5"/><rect x="250" y="66" width="34" height="32" rx="3" fill="#CFE6FF"/><rect x="250" y="104" width="34" height="13" rx="2.5" fill="#3DBE74"/><text x="267" y="113.5" font-size="8" font-weight="700" text-anchor="middle" fill="#fff" font-family="system-ui,sans-serif">OPEN</text><circle cx="285" cy="128" r="3" fill="#F2C230"/>'],
  ['stock', '116 40 72 66', '<rect x="120" y="62" width="64" height="4" rx="2" fill="#8A5A33"/><rect x="120" y="98" width="64" height="4" rx="2" fill="#8A5A33"/>' + [124, 140, 156, 170].map((x, i) => `<rect x="${x}" y="46" width="${i === 3 ? 10 : 12}" height="16" rx="2" fill="#F3D9A4" stroke="#C9A227"/><rect x="${x}" y="82" width="${i === 3 ? 10 : 12}" height="16" rx="2" fill="${i % 2 ? '#F3D9A4' : '#E8B86A'}" stroke="#C9A227"/>`).join('')],
  ['products', '192 42 40 38', '<rect x="194" y="44" width="36" height="34" rx="3" fill="#fff" stroke="#2B2F3A" stroke-width="1.5"/><rect x="200" y="62" width="5" height="12" fill="#3DBE74"/><rect x="208" y="55" width="5" height="19" fill="#F2C230"/><rect x="216" y="49" width="5" height="25" fill="#E0445A"/>'],
  ['day', '100 0 24 48', '<path d="M112 0v22" stroke="#2B2F3A" stroke-width="1.6"/><circle cx="112" cy="37" r="10" fill="#FFE98A" opacity=".35"/><path d="M102 34l4-12h12l4 12z" fill="#F2C230" stroke="#B8860B" stroke-width="1.2" stroke-linejoin="round"/><circle cx="112" cy="36.5" r="3.5" fill="#FFF2B0"/>'],
  ['ticket', '58 112 168 60', '<rect x="66" y="120" width="152" height="50" rx="4" fill="#B57A45" stroke="#6E4423" stroke-width="2"/><rect x="60" y="114" width="164" height="8" rx="3" fill="#8A5A33"/><path d="M104 128v34M142 128v34M180 128v34" stroke="#6E4423" stroke-width="1.5" opacity=".6"/>'],
  ['functions', '172 90 42 32', '<rect x="176" y="104" width="34" height="16" rx="3" fill="#6B7380" stroke="#3F4651" stroke-width="1.2"/><rect x="180" y="93" width="20" height="11" rx="2" fill="#2B2F3A"/><path d="M183 98.5h8" stroke="#7CF2B0" stroke-width="2"/>' + [0, 1, 2].map(i => `<rect x="${181 + i * 9}" y="108" width="6" height="3.5" rx="1" fill="#CFD5DD"/><rect x="${181 + i * 9}" y="113" width="6" height="3.5" rx="1" fill="#CFD5DD"/>`).join('')],
  ['points', '76 92 26 30', '<rect x="80" y="100" width="18" height="20" rx="5" fill="rgba(200,230,255,.7)" stroke="#8AA3B8" stroke-width="1.4"/><rect x="79" y="95" width="20" height="5" rx="2" fill="#E0445A"/>' + [[85, 108], [90, 112], [93, 106], [86, 115], [92, 116]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="1.8" ry="1.2" fill="#6E4423"/>`).join('')],
  ['list', '14 112 50 60', '<path d="M24 150l-6 20M54 150l6 20" stroke="#8A5A33" stroke-width="3" stroke-linecap="round"/><rect x="20" y="118" width="38" height="34" rx="2" fill="#2B2F3A" stroke="#8A5A33" stroke-width="3"/><path d="M26 127h20M26 134h24M26 141h16" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".85"/>'],
  ['offer', '78 44 30 30', '<path transform="translate(92 58) scale(1.5)" d="M0-8l2.4 4.9 5.2.8-3.8 3.7.9 5.3L0 4.2l-4.7 2.5.9-5.3-3.8-3.7 5.2-.8z" fill="#F2C230" stroke="#B8860B" stroke-width=".8"/><text x="92" y="61" font-size="6.5" font-weight="800" text-anchor="middle" fill="#6E4423" font-family="system-ui,sans-serif">3x2</text>'],
  ['clean', '296 126 24 46', '<path d="M301 154h14l-2 16h-10z" fill="#C8323C" stroke="#8E1F27" stroke-width="1.2"/><path d="M308 154c-1-10-8-14-10-22 6 2 9 8 10 14 1-8 6-14 11-16-1 9-6 14-8 24z" fill="#3DBE74" stroke="#1E6E49" stroke-width="1.2" stroke-linejoin="round"/>'],
];
function shopSVG(c, cls = '') {
  const on = id => !!S.ws[wsKey(c, id)];
  return `<svg class="shop ${cls}" viewBox="0 0 320 200" role="img" aria-label="${t('ws.pieces', { n: wsDoneCount(c), m: WS_TOTAL })}">
    <rect x="0" y="0" width="320" height="172" rx="14" fill="var(--shop-wall)"/><rect x="0" y="168" width="320" height="32" rx="6" fill="var(--shop-floor)"/>
    ${PIECES.map(([id, , g]) => `<g class="pc ${on(id) ? 'on' : 'off'}">${g}</g>`).join('')}</svg>`;
}
const pieceIcon = pid => { const pc = PIECES.find(p => p[0] === pid); return pc ? `<svg class="pieceic" viewBox="${pc[1]}" aria-hidden="true">${pc[2]}</svg>` : ''; };
const wsCardHTML = c => `<button class="task" data-go="taller"><span class="tico">${I.store}</span><span><b>${t('ws.title')}</b><small>${t('ws.cardDesc', { n: wsDoneCount(c), m: WS_TOTAL })}</small></span>${I.right}</button>`;

function renderWorkshop() {
  if (!wsReady()) {
    loadWorkshop().then(() => { if (route.v === 'workshop' || route.ws) render(); }, () => { const m = $('#wsMsg'); if (m) m.textContent = t('ws.loadError'); });
    return `<div class="page"><p class="note" id="wsMsg">${t('ws.loading')}</p></div>`;
  }
  const c = S.course, done = wsDoneCount(c);
  let h = `<div class="page wspage"><header class="wshead"><p class="eyebrow">${META[c].name}</p><h1>${t('ws.title')}</h1><p class="lead">${t('ws.lead')}</p></header>
    <div class="shopwrap">${shopSVG(c)}<div class="shop-kibi">${pokeKibi(done === WS_TOTAL ? 'happy' : 'idle', 80)}</div></div>
    <p class="mono note shop-count">${t('ws.pieces', { n: done, m: WS_TOTAL })}</p>
    ${awards().length ? `<section class="wsshelf"><h2>${t('tr.title')}</h2>${trophyShelf(40)}</section>` : ''}`;
  wsList().forEach((w, wi) => {
    const open = wsOpen(c, w);
    h += `<section class="wsweek ${open ? '' : 'locked'}"><div class="phase-h"><h2>${t('phase.week', { n: wi + 1 })} · ${esc(wt('w.' + w.id))}</h2>
      <span class="mono">${open ? t('ws.dayN', { d: w.day }) : t('ws.lockedDay', { d: w.day })}</span></div><div class="wsgrid">`;
    for (const p of w.projects) {
      const steps = p.steps.map((_, i) => !!S.ws[wsKey(c, p.id, i)]), n = steps.filter(Boolean).length, all = n === steps.length, first = steps.indexOf(false);
      h += `<article class="wsproj ${all ? 'done' : ''}"><div class="wsp-top">${pieceIcon(p.id)}<div><b>${esc(wt('p.' + p.id))}</b><p>${esc(wt('p.' + p.id + '.d'))}</p></div></div>
        <div class="wsp-foot"><span class="steps" role="img" aria-label="${t('ws.stepsDone', { n, m: steps.length })}">${steps.map(x => `<i class="${x ? 'on' : ''}"></i>`).join('')}</span>
        ${open ? `<button class="btn small ${all || n ? 'ghost' : 'primary'}" data-go="taller-${p.id}-${all ? 1 : first + 1}">${t(all ? 'ws.again' : n ? 'ws.continue' : 'ws.start')}</button>` : `<span class="lockic">${I.lock}</span>`}</div></article>`;
    }
    h += `</div></section>`;
  });
  return h + `</div>`;
}
// Pistas: 1 la idea, 2 la línea clave, 3 la solución (ver la solución hace que el paso no dé XP).
const hintLv = {};
function hintsHTML(ex, key) {
  const lv = Math.max(hintLv[key] || 0, S.wsSol[key] ? 3 : 0);
  let h = '';
  if (lv >= 1) h += `<div class="hint"><b>${t('ws.hint1')}</b><p>${rich(ex.idea)}</p></div>`;
  if (lv >= 2) h += `<div class="hint"><b>${t('ws.hint2')}</b><pre>${esc(ex.key)}</pre></div>`;
  if (lv >= 3) h += `<div class="hint"><b>${t('ws.hint3')}</b><pre>${esc(ex.sol)}</pre></div>`;
  if (lv < 3) h += `<button class="btn small ghost" data-act="hint">${I.bulb}${lv === 2 ? t('ws.solWarn') : t('ws.hint', { n: lv + 1 })}</button>`;
  return h;
}
// Paso superado con Comprobar: lo marca, da XP (si no se vio la solución) y, si acaba el proyecto, una pieza.
// Cuándo se abrió cada paso (para el tiempo que se envía al servidor).
const wsOpenAt = {};
function wsPassed() {
  const { pid, s } = route.ws, c = S.course, key = wsKey(c, pid, s), f = wsFind(pid);
  let msg = '';
  if (!S.ws[key]) {
    S.ws[key] = Date.now();
    const xp = S.wsSol[key] ? 0 : WS_XP;
    if (xp) P.add(S, Store.dev, { xp, course: c, seeds: WS_SEEDS }, today());
    const base = { course: c, locale: S.locale, day: f.w.day, day_id: pid, sections: 1, correct: 1, mistakes: 0 };
    Store.logResult(Object.assign({ mode: 'taller', level: s + 1, xp, seconds: Math.max(2, Math.round((Date.now() - (wsOpenAt[key] || Date.now())) / 1000)) }, base));
    msg = `<p class="ws-xp">${xp ? `${I.bolt}${t('ws.xp', { n: xp })} · ${I.seed}${t('done.seeds', { n: WS_SEEDS })}` : t('ws.noXp')}</p>`;
    if (f.p.steps.every((_, i) => S.ws[wsKey(c, pid, i)]) && !S.ws[wsKey(c, pid)]) {
      S.ws[wsKey(c, pid)] = Date.now();
      // shortcut: el servidor no puede medir el proyecto entero; 60 s fijos (el bonus solo cuenta una vez por proyecto).
      Store.logResult(Object.assign({ mode: 'proyecto', level: null, xp: 0, seconds: 60 }, base));
      msg += `<div class="ws-piece">${pieceIcon(pid)}<p>${t('ws.piece')}</p></div>`;
    }
    Store.save(); renderChrome();
  }
  const last = s + 1 >= f.p.steps.length;
  return `<div class="wsdone">${msg}<button class="btn primary" data-go="${last ? 'taller' : `taller-${pid}-${s + 2}`}">${t(last ? 'ws.back' : 'ws.next')}</button></div>`;
}

/* ---------- vista: cursos ---------- */
function renderCourses() {
  let h = `<div class="page"><p class="eyebrow">${t('nav.courses')}</p><h1>${t('courses.title')}</h1><p class="lead">${t('courses.lead')}</p><div class="ccards">`;
  for (const c of COURSES) {
    const m = META[c], dn = doneCount(c), p = Math.round(dn / (DAYS * PER_DAY) * 100);
    h += `<article class="ccard ${c === S.course ? 'on' : ''} ${WIP.has(c) ? 'wip' : ''}" style="--c:${m.color};--cd:${m.dark};--ci:${m.ink}">
      ${WIP.has(c) ? `<div class="wiptape" aria-hidden="true"></div><button class="wipkibi" data-act="wip-poke" aria-label="${esc(t('wip.title', { c: m.name }))}">${wipKibi(64)}</button>` : ''}
      <div class="top">${badge(c)}<h3>${m.name}</h3>${WIP.has(c) ? wipSign() : ''}${c === S.course ? `<span class="pill">${t('courses.current')}</span>` : ''}</div><p>${t('course.' + c)}</p>
      ${stripHTML(c)}
      <div class="foot"><small class="mono">${dn === DAYS * PER_DAY ? t('courses.done') : t('courses.next', { d: currentDay(c) + 1 })} · ${p}%</small><button class="btn small ${c === S.course ? 'primary' : 'ghost'}" data-course="${c}" data-open="1">${dn ? t('courses.continue') : t('courses.start')}</button></div></article>`;
  }
  return h + `</div></div>`;
}

/* ---------- vista: armario de Kibi ---------- */
let wTab = 'shop';
function renderWardrobe() {
  const w = wearing(), n = OUTFITS.filter(([k]) => outfitOpen(k)).length, lv = S.stats.lessons || 0;
  const nxt = OUTFITS.filter(r => lvOf(r[2]) > lv).sort((a, b) => lvOf(a[2]) - lvOf(b[2]))[0];
  let h = `<div class="page wardrobe"><section class="stage"><div class="stage-kibi">${pokeKibi('idle', 168)}</div>
    <div class="stage-copy"><p class="eyebrow">${t('nav.kibi')}</p><h1>${t('kibi.title')}</h1><p class="lead">${t('kibi.lead')}</p>${bubble(kibiSays())}
    <div class="row"><button class="btn primary" data-act="outfit-random">${I.sparkle}${t('kibi.random')}</button><button class="btn ghost" data-act="outfit-clear">${t('kibi.clear')}</button>
    </div><p class="note">${t('kibi.count', { n, m: OUTFITS.length })}${nxt ? ` · ${t('kibi.next', { o: t('outfit.' + nxt[0]) })}: ${t('kibi.nextIn', { k: lvOf(nxt[2]) - lv })}` : ''}</p></div></section>
  <div class="tabs wtabs" role="tablist">${['shop', ...SLOTS].map(k => `<button role="tab" aria-selected="${wTab === k}" class="${wTab === k ? 'on' : ''}" data-wtab="${k}">${k === 'shop' ? I.seed + t('shop.tab') : t('kibi.slot.' + k)}</button>`).join('')}</div>`;
  // Tienda: disfraces que solo se compran con semillas. Uno comprado se pone y se quita aquí mismo.
  // Tienda del día: lo que se compra se queda en su hueco de abajo, para ponérselo cuando se quiera.
  const offer = shopToday();
  h += `<section class="shop" id="tienda" ${wTab === 'shop' ? '' : 'hidden'}><div class="shop-h"><h2>${t('shop.title')}</h2><span class="seedpill">${I.seed}${t('shop.balance', { n: seedsLeft() })}</span></div>
    <p class="note">${t('shop.lead')} <span class="mono" data-shoptimer>${t('shop.rotates', { t: fmtHM(msToMidnight()) })}</span></p>`;
  h += offer.length ? `<div class="wgrid">${offer.map(k => { const sl = OUTFITS.find(r => r[0] === k)[1];
    return `<button class="wtile shoptile forsale" data-outfit="${k}" data-price="${SHOP_PRICES[k]}" aria-pressed="false">${kibi('idle', 76, 'still', { [sl]: k })}<b>${t('outfit.' + k)}</b><small>${I.seed}${t('shop.price', { n: SHOP_PRICES[k] })}</small></button>`; }).join('')}</div>` : `<p class="note">${t('shop.allOwned')}</p>`;
  // Catálogo: todo lo que se compra con semillas y aún no tienes (menos los destacados de hoy).
  const cat = OUTFITS.filter(r => isShop(r) && !S.shop[r[0]] && !offer.includes(r[0])).sort((a, b) => SHOP_PRICES[a[0]] - SHOP_PRICES[b[0]]);
  const catTile = ([k, sl]) => `<button class="wtile cattile" data-outfit="${k}" data-price="${SHOP_PRICES[k]}" aria-pressed="false">${kibi('idle', 76, 'still', { [sl]: k })}<b>${t('outfit.' + k)}</b><small>${I.seed}${t('shop.price', { n: SHOP_PRICES[k] })}</small></button>`;
  for (const [g, f] of [['costumes', r => r[1] === 'body'], ['accessories', r => r[1] !== 'body']]) {
    const items = cat.filter(f);
    if (items.length) h += `<h3 class="shopcat">${t('shop.' + g)}</h3><div class="wgrid">${items.map(catTile).join('')}</div>`;
  }
  h += `</section>`;
  for (const sl of SLOTS) {
    h += `<section class="wslot" ${wTab === sl ? '' : 'hidden'}><div class="wgrid">`;
    for (const [k, , a] of OUTFITS.filter(r => r[1] === sl && (!isShop(r) || S.shop[r[0]]))) {
      const on = w[sl] === k, op = outfitOpen(k), hid = !op && isEgg(a);
      h += `<button class="wtile ${on ? 'on' : ''} ${op ? '' : 'locked'} ${hid ? 'secret' : ''}" data-outfit="${k}" aria-pressed="${on}">
        ${kibi('idle', 76, 'still', hid ? {} : { [sl]: k })}<b>${hid ? '???' : t('outfit.' + k)}</b><small>${op ? t(on ? 'kibi.wearing' : 'kibi.wear') : I.lock + esc(reqText(a))}</small></button>`;
    }
    h += `</div></section>`;
  }
  return h + `</div>`;
}
// Ponerse o quitarse una pieza. Bloqueada: dice qué logro la trae.
function wearOutfit(id) {
  const r = OUTFITS.find(([k]) => k === id); if (!r) return;
  if (isShop(r) && !S.shop[id]) { buyModal(id); return; }
  if (!outfitOpen(id)) {
    const a = r[2];
    toast(lvOf(a) ? t('kibi.lockedLv', { n: lvOf(a), k: lvOf(a) - (S.stats.lessons || 0) }) : stOf(a) ? t('kibi.lockedSt', { n: stOf(a), k: S.maxStreak || 0 })
      : lgtOf(a) >= 0 ? t('kibi.lockedLg', { l: tierName(lgtOf(a)) }) : isEgg(a) ? t('kibi.secretHint') : t('kibi.locked', { a: t('ach.' + a), d: t('ach.' + a + '.d') }));
    return;
  }
  const o = Object.assign({}, wearing()); o[r[1]] = o[r[1]] === id ? null : id;
  S.outfit = o; Store.save(); render();
  const k = document.querySelector('.stage .kibi'); if (k) bounce(k);
}
// Comprar un disfraz de la tienda: vista previa, precio y lo que queda.
function buyModal(id) {
  const r = OUTFITS.find(([k]) => k === id), price = SHOP_PRICES[id], left = seedsLeft(), short = price - left;
  openModal(`<div class="center">${kibi('happy', 120, 'still', { [r[1]]: id })}<h2>${t('shop.confirm', { o: t('outfit.' + id) })}</h2>
    <p><span class="seedpill">${I.seed}${t('shop.balance', { n: left })}</span></p>${short > 0 ? `<p class="note">${t('shop.noSeeds', { n: short })}</p>` : ''}</div>
    <div class="acts"><button class="btn gold" data-act="buy" data-id="${id}" ${short > 0 ? 'disabled' : ''}>${I.seed}${t('shop.buy', { n: price })}</button><button class="btn ghost" data-act="close">${t('common.close')}</button></div>`);
}
function randomOutfit() {
  const o = {};
  for (const sl of SLOTS) { const opts = OUTFITS.filter(([k, h]) => h === sl && outfitOpen(k)).map(([k]) => k); o[sl] = Math.random() < .75 && opts.length ? opts[Math.floor(Math.random() * opts.length)] : null; }
  S.outfit = o; Store.save(); render();
  const k = document.querySelector('.stage .kibi'); if (k) bounce(k);
}
// Un salto de Kibi: se reinicia la animación quitando y poniendo la clase.
function bounce(svg) { svg.classList.remove('idle', 'happy'); void svg.getBoundingClientRect(); svg.classList.add('happy'); }
// Tocar a Kibi: salta y dice otra cosa en su bocadillo (si lo tiene cerca).
function pokeAt(btn) {
  const k = btn.querySelector('.kibi'); if (k) bounce(k);
  const now = Date.now(); pokes = pokes.filter(x => now - x < 3000).concat(now);
  if (pokes.length >= 5) { pokes = []; honk(); eggUnlock('egg_honk'); }
  const p = btn.parentElement.closest('.kibistrip, .stage')?.querySelector('.bubble p');
  if (p) p.textContent = kibiSays(true);
  sfx('ok');
}

/* ---------- vista: liga semanal y amigos (bloque 21) ----------
   Todo lo calcula el servidor (schema.sql, sección 6): aquí solo se muestra. Sin cuenta no hay liga.
   La gente del grupo ve tu nombre visible y tus puntos; tus amigos, tu nombre, tu racha y tu liga. */
/* Diez ligas, de la tierra al cielo. Cada una tiene su color, su emblema (en la copa del trofeo) y su disfraz (LGC). */
const TIER_N = 10, TOP_TIER = TIER_N - 1;
const tierName = i => t('lg.tier.' + i);
const trophy = (tier, rank = 1, size = 48, cls = '') => KBX.trophy(tier, rank, size, cls, t('tr.aria', { l: tierName(tier), r: rank }));
// Trofeos ganados (guardados en S.ach como 'lg:semana:liga:puesto', así se sincronizan con el resto del progreso).
const awards = () => Object.keys(S.ach).filter(k => k.startsWith('lg:')).map(k => { const [, w, tr, r] = k.split(':'); return { w, tier: +tr, rank: +r }; });
function syncAwards(rows) {
  if (!Array.isArray(rows)) return;
  const fresh = rows.filter(a => !S.ach[`lg:${a.week}:${a.tier}:${a.rank}`]);
  if (!fresh.length) return;
  P.unlock(S, fresh.map(a => `lg:${a.week}:${a.tier}:${a.rank}`)); Store.save();
  if ($('#modal').hidden && !L) awardModal(fresh[0]);
  if (['kibi', 'profile', 'workshop', 'league'].includes(route.v)) render();
}
async function loadAwards() { if (!Store.user || !navigator.onLine) return; try { syncAwards(await Store.rpc('league_awards')); } catch (e) { /* sin ligas en el servidor */ } }
function awardModal(a) {
  openModal(`<div class="center awardmodal">${trophy(a.tier, a.rank, 112, 'pop')}<h2>${t('tr.won', { r: a.rank, l: tierName(a.tier) })}</h2><p>${t('tr.wonDesc')}</p>
    <div class="awardfit">${kibi('happy', 88, 'still', { body: LGC[a.tier] })}<span>${t('kibi.new', { o: t('outfit.' + LGC[a.tier]) })}</span></div></div>
    <div class="acts"><button class="btn primary" data-go="profile-logros">${t('tr.see')}</button><button class="btn ghost" data-act="close">${t('common.close')}</button></div>`);
  sfx('win');
}
// Vitrina: el mejor puesto de cada liga, con cuántas veces se ha ganado un trofeo en ella.
function trophyShelf(size = 44) {
  const best = {};
  for (const a of awards()) { const b = best[a.tier]; best[a.tier] = { rank: b ? Math.min(b.rank, a.rank) : a.rank, n: (b ? b.n : 0) + 1 }; }
  const tiers = Object.keys(best).map(Number).sort((x, y) => x - y);
  if (!tiers.length) return '';
  return `<div class="shelf">${tiers.map(tr => `<figure class="shelf-tr" title="${esc(tierName(tr))}">${trophy(tr, best[tr].rank, size)}<figcaption>${esc(tierName(tr))}${best[tr].n > 1 ? ` <small class="mono">×${best[tr].n}</small>` : ''}</figcaption></figure>`).join('')}</div>`;
}
let LG = { st: 'idle' };
async function loadLeague() {
  if (!Store.user || LG.st === 'loading') return;
  LG = { st: 'loading' };
  try {
    let [me] = await Store.rpc('league_me');
    if (me.public && !me.league_id) { await Store.rpc('league_join'); [me] = await Store.rpc('league_me'); }
    const [rows, friends, reqs] = await Promise.all([me.public ? Store.rpc('league_standings') : [], Store.rpc('friend_list'), Store.rpc('friend_requests')]);
    UN = me.username || null;
    LG = { st: 'ok', me, rows: rows || [], friends: friends || [], reqs: reqs || [] };
    loadAwards();
  } catch (e) { LG = { st: e.message === 'offline' ? 'off' : 'err' }; }
  if (route.v === 'league') render();
}
// Errores del servidor con texto propio; el resto, uno genérico.
const LG_ERR = { name: 'lg.nameBad', code: 'fr.bad', self: 'fr.self', limit: 'lg.limit', offline: 'lg.offline', uname: 'un.bad', taken: 'un.taken', wait: 'un.wait', nouser: 'fr.nouser', nouname: 'fr.nouname' };
async function lgAct(fn) {
  try { await fn(); } catch (e) { toast(t(LG_ERR[e.message] || 'lg.err')); return; }
  LG = { st: 'idle' }; render();
}
/* @usuario de la cuenta: undefined (aún no se sabe), null (sin elegir) o el texto. */
let UN;
const UN_RE = /^[a-z0-9_.]{3,20}$/;
function usernameModal(required) {
  openModal(`<div class="center unmodal ${required ? 'unreq' : ''}">${kibi('happy', 96)}<h2>${t('un.title')}</h2><p>${t('un.lead')}</p>
    <label class="uninput"><span aria-hidden="true">@</span><input id="unIn" maxlength="20" value="${esc(UN || '')}" autocomplete="off" spellcheck="false" autocapitalize="none" aria-label="${t('un.label')}" aria-describedby="unMsg"></label>
    <p class="note" id="unMsg" aria-live="polite">${t('un.rules')}</p></div>
    <div class="acts"><button class="btn primary" data-act="un-save" id="unGo">${t('un.save')}</button>${required ? '' : `<button class="btn ghost" data-act="close">${t('common.close')}</button>`}</div>`);
  const i = $('#unIn'), go = $('#unGo'), upd = () => { go.disabled = !UN_RE.test(i.value); };
  i.addEventListener('input', () => { i.value = i.value.toLowerCase().replace(/[^a-z0-9_.]/g, ''); upd(); });
  i.addEventListener('keydown', e => { if (e.key === 'Enter' && !go.disabled) { e.preventDefault(); go.click(); } });
  upd();
}
// Al entrar con cuenta: si aún no tiene @usuario, se lo pide (espera a que no haya otra ventana abierta).
async function checkUsername(tries = 0) {
  if (!Store.user || !navigator.onLine || UN) return;
  if (UN === undefined) { try { const [me] = await Store.rpc('league_me'); UN = me.username || null; } catch (e) { return; } }
  if (UN) return;
  if (!$('#modal').hidden || L) { if (tries < 40) setTimeout(() => checkUsername(tries + 1), 1500); return; }
  usernameModal(true);
}
function renderLeague() {
  let h = `<div class="page lgpage"><header class="phead">${kibi('happy', 72)}<div><p class="eyebrow">${t('nav.league')}</p><h1>${t('lg.title')}</h1>
    <p class="lead">${t('lg.lead')}</p></div></header>`;
  if (!Store.user) return h + `<div class="card lgnote"><p>${t(Store.configured ? 'lg.needAccount' : 'lg.noServer')}</p></div></div>`;
  if (LG.st === 'idle') setTimeout(loadLeague);
  if (LG.st !== 'ok') {
    const bad = LG.st === 'err' || LG.st === 'off';
    return h + `<div class="card lgnote" role="status"><p>${t(LG.st === 'off' ? 'lg.offline' : bad ? 'lg.err' : 'lg.loading')}</p>
      ${bad ? `<button class="btn small ghost" data-act="lg-retry">${t('lg.retry')}</button>` : ''}</div></div>`;
  }
  const { me, rows, friends, reqs = [] } = LG, n = rows.length, at = u => (u ? ` <small class="uname">@${esc(u)}</small>` : '');
  h += `<ol class="lgladder" aria-label="${t('lg.ladder')}">${Array.from({ length: TIER_N }, (_, i) => `<li class="${i === me.tier ? 'on' : i < me.tier ? 'past' : ''}" ${i === me.tier ? 'aria-current="step"' : ''}>${trophy(i, 1, i === me.tier ? 30 : 22, 'mini')}<span>${tierName(i)}</span></li>`).join('')}</ol>
    <section class="card lgprize"><div><h3>${t('lg.prizes', { t: tierName(me.tier) })}</h3><p class="note">${t('lg.prizesLead')}</p></div>
      <div class="lgprize-row">${[2, 1, 3].map(r => `<div class="podium p${r}">${trophy(me.tier, r, r === 1 ? 64 : 50)}</div>`).join('')}<div class="podium-fit">${kibi('happy', 72, 'still', { body: LGC[me.tier] })}<small>${t('outfit.' + LGC[me.tier])}</small></div></div></section>`;
  if (!me.public) h += `<section class="card lgjoin"><p>${t('lg.private')}</p><button class="btn primary" data-act="lg-join">${I.trophy}${t('lg.join')}</button></section>`;
  else {
    h += `<section class="card lgtable"><div class="card-h"><h3>${t('lg.league', { t: tierName(me.tier) })}</h3><span class="mono">${t('lg.ends', { d: fmtDate(me.week_end + 'T12:00') })}</span></div>
      ${n <= 1 ? `<p class="note">${t('lg.empty')}</p>` : ''}<ol class="lgrows">${rows.map(r => {
      const up = me.tier < TOP_TIER && r.rank <= me.promote && r.points > 0, down = me.tier > 0 && r.rank > Math.max(n - me.demote, me.promote);
      return `<li class="${r.me ? 'me' : ''}${up ? ' up' : ''}${down ? ' down' : ''}"><span class="lgrank mono ${r.rank <= 3 && r.points > 0 ? 'r' + r.rank : ''}">${r.rank}</span><span class="lgname">${esc(r.name)}${at(r.username)}${r.me ? ` <small>${t('lg.you')}</small>` : ''}</span>
        <b class="mono">${t('lg.pts', { n: r.points })}</b>${r.me ? '<span></span>' : `<button class="iconbtn" data-lgreport="${esc(r.ref)}" data-name="${esc(r.name)}" aria-label="${t('lg.report')}: ${esc(r.name)}" title="${t('lg.report')}">${I.flag}</button>`}</li>`;
    }).join('')}</ol><p class="note">${me.tier < TOP_TIER ? t('lg.up', { n: me.promote }) : ''}${me.tier < TOP_TIER && me.tier > 0 ? ' · ' : ''}${me.tier > 0 ? t('lg.down', { n: me.demote }) : ''}</p></section>`;
  }
  h += `<section class="card lgme"><div class="lguser"><div><b>${t('lg.username')}</b><p class="mono">${me.username ? '@' + esc(me.username) : t('un.none')}</p></div><button class="btn small ${me.username ? 'ghost' : 'primary'}" data-act="un-edit">${t(me.username ? 'un.change' : 'un.choose')}</button></div>
    <label for="lgName"><b>${t('lg.name')}</b></label><p class="note">${t('lg.nameDesc')}</p>
    <div class="lgform"><input id="lgName" maxlength="20" value="${esc(me.name)}" autocomplete="off" spellcheck="false"><button class="btn small" data-act="lg-name">${t('lg.save')}</button></div>
    ${me.public ? `<p class="note">${t('lg.leaveDesc')} <button class="linkbtn" data-act="lg-leave">${t('lg.leave')}</button></p>` : ''}</section>
  <h2>${t('fr.title')}</h2><section class="card lgfriends"><p class="note">${t('fr.lead')}</p>
    <div class="lgcode"><span>${t('fr.code')}</span><code>${esc(me.invite_code)}</code><button class="btn small ghost" data-act="fr-copy">${t('fr.copy')}</button></div>
    <div class="lgform"><input id="frCode" maxlength="21" placeholder="${t('fr.placeholder')}" aria-label="${t('fr.placeholder')}" autocomplete="off" spellcheck="false" autocapitalize="none"><button class="btn small" data-act="fr-add">${t('fr.add')}</button></div>
    ${reqs.length ? `<h3 class="lgreqh">${t('fr.requests')}</h3><ul class="lgrows lgreqs">${reqs.map(q => `<li><span class="lgname">${esc(q.name)}${at(q.username)}</span>
      <button class="btn small primary" data-frans="${esc(q.username)}" data-ok="1">${t('fr.accept')}</button><button class="btn small ghost" data-frans="${esc(q.username)}" data-ok="0">${t('fr.reject')}</button></li>`).join('')}</ul>` : ''}
    ${friends.length ? `<ul class="lgrows">${friends.map(f => `<li><span class="lgname">${esc(f.name)}${at(f.username)}</span><small class="mono">${I.flame}${t('fr.streak', { n: f.streak })} · ${tierName(f.tier)}</small>
      <button class="iconbtn" data-frremove="${esc(f.code)}" aria-label="${t('fr.remove')}: ${esc(f.name)}" title="${t('fr.remove')}">${I.x}</button></li>`).join('')}</ul>` : `<p class="note">${t('fr.none')}</p>`}</section>`;
  return h + `</div>`;
}
function reportModal(ref, name) {
  openModal(`<h2>${t('lg.reportTitle', { n: esc(name) })}</h2><div class="acts">
    <button class="btn" data-act="lg-rep" data-kind="name" data-ref="${esc(ref)}">${t('lg.reportName')}</button>
    <button class="btn" data-act="lg-rep" data-kind="score" data-ref="${esc(ref)}">${t('lg.reportScore')}</button>
    <button class="btn ghost" data-act="close">${t('common.close')}</button></div>`);
}

/* ---------- vista: perfil ---------- */
const ACH = [
  ['first', () => S.stats.lessons >= 1, I.code],
  ['perfect', () => S.stats.perfect >= 1, I.star],
  ['reto', () => S.stats.retos >= 1, I.crown],
  ['extra', () => S.stats.extras >= 1, I.heart],
  ['streak3', () => (S.maxStreak || 0) >= 3, I.flame],
  ['week', () => COURSES.some(c => currentIndex(c) >= 7 * PER_DAY), I.cal],
  ['half', () => COURSES.some(c => currentIndex(c) >= 15 * PER_DAY), I.target],
  ['poly', () => COURSES.filter(c => doneCount(c) > 0).length >= 2, I.globe],
  ['xp1000', () => S.xp >= 1000, I.bolt],
  ['course', () => COURSES.some(c => doneCount(c) === DAYS * PER_DAY), I.trophy],
  ['run10', () => (S.run.best || 0) >= 10, I.chain],
  ['run50', () => (S.run.best || 0) >= 50, I.chain],
  ['fix10', () => P.fixedCount(S) >= 10, I.check],
];
// Guarda la fecha de los logros recién conseguidos. Los que ya se tenían antes de esta versión
// se guardan con fecha 1 ("antes del historial"): no se sabe cuándo se consiguieron.
const checkAch = (when = Date.now()) => P.unlock(S, ACH.filter(([, f]) => f()).map(([id]) => id), when);
const fmtDate = ts => new Date(ts).toLocaleDateString(S.locale || 'es', { day: 'numeric', month: 'short', year: 'numeric' });
const fmtTime = sec => { const h = Math.floor(sec / 3600), m = Math.round((sec % 3600) / 60); return h ? t('stats.hm', { h, m }) : t('stats.m', { m }); };
// Cuadrícula de actividad: 18 semanas (columnas) de lunes a domingo, con la XP de cada día de todos los dispositivos.
function activityHTML() {
  const hist = P.history(S, 126), first = new Date(hist[0].day + 'T12:00'), pad = (first.getDay() + 6) % 7;
  const lv = x => (x <= 0 ? 0 : x <= 10 ? 1 : x <= 25 ? 2 : x <= 50 ? 3 : 4), active = hist.filter(r => r.xp > 0).length;
  const cells = '<i class="pad"></i>'.repeat(pad) + hist.map(r => `<i class="l${lv(r.xp)}${r.day === today() ? ' today' : ''}" title="${esc(t('stats.xpDay', { d: fmtDate(new Date(r.day + 'T12:00')), xp: r.xp }))}"></i>`).join('');
  return `<div class="card"><div class="card-h"><h3>${t('stats.grid')}</h3><span class="mono">${t('stats.activeDays', { n: active })}</span></div>
    <div class="actgrid" role="img" aria-label="${t('stats.activeDays', { n: active })}">${cells}</div>
    <div class="actlegend" aria-hidden="true"><span>${t('stats.less')}</span><i class="l0"></i><i class="l1"></i><i class="l2"></i><i class="l3"></i><i class="l4"></i><span>${t('stats.more')}</span></div></div>`;
}
// El curso como 30 bytes, en forma de volcado hexadecimal: una fila por cada fase de 10 días.
function hexdumpHTML(c) {
  let rows = '', full = 0;
  for (let r = 0; r < 3; r++) {
    rows += `<div class="hxrow"><span class="hxaddr">${String(r * 10 + 1).padStart(2, '0')}</span>`;
    for (let d = r * 10; d < r * 10 + 10; d++) { const v = byteOf(c, d); if (v === 255) full++; rows += `<span class="hx ${v === 255 ? 'full' : v ? 'part' : ''}" title="${t('day.n', { d: d + 1 })}: ${esc(dayTitle(d))}">${v.toString(16).toUpperCase().padStart(2, '0')}</span>`; }
    rows += `</div>`;
  }
  return `<div class="card wide"><div class="card-h"><h3>${t('profile.bytes', { c: META[c].name })}</h3><span class="mono">${full}/30</span></div>
    <div class="hexdump" role="img" aria-label="${t('profile.bytesAria', { n: full })}">${rows}</div><p class="note">${t('profile.bytesDesc')}</p></div>`;
}
function statsSection() {
  const td = P.history(S, 1)[0], weak = P.weak(S, S.course).slice(0, 4), due = P.pending(S, S.course).length;
  return `<h2>${t('stats.title')}</h2><div class="sgrid">${activityHTML()}
    <div class="card"><h3>${t('stats.time')}</h3><p class="bignum mono">${fmtTime(P.studySeconds(S))}</p>
      <p class="note">${t('stats.today')}: <b>${fmtTime(td.sec)}</b>, ${td.n ? Math.round(td.ok / td.n * 100) : 0}% ${t('profile.acc')}</p><p class="note">${t('stats.since')}</p></div>
    ${hexdumpHTML(S.course)}
    <div class="card wide"><h3>${t('stats.weak')} · ${META[S.course].name}</h3>${weak.length ? `<ul class="weak">${weak.map(w => `<li><button class="linkbtn" data-go="${dayHash(w.day - 1, 'guide')}">${t('day.n', { d: w.day })}: ${esc(dayTitle(w.day - 1))}</button><small>${t('stats.weakAcc', { p: Math.round(w.acc * 100), n: w.n })}</small></li>`).join('')}</ul>` : `<p class="note">${t('stats.weakNone')}</p>`}
      <p class="note">${due ? t('stats.review', { n: due }) : t('stats.reviewNone')}</p></div></div>`;
}
const seg = (label, items, cur, attr) => `<div class="seg" role="group" aria-label="${esc(label)}">${items.map(([v, txt, off, tip]) => `<button class="${cur === v ? 'on' : ''}" data-${attr}="${v}" aria-pressed="${cur === v}" ${off ? `disabled title="${esc(tip)}"` : ''}>${off ? I.lock : ''}${txt}</button>`).join('')}</div>`;
/* ---------- Sin conexión: descargar el curso e idioma actuales ----------
   Se guardan en las mismas cachés que usa sw.js: el temario y el Taller en la de esta versión (sw.js los vuelve a bajar
   al instalar una versión nueva) y CodeMirror y Pyodide en la de assets/vendor/, que no se borra. */
const PY_FILES = ['pyodide.mjs', 'pyodide.asm.mjs', 'pyodide.asm.wasm', 'python_stdlib.zip', 'pyodide-lock.json'].map(f => 'assets/vendor/pyodide-314.0.7/' + f);
let dlBusy = '';
// shortcut: la marca de "descargado" vive en localStorage; si el navegador vacía la caché, sigue diciendo descargado hasta volver a pulsar.
function dlDone() { try { return JSON.parse(localStorage.getItem('nibble.dl')) || {}; } catch (e) { return {}; } }
function offlineRow() {
  if (!('caches' in window)) return '';
  const k = S.course + ':' + S.locale, done = dlDone()[k], py = S.course === 'python';
  const note = dlBusy === 'busy' ? t('dl.busy') : dlBusy === 'err' ? t('dl.err') : done ? t('dl.done', { c: META[S.course].name, l: S.locale }) : t('dl.desc', { c: META[S.course].name });
  return `<div class="prow"><span class="medal">${I.download}</span><div><b>${t('dl.title')}</b><p data-dlnote>${note}</p>
    ${py ? `<label class="chk"><input type="checkbox" id="dlPy" ${done && !done.py ? '' : 'checked'}> ${t('dl.py')}</label>` : ''}</div>
    <button class="btn small ghost" data-act="download" ${dlBusy === 'busy' ? 'disabled' : ''}>${done ? t('dl.again') : t('dl.btn')}</button></div>`;
}
async function downloadCourse() {
  const py = S.course === 'python' && !!($('#dlPy') || {}).checked, k = S.course + ':' + S.locale;
  dlBusy = 'busy'; render();
  try {
    const own = [`content/${S.course}/${S.locale}.js?v=${VERSION}`, ...['code-1', 'code-2', 'text'].map(f => `content/workshop/${f}.js?v=${VERSION}`)];
    await (await caches.open('nibble-' + VERSION)).addAll(own);
    await (await caches.open('nibble-vendor')).addAll([CM_SRC, ...(py ? PY_FILES : [])]);
    const all = dlDone(); all[k] = { v: VERSION, py: py ? 1 : 0 };
    try { localStorage.setItem('nibble.dl', JSON.stringify(all)); if (py) localStorage.setItem('nibble.py', '1'); } catch (e) { /* */ }
    dlBusy = '';
  } catch (e) { dlBusy = 'err'; }
  render();
}
const PTABS = [['progreso', 'profile.tab.progress', ''], ['logros', 'profile.ach', '-logros'], ['ajustes', 'profile.settings', '-ajustes']];
const profileTabs = tab => `<div class="tabs" role="tablist">${PTABS.map(([k, key, suf]) => `<button role="tab" aria-selected="${tab === k}" class="${tab === k ? 'on' : ''}" data-go="profile${suf}">${t(key)}</button>`).join('')}</div>`;
async function exportMyData() {
  const data = await Store.exportData(S), url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  const a = document.createElement('a'); a.href = url; a.download = `pouchbyte-datos-${today()}.json`; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
function deleteModal() {
  openModal(`<h2>${t('del.title')}</h2><p>${t('del.desc')}</p><label class="field" for="delIn">${t('del.type', { w: `<b>${t('del.word')}</b>` })}</label>
    <input id="delIn" class="delin" autocomplete="off" spellcheck="false" autocapitalize="characters">
    <div class="acts"><button class="btn danger" id="delYes" data-act="del-yes" disabled>${t('del.btn')}</button><button class="btn ghost" data-act="close">${t('common.cancel')}</button></div>`);
  $('#delIn').addEventListener('input', e => { $('#delYes').disabled = e.target.value.trim().toUpperCase() !== t('del.word'); });
  $('#delIn').focus();
}
function renderProfile() {
  const acc = S.stats.answered ? Math.round(S.stats.correct / S.stats.answered * 100) : 0, tab = route.ptab || 'progreso';
  let h = `<div class="page"><header class="phead">${kibi('idle', 72)}<div><p class="eyebrow">${t('nav.profile')}</p><h1>${t('profile.title')}</h1>
    <p class="lead">${Store.user ? (UN ? '@' + esc(UN) : esc(Store.user.email || '')) : t('profile.localTitle')}</p></div></header>${profileTabs(tab)}`;
  if (tab === 'progreso') {
  h += `<div class="ptiles">
    <div class="ptile"><span>${t('profile.streak', { n: S.streak })}</span><b>${S.streak}</b></div>
    <div class="ptile"><span>${t('profile.xp')}</span><b>${S.xp}</b></div>
    <div class="ptile"><span>${t('profile.levels')}</span><b>${S.stats.lessons}</b></div>
    <div class="ptile"><span>${t('profile.acc')}</span><b>${acc}%</b></div>
   </div>${statsSection()}<h2>${t('profile.courses')}</h2><div class="plist pcourses">`;
  for (const c of COURSES) {
    const p = Math.round(doneCount(c) / (DAYS * PER_DAY) * 100);
    h += `<div class="prow">${badge(c)}<div><b>${META[c].name}</b><p>${p === 100 ? t('courses.done') : t('courses.next', { d: currentDay(c) + 1 })}</p>${stripHTML(c)}</div><small class="mono"><span>${p}%</span><span>${S.courseXp[c] || 0} XP</span></small></div>`;
  }
  h += '</div>';
  }
  if (tab === 'logros') {
  const shelf = trophyShelf(52);
  h += `<section class="card trophycase"><h2>${t('tr.title')}</h2>${shelf || `<p class="note">${t('tr.none')}</p>`}</section>`;
  h += `<div class="achgrid">`;
  ACH.forEach(([id, f, ic]) => { const on = f(); h += `<div class="ach ${on ? 'on' : ''}"><span class="medal">${ic}</span><b>${t('ach.' + id)}</b><p>${t('ach.' + id + '.d')}</p><small>${on ? (S.ach[id] > 1 ? t('profile.achAt', { d: fmtDate(S.ach[id]) }) : t('profile.achieved')) : t('profile.pending')}</small></div>`; });
  h += '</div>';
  }
  if (tab === 'ajustes') h += `<div class="plist">
    <div class="prow"><span class="medal">${I.globe}</span><div><b>${t('profile.lang')}</b><p>${t('profile.langDesc')}</p></div>${langPick()}</div>
    <div class="prow"><span class="medal">${I.sun}</span><div><b>${t('profile.theme')}</b><p>${t('profile.themeDesc')}</p></div>
      ${seg(t('profile.theme'), THEMES.map(th => [th, t('theme.' + th)]), S.theme || 'auto', 'theme-set')}</div>
    <div class="prow"><span class="medal txt">Aa</span><div><b>${t('profile.font')}</b><p>${t('profile.fontDesc')}</p></div>
      ${seg(t('profile.font'), FONTS.map(f => [f, t('font.' + f)]), FONTS.includes(S.font) ? S.font : 'm', 'font')}</div>
    <div class="prow"><span class="medal">${I.code}</span><div><b>${t('profile.code')}</b><p>${t('profile.codeDesc')}</p></div>
      ${seg(t('profile.code'), CODE_THEMES.map(([k, a]) => [k, t('code.' + k), !codeThemeOpen(k), a ? t('code.lock', { a: t('ach.' + a) }) : '']), codeThemeOpen(S.codeTheme) ? S.codeTheme : 'ink', 'codetheme')}</div>
    <div class="prow"><span class="medal">${I.target}</span><div><b>${t('goal.title')}</b><p>${t('profile.goalDesc')}</p></div>
      ${seg(t('goal.title'), [10, 20, 30, 50].map(g => [g, String(g)]), S.goal, 'goal')}</div>
    <div class="prow"><span class="medal">${I.sound}</span><div><b>${t('profile.sound')}</b><p>${t('profile.soundDesc')}</p></div>
      <button class="switch" role="switch" aria-checked="${S.sound}" aria-label="${t('profile.sound')}" data-act="sound"></button></div>
    <div class="prow"><span class="medal">${I.bolt}</span><div><b>${t('profile.motion')}</b><p>${t('profile.motionDesc')}</p></div>
      <button class="switch" role="switch" aria-checked="${S.motion === 'reduce'}" aria-label="${t('profile.motion')}" data-act="motion"></button></div>
    ${offlineRow()}
    <div class="prow"><span class="medal">${I.star}</span><div><b>${t('ob.again')}</b><p>${t('ob.againDesc')}</p></div><button class="btn small ghost" data-act="onboard">${t('ob.againBtn')}</button></div>
    <div class="prow"><span class="medal">${I.download}</span><div><b>${t('data.title')}</b><p>${t(Store.user ? 'data.desc' : 'data.descLocal')}</p></div><button class="btn small ghost" data-act="data-export">${t('data.btn')}</button></div>
    <div class="prow"><span class="medal">${I.x}</span><div><b>${t('profile.reset')}</b><p>${confirmReset ? t('profile.resetConfirm') : t('profile.resetDesc')}</p></div>
      ${confirmReset ? `<div class="btnrow"><button class="btn small ghost" data-act="reset-cancel">${t('common.cancel')}</button><button class="btn small danger" data-act="reset-yes">${t('profile.resetBtn')}</button></div>` : `<button class="btn small ghost" data-act="reset">${t('profile.resetBtn')}</button>`}</div>
    <div class="prow"><span class="medal">${I.chat}</span><div><b>${t('nav.suggest')}</b><p>${t('sug.lead')}</p></div><button class="btn small ghost" data-go="sugerencias">${t('sug.send')}</button></div>
    <div class="prow"><span class="medal">${I.book}</span><div><b>${t('legal.title')}</b><p>${legalLinks()}</p></div><span></span></div>
   </div><h2>${t('profile.account')}</h2><div class="plist">
    ${Store.user ? `<div class="prow"><span class="medal">${I.user}</span><div><b>${UN ? '@' + esc(UN) : UN === null ? t('un.none') : '…'}</b><small>${t('un.label')}</small></div><button class="btn small ghost" data-act="un-edit">${t(UN ? 'un.change' : 'un.choose')}</button></div>
    <div class="prow"><span class="medal">${I.user}</span><div><b>${esc(Store.user.email || '')}</b>${syncHTML()}</div><button class="btn small ghost" data-act="signout">${t('profile.signout')}</button></div>
      <div class="prow"><span class="medal">${I.logout}</span><div><b>${t('profile.signoutAll')}</b><p>${t('profile.signoutAllDesc')}</p></div><button class="btn small ghost" data-act="signout-all">${t('profile.signoutAllBtn')}</button></div>
      <div class="prow"><span class="medal">${I.x}</span><div><b>${t('del.title')}</b><p>${t('del.desc')}</p></div><button class="btn small danger" data-act="del-open">${t('del.btn')}</button></div>`
      : `<div class="prow"><span class="medal">${I.user}</span><div><b>${t('profile.localTitle')}</b><p>${t('profile.localMode')}</p>${syncHTML()}</div><span></span></div>`}
   </div>`;
  return h + '</div>';
}

/* ---------- bienvenida en 3 pasos (la primera vez) ---------- */
// Objetivo diario en minutos, traducido a la meta de XP (state.goal). Un nivel son unos 3 minutos y 5 XP.
const OB_GOALS = [[5, 10], [10, 20], [20, 50]];
const OB_LEVELS = [0, 7, 14]; // día (índice) al que lleva la prueba de nivel; 0: empezar por el día 1
let ob = null;
function onboardHTML() {
  const s = ob.step, dots = [0, 1, 2].map(i => `<i class="${i <= s ? 'on' : ''}"></i>`).join('');
  let body;
  if (s === 0) body = `<h2 id="obT">${t('ob.goal')}</h2><p>${t('ob.goalDesc')}</p><div class="obopts">${OB_GOALS.map(([m, xp]) => `<button class="obopt ${ob.goal === xp ? 'on' : ''}" data-obgoal="${xp}" aria-pressed="${ob.goal === xp}"><b>${t('ob.min', { n: m })}</b><small class="mono">${xp} XP</small></button>`).join('')}</div>`;
  else if (s === 1) body = `<h2 id="obT">${t('ob.level')}</h2><p>${t('ob.levelDesc', { c: META[S.course].name })}</p><div class="obopts col">${OB_LEVELS.map((d, i) => `<button class="obopt ${ob.level === d ? 'on' : ''}" data-oblevel="${d}" aria-pressed="${ob.level === d}"><b>${t('ob.lv' + i)}</b><small>${t('ob.lv' + i + '.d', { d: d + 1 })}</small></button>`).join('')}</div>`;
  else body = `<h2 id="obT">${t('ob.remind')}</h2><p>${t('ob.remindDesc')}</p><div class="field"><label for="obtime">${t('ob.time')}</label><input id="obtime" type="time" value="${esc(ob.remind)}"></div><p class="note">${t('ob.remindNote')}</p>`;
  return `<div class="obhead">${kibi('idle', 60, 'float')}<span class="obdots" role="img" aria-label="${t('ob.step', { n: s + 1, m: 3 })}">${dots}</span></div>${body}
   <div class="acts">${s ? `<button class="btn ghost" data-ob="back">${t('ob.back')}</button>` : `<button class="btn ghost" data-ob="skip">${t('ob.skip')}</button>`}<button class="btn primary" data-ob="next">${s < 2 ? t('ob.next') : t('ob.finish')}</button></div>`;
}
function openOnboard(focusSel) {
  ob = ob || { step: 0, goal: OB_GOALS.some(([, x]) => x === S.goal) ? S.goal : 20, level: 0, remind: S.remind || '' };
  openModal(onboardHTML(), 'dialog onboard');
  $('#modal [role="dialog"]').setAttribute('aria-labelledby', 'obT');
  const f = focusSel && $('#modal ' + focusSel); if (f) f.focus();
}
function obAction(a) {
  const tm = $('#obtime'); if (tm) ob.remind = tm.value;
  if (a === 'back') { ob.step--; openOnboard(); return; }
  if (a === 'next' && ob.step < 2) { ob.step++; openOnboard(); return; }
  // El recordatorio se guarda para cuando la app tenga avisos: ahora no se envía nada.
  if (a === 'next') { S.goal = ob.goal; S.remind = ob.remind || ''; }
  S.onboarded = true; Store.save();
  const lvl = a === 'next' ? ob.level : 0; ob = null; closeModal(); render();
  if (lvl > 0 && CUR.data) jumpModal(lvl);
}

/* ---------- vista: sugerencias ---------- */
const SUG_KINDS = ['idea', 'bug', 'content', 'other'], SUG_MAX = 2000, SUG_WAIT = 60 * 1000;
let sug = { kind: 'idea', msg: '', ctx: true, state: '', err: '', url: '' };
function renderSuggest() {
  if (sug.state === 'ok') return `<div class="page"><div class="sug-done">${kibi('happy', 110)}<h1>${t('sug.ok')}</h1><p>${t('sug.okDesc')}</p>
    <button class="btn primary" data-act="sug-again">${t('sug.again')}</button></div></div>`;
  if (sug.state === 'github') return `<div class="page"><div class="sug-done">${kibi('idle', 110)}<h1>${t('sug.ok')}</h1><p>${t('sug.github')}</p>
    <a class="btn primary" href="${esc(sug.url)}" target="_blank" rel="noopener">${t('sug.openGithub')}</a><button class="btn ghost" data-act="sug-again">${t('sug.again')}</button></div></div>`;
  const where = Store.user ? 'sug.noteDb' : Store.cfg.feedbackUrl ? 'sug.noteGithub' : 'sug.off';
  return `<div class="page"><h1>${t('sug.title')}</h1><p class="lead">${t('sug.lead')}</p>
   <form id="sugForm" class="sugcard" novalidate>
    <div class="field"><span class="flabel" id="sugKindL">${t('sug.kind')}</span><div class="seg sugkinds" role="group" aria-labelledby="sugKindL">${SUG_KINDS.map(k => `<button type="button" class="${sug.kind === k ? 'on' : ''}" data-sugkind="${k}" aria-pressed="${sug.kind === k}">${t('sug.kind.' + k)}</button>`).join('')}</div></div>
    <div class="field"><label for="sugMsg">${t('sug.msg')}</label><textarea id="sugMsg" rows="6" maxlength="${SUG_MAX}" placeholder="${esc(t('sug.msgPh'))}">${esc(sug.msg)}</textarea><small class="count" id="sugCount">${sug.msg.length}/${SUG_MAX}</small></div>
    <label class="check"><input type="checkbox" id="sugCtx" ${sug.ctx ? 'checked' : ''}> ${t('sug.context', { c: META[S.course].name, d: currentDay(S.course) + 1 })}</label>
    ${sug.err ? `<p class="msg err" role="alert">${esc(sug.err)}</p>` : ''}
    <div class="sug-foot"><p class="note">${t(where)}</p><button class="btn primary" type="submit" ${sug.state === 'sending' || where === 'sug.off' ? 'disabled' : ''}>${I.chat}${t(sug.state === 'sending' ? 'sug.sending' : 'sug.send')}</button></div>
   </form></div>`;
}
async function sendSuggestion() {
  const msg = $('#sugMsg').value.trim();
  sug.msg = msg; sug.ctx = $('#sugCtx').checked; sug.err = '';
  let last = 0; try { last = +localStorage.getItem('nibble.sugAt') || 0; } catch (e) { /* */ }
  if (msg.length < 10) sug.err = t('sug.short');
  else if (Date.now() - last < SUG_WAIT) sug.err = t('sug.wait');
  if (sug.err) { render(); $('#sugMsg').focus(); return; }
  sug.state = 'sending'; render();
  const row = { kind: sug.kind, message: msg, locale: S.locale, course: sug.ctx ? S.course : null, day: sug.ctx ? currentDay(S.course) + 1 : null };
  try {
    const r = await Store.sendSuggestion(row);
    sug = { kind: sug.kind, msg: '', ctx: sug.ctx, state: r.via === 'github' ? 'github' : 'ok', err: '', url: r.url || '' };
    try { localStorage.setItem('nibble.sugAt', String(Date.now())); } catch (e) { /* */ }
  } catch (err) {
    sug.state = ''; sug.err = err && err.message === 'off' ? t('sug.off') : err && err.message === 'limit' ? t('sug.limit') : t('sug.err');
  }
  if (route.v === 'suggest') render();
}

/* ---------- render principal ---------- */
function render(swap) {
  if (!CUR) return;
  normalizeDay(); regen(); applyTheme(); renderChrome();
  const m = $('#main');
  if (cm) { flushDraft(); cm.destroy(); cm = null; }
  m.classList.toggle('swap', !!swap && !firstRender);
  if (!CUR.data && !['profile', 'courses', 'suggest', 'kibi', 'workshop', 'league'].includes(route.v) && !route.ws) m.innerHTML = `<div class="wrap"><div class="nextday">${kibi('sad', 90)}<h2>${t('content.missing')}</h2><button class="btn primary" data-go="courses">${t('nav.courses')}</button></div></div>`;
  else m.innerHTML = route.v === 'day' ? renderDay() : route.v === 'code' ? renderCode() : route.v === 'courses' ? renderCourses() : route.v === 'profile' ? renderProfile() : route.v === 'league' ? renderLeague() : route.v === 'kibi' ? renderWardrobe() : route.v === 'workshop' ? renderWorkshop() : route.v === 'suggest' ? renderSuggest() : renderMap();
  firstRender = false;
  if (route.v === 'code' && CUR.data) mountEditor();
  if (route.ws) { const k = wsKey(S.course, route.ws.pid, route.ws.s); if (!wsOpenAt[k]) wsOpenAt[k] = Date.now(); }
}
async function onRoute() {
  route = parseHash(); openPop = null; menuOpen = false; statOpen = null;
  // Un diálogo abierto (sin energía, comprar...) no se queda encima de la pantalla nueva al ir atrás.
  if (!$('#modal').hidden) closeModal();
  render(true);
  window.scrollTo(0, 0);
}
function scrollToCurrent() {
  const el = document.querySelector('.level.current') || document.querySelector('.dayrow.cur');
  if (el) el.scrollIntoView({ block: 'center', behavior: reduceMotion() ? 'auto' : 'smooth' });
}

/* ---------- modales ---------- */
let modalReturn = null;
function openModal(html, cls = 'dialog') {
  if ($('#modal').hidden) modalReturn = document.activeElement;
  const m = $('#modal'); m.innerHTML = `<div class="${cls}" role="dialog" aria-modal="true">${html}</div>`; m.hidden = false;
  const f = m.querySelector('input, .acts .btn, button'); f && f.focus();
}
function closeModal(force) {
  const m = $('#modal'), was = !m.hidden;
  if (force !== true && m.querySelector('.unreq')) return; // elegir el @usuario no se puede saltar
  m.hidden = true; m.innerHTML = '';
  if (was && modalReturn && document.contains(modalReturn)) modalReturn.focus();
  modalReturn = null;
}
// Tab no sale del modal ni de la lección abiertos (role="dialog" aria-modal).
function trapTab(e) {
  const box = !$('#modal').hidden ? $('#modal') : !LS.hidden ? LS : null;
  if (!box) return;
  const els = [...box.querySelectorAll('button:not([disabled]), input:not([readonly]), textarea, a[href], [tabindex]:not([tabindex="-1"])')].filter(el => el.offsetParent !== null);
  if (!els.length) return;
  const first = els[0], last = els[els.length - 1];
  if (e.shiftKey && (document.activeElement === first || !box.contains(document.activeElement))) { last.focus(); e.preventDefault(); }
  else if (!e.shiftKey && (document.activeElement === last || !box.contains(document.activeElement))) { first.focus(); e.preventDefault(); }
}
function heartsModal() {
  regen();
  openModal(`<div class="center">${heartsMeter(true)}<h2>${S.hearts === 0 ? t('hearts.none') : t('hearts.have', { n: S.hearts, m: MAXH })}</h2>
   <p>${t('hearts.modal', { n: EXTRA_HEARTS })}</p><p class="timer" data-timer>${timerText()}</p></div>
   <div class="acts"><button class="btn gold" data-act="extra">${I.plus}${t('hearts.extraBtn', { n: EXTRA_HEARTS })}</button><button class="btn ghost" data-act="close">${t('common.close')}</button></div>`);
}
function jumpModal(d) {
  openModal(`<p class="note">${t('jump.label')}</p><h2>${t('jump.title', { d: d + 1 })}</h2><p>${t('jump.desc', { t: esc(dayTitle(d)) })}</p>
   <div class="acts"><button class="btn ghost" data-act="close">${t('common.cancel')}</button><button class="btn primary" data-test="${d}">${t('jump.start')}</button></div>`);
}
function pwModal() {
  openModal(`<h2>${t('auth.newPw')}</h2><form id="pwForm" class="field"><label for="newpw">${t('auth.password')}</label><input id="newpw" type="password" minlength="8" autocomplete="new-password" required><div id="pwMsg"></div>
   <div class="acts"><button class="btn primary" type="submit">${t('auth.savePw')}</button></div></form>`);
  $('#pwForm').addEventListener('submit', async e => {
    e.preventDefault();
    if ($('#newpw').value.length < 8) { $('#pwMsg').innerHTML = `<p class="msg err">${t('auth.err.short')}</p>`; return; }
    try { await Store.updatePassword($('#newpw').value); $('#pwMsg').innerHTML = `<p class="msg ok">${t('auth.pwSaved')}</p>`; setTimeout(closeModal, 1200); }
    catch (err) { $('#pwMsg').innerHTML = `<p class="msg err">${esc(authError(err))}</p>`; }
  });
}

/* ---------- paleta de comandos (Ctrl K) ---------- */
let palSel = 0, palItems = [];
function paletteItems(q) {
  q = q.trim().toLowerCase();
  const items = [];
  const match = s => !q || s.toLowerCase().includes(q);
  if (CUR.data) CUR.data.days.forEach((d, i) => {
    const label = `${t('day.n', { d: i + 1 })}: ${d.t}`; // texto plano: se escapa al pintarlo (esc(it.label))
    if (match(label) || match(d.d) || q === String(i + 1)) items.push({ g: 'days', ic: dayUnlocked(S.course, i) ? I.book : I.lock, label, sub: `${dayDone(S.course, i)}/${PER_DAY}`, run: () => go(dayHash(i)) });
  });
  COURSES.forEach(c => { if (match(META[c].name)) items.push({ g: 'courses', ic: I.grid, label: META[c].name, sub: `${Math.round(doneCount(c) / (DAYS * PER_DAY) * 100)}%`, run: () => switchCourse(c, true) }); });
  const acts = [
    [t('nav.map'), I.map, () => go('map')], [t('nav.today'), I.play, () => go(dayHash(currentDay(S.course)))],
    [t('hearts.extraBtn', { n: EXTRA_HEARTS }), I.plus, () => startExtra()], [t('nav.profile'), I.user, () => go('profile')], [t('nav.suggest'), I.chat, () => go('sugerencias')], [t('act.home'), I.star, () => go('inicio')],
    ...LOCALES.filter(l => l !== S.locale).map(l => [t('act.lang', { l: t('lang.' + l) }), I.globe, () => setLocale(l)]),
  ];
  if (Store.user) acts.push([t('profile.signout'), I.logout, () => doSignOut()]);
  acts.forEach(([label, ic, run]) => { if (match(label)) items.push({ g: 'actions', ic, label, run }); });
  return items.slice(0, 40);
}
function openPalette() {
  openModal(`<div class="q">${I.search}<input id="palq" type="search" placeholder="${t('palette.placeholder')}" autocomplete="off" autocorrect="off" autocapitalize="off" enterkeyhint="go" aria-label="${t('nav.search')}"></div><ul id="pallist" role="listbox"></ul>`, 'palette');
  const inp = $('#palq');
  const draw = () => {
    palItems = paletteItems(inp.value); palSel = Math.min(palSel, Math.max(0, palItems.length - 1));
    let h = '', g = '';
    palItems.forEach((it, i) => { if (it.g !== g) { g = it.g; h += `<li class="grp">${t('palette.' + g)}</li>`; } h += `<li><button class="${i === palSel ? 'active' : ''}" data-pal="${i}" role="option" aria-selected="${i === palSel}">${it.ic}<b>${esc(it.label)}</b>${it.sub ? `<small>${esc(it.sub)}</small>` : ''}</button></li>`; });
    $('#pallist').innerHTML = h || `<li class="empty">${t('palette.empty')}</li>`;
    const a = $('#pallist .active'); a && a.scrollIntoView({ block: 'nearest' });
  };
  inp.addEventListener('input', () => { palSel = 0; draw(); });
  inp.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { palSel = Math.min(palItems.length - 1, palSel + 1); draw(); e.preventDefault(); }
    if (e.key === 'ArrowUp') { palSel = Math.max(0, palSel - 1); draw(); e.preventDefault(); }
    if (e.key === 'Enter' && palItems[palSel]) { const it = palItems[palSel]; closeModal(); it.run(); }
  });
  palSel = 0; draw(); inp.focus();
}

/* ---------- cambios de curso e idioma ---------- */
async function switchCourse(c, open) {
  S.course = c; Store.save(); menuOpen = false;
  await loadCurrent();
  if (open || route.v === 'day') go('map'); else render(true);
}
async function setLocale(l) {
  S.locale = l; await useLocale(l); try { localStorage.setItem('sintaxis.locale', l); } catch (e) { /* */ }
  Store.save();
  if (!$('#landing').hidden) { renderLanding(); return; }
  if (!$('#auth').hidden) { renderAuth(); return; }
  await loadCurrent(); render(); toast(t('toast.lang'));
}

/* ---------- motor de lecciones ---------- */
const LS = $('#lesson');
/* iOS: con el teclado abierto la pantalla no se encoge y el teclado es translúcido. La lección sigue
   cubriendo toda la pantalla (así no se ve el mapa por detrás) y solo sube su contenido con --kb.
   Si iOS desplaza la vista para enseñar el campo, la lección la sigue con translateY.
   En Android el navegador encoge la pantalla (interactive-widget en index.html) y --kb queda en 0. */
function fitLesson() {
  const vv = window.visualViewport; if (!vv || LS.hidden) return;
  LS.style.setProperty('--kb', Math.max(0, Math.round(window.innerHeight - vv.height)) + 'px');
  LS.style.transform = vv.offsetTop > 0 ? `translateY(${Math.round(vv.offsetTop)}px)` : '';
}
if (window.visualViewport) { visualViewport.addEventListener('resize', fitLesson); visualViewport.addEventListener('scroll', fitLesson); }
// Bloquea la página de fondo mientras hay una lección abierta (iOS ignora overflow:hidden en body).
let lockY = 0;
function lockPage(on) {
  const b = document.body;
  if (on) { if (b.classList.contains('noscroll')) return; lockY = window.scrollY; b.style.top = `-${lockY}px`; b.classList.add('noscroll'); }
  else if (b.classList.contains('noscroll')) { b.classList.remove('noscroll'); b.style.top = ''; window.scrollTo(0, lockY); LS.style.removeProperty('--kb'); LS.style.transform = ''; }
}
function prep(ex) {
  const r = Object.assign({}, ex, { src: ex });
  if (ex.o) r.opts = shuffle(ex.o.map((o, i) => ({ t: o, ok: i === 0 })));
  if (ex.t === 'order') { r.bank = shuffle([...ex.w, ...(ex.x || [])]).map((o, i) => ({ t: o, id: i, used: false })); r.picked = []; }
  return r;
}
let lessonReturn = null;
function startLesson(opts) {
  regen();
  if ((opts.mode === 'practice' || opts.mode === 'reto') && S.hearts <= 0) { heartsModal(); return; }
  closeModal(); openPop = null;
  // pos: posición original de cada sección en el nivel (la usan la racha y el número de sección).
  L = Object.assign({}, opts, { course: S.course, queue: opts.ex.map((e, i) => Object.assign(prep(e), { pos: i })), total: opts.ex.length, correct: 0, mistakes: 0, answered: 0, firstOk: 0, start: Date.now(), prog: 0, combo: 0 });
  lessonReturn = document.activeElement;
  LS.setAttribute('aria-label', opts.mode === 'reto' ? t('node.reto') : opts.mode === 'practice' ? t('node.practice', { n: opts.k + 1 }) : opts.mode === 'extra' ? t('nav.extra') : opts.mode === 'repaso' ? t('rep.title') : opts.mode === 'diario' ? t('daily.title') : t('jump.label'));
  LS.hidden = false; lockPage(true); fitLesson();
  renderEx();
}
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
  const progs = window.NibblePractice && NibblePractice.programs ? NibblePractice.programs(CUR.course, d + 1, m, Math.random, t) : [];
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
  if (!window.NibblePractice || !NibblePractice.special) return list;
  const out = list.slice();
  const put = (ex, from) => {
    if (!ex) return;
    // Primero una de elegir generada; si no hay (las de elegir son del temario), una de escribir generada.
    const free = x => x.gen && x.t !== 'run' && x.t !== 'bug' && x.t !== 'review';
    const tries = [(x, j) => j >= from && free(x) && x.t !== 'type', x => free(x) && x.t !== 'type', (x, j) => j >= from && free(x), free];
    for (const f of tries) { const i = out.findIndex(f); if (i >= 0) { out[i] = ex; return; } }
  };
  put(NibblePractice.special(CUR.course, d + 1, 'bug', Math.random, t), 2);
  if (both) put(NibblePractice.special(CUR.course, d + 1, 'review', Math.random, t), 4);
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
const topicEx = d => (window.NibblePractice && NibblePractice.topic ? NibblePractice.topic(CUR.course, d + 1, Math.random, t) : null);
// Ejercicios nuevos del generador; los temas con menos aciertos salen más a menudo.
const fresh = (d, count) => (window.NibblePractice ? window.NibblePractice.generate(CUR.course, d + 1, count, Math.random, t, P.weak(S, CUR.course).map(w => w.day)) : []);
// Fallos pendientes de repaso (del temario) de los días ya vistos, sin el ejercicio propio del nivel.
function dueExercises(d, skip) {
  // 'curso:día:índice' es un ejercicio del temario; 'curso:día:g:familia', uno generado: vuelve uno nuevo de esa familia.
  return P.pending(S, CUR.course).map(ref => { const [c, id, i, fam] = ref.split(':'), dd = dayPos(c, id); if (dd < 0 || dd > d) return null;
    if (i === 'g') return window.NibblePractice && NibblePractice.family ? NibblePractice.family(c, fam, Math.random, t) : null;
    return CUR.data.days[dd] ? CUR.data.days[dd].x[+i] : null; })
    .filter(x => x && x !== skip);
}
// Referencia de repaso: la del temario o, en uno generado, 'curso:día:g:familia' (el repaso trae otro de esa familia).
const reviewRef = ex => ex.ref || (ex.fam && window.NibblePractice && NibblePractice.UNLOCK_ID[L.course][ex.fam] ? `${L.course}:${NibblePractice.UNLOCK_ID[L.course][ex.fam]}:g:${ex.fam}` : null);
// Tema de un ejercicio: el día del temario en que se enseña ('curso:día', día de 1 a 30).
const conceptOf = ex => ex.ref ? `${L.course}:${ex.ref.split(':')[1]}`
  : ex.fam && window.NibblePractice && NibblePractice.UNLOCK_ID[L.course][ex.fam] ? `${L.course}:${NibblePractice.UNLOCK_ID[L.course][ex.fam]}` : null;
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
const dailyEx = () => (window.NibblePractice ? NibblePractice.daily(S.course, today(), currentDay(S.course) + 1, t) : null);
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
function topHTML() {
  let meta;
  if (L.mode === 'test') meta = `<div class="ls-meta">${t('ex.mistakes', { n: L.mistakes, m: 2 })}</div>`;
  else if (L.mode === 'extra') meta = `<div class="ls-meta">${t('ex.extraTag', { n: EXTRA_HEARTS })}</div>`;
  else if (L.mode === 'repaso') meta = `<div class="ls-meta">${t('rep.meta', { xp: REPASO_XP })}</div>`;
  else if (L.mode === 'diario') meta = `<div class="ls-meta">${t('daily.meta')}</div>`;
  else meta = `${L.mode === 'reto' ? `<div class="ls-meta reto">${t('ex.mistakes', { n: L.mistakes, m: 1 })}</div>` : ''}<div class="ls-hearts" id="lsHearts" aria-label="${t('hearts.aria', { n: S.hearts, m: MAXH })}">${I.energy}<b>${S.hearts}</b></div>`;
  return `<button class="iconbtn" data-act="quit" aria-label="${t('quit.title')}">${I.x}</button>
   <div class="barwrap"><div class="bar ${L.mode === 'reto' ? 'reto' : L.combo >= 3 ? 'hot' : ''}" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(progress() * 100)}"><i style="width:${L.prog * 100}%"></i></div>
   ${L.combo >= 3 ? `<span class="combo">${I.flame}${t('ex.comboTag', { n: L.combo })}</span>` : ''}</div>${meta}`;
}
function setBar(shine) {
  const p = progress(), bar = LS.querySelector('.bar'), i = bar && bar.querySelector('i');
  if (i) requestAnimationFrame(() => { i.style.width = (p * 100) + '%'; if (shine) { bar.classList.remove('shine'); void bar.offsetWidth; bar.classList.add('shine'); } });
  L.prog = p;
}
const isMono = s => !/\s/.test(s) || s.includes('(');
// Predice: en Python y JavaScript, la salida que escribes se comprueba ejecutando el código de verdad.
const canPredict = () => S.course === 'python' || S.course === 'javascript';
// Caza el bug: cada línea es un botón; al tocar la buena aparecen los arreglos.
function bugHTML(ex) {
  const lines = ex.c.split('\n');
  return `${ex.out ? `<div class="expect"><span>${t('code.expected')}</span><pre>${esc(ex.out)}</pre></div>` : ''}
    <p class="hint">${t('ex.bugPick')}</p><div class="bugcode code" role="group" aria-label="${t('ex.bugPick')}">${lines.map((l, i) => `<button class="bugline" data-bugline="${i}" aria-label="${t('ex.bugLine', { n: i + 1 })}"><span class="ln">${i + 1}</span><code>${hl(l, L.course) || ' '}</code></button>`).join('')}</div>
    <div class="bugfix" id="bugfix" hidden><p class="hint">${t('ex.bugFix')}</p><div class="opts" role="group">${ex.opts.map((o, i) => `<button class="opt mono" data-opt="${i}"><span class="k">${i + 1}</span><span class="t">${esc(o.t.trim())}</span></button>`).join('')}</div></div>`;
}
function pickBugLine(i) {
  const ex = L && L.queue[0]; if (!ex || ex.t !== 'bug' || L.phase !== 'answer') return;
  const b = LS.querySelector(`[data-bugline="${i}"]`);
  if (i !== ex.line) { b.classList.remove('nope'); void b.offsetWidth; b.classList.add('nope'); sfx('bad'); toast(t('ex.bugNotHere')); return; }
  ex.found = true; b.classList.add('found'); LS.querySelectorAll('.bugline').forEach(x => { x.disabled = true; });
  const f = $('#bugfix'); f.hidden = false; f.scrollIntoView({ block: 'nearest', behavior: reduceMotion() ? 'auto' : 'smooth' });
  const first = f.querySelector('[data-opt]'); if (first) first.focus();
}
// Programa: enunciado, salida esperada y un cuadro de código; se corrige ejecutándolo (Pyodide o sandbox.html).
function runHTML(ex) {
  return `<div class="ex-tags"><span class="ex-sec">${t('ex.section', { n: ex.pos + 1, m: L.total })}</span>${ex.retry ? `<span class="ex-kind">${t('ex.retryTag')}</span>` : ''}
    <span class="ex-kind run">${I.play}${t('ex.kind.run')}</span></div><div class="ex-head">${kibi('idle', 56)}<h2 class="ex-q">${rich(ex.q)}</h2></div>
    <div class="expect"><span>${t('code.expected')}</span><pre>${esc(ex.out)}</pre></div>${ex.in ? `<div class="expect"><span>${t('run.input')}</span><pre>${esc(ex.in.trimEnd())}</pre></div>` : ''}
    <textarea class="runin" id="runIn" rows="6" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" aria-label="${t('code.editor')}">${esc(ex.start)}</textarea>
    <p class="hint">${t('ex.hintRun')}</p>`;
}
function exHTML(ex) {
  if (ex.t === 'run') return runHTML(ex);
  const isRetoQ = L.mode === 'reto' && ex.src === dayData(L.d).x[RETO];
  const write = ex.t === 'type', inp = cls => `<input class="${cls}" id="typeIn" type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" aria-label="${t('ex.answer')}">`;
  let h = `<div class="ex-tags"><span class="ex-sec">${t('ex.section', { n: ex.pos + 1, m: L.total })}</span>${ex.retry ? `<span class="ex-kind">${t('ex.retryTag')}</span>` : ''}`;
  const predict = write && ex.line === 'out' && !!ex.c && canPredict() && !ex.norun;
  const kind = ex.t === 'bug' ? ['bug', I.search, 'ex.kind.bug'] : ex.t === 'review' ? ['review', I.check, 'ex.kind.review'] : predict ? ['write', I.play, 'ex.kind.predict'] : write ? ['write', I.code, 'ex.kind.write'] : ['pick', I.target, 'ex.kind.pick'];
  h += isRetoQ ? `<span class="ex-kind">${I.crown}${t('node.reto')}</span>` : `<span class="ex-kind ${kind[0]}">${kind[1]}${t(kind[2])}</span>`;
  h += `</div><div class="ex-head">${kibi('idle', 56)}<h2 class="ex-q">${rich(ex.q || t('ex.q.' + ex.t))}</h2></div>`;
  if (ex.t === 'bug') h += bugHTML(ex);
  else if (ex.c) h += codeBlock(ex.c, L.course, ex.t === 'fill' ? `<span class="blank" id="blank">&nbsp;</span>` : write && !ex.line ? inp('blank-in') : '');
  if (ex.t === 'mc' || ex.t === 'out' || ex.t === 'review') h += `<div class="opts ${ex.t === 'review' ? 'review' : ''}" role="group">${ex.opts.map((o, i) => `<button class="opt ${ex.t !== 'mc' || isMono(o.t) ? 'mono' : ''}" data-opt="${i}"><span class="k">${i + 1}</span>${o.t.includes('\n') ? `<pre class="t">${hl(o.t, L.course)}</pre>` : `<span class="t">${esc(o.t)}</span>`}</button>`).join('')}</div>`;
  if (ex.t === 'fill') h += `<div class="chips" role="group">${ex.opts.map((o, i) => `<button class="chip" data-opt="${i}">${esc(o.t)}</button>`).join('')}</div>`;
  if (ex.t === 'order') h += `<div class="answer-line" id="aline" aria-label="${t('ex.answer')}"></div><div class="chips" id="bank"></div>`;
  if (write && ex.line) h += `<label class="term ${ex.line}"><span class="pr">${ex.line === 'out' ? '$ ' + t('ex.output') : '&gt;'}</span>${inp('line-in')}</label>`;
  if (write) h += `<p class="hint">${t(ex.line === 'out' ? 'ex.hintOut' : ex.line ? 'ex.hintWrite' : 'ex.hintType')}</p>`;
  return h;
}
// Modo de pruebas (?e2e=1, scripts/e2e): la lección deja la solución en data-sol para que Playwright la conteste.
// No da ninguna ventaja real: el progreso y la XP ya viven en el navegador de cada uno.
const E2E = /[?&]e2e=1\b/.test(location.search);
const solutionOf = ex => ex.opts ? ex.opts.findIndex(o => o.ok) : ex.t === 'order' ? ex.w : ex.t === 'run' ? ex.sol : ex.a[0];
function renderEx() {
  const ex = L.queue[0]; L.sel = null; L.phase = 'answer';
  if (E2E) LS.dataset.sol = JSON.stringify({ t: ex.t, sol: solutionOf(ex), line: ex.line });
  LS.innerHTML = `<div class="ls-top">${topHTML()}</div><div class="ls-body"><div class="ex">${exHTML(ex)}</div></div>
   <div class="ls-foot" id="foot"><div class="foot-in"><button class="btn ghost" data-act="skip">${t('ex.skip')}</button><div class="fb" id="fb" role="status" aria-live="polite"></div><button class="btn primary" id="checkBtn" data-act="check" disabled>${t('ex.check')}</button></div></div>`;
  setBar(false);
  if (ex.t === 'order') renderOrder();
  if (ex.t === 'run') {
    const ta = $('#runIn'), unit = S.course === 'python' ? '    ' : '  ';
    // Se prepara el entorno mientras se escribe (la primera vez, Python tarda unos segundos).
    (S.course === 'python' ? pyWorker() : jsFrame()).catch(() => {});
    ta.addEventListener('input', () => { $('#checkBtn').disabled = !ta.value.trim() || ta.value === ex.start; });
    // Tab sangra (Esc y luego Tab sale del cuadro); Intro mantiene la sangría; Ctrl+Intro comprueba.
    const put = s => { ta.setRangeText(s, ta.selectionStart, ta.selectionEnd, 'end'); ta.dispatchEvent(new Event('input')); };
    ta.addEventListener('keydown', e => {
      if (ta.readOnly) return; // ya corregido: Intro pasa a la siguiente sección
      if (e.key === 'Tab' && !e.shiftKey && !ta.dataset.esc) { e.preventDefault(); e.stopPropagation(); put(unit); }
      else if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey) {
        const before = ta.value.slice(0, ta.selectionStart), cur = before.slice(before.lastIndexOf('\n') + 1), ind = cur.match(/^\s*/)[0];
        e.preventDefault(); e.stopPropagation(); put('\n' + ind + (/[:{]\s*$/.test(cur) ? unit : ''));
      } else if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); if (!$('#checkBtn').disabled) $('#checkBtn').click(); }
      if (e.key === 'Escape') { ta.dataset.esc = '1'; e.stopPropagation(); } else if (e.key !== 'Tab') delete ta.dataset.esc;
    });
    ta.addEventListener('focus', () => setTimeout(() => { fitLesson(); ta.scrollIntoView({ block: 'center' }); }, 320));
    setTimeout(() => { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }, 60);
  }
  if (ex.t === 'type' && ex.line === 'out' && ex.c && canPredict() && !ex.norun) (S.course === 'python' ? pyWorker() : jsFrame()).catch(() => {});
  if (ex.t === 'type') { const inp = $('#typeIn'); inp.addEventListener('input', () => { if (!ex.line) inp.style.width = Math.max(6, inp.value.length + 2) + 'ch'; $('#checkBtn').disabled = !inp.value.trim(); });
    // Con el teclado ya abierto, deja el campo a la vista dentro de la lección.
    inp.addEventListener('focus', () => setTimeout(() => { fitLesson(); inp.scrollIntoView({ block: 'center' }); }, 320));
    setTimeout(() => inp.focus(), 60); }
}
function renderOrder() {
  const ex = L.queue[0];
  $('#aline').innerHTML = ex.picked.map(id => `<button class="chip" data-pick="${id}">${esc(ex.bank.find(b => b.id === id).t)}</button>`).join('');
  $('#bank').innerHTML = ex.bank.map(b => `<button class="chip ${b.used ? 'used' : ''}" data-bank="${b.id}" ${b.used ? 'tabindex="-1" aria-hidden="true"' : ''}>${esc(b.t)}</button>`).join('');
  $('#checkBtn').disabled = !ex.picked.length;
}
function selectOpt(i) {
  const ex = L.queue[0]; if (L.phase !== 'answer' || !ex.opts || i < 0 || i >= ex.opts.length) return;
  L.sel = i; LS.querySelectorAll('[data-opt]').forEach(b => b.classList.toggle('sel', +b.dataset.opt === i));
  if (ex.t === 'fill') { const bl = $('#blank'); bl.textContent = ex.opts[i].t; bl.classList.remove('filled'); void bl.offsetWidth; bl.classList.add('filled'); }
  $('#checkBtn').disabled = false;
}
async function check(skipped) {
  const ex = L.queue[0]; if (L.phase !== 'answer') return;
  let ok = false, sol = '', yours = '', why = '', ran = null;
  if (ex.t === 'run' && !skipped) {
    const cur = L, btn = $('#checkBtn'), ta = $('#runIn');
    L.phase = 'running'; btn.disabled = true; btn.textContent = t('run.running'); ta.readOnly = true; $('#foot [data-act="skip"]').disabled = true;
    try { ran = await (S.course === 'python' ? pyRun : jsRun)(ta.value, ex.in || ''); } catch (e) { ran = { type: 'Boot', out: '', err: t(S.course === 'python' ? 'run.bootError' : 'run.jsError') }; }
    if (L !== cur) return;
    L.phase = 'answer';
  }
  // Predice: se ejecuta el código para enseñar lo que sale de verdad (si falla el entorno, se corrige como siempre).
  if (ex.t === 'type' && ex.line === 'out' && ex.c && canPredict() && !ex.norun && !skipped) {
    const cur = L, btn = $('#checkBtn');
    L.phase = 'running'; btn.disabled = true; btn.textContent = t('run.running');
    try { ran = await (S.course === 'python' ? pyRun : jsRun)(ex.c, ''); } catch (e) { ran = null; }
    if (L !== cur) return;
    L.phase = 'answer';
  }
  if (ex.opts) { sol = ex.o[0]; ok = !skipped && L.sel !== null && ex.opts[L.sel].ok; if (L.sel !== null) yours = ex.opts[L.sel].t; }
  else if (ex.t === 'order') { sol = joinTokens(ex.w); const seq = ex.picked.map(id => ex.bank.find(b => b.id === id).t); ok = !skipped && seq.join('\u0001') === ex.w.join('\u0001'); yours = joinTokens(seq); }
  else if (ex.t === 'run') { sol = ex.sol; ok = !skipped && !!ran && !ran.type && normOut(ran.out) === normOut(ex.out); const ta = $('#runIn'); ta.readOnly = true; if (!ok) ta.classList.add('wrong'); }
  else if (ex.t === 'type') { sol = ex.a[0]; const inp = $('#typeIn'), v = inp.value; yours = v.trim(); why = whyWrong(ex.a, v); ok = !skipped && (ex.a.some(a => norm(a) === norm(v) || norm(a).replace(/\s/g, '') === norm(v).replace(/\s/g, '')) || (!!ex.re && ex.re.test(norm(v).replace(/\s/g, '')))); inp.readOnly = true; if (!ok) inp.classList.add('wrong'); }
  L.phase = 'feedback'; L.answered++;
  P.add(S, Store.dev, { answered: 1, correct: ok ? 1 : 0, concept: conceptOf(ex) }, today());
  // Un fallo de un ejercicio del temario vuelve en niveles posteriores hasta que se acierta.
  const rref = reviewRef(ex);
  if (rref && L.mode !== 'test') { if (ok) P.fix(S, rref); else P.miss(S, rref); }
  // Racha de secciones: solo en los niveles del camino (no en el nivel extra ni en la prueba de salto).
  const runBefore = S.run.cur, run = (L.mode === 'practice' || L.mode === 'reto') ? P.section(S, L.key, ex.pos, ok) : null;
  let lost = false;
  if (ok) { L.correct++; if (!ex.retry) L.firstOk++; L.queue.shift(); L.combo++; sfx(L.combo >= 3 && L.combo % 3 === 0 ? 'combo' : 'ok'); }
  else {
    L.mistakes++; L.combo = 0; sfx('bad'); const f = L.queue.shift();
    if (L.mode === 'practice' || L.mode === 'extra' || L.mode === 'repaso' || L.mode === 'diario') { const r = prep(f.src); r.retry = true; r.pos = f.pos; L.queue.push(r); }
  }
  // Energía: cada sección de un nivel gasta 1, bien o mal (un nivel perfecto devuelve PERFECT_ENERGY al acabar).
  if (L.mode === 'practice' || L.mode === 'reto') { loseHeart(); lost = true; }
  Store.save();
  if (ex.opts) LS.querySelectorAll('[data-opt]').forEach(b => { const o = ex.opts[+b.dataset.opt]; b.disabled = true; if (o.ok) b.classList.add('right'); else if (+b.dataset.opt === L.sel) b.classList.add('wrong'); });
  if (ex.t === 'fill' && !ok) $('#blank').classList.add('wrong');
  if (ex.t === 'bug') { LS.querySelectorAll('.bugline').forEach(x => { x.disabled = true; }); const bl = LS.querySelector(`[data-bugline="${ex.line}"]`); if (bl) bl.classList.add(ok ? 'fixed' : 'found'); }
  if (ex.t === 'order') { LS.querySelectorAll('#aline .chip,#bank .chip').forEach(b => { b.disabled = true; }); $('#aline').classList.add(ok ? 'ok' : 'bad'); }
  const foot = $('#foot'); foot.classList.add(ok ? 'ok' : 'bad');
  const oks = window.I18N.list('ex.ok');
  const sparks = ok && !reduceMotion() ? Array.from({ length: 10 }, (_, i) => `<i style="--a:${i * 36}deg;--c:var(${['--gold', '--ok', '--lang', '--heart', '--gem'][i % 5]})"></i>`).join('') : '';
  $('#fb').innerHTML = `<span class="sparks">${kibi(ok ? 'happy' : 'sad', 60)}${sparks}</span><div><p class="fb-t">${ok ? (L.combo >= 3 ? t('ex.combo', { n: L.combo }) : oks[Math.floor(Math.random() * oks.length)]) : (skipped ? t('ex.skipped') : t('ex.wrong'))}</p>
    ${ex.t === 'run' ? runFeedback(ok, skipped, ran, sol) : `${!ok && !skipped && yours ? `<p class="fb-yours">${t('ex.yours')} <code>${esc(yours)}</code></p>` : ''}${!ok ? `<p class="fb-sol">${t('ex.solution')} <code>${esc(sol)}</code></p>` : ''}`}${!ok && !skipped && why ? `<p class="fb-why">${t(why)}</p>` : ''}${ran && ex.t === 'type' && !ran.type ? `<p class="fb-lbl">${t('ex.ranOut')}</p><pre class="fb-pre">${esc(ran.out || ' ')}</pre>` : ''}<p class="fb-e">${rich(ex.e)}</p>${run === 'add' ? `<p class="fb-run">${I.chain}${t('ex.run', { n: S.run.cur })}</p>` : run === 'reset' && runBefore >= 3 ? `<p class="fb-run lost">${I.chain}${t('ex.runLost', { n: runBefore })}</p>` : ''}</div>`;
  foot.querySelector('[data-act="skip"]').hidden = true;
  const btn = $('#checkBtn'); btn.disabled = false; btn.textContent = t('ex.continue'); btn.dataset.act = 'next'; btn.className = 'btn ' + (ok ? 'good' : 'danger'); btn.focus();
  LS.querySelector('.ls-top').innerHTML = topHTML(); setBar(ok);
  if (lost) { const hh = $('#lsHearts'); if (hh) { hh.classList.add('hit'); const s = document.createElement('span'); s.className = 'lost'; s.innerHTML = `-1${I.energy}`; hh.appendChild(s); } }
}
function runFeedback(ok, skipped, r, sol) {
  if (ok) return '';
  let h = '';
  if (r && !skipped) h += r.type ? `<p class="fb-why">${esc(errText(r))}</p>` : `<p class="fb-lbl">${t('run.got')}</p><pre class="fb-pre">${esc(r.out || ' ')}</pre>`;
  return h + `<p class="fb-sol">${t('ex.solution')}</p><pre class="fb-pre">${esc(sol)}</pre>`;
}
function next() {
  if (L.phase !== 'feedback') return;
  if ((L.mode === 'practice' || L.mode === 'reto') && S.hearts === 0 && L.queue.length) return failScreen('hearts');
  if (L.mistakes > maxMistakes()) return failScreen(L.mode);
  if (!L.queue.length) return finish();
  const ex = LS.querySelector('.ex');
  if (!ex || reduceMotion()) return renderEx();
  L.phase = 'leaving'; ex.classList.add('leave');
  const cur = L; setTimeout(() => { if (L === cur) renderEx(); }, 190);
}
function closeLesson() {
  const was = L; LS.hidden = true; LS.innerHTML = ''; L = null; lockPage(false);
  setTimeout(() => { if (lessonReturn && document.contains(lessonReturn)) lessonReturn.focus(); else $('#main').focus({ preventScroll: true }); lessonReturn = null; }, 0);
  if (was && was.mode === 'test' && was.passed) { go(dayHash(was.d, 'practice')); }
  else if (was && (was.mode === 'practice' || was.mode === 'reto')) { route = { v: 'day', d: was.d, tab: 'practice' }; if (location.hash !== '#' + dayHash(was.d, 'practice')) history.replaceState(null, '', '#' + dayHash(was.d, 'practice')); render(); }
  else render();
  if (justDone || justUnlock) setTimeout(scrollToCurrent, 80);
  setTimeout(() => { justDone = null; justUnlock = null; }, 1600);
}
function quitLesson() {
  if (!L || L.phase === 'end') { closeLesson(); return; }
  openModal(`<div class="center">${kibi('sad', 84)}<h2>${t('quit.title')}</h2><p>${t('quit.desc')}</p></div>
   <div class="acts"><button class="btn primary" data-act="close">${t('quit.stay')}</button><button class="btn ghost" data-act="quit-yes">${t('quit.leave')}</button></div>`);
}
function countUp(el, to) {
  const pre = el.dataset.pre, post = el.dataset.post;
  if (reduceMotion()) { el.textContent = pre + to + post; return; }
  const t0 = performance.now();
  (function f(now) { const k = Math.min(1, (now - t0) / 900); el.textContent = pre + Math.round(to * (1 - Math.pow(1 - k, 3))) + post; if (k < 1) requestAnimationFrame(f); })(t0);
}
function finish() {
  L.phase = 'end';
  const perfect = L.mistakes === 0, c = L.course, rewards = [], inc = {}, secs = Math.min(86400, Math.round((Date.now() - L.start) / 1000));
  let xp = 0, title;
  if (L.mode === 'practice' || L.mode === 'reto') {
    const reto = L.mode === 'reto';
    xp = L.replay ? (reto ? 5 : 2) : reto ? 20 + (perfect ? 5 : 0) : 5;
    if (!L.replay) {
      justDone = L.key;
      const nk = L.k < RETO ? nodeKey(c, L.d, L.k + 1) : L.d < DAYS - 1 ? nodeKey(c, L.d + 1, 0) : null;
      justUnlock = nk;
      if (reto) { inc.retos = 1; if (L.d < DAYS - 1) rewards.push(`<p class="reward gold">${I.star}${t('done.unlocked', { d: L.d + 2 })}</p>`); }
    }
    P.levelDone(S, L.key); inc.lessons = 1;
    title = reto ? t('done.reto') : perfect ? t('done.perfect') : t('done.practice');
  } else if (L.mode === 'repaso') {
    xp = Math.min(REPASO_MAX, L.firstOk) * REPASO_XP;
    title = t('done.repaso');
  } else if (L.mode === 'diario') {
    // Una vez al día: repetirlo no da nada más.
    if (!S.dch[today()]) { xp = DAILY_XP; S.dch[today()] = Date.now(); }
    title = t('done.daily');
  } else if (L.mode === 'extra') {
    xp = 10; inc.extras = 1; const g = addHearts(EXTRA_HEARTS);
    rewards.push(`<p class="reward heart">${I.energy}${g > 0 ? t('done.hearts', { n: g }) : t('done.heartsFull')}</p>`); sfx('heart');
    title = t('done.extra');
  } else {
    xp = 20; L.passed = true;
    for (let d = 0; d < L.d; d++) for (let k = 0; k < PER_DAY; k++) S.done[nodeKey(c, d, k)] = true;
    justUnlock = nodeKey(c, L.d, 0);
    rewards.push(`<p class="reward gold">${I.star}${t('done.unlocked', { d: L.d + 1 })}</p>`);
    title = t('done.test');
  }
  // Semillas: niveles, retos, repasos, prueba de nivel y reto diario (repetir un nivel da poco).
  const seeds = L.mode === 'practice' ? (L.replay ? 1 : 5 + (perfect ? 3 : 0)) : L.mode === 'reto' ? (L.replay ? 3 : 15)
    : L.mode === 'extra' ? 3 : L.mode === 'repaso' ? Math.min(REPASO_MAX, L.firstOk) : L.mode === 'diario' ? (xp ? DAILY_SEEDS : 0) : L.mode === 'test' ? 10 : 0;
  if (seeds) { inc.seeds = seeds; rewards.push(`<p class="reward seed">${I.seed}${t('done.seeds', { n: seeds })}</p>`); }
  if (perfect && (L.mode === 'practice' || L.mode === 'reto')) { const g = addHearts(PERFECT_ENERGY); if (g) rewards.push(`<p class="reward heart">${I.energy}${t('done.energyBack', { n: g })}</p>`); }
  normalizeDay();
  // lessons cuenta solo los niveles del camino (antes también sumaban el nivel extra y la prueba de salto).
  Object.assign(inc, { xp, course: c, sec: secs, perfect: perfect && inc.lessons ? 1 : 0 });
  const lvBefore = S.stats.lessons || 0, stBefore = S.maxStreak || 0;
  P.add(S, Store.dev, inc, today());
  const shieldsBefore = P.shieldsHeld(S);
  if (bumpStreak()) rewards.unshift(`<p class="reward flame">${I.flame}${t('done.streak', { n: S.streak })}</p>`);
  const fresh = OUTFITS.filter(r => stOf(r[2]) > stBefore && stOf(r[2]) <= (S.maxStreak || 0));
  if (new Date().getHours() < 6 && !S.ach.egg_night) { P.unlock(S, ['egg_night']); rewards.push(`<p class="reward gold">${I.trophy}${t('egg.egg_night')}</p>`); fresh.push(...OUTFITS.filter(r => r[2] === 'egg_night')); }
  fresh.forEach(([k, sl]) => rewards.push(`<p class="reward outfit">${kibi('idle', 28, 'still', { [sl]: k })}${t('kibi.new', { o: t('outfit.' + k) })}</p>`));
  if (P.shieldsHeld(S) > shieldsBefore) rewards.unshift(`<p class="reward gem">${I.shield}${t('done.shield')}</p>`);
  checkAch().forEach(id => {
    rewards.push(`<p class="reward gold">${I.trophy}${t('done.ach', { a: t('ach.' + id) })}</p>`);
    const fit = OUTFITS.find(r => r[2] === id);
    if (fit) rewards.push(`<p class="reward outfit">${kibi('idle', 28, 'still', { [fit[1]]: fit[0] })}${t('kibi.new', { o: t('outfit.' + fit[0]) })}</p>`);
  });
  OUTFITS.filter(r => lvOf(r[2]) > lvBefore && lvOf(r[2]) <= (S.stats.lessons || 0)).forEach(([k, sl]) =>
    rewards.push(`<p class="reward outfit">${kibi('idle', 28, 'still', { [sl]: k })}${t('kibi.new', { o: t('outfit.' + k) })}</p>`));
  Store.save();
  const acc = Math.round(L.firstOk / L.total * 100);
  Store.logResult({ course: c, locale: S.locale, mode: L.mode, day: L.d === undefined ? null : L.d + 1, day_id: L.d === undefined ? null : dayId(c, L.d), level: L.k === undefined ? null : L.k + 1,
    sections: L.total, correct: L.firstOk, mistakes: L.mistakes, xp, seconds: secs });
  if (L.mode === 'practice' || L.mode === 'reto') Store.track('level', { course: c, day: L.d + 1, locale: S.locale });
  // Día desbloqueado: al superar el reto por primera vez o al aprobar la prueba de nivel.
  const reached = L.mode === 'reto' && !L.replay && L.d < DAYS - 1 ? L.d + 2 : L.mode === 'test' ? L.d + 1 : 0;
  if (reached) Store.track('day', { course: c, day: reached, locale: S.locale });
  sfx('win');
  LS.querySelector('.ls-top').innerHTML = `<button class="iconbtn" data-act="quit" aria-label="${t('common.close')}">${I.x}</button><div class="barwrap"><div class="bar ${L.mode === 'reto' ? 'reto' : ''}"><i style="width:100%"></i></div></div>`;
  const art = (L.mode === 'practice' || L.mode === 'reto') ? `<div class="done-reg"><div class="done-kibi">${kibi('happy', 92)}</div>${registerHTML(c, L.d, { just: L.replay ? -1 : L.k })}</div>` : `<div class="halo">${kibi('happy', 130)}</div>`;
  LS.querySelector('.ls-body').innerHTML = `<div class="done-screen">${art}<h2>${title}</h2>
    <span class="exitcode">${t('done.exit0')}</span>
    <div class="dtiles">
      <div class="dtile" style="--tc:var(--gold);--tink:var(--gold-ink)"><span>${t('done.xp')}</span><b data-count="${xp}" data-pre="+" data-post="">+0</b></div>
      <div class="dtile" style="--tc:var(--ok);--tink:var(--on-color)"><span>${t('done.acc')}</span><b data-count="${acc}" data-pre="" data-post="%">0%</b></div>
      <div class="dtile" style="--tc:var(--gem);--tink:var(--on-color)"><span>${t('done.time')}</span><b>${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}</b></div>
    </div>${rewards.join('')}</div>`;
  setTimeout(() => LS.querySelectorAll('[data-count]').forEach(b => countUp(b, +b.dataset.count)), 350);
  const foot = $('#foot'); foot.className = 'ls-foot';
  foot.innerHTML = `<div class="foot-in"><div class="fb"></div><button class="btn primary" id="checkBtn" data-act="end">${t('ex.continue')}</button></div>`;
  $('#checkBtn').focus();
  confetti();
}
function failScreen(kind) {
  L.phase = 'end';
  const desc = kind === 'hearts' ? t('fail.heartsDesc', { t: timerText(), n: EXTRA_HEARTS }) : kind === 'reto' ? t('fail.retoDesc') : t('fail.testDesc');
  const title = kind === 'hearts' ? t('fail.hearts') : kind === 'reto' ? t('fail.reto') : t('fail.test');
  LS.querySelector('.ls-body').innerHTML = `<div class="done-screen fail"><div class="halo">${kibi('sad', 120)}</div><h2>${title}</h2><span class="exitcode">${t('done.exit1')}</span><p>${desc}</p></div>`;
  const foot = $('#foot'); foot.className = 'ls-foot';
  foot.innerHTML = `<div class="foot-in"><div class="fb"></div>${kind === 'hearts' ? `<button class="btn gold" data-act="extra">${I.plus}${t('hearts.extraBtn', { n: EXTRA_HEARTS })}</button>` : ''}<button class="btn ${kind === 'hearts' ? 'ghost' : 'primary'}" id="checkBtn" data-act="end">${t('fail.back')}</button></div>`;
  Store.save();
}
function confetti() {
  if (reduceMotion()) return;
  const cv = document.createElement('canvas'); cv.id = 'confetti'; LS.appendChild(cv);
  const ctx = cv.getContext('2d'), dpr = window.devicePixelRatio || 1, W = cv.width = innerWidth * dpr, H = cv.height = innerHeight * dpr;
  const cs = getComputedStyle(document.documentElement);
  const cols = ['--lang', '--gold', '--ok', '--heart', '--gem', '--phosphor'].map(v => cs.getPropertyValue(v).trim() || '#E89B00');
  const mk = (x, y, a, sp) => ({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, s: (Math.random() * 7 + 5) * dpr, r: Math.random() * 6, vr: (Math.random() - .5) * .35, w: Math.random() * 10, sh: Math.floor(Math.random() * 3), c: cols[Math.floor(Math.random() * cols.length)] });
  const ps = [];
  for (let i = 0; i < 90; i++) ps.push(mk(0, H * .9, -Math.PI / 2.6 + (Math.random() - .5) * .6, (Math.random() * 14 + 16) * dpr));
  for (let i = 0; i < 90; i++) ps.push(mk(W, H * .9, -Math.PI + Math.PI / 2.6 + (Math.random() - .5) * .6, (Math.random() * 14 + 16) * dpr));
  for (let i = 0; i < 60; i++) ps.push(mk(W / 2, H * .32, Math.random() * Math.PI * 2, (Math.random() * 9 + 4) * dpr));
  const t0 = performance.now(), DUR = 3000;
  (function f(now) {
    const k = now - t0; ctx.clearRect(0, 0, W, H);
    ps.forEach(p => {
      p.vy += .42 * dpr; p.vx *= .985; p.vy *= .985; p.x += p.vx + Math.sin(k / 180 + p.w) * .8 * dpr; p.y += p.vy; p.r += p.vr;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.globalAlpha = Math.max(0, 1 - k / DUR); ctx.fillStyle = p.c;
      if (p.sh === 0) ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
      else if (p.sh === 1) { ctx.beginPath(); ctx.arc(0, 0, p.s / 3, 0, Math.PI * 2); ctx.fill(); }
      else { ctx.scale(1, Math.abs(Math.sin(k / 120 + p.w))); ctx.fillRect(-p.s / 2, -p.s / 2, p.s, p.s); }
      ctx.restore();
    });
    if (k < DUR) requestAnimationFrame(f); else cv.remove();
  })(t0);
}

/* ---------- pantalla inicial ---------- */
const SEEN = 'nibble.seen';
const SNIPS = {
  python: ['bits = 4', 'print("nibble =", bits, "bits")'],
  javascript: ['const bits = 4;', 'console.log("nibble = " + bits + " bits");'],
  java: ['int bits = 4;', 'System.out.println("nibble = " + bits + " bits");'],
  cpp: ['int bits = 4;', 'std::cout << "nibble = " << bits << " bits";'],
};
let typerTimer = null;
function seenLanding() { try { return !!localStorage.getItem(SEEN); } catch (e) { return true; } }
// Enlaces a la política de privacidad y a las condiciones de uso (páginas en español).
const legalLinks = () => `<a href="privacidad.html">${t('legal.privacy')}</a> · <a href="terminos.html">${t('legal.terms')}</a> · <a href="aviso-legal.html">${t('legal.notice')}</a>`;
/* Ejercicio de prueba en la portada, sin registrarse: el mismo tipo de pregunta que en los niveles.
   La respuesta se comprueba con la solución escrita aquí (no se ejecuta código). */
const TRIAL = { code: 'bits = 4\nprint(bits * 2)', opts: ['44', '8', 'bits * 2'], ok: '8' };
let trialSel = null;
function trialHTML() {
  const done = trialSel !== null, right = trialSel === TRIAL.ok;
  return `<div class="trial" id="trial"><div class="trial-h"><span class="badge" style="--c:${META.python.color};--cd:${META.python.dark};--ci:#fff">Py</span><b>${t('trial.tag')}</b></div>
    <h3>${t('trial.q')}</h3>${codeBlock(TRIAL.code, 'python')}
    <div class="opts" role="group" aria-label="${esc(t('trial.q'))}">${TRIAL.opts.map((o, i) => `<button class="opt mono ${done && o === TRIAL.ok ? 'right' : ''} ${done && o === trialSel && !right ? 'wrong' : ''}" data-trial="${i}" ${done ? 'disabled' : ''}><span class="k">${i + 1}</span><span class="t">${esc(o)}</span></button>`).join('')}</div>
    <p class="trial-fb ${done ? (right ? 'ok' : 'bad') : ''}" role="status" aria-live="polite">${done ? `<b>${t(right ? 'trial.ok' : 'trial.bad')}</b> ${t('trial.e')}` : ''}</p>
    ${done ? `<button class="btn primary" data-land="start" data-lc="python">${t('trial.more')}</button>` : ''}</div>`;
}
function renderLanding() {
  const login = Store.configured && !Store.user;
  const startBtn = `<button class="btn primary big" data-land="start">${t('land.start')}</button>`;
  const bits = [1, 1, 1, 1, 0, 0, 0, 0].map((b, i) => `<span class="lbbit ${b ? 'on' : ''}" style="--i:${i}"><b>${b}</b><small>${t('level.bit', { n: i + 1 })}</small></span>`).join('');
  $('#landing').innerHTML = `<header class="lnav"><div class="lbrand">${kibi('idle', 38)}<b>PouchByte</b></div><span class="grow"></span>${langPick()}
    ${login ? `<button class="btn small ghost" data-land="signin">${t('land.signin')}</button>` : ''}</header>
   <main>
   <section class="lhero"><div class="lcopy">
     <p class="eyebrow">Python · Java · JavaScript · C++</p><h1>${t('land.title')}</h1><p class="lead">${t('land.lead')}</p>
     <div class="lcta">${startBtn}${login ? `<button class="btn ghost big" data-land="signin">${t('land.signin')}</button>` : ''}</div><p class="note">${t('land.free')}</p></div>
     <div class="lart"><div class="lcode" id="lcode"><div class="lcode-top"><i></i><i></i><i></i><span id="lfile"></span></div><div id="typer"></div>
       <div class="lout" id="lout"><span>${t('land.output')}</span><code>nibble = 4 bits</code>${I.check}</div></div>
       <button class="lkibi kibi-poke" data-act="poke-land" aria-label="${t('land.kibiTry')}" title="${t('land.kibiTry')}">${kibi('idle', 132, 'float')}</button></div></section>
   <section class="lsec lsplit reveal"><div><p class="eyebrow">${t('land.byteTag')}</p><h2>${t('land.byteTitle')}</h2><p class="lead">${t('land.byteDesc')}</p>
       <div class="lbyte" aria-hidden="true">${bits}<code class="hex">0xF0</code></div></div>${trialHTML()}</section>
   <section class="lsec reveal"><p class="eyebrow">${t('land.coursesTag')}</p><h2>${t('land.coursesTitle')}</h2><div class="lcourses">${COURSES.map((c, i) => { const m = META[c]; return `<article class="lcourse ${WIP.has(c) ? 'wip' : ''}" style="--c:${m.color};--cd:${m.dark};--ci:${m.ink};--i:${i}">
       ${WIP.has(c) ? '<div class="wiptape" aria-hidden="true"></div>' : ''}<div class="top">${badge(c)}<b>${m.name}</b>${WIP.has(c) ? wipSign() : ''}</div><p>${t('course.' + c)}</p><small class="mono">${t('land.days')}</small>
       <details class="syl" data-syl="${c}"><summary>${t('land.syllabus')}</summary><ol class="syl-list"><li class="note">${t('land.loading')}</li></ol></details>
       <button class="btn small ghost" data-land="start" data-lc="${c}">${t('land.startCourse', { c: m.name })}</button></article>`; }).join('')}</div></section>
   <section class="lsec reveal"><p class="eyebrow">${t('land.featTag')}</p><h2>${t('land.featTitle')}</h2><div class="lhow">${dayPreview()}<ol class="lpoints">${[1, 2, 3, 4, 5].map(n => `<li><span class="mono">0${n}</span><div><b>${t('land.f' + n)}</b><p>${t('land.f' + n + '.d')}</p></div></li>`).join('')}</ol></div></section>
   <section class="lsec reveal"><p class="eyebrow">${t('land.faqTag')}</p><h2>${t('land.faqTitle')}</h2><div class="faq">${[1, 2, 3, 4, 5, 6].map(n => `<details><summary>${t('faq.q' + n)}</summary><p>${t('faq.a' + n)}</p></details>`).join('')}</div></section>
   <section class="lsec lfinal reveal">${kibi('happy', 96)}<h2>${t('land.finalTitle')}</h2>${startBtn}</section>
   </main>
   <footer class="lfoot"><p>${t('land.foot')}</p><p>${t('land.credit')}</p><p>${legalLinks()}</p></footer>`;
  const io = 'IntersectionObserver' in window && new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .12 });
  document.querySelectorAll('#landing .reveal').forEach(el => (io ? io.observe(el) : el.classList.add('in')));
  startTyper();
}
// Vista de un día tal como se ve en la app (guía y niveles), con los componentes de la propia app.
function dayPreview() {
  const lv = (k, st, label) => `<li class="level ${st} ${k === RETO ? 'reto' : ''}"><span class="lbit">${st === 'done' ? 1 : 0}</span>
    <div class="linfo"><span class="lk">${k === RETO ? I.crown : ''}${t('level.bit', { n: k + 1 })}</span><b>${label}</b></div>
    ${st === 'current' ? `<span class="btn small primary">${t('node.go', { xp: 5 })}</span>` : st === 'locked' ? `<span class="lstate">${I.lock}</span>` : `<span class="lstate ok">${I.check}</span>`}</li>`;
  return `<div class="lpreview" aria-hidden="true" style="--lang:${META.python.color};--lang-btn:${META.python.btn};--lang-ink:#fff">
    <div class="lp-head">${badge('python')}<div><small class="mono">${t('day.nOf', { d: 1 })}</small><b>${t('day.guide')} · ${t('day.practice')}</b></div></div>
    ${codeBlock(SNIPS.python.join('\n'), 'python')}
    <ol class="levels">${lv(0, 'done', t('node.practice', { n: 1 }))}${lv(1, 'current', t('node.practice', { n: 2 }))}${lv(2, 'locked', t('node.practice', { n: 3 }))}${lv(RETO, 'locked', t('node.reto'))}</ol></div>`;
}
// Temario de un curso en la portada: se carga el contenido del curso solo al abrir su desplegable.
async function fillSyllabus(det) {
  const c = det.dataset.syl, list = det.querySelector('.syl-list');
  if (!COURSES.includes(c) || det.dataset.done) return;
  const r = await getContent(c, window.I18N.get());
  det.dataset.done = '1';
  list.innerHTML = r && r.data ? r.data.days.map((d, i) => `<li><span class="mono">${String(i + 1).padStart(2, '0')}</span>${esc(d.t)}</li>`).join('') : `<li class="note">${t('content.missing')}</li>`;
}
// Escribe el mismo programa en los 4 lenguajes, uno tras otro, con el color de cada curso.
function startTyper() {
  clearTimeout(typerTimer);
  let ci = 0, pos = 0;
  const ext = { python: 'nibble.py', javascript: 'nibble.js', java: 'Nibble.java', cpp: 'nibble.cpp' };
  const step = () => {
    const box = $('#typer'); if (!box || $('#landing').hidden) return;
    const c = COURSES[ci], code = SNIPS[c].join('\n'), out = $('#lout');
    if (pos === 0) { $('#lfile').textContent = ext[c]; const m = META[c]; $('#lcode').style.cssText = `--c:${m.color}`; out.classList.remove('show'); }
    pos = reduceMotion() ? code.length : pos + 1;
    box.innerHTML = codeBlock(code.slice(0, pos), c).replace(/<\/span><\/code>/, '<span class="tcaret"></span></span></code>');
    if (pos < code.length) { typerTimer = setTimeout(step, code[pos - 1] === '\n' ? 260 : 38); return; }
    out.classList.add('show');
    if (reduceMotion()) return;
    ci = (ci + 1) % COURSES.length; pos = 0; typerTimer = setTimeout(step, 2600);
  };
  step();
}
function showLanding() {
  applyTheme(); document.documentElement.lang = window.I18N.get();
  $('#shell').hidden = true; $('#bottomnav').hidden = true; $('#auth').hidden = true;
  $('#landing').hidden = false; renderLanding(); window.scrollTo(0, 0);
}
async function leaveLanding(mode, course) {
  try { localStorage.setItem(SEEN, '1'); } catch (e) { /* */ }
  clearTimeout(typerTimer); $('#landing').hidden = true; $('#landing').innerHTML = '';
  if (course && COURSES.includes(course)) { S.course = course; Store.save(); }
  if (location.hash === '#inicio') history.replaceState(null, '', location.pathname + location.search);
  if (Store.configured && !Store.user) { authMode = mode === 'signin' ? 'signin' : 'signup'; authMsg = ''; if (authMode === 'signup' && !gateOk()) await ageGate(); showAuth(); }
  else await enterApp();
}

/* ---------- acceso ---------- */
let authMode = 'signin', authMsg = '';
function authError(err) {
  const m = (err && err.message) || '';
  if (/invalid login/i.test(m)) return t('auth.err.invalid');
  if (/already registered/i.test(m)) return t('auth.err.exists');
  if (/password should be|at least \d|weak_password/i.test(m)) return t('auth.err.short');
  if (/email not confirmed/i.test(m)) return t('auth.confirm');
  if (/captcha/i.test(m)) return t('auth.captcha');
  return t('auth.err.generic', { m });
}
// Logotipo de Google para su botón de acceso (los colores oficiales de la "G").
const GOOGLE_G = '<svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';
function renderAuth() {
  const a = $('#auth');
  const reset = authMode === 'reset';
  a.innerHTML = `<div class="authcard"><div class="brand">${kibi('idle', 44, 'float')}<span>PouchByte</span></div>
    <h1>${reset ? t('auth.forgot') : authMode === 'signup' ? t('auth.signupTitle') : t('auth.title')}</h1><p class="sub">${t('auth.sub')}</p>
    ${!reset && Store.cfg.google !== false && (!Store.providers || Store.providers.google) ? `<button class="btn gbtn block" type="button" data-act="google">${GOOGLE_G}${t('auth.google')}</button><p class="or"><span>${t('auth.or')}</span></p>` : ''}
    <form id="authForm" style="display:flex;flex-direction:column;gap:14px">
      <div class="field"><label for="aemail">${t('auth.email')}</label><input id="aemail" type="email" autocomplete="email" required></div>
      ${reset ? '' : `<div class="field"><label for="apw">${t('auth.password')}</label><input id="apw" type="password" minlength="8" autocomplete="${authMode === 'signup' ? 'new-password' : 'current-password'}" required></div>`}
      ${Store.cfg.captchaSiteKey ? '<div id="captcha" class="captcha"></div>' : ''}
      <div id="authMsg">${authMsg}</div>
      <button class="btn primary block" type="submit">${reset ? t('auth.sendReset') : authMode === 'signup' ? t('auth.signup') : t('auth.signin')}</button>
    </form>
    ${reset ? `<button class="linkbtn" data-auth="signin">${t('auth.toSignin')}</button>` : `<button class="linkbtn" data-auth="${authMode === 'signup' ? 'signin' : 'signup'}">${authMode === 'signup' ? t('auth.toSignin') : t('auth.toSignup')}</button>
    ${authMode === 'signin' ? `<button class="linkbtn" data-auth="reset">${t('auth.forgot')}</button>` : ''}`}
    ${reset ? '' : `<p class="legal-note">${t('legal.accept', { t: `<a href="terminos.html">${t('legal.terms')}</a>`, p: `<a href="privacidad.html">${t('legal.privacy')}</a>` })}</p>`}
    ${langPick()}</div>`;
  $('#authForm').addEventListener('submit', async e => {
    e.preventDefault();
    const email = $('#aemail').value.trim(), pw = $('#apw') ? $('#apw').value : '', btn = e.target.querySelector('button[type="submit"]');
    if (authMode === 'signup' && pw.length < 8) { authMsg = `<p class="msg err">${t('auth.err.short')}</p>`; renderAuth(); $('#aemail').value = email; $('#apw').focus(); return; }
    if (Store.cfg.captchaSiteKey && !Store.captcha) { $('#authMsg').innerHTML = `<p class="msg err">${t('auth.captcha')}</p>`; return; }
    btn.disabled = true; btn.textContent = t('auth.loading');
    try {
      if (authMode === 'reset') { await Store.sendReset(email); authMsg = `<p class="msg ok">${t('auth.resetSent')}</p>`; renderAuth(); return; }
      if (authMode === 'signup') { const r = await Store.signUp(email, pw); Store.track('signup', { locale: S.locale || window.I18N.get() }); if (r === 'confirm') { authMsg = `<p class="msg ok">${t('auth.confirm')}</p>`; authMode = 'signin'; renderAuth(); return; } }
      else await Store.signIn(email, pw);
      authMsg = ''; await enterApp();
    } catch (err) { authMsg = `<p class="msg err">${esc(authError(err))}</p>`; renderAuth(); $('#aemail').value = email; }
  });
  mountCaptcha();
}
/* CAPTCHA (Cloudflare Turnstile) en registro, acceso y recuperación de contraseña. Solo si config.js trae
   captchaSiteKey (variable TURNSTILE_SITE_KEY del repositorio) y está activado en Supabase con la clave secreta.
   Es la única carga de otro dominio que permite la CSP. */
const TURNSTILE = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
let captchaLoad = null;
function mountCaptcha() {
  const key = Store.cfg.captchaSiteKey, box = $('#captcha');
  Store.captcha = null;
  if (!key || !box) return;
  captchaLoad = captchaLoad || loadScript(TURNSTILE).catch(() => { captchaLoad = null; });
  captchaLoad.then(() => {
    if (!window.turnstile || !document.contains(box)) return;
    window.turnstile.render(box, { sitekey: key, language: S.locale || window.I18N.get(), theme: 'auto',
      callback: tok => { Store.captcha = tok; }, 'expired-callback': () => { Store.captcha = null; }, 'error-callback': () => { Store.captcha = null; } });
  });
}
function showAuth() { $('#landing').hidden = true; $('#shell').hidden = true; $('#bottomnav').hidden = true; $('#auth').hidden = false; renderAuth(); }
async function doSignOut() { await Store.signOut(); S = Store.state; UN = undefined; LG = { st: 'idle' }; showAuth(); }

/* ---------- arranque ---------- */
function detectLocale() {
  try { const l = localStorage.getItem('sintaxis.locale'); if (LOCALES.includes(l)) return l; } catch (e) { /* */ }
  const n = (navigator.language || 'es').slice(0, 2).toLowerCase();
  return LOCALES.includes(n) ? n : 'es';
}
/* ---------- Edad y condiciones (bloque 22) ----------
   Antes de usar Nibble: "¿Cuál es tu edad?" con una barra estilo videojuego y Kibi, y aceptar las condiciones y la
   privacidad. Mínimo 14 años, sin vía de consentimiento de los padres. Nunca se guarda la edad: solo que se aceptó y
   la versión de los textos. Con cuenta, también en los datos del usuario, para no preguntarlo en cada dispositivo. */
const TERMS_V = '2026-11-29', MIN_AGE = 14, GATE = 'nibble.gate', AGE_MIN = 6, AGE_MAX = 99;
const gateUser = () => !!(Store.user && Store.user.user_metadata && Store.user.user_metadata.terms_v === TERMS_V);
function gateSave() {
  const rec = { v: TERMS_V, at: new Date().toISOString() };
  try { localStorage.setItem(GATE, JSON.stringify(rec)); } catch (e) { /* sin almacenamiento: se volverá a preguntar */ }
  if (Store.user && Store.client && !gateUser()) Store.client.auth.updateUser({ data: { terms_v: TERMS_V, terms_at: rec.at, age_ok: true } }).then(() => {}, () => {});
}
function gateOk() {
  let g = null; try { g = JSON.parse(localStorage.getItem(GATE) || 'null'); } catch (e) { /* */ }
  if (g && g.v === TERMS_V) { if (Store.user && !gateUser()) gateSave(); return true; }
  if (gateUser()) { gateSave(); return true; }
  return false;
}
// Rango de "jugador" según la edad: solo decoración.
const gateRank = a => (a < MIN_AGE ? 'gate.locked' : a < 18 ? 'gate.r1' : a < 30 ? 'gate.r2' : a < 60 ? 'gate.r3' : 'gate.r4');
function ageGate() {
  return new Promise(resolve => {
    const el = document.createElement('div'), link = (h, k) => `<a href="${h}" target="_blank" rel="noopener">${t(k)}</a>`;
    el.className = 'gate'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'gateT');
    el.innerHTML = `<div class="gate-card">
      <div class="gate-kibi" id="gateKibi">${kibi('idle', 128)}</div>
      <p class="eyebrow">${t('gate.eyebrow')}</p><h1 id="gateT">${t('gate.title')}</h1>
      <div class="gate-num" aria-hidden="true"><b id="gateN">?</b><span id="gateRank">${t('gate.move')}</span></div>
      <input type="range" id="gateAge" min="${AGE_MIN}" max="${AGE_MAX}" step="1" value="${AGE_MIN}" aria-label="${t('gate.title')}">
      <div class="gate-ticks" aria-hidden="true"><span>${AGE_MIN}</span><span class="min" style="--at:${(MIN_AGE - AGE_MIN) / (AGE_MAX - AGE_MIN)}">${MIN_AGE}</span><span>${AGE_MAX}</span></div>
      <p class="gate-msg" id="gateMsg" role="status"></p>
      <label class="gate-terms"><input type="checkbox" id="gateTerms"><span>${t('gate.accept', { t: link('terminos.html', 'gate.terms'), p: link('privacidad.html', 'gate.privacy') })}</span></label>
      <button class="btn primary big block" id="gateGo" type="button" disabled>${t('gate.go')}</button>
      <p class="note">${t('gate.note', { n: MIN_AGE })}</p></div>`;
    document.body.appendChild(el);
    const r = el.querySelector('#gateAge'), box = el.querySelector('#gateTerms'), go = el.querySelector('#gateGo');
    let moved = false, mood = 'idle';
    const upd = () => {
      const a = +r.value, ok = a >= MIN_AGE;
      el.style.setProperty('--p', ((a - AGE_MIN) / (AGE_MAX - AGE_MIN) * 100) + '%');
      r.setAttribute('aria-valuetext', t('gate.years', { n: a }));
      el.querySelector('#gateN').textContent = moved ? a : '?';
      el.querySelector('#gateRank').textContent = moved ? t(gateRank(a)) : t('gate.move');
      el.querySelector('#gateMsg').textContent = moved && !ok ? t('gate.under', { n: MIN_AGE }) : '';
      el.classList.toggle('under', moved && !ok);
      el.classList.toggle('ok', moved && ok);
      const m = !moved ? 'idle' : ok ? 'happy' : 'sad';
      if (m !== mood) { mood = m; el.querySelector('#gateKibi').innerHTML = kibi(m, 128); }
      go.disabled = !(moved && ok && box.checked);
    };
    r.addEventListener('input', () => { moved = true; upd(); });
    box.addEventListener('change', upd);
    go.addEventListener('click', () => { if (go.disabled) return; gateSave(); el.remove(); resolve(); });
    upd(); r.focus();
  });
}
async function enterApp() {
  UN = undefined; LG = { st: 'idle' }; // puede ser otra cuenta que la de antes
  if (!gateOk()) await ageGate();
  S = Store.state;
  if (!S.locale) S.locale = detectLocale();
  if (!COURSES.includes(S.course)) S.course = 'python';
  await Promise.all([useLocale(S.locale), loadPractice()]);
  $('#auth').hidden = true; $('#landing').hidden = true; $('#shell').hidden = false; $('#bottomnav').hidden = false;
  $('#main').innerHTML = `<div class="wrap"><p class="notice">${t('content.loading')}</p></div>`;
  await loadCurrent();
  if (checkAch(1).length) Store.save();
  route = parseHash();
  render();
  if (route.v === 'map' && currentIndex(S.course) > 0) setTimeout(scrollToCurrent, 100);
  if (!S.onboarded && !S.stats.lessons && CUR.data) setTimeout(() => { if ($('#modal').hidden && !L) openOnboard(); }, 250);
  setTimeout(checkUsername, 600);
  setTimeout(loadAwards, 1500);
}
function updateBar() {
  if ($('#updbar')) return;
  const el = document.createElement('div'); el.id = 'updbar'; el.className = 'updbar'; el.setAttribute('role', 'status');
  el.innerHTML = `<span>${t('upd.msg')}</span><button class="btn small primary">${t('upd.btn')}</button>`;
  el.querySelector('button').onclick = () => location.reload();
  document.body.appendChild(el);
}
async function boot() {
  const loc = detectLocale(); await useLocale(loc);
  const skip = document.querySelector('.skip'); if (skip) skip.textContent = t('a11y.skip');
  if ('serviceWorker' in navigator && window.isSecureContext) {
    // Una versión nueva toma el control al instalarse: se avisa para recargar (no la primera vez, cuando no había ninguna).
    const had = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) updateBar(); });
    navigator.serviceWorker.register('sw.js').catch(() => { /* sin modo sin conexión */ });
  }
  if (WIDE.addEventListener) WIDE.addEventListener('change', () => { if (!$('#shell').hidden) render(); });
  const net = () => { const tb = $('#topbar'); if (tb && tb.innerHTML) tb.innerHTML = topbarHTML(); };
  addEventListener('online', net); addEventListener('offline', net);
  Store.on(ev => {
    if (ev === 'sync') document.querySelectorAll('[data-sync]').forEach(el => { el.outerHTML = syncHTML(); });
    if (ev === 'recovery') pwModal();
    if (ev === 'signedout' && !$('#shell').hidden) { S = Store.state; LG = { st: 'idle' }; showAuth(); }
  });
  const r = await Store.init();
  S = Store.state;
  // Vuelta de Google o de un enlace de correo: muestra el error si lo hay y quita los datos de la URL.
  const back = new URLSearchParams(location.hash.replace(/^#/, '') + '&' + location.search.slice(1));
  if (back.get('error_description')) authMsg = `<p class="msg err">${esc(t('auth.err.generic', { m: back.get('error_description') }))}</p>`;
  if (/(access_token|refresh_token|error_description|code)=/.test(location.hash + location.search)) history.replaceState(null, '', location.pathname);
  if (location.hash === '#inicio' || (!seenLanding() && !Store.user && !S.stats.lessons)) { await useLocale(S.locale || loc); showLanding(); return; }
  if (r.needsAuth) { await useLocale(Store.state.locale || loc); showAuth(); return; }
  await enterApp();
}

/* ---------- eventos ---------- */
document.addEventListener('click', async e => {
  const b = e.target.closest('button');
  if (!b) {
    if (e.target.id === 'modal') { closeModal(); return; }
    let changed = false;
    if (statOpen && !e.target.closest('.statpop')) { statOpen = null; changed = true; }
    if (menuOpen && !e.target.closest('.dropwrap')) { menuOpen = false; changed = true; }
    if (changed) render();
    return;
  }
  const d = b.dataset;
  if (d.go !== undefined) { closeModal(); go(d.go); return; }
  if (d.course) {
    if (WIP.has(d.course) && !d.wipok && d.course !== S.course) { menuOpen = false; wipModal(d.course, !!d.open); return; }
    closeModal(); await switchCourse(d.course, !!d.open); return;
  }
  if (d.locale) { await setLocale(d.locale); return; }
  if (d.stat) { statOpen = statOpen === d.stat ? null : d.stat; menuOpen = false; renderChrome(); return; }
  if (statOpen && !b.closest('.statpop')) { statOpen = null; renderChrome(); }
  if (d.start) { startNode(d.start); return; }
  if (d.jump !== undefined) { jumpModal(+d.jump); return; }
  if (d.test !== undefined) { startTest(+d.test); return; }
  if (d.themeSet) { S.theme = d.themeSet; Store.save(); render(); return; }
  if (d.goal) { S.goal = +d.goal; Store.save(); render(); return; }
  if (d.font) { S.font = d.font; Store.save(); render(); return; }
  if (d.outfit) { wearOutfit(d.outfit); return; }
  if (d.codetheme) { if (codeThemeOpen(d.codetheme)) { S.codeTheme = d.codetheme; Store.save(); render(); } return; }
  if (d.obgoal) { ob.goal = +d.obgoal; openOnboard(`[data-obgoal="${d.obgoal}"]`); return; }
  if (d.oblevel !== undefined) { ob.level = +d.oblevel; openOnboard(`[data-oblevel="${d.oblevel}"]`); return; }
  if (d.ob) { obAction(d.ob); return; }
  if (d.trial !== undefined) { if (trialSel === null) { trialSel = TRIAL.opts[+d.trial]; Store.track('trial', { course: 'python', locale: window.I18N.get() }); sfx(trialSel === TRIAL.ok ? 'ok' : 'bad'); $('#trial').outerHTML = trialHTML(); const f = $('#trial .trial-fb'); f && f.scrollIntoView({ block: 'nearest', behavior: reduceMotion() ? 'auto' : 'smooth' }); } return; }
  if (d.pal !== undefined) { const it = palItems[+d.pal]; closeModal(); it && it.run(); return; }
  if (d.auth) { authMode = d.auth; authMsg = ''; renderAuth(); return; }
  if (d.land) { if (d.land === 'start') Store.track('start', { course: COURSES.includes(d.lc) ? d.lc : null, locale: window.I18N.get() }); await leaveLanding(d.land, d.lc); return; }
  if (d.sugkind) { sug.kind = d.sugkind; sug.msg = $('#sugMsg').value; sug.ctx = $('#sugCtx').checked; render(); return; }
  if (d.act === 'sug-again') { sug.state = ''; render(); return; }
  if (d.copy) {
    const [dd, i] = d.copy.split(':').map(Number), code = dayData(dd).guide[i].code;
    try { await navigator.clipboard.writeText(code); toast(t('day.copied')); } catch (err) { toast(t('day.copyFail')); }
    return;
  }
  if (d.wtab) { wTab = d.wtab; render(); return; }
  if (d.lgreport) { reportModal(d.lgreport, d.name || ''); return; }
  if (d.frremove) { lgAct(() => Store.rpc('friend_remove', { p_code: d.frremove })); return; }
  if (d.frans) { const ok = d.ok === '1'; lgAct(async () => { await Store.rpc('friend_answer', { p_username: d.frans, p_accept: ok }); toast(t(ok ? 'fr.accepted' : 'fr.rejected')); }); return; }
  if (d.sym !== undefined) { if (cm) cm.insert(d.sym); return; }
  if (d.act === 'code-run' || d.act === 'code-check') { runCode(d.act === 'code-check'); return; }
  if (d.act === 'code-reset') { const ex = labEx(); if (cm && ex) { cm.set(ex.start); cmPending = [curLabKey(), ex.start, ex.start]; flushDraft(); $('#draftNote').textContent = ''; cm.focus(); } return; }
  if (d.bugline !== undefined && L) { pickBugLine(+d.bugline); return; }
  if (d.opt !== undefined && L) { selectOpt(+d.opt); return; }
  if (d.bank !== undefined && L && L.phase === 'answer') { const ex = L.queue[0], bb = ex.bank.find(x => x.id === +d.bank); if (bb && !bb.used) { bb.used = true; ex.picked.push(bb.id); renderOrder(); } return; }
  if (d.pick !== undefined && L && L.phase === 'answer') { const ex = L.queue[0], id = +d.pick; ex.picked = ex.picked.filter(x => x !== id); ex.bank.find(x => x.id === id).used = false; renderOrder(); return; }
  switch (d.act) {
    case 'coursemenu': menuOpen = !menuOpen; renderChrome(); break;
    case 'palette': openPalette(); break;
    case 'extra': startExtra(); break;
    case 'download': downloadCourse(); break;
    case 'data-export': b.disabled = true; try { await exportMyData(); } catch (err) { toast(t('data.err')); } b.disabled = false; break;
    case 'del-open': deleteModal(); break;
    case 'del-yes': {
      if (($('#delIn') || {}).value.trim().toUpperCase() !== t('del.word')) break;
      b.disabled = true;
      try { await Store.deleteAccount(); closeModal(); S = Store.state; LG = { st: 'idle' }; toast(t('del.done')); showAuth(); }
      catch (err) { b.disabled = false; toast(t('del.err')); }
      break;
    }
    case 'lg-retry': LG = { st: 'idle' }; render(); break;
    case 'lg-join': lgAct(() => Store.rpc('league_set', { p_public: true })); break;
    case 'lg-leave': lgAct(() => Store.rpc('league_set', { p_public: false })); break;
    case 'lg-name': {
      const v = ($('#lgName') || {}).value.trim();
      if (!/^[A-Za-z0-9ÁÉÍÓÚÜÑÇÀÈÌÒÙáéíóúüñçàèìòù_-]{3,20}$/.test(v)) { toast(t('lg.nameBad')); break; }
      lgAct(async () => { await Store.rpc('league_set', { p_name: v }); toast(t('lg.saved')); });
      break;
    }
    case 'fr-copy': try { await navigator.clipboard.writeText(LG.me.invite_code); toast(t('fr.copied')); } catch (err) { toast(t('day.copyFail')); } break;
    case 'fr-add': {
      const raw = ($('#frCode') || {}).value.trim(), u = raw.replace(/^@/, '').toLowerCase();
      const ask = async () => { const r = await Store.rpc('friend_request', { p_username: u }); toast(t(r === 'friends' ? 'fr.nowFriends' : 'fr.sent', { u })); };
      if (!raw.startsWith('@') && /^[A-Za-z0-9]{8}$/.test(raw)) {
        lgAct(async () => {
          try { toast(t('fr.added', { n: await Store.rpc('friend_add', { p_code: raw.toUpperCase() }) })); }
          catch (err) { if (err.message !== 'code') throw err; await ask(); }
        });
      } else if (UN_RE.test(u)) lgAct(ask);
      else toast(t('fr.nouser'));
      break;
    }
    case 'un-edit': usernameModal(false); break;
    case 'un-save': {
      const v = ($('#unIn') || {}).value || '', msg = $('#unMsg');
      if (!UN_RE.test(v)) break;
      try { UN = await Store.rpc('user_set', { p_username: v }); }
      catch (err) { if (msg) { msg.textContent = t({ taken: 'un.taken', wait: 'un.wait', offline: 'lg.offline' }[err.message] || 'un.bad'); msg.classList.add('bad'); } break; }
      closeModal(true); toast(t('un.saved', { u: UN })); LG = { st: 'idle' }; render();
      break;
    }
    case 'lg-rep': closeModal(); lgAct(async () => { await Store.rpc('league_report', { p_ref: d.ref, p_kind: d.kind }); toast(t('lg.reported')); }); break;
    case 'repaso': startRepaso(); break;
    case 'daily': startDaily(); break;
    case 'buy': {
      const id = d.id, r = OUTFITS.find(x => x[0] === id);
      if (r && isShop(r) && P.buy(S, id, SHOP_PRICES)) {
        S.outfit = Object.assign({}, wearing(), { [r[1]]: id }); wTab = r[1]; Store.save(); closeModal(); render();
        toast(t('shop.bought', { o: t('outfit.' + id) })); sfx('win');
      }
      break;
    }
    case 'poke': pokeAt(b); break;
    case 'wip-poke': { const k = b.querySelector('.kibi'); if (k) bounce(k); sfx('ok'); b.dataset.n = (+b.dataset.n || 0) + 1; if (+b.dataset.n >= 3) eggUnlock('egg_wip'); break; }
    case 'hint': { const ex = labEx(), key = curLabKey(); if (!ex) break; hintLv[key] = Math.max(hintLv[key] || 0, S.wsSol[key] ? 3 : 0) + 1; if (hintLv[key] >= 3) { S.wsSol[key] = 1; Store.save(); } $('#hints').innerHTML = hintsHTML(ex, key); break; }
    case 'poke-land': { const all = {}; SLOTS.forEach(sl => { const o = OUTFITS.filter(r => r[1] === sl); all[sl] = Math.random() < .6 ? o[Math.floor(Math.random() * o.length)][0] : null; }); b.innerHTML = kibi('happy', 132, 'float', all); sfx('ok'); break; }
    case 'outfit-random': randomOutfit(); break;
    case 'outfit-clear': S.outfit = {}; Store.save(); render(); break;
    case 'hearts': heartsModal(); break;
    case 'close': closeModal(); break;
    case 'check': check(false); break;
    case 'skip': check(true); break;
    case 'next': next(); break;
    case 'end': closeLesson(); break;
    case 'quit': quitLesson(); break;
    case 'quit-yes': closeModal(); closeLesson(); break;
    case 'sound': S.sound = !S.sound; Store.save(); render(); break;
    case 'motion': S.motion = S.motion === 'reduce' ? '' : 'reduce'; Store.save(); render(); break;
    case 'onboard': ob = null; openOnboard(); break;
    case 'reset': confirmReset = true; render(); break;
    case 'reset-cancel': confirmReset = false; render(); break;
    case 'reset-yes': confirmReset = false; Store.reset(); S = Store.state; go('map'); break;
    case 'signout': await doSignOut(); break;
    case 'signout-all': b.disabled = true; try { await Store.signOut('global'); S = Store.state; showAuth(); } catch (err) { b.disabled = false; toast(t('sync.err')); } break;
    case 'google': b.disabled = true; try { await Store.signInGoogle(); } catch (err) { authMsg = `<p class="msg err">${esc(authError(err))}</p>`; renderAuth(); } break;
  }
});
// El temario de cada curso en la portada se carga al abrir su desplegable (toggle no burbujea: se escucha en captura).
document.addEventListener('toggle', e => { if (e.target.matches && e.target.matches('details[data-syl]') && e.target.open) fillSyllabus(e.target); }, true);
document.addEventListener('submit', e => { if (e.target.id === 'sugForm') { e.preventDefault(); if (sug.state !== 'sending') sendSuggestion(); } });
document.addEventListener('input', e => {
  if (e.target.id === 'sugCtx') sug.ctx = e.target.checked;
  if (e.target.id === 'sugMsg') { sug.msg = e.target.value; $('#sugCount').textContent = `${e.target.value.length}/${SUG_MAX}`; } });
document.addEventListener('keydown', e => {
  if (/^\d$/.test(e.key) && !/INPUT|TEXTAREA/.test(document.activeElement.tagName) && !document.activeElement.isContentEditable && !$('#shell').hidden) {
    eggKeys = (eggKeys + e.key).slice(-4); if (eggKeys === '1987') { eggKeys = ''; eggUnlock('egg_87'); }
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && !L && !$('#shell').hidden) { e.preventDefault(); openPalette(); return; }
  if (e.key === '/' && !L && $('#modal').hidden && !$('#shell').hidden && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); openPalette(); return; }
  if (e.key === 'Tab') { trapTab(e); return; }
  if (e.key === 'Escape') {
    if (!$('#modal').hidden) { closeModal(); return; }
    if (L) { quitLesson(); return; }
    if (openPop || menuOpen || statOpen) { const st = statOpen; openPop = null; menuOpen = false; statOpen = null; render(); if (st) { const b = document.querySelector(`[data-stat="${st}"]`); b && b.focus(); } }
    return;
  }
  if (!L || !$('#modal').hidden) return;
  if (e.key === 'Enter') { const btn = $('#checkBtn'); if (!btn || btn.disabled || document.activeElement === btn) return; e.preventDefault(); btn.click(); return; }
  if (L.phase === 'answer' && /^[1-9]$/.test(e.key) && document.activeElement.tagName !== 'INPUT') { const ex = L.queue[0]; if (ex.opts && (ex.t !== 'bug' || ex.found)) selectOpt(+e.key - 1); }
});
// La barra de símbolos no se lleva el foco: el editor lo conserva y el teclado del móvil no se cierra.
for (const ev of ['pointerdown', 'mousedown']) document.addEventListener(ev, e => { if (e.target.closest('.symbar button')) e.preventDefault(); });
window.addEventListener('hashchange', () => {
  if (location.hash === '#inicio') { if (L) closeLesson(); closeModal(); showLanding(); return; }
  if (!$('#shell').hidden && CUR) onRoute();
});
setInterval(() => {
  if ($('#shell').hidden) return;
  const g = regen();
  if (g > 0) {
    Store.save();
    if (L) { const hh = $('#lsHearts'); if (hh) { hh.querySelector('b').textContent = S.hearts; hh.classList.remove('gain'); void hh.offsetWidth; hh.classList.add('gain'); } }
    else { renderChrome(); document.querySelectorAll('.stat.heart').forEach(s => s.classList.add('bump')); }
    if (!$('#modal').hidden && $('#modal .hmeter')) heartsModal();
  }
  document.querySelectorAll('[data-timer]').forEach(el => { el.textContent = timerText(); });
  document.querySelectorAll('[data-shoptimer]').forEach(el => { el.textContent = t('shop.rotates', { t: fmtHM(msToMidnight()) }); });
  if (APP_HOUR < 6 && new Date().getHours() === 6 && S && !S.ach.egg_six && !$('#shell').hidden) eggUnlock('egg_six');
}, 1000);

// Pruebas (?e2e=1): lo que la app hace al entrar con cuenta, para lanzarlo con un servidor simulado.
if (E2E) window.__e2e = { checkUsername, loadAwards };

boot();
})();
