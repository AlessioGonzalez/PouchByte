// Pruebas de seguridad de la web (sin navegador):
//   - ningún dato que venga del usuario, de la URL, de un error o del contenido entra en el HTML sin escapar;
//   - la web no carga nada de otros dominios (sin CDN) y tiene su Content-Security-Policy;
//   - theme.js impide mostrar la web dentro de un iframe de otro dominio.
//   node --test scripts/test-security.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs, { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = f => readFileSync(path.join(ROOT, f), 'utf8');
// La interfaz: el núcleo (app.js) y una pantalla por archivo (app/*.js), en el orden en que los carga curso.html.
const APP_FILES = [...read('curso.html').matchAll(/<script src="assets\/js\/(app(?:\/[\w-]+)?\.js)"><\/script>/g)].map(m => m[1]);
const APP = APP_FILES.map(f => read('assets/js/' + f)).join('\n');

// Todas las interpolaciones ${...} de un archivo, con su expresión completa (llaves equilibradas).
function interpolations(src) {
  const out = [];
  for (let i = src.indexOf('${'); i >= 0; i = src.indexOf('${', i + 2)) {
    let depth = 1, j = i + 2;
    while (j < src.length && depth) { if (src[j] === '{') depth++; else if (src[j] === '}') depth--; j++; }
    const line = src.slice(0, i).split('\n').length, text = src.split('\n')[line - 1];
    // Una línea marcada "texto plano" construye texto que se escapa más tarde, al pintarlo.
    if (!/\/\/ texto plano/.test(text)) out.push({ expr: src.slice(i + 2, j - 1).trim(), line });
  }
  return out;
}
// Fuentes de datos que no escribe la app: la cuenta, el formulario de sugerencias, la URL, los errores
// y los textos de las lecciones (content/*.js).
const TAINTED = [/Store\.user\.\w+/, /\bsug\.(msg|err|url)\b/, /\bauthError\(/, /error_description/, /\berr(or)?\.message\b/,
  /\bdayTitle\(/, /\bday\.(t|d|h)\b/, /\bdayData\([^)]*\)\.(t|d)\b/, /\bs\.h\b/, /\bit\.(label|sub)\b/, /\bex\.(q|e)\b/, /\bo\.t\b/, /\bd\.t\b/];
// Quita de una expresión lo que es seguro: textos entre comillas, longitudes y llamadas a funciones que escapan
// (esc y las que lo usan por dentro: rich, codeBlock, hl) o que solo eligen una clase (isMono).
function stripSafe(expr) {
  let s = expr.replace(/'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"/g, "''").replace(/[\w.]+\.length\b/g, '0');
  for (let m; (m = /\b(esc|rich|codeBlock|hl|isMono)\(/.exec(s));) {
    let depth = 1, j = m.index + m[0].length;
    while (j < s.length && depth) { if (s[j] === '(') depth++; else if (s[j] === ')') depth--; j++; }
    s = s.slice(0, m.index) + "''" + s.slice(j);
  }
  return s;
}
const tainted = expr => TAINTED.some(re => re.test(stripSafe(expr)));

test('la comprobación distingue lo escapado de lo que no', () => {
  assert.ok(tainted('Store.user.email'));
  assert.ok(tainted('x ? esc(day.t) : day.t'));
  assert.ok(!tainted("x ? t('map.allDone') : esc(dayTitle(cd))"));
  assert.ok(!tainted('sug.msg.length'));
});

test('los datos que no escribe la app se escapan antes de entrar en el HTML', () => {
  const bad = [];
  for (const [name, src] of [...APP_FILES, 'kibi.js', 'kibi-collection.js'].map(f => [f, read('assets/js/' + f)])) for (const { expr, line } of interpolations(src)) {
    // Una interpolación con plantillas anidadas se revisa por dentro: sus ${} ya están en la lista.
    if (expr.includes('`')) continue;
    if (tainted(expr)) bad.push(`${name}:${line}: \${${expr}}`);
  }
  assert.deepEqual(bad, [], 'Interpolaciones sin escapar:\n' + bad.join('\n'));
});

test('esc() escapa los caracteres de HTML', () => {
  const m = APP.match(/const esc = (s => [^\n]+);/);
  assert.ok(m, 'no se encuentra esc() en app.js');
  const esc = eval(m[1]);
  assert.equal(esc(`<img src=x onerror="a('b')">&`), '&lt;img src=x onerror=&quot;a(&#39;b&#39;)&quot;&gt;&amp;');
});

test('sin CDN: las páginas, el service worker y la app solo cargan archivos propios', () => {
  for (const f of ['index.html', 'curso.html', 'privacidad.html']) {
    const html = read(f);
    // rel="canonical" solo nombra la dirección de la página: no carga nada.
    const ext = [...html.matchAll(/<(script|link)\b(?![^>]*rel="canonical")[^>]*\b(src|href)="(https?:)?\/\/[^"]+"/g)].map(m => m[0]);
    assert.deepEqual(ext, [], `${f} carga archivos de otro dominio`);
    // La portada (index.html) no usa el tema de la app: su primer script es assets/site/early.js.
    assert.ok(/<script src="assets\/(js\/theme|site\/early)\.js(\?v=[\d.]+)?"><\/script>/.test(html), `${f} no carga theme.js ni early.js`);
    assert.ok(!/<script>(?!<\/script>)/.test(html), `${f} tiene un script en línea (lo bloquearía la CSP)`);
  }
  assert.ok(!/https?:\/\//.test(read('sw.js').replace(/\/\*[\s\S]*?\*\//g, '')), 'sw.js menciona otro dominio');
  assert.ok(!/cdn\.|jsdelivr|unpkg|googleapis/.test(read('assets/js/store.js') + APP), 'store.js o app.js cargan algo de un CDN');
});

test('todos los scripts de la web son JavaScript válido', () => {
  for (const f of ['theme.js', 'config.js', 'content-api.js', 'i18n.js', 'i18n/es.js', 'i18n/en.js', 'i18n/fr.js', 'i18n/it.js', 'order.js', 'progress.js', 'store.js', 'practice.js', 'kibi.js', 'kibi-collection.js', ...APP_FILES]) {
    assert.doesNotThrow(() => new Function(read('assets/js/' + f)), `assets/js/${f} tiene un error de sintaxis`);
  }
  assert.doesNotThrow(() => new Function(read('sw.js')), 'sw.js tiene un error de sintaxis');
});

test('la interfaz está partida en módulos coherentes: todos cargados y precargados en orden, sin nombres repetidos', () => {
  const dir = fs.readdirSync(path.join(ROOT, 'assets/js/app')).filter(f => f.endsWith('.js')).map(f => 'app/' + f);
  assert.equal(APP_FILES[0], 'app.js', 'el núcleo (app.js) va el primero');
  assert.deepEqual([...APP_FILES.slice(1)].sort(), dir.sort(), 'curso.html no carga todos los archivos de assets/js/app/ (o carga alguno que no existe)');
  const pre = read('sw.js').match(/const CORE = \[([^\]]+)\]/)[1].match(/'assets\/js\/app[^']*'/g).map(x => x.slice(11, -1));
  assert.deepEqual(pre, APP_FILES, 'sw.js debe precargar los mismos módulos que curso.html, en el mismo orden');
  const seen = new Map();
  for (const f of APP_FILES) {
    const src = read('assets/js/' + f);
    assert.match(src, /^\/\*[^]*?\*\/\n'use strict';\n/, `${f}: empieza con un comentario de lo que contiene y 'use strict'`);
    assert.ok(src.split('\n').length <= 400, `${f}: más de 400 líneas; pártelo`);
    for (const m of src.matchAll(/^(?:async )?function ([\w$]+)|^(?:const|let) ([\w$]+) =/gm)) {
      const n = m[1] || m[2];
      assert.ok(!seen.has(n), `${n} está declarado en ${seen.get(n)} y en ${f}`);
      seen.set(n, f);
    }
  }
  // Solo el último arranca la app: así, al llamar a boot(), todos los módulos están cargados.
  assert.deepEqual(APP_FILES.filter(f => /^boot\(\);$/m.test(read('assets/js/' + f))), ['app/events.js']);
  assert.equal(APP_FILES.at(-1), 'app/events.js');
});

test('el despliegue publica todo lo que precarga el service worker (si falta uno, no se instala)', () => {
  const cp = read('.github/workflows/pages.yml').match(/cp -r ([^\n]+) _site\//);
  assert.ok(cp, 'no se encuentra la copia a _site en pages.yml');
  const published = cp[1].split(/\s+/);
  const core = read('sw.js').match(/const CORE = \[([^\]]+)\]/)[1].match(/'([^']+)'/g).map(x => x.slice(1, -1)).filter(f => f !== './');
  for (const f of core) {
    assert.ok(published.includes(f) || published.includes(f.split('/')[0]), `pages.yml no publica ${f}`);
    assert.doesNotThrow(() => read(f), `sw.js precarga ${f}, que no existe`);
  }
});

test('la caché del service worker lleva la misma versión que la app', () => {
  const v = f => (read(f).match(/const VERSION = '([^']+)'/) || [])[1];
  assert.ok(v('assets/js/app.js'), 'falta VERSION en app.js');
  assert.equal(v('sw.js'), v('assets/js/app.js'), 'cambia VERSION en sw.js y en app.js a la vez: si no, los usuarios siguen con la caché vieja');
});

for (const page of ['index.html', 'curso.html']) test(`${page} tiene una CSP estricta para scripts`, () => {
  const m = read(page).match(/http-equiv="Content-Security-Policy" content="([^"]+)"/);
  assert.ok(m, 'falta la meta Content-Security-Policy');
  const csp = m[1];
  assert.match(csp, /default-src 'self'/);
  // Solo la propia web y el CAPTCHA (Cloudflare Turnstile): ningún otro dominio puede ejecutar código.
  assert.match(csp, /script-src 'self'( https:\/\/challenges\.cloudflare\.com)?(;|$)/, "script-src debe ser 'self' (y como mucho el CAPTCHA)");
  assert.doesNotMatch(csp, /unsafe-eval/);
  assert.match(csp, /object-src 'none'/);
  assert.match(csp, /base-uri 'self'/);
});

test('theme.js impide mostrar la web dentro de un iframe de otro dominio', () => {
  const src = read('assets/js/theme.js');
  const run = (top, self) => {
    const de = { dataset: {}, style: {} };
    const win = { top, self, matchMedia: null };
    new Function('window', 'document', 'localStorage', 'location', 'matchMedia', src)(
      win, { documentElement: de, querySelector: () => null }, { getItem: () => null }, { origin: 'https://nibble.test', href: 'https://nibble.test/' }, null);
    return de.style.display;
  };
  const me = { location: { origin: 'https://nibble.test' } };
  assert.equal(run(me, me), undefined, 'sin iframe, la página se muestra');
  const foreign = { get location() { throw new Error('cross-origin'); } };
  assert.equal(run(foreign, {}), 'none', 'dentro de un iframe ajeno, la página se oculta');
});

// Cloudflare sirve /privacidad.html como /privacidad (redirección 308): una regla solo con .html no protege la página.
test('_headers: cada página publicada lleva las cabeceras contra marcos ajenos en sus dos rutas, y todo lleva HSTS', () => {
  const rules = {};
  let cur = null;
  for (const line of read('_headers').split('\n')) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    if (!/^\s/.test(line)) { cur = rules[line.trim()] = rules[line.trim()] || []; continue; }
    cur.push(line.trim());
  }
  const all = rules['/*'] || [];
  for (const h of ['Strict-Transport-Security: max-age=31536000', 'X-Content-Type-Options: nosniff', 'Cross-Origin-Opener-Policy: same-origin'])
    assert.ok(all.some(l => l.startsWith(h)), `/* sin ${h}`);
  const pages = read('.github/workflows/pages.yml').match(/cp -r ([^\n]+) _site\//)[1].split(/\s+/).filter(f => f.endsWith('.html'));
  assert.ok(pages.includes('index.html') && pages.includes('curso.html') && pages.includes('sandbox.html'));
  for (const f of pages) {
    const name = f.replace(/\.html$/, ''), paths = f === 'index.html' ? ['/', '/index.html'] : ['/' + name, '/' + f];
    for (const p of paths) {
      const r = rules[p] || [];
      if (f === 'sandbox.html') assert.ok(r.includes("Content-Security-Policy: frame-ancestors 'self'"), `${p}: frame-ancestors 'self'`);
      else assert.ok(r.includes('X-Frame-Options: DENY') && r.includes("Content-Security-Policy: frame-ancestors 'none'"), `${p}: sin protección contra marcos`);
    }
  }
});

test('el manifiesto es válido y sus iconos existen (la web se puede instalar)', () => {
  const m = JSON.parse(read('manifest.webmanifest'));
  assert.ok(m.name && m.display === 'standalone');
  assert.equal(m.start_url, './curso.html');
  for (const size of ['192x192', '512x512']) assert.ok(m.icons.some(i => i.sizes === size), `falta el icono ${size}`);
  for (const i of m.icons) assert.ok(read(i.src).length > 0, `${i.src} está vacío`);
});

test('robots.txt, sitemap.xml y 404.html existen y se publican', () => {
  const published = read('.github/workflows/pages.yml').match(/cp -r ([^\n]+) _site\//)[1].split(/\s+/);
  for (const f of ['404.html', 'robots.txt', 'sitemap.xml', 'manifest.webmanifest']) assert.ok(published.includes(f), `pages.yml no publica ${f}`);
  assert.match(read('robots.txt'), /^Sitemap: https:\/\/pouchbyte\.com\/sitemap\.xml$/m);
  const urls = [...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
  assert.deepEqual(urls, ['https://pouchbyte.com/', 'https://pouchbyte.com/curso', 'https://pouchbyte.com/privacidad']);
  // La 404 se sirve en cualquier ruta (/a/b/c): sus archivos y enlaces tienen que empezar por /.
  const html = read('404.html');
  assert.match(html, /<meta name="robots" content="noindex">/);
  for (const [, u] of html.matchAll(/(?:href|src)="([^"]+)"/g)) assert.ok(u.startsWith('/') || u.startsWith('#'), `404.html: ${u} no es absoluta`);
});

test('la portada lleva la versión real del curso web en el pie y en sus archivos', () => {
  const v = read('assets/js/app.js').match(/const VERSION = '([^']+)'/)[1];
  assert.ok(read('index.html').includes(`curso web ${v}<`), `pon «curso web ${v}» en el pie de index.html`);
  // Cloudflare deja que el navegador guarde el CSS y el JS 4 horas: la versión en la dirección evita mezclar página nueva y estilo viejo.
  for (const f of ['index.html', '404.html']) for (const [, u] of read(f).matchAll(/(?:href|src)="(\/?assets\/site\/(?:media\/)?[\w-]+\.(?:css|js|mp4)[^"]*)"/g)) assert.ok(u.endsWith(`?v=${v}`), `${f}: a ${u} le falta ?v=${v}`);
});

test('el curso y la portada comparten la paleta de la marca', () => {
  const token = (css, n) => [...css.matchAll(new RegExp(`--${n}:(#[0-9A-Fa-f]{6})`, 'g'))].map(m => m[1].toUpperCase());
  const site = read('assets/site/site.css'), app = read('assets/css/app.css');
  for (const [a, b] of [['petrol-950', 'petrol-950'], ['petrol-900', 'petrol-900'], ['petrol-800', 'petrol-800'], ['petrol-700', 'petrol-700'], ['mint', 'mint'], ['orange', 'cta'], ['orange-600', 'cta-edge'], ['orange-ink', 'cta-ink'], ['paper', 'bg'], ['ink', 'ink'], ['line', 'line']]) {
    const [color] = token(site, a);
    assert.ok(color && token(app, b).includes(color), `--${a} de la portada (${color}) no es --${b} en el curso`);
  }
});
