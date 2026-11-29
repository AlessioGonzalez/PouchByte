/* Marco de la app: bienvenida, sugerencias, render principal, modales, paleta de comandos y cambio de curso o idioma. */
'use strict';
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
