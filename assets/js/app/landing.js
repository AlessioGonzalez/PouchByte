/* Portada, acceso (cuenta y CAPTCHA), arranque y control de edad. */
'use strict';
/* ---------- pantalla inicial ---------- */
const SEEN = 'nibble.seen';
const SNIPS = {
  python: ['bits = 4', 'print("nibble =", bits, "bits")'],
  javascript: ['const bits = 4;', 'console.log("nibble = " + bits + " bits");'],
  java: ['int bits = 4;', 'System.out.println("nibble = " + bits + " bits");'],
  cpp: ['int bits = 4;', 'std::cout << "nibble = " << bits << " bits";'],
};
let typerTimer = null;
// Nadie ha entrado aún desde este navegador (sin bienvenida vista, sesión guardada ni vuelta de Google o del correo).
function firstVisit() {
  if (location.hash === '#inicio' || seenLanding() || Store.guestMode()) return false;
  if (/(access_token|refresh_token|error_description|error_code|code)=/.test(location.hash + location.search)) return false;
  try { return !Object.keys(localStorage).some(k => k.startsWith('sb-')); } catch (e) { return false; }
}
function seenLanding() { try { return !!localStorage.getItem(SEEN); } catch (e) { return true; } }
// Enlaces a la política de privacidad y a las condiciones de uso (páginas en español).
const legalLinks = () => `<a href="privacidad.html">${t('legal.privacy')}</a>`;
/* Ejercicio de prueba en la portada, sin registrarse: el mismo tipo de pregunta que en los niveles.
   La respuesta se comprueba con la solución escrita aquí (no se ejecuta código). */
