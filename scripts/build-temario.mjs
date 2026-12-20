// Genera assets/site/temario.js (el temario de 30 días que muestra la portada) a partir de content/<curso>/es.js.
// Ejecútalo después de cambiar el título o la descripción de un día: node scripts/build-temario.mjs
// Con --check solo comprueba que el archivo está al día (lo usa el CI).
import { readFileSync, writeFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'assets/site/temario.js');
const out = {};
const any = () => ({});
const Sintaxis = new Proxy({}, {
  get: (_, k) => k === 'addCourse' ? (id, loc, d) => { out[id] = d.days.map(x => [x.t, x.d]); } : any,
});
for (const c of ['python', 'java', 'javascript', 'cpp'])
  runInNewContext(readFileSync(path.join(ROOT, 'content', c, 'es.js'), 'utf8'), { Sintaxis, window: {} });

const text = '/* Temario de 30 días de cada curso, para la portada. Generado por scripts/build-temario.mjs: no lo edites a mano. */\n'
  + 'window.TEMARIO = ' + JSON.stringify(out) + ';\n';
if (process.argv.includes('--check')) {
  if (readFileSync(OUT, 'utf8') !== text) { console.error('assets/site/temario.js no está al día: ejecuta node scripts/build-temario.mjs'); process.exit(1); }
  console.log('temario.js al día');
} else {
  writeFileSync(OUT, text);
  console.log('temario.js:', Object.entries(out).map(([c, d]) => `${c} ${d.length} días`).join(', '));
}
