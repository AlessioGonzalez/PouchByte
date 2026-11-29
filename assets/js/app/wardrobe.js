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
  h += offer.length ? `<div class="wgrid daily">${offer.map(k => { const sl = OUTFITS.find(r => r[0] === k)[1];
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