const TRIAL = { code: 'bits = 4\nprint(bits * 2)', opts: ['44', '8', 'bits * 2'], ok: '8' };
let trialSel = null;
function trialHTML() {
  const done = trialSel !== null, right = trialSel === TRIAL.ok;
  return `<div class="trial" id="trial"><div class="trial-h"><span class="badge" style="--c:${META.python.color};--cd:${META.python.dark};--ci:#fff">Py</span><b>${t('trial.tag')}</b></div>
    <h3>${t('trial.q')}</h3>${codeBlock(TRIAL.code, 'python')}
    <div class="opts" role="group" aria-label="${esc(t('trial.q'))}">${TRIAL.opts.map((o, i) => `<button class="opt mono ${done && o === TRIAL.ok ? 'right' : ''} ${done && o === trialSel && !right ? 'wrong' : ''}" data-trial="${i}" ${done ? 'disabled' : ''}><span class="k">${i + 1}</span><span class="t">${esc(o)}</span></button>`).join('')}</div>
    <p class="trial-fb ${done ? (right ? 'ok' : 'bad') : ''}" role="status" aria-live="polite">${done ? `<b>${t(right ? 'trial.ok' : 'trial.bad')}</b> ${t('trial.e')}` : ''}</p>
    ${done ? `<button class="btn primary" data-land="start" data-lc="python">${t('trial.more')}</button>` : ''}</div>`;
}
function renderLanding() {
  const login = Store.configured && !Store.user;
  const startBtn = `<button class="btn primary big" data-land="start">${t('land.start')}</button>`;
  const bits = [1, 1, 1, 1, 0, 0, 0, 0].map((b, i) => `<span class="lbbit ${b ? 'on' : ''}" style="--i:${i}"><b>${b}</b><small>${t('level.bit', { n: i + 1 })}</small></span>`).join('');
  $('#landing').innerHTML = `<header class="lnav"><div class="lbrand">${kibi('idle', 38)}<b>PouchByte</b></div><span class="grow"></span>${langPick()}
    ${login ? `<button class="btn small ghost" data-land="signin">${t('land.signin')}</button>` : ''}</header>
   <main>
   <section class="lhero"><div class="lcopy">
     <p class="eyebrow">Python · Java · JavaScript · C++</p><h1>${t('land.title')}</h1><p class="lead">${t('land.lead')}</p>
     <div class="lcta">${startBtn}${login ? `<button class="btn ghost big" data-land="signin">${t('land.signin')}</button>` : ''}</div><p class="note">${t('land.free')}</p></div>
     <div class="lart"><div class="lcode" id="lcode"><div class="lcode-top"><i></i><i></i><i></i><span id="lfile"></span></div><div id="typer"></div>
       <div class="lout" id="lout"><span>${t('land.output')}</span><code>nibble = 4 bits</code>${I.check}</div></div>
       <button class="lkibi kibi-poke" data-act="poke-land" aria-label="${t('land.kibiTry')}" title="${t('land.kibiTry')}">${kibi('idle', 132, 'float')}</button></div></section>
   <section class="lsec lsplit reveal"><div><p class="eyebrow">${t('land.byteTag')}</p><h2>${t('land.byteTitle')}</h2><p class="lead">${t('land.byteDesc')}</p>
       <div class="lbyte" aria-hidden="true">${bits}<code class="hex">0xF0</code></div></div>${trialHTML()}</section>
   <section class="lsec reveal"><p class="eyebrow">${t('land.coursesTag')}</p><h2>${t('land.coursesTitle')}</h2><div class="lcourses">${COURSES.map((c, i) => { const m = META[c]; return `<article class="lcourse ${WIP.has(c) ? 'wip' : ''}" style="--c:${m.color};--cd:${m.dark};--ci:${m.ink};--i:${i}">
       ${WIP.has(c) ? '<div class="wiptape" aria-hidden="true"></div>' : ''}<div class="top">${badge(c)}<b>${m.name}</b>${WIP.has(c) ? wipSign() : ''}</div><p>${t('course.' + c)}</p><small class="mono">${t('land.days')}</small>
       <details class="syl" data-syl="${c}"><summary>${t('land.syllabus')}</summary><ol class="syl-list"><li class="note">${t('land.loading')}</li></ol></details>
       <button class="btn small ghost" data-land="start" data-lc="${c}">${t('land.startCourse', { c: m.name })}</button></article>`; }).join('')}</div></section>
   <section class="lsec reveal"><p class="eyebrow">${t('land.featTag')}</p><h2>${t('land.featTitle')}</h2><div class="lhow">${dayPreview()}<ol class="lpoints">${[1, 2, 3, 4, 5].map(n => `<li><span class="mono">0${n}</span><div><b>${t('land.f' + n)}</b><p>${t('land.f' + n + '.d')}</p></div></li>`).join('')}</ol></div></section>
   <section class="lsec reveal"><p class="eyebrow">${t('land.faqTag')}</p><h2>${t('land.faqTitle')}</h2><div class="faq">${[1, 2, 3, 4, 5, 6].map(n => `<details><summary>${t('faq.q' + n)}</summary><p>${t('faq.a' + n + (n === 2 && Store.configured ? 'acc' : ''))}</p></details>`).join('')}</div></section>
   <section class="lsec lfinal reveal">${kibi('happy', 96)}<h2>${t('land.finalTitle')}</h2>${startBtn}</section>
   </main>
   <footer class="lfoot"><p>${t('land.foot')}</p><p>${legalLinks()}</p></footer>`;
  const io = 'IntersectionObserver' in window && new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .12 });
  document.querySelectorAll('#landing .reveal').forEach(el => (io ? io.observe(el) : el.classList.add('in')));
  startTyper();
}
// Vista de un día tal como se ve en la app (guía y niveles), con los componentes de la propia app.
function dayPreview() {
  const lv = (k, st, label) => `<li class="level ${st} ${k === RETO ? 'reto' : ''}"><span class="lbit">${st === 'done' ? 1 : 0}</span>
    <div class="linfo"><span class="lk">${k === RETO ? I.crown : ''}${t('level.bit', { n: k + 1 })}</span><b>${label}</b></div>
    ${st === 'current' ? `<span class="btn small primary">${t('node.go', { xp: 5 })}</span>` : st === 'locked' ? `<span class="lstate">${I.lock}</span>` : `<span class="lstate ok">${I.check}</span>`}</li>`;
  return `<div class="lpreview" aria-hidden="true" style="--lang:${META.python.color};--lang-btn:${META.python.btn};--lang-ink:#fff">
    <div class="lp-head">${badge('python')}<div><small class="mono">${t('day.nOf', { d: 1 })}</small><b>${t('day.guide')} · ${t('day.practice')}</b></div></div>
    ${codeBlock(SNIPS.python.join('\n'), 'python')}
    <ol class="levels">${lv(0, 'done', t('node.practice', { n: 1 }))}${lv(1, 'current', t('node.practice', { n: 2 }))}${lv(2, 'locked', t('node.practice', { n: 3 }))}${lv(RETO, 'locked', t('node.reto'))}</ol></div>`;
}
// Temario de un curso en la portada: se carga el contenido del curso solo al abrir su desplegable.
async function fillSyllabus(det) {
  const c = det.dataset.syl, list = det.querySelector('.syl-list');
  if (!COURSES.includes(c) || det.dataset.done) return;
  const r = await getContent(c, window.I18N.get());
  det.dataset.done = '1';
  list.innerHTML = r && r.data ? r.data.days.map((d, i) => `<li><span class="mono">${String(i + 1).padStart(2, '0')}</span>${esc(d.t)}</li>`).join('') : `<li class="note">${t('content.missing')}</li>`;
}
// Escribe el mismo programa en los 4 lenguajes, uno tras otro, con el color de cada curso.
function startTyper() {
  clearTimeout(typerTimer);
  let ci = 0, pos = 0;
  const ext = { python: 'nibble.py', javascript: 'nibble.js', java: 'Nibble.java', cpp: 'nibble.cpp' };
  const step = () => {
    const box = $('#typer'); if (!box || $('#landing').hidden) return;
    const c = COURSES[ci], code = SNIPS[c].join('\n'), out = $('#lout');
    if (pos === 0) { $('#lfile').textContent = ext[c]; const m = META[c]; $('#lcode').style.cssText = `--c:${m.color}`; out.classList.remove('show'); }
    pos = reduceMotion() ? code.length : pos + 1;
    box.innerHTML = codeBlock(code.slice(0, pos), c).replace(/<\/span><\/code>/, '<span class="tcaret"></span></span></code>');
    if (pos < code.length) { typerTimer = setTimeout(step, code[pos - 1] === '\n' ? 260 : 38); return; }
    out.classList.add('show');
    if (reduceMotion()) return;
    ci = (ci + 1) % COURSES.length; pos = 0; typerTimer = setTimeout(step, 2600);
  };
  step();
}
function showLanding() {
  applyTheme(); document.documentElement.lang = window.I18N.get();
  $('#shell').hidden = true; $('#bottomnav').hidden = true; $('#auth').hidden = true;
  $('#landing').hidden = false; renderLanding(); window.scrollTo(0, 0);
}
async function leaveLanding(mode, course) {
  try { localStorage.setItem(SEEN, '1'); } catch (e) { /* */ }
  clearTimeout(typerTimer); $('#landing').hidden = true; $('#landing').innerHTML = '';
  if (mode === 'start' && !Store.user) {
    Store.startGuest();
    S = Store.state;
  }
  if (course && COURSES.includes(course)) { S.course = course; Store.save(); }
  if (location.hash === '#inicio') history.replaceState(null, '', location.pathname + location.search);
  if (mode !== 'start' && Store.configured && !Store.user) { authMode = mode === 'signin' ? 'signin' : 'signup'; authMsg = ''; if (authMode === 'signup' && !gateOk()) await ageGate(); showAuth(); }
  else await enterApp();
}

