/* PouchByte · portada: menú, pestañas, la lección del día 1, el temario, copiar y el vídeo. Sin dependencias. */
(function () {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- quien ya estudia en el curso web ve "Continuar" ---------- */
  let learner = false;
  try { learner = !!(localStorage.getItem('nibble.seen') || localStorage.getItem('nibble.device')); } catch (e) { /* sin almacenamiento */ }
  if (learner) $$('[data-continue]').forEach(a => { a.textContent = a.dataset.continue; a.href = 'curso.html'; });

  /* ---------- menú ---------- */
  const menuBtn = $('#menuBtn'), links = $('#navLinks');
  const setMenu = open => {
    links.classList.toggle('open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
    $('.sr', menuBtn).textContent = open ? 'Cerrar el menú' : 'Abrir el menú';
    document.body.style.overflow = open ? 'hidden' : '';
  };
  menuBtn.addEventListener('click', () => setMenu(menuBtn.getAttribute('aria-expanded') !== 'true'));
  links.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && links.classList.contains('open')) { setMenu(false); menuBtn.focus(); } });
  matchMedia('(min-width: 961px)').addEventListener('change', e => { if (e.matches) setMenu(false); });

  // La sección que se está leyendo queda marcada en el menú.
  const navMap = new Map($$('.nav-links a[href^="#"]').map(a => [a.getAttribute('href').slice(1), a]));
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => es.forEach(e => {
      const a = navMap.get(e.target.id);
      if (a && e.isIntersecting) { navMap.forEach(x => x.removeAttribute('aria-current')); a.setAttribute('aria-current', 'true'); }
    }), { rootMargin: '-45% 0px -50% 0px' });
    navMap.forEach((a, id) => { const s = document.getElementById(id); if (s) io.observe(s); });
  }

  /* ---------- pestañas (macOS / Windows y lenguajes) ---------- */
  function tabs(list, onChange) {
    const ts = $$('[role="tab"]', list);
    const pick = (t, focus) => {
      ts.forEach(x => { const on = x === t; x.setAttribute('aria-selected', String(on)); x.tabIndex = on ? 0 : -1; });
      if (onChange) onChange(t); else ts.forEach(x => { const p = document.getElementById(x.getAttribute('aria-controls')); if (p) p.hidden = x !== t; });
      if (focus) t.focus();
    };
    ts.forEach((t, i) => {
      t.addEventListener('click', () => pick(t));
      t.addEventListener('keydown', e => {
        const k = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (k) { e.preventDefault(); pick(ts[(i + k + ts.length) % ts.length], true); }
        if (e.key === 'Home') { e.preventDefault(); pick(ts[0], true); }
        if (e.key === 'End') { e.preventDefault(); pick(ts[ts.length - 1], true); }
      });
    });
    return pick;
  }
  const osList = $('#instalar [role="tablist"]');
  const pickOS = tabs(osList);
  // Windows abre su pestaña por defecto.
  if (/Windows/i.test(navigator.userAgent)) pickOS($('#t-win'));

  /* ---------- resaltado mínimo de Python ---------- */
  const KW = new Set(['print', 'len', 'type', 'True', 'False', 'None', 'if', 'else', 'for', 'in', 'def', 'return', 'and', 'or', 'not']);
  function hl(code) {
    return code.split('\n').map(line => {
      let out = '', rest = line;
      const re = /(#.*$)|("[^"]*"|'[^']*')|(\b\d+(?:\.\d+)?\b)|([A-Za-z_]\w*)|([\s\S])/g;
      let m;
      while ((m = re.exec(rest))) {
        if (m[1]) out += `<span class="cm">${esc(m[1])}</span>`;
        else if (m[2]) out += `<span class="st">${esc(m[2])}</span>`;
        else if (m[3]) out += `<span class="nu">${m[3]}</span>`;
        else if (m[4]) out += KW.has(m[4]) ? `<span class="${/^(print|len|type)$/.test(m[4]) ? 'fn' : 'kw'}">${m[4]}</span>` : esc(m[4]);
        else out += esc(m[5]);
      }
      return out;
    }).join('\n');
  }

  /* ---------- lección del día 1: ocho niveles, ocho bits ---------- */
  const LEVELS = [
    { k: 'Elige', q: '¿Qué muestra este programa?', code: 'print("Hola, Kibi")', opts: ['Hola, Kibi', '"Hola, Kibi"', 'print'], ok: 0, why: 'print() muestra el texto sin las comillas.' },
    { k: 'Predice la salida', q: '¿Qué número sale?', code: 'semillas = 3\nprint(semillas * 2)', opts: ['32', '6', 'semillas * 2'], ok: 1, why: 'La variable vale 3 y se multiplica por 2.' },
    { k: 'Completa', q: '¿Qué función falta para mostrar el texto?', code: '____("PouchByte")', opts: ['echo', 'show', 'print'], ok: 2, why: 'En Python, mostrar algo en pantalla es print().' },
    { k: 'Elige', q: '¿Qué línea es un comentario?', code: '# Kibi guarda semillas\nprint("ñam")', opts: ['La primera', 'La segunda', 'Ninguna'], ok: 0, why: 'Lo que va después de # es un comentario: Python no lo ejecuta.' },
    { k: 'Predice la salida', q: '¿Qué muestra?', code: 'print("byte" + "s")', opts: ['byte s', 'bytes', 'Error'], ok: 1, why: 'El + une dos textos sin añadir espacios.' },
    { k: 'Tipos', q: '¿De qué tipo es este valor?', code: 'type(4.5)', opts: ['int', 'str', 'float'], ok: 2, why: 'Un número con decimales es un float.' },
    { k: 'Predice la salida', q: '¿Cuántas letras cuenta?', code: 'print(len("Kibi"))', opts: ['4', '5', 'Kibi'], ok: 0, why: 'len() cuenta los caracteres: K, i, b, i.' },
    { k: 'Reto', q: 'Último bit: ¿qué muestra?', code: 'bits = 4\nprint(bits * 2 == 8)', opts: ['8', 'True', 'False'], ok: 1, why: '4 × 2 es 8, así que la comparación es verdadera: True.' },
  ];
  let lv = 0, lock = false;
  const byte = $$('#byte span'), hex = $('#hex');
  function paintByte() {
    byte.forEach((b, i) => { b.classList.toggle('on', i < lv); b.classList.toggle('now', i === lv); });
    const v = lv ? (0xFF << (8 - lv)) & 0xFF : 0;
    hex.textContent = '0x' + v.toString(16).toUpperCase().padStart(2, '0');
    $('#byte').setAttribute('aria-label', `${lv} de 8 niveles superados`);
  }
  function showLevel() {
    const L = LEVELS[lv];
    $('#qKind').textContent = `Nivel ${lv + 1} · ${L.k}`;
    $('#qText').textContent = L.q;
    $('#qCode code').innerHTML = hl(L.code);
    $('#qFb').textContent = '';
    $('#qOpts').innerHTML = L.opts.map((o, i) => `<button class="opt" data-i="${i}">${esc(o)}</button>`).join('');
    lock = false;
    paintByte();
  }
  $('#qOpts').addEventListener('click', e => {
    const b = e.target.closest('.opt');
    if (!b || lock) return;
    const L = LEVELS[lv], i = +b.dataset.i;
    if (i === L.ok) {
      lock = true;
      b.classList.add('right');
      $('#qFb').innerHTML = `<b>¡Bit encendido!</b> ${esc(L.why)}`;
      lv++;
      paintByte();
      setTimeout(() => {
        if (lv < LEVELS.length) { showLevel(); $('#qOpts .opt')?.focus({ preventScroll: true }); }
        else finish();
      }, reduce.matches ? 400 : 1100);
    } else {
      b.classList.remove('wrong'); void b.offsetWidth; b.classList.add('wrong');
      b.disabled = true;
      $('#qFb').innerHTML = `<b>Casi.</b> Prueba otra respuesta: en el curso, este fallo volvería mañana en tu repaso.`;
    }
  });
  function finish() {
    ['#qKind', '#qText', '#qCode', '#qOpts', '#qFb'].forEach(s => { $(s).hidden = true; });
    $('#lessonDone').hidden = false;
    $('#lessonDone .btn').focus({ preventScroll: true });
  }
  $('#lessonAgain').addEventListener('click', () => {
    lv = 0;
    ['#qKind', '#qText', '#qCode', '#qOpts', '#qFb'].forEach(s => { $(s).hidden = false; });
    $('#lessonDone').hidden = true;
    showLevel();
    $('#qOpts .opt').focus({ preventScroll: true });
  });
  showLevel();

  /* ---------- temario de 30 días ---------- */
  const NAMES = { python: 'Python', javascript: 'JavaScript', java: 'Java', cpp: 'C++' };
  const WEEK = new Set([7, 14, 21, 30]);
  const T = window.TEMARIO || {};
  let lang = 'python', sel = 1;
  function showDay(n) {
    sel = n;
    const d = (T[lang] || [])[n - 1] || ['', ''];
    $('#dayNum').textContent = `Día ${n} de 30${WEEK.has(n) ? ' · proyecto de Kibi' : ''}`;
    $('#dayTitle').textContent = d[0];
    $('#dayDesc').textContent = d[1];
    $$('#days .day').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.n === n)));
  }
  function renderDays() {
    const days = T[lang] || [];
    $('#days').innerHTML = days.map((d, i) => {
      const n = i + 1, hexN = '0x' + n.toString(16).toUpperCase().padStart(2, '0');
      return `<li><button class="day${WEEK.has(n) ? ' week' : ''}" data-n="${n}" aria-pressed="false" aria-label="Día ${n}: ${esc(d[0])}"><b>${n}</b><small>${hexN}</small></button></li>`;
    }).join('');
    showDay(Math.min(sel, days.length || 1));
    const cta = $('#courseCta');
    cta.textContent = `Empezar el curso de ${NAMES[lang]}`;
    cta.href = `curso.html?empezar=${lang}`;
  }
  $('#days').addEventListener('click', e => { const b = e.target.closest('.day'); if (b) showDay(+b.dataset.n); });
  tabs($('#langTabs'), t => { lang = t.dataset.lang; $('#syllabus').setAttribute('aria-labelledby', t.id); renderDays(); });
  renderDays();

  /* ---------- copiar sumas y comandos ---------- */
  $$('.copy').forEach(b => b.addEventListener('click', async () => {
    const text = document.getElementById(b.dataset.copy).textContent.trim();
    try { await navigator.clipboard.writeText(text); }
    catch (e) {
      const r = document.createRange(); r.selectNodeContents(document.getElementById(b.dataset.copy));
      const s = getSelection(); s.removeAllRanges(); s.addRange(r);
      b.textContent = 'Selecciónalo'; return;
    }
    b.textContent = 'Copiado'; b.classList.add('done');
    setTimeout(() => { b.textContent = 'Copiar'; b.classList.remove('done'); }, 2000);
  }));

  /* ---------- vídeo del recorrido ---------- */
  const v = $('#tour'), snd = $('#tourSound'), pau = $('#tourPause');
  const ctl = $('.tour-ctl');
  const noVideo = () => { ctl.hidden = true; };
  v.addEventListener('error', noVideo, true);
  $('source', v)?.addEventListener('error', noVideo);
  // En el móvil, con ahorro de datos o con movimiento reducido no arranca solo: el vídeo no se descarga hasta pulsar.
  const narrow = matchMedia('(max-width: 640px)').matches;
  if (reduce.matches || narrow || navigator.connection?.saveData) { pau.textContent = 'Reproducir'; pau.setAttribute('aria-pressed', 'true'); }
  // Fuera de pantalla se pausa (no gasta batería ni CPU).
  if ('IntersectionObserver' in window) new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) v.pause();
    else if (pau.getAttribute('aria-pressed') !== 'true') v.play().catch(() => { /* el navegador no deja */ });
  }, { threshold: .2 }).observe(v);

  /* ---------- pantallas estrechas: lo largo, plegado ---------- */
  if (narrow) document.querySelectorAll('.req, .fold').forEach(d => { d.open = false; });
  // Al ensanchar, el título de .fold desaparece (site.css): su contenido tiene que quedar abierto.
  matchMedia('(min-width: 641px)').addEventListener('change', e => { if (e.matches) document.querySelectorAll('.fold').forEach(d => { d.open = true; }); });
  const more = $('#compareMore');
  more.hidden = false; // Solo se ve en pantallas estrechas (site.css).
  more.addEventListener('click', () => {
    const all = $('#compare').classList.toggle('all');
    more.setAttribute('aria-expanded', String(all));
    more.textContent = all ? 'Ver menos' : 'Ver la comparación completa';
  });
  snd.addEventListener('click', () => {
    const on = v.muted;
    v.muted = !on;
    if (on) { v.currentTime = 0; v.loop = false; v.play().catch(() => {}); pau.textContent = 'Pausar'; pau.setAttribute('aria-pressed', 'false'); }
    else v.loop = true;
    snd.setAttribute('aria-pressed', String(on));
    snd.textContent = on ? 'Quitar el sonido' : 'Ver con sonido';
  });
  pau.addEventListener('click', () => {
    if (v.paused) { v.play().catch(() => {}); pau.textContent = 'Pausar'; pau.setAttribute('aria-pressed', 'false'); }
    else { v.pause(); pau.textContent = 'Reproducir'; pau.setAttribute('aria-pressed', 'true'); }
  });
  v.addEventListener('ended', () => { v.muted = true; v.loop = true; snd.setAttribute('aria-pressed', 'false'); snd.textContent = 'Ver con sonido'; v.play().catch(() => {}); });
})();
