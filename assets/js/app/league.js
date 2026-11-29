/* Liga semanal, amigos, @usuario y trofeos. */
'use strict';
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