/* ---------- acceso ---------- */
let authMode = 'signin', authMsg = '';
function authError(err) {
  const m = (err && err.message) || '';
  if (/invalid login/i.test(m)) return t('auth.err.invalid');
  if (/already registered/i.test(m)) return t('auth.err.exists');
  if (/password should be|at least \d|weak_password/i.test(m)) return t('auth.err.short');
  if (/email not confirmed/i.test(m)) return t('auth.confirm');
  if (/captcha/i.test(m)) return t('auth.captcha');
  return t('auth.err.generic', { m });
}
// Logotipo de Google para su botón de acceso (los colores oficiales de la "G").
const GOOGLE_G = '<svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';
function renderAuth() {
  const a = $('#auth');
  const reset = authMode === 'reset';
  a.innerHTML = `<div class="authcard"><div class="brand">${kibi('idle', 44, 'float')}<span>PouchByte</span></div>
    <h1>${reset ? t('auth.forgot') : authMode === 'signup' ? t('auth.signupTitle') : t('auth.title')}</h1><p class="sub">${t('auth.sub')}</p>
    ${!reset && Store.cfg.google !== false && (!Store.providers || Store.providers.google) ? `<button class="btn gbtn block" type="button" data-act="google">${GOOGLE_G}${t('auth.google')}</button><p class="or"><span>${t('auth.or')}</span></p>` : ''}
    ${reset ? '' : `<button type="button" class="btn ghost block" data-land="start">${t('guest')}</button>`}
    <form id="authForm" style="display:flex;flex-direction:column;gap:14px">
      <div class="field"><label for="aemail">${t('auth.email')}</label><input id="aemail" type="email" autocomplete="email" required></div>
      ${reset ? '' : `<div class="field"><label for="apw">${t('auth.password')}</label><input id="apw" type="password" minlength="8" autocomplete="${authMode === 'signup' ? 'new-password' : 'current-password'}" required></div>`}
      ${Store.cfg.captchaSiteKey ? '<div id="captcha" class="captcha"></div>' : ''}
      <div id="authMsg">${authMsg}</div>
      <button class="btn primary block" type="submit">${reset ? t('auth.sendReset') : authMode === 'signup' ? t('auth.signup') : t('auth.signin')}</button>
    </form>
    ${reset ? `<button class="linkbtn" data-auth="signin">${t('auth.toSignin')}</button>` : `<button class="linkbtn" data-auth="${authMode === 'signup' ? 'signin' : 'signup'}">${authMode === 'signup' ? t('auth.toSignin') : t('auth.toSignup')}</button>
    ${authMode === 'signin' ? `<button class="linkbtn" data-auth="reset">${t('auth.forgot')}</button>` : ''}`}
    ${reset ? '' : `<p class="legal-note">${t('legal.accept', { p: `<a href="privacidad.html">${t('legal.privacy')}</a>` })}</p>`}
    ${langPick()}</div>`;
  $('#authForm').addEventListener('submit', async e => {
    e.preventDefault();
    const email = $('#aemail').value.trim(), pw = $('#apw') ? $('#apw').value : '', btn = e.target.querySelector('button[type="submit"]');
    if (authMode === 'signup' && pw.length < 8) { authMsg = `<p class="msg err">${t('auth.err.short')}</p>`; renderAuth(); $('#aemail').value = email; $('#apw').focus(); return; }
    if (Store.cfg.captchaSiteKey && !Store.captcha) { $('#authMsg').innerHTML = `<p class="msg err">${t('auth.captcha')}</p>`; return; }
    btn.disabled = true; btn.textContent = t('auth.loading');
    a.querySelectorAll('button').forEach(button => { button.disabled = true; });
    try {
      if (authMode === 'reset') { await Store.sendReset(email); authMsg = `<p class="msg ok">${t('auth.resetSent')}</p>`; renderAuth(); return; }
      if (authMode === 'signup') { const r = await Store.signUp(email, pw); Store.track('signup', { locale: S.locale || window.I18N.get() }); if (r === 'confirm') { authMsg = `<p class="msg ok">${t('auth.confirm')}</p>`; authMode = 'signin'; renderAuth(); return; } }
      else await Store.signIn(email, pw);
      authMsg = ''; await enterApp();
    } catch (err) { authMsg = `<p class="msg err">${esc(authError(err))}</p>`; renderAuth(); $('#aemail').value = email; }
  });
  mountCaptcha();
}
/* CAPTCHA (Cloudflare Turnstile) en registro, acceso y recuperación de contraseña. Solo si config.js trae
   captchaSiteKey (variable TURNSTILE_SITE_KEY del repositorio) y está activado en Supabase con la clave secreta.
   Es la única carga de otro dominio que permite la CSP. */
