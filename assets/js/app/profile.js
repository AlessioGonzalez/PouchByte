/* Perfil: progreso, estadísticas, logros, ajustes y descarga sin conexión. */
'use strict';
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
    const own = [`content/${S.course}/${S.locale}.js?v=${VERSION}`, ...['code-1', 'code-2', 'text', 'projects'].map(f => `content/workshop/${f}.js?v=${VERSION}`)];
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
  if (!Store.user && Store.configured) {
    h += `<div class="plist"><div class="prow"><span class="medal">${I.user}</span><div><b>${t('profile.localTitle')}</b><p>${t('profile.localMode')}</p></div><button class="btn small primary" data-land="signin">${t('auth.signin')}</button></div></div>`;
  }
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
