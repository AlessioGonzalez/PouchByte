/* Vistas para aprender: el mapa del curso, el día (guía y niveles) y el editor de programas. */
'use strict';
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
    <div class="row">${all && !IN_DESKTOP ? `<a class="btn" href="index.html#app-o-web">${t('app.cardLink')}</a>` : ''}<button class="btn primary" data-go="${dayHash(cd)}">${I.play}${dn ? t('map.continue', { d: cd + 1 }) : t('map.start')}</button><small class="mono">${t('map.levels', { n: dn, m: DAYS * PER_DAY })}</small></div></div>
    <div class="hero-visual">${registerHTML(c, cd, { cur: all ? -1 : cur % PER_DAY })}</div>
    <span class="meter course" role="progressbar" aria-label="${t('map.title', { c: META[c].name })}" aria-valuemin="0" aria-valuemax="${DAYS * PER_DAY}" aria-valuenow="${dn}"><i style="width:${dn / (DAYS * PER_DAY) * 100}%"></i></span></section>`;
  if (S.stats.lessons === 0) h += `<div class="kibistrip">${pokeKibi('idle', 64)}${bubble(`<b>${t('map.welcomeTitle')}</b> ${t('map.welcome')}`)}<button class="btn small ghost" data-go="kibi">${I.hanger}<span>${t('kibi.dress')}</span></button></div>`;
  if (!WIDE.matches) h += todayHTML();
  // Un curso con semanas (NibbleWeeks) se agrupa por semana; el resto, en tres bloques de 10 días.
  const weeks = window.NibbleWeeks && window.NibbleWeeks[c];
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
   ${unlocked && wsMilestone(c, d + 1) ? `<button class="wsbanner" data-wsday="${d + 1}" data-go="taller">${I.code}<span>${t('ws.dayBanner')}</span><b>${t('ws.open')}</b></button>` : ''}
   <div class="tabs" role="tablist" data-tab="${tab}">
     <button role="tab" aria-selected="${tab === 'guide'}" class="${tab === 'guide' ? 'on' : ''}" data-go="${dayHash(d, 'guide')}">${I.book}${t('day.guide')}</button>
     <button role="tab" aria-selected="${tab === 'practice'}" class="${tab === 'practice' ? 'on' : ''}" data-go="${dayHash(d, 'practice')}">${I.target}${t('day.practice')}</button></div>`;
  if (tab === 'guide') {
    h += `<div class="readbar" aria-hidden="true"><i></i></div><div class="guide">${day.guide.map((s, i) => `<section class="gsec ${s.real ? 'real' : ''}">
      <h2>${esc(s.h)}${s.real ? `<span class="tag-real">${I.bulb}${t('day.real')}</span>` : ''}</h2>
      ${s.p.map(p => `<p>${rich(p)}</p>`).join('')}
      ${s.code ? `<div class="codewrap">${codeBlock(s.code, c)}<div class="codebtns"><button class="copybtn" data-copy="${d}:${i}">${t('day.copy')}</button>${s.run === false ? '' : `<button class="copybtn try" data-go="day-${d + 1}-try-${i}">${I.play}${t('try.btn')}</button>`}</div></div>${s.run === false ? `<p class="note trylocal">${t('try.local')}</p>` : ''}` : ''}</section>`).join('')}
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
  if (route.tryI !== undefined) {
    const g = day && day.guide[route.tryI];
    if (!g || !g.code || g.run === false) return null;
    const x = tryEx(day.guide, route.tryI), asks = /\binput\(|\bprompt\(|\bScanner\b|\bcin\s*>>/.test(x.code);
    return { q: t('try.q'), start: runnable(x.code, S.course), tests: [], sol: '', e: '', h: g.h, input: x.input || asks ? x.input : undefined };
  }
  return day && day.lab ? day.lab[route.i] : null;
};
// "Pruébalo" de la sección i: su código (con el de los pasos anteriores delante si los sigue, run: 'prev') y su entrada
// de ejemplo (in). Lo mismo comprueba scripts/check-guide.mjs (tryCode): si cambia uno, cambia el otro.
function tryEx(guide, i) {
  const parts = [...(guide[i].run === 'prev' ? guide.slice(0, i).filter(g => g.code && g.run !== false) : []), guide[i]];
  return { code: parts.map(g => g.code).join('\n\n'), input: parts.map(g => g.in || '').filter(Boolean).join('\n') };
}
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
    ${ex.input !== undefined ? `<label class="expect tryin"><span>${t('run.input')}</span><textarea id="tryIn" rows="${Math.min(6, Math.max(2, ex.input.split('\n').length))}" spellcheck="false" autocapitalize="off" placeholder="${t('try.inPh')}">${esc(ex.input)}</textarea></label>` : ''}
    ${ex.input === undefined && ex.tests.length && ex.tests[0].in ? `<div class="expect"><span>${t('run.input')}</span><pre>${esc(ex.tests[0].in.trimEnd())}</pre></div>` : ''}${ex.tests.length ? `<div class="expect"><span>${t(route.ws ? 'ws.example' : 'code.expected')}</span><pre>${esc(ex.tests[0].out)}</pre></div>` : ''}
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
