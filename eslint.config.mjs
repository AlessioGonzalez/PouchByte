// ESLint (npm run lint; también en el CI): errores comunes, nombres sin definir y variables sin usar.
// Los módulos de la interfaz (assets/js/app.js y assets/js/app/*.js) son scripts clásicos que comparten el ámbito global
// (docs/ARQUITECTURA.md). ESLint revisa cada archivo por separado, así que a cada módulo se le pasan como globales los
// nombres de primer nivel que declaran los demás: si uno usa algo que no existe en ninguno, no-undef lo encuentra.
import js from '@eslint/js';
import globals from 'globals';
import * as espree from 'espree';
import { readFileSync, readdirSync } from 'node:fs';

const APP = ['assets/js/app.js', ...readdirSync('assets/js/app').filter(f => f.endsWith('.js')).sort().map(f => 'assets/js/app/' + f)];

// Nombres de primer nivel de un script: funciones, const (solo lectura) y let (se pueden reasignar desde otro módulo).
function topLevel(file) {
  const ast = espree.parse(readFileSync(file, 'utf8'), { ecmaVersion: 'latest', sourceType: 'script' });
  const out = {};
  for (const node of ast.body) {
    if (node.type === 'FunctionDeclaration' || node.type === 'ClassDeclaration') out[node.id.name] = 'readonly';
    if (node.type !== 'VariableDeclaration') continue;
    const mode = node.kind === 'let' ? 'writable' : 'readonly';
    for (const d of node.declarations) {
      if (d.id.type === 'Identifier') out[d.id.name] = mode;
      else if (d.id.type === 'ObjectPattern') for (const p of d.id.properties) out[p.value.name] = mode;
    }
  }
  return out;
}
const NAMES = Object.fromEntries(APP.map(f => [f, topLevel(f)]));
const fromOthers = f => Object.assign({}, ...APP.filter(g => g !== f).map(g => NAMES[g]));

export default [
  // src/, build.js y sintaxis.html son un prototipo antiguo que no se publica.
  { ignores: ['node_modules/', 'assets/vendor/', 'src/', 'build.js', 'sintaxis.html', '_site/', 'test-results/', 'playwright-report/', 'scripts/e2e/undefined/', '.claude/'] },
  js.configs.recommended,
  {
    rules: {
      // Los catch vacíos son a propósito (almacenamiento bloqueado, red caída): la app sigue sin ese dato.
      'no-empty': ['error', { allowEmptyCatch: true }],
      'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none' }],
    },
  },
  { files: ['assets/js/**/*.js', 'assets/site/**/*.js', 'sw.js', 'content/**/*.js'], languageOptions: { sourceType: 'script', globals: globals.browser } },
  { files: ['sw.js'], languageOptions: { globals: globals.serviceworker } },
  { files: ['assets/js/py-worker.js'], languageOptions: { sourceType: 'module', globals: globals.worker } },
  { files: ['assets/js/sandbox.js'], languageOptions: { globals: globals.worker } },
  { files: ['scripts/**/*.mjs', 'scripts/**/*.js', 'eslint.config.mjs', 'supabase/functions/**/*.js'], languageOptions: { sourceType: 'module', globals: globals.node } },
  // Módulos de la interfaz: lo de primer nivel se usa desde otros archivos, así que solo se avisa de lo local sin usar.
  ...APP.map(f => ({
    files: [f],
    languageOptions: { globals: fromOthers(f) },
    rules: { 'no-unused-vars': ['error', { vars: 'local', args: 'none', caughtErrors: 'none' }] },
  })),
];
