// Servidor estático mínimo para las pruebas de interfaz: sirve la web desde la raíz del repositorio.
// Sin Supabase (config.js vacío): la app funciona en modo local.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const PORT = +process.env.PORT || 4173;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2',
  '.mjs': 'text/javascript; charset=utf-8', '.wasm': 'application/wasm', '.zip': 'application/zip' };

createServer(async (req, res) => {
  const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const file = path.join(ROOT, url === '/' ? 'index.html' : url);
  if (!file.startsWith(ROOT + path.sep)) { res.writeHead(403); res.end(); return; }
  try {
    const body = await readFile(file);
    const type = TYPES[path.extname(file)] || 'application/octet-stream';
    // Comprime el texto como GitHub Pages, para que las medidas de carga se parezcan a la web publicada.
    const gz = /text|javascript|json|svg|manifest/.test(type) && /gzip/.test(req.headers['accept-encoding'] || '');
    res.writeHead(200, Object.assign({ 'Content-Type': type, 'Cache-Control': 'no-store' }, gz ? { 'Content-Encoding': 'gzip' } : {}));
    res.end(gz ? gzipSync(body) : body);
  } catch (e) { res.writeHead(404); res.end(); }
}).listen(PORT, '127.0.0.1', () => console.log(`Nibble en http://127.0.0.1:${PORT}`));
