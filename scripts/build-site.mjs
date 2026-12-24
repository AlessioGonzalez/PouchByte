// Une el código del curso en la copia que se publica: node scripts/build-site.mjs _site
// curso.html carga una veintena de scripts pequeños y en el móvil llegan uno detrás de otro. Aquí se juntan en
// assets/js/curso.js, en el mismo orden, y se comprimen (también app.css). El repositorio se queda como está:
// para trabajar en local no hace falta ejecutar esto.
//   - theme.js y config.js van aparte: el primero corre antes de pintar y el segundo lo escribe el workflow.
//   - Los archivos sueltos siguen publicados: quien tenga una versión anterior guardada todavía los pide.
//   - El service worker precarga el archivo unido en lugar de los sueltos.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { transformSync } from 'esbuild';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = process.argv[2] && path.resolve(process.argv[2]);
if (!dir || dir === ROOT || !fs.existsSync(path.join(dir, 'curso.html'))) {
  console.error('Uso: node scripts/build-site.mjs <carpeta con una copia de la web> (nunca la raíz del repositorio)');
  process.exit(1);
}
const file = f => path.join(dir, f), read = f => fs.readFileSync(file(f), 'utf8');
const must = (ok, msg) => { if (!ok) throw new Error(msg); };

const version = read('sw.js').match(/const VERSION = '([\d.]+)'/)[1];
const JS = `assets/js/curso.js?v=${version}`, CSS = `assets/css/app.css?v=${version}`;
let html = read('curso.html'), sw = read('sw.js');
must(!html.includes('assets/js/curso.js'), 'esta copia ya está unida');

const tag = f => `<script src="${f}"></script>\n`;
const files = [...html.matchAll(/<script src="(assets\/js\/[^"]+)"><\/script>/g)].map(m => m[1])
  .filter(f => !/\/(theme|config)\.js$/.test(f));
must(files.length > 15 && files.at(-1) === 'assets/js/app/events.js', 'curso.html no carga los scripts esperados');

// Son scripts clásicos que comparten el ámbito global: esbuild no cambia los nombres de fuera de las funciones.
// 'use strict' va delante porque, a mitad de archivo, el de cada módulo no tendría efecto.
const js = transformSync(`'use strict';\n${files.map(read).join('\n;\n')}`, { minify: true, charset: 'utf8', target: 'es2022', legalComments: 'none' });
must(/^"use strict";/.test(js.code), 'el código unido no empieza en modo estricto');
fs.writeFileSync(file('assets/js/curso.js'), js.code);
const css = transformSync(read('assets/css/app.css'), { loader: 'css', minify: true, charset: 'utf8', legalComments: 'none' });
fs.writeFileSync(file('assets/css/app.css'), css.code);
for (const w of [...js.warnings, ...css.warnings]) console.warn(w.text);

for (const f of files) {
  must(html.split(tag(f)).length === 2, `curso.html: ${f} no aparece una sola vez`);
  html = html.replace(tag(f), f === files.at(-1) ? tag(JS) : '');
  must(sw.split(`'${f}'`).length === 2, `sw.js: ${f} no aparece una sola vez`);
  sw = sw.replace(new RegExp(`'${f.replace(/[.]/g, '\\.')}'(,\\s*)?`), f === files.at(-1) ? `'${JS}'$1` : '');
}
must(html.includes('href="assets/css/app.css"') && sw.includes("'assets/css/app.css'"), 'falta app.css en curso.html o sw.js');
html = html.replace('href="assets/css/app.css"', `href="${CSS}"`);
sw = sw.replace("'assets/css/app.css'", `'${CSS}'`);
new Function(sw); // un error de sintaxis aquí dejaría la web sin modo sin conexión
fs.writeFileSync(file('curso.html'), html);
fs.writeFileSync(file('sw.js'), sw);
console.log(`Curso ${version}: ${files.length} scripts en uno, ${Math.round(js.code.length / 1024)} KB; app.css, ${Math.round(css.code.length / 1024)} KB`);
