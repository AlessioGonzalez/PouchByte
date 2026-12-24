// Servidor estático mínimo para las pruebas de interfaz: sirve la web desde la raíz del repositorio.
// Sin Supabase (config.js vacío): la app funciona en modo local.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

// SITE=_site sirve otra carpeta: la copia ya unida con scripts/build-site.mjs.
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', process.env.SITE || '');
const PORT = +process.env.PORT || 4173;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2',
  '.mjs': 'text/javascript; charset=utf-8', '.wasm': 'application/wasm', '.zip': 'application/zip' };

// Las cabeceras de _headers (las de Cloudflare), para que las pruebas de interfaz corran con las mismas reglas de
// seguridad que la web publicada (marcos, COOP...). Cache-Control no: aquí nunca se guarda nada en caché.
const RULES = [];
for (const line of (await readFile(path.join(ROOT, '_headers'), 'utf8')).split('\n')) {
  if (!line.trim() || line.trim().startsWith('#')) continue;
  if (!/^\s/.test(line)) { RULES.push({ path: line.trim(), h: {} }); continue; }
  const i = line.indexOf(':'), k = line.slice(0, i).trim();
  if (RULES.length && i > 0 && k.toLowerCase() !== 'cache-control') RULES.at(-1).h[k] = line.slice(i + 1).trim();
}
const headersFor = url => Object.assign({}, ...RULES.filter(r => r.path.endsWith('*') ? url.startsWith(r.path.slice(0, -1)) : url === r.path).map(r => r.h));

createServer(async (req, res) => {
  const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  // Como Cloudflare Pages: /curso sirve curso.html.
  const file = path.join(ROOT, url === '/' ? 'index.html' : /^\/[\w-]+$/.test(url) ? url + '.html' : url);
  if (!file.startsWith(ROOT + path.sep)) { res.writeHead(403); res.end(); return; }
  try {
    const body = await readFile(file);
    const type = TYPES[path.extname(file)] || 'application/octet-stream';
    // Comprime el texto como GitHub Pages, para que las medidas de carga se parezcan a la web publicada.
    const gz = /text|javascript|json|svg|manifest/.test(type) && /gzip/.test(req.headers['accept-encoding'] || '');
    res.writeHead(200, Object.assign(headersFor(url), { 'Content-Type': type, 'Cache-Control': 'no-store' }, gz ? { 'Content-Encoding': 'gzip' } : {}));
    res.end(gz ? gzipSync(body) : body);
  } catch (e) {
    // Como Cloudflare Pages: una dirección que no existe responde 404 con 404.html.
    res.writeHead(404, Object.assign(headersFor(url), { 'Content-Type': TYPES['.html'], 'Cache-Control': 'no-store' }));
    res.end(await readFile(path.join(ROOT, '404.html')));
  }
}).listen(PORT, '127.0.0.1', () => console.log(`Nibble en http://127.0.0.1:${PORT}`));
