/* Nibble: service worker para usar la web sin conexión.
   - Todo se sirve desde la propia web (sin CDN): página, estilos, fuentes, código, supabase-js, iconos y lecciones.
     Se sirve desde la caché al momento y se actualiza por detrás cuando hay red (stale-while-revalidate).
   - La caché lleva la versión de la app (VERSION en app.js): al publicar una versión nueva, cambia el nombre
     y la caché anterior se borra al activarse.
   - assets/vendor/ (CodeMirror, Pyodide: unos 13 MB) va a otra caché que no se borra al cambiar de versión: sus archivos
     llevan la versión en el nombre y no cambian. Se guardan la primera vez que se piden; después funcionan sin conexión.
   - Todo lo demás (la API de Supabase, inicio de sesión, envíos) va siempre a la red y nunca se guarda. */
const VERSION = '4.39.2';
const CACHE = 'nibble-' + VERSION;
// shortcut: las versiones viejas de assets/vendor/ se quedan en esta caché; si se actualiza Pyodide a menudo, borrar las que no usa la app.
const VENDOR = 'nibble-vendor';
const CORE = ['curso.html', 'manifest.webmanifest', 'assets/css/app.css', 'assets/icon.svg',
  'assets/fonts/figtree-latin.woff2', 'assets/fonts/jetbrains-mono-latin.woff2',
  'assets/js/theme.js', 'assets/js/config.js', 'assets/js/content-api.js', 'assets/js/i18n.js', 'assets/js/i18n/es.js', 'assets/js/i18n/en.js', 'assets/js/i18n/fr.js', 'assets/js/i18n/it.js', 'assets/js/order.js', 'assets/js/progress.js',
  'assets/js/store.js', 'assets/js/practice.js', 'assets/js/kibi.js', 'assets/js/kibi-collection.js', 'assets/js/app.js', 'assets/js/app/chrome.js', 'assets/js/app/learn.js', 'assets/js/app/runner.js', 'assets/js/app/workshop.js', 'assets/js/app/wardrobe.js', 'assets/js/app/league.js', 'assets/js/app/profile.js', 'assets/js/app/shell.js', 'assets/js/app/lesson-build.js', 'assets/js/app/lesson.js', 'assets/js/app/landing.js', 'assets/js/app/events.js', 'assets/js/py-worker.js', 'sandbox.html', 'assets/js/sandbox.js', 'assets/vendor/supabase-js-2.121.0.min.js'];

/* Desde la 4.39 la portada (index.html y assets/site/) presenta PouchByte y el curso vive en curso.html.
   La portada va siempre a la red (no se guarda: así se ve al momento cualquier cambio) y, sin conexión, se abre el
   curso guardado. El ámbito sigue siendo toda la web porque sandbox.html (donde se ejecuta el código) está en la raíz. */
const ROOT = new URL('./', self.location).pathname;
const isLanding = p => p === ROOT || p === ROOT + 'index.html' || p.startsWith(ROOT + 'assets/site/');
// Cloudflare sirve curso.html como /curso (redirige): una respuesta redirigida no vale para abrir una página.
const plain = async res => (res && res.redirected ? new Response(await res.blob(), { status: res.status, statusText: res.statusText, headers: res.headers }) : res);

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(async c => {
    // cache: 'reload': siempre del servidor, nunca de la caché HTTP del navegador (si no, una versión nueva podía guardar archivos viejos).
    await c.addAll(CORE.map(u => new Request(u, { cache: 'reload' })));
    await c.put('curso.html', await plain(await c.match('curso.html')));
    // Temario y Taller llevan ?v=VERSION: los que había en la caché anterior se piden con la versión nueva.
    const old = (await caches.keys()).filter(k => k.startsWith('nibble-') && k !== CACHE && k !== VENDOR), want = new Set();
    for (const k of old) for (const r of await (await caches.open(k)).keys()) {
      const u = new URL(r.url);
      if (u.pathname.includes('/content/')) want.add(u.pathname + '?v=' + VERSION);
    }
    // Una descarga anterior de la tienda también necesita el nuevo catálogo al actualizar.
    if ([...want].some(u => u.includes('/content/workshop/'))) want.add('content/workshop/projects.js?v=' + VERSION);
    await Promise.allSettled([...want].map(u => c.add(u)));
  }).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== VENDOR).map(k => caches.delete(k))))
    .then(() => self.clients.claim())
    // Al actualizar desde la 4.38 o antes, una pestaña abierta en la raíz era la app: se recarga y ya ve la portada.
    .then(() => self.clients.matchAll({ type: 'window' }))
    .then(cs => cs.forEach(c => { if (isLanding(new URL(c.url).pathname)) c.navigate(c.url).catch(() => { /* pestaña cerrada */ }); })));
});
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  if (isLanding(url.pathname)) {
    if (req.mode === 'navigate') e.respondWith(fetch(req).catch(() => caches.open(CACHE).then(c => c.match('curso.html')).then(r => r || Response.error())));
    return;
  }
  if (url.pathname.includes('/assets/vendor/')) {
    e.respondWith(caches.open(VENDOR).then(async cache => (await cache.match(req)) || (await caches.match(req)) /* supabase-js se precarga en CACHE */ || fetch(req).then(res => { if (res.ok) cache.put(req, res.clone()); return res; })));
    return;
  }
  e.respondWith(caches.open(CACHE).then(async cache => {
    const hit = await cache.match(req, { ignoreSearch: req.mode === 'navigate' });
    const net = fetch(req).then(res => {
      if (res.ok) cache.put(req, res.clone());
      return res;
    }).catch(() => hit || (req.mode === 'navigate' ? cache.match('curso.html').then(plain) : Response.error()));
    return hit || net;
  }));
});
