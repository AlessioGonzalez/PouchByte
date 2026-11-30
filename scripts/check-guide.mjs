// Ejemplos de la guía ("Pruébalo"): cada uno se ejecuta como en la app (Python en Pyodide; JavaScript sin página,
// sin red y con prompt() leyendo la entrada) y no puede fallar. Marcas de cada sección del temario:
//   run: false   no se puede probar en el navegador (comandos, HTML, JSON, la página, la red, paquetes, archivos o
//                varios módulos): la app no enseña el botón "Pruébalo"
//   run: 'prev'  sigue a los pasos anteriores del día: se ejecuta (y se abre en el editor) con su código delante
//   in: '...'    entrada de ejemplo para input() o prompt(), una línea por dato
//   err: 'X'     el ejemplo enseña el error X: tiene que saltar justo ese
// Java y C++ se compilan en el servidor (Judge0) y aquí no se comprueban.
//   node scripts/check-guide.mjs
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LOCALES = ['es', 'en', 'fr', 'it'];
const PYODIDE = path.join(ROOT, 'assets/vendor/pyodide-314.0.7/');

// El código y la entrada con los que se prueba la sección i (lo mismo que abre la app en el editor).
export function tryCode(guide, i) {
  const s = guide[i], parts = s.run === 'prev' ? guide.slice(0, i).filter(g => g.code && g.run !== false) : [];
  parts.push(s);
  return { code: parts.map(g => g.code).join('\n\n'), input: parts.map(g => g.in || '').filter(Boolean).join('\n') };
}

export async function pythonRunner() {
  const { loadPyodide } = await import(pathToFileURL(path.join(PYODIDE, 'pyodide.mjs')).href);
  const py = await loadPyodide({ indexURL: PYODIDE });
  return (code, input) => {
    const lines = String(input || '').split('\n');
    if (lines[lines.length - 1] === '') lines.pop();
    let out = '';
    py.setStdout({ batched: x => { out += x + '\n'; } });
    py.setStderr({ batched: () => {} });
    py.setStdin({ stdin: () => (lines.length ? lines.shift() : undefined) });
    const g = py.globals.get('dict')();
    g.set('__name__', '__main__');
    try { py.runPython(code, { globals: g, filename: '<exec>' }); return { out }; }
    catch (e) {
      const last = String(e.message).trimEnd().split('\n').pop();
      return { out, type: ((last.match(/^([A-Za-z_][\w.]*)/) || [])[1] || 'Error').split('.').pop(), err: last };
    } finally { g.destroy(); }
  };
}

// Como assets/js/sandbox.js: sin página ni red, console con los mismos métodos y prompt() leyendo la entrada.
export function javascriptRunner() {
  let late = null;
  process.on('unhandledRejection', e => { if (late) late.push(e); });
  return async (code, input) => {
    const lines = String(input || '').split('\n');
    if (lines[lines.length - 1] === '') lines.pop();
    let out = '';
    const log = (...a) => { out += a.map(String).join(' ') + '\n'; };
    const box = vm.createContext({
      console: { log, info: log, debug: log, table: log, dir: log, warn: log, error: log, group: log, groupCollapsed: log, groupEnd() {},
        time() {}, timeEnd: k => log(`${k}: 0 ms`), count: k => log(`${k}: 1`), assert: (ok, ...a) => { if (!ok) log('Assertion failed:', ...a); } },
      prompt: () => (lines.length ? lines.shift() : null),
      setTimeout, clearTimeout, setInterval, clearInterval, queueMicrotask, structuredClone, performance, TextEncoder, TextDecoder, URL, Intl,
    });
    const errs = late = [];
    try {
      const p = vm.runInContext(`(async () => {\n${code}\n})()`, box, { timeout: 2000 });
      await Promise.race([p, new Promise(r => setTimeout(r, 1500))]);
      await new Promise(r => setTimeout(r, 50));
    } catch (e) { errs.push(e); }
    late = null;
    const e = errs[0];
    return e ? { out, type: (e && e.name) || 'Error', err: String(e && e.message) } : { out };
  };
}

export function loadGuides(course, locale) {
  const ctx = vm.createContext({});
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets/js/content-api.js'), 'utf8'), ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, `content/${course}/${locale}.js`), 'utf8'), ctx);
  return ctx.Sintaxis.content[course][locale].days.map(d => d.guide || []);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const run = { python: await pythonRunner(), javascript: javascriptRunner() };
  const bad = [];
  let n = 0, skipped = 0;
  for (const course of ['python', 'javascript']) {
    const es = loadGuides(course, 'es');
    for (const l of LOCALES) {
      const guides = loadGuides(course, l);
      if (guides.some((g, k) => g.length !== es[k].length || g.some((s, i) => s.run !== es[k][i].run || s.err !== es[k][i].err))) {
        bad.push(`${course}/${l}: las secciones o sus marcas (run, err) no coinciden con el español`);
        continue;
      }
      for (const [d, guide] of guides.entries()) for (let i = 0; i < guide.length; i++) {
        const s = guide[i];
        if (!s.code) continue;
        if (s.run === false) { skipped++; continue; }
        n++;
        const { code, input } = tryCode(guide, i), r = await run[course](code, input);
        const where = `${course}/${l} día ${d + 1} sección ${i + 1} (${s.h})`;
        if (s.err ? r.type !== s.err : r.type) bad.push(`${where}: ${s.err ? `debería dar ${s.err} y da ${r.type || 'nada'}` : `${r.type}: ${r.err}`}`);
      }
    }
  }
  if (bad.length) { console.error(`${bad.length} ejemplos fallan:\n` + bad.join('\n')); process.exit(1); }
  console.log(`OK: ${n} ejemplos de la guía ejecutados (${skipped} marcados para probar fuera del navegador).`);
}
