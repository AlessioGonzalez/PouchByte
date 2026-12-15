// Ejecuta la solución (sol) de cada programa contra sus pruebas: los pasos del Taller de Kibi (content/workshop/)
// y los programas del editor de cada día (day.lab en content/<curso>/es.js), con python3, node, javac y g++.
//   node scripts/check-code.mjs              -> lo que haya instalado; avisa de lo que se salta
//   node scripts/check-code.mjs --require-all -> falla si falta algún compilador (lo usa el CI)
// También comprueba que cada paso del Taller tiene sus textos en los 4 idiomas.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const requireAll = process.argv.includes('--require-all');
const errors = [], skipped = new Set();
const norm = s => String(s || '').replace(/\r\n?/g, '\n').split('\n').map(l => l.trimEnd()).join('\n').trimEnd();
const has = (cmd, args = ['--version']) => spawnSync(cmd, args, { encoding: 'utf8' }).status === 0;

// Taller
const ctx = vm.createContext({});
for (const f of ['code-1.js', 'code-2.js', 'text.js', 'projects.js']) vm.runInContext(fs.readFileSync(path.join(ROOT, 'content/workshop', f), 'utf8'), ctx);
const WS = ctx.NibbleWorkshop;
const programs = [];
for (const w of WS.workshops) for (const p of w.projects) p.steps.forEach((s, i) => {
  for (const lang of ['python', 'javascript', 'java', 'cpp']) {
    if (w.courses && !w.courses.includes(lang)) continue;
    if (!s.sol[lang]) errors.push(`taller ${p.id} paso ${i + 1}: falta la solución en ${lang}`);
    else programs.push({ where: `taller ${p.id} paso ${i + 1} (${lang})`, lang, code: s.sol[lang], tests: s.tests });
  }
  for (const loc of ['es', 'en', 'fr', 'it']) for (const k of [`s.${p.id}.${i}`, `s.${p.id}.${i}.i`, `p.${p.id}`, `p.${p.id}.d`, `w.${w.id}`])
    if (!WS.text[loc] || !WS.text[loc][k]) errors.push(`taller: falta el texto ${k} en ${loc}`);
});

for (const course of ['python', 'javascript', 'java', 'cpp']) {
  const ids = WS.workshops.filter(w => !w.courses || w.courses.includes(course)).flatMap(w => w.projects.map(p => p.id));
  if (ids.length !== 20 || new Set(ids).size !== ids.length || ids.some(id => !/^[a-z]+$/.test(id))) errors.push('Catálogo incorrecto en ' + course);
}

// Programas del editor de cada día (la solución es la misma en los 4 idiomas: se comprueba la versión en español).
const C = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets/js/content-api.js'), 'utf8'), C);
for (const course of ['python', 'javascript', 'java', 'cpp']) {
  vm.runInContext(fs.readFileSync(path.join(ROOT, `content/${course}/es.js`), 'utf8'), C);
  C.Sintaxis.content[course].es.days.forEach((d, i) => (d.lab || []).forEach((e, j) =>
    programs.push({ where: `${course} día ${i + 1} programa ${j + 1}`, lang: course, code: e.sol, tests: e.tests })));
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'nibble-code-'));
const run = (cmd, args, input, cwd = tmp) => spawnSync(cmd, args, { input, cwd, encoding: 'utf8', timeout: 15000, env: { ...process.env, PYTHONIOENCODING: 'utf-8' } });
const py = ['python3', 'python'].find(b => has(b));
const tools = { python: !!py, javascript: true, java: has('javac', ['-version']) && has('java', ['-version']), cpp: has('g++') };
// JavaScript como en sandbox.html: prompt() lee la entrada línea a línea.
const JS_PRE = "const __l = require('fs').readFileSync(0, 'utf8').split('\\n'); if (__l[__l.length - 1] === '') __l.pop();\nglobalThis.prompt = () => (__l.length ? __l.shift() : null);\n";

let n = 0, ran = 0;
for (const pgm of programs) {
  if (!tools[pgm.lang]) { skipped.add(pgm.lang); continue; }
  const dir = path.join(tmp, String(n++)); fs.mkdirSync(dir);
  let exec;
  if (pgm.lang === 'python') { fs.writeFileSync(path.join(dir, 'main.py'), pgm.code); exec = input => run(py, ['-I', 'main.py'], input, dir); }
  else if (pgm.lang === 'javascript') { fs.writeFileSync(path.join(dir, 'main.js'), JS_PRE + `(async () => {\n${pgm.code}\n})();`); exec = input => run(process.execPath, ['main.js'], input, dir); }
  else if (pgm.lang === 'java') {
    fs.writeFileSync(path.join(dir, 'Main.java'), pgm.code);
    const c = run('javac', ['Main.java'], '', dir);
    if (c.status !== 0) { errors.push(`${pgm.where}: no compila\n${c.stderr.trim().split('\n').slice(0, 4).join('\n')}`); continue; }
    exec = input => run('java', ['-cp', dir, 'Main'], input, dir);
  } else {
    fs.writeFileSync(path.join(dir, 'main.cpp'), pgm.code);
    // -std=c++14: lo mismo que acepta el GCC 9 de Judge0 por defecto.
    const c = run('g++', ['-std=c++14', '-Wall', '-O1', 'main.cpp', '-o', 'main'], '', dir);
    if (c.status !== 0) { errors.push(`${pgm.where}: no compila\n${c.stderr.trim().split('\n').slice(0, 4).join('\n')}`); continue; }
    exec = input => run(path.join(dir, 'main'), [], input, dir);
  }
  pgm.tests.forEach((tc, k) => {
    const r = exec(tc.in); ran++;
    if (r.status !== 0) errors.push(`${pgm.where} caso ${k + 1}: termina con error\n${(r.stderr || '').trim().split('\n').slice(-3).join('\n')}`);
    else if (norm(r.stdout) !== norm(tc.out)) errors.push(`${pgm.where} caso ${k + 1}: muestra\n${norm(r.stdout)}\ny se espera\n${norm(tc.out)}`);
  });
}
fs.rmSync(tmp, { recursive: true, force: true });

if (skipped.size) {
  const msg = `Sin ${[...skipped].join(', ')} instalado: esas soluciones no se han ejecutado.`;
  if (requireAll) errors.push(msg); else console.log('Aviso: ' + msg);
}
if (errors.length) { console.error(errors.slice(0, 40).join('\n\n')); console.error(`\n${errors.length} problemas.`); process.exit(1); }
console.log(`OK: ${programs.length} programas, ${ran} casos de prueba ejecutados.`);
