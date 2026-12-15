/* Proyectos de Kibi. Conservamos las rutas y claves del taller para recuperar el progreso. */
'use strict';
const WS_SEEDS = 5, WS_XP = 15;
const WSD = () => window.NibbleWorkshop;
const wsReady = () => !!(WSD() && WSD().text && WSD().text.es && WSD().projectsReady);
let wsLoad = null;
function loadWorkshop() {
  if (wsReady()) return Promise.resolve();
  return wsLoad || (wsLoad = Promise.all(['code-1', 'code-2', 'text'].map(f => loadScript(`content/workshop/${f}.js?v=${VERSION}`))).then(() => loadScript(`content/workshop/projects.js?v=${VERSION}`)).catch(e => { wsLoad = null; throw e; }));
}
const wsList = () => WSD().workshops.filter(w => !w.courses || w.courses.includes(S.course)).sort((a, b) => a.day - b.day);
const wt = (k, v) => { const T = WSD().text, s = (T[S.locale] || T.es)[k] || T.es[k] || k; return v ? s.replace(/\{(\w+)\}/g, (m, x) => (x in v ? v[x] : m)) : s; };
function wsFind(pid) { for (const w of wsList()) for (const p of w.projects) if (p.id === pid) return { w, p }; return null; }
const wsKey = (c, pid, s) => `${c}:ws:${pid}` + (s === undefined ? '' : ':' + s);
const wsOpen = (c, w) => dayUnlocked(c, w.day - 1);
// Proyectos terminados del curso (sin cargar los datos: basta con el estado).
const wsDoneCount = c => Object.keys(S.ws || {}).filter(k => k.startsWith(c + ':ws:') && k.split(':').length === 3).length;
const WS_TOTAL = 20;
const wsMilestone = (c, day) => [1, 3, 5, 6, 7, 8, 10, 14, 21, 30, ...({ python: [18, 23], javascript: [18, 22], java: [19, 23], cpp: [16, 24] })[c]].includes(day);
const WS_FIRST = { python: 'name = input()', javascript: 'const name = prompt();', java: 'String name = sc.nextLine();', cpp: 'std::string name;\n    std::getline(std::cin, name);' };
const WS_START = {
  python: c => `# ${c}\n`,
  javascript: c => `// ${c}\n`,
  java: c => `import java.util.Scanner;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        // ${c}\n    }\n}\n`,
  cpp: c => `#include <iostream>\n#include <string>\n\nint main() {\n    // ${c}\n    return 0;\n}\n`,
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
  const f = wsFind(pid); if (!f || !f.p.steps[s] || (s && !S.ws[wsKey(S.course, pid, s - 1)] && !S.ws[wsKey(S.course, pid, s)])) return null;
  const c = S.course, st = f.p.steps[s], prev = s ? f.p.steps[s - 1].sol[c] : '';
  const starter = WS_START[c](t('gen.run.start'));
  const first = pid === 'badge' ? starter.replace(c === 'python' ? '# ' : '// ', WS_FIRST[c] + (c === 'java' || c === 'cpp' ? '\n    // ' : c === 'python' ? '\n# ' : '\n// ')) : starter;
  const start = s === 0 ? first : (S.ws[wsKey(c, pid, s - 1)] && P.draft(S, wsKey(c, pid, s - 1))) || prev + '\n';
  return { q: wt(`s.${pid}.${s}`), start, input: st.tests[0].in.trimEnd(), tests: st.tests, sol: st.sol[c], idea: wt(`s.${pid}.${s}.i`), key: keyLine(st.sol[c], prev), e: '', f, s };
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
const wsPieceCount = c => PIECES.filter(([id]) => S.ws[wsKey(c, id)]).length;
function shopSVG(c, cls = '') {
  const on = id => !!S.ws[wsKey(c, id)];
  return `<svg class="shop ${cls}" viewBox="0 0 320 200" role="img" aria-label="${t('ws.pieces', { n: wsPieceCount(c), m: PIECES.length })}">
    <rect x="0" y="0" width="320" height="172" rx="14" fill="var(--shop-wall)"/><rect x="0" y="168" width="320" height="32" rx="6" fill="var(--shop-floor)"/>
    ${PIECES.map(([id, , g]) => `<g class="pc ${on(id) ? 'on' : 'off'}">${g}</g>`).join('')}</svg>`;
}
const pieceIcon = pid => { const pc = PIECES.find(p => p[0] === pid); return pc ? `<svg class="pieceic" viewBox="${pc[1]}" aria-hidden="true">${pc[2]}</svg>` : ''; };
const wsCardHTML = c => `<button class="task" data-go="taller"><span class="tico">${I.code}</span><span><b>${t('ws.title')}</b><small>${t('ws.cardDesc', { n: wsDoneCount(c), m: WS_TOTAL })}</small></span>${I.right}</button>`;

const wsFilters = ['all', 'open', 'active', 'done', 'shop'];
let wsFilter = 'all', wsDay = 0;
function filterProjects(filter) {
  if (!wsFilters.includes(filter)) return;
  wsFilter = filter;
  wsDay = 0;
  render();
  const button = $(`[data-act="ws-filter"][data-filter="${filter}"]`);
  if (button) button.focus({ preventScroll: true });
}

function renderWorkshop() {
  if (!wsReady()) {
    loadWorkshop().then(() => { if (route.v === 'workshop' || route.ws) render(); }, () => { const m = $('#wsMsg'); if (m) m.textContent = t('ws.loadError'); });
    return `<div class="page"><p class="note" id="wsMsg">${t('ws.loading')}</p></div>`;
  }
  const c = S.course, done = wsDoneCount(c);
  const projects = wsList().flatMap(w => w.projects.map(p => {
    const steps = p.steps.map((_, i) => !!S.ws[wsKey(c, p.id, i)]);
    const n = steps.filter(Boolean).length, all = n === steps.length;
    return { w, p, steps, n, all, open: wsOpen(c, w), shop: !w.courses };
  }));
  if (wsDay && !projects.some(item => item.w.day === wsDay)) wsDay = 0;
  const shown = wsDay ? projects.filter(item => item.w.day === wsDay) : projects.filter(item => ({
    all: true, open: item.open && !item.all, active: item.n > 0 && !item.all,
    done: item.all, shop: item.shop,
  })[wsFilter]);
  const pieces = wsPieceCount(c);
  const shop = `<section class="ws-shop"><div class="shopwrap">${shopSVG(c)}<div class="shop-kibi">${pokeKibi(pieces === PIECES.length ? 'happy' : 'idle', 80)}</div></div>
    <div><h2>${t('ws.shopTitle')}</h2><p>${t('ws.shopDesc')}</p><b class="mono">${t('ws.pieces', { n: pieces, m: PIECES.length })}</b></div></section>`;
  let h = `<div class="page wspage"><header class="wshead"><div><p class="eyebrow">${META[c].name} · ${t('ws.cardDesc', { n: done, m: WS_TOTAL })}</p>
    <h1>${t('ws.title')}</h1><p class="lead">${t('ws.lead')}</p></div>${pokeKibi(done === WS_TOTAL ? 'happy' : 'idle', 104)}</header>
    <div class="wsfilters" role="group" aria-label="${t('ws.title')}">${wsFilters.map(key => `<button type="button" data-act="ws-filter" data-filter="${key}" aria-pressed="${!wsDay && wsFilter === key}">${t('ws.filter.' + key)}</button>`).join('')}</div>
    ${wsDay ? `<p class="eyebrow">${t('day.n', { d: wsDay })} · ${esc(dayTitle(wsDay - 1))}</p>` : ''}
    ${wsFilter === 'shop' ? shop : ''}
    <div class="wsgrid">`;
  for (const { w, p, steps, n, all, open, shop: isShop } of shown) {
    const title = esc(wt('p.' + p.id)), action = t(all ? 'ws.again' : n ? 'ws.continue' : 'ws.start');
    h += `<article class="wsproj${all ? ' done' : ''}${open ? '' : ' locked'}" data-project="${p.id}">
      <div class="wsmeta">${open ? '' : I.lock}${t(open ? 'ws.dayN' : 'ws.lockedDay', { d: w.day })} · ${esc(wt('w.' + w.id))}</div>
      <div class="wsp-top">${isShop ? pieceIcon(p.id) : `<span class="wsicon">${I[w.icon]}</span>`}<div><h2>${title}</h2><p>${esc(wt('p.' + p.id + '.d'))}</p></div></div>
      <div class="wsp-foot"><span class="steps" role="img" aria-label="${t('ws.stepsDone', { n, m: steps.length })}">${steps.map(x => `<i class="${x ? 'on' : ''}"></i>`).join('')}${n}/${steps.length}</span>
      ${open ? `<button class="btn small ${all ? 'ghost' : 'primary'}" data-go="taller-${p.id}-${all ? 1 : steps.indexOf(false) + 1}" aria-label="${action} · ${title}">${action}${all ? I.check : I.right}</button>` : `<button class="btn small ghost" data-go="${dayHash(w.day - 1, 'guide')}">${I.book}${t('day.guide')} · ${w.day}</button>`}</div></article>`;
  }
  return h + `</div>${!shown.length ? `<p class="note" role="status">${t('ws.empty.' + wsFilter)}</p>` : ''}
    ${!wsDay && wsFilter === 'all' ? shop : ''}
    ${awards().length ? `<section class="wsshelf"><h2>${t('tr.title')}</h2>${trophyShelf(40)}</section>` : ''}</div>`;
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
      if (wsFilter === 'open' || wsFilter === 'active') wsFilter = 'done';
      // shortcut: el servidor no puede medir el proyecto entero; 60 s fijos (el bonus solo cuenta una vez por proyecto).
      Store.logResult(Object.assign({ mode: 'proyecto', level: null, xp: 0, seconds: 60 }, base));
      msg += `<div class="ws-piece">${pieceIcon(pid) || I.check}<p>${t(f.w.courses ? 'ws.completed' : 'ws.piece')}</p></div>`;
    }
    Store.save(); renderChrome();
  }
  const last = s + 1 >= f.p.steps.length;
  return `<div class="wsdone">${msg}<button class="btn primary" data-go="${last ? 'taller' : `taller-${pid}-${s + 2}`}">${t(last ? 'ws.back' : 'ws.next')}</button></div>`;
}