const TURNSTILE = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
let captchaLoad = null;
function mountCaptcha() {
  const key = Store.cfg.captchaSiteKey, box = $('#captcha');
  Store.captcha = null;
  if (!key || !box) return;
  captchaLoad = captchaLoad || loadScript(TURNSTILE).catch(() => { captchaLoad = null; });
  captchaLoad.then(() => {
    if (!window.turnstile || !document.contains(box)) return;
    window.turnstile.render(box, { sitekey: key, language: S.locale || window.I18N.get(), theme: 'auto',
      callback: tok => { Store.captcha = tok; }, 'expired-callback': () => { Store.captcha = null; }, 'error-callback': () => { Store.captcha = null; } });
  });
}
function showAuth() { $('#landing').hidden = true; $('#shell').hidden = true; $('#bottomnav').hidden = true; $('#auth').hidden = false; renderAuth(); }
async function doSignOut() { await Store.signOut(); S = Store.state; UN = undefined; LG = { st: 'idle' }; showAuth(); }

/* ---------- arranque ---------- */
function detectLocale() {
  try { const l = localStorage.getItem('sintaxis.locale'); if (LOCALES.includes(l)) return l; } catch (e) { /* */ }
  const n = (navigator.language || 'es').slice(0, 2).toLowerCase();
  return LOCALES.includes(n) ? n : 'es';
}
/* ---------- Edad y condiciones (bloque 22) ----------
   Antes de usar Nibble: "¿Cuál es tu edad?" con una barra estilo videojuego y Kibi, y aceptar las condiciones y la
   privacidad. Mínimo 14 años, sin vía de consentimiento de los padres. Nunca se guarda la edad: solo que se aceptó y
   la versión de los textos. Con cuenta, también en los datos del usuario, para no preguntarlo en cada dispositivo. */
