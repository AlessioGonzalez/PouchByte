/* Piezas comunes: barra superior, menú lateral, barra de hoy, insignias y contadores. */
'use strict';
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
  const meta = document.querySelector('meta[name="theme-color"]'); if (meta) meta.content = dark ? '#0B0B0D' : '#F6F6F4'; // los fondos --bg del bloque Nibble 5 de app.css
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
    ['workshop', t('nav.workshop'), I.code, '#taller', 'var(--heart)'],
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
    <div class="tasks">${dailyCardHTML()}${repasoCardHTML()}${wsCardHTML(S.course)}${appCardHTML()}</div></section>`;
}
// El curso web dura 30 días; la app de escritorio lo amplía (Rust, 120 días). En la propia app no se anuncia.
const IN_DESKTOP = !!window.__TAURI__;
const appCardHTML = () => (IN_DESKTOP ? '' : `<a class="task appcard" href="index.html#app-o-web"><span class="tico">${I.download}</span><span><b>${t('app.cardTitle')}</b><small>${t('app.cardDesc')}</small></span>${I.right}</a>`);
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
