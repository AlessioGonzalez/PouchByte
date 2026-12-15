/* Eventos de la página (clics, teclado, rutas) y arranque. Va el último: todo lo demás ya está definido. */
'use strict';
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
  if (d.go === 'taller' && !route.ws) { wsDay = Number(d.wsday || 0); wsFilter = 'all'; }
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
  if (d.wtab) { wardrobeTab(d.wtab); render(); document.querySelector('[data-wtab][aria-selected="true"]')?.focus({ preventScroll: true }); return; }
  if (d.wpage) { refreshWardrobe(+d.wpage); return; }
  if (d.reveal) { closeModal(); wearOutfit(d.reveal); return; }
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
      if (!raw.startsWith('@') && /^[A-Za-z0-9]{8,16}$/.test(raw)) {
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
        S.outfit = Object.assign({}, wearing(), { [r[1]]: id }); wardrobeTab(r[1], id); Store.save(); closeModal(); render(); focusWardrobeItem(id);
        toast(t('shop.bought', { o: t('outfit.' + id) })); sfx('win');
      }
      break;
    }
    case 'poke': pokeAt(b); break;
    case 'wip-poke': { const k = b.querySelector('.kibi'); if (k) bounce(k); sfx('ok'); b.dataset.n = (+b.dataset.n || 0) + 1; if (+b.dataset.n >= 3) eggUnlock('egg_wip'); break; }
    case 'ws-filter': filterProjects(d.filter); break;
    case 'hint': { const ex = labEx(), key = curLabKey(); if (!ex) break; hintLv[key] = Math.max(hintLv[key] || 0, S.wsSol[key] ? 3 : 0) + 1; if (hintLv[key] >= 3) { S.wsSol[key] = 1; Store.save(); } $('#hints').innerHTML = hintsHTML(ex, key); break; }
    case 'poke-land': { const all = {}; SLOTS.forEach(sl => { const o = OUTFITS.filter(r => r[1] === sl && !isEgg(r[2])); all[sl] = Math.random() < .6 ? o[Math.floor(Math.random() * o.length)][0] : null; }); b.innerHTML = kibi('happy', 132, 'float', all); sfx('ok'); break; }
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
document.addEventListener('input', e => { if (e.target.id === 'wSearch') refreshWardrobe(); });
document.addEventListener('change', e => { if (e.target.id === 'wFilter') refreshWardrobe(); });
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

// Actualiza el armario y los proyectos sin interrumpir una lección ni el editor.
function syncCollection() {
  if (!Store.user || !Store.client || Store.desktop || !navigator.onLine || document.hidden ||
      $('#shell').hidden || !['kibi', 'workshop'].includes(route?.v) || !$('#modal').hidden || L || cm) return;
  Store.pull('refresh').catch(() => Store.setSync('err'));
}
window.addEventListener('focus', syncCollection);
window.addEventListener('hashchange', syncCollection);
document.addEventListener('visibilitychange', syncCollection);
setInterval(syncCollection, 60000);

// Pruebas (?e2e=1): lo que la app hace al entrar con cuenta, para lanzarlo con un servidor simulado.
if (E2E) window.__e2e = { checkUsername, loadAwards };

boot();