const TERMS_V = '2026-11-29', MIN_AGE = 14, GATE = 'nibble.gate', AGE_MIN = 6, AGE_MAX = 99;
const gateUser = () => !!(Store.user && Store.user.user_metadata && Store.user.user_metadata.terms_v === TERMS_V);
function gateSave() {
  const rec = { v: TERMS_V, at: new Date().toISOString() };
  try { localStorage.setItem(GATE, JSON.stringify(rec)); } catch (e) { /* sin almacenamiento: se volverá a preguntar */ }
  if (Store.user && Store.client && !gateUser()) Store.client.auth.updateUser({ data: { terms_v: TERMS_V, terms_at: rec.at, age_ok: true } }).then(() => {}, () => {});
}
function gateOk() {
  let g = null; try { g = JSON.parse(localStorage.getItem(GATE) || 'null'); } catch (e) { /* */ }
  if (g && g.v === TERMS_V) { if (Store.user && !gateUser()) gateSave(); return true; }
  if (gateUser()) { gateSave(); return true; }
  return false;
}
// Rango de "jugador" según la edad: solo decoración.
const gateRank = a => (a < MIN_AGE ? 'gate.locked' : a < 18 ? 'gate.r1' : a < 30 ? 'gate.r2' : a < 60 ? 'gate.r3' : 'gate.r4');
// Instalada como app, la portada reenvía aquí (early.js): el enlace a la lección de muestra no llevaría a ninguna parte.
const INSTALLED = matchMedia('(display-mode: standalone)').matches;
function ageGate() {
  return new Promise(resolve => {
    const el = document.createElement('div'), link = (h, k) => `<a href="${h}" target="_blank" rel="noopener">${t(k)}</a>`;
    el.className = 'gate'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'gateT');
    el.innerHTML = `<div class="gate-card">
      <div class="gate-kibi" id="gateKibi">${kibi('idle', 128)}</div>
      <p class="eyebrow">${t('gate.eyebrow')}</p><h1 id="gateT">${t('gate.title')}</h1>
      <div class="gate-num" aria-hidden="true"><b id="gateN">?</b><span id="gateRank">${t('gate.move')}</span></div>
      <input type="range" id="gateAge" min="${AGE_MIN}" max="${AGE_MAX}" step="1" value="${AGE_MIN}" aria-label="${t('gate.title')}">
      <div class="gate-ticks" aria-hidden="true"><span>${AGE_MIN}</span><span class="min" style="--at:${(MIN_AGE - AGE_MIN) / (AGE_MAX - AGE_MIN)}">${MIN_AGE}</span><span>${AGE_MAX}</span></div>
      <p class="gate-msg" id="gateMsg" role="status"></p>
      <label class="gate-terms"><input type="checkbox" id="gateTerms"><span>${t('gate.accept', { p: link('privacidad.html', 'gate.privacy') })}</span></label>
      <button class="btn primary big block" id="gateGo" type="button" disabled>${t('gate.go')}</button>
      <p class="note">${t('gate.note', { n: MIN_AGE })}</p>
      ${INSTALLED ? '' : `<a class="gate-try" href="./#lesson">${t('gate.try')}</a>`}</div>`;
    document.body.appendChild(el);
    const r = el.querySelector('#gateAge'), box = el.querySelector('#gateTerms'), go = el.querySelector('#gateGo');
    let moved = false, mood = 'idle';
    const upd = () => {
      const a = +r.value, ok = a >= MIN_AGE;
      el.style.setProperty('--p', ((a - AGE_MIN) / (AGE_MAX - AGE_MIN) * 100) + '%');
      r.setAttribute('aria-valuetext', t('gate.years', { n: a }));
      el.querySelector('#gateN').textContent = moved ? a : '?';
      el.querySelector('#gateRank').textContent = moved ? t(gateRank(a)) : t('gate.move');
      el.querySelector('#gateMsg').textContent = moved && !ok ? t('gate.under', { n: MIN_AGE }) : '';
      el.classList.toggle('under', moved && !ok);
      el.classList.toggle('ok', moved && ok);
      const m = !moved ? 'idle' : ok ? 'happy' : 'sad';
      if (m !== mood) { mood = m; el.querySelector('#gateKibi').innerHTML = kibi(m, 128); }
      go.disabled = !(moved && ok && box.checked);
    };
    r.addEventListener('input', () => { moved = true; upd(); });
    box.addEventListener('change', upd);
    go.addEventListener('click', () => { if (go.disabled) return; gateSave(); el.remove(); resolve(); });
    upd(); r.focus();
  });
}
async function enterApp() {
  UN = undefined; LG = { st: 'idle' }; // puede ser otra cuenta que la de antes
  if (!gateOk()) await ageGate();
  S = Store.state;
  if (!S.locale) S.locale = detectLocale();
  if (!COURSES.includes(S.course)) S.course = 'python';
  await Promise.all([useLocale(S.locale), loadPractice()]);
  $('#auth').replaceChildren();
  $('#auth').hidden = true; $('#landing').hidden = true; $('#shell').hidden = false; $('#bottomnav').hidden = false;
  $('#main').innerHTML = `<div class="wrap"><p class="notice">${t('content.loading')}</p></div>`;
  await loadCurrent();
  if (checkAch(1).length) Store.save();
  route = parseHash();
  render();
  if (route.v === 'map' && currentIndex(S.course) > 0) setTimeout(scrollToCurrent, 100);
  if (!S.onboarded && !S.stats.lessons && CUR.data) setTimeout(() => { if ($('#modal').hidden && !L) openOnboard(); }, 250);
  setTimeout(checkUsername, 600);
  setTimeout(loadAwards, 1500);
}
function updateBar() {
  if ($('#updbar')) return;
  const el = document.createElement('div'); el.id = 'updbar'; el.className = 'updbar'; el.setAttribute('role', 'status');
  el.innerHTML = `<span>${t('upd.msg')}</span><button class="btn small primary">${t('upd.btn')}</button>`;
  el.querySelector('button').onclick = () => location.reload();
  document.body.appendChild(el);
}
async function boot() {
  const loc = detectLocale(); await useLocale(loc);
  const skip = document.querySelector('.skip'); if (skip) skip.textContent = t('a11y.skip');
  if ('serviceWorker' in navigator && window.isSecureContext) {
    // Una versión nueva toma el control al instalarse: se avisa para recargar (no la primera vez, cuando no había ninguna).
    const had = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) updateBar(); });
    navigator.serviceWorker.register('sw.js').catch(() => { /* sin modo sin conexión */ });
  }
  if (WIDE.addEventListener) WIDE.addEventListener('change', () => { if (!$('#shell').hidden) render(); });
  const net = () => { const tb = $('#topbar'); if (tb && tb.innerHTML) tb.innerHTML = topbarHTML(); };
  addEventListener('online', net); addEventListener('offline', net);
  Store.on(ev => {
    if (ev === 'sync') document.querySelectorAll('[data-sync]').forEach(el => { el.outerHTML = syncHTML(); });
    if (ev === 'recovery') pwModal();
    if (ev === 'remote' && !$('#shell').hidden && ['kibi', 'workshop'].includes(route?.v) && !cm && !L && $('#modal').hidden) {
      const search = document.activeElement === $('#wSearch');
      render();
      if (search) $('#wSearch')?.focus({ preventScroll: true });
    }
    if (ev === 'signedout' && !$('#shell').hidden) { S = Store.state; LG = { st: 'idle' }; showAuth(); }
  });
  // En la primera visita, la pantalla de edad no espera a la conexión: se ve mientras se prepara la cuenta.
  const qs = new URLSearchParams(location.search), pick = qs.get('empezar'), first = firstVisit();
  if (first && qs.has('empezar')) history.replaceState(null, '', location.pathname + location.hash);
  const [r] = await Promise.all([Store.init(), first && !gateOk() ? ageGate() : null]);
  S = Store.state;
  // Vuelta de Google o de un enlace de correo: muestra el error si lo hay y quita los datos de la URL.
  const back = new URLSearchParams(location.hash.replace(/^#/, '') + '&' + location.search.slice(1));
  // Solo el código de error (letras y _): el texto libre de la URL lo puede escribir cualquiera en un enlace.
  const ec = back.get('error_code') || '';
  if (back.get('error_description')) authMsg = `<p class="msg err">${esc(t('auth.err.generic', { m: /^[a-z_]{1,40}$/.test(ec) ? ec : 'error' }))}</p>`;
  if (/(access_token|refresh_token|error_description|code)=/.test(location.hash + location.search)) history.replaceState(null, '', location.pathname);
  // La presentación vive ahora en la portada (index.html). Desde ella, "Empezar el curso" llega con ?empezar
  // o ?empezar=python; quien abre curso.html por primera vez también entra directo (su bienvenida antigua solo
  // queda en curso.html#inicio).
  if (qs.has('empezar')) history.replaceState(null, '', location.pathname + location.hash);
  if (location.hash === '#inicio') { await useLocale(S.locale || loc); showLanding(); return; }
  if (!Store.user && (Store.guestMode() || qs.has('empezar') || !seenLanding()) && !authMsg) { await useLocale(S.locale || loc); await leaveLanding('start', pick); return; }
  if (pick && COURSES.includes(pick) && !r.needsAuth) { S.course = pick; Store.save(); }
  if (r.needsAuth) { await useLocale(Store.state.locale || loc); showAuth(); return; }
  await enterApp();
}
