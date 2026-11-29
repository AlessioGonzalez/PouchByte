/* Motor de lecciones: abrir, mostrar cada ejercicio, corregir, pasar al siguiente y la pantalla final. */
'use strict';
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
  const newFits = [...fresh];
  if (P.shieldsHeld(S) > shieldsBefore) rewards.unshift(`<p class="reward gem">${I.shield}${t('done.shield')}</p>`);
  checkAch().forEach(id => {
    rewards.push(`<p class="reward gold">${I.trophy}${t('done.ach', { a: t('ach.' + id) })}</p>`);
    const fit = OUTFITS.find(r => r[2] === id);
    if (fit) newFits.push(fit);
  });
  newFits.push(...OUTFITS.filter(r => lvOf(r[2]) > lvBefore && lvOf(r[2]) <= (S.stats.lessons || 0)));
  // La ropa nueva va junta en una fila: un Kibi por pieza (su nombre al pasar el ratón) y los nombres en el texto.
  if (newFits.length) rewards.push(`<div class="reward outfit"><span class="fits">${newFits.map(([k, sl]) => `<span title="${esc(t('outfit.' + k))}">${kibi('idle', 36, 'still', { [sl]: k })}</span>`).join('')}</span><span>${newFits.length === 1 ? t('kibi.new', { o: t('outfit.' + newFits[0][0]) }) : t('kibi.newMany', { o: newFits.map(([k]) => t('outfit.' + k)).join(', ') })}</span></div>`);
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
    </div>${rewards.length ? `<div class="rewards">${rewards.join('')}</div>` : ''}</div>`;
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
