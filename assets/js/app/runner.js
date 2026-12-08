/* Ejecutar el código del alumno: Python (Pyodide en un Worker) y JavaScript (iframe aislado), con salida y errores. */
'use strict';
/* ---------- ejecutar Python: Pyodide en un Worker (assets/js/py-worker.js) ---------- */
// Se crea al pulsar Ejecutar o Comprobar por primera vez. Un programa que pasa de RUN_MS se corta con terminate()
// y se prepara otro Worker al momento; la página nunca se congela.
const PY_MB = 13, RUN_MS = 5000;
const PYERR = ['NameError', 'SyntaxError', 'IndentationError', 'TabError', 'TypeError', 'ValueError', 'IndexError', 'KeyError', 'ZeroDivisionError',
  'AttributeError', 'EOFError', 'ModuleNotFoundError', 'ImportError', 'RecursionError', 'UnboundLocalError', 'AssertionError', 'FileNotFoundError', 'OverflowError'];
let pyW = null, pyBoot = null, pySeq = 0, runBusy = false;
function pyWorker() {
  if (pyW) return pyBoot;
  const w = pyW = new Worker('assets/js/py-worker.js', { type: 'module' });
  pyBoot = new Promise((ok, ko) => {
    w.onmessage = e => { if (e.data.ready) ok(); else if (e.data.bootError) ko(new Error(e.data.bootError)); };
    w.onerror = e => ko(new Error(e.message || 'worker'));
  });
  pyBoot.catch(() => { w.terminate(); if (pyW === w) pyW = null; });
  return pyBoot;
}
// El resultado lo puede falsear el propio código del alumno (postMessage desde el Worker o el iframe) y el servidor es
// otro sistema: solo pasan textos, un nombre de error con letras y números enteros. Así nada de ahí llega al HTML sin escapar.
const cleanRun = r => {
  r = r && typeof r === 'object' ? r : {};
  const type = r.type == null ? null : /^[A-Za-z_]\w{0,59}$/.test(r.type) ? r.type : 'Error';
  return { out: String(r.out ?? ''), err: String(r.err ?? ''), type, line: Number.isInteger(r.line) && r.line > 0 ? r.line : null, cut: r.cut === true,
    remaining: Number.isInteger(r.remaining) ? r.remaining : undefined };
};
async function pyRun(code, input) {
  await pyWorker();
  const w = pyW, id = ++pySeq;
  return new Promise(ok => {
    const timer = setTimeout(() => { w.terminate(); if (pyW === w) { pyW = null; pyWorker().catch(() => {}); } ok({ type: 'Timeout', out: '', err: '' }); }, RUN_MS);
    w.onmessage = e => { if (e.data && e.data.id === id) { clearTimeout(timer); ok(cleanRun(e.data)); } };
    w.postMessage({ id, code, input });
  });
}
// Se compara la salida sin \r ni espacios al final de cada línea ni líneas vacías al final.
const normOut = s => String(s || '').replace(/\r\n?/g, '\n').split('\n').map(l => l.trimEnd()).join('\n').trimEnd();
const preOut = (txt, cls) => `<pre class="${cls}">${esc(txt)}</pre>`;
/* ---------- ejecutar JavaScript: iframe aislado (sandbox.html) con un Worker dentro ---------- */
// <iframe sandbox="allow-scripts">: origen opaco, sin sesión, localStorage, IndexedDB ni cookies de la web; sandbox.html
// tiene su propia CSP sin red. Solo se habla por postMessage. Si una ejecución pasa de RUN_MS, se destruye el iframe.
let jsF = null, jsReady = null;
function jsFrame() {
  if (jsF) return jsReady;
  const f = jsF = document.createElement('iframe');
  f.setAttribute('sandbox', 'allow-scripts'); f.src = 'sandbox.html'; f.hidden = true; f.title = 'sandbox'; f.setAttribute('aria-hidden', 'true'); f.tabIndex = -1;
  jsReady = new Promise((ok, ko) => {
    const onMsg = e => { if (e.source === f.contentWindow && e.data && e.data.ready) { removeEventListener('message', onMsg); ok(); } };
    addEventListener('message', onMsg);
    setTimeout(() => { removeEventListener('message', onMsg); ko(new Error('sandbox')); }, 10000);
  });
  jsReady.catch(() => { f.remove(); if (jsF === f) jsF = null; });
  document.body.append(f);
  return jsReady;
}
async function jsRun(code, input) {
  await jsFrame();
  const f = jsF, id = ++pySeq;
  return new Promise(ok => {
    const done = r => { clearTimeout(timer); removeEventListener('message', onMsg); ok(r); };
    const onMsg = e => { if (e.source === f.contentWindow && e.data && e.data.id === id) done(cleanRun(e.data)); };
    const timer = setTimeout(() => { f.remove(); if (jsF === f) jsF = null; done({ type: 'Timeout', out: '', err: '' }); }, RUN_MS);
    addEventListener('message', onMsg);
    f.contentWindow.postMessage({ id, code, input }, '*');
  });
}
const JSERR = ['ReferenceError', 'TypeError', 'SyntaxError', 'RangeError'];
// Lo que el entorno aislado no tiene (página, almacenamiento, cookies, red) se explica aparte.
const SANDBOXED = /localStorage|sessionStorage|indexedDB|document|window|cookie|fetch|XMLHttpRequest|NetworkError|Content Security Policy|SecurityError/i;
function errText(r) {
  if (S.course === 'java' || S.course === 'cpp') return t('srverr.' + (['Compile', 'Runtime', 'Timeout'].includes(r.type) ? r.type : 'other'), { type: r.type });
  const js = S.course === 'javascript';
  const k = r.type === 'Timeout' ? 'Timeout' : js && SANDBOXED.test(r.err || '') ? 'Sandbox' : (js ? JSERR : PYERR).includes(r.type) ? r.type : 'other';
  return (r.line ? t('run.line', { n: r.line }) + ' ' : '') + t((js ? 'jserr.' : 'pyerr.') + k, { type: r.type });
}
function errHelp(r) {
  if (S.course === 'java' || S.course === 'cpp') return `<div class="runhelp">${kibi('sad', 44)}${bubble(esc(errText(r)))}</div>`;
  const js = S.course === 'javascript';
  const k = r.type === 'Timeout' ? 'Timeout' : js && SANDBOXED.test(r.err || '') ? 'Sandbox' : (js ? JSERR : PYERR).includes(r.type) ? r.type : 'other';
  return `<div class="runhelp">${kibi('sad', 44)}${bubble(`${r.line ? `<b>${t('run.line', { n: r.line })}</b> ` : ''}${esc(t((js ? 'jserr.' : 'pyerr.') + k, { type: r.type }))}`)}</div>`;
}
function setOut(html) { const o = $('#outpanel'); if (o) o.innerHTML = `<h2>${t('code.output')}</h2>${html}`; }
function setRunBusy(on) { runBusy = on; document.querySelectorAll('.code-actions .btn').forEach(b => { if (!b.hasAttribute('data-soon')) b.disabled = on; }); }
// check: false ejecuta con la entrada del primer caso y enseña la salida; true pasa todos los casos y marca cada uno.
async function runCode(check) {
  const ex = labEx(); if (runBusy || !cm || !ex) return;
  setRunBusy(true); flushDraft();
  const code = cm.get(), py = S.course === 'python', server = S.course === 'java' || S.course === 'cpp';
  if (server && WIP.has(S.course)) { setOut(`<div class="runhelp">${wipKibi(44)}${bubble(esc(t('wip.run')))}</div>`); setRunBusy(false); return; }
  const run = py ? pyRun : server ? async (c, input) => cleanRun(await Store.runRemote(S.course, c, input)) : jsRun;
  if (py) {
    let first = true; try { first = !localStorage.getItem('nibble.py'); } catch (e) { /* */ }
    setOut(`<p class="runstate busy">${t(first && !pyW ? 'run.first' : 'run.loading', { mb: PY_MB })}</p>`);
  }
  if (!server) try { await (py ? pyWorker() : jsFrame()); if (py) try { localStorage.setItem('nibble.py', '1'); } catch (e) { /* */ } }
  catch (e) { setOut(`<p class="runstate bad">${t(py ? 'run.bootError' : 'run.jsError')}</p>`); setRunBusy(false); return; }
  setOut(`<p class="runstate busy">${t(server ? 'run.srv.running' : 'run.running')}</p>`);
  try {
  if (!check) {
    const t0 = performance.now(), r = await run(code, $('#tryIn') ? $('#tryIn').value : (ex.tests[0] && ex.tests[0].in) || ''), ms = Math.round(performance.now() - t0);
    setOut(`<p class="runstate ${r.type ? 'bad' : 'ok'}">${r.type ? t('run.failed') : t('run.done', { ms })}</p>${r.out ? preOut(r.out, 'stdout') : ''}${r.err ? preOut(r.err, 'stderr') : ''}
      ${r.cut ? `<p class="note">${t('run.cut')}</p>` : ''}${r.type ? errHelp(r) : r.out ? '' : `<p class="note">${t('run.empty', { fn: py ? 'print()' : S.course === 'javascript' ? 'console.log()' : S.course === 'java' ? 'System.out.println()' : 'std::cout' })}</p>`}${server && r.remaining !== undefined ? `<p class="note">${t('run.srv.left', { n: r.remaining })}</p>` : ''}`);
  } else {
    const rows = [];
    for (const tc of ex.tests) { const r = await run(code, tc.in || ''); rows.push({ tc, r, ok: !r.type && normOut(r.out) === normOut(tc.out) }); }
    const pass = rows.filter(x => x.ok).length, all = pass === rows.length, wsMsg = all && route.ws ? wsPassed() : '';
    setOut(`${wsMsg}<div class="runhelp">${kibi(all ? 'happy' : 'sad', 44)}${bubble(all ? t('run.allPass') : t('run.somePass', { n: pass, m: rows.length }))}</div>
      <ol class="cases">${rows.map(({ tc, r, ok }, i) => `<li class="case ${ok ? 'ok' : 'bad'}"><span class="mark">${ok ? I.check : I.x}</span><div><b>${t('run.case', { n: i + 1 })}</b>
        ${tc.in ? `<small>${t('run.input')}: <code>${esc(tc.in.trimEnd())}</code></small>` : ''}
        ${ok ? '' : `<div class="diff"><span>${t('run.expected')}</span>${preOut(tc.out, 'exp')}<span>${t('run.got')}</span>${preOut(r.out || ' ', 'got')}</div>${r.type ? errHelp(r) : ''}`}</div></li>`).join('')}</ol>`);
    sfx(all ? 'win' : 'bad');
  }
  } catch (e) {
    // Solo Java y C++ (servidor): sin conexión, sin sesión, sin cuota o el ejecutor no responde.
    const k = ['offline', 'auth', 'quota'].includes(e.message) ? e.message : 'runner';
    setOut(`<div class="runhelp">${kibi('sad', 44)}${bubble(esc(t('run.srv.' + k)))}</div>`);
  }
  setRunBusy(false);
}

// Indicador de lectura de la guía y botón fijo "Empezar la práctica" al acercarse al final.
function onScroll() {
  const g = document.querySelector('#main .guide'); if (!g) return;
  const r = g.getBoundingClientRect(), total = Math.max(1, r.height - innerHeight * 0.6), p = Math.min(1, Math.max(0, -r.top / total));
  const bar = document.querySelector('.readbar i'); if (bar) bar.style.transform = `scaleX(${p})`;
  const end = document.querySelector('#main .guide-end'), fab = $('#fab');
  if (fab && end) fab.classList.toggle('show', p > 0.4 && end.getBoundingClientRect().top > innerHeight - 40);
}
window.addEventListener('scroll', onScroll, { passive: true });
