/* Cursos y armario de Kibi (tienda de semillas, piezas secretas y de liga). */
'use strict';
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
  const n = OUTFITS.filter(([k]) => outfitOpen(k)).length, lv = S.stats.lessons || 0;
  const nxt = OUTFITS.filter(r => lvOf(r[2]) > lv).sort((a, b) => lvOf(a[2]) - lvOf(b[2]))[0];
  let h = `<div class="page wardrobe"><section class="stage"><div class="stage-kibi">${pokeKibi('idle', 168)}</div>
    <div class="stage-copy"><p class="eyebrow">${t('nav.kibi')}</p><h1>${t('kibi.title')}</h1><p class="lead">${t('kibi.lead')}</p>${bubble(kibiSays())}
    <div class="row"><button class="btn primary" data-act="outfit-random">${I.sparkle}${t('kibi.random')}</button><button class="btn ghost" data-act="outfit-clear">${t('kibi.clear')}</button>
    </div><p class="note">${t('kibi.count', { n, m: OUTFITS.length })}${nxt ? ` · ${t('kibi.next', { o: t('outfit.' + nxt[0]) })}: ${t('kibi.nextIn', { k: lvOf(nxt[2]) - lv })}` : ''}</p></div></section>
  <div class="tabs wtabs" role="tablist">${['shop', ...SLOTS, 'secrets'].map(k => `<button role="tab" aria-selected="${wTab === k}" class="${wTab === k ? 'on' : ''}" data-wtab="${k}">${k === 'shop' ? I.seed + t('shop.tab') : k === 'secrets' ? I.sparkle + t('closet.secrets') : t('kibi.slot.' + k)}</button>`).join('')}</div>`;
  const shop = wTab === 'shop', secret = wTab === 'secrets';
  if (shop) {
    h += `<section class="shop" id="tienda"><div class="shop-h"><h2>${t('shop.title')} · ${wShop.filter(([id]) => S.shop[id]).length}/${wShop.length}</h2><span class="seedpill">${I.seed}${t('shop.balance', { n: seedsLeft() })}</span></div>
    <p class="note">${t('shop.lead')} <span class="mono" data-shoptimer>${t('shop.rotates', { t: fmtHM(msToMidnight()) })}</span></p>`;
  } else {
    h += '<section class="wslot">';
    if (secret) h += `<div class="shop-h"><h2>${t('closet.secrets')} · ${wSecrets.filter(([id]) => outfitOpen(id)).length}/${wSecrets.length}</h2></div><p class="note">${t('closet.lead')}</p>`;
  }
  const filters = shop ? SLOTS : ['mine', 'missing'];
  return h + `<div class="wtools">
    <input type="search" id="wSearch" aria-label="${t('closet.search')}" placeholder="${t('closet.search')}" value="${esc(wQuery)}" maxlength="60">
    <select id="wFilter" aria-label="${t('closet.browse')}">${['all', ...filters].map(key => `<option value="${key}" ${wFilter === key ? 'selected' : ''}>${t((SLOTS.includes(key) ? 'kibi.slot.' : 'closet.') + key)}</option>`).join('')}</select>
    </div><div id="wResults">${wardrobeResults()}</div></section></div>`;
}
const wSecrets = OUTFITS.filter(r => isEgg(r[2])), wShop = OUTFITS.filter(isShop);
const wPageSize = 24;
let wQuery = '', wFilter = 'all', wPage = 0, wFirst = null;
const wFold = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
function wardrobeTab(tab, first = null) {
  wTab = tab; wPage = 0; wQuery = ''; wFilter = 'all'; wFirst = first || wearing()[tab] || null;
}
function wardrobeResults() {
  const shop = wTab === 'shop', q = wFold(wQuery), w = wearing();
  const offer = shop && !q && wFilter === 'all' ? shopToday() : [];
  const matches = OUTFITS.filter(r => {
    const [id, sl, req] = r;
    if (shop) {
      if (!isShop(r) || S.shop[id] || offer.includes(id) || (wFilter !== 'all' && sl !== wFilter)) return false;
    } else {
      if (wTab === 'secrets' ? !isEgg(req) : sl !== wTab || (isShop(r) && !S.shop[id])) return false;
      if (wFilter !== 'all' && outfitOpen(id) !== (wFilter === 'mine')) return false;
    }
    const label = isEgg(req) && !outfitOpen(id) ? secretNumber(r) : t('outfit.' + id);
    return !q || wFold(label).includes(q);
  });
  const rank = ([id]) => shop ? SHOP_PRICES[id] : id === wFirst ? -1 : outfitOpen(id) ? 0 : 1;
  matches.sort((a, b) => rank(a) - rank(b));
  const pages = Math.ceil(matches.length / wPageSize);
  wPage = Math.max(0, Math.min(wPage, pages - 1));
  const start = wPage * wPageSize;
  const saleTile = ([k, sl], daily) => `<button class="wtile ${daily ? 'shoptile forsale' : 'cattile'}" data-outfit="${k}" data-price="${SHOP_PRICES[k]}" aria-pressed="false">${kibi('idle', 76, 'still', { [sl]: k })}<b>${t('outfit.' + k)}</b><small>${I.seed}${t('shop.price', { n: SHOP_PRICES[k] })}</small></button>`;
  let h = offer.length ? `<div class="wgrid daily">${offer.map(id => saleTile(outfitMap.get(id), true)).join('')}</div>` : '';
  if (!matches.length) return h || `<p class="note" role="status">${t(shop && !q && wFilter === 'all' ? 'shop.allOwned' : 'closet.empty')}</p>`;
  const pager = `<div class="wpager"><span class="note" role="status">${start + 1}–${Math.min(start + wPageSize, matches.length)} / ${matches.length}</span>${pages > 1 ? `<button class="btn small ghost" data-wpage="-1" aria-label="${t('closet.prev')}" ${!wPage ? 'disabled' : ''}>←</button><button class="btn small ghost" data-wpage="1" aria-label="${t('closet.next')}" ${wPage === pages - 1 ? 'disabled' : ''}>→</button>` : ''}</div>`;
  h += `<div class="whead">${shop ? `<h3 class="shopcat">${t('closet.browse')}</h3>` : ''}${pager}</div><div class="wgrid">`;
  for (const r of matches.slice(start, start + wPageSize)) {
    if (shop) { h += saleTile(r, false); continue; }
    const [k, sl, a] = r, on = w[sl] === k, op = outfitOpen(k), hid = !op && isEgg(a);
    h += `<button class="wtile ${on ? 'on' : ''} ${op ? '' : 'locked'} ${hid ? 'secret' : ''}" data-outfit="${k}" aria-pressed="${on}">
      ${kibi('idle', 76, 'still', hid ? {} : { [sl]: k })}<b>${hid ? '???' : t('outfit.' + k)}</b><small>${op ? t(on ? 'kibi.wearing' : 'kibi.wear') : I.lock + (hid ? t('closet.clue') + ' ' + secretNumber(r) : esc(reqText(a)))}</small></button>`;
  }
  return h + '</div>' + (pages > 1 ? pager : '');
}
function secretNumber(row) { return '#' + String(wSecrets.indexOf(row) + 1).padStart(2, '0'); }
function refreshWardrobe(delta = 0) {
  const grid = $('#wResults');
  if (!grid) return;
  wQuery = $('#wSearch').value; wFilter = $('#wFilter').value;
  wPage = delta ? wPage + delta : 0;
  grid.innerHTML = wardrobeResults();
  if (delta) {
    grid.querySelector('.whead').scrollIntoView({ block: 'nearest' });
    grid.querySelector('.wtile:not(.shoptile)')?.focus({ preventScroll: true });
  }
}
function wardrobeClue(row) {
  const [id, slot, req] = row, answers = KBX.puzzles[req];
  openModal(`<div class="center"><h2>${t('closet.clue')} ${secretNumber(row)} · ${t('kibi.slot.' + slot)}</h2>
    <p>${t('clue.' + req)}</p></div>
    <form id="wRiddle">${answers ? `<label class="field">${t('closet.answer')}<input autocomplete="off" maxlength="64" required></label><p class="note" role="status"></p>` : ''}
    <div class="acts">${answers ? `<button type="submit" class="btn primary">${t('closet.check')}</button>` : ''}<button type="button" class="btn ghost" data-act="close">${t('common.close')}</button></div></form>`);
  if (!answers) return;
  const form = $('#wRiddle'), input = form.querySelector('input');
  form.onsubmit = e => {
    e.preventDefault();
    if (!answers.includes(wFold(input.value).replace(/[\s’'.:–-]/g, ''))) {
      form.querySelector('[role="status"]').textContent = t('closet.retry');
      input.select(); return;
    }
    closeModal();
    wardrobeTab(wTab, id);
    eggUnlock(req, id);
    focusWardrobeItem(id);
    openModal(`<div class="center">${kibi('happy', 128, 'still', { [slot]: id })}<h2>${t('outfit.' + id)}</h2></div>
      <div class="acts"><button class="btn primary" data-reveal="${id}">${t('kibi.wear')}</button><button class="btn ghost" data-act="close">${t('common.close')}</button></div>`);
  };
}
function focusWardrobeItem(id) {
  const tile = document.querySelector('[data-outfit="' + id + '"]');
  tile?.focus({ preventScroll: true });
  tile?.scrollIntoView({ block: 'nearest' });
}
// Ponerse o quitarse una pieza. Bloqueada: dice qué logro la trae.
function wearOutfit(id) {
  const r = outfitMap.get(id); if (!r) return;
  if (isShop(r) && !S.shop[id]) { buyModal(id); return; }
  if (!outfitOpen(id)) {
    const a = r[2];
    if (isEgg(a)) { wardrobeClue(r); return; }
    toast(lvOf(a) ? t('kibi.lockedLv', { n: lvOf(a), k: lvOf(a) - (S.stats.lessons || 0) }) : stOf(a) ? t('kibi.lockedSt', { n: stOf(a), k: S.maxStreak || 0 })
      : lgtOf(a) >= 0 ? t('kibi.lockedLg', { l: tierName(lgtOf(a)) }) : t('kibi.locked', { a: t('ach.' + a), d: t('ach.' + a + '.d') }));
    return;
  }
  const o = Object.assign({}, wearing()); o[r[1]] = o[r[1]] === id ? null : id;
  S.outfit = o; Store.save(); render();
  focusWardrobeItem(id);
  const k = document.querySelector('.stage .kibi'); if (k) bounce(k);
}
// Comprar un disfraz de la tienda: vista previa, precio y lo que queda.
function buyModal(id) {
  const r = outfitMap.get(id), price = SHOP_PRICES[id], left = seedsLeft(), short = price - left;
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
