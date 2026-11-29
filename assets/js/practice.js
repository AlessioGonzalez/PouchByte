/* Nibble: generador de ejercicios de práctica.
   Crea ejercicios nuevos con valores al azar sobre los temas que el alumno ya ha visto, para que cada
   nivel tenga secciones distintas y no se repitan entre niveles. Cada ejercicio calcula su respuesta,
   así que siempre es correcta. Funciona en el navegador y en Node (scripts/check-practice.mjs).

   NibblePractice.generate(curso, día (1-30), cuántos, rnd, t) -> [ejercicio, ...]
   Los ejercicios tienen la misma forma que los de content/ (mc/out/fill/type). Los de escribir pueden
   llevar `re`: una expresión regular que acepta otras formas válidas de escribir lo mismo. */
(function (g) {
  'use strict';

  /* ---------- sintaxis de cada lenguaje ---------- */
  const LANG = {
    python: {
      show: e => `print(${e})`,
      decl: (v, x) => `${v} = ${x}`, set: (v, x) => `${v} = ${x}`, add: (v, x) => `${v} += ${x}`,
      bool: b => (b ? 'True' : 'False'), boolOpts: b => [b ? 'True' : 'False', b ? 'False' : 'True', b ? 'true' : 'false', b ? '1' : '0'],
      and: 'and', or: 'or', idiv: '//', pow: '**',
    },
    javascript: {
      show: e => `console.log(${e});`,
      decl: (v, x) => `let ${v} = ${x};`, set: (v, x) => `${v} = ${x};`, add: (v, x) => `${v} += ${x};`,
      bool: b => String(b), boolOpts: b => [String(b), String(!b), b ? 'True' : 'False', b ? '1' : '0'],
      and: '&&', or: '||', idiv: null, pow: '**',
    },
    java: {
      show: e => `System.out.println(${e});`,
      decl: (v, x) => `int ${v} = ${x};`, set: (v, x) => `${v} = ${x};`, add: (v, x) => `${v} += ${x};`,
      bool: b => String(b), boolOpts: b => [String(b), String(!b), b ? 'True' : 'False', b ? '1' : '0'],
      and: '&&', or: '||', idiv: '/', pow: null,
    },
    cpp: {
      // << tiene menos prioridad que + - * / %, pero más que las comparaciones: estas van entre paréntesis.
      show: e => `std::cout << ${e} << "\\n";`,
      decl: (v, x) => `int ${v} = ${x};`, set: (v, x) => `${v} = ${x};`, add: (v, x) => `${v} += ${x};`,
      bool: b => (b ? '1' : '0'), boolOpts: b => [b ? '1' : '0', b ? '0' : '1', String(b), String(!b)],
      and: '&&', or: '||', idiv: '/', pow: null,
    },
  };

  // Día del temario desde el que se usa cada familia de ejercicios (por eso strmul solo existe en Python: los otros
  // cursos no enseñan a repetir texto). Se escribe por identificador de día (order.js) y UNLOCK lo convierte a su
  // número actual (1-30): si el temario se reordena, cada familia sigue al día que la enseña.
  const UNLOCK_ID = {
    python: {
      print: 'py-intro', arith: 'py-intro', chain: 'py-intro', strmul: 'py-intro', concat: 'py-vars', vars: 'py-vars',
      varw: 'py-vars', arith2: 'py-operators', cmp: 'py-operators', str: 'py-strings', cond: 'py-conditionals', ifw: 'py-conditionals',
      cond3: 'py-conditionals', loop: 'py-loops', loopw: 'py-loops', loopif: 'py-loops', list: 'py-lists', appendw: 'py-lists',
      setf: 'py-tuples', dict: 'py-dicts', dictw: 'py-dicts', func: 'py-functions', callw: 'py-functions', retw: 'py-functions',
      hof: 'py-comprehensions', exc: 'py-exceptions', cls: 'py-classes', inh: 'py-inheritance',
    },
    javascript: {
      print: 'js-intro', arith: 'js-intro', chain: 'js-intro', concat: 'js-types', vars: 'js-types', varw: 'js-types',
      str: 'js-types', arith2: 'js-booleans', cmp: 'js-booleans', cond: 'js-conditionals', ifw: 'js-conditionals', cond3: 'js-conditionals',
      list: 'js-arrays', appendw: 'js-arrays', loop: 'js-loops', loopw: 'js-loops', loopif: 'js-loops', func: 'js-functions',
      callw: 'js-functions', retw: 'js-functions', dict: 'js-objects', dictw: 'js-objects', hof: 'js-higher-order', setf: 'js-sets-maps',
      exc: 'js-errors', cls: 'js-classes', inh: 'js-classes',
    },
    java: {
      print: 'java-intro', arith: 'java-intro', chain: 'java-intro', concat: 'java-intro', vars: 'java-vars', varw: 'java-vars',
      arith2: 'java-operators', cmp: 'java-operators', str: 'java-strings', list: 'java-arrays', appendw: 'java-arraylist', setf: 'java-sets',
      dict: 'java-maps', dictw: 'java-maps', cond: 'java-conditionals', ifw: 'java-conditionals', cond3: 'java-conditionals', loop: 'java-loops',
      loopw: 'java-loops', loopif: 'java-loops', func: 'java-methods', callw: 'java-methods', retw: 'java-methods', cls: 'java-classes',
      inh: 'java-polymorphism', exc: 'java-exceptions', hof: 'java-streams',
    },
    cpp: {
      print: 'cpp-intro', arith: 'cpp-intro', chain: 'cpp-intro', concat: 'cpp-vars', vars: 'cpp-vars', varw: 'cpp-vars',
      arith2: 'cpp-operators', cmp: 'cpp-operators', str: 'cpp-strings', list: 'cpp-arrays', appendw: 'cpp-vectors', setf: 'cpp-sets',
      dict: 'cpp-maps', dictw: 'cpp-maps', cond: 'cpp-conditionals', ifw: 'cpp-conditionals', cond3: 'cpp-conditionals', loop: 'cpp-loops',
      loopw: 'cpp-loops', loopif: 'cpp-loops', func: 'cpp-functions', callw: 'cpp-functions', retw: 'cpp-functions', ref: 'cpp-references',
      ptr: 'cpp-pointers', cls: 'cpp-classes', inh: 'cpp-polymorphism', exc: 'cpp-exceptions', hof: 'cpp-iterators',
    },
  };
  /* ---------- familias de los temas que no tenían generador ----------
     Una por día, solo en su curso. Cada una calcula su respuesta; check-practice ejecuta las de Python y JavaScript
     y check-compiled compila y ejecuta las de Java y C++. norun: el navegador no puede ejecutarla (sqlite3 en Pyodide). */
  const TOPIC_ID = {
    python: { pyReg: 'py-workshop-register', pyMod: 'py-modules', pyCon: 'py-workshop-contacts', pyFile: 'py-files', pyDate: 'py-datetime', pyRe: 'py-regex',
      pyHof2: 'py-higher-order', pyReq: 'py-venv', pySales: 'py-workshop-sales', pyRows: 'py-pandas', pyJson: 'py-apis', pyHtml: 'py-scraping',
      pyRoute: 'py-build-api', pySql: 'py-sqlite', pyAssert: 'py-pytest', pyShop: 'py-workshop-shop' },
    javascript: { jsReg: 'js-workshop-register', jsDes: 'js-destructuring', jsRe: 'js-regex', jsCon: 'js-workshop-contacts', jsDom: 'js-dom', jsDomEdit: 'js-dom-edit',
      jsEvt: 'js-events', jsJson: 'js-json', jsClo: 'js-closures', jsSales: 'js-workshop-sales', jsProm: 'js-promises', jsAsync: 'js-async', jsMod: 'js-modules',
      jsIter: 'js-iterators', jsNode: 'js-node', jsTest: 'js-testing', jsClean: 'js-clean-code', jsShop: 'js-workshop-shop' },
    java: { jvPkg: 'java-packages', jvEnc: 'java-encapsulation', jvInh: 'java-inheritance', jvGen: 'java-generics', jvDate: 'java-datetime', jvRe: 'java-regex',
      jvFile: 'java-files', jvLam: 'java-lambdas', jvOpt: 'java-optional', jvEnum: 'java-enums', jvThr: 'java-concurrency', jvVer: 'java-build', jvRows: 'java-jdbc',
      jvRoute: 'java-spring', jvShop: 'java-wrapup' },
    cpp: { cpDecl: 'cpp-headers', cpNew: 'cpp-memory', cpStruct: 'cpp-structs', cpCtor: 'cpp-constructors', cpInh: 'cpp-inheritance', cpOver: 'cpp-overloading',
      cpTpl: 'cpp-templates', cpStl: 'cpp-stl', cpSmart: 'cpp-smart-pointers', cpMove: 'cpp-move', cpStream: 'cpp-files', cpThr: 'cpp-concurrency', cpShop: 'cpp-wrapup' },
  };
  for (const c in TOPIC_ID) Object.assign(UNLOCK_ID[c], TOPIC_ID[c]);
  const PEOPLE = ['ana', 'leo', 'kibi', 'mia', 'sam', 'eva', 'max', 'lia', 'noa', 'teo', 'ivy', 'zoe', 'gus', 'ada', 'bo'];
  const PKGS = ['requests', 'flask', 'numpy', 'pandas', 'pytest', 'rich', 'httpx', 'django', 'pillow', 'click'];
  const ROUTES = ['/hello', '/stats', '/users', '/shop', '/seeds', '/about', '/ping', '/score'];
  const WORDS_MOVE = ['kibi', 'pixel', 'seeds', 'radio', 'cloud', 'mango', 'nibble', 'robot', 'byte'];
  // Texto con letras, números y guiones para las expresiones regulares.
  function mixed(ri, pick) {
    const parts = [];
    for (let i = 0, n = ri(2, 4); i < n; i++) parts.push(pick(['ab', 'kibi', 'x', 'id', 'lv', 'zz', 'go']) + (ri(0, 3) ? ri(1, 999) : ''));
    return parts.join('-');
  }
  function topics(course, H) {
    const { ri, pick, out, trace, numOpts, uniq } = H;
    const sample = (a, n) => { const c = a.slice(), r = []; while (r.length < n && c.length) r.push(c.splice(ri(0, c.length - 1), 1)[0]); return r; };
    const numOut = (code, r, near) => out(code, numOpts(r, near), trace(r));
    const strOut = (code, r, others) => out(code, uniq([r, ...others]), trace(r));
    const gcd = (x, y) => (y ? gcd(y, x % y) : x);
    const T = {
      python: {
        pyReg() {
          const ps = [ri(2, 15), ri(2, 15), ri(2, 15)], lim = ri(15, 35), off = ri(1, 6), sum = ps[0] + ps[1] + ps[2], r = sum > lim ? sum - off : sum;
          return numOut(`prices = [${ps.join(', ')}]\ntotal = 0\nfor p in prices:\n    total += p\nif total > ${lim}:\n    total -= ${off}\nprint(total)`, r, [sum, sum - off, sum + off]);
        },
        pyMod() {
          const k = pick(['floor', 'ceil', 'gcd', 'sqrt']), a = ri(10, 99), b = ri(2, 9);
          if (k === 'sqrt') { const n = ri(2, 15); return strOut(`import math\nprint(math.sqrt(${n * n}))`, `${n}.0`, [String(n), String(n * n), `${n}.5`]); }
          if (k === 'gcd') { const b2 = ri(2, 9) * ri(2, 9); return numOut(`import math\nprint(math.gcd(${a}, ${b2}))`, gcd(a, b2), [a, b2, 1]); }
          const r = k === 'floor' ? Math.floor(a / b) : Math.ceil(a / b);
          return numOut(`from math import ${k}\nprint(${k}(${a} / ${b}))`, r, [k === 'floor' ? Math.ceil(a / b) : Math.floor(a / b), a % b, b]);
        },
        pyCon() {
          const names = sample(PEOPLE, 3), vals = names.map(() => ri(10, 99)), has = ri(0, 2) > 0, who = has ? pick(names) : pick(PEOPLE.filter(n => !names.includes(n)));
          const r = has ? vals[names.indexOf(who)] : 0;
          return numOut(`contacts = {${names.map((n, i) => `"${n}": ${vals[i]}`).join(', ')}}\nprint(contacts.get("${who}", 0))`, r, vals.filter(v => v !== r).concat([0]));
        },
        pyFile() {
          const ns = Array.from({ length: ri(2, 5) }, () => ri(1, 30)), sum = ns.reduce((a, b) => a + b, 0);
          if (ri(0, 1)) return numOut(`import io\nf = io.StringIO("${ns.join('\\n')}")\nprint(len(f.readlines()))`, ns.length, [ns.length + 1, ns.length - 1, sum]);
          return numOut(`import io\nf = io.StringIO("${ns.join('\\n')}")\ntotal = 0\nfor line in f:\n    total += int(line)\nprint(total)`, sum, [ns.length, sum + ns[0], Number(ns.join(''))]);
        },
        pyDate() {
          const m = ri(1, 12), d = ri(1, 28), k = ri(1, 40), x = new Date(Date.UTC(2026, m - 1, d + k)), month = ri(0, 1);
          const r = month ? x.getUTCMonth() + 1 : x.getUTCDate();
          return numOut(`from datetime import date, timedelta\nd = date(2026, ${m}, ${d}) + timedelta(days=${k})\nprint(d.${month ? 'month' : 'day'})`, r, month ? [m, m + 1] : [d + k, d]);
        },
        pyRe() {
          const s = mixed(ri, pick), nums = s.match(/\d+/g) || [];
          if (ri(0, 1)) return numOut(`import re\nprint(len(re.findall(r"\\d+", "${s}")))`, nums.length, [nums.join('').length, s.split('-').length]);
          return strOut(`import re\nprint(re.sub(r"\\d", "#", "${s}"))`, s.replace(/\d/g, '#'), [s.replace(/\d+/g, '#'), s.replace(/[a-z]/g, '#'), s]);
        },
        pyHof2() {
          const xs = Array.from({ length: ri(4, 6) }, () => ri(1, 20)), k = ri(2, 5), m = ri(5, 12), ys = xs.filter(x => x > m).map(x => x * k);
          const L = a => `[${a.join(', ')}]`;
          return strOut(`nums = ${L(xs)}\nprint(list(map(lambda x: x * ${k}, filter(lambda x: x > ${m}, nums))))`, L(ys), [L(xs.filter(x => x > m)), L(xs.filter(x => x <= m).map(x => x * k)), L(xs.map(x => x * k))]);
        },
        pyReq() {
          const ps = sample(PKGS, ri(2, 4)), vs = ps.map(() => `${ri(1, 9)}.${ri(0, 30)}`), i = ri(0, ps.length - 1);
          return strOut(`reqs = "${ps.map((p, j) => `${p}==${vs[j]}`).join('\\n')}"\nfor line in reqs.splitlines():\n    name, version = line.split("==")\n    if name == "${ps[i]}":\n        print(version)`, vs[i], vs.filter(v => v !== vs[i]).concat([ps[i], `${ps[i]}==${vs[i]}`]));
        },
        pySales() {
          const q = ri(2, 12), p = ri(2, 25), w = pick(PEOPLE);
          return numOut(`line = "${w},${q},${p}"\nname, qty, price = line.split(",")\nprint(int(qty) * int(price))`, q * p, [q + p, Number(`${q}${p}`)]);
        },
        pyRows() {
          const ns = sample(PEOPLE, 4), ss = ns.map(() => ri(1, 20)), m = ri(4, 12), r = ss.filter(s => s > m).reduce((a, b) => a + b, 0);
          return numOut(`rows = [${ns.map((n, i) => `{"name": "${n}", "sales": ${ss[i]}}`).join(', ')}]\ntotal = sum(r["sales"] for r in rows if r["sales"] > ${m})\nprint(total)`, r, [ss.reduce((a, b) => a + b, 0), ss.filter(s => s > m).length]);
        },
        pyJson() {
          const c = pick(['Lima', 'Madrid', 'Roma', 'Paris', 'Oslo', 'Quito']), tmp = ri(-5, 35), k = ri(1, 9);
          return numOut(`import json\ndata = json.loads('{"city": "${c}", "temp": ${tmp}}')\nprint(data["temp"] + ${k})`, tmp + k, [tmp, tmp - k, Number(`${tmp}${k}`)].filter(n => Number.isInteger(n)));
        },
        pyHtml() {
          const ws = sample(['kibi', 'pixel', 'seeds', 'radio', 'piano', 'cloud', 'mango', 'comet'], ri(2, 5));
          const html = `<ul>${ws.map(w => `<li>${w}</li>`).join('')}</ul>`;
          if (ri(0, 1)) return numOut(`html = "${html}"\nprint(html.count("<li>"))`, ws.length, [ws.length * 2, ws.length + 1]);
          return strOut(`html = "${html}"\nprint(html.split("<li>")[2].split("</li>")[0])`, ws[1], [ws[0], ws[ws.length - 1], '<li>', 'li']);
        },
        pyRoute() {
          const [a, b] = sample(ROUTES, 2), va = pick(['hi', 'ok', 'pong', 'welcome']), vb = ri(100, 999), hit = ri(0, 2);
          const p = hit === 0 ? a : hit === 1 ? b : pick(ROUTES.filter(x => x !== a && x !== b)), r = p === a ? va : p === b ? String(vb) : '404';
          return strOut(`def first():\n    return "${va}"\n\ndef second():\n    return ${vb}\n\nroutes = {"${a}": first, "${b}": second}\npath = "${p}"\nif path in routes:\n    print(routes[path]())\nelse:\n    print(404)`, r, [va, String(vb), '404', p]);
        },
        pySql() {
          const ns = Array.from({ length: ri(3, 6) }, () => ri(1, 30)), m = ri(5, 20), r = ns.filter(n => n > m).length;
          return Object.assign(numOut(`import sqlite3\ncon = sqlite3.connect(":memory:")\ncon.execute("CREATE TABLE t (n INTEGER)")\ncon.executemany("INSERT INTO t VALUES (?)", [${ns.map(n => `(${n},)`).join(', ')}])\nprint(con.execute("SELECT COUNT(*) FROM t WHERE n > ${m}").fetchone()[0])`, r, [ns.length, ns.length - r]), { norun: 1 });
        },
        pyAssert() {
          const a = ri(2, 90), ok = ri(0, 1), e = ok ? a * 2 : a * 2 + pick([-1, 1, 2]);
          return strOut(`def double(x):\n    return x * 2\n\ntry:\n    assert double(${a}) == ${e}\n    print("pass")\nexcept AssertionError:\n    print("fail")`, ok ? 'pass' : 'fail', [ok ? 'fail' : 'pass', 'AssertionError', String(a * 2)]);
        },
        pyShop() {
          const s = ri(3, 20), n = ri(1, 25), r = n > s ? 'no' : String(s - n);
          return strOut(`class Shop:\n    def __init__(self):\n        self.stock = ${s}\n\n    def sell(self, n):\n        if n > self.stock:\n            return "no"\n        self.stock -= n\n        return self.stock\n\nshop = Shop()\nprint(shop.sell(${n}))`, r, [String(s), String(s + n), n > s ? String(s - n) : 'no']);
        },
      },
      javascript: {
        jsReg() {
          const ps = [ri(2, 15), ri(2, 15), ri(2, 15)], lim = ri(15, 35), off = ri(1, 6), sum = ps[0] + ps[1] + ps[2], r = sum > lim ? sum - off : sum;
          return numOut(`const prices = [${ps.join(', ')}];\nlet total = 0;\nfor (const p of prices) total += p;\nif (total > ${lim}) total -= ${off};\nconsole.log(total);`, r, [sum, sum - off, sum + off]);
        },
        jsDes() {
          const [x, y, z] = [ri(1, 20), ri(1, 20), ri(1, 20)];
          if (ri(0, 1)) return numOut(`const [a, , c] = [${x}, ${y}, ${z}];\nconsole.log(a + c);`, x + z, [x + y, x + y + z, y + z]);
          const w = ri(2, 9), d = ri(2, 9), has = ri(0, 1), h = has ? ri(2, 9) : d;
          return numOut(`const { w, h = ${d} } = { w: ${w}${has ? `, h: ${h}` : ''} };\nconsole.log(w * h);`, w * h, [w * (has ? d : h + 1), w + h, w]);
        },
        jsRe() {
          const s = mixed(ri, pick), nums = s.match(/\d+/g) || [];
          if (ri(0, 1)) return numOut(`const s = "${s}";\nconsole.log((s.match(/\\d+/g) || []).length);`, nums.length, [nums.join('').length, s.split('-').length]);
          return strOut(`const s = "${s}";\nconsole.log(s.replace(/\\d/g, "#"));`, s.replace(/\d/g, '#'), [s.replace(/\d/, '#'), s.replace(/\d+/g, '#'), s]);
        },
        jsCon() {
          const names = sample(PEOPLE, 3), vals = names.map(() => ri(10, 99)), has = ri(0, 2) > 0, who = has ? pick(names) : pick(PEOPLE.filter(n => !names.includes(n)));
          const r = has ? vals[names.indexOf(who)] : 0;
          return numOut(`const contacts = { ${names.map((n, i) => `${n}: ${vals[i]}`).join(', ')} };\nconsole.log(contacts["${who}"] ?? 0);`, r, vals.filter(v => v !== r).concat([0]));
        },
        jsDom() {
          const ids = sample(['title', 'menu', 'score', 'seeds', 'kibi', 'footer'], 3), txt = ids.map(() => pick(['Hi', 'Play', 'Go', 'Save', 'Next', 'Shop', 'Help'])), i = ri(0, 2);
          return strOut(`const page = [${ids.map((id, j) => `{ id: "${id}", textContent: "${txt[j]}" }`).join(', ')}];\nconst el = page.find(e => e.id === "${ids[i]}");\nel.textContent += "!";\nconsole.log(el.textContent);`, `${txt[i]}!`, [txt[i], `${ids[i]}!`, ...txt.filter(x => x !== txt[i]).map(x => x + '!')]);
        },
        jsDomEdit() {
          const ws = sample(WORDS, 2), tag = pick(['li', 'p', 'b', 'i', 'h2', 'span']);
          const r = ws.map(w => `<${tag}>${w}</${tag}>`).join('');
          return strOut(`const items = ["${ws[0]}", "${ws[1]}"];\nconst html = items.map(t => "<${tag}>" + t + "</${tag}>").join("");\nconsole.log(html);`, r, [ws.join(''), ws.map(w => `<${tag}>${w}`).join(''), ws.map(w => `<${tag}>${w}</${tag}>`).join(',')]);
        },
        jsEvt() {
          const a = ri(2, 20), b = ri(2, 9), first = ri(0, 1), r = first ? a * b : a;
          return numOut(`const handlers = [];\nfunction on(fn) {\n  handlers.push(fn);\n}\nlet clicks = 0;\n${first ? `on(() => { clicks += ${a}; });\non(() => { clicks *= ${b}; });` : `on(() => { clicks *= ${b}; });\non(() => { clicks += ${a}; });`}\nhandlers.forEach(h => h());\nconsole.log(clicks);`, r, first ? [a, a + b] : [a * b, b]);
        },
        jsJson() {
          const n = ri(1, 50), k = ri(1, 9), w = pick(PEOPLE);
          if (ri(0, 1)) return numOut(`const data = JSON.parse('{"name":"${w}","seeds":${n}}');\ndata.seeds += ${k};\nconsole.log(data.seeds);`, n + k, [n, Number(`${n}${k}`)]);
          return strOut(`const data = { name: "${w}", seeds: ${n} };\nconsole.log(JSON.stringify(data));`, `{"name":"${w}","seeds":${n}}`, [`{name:"${w}",seeds:${n}}`, `{"name":"${w}","seeds":"${n}"}`, '[object Object]']);
        },
        jsClo() {
          const a = ri(0, 20), s = ri(1, 9), calls = ri(1, 3), r = a + s * (calls + 1);
          return numOut(`function makeCounter(start) {\n  let n = start;\n  return () => (n += ${s});\n}\nconst next = makeCounter(${a});\n${'next();\n'.repeat(calls)}console.log(next());`, r, [a + s, a + s * calls, a]);
        },
        jsSales() {
          const q = ri(2, 12), p = ri(2, 25), w = pick(PEOPLE);
          return numOut(`const line = "${w},${q},${p}";\nconst [name, qty, price] = line.split(",");\nconsole.log(Number(qty) * Number(price));`, q * p, [q + p, Number(`${q}${p}`)]);
        },
        jsProm() {
          if (ri(0, 1)) { const a = ri(1, 30), k = ri(2, 9); return numOut(`Promise.resolve(${a})\n  .then(x => x * ${k})\n  .then(x => console.log(x + 1));`, a * k + 1, [a * k, a + k + 1]); }
          const [x, y, z] = sample(['A', 'B', 'C', 'D', 'E'], 3);
          return strOut(`console.log("${x}");\nPromise.resolve().then(() => console.log("${y}"));\nconsole.log("${z}");`, `${x}\n${z}\n${y}`, [`${x}\n${y}\n${z}`, `${y}\n${x}\n${z}`, `${x}\n${z}`]);
        },
        jsAsync() {
          const a = ri(2, 50), k = ri(2, 9);
          return numOut(`async function getSeeds() {\n  return ${a};\n}\nasync function main() {\n  const n = await getSeeds();\n  console.log(n * ${k});\n}\nmain();`, a * k, [a, a + k]);
        },
        jsMod() {
          const a = ri(2, 20), b = ri(2, 20), f = pick(['add', 'mul']);
          return numOut(`const math = { add: (x, y) => x + y, mul: (x, y) => x * y };\nconst { ${f} } = math;\nconsole.log(${f}(${a}, ${b}));`, f === 'add' ? a + b : a * b, [f === 'add' ? a * b : a + b, a]);
        },
        jsIter() {
          const n = ri(3, 8), k = ri(2, 9), off = ri(0, 9), ys = Array.from({ length: n }, (_, i) => (i + 1) * k + off);
          return strOut(`function* steps(n) {\n  for (let i = 1; i <= n; i++) yield i * ${k}${off ? ` + ${off}` : ''};\n}\nconsole.log([...steps(${n})].join(","));`, ys.join(','), [ys.slice(1).join(','), Array.from({ length: n }, (_, i) => i * k + off).join(','), String(n * k + off)]);
        },
        jsNode() {
          const a = ri(1, 50), b = ri(1, 50);
          return numOut(`const argv = ["node", "app.js", "${a}", "${b}"];\nconst [, , x, y] = argv;\nconsole.log(Number(x) + Number(y));`, a + b, [Number(`${a}${b}`), a, b]);
        },
        jsTest() {
          const a = ri(1, 30), b = ri(1, 30), ok = ri(0, 1), e = ok ? a + b : a + b + pick([-1, 1, 10]);
          return strOut(`function sum(a, b) {\n  return a + b;\n}\nconst ok = sum(${a}, ${b}) === ${e};\nconsole.log(ok ? "pass" : "fail");`, ok ? 'pass' : 'fail', [ok ? 'fail' : 'pass', 'true', String(a + b)]);
        },
        jsClean() {
          const hi = ri(80, 95), mid = ri(50, 75), s = ri(30, 100), r = s >= hi ? 'A' : s >= mid ? 'B' : 'C';
          return strOut(`function grade(score) {\n  if (score >= ${hi}) return "A";\n  if (score >= ${mid}) return "B";\n  return "C";\n}\nconsole.log(grade(${s}));`, r, ['A', 'B', 'C', 'AB'].filter(x => x !== r));
        },
        jsShop() {
          const s = ri(3, 20), n = ri(1, 25), r = n > s ? 'no' : String(s - n);
          return strOut(`class Shop {\n  constructor() {\n    this.stock = ${s};\n  }\n  sell(n) {\n    if (n > this.stock) return "no";\n    this.stock -= n;\n    return this.stock;\n  }\n}\nconsole.log(new Shop().sell(${n}));`, r, [String(s), String(s + n), n > s ? String(s - n) : 'no']);
        },
      },
      java: {
        jvPkg() {
          const xs = Array.from({ length: ri(3, 5) }, () => ri(1, 50)), s = xs.slice().sort((a, b) => a - b), i = ri(0, xs.length - 1);
          if (ri(0, 1)) return numOut(`int[] a = {${xs.join(', ')}};\njava.util.Arrays.sort(a);\nSystem.out.println(a[${i}]);`, s[i], [xs[i], s[s.length - 1 - i]]);
          const n = -ri(1, 30), a = ri(1, 30), b = ri(1, 30);
          return numOut(`System.out.println(Math.abs(${n}) + Math.max(${a}, ${b}));`, -n + Math.max(a, b), [n + Math.max(a, b), -n + Math.min(a, b)].filter(x => x >= 0));
        },
        jvEnc() {
          const a = ri(1, 50), b = ri(0, 1) ? ri(1, 50) : -ri(1, 20), r = a + (b > 0 ? b : 0);
          return numOut(`static class Account {\n    private int balance;\n    void deposit(int x) {\n        if (x > 0) balance += x;\n    }\n    int getBalance() {\n        return balance;\n    }\n}\n\nAccount acc = new Account();\nacc.deposit(${a});\nacc.deposit(${b});\nSystem.out.println(acc.getBalance());`, r, [a + b, a].filter(x => x >= 0 && x !== r));
        },
        jvInh() {
          const [p, c] = pick([['animal', 'dog'], ['vehicle', 'car'], ['shape', 'circle'], ['pet', 'hamster'], ['device', 'phone'], ['bird', 'duck']]);
          const C = c[0].toUpperCase() + c.slice(1), P = p[0].toUpperCase() + p.slice(1), sep = pick(['-', '+', ':', '/']), n = ri(1, 99);
          return strOut(`static class ${P} {\n    String name() {\n        return "${p}";\n    }\n}\n\nstatic class ${C} extends ${P} {\n    String name() {\n        return "${c}${n}${sep}" + super.name();\n    }\n}\n\nSystem.out.println(new ${C}().name());`, `${c}${n}${sep}${p}`, [`${c}${n}${sep}${c}`, p, `${p}${sep}${c}${n}`]);
        },
        jvGen() {
          const xs = Array.from({ length: ri(2, 5) }, () => ri(1, 99)), first = ri(0, 1), f = first ? 'first' : 'last';
          return numOut(`static <T> T ${f}(List<T> xs) {\n    return xs.get(${first ? '0' : 'xs.size() - 1'});\n}\n\nList<Integer> nums = List.of(${xs.join(', ')});\nSystem.out.println(${f}(nums));`, first ? xs[0] : xs[xs.length - 1], [first ? xs[xs.length - 1] : xs[0], xs.length]);
        },
        jvDate() {
          const m = ri(1, 12), d = ri(1, 28), k = ri(1, 40), x = new Date(Date.UTC(2026, m - 1, d + k)), month = ri(0, 1);
          return numOut(`LocalDate d = LocalDate.of(2026, ${m}, ${d}).plusDays(${k});\nSystem.out.println(d.${month ? 'getMonthValue' : 'getDayOfMonth'}());`, month ? x.getUTCMonth() + 1 : x.getUTCDate(), month ? [m, m + 1] : [d + k, d]);
        },
        jvRe() {
          const s = mixed(ri, pick), n = (s.match(/\d+/g) || []).length;
          return numOut(`Matcher m = Pattern.compile("\\\\d+").matcher("${s}");\nint n = 0;\nwhile (m.find()) n++;\nSystem.out.println(n);`, n, [(s.match(/\d/g) || []).length, s.split('-').length]);
        },
        jvFile() {
          const ns = Array.from({ length: ri(2, 5) }, () => ri(1, 30)), sum = ns.reduce((a, b) => a + b, 0);
          return numOut(`BufferedReader in = new BufferedReader(new StringReader("${ns.join('\\n')}"));\nint total = 0;\nString line;\nwhile ((line = in.readLine()) != null) total += Integer.parseInt(line);\nSystem.out.println(total);`, sum, [ns.length, Number(ns.join(''))]);
        },
        jvLam() {
          const k = ri(2, 6), a = ri(1, 20), b = ri(1, 20);
          return numOut(`Function<Integer, Integer> f = x -> x * ${k};\nBiFunction<Integer, Integer, Integer> g = (x, y) -> x + y;\nSystem.out.println(g.apply(f.apply(${a}), ${b}));`, a * k + b, [(a + b) * k, a + b]);
        },
        jvOpt() {
          const w = ri(0, 3) ? `"${pick(PEOPLE)}${pick(['', 'bit', 'o', 'ito', 'xx', '99', 'kibi'])}"` : 'null', d = ri(0, 9), m = ri(1, 6), len = w === 'null' ? -1 : w.length - 2, r = len > m ? len : d;
          return numOut(`Optional<String> name = Optional.ofNullable(${w});\nSystem.out.println(name.filter(s -> s.length() > ${m}).map(String::length).orElse(${d}));`, r, [len > m ? d : Math.max(len, 0), m, d + 1].filter(x => x !== r));
        },
        jvEnum() {
          const [E, set] = pick([['Size', ['S', 'M', 'L', 'XL', 'XXL']], ['Level', ['EASY', 'MEDIUM', 'HARD', 'EXPERT']], ['Color', ['RED', 'GREEN', 'BLUE', 'GOLD', 'PINK']], ['Day', ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']]]);
          const all = set.slice(0, ri(3, set.length)), i = ri(0, all.length - 1), k = ri(1, 9), r = i * k + all.length;
          return numOut(`enum ${E} {\n    ${all.join(', ')}\n}\n\nSystem.out.println(${E}.${all[i]}.ordinal() * ${k} + ${E}.values().length);`, r, [(i + 1) * k + all.length, i * k, all.length]);
        },
        jvThr() {
          const a = ri(2, 20), b = ri(2, 9);
          return numOut(`int[] box = new int[1];\nThread t = new Thread(() -> box[0] = ${a} * ${b});\nt.start();\nt.join();\nSystem.out.println(box[0]);`, a * b, [0, a + b]);
        },
        jvVer() {
          const v = [ri(1, 9), ri(0, 20), ri(0, 20)], part = ri(0, 2);
          return numOut(`String v = "${v.join('.')}";\nString[] parts = v.split("\\\\.");\nSystem.out.println(Integer.parseInt(parts[${part}]) + 1);`, v[part] + 1, [v[part], v[(part + 1) % 3] + 1]);
        },
        jvRows() {
          const vs = Array.from({ length: 3 }, () => ri(1, 40)), m = ri(5, 30), r = vs.filter(v => v > m).reduce((a, b) => a + b, 0);
          return numOut(`List<int[]> rows = List.of(new int[]{1, ${vs[0]}}, new int[]{2, ${vs[1]}}, new int[]{3, ${vs[2]}});\nint sum = 0;\nfor (int[] r : rows) if (r[1] > ${m}) sum += r[1];\nSystem.out.println(sum);`, r, [vs[0] + vs[1] + vs[2], vs.filter(v => v > m).length]);
        },
        jvRoute() {
          const [a, b] = sample(ROUTES, 2), va = pick(['hi', 'ok', 'pong', 'welcome']), vb = pick(['bye', 'stats', 'list', 'shop']), hit = ri(0, 2);
          const p = hit === 0 ? a : hit === 1 ? b : pick(ROUTES.filter(x => x !== a && x !== b)), r = p === a ? va : p === b ? vb : '404';
          return strOut(`Map<String, String> routes = Map.of("${a}", "${va}", "${b}", "${vb}");\nString path = "${p}";\nSystem.out.println(routes.getOrDefault(path, "404"));`, r, [va, vb, '404', p, 'null']);
        },
        jvShop() {
          const a = ri(1, 40), b = ri(1, 40), c = ri(1, 40), three = ri(0, 1), r = a + b + (three ? c : 0);
          return numOut(`static class Cart {\n    List<Integer> items = new ArrayList<>();\n    void add(int p) {\n        items.add(p);\n    }\n    int total() {\n        int t = 0;\n        for (int p : items) t += p;\n        return t;\n    }\n}\n\nCart cart = new Cart();\ncart.add(${a});\ncart.add(${b});\n${three ? `cart.add(${c});\n` : ''}System.out.println(cart.total());`, r, [three ? a + b : a + b + c, a]);
        },
      },
      cpp: {
        cpDecl() {
          const k = ri(2, 9), a = ri(1, 30);
          return numOut(`int scale(int x);\n\nint scale(int x) {\n    return x * ${k};\n}\n\nstd::cout << scale(${a}) << "\\n";`, a * k, [a + k, a]);
        },
        cpNew() {
          if (ri(0, 1)) { const a = ri(1, 50), b = ri(1, 50); return numOut(`int* p = new int(${a});\n*p += ${b};\nstd::cout << *p << "\\n";\ndelete p;`, a + b, [a, b]); }
          const n = ri(3, 8), k = ri(2, 9);
          return numOut(`int* arr = new int[${n}];\nfor (int i = 0; i < ${n}; i++) arr[i] = i * ${k};\nstd::cout << arr[${n} - 1] << "\\n";\ndelete[] arr;`, (n - 1) * k, [n * k, n - 1]);
        },
        cpStruct() {
          const a = ri(1, 30), b = ri(1, 30), k = ri(1, 9);
          return numOut(`struct Point {\n    int x;\n    int y;\n};\n\nPoint p{${a}, ${b}};\np.x += ${k};\nstd::cout << p.x + p.y << "\\n";`, a + b + k, [a + b, a + k]);
        },
        cpCtor() {
          const a = ri(2, 20), b = ri(2, 20);
          return numOut(`class Box {\npublic:\n    int w, h;\n    Box(int a, int b) : w(a), h(b) {}\n    int area() const {\n        return w * h;\n    }\n};\n\nBox box(${a}, ${b});\nstd::cout << box.area() << "\\n";`, a * b, [a + b, 2 * (a + b)]);
        },
        cpInh() {
          const l = ri(2, 12), w = ri(0, 6), [B, D, fb, fd] = pick([['Animal', 'Bug', 'legs', 'wings'], ['Vehicle', 'Plane', 'wheels', 'engines'], ['Shape', 'Cube', 'sides', 'faces'], ['Robot', 'Drone', 'arms', 'rotors']]);
          return numOut(`class ${B} {\npublic:\n    int ${fb}() {\n        return ${l};\n    }\n};\n\nclass ${D} : public ${B} {\npublic:\n    int ${fd}() {\n        return ${w};\n    }\n};\n\n${D} b;\nstd::cout << b.${fb}() + b.${fd}() << "\\n";`, l + w, [l, w, l * w].filter(x => x !== l + w));
        },
        cpOver() {
          const a = ri(2, 40), w = pick(['ab', 'go', 'hi', 'ok', 'kibi', 'yo']);
          return strOut(`int twice(int x) {\n    return x * 2;\n}\n\nstd::string twice(std::string s) {\n    return s + s;\n}\n\nstd::cout << twice(${a}) << " " << twice("${w}") << "\\n";`, `${a * 2} ${w}${w}`, [`${a}${a} ${w}${w}`, `${a * 2} ${w}`, `${a * 2} ${w}${w}${w}`]);
        },
        cpTpl() {
          if (ri(0, 1)) { const a = ri(1, 99), b = ri(1, 99); return numOut(`template <typename T>\nT bigger(T a, T b) {\n    return a > b ? a : b;\n}\n\nstd::cout << bigger(${a}, ${b}) << "\\n";`, Math.max(a, b), [Math.min(a, b), a + b]); }
          const [x, y] = sample(['kibi', 'pixel', 'apple', 'zebra', 'mango', 'comet'], 2), r = x > y ? x : y;
          return strOut(`template <typename T>\nT bigger(T a, T b) {\n    return a > b ? a : b;\n}\n\nstd::cout << bigger(std::string("${x}"), std::string("${y}")) << "\\n";`, r, [r === x ? y : x, `${x}${y}`, '1']);
        },
        cpStl() {
          const xs = Array.from({ length: ri(4, 6) }, () => ri(1, 30)), kind = ri(0, 2), v = `std::vector<int> v = {${xs.join(', ')}};\n`;
          if (kind === 0) { const s = xs.slice().sort((a, b) => a - b), i = ri(0, xs.length - 1); return numOut(`${v}std::sort(v.begin(), v.end());\nstd::cout << v[${i}] << "\\n";`, s[i], [xs[i], s[s.length - 1 - i]]); }
          if (kind === 1) { const x = pick(xs); return numOut(`${v}std::cout << std::count(v.begin(), v.end(), ${x}) << "\\n";`, xs.filter(y => y === x).length, [xs.length, x]); }
          return numOut(`${v}std::cout << std::accumulate(v.begin(), v.end(), 0) << "\\n";`, xs.reduce((a, b) => a + b, 0), [xs.length, Math.max(...xs)]);
        },
        cpSmart() {
          if (ri(0, 1)) { const a = ri(1, 30), k = ri(2, 6); return numOut(`auto p = std::make_unique<int>(${a});\n*p *= ${k};\nstd::cout << *p << "\\n";`, a * k, [a, a + k]); }
          const n = ri(1, 4), v = ri(1, 50);
          return numOut(`auto a = std::make_shared<int>(${v});\n${Array.from({ length: n }, (_, i) => `auto c${i} = a;\n`).join('')}std::cout << *a + a.use_count() << "\\n";`, v + n + 1, [v + n, v + 1, v]);
        },
        cpMove() {
          const w = pick(WORDS), n = ri(0, 9);
          return numOut(`std::vector<std::string> v(${n});\nstd::string s = "${w}";\nv.push_back(std::move(s));\nstd::cout << v.back().size() + v.size() << "\\n";`, w.length + n + 1, [w.length, n + 1, w.length + n]);
        },
        cpStream() {
          const ns = Array.from({ length: ri(2, 5) }, () => ri(1, 30)), sum = ns.reduce((a, b) => a + b, 0);
          return numOut(`std::istringstream in("${ns.join(' ')}");\nint x, sum = 0;\nwhile (in >> x) sum += x;\nstd::cout << sum << "\\n";`, sum, [ns.length, Number(ns.join(''))]);
        },
        cpThr() {
          const a = ri(2, 20), b = ri(2, 9);
          return numOut(`int result = 0;\nstd::thread t([&result] { result = ${a} * ${b}; });\nt.join();\nstd::cout << result << "\\n";`, a * b, [0, a + b]);
        },
        cpShop() {
          const xs = Array.from({ length: ri(2, 4) }, () => ri(1, 40)), sum = xs.reduce((a, b) => a + b, 0);
          return numOut(`class Cart {\npublic:\n    std::vector<int> items;\n    void add(int p) {\n        items.push_back(p);\n    }\n    int total() const {\n        int t = 0;\n        for (int p : items) t += p;\n        return t;\n    }\n};\n\nCart cart;\n${xs.map(x => `cart.add(${x});\n`).join('')}std::cout << cart.total() << "\\n";`, sum, [sum - xs[0], xs.length]);
        },
      },
    };
    return T[course] || {};
  }

  // Número actual (1-30) del día de cada familia, según order.js.
  const ORDER = g.NibbleOrder || {};
  const UNLOCK = {};
  for (const c in UNLOCK_ID) { UNLOCK[c] = {}; for (const f in UNLOCK_ID[c]) UNLOCK[c][f] = ORDER[c].indexOf(UNLOCK_ID[c][f]) + 1; }

  const TEXTS = ['Kibi', 'Nibble', 'bits', 'byte', 'OK', 'Kibi 2.0', 'debug', 'code', 'A1', 'x = 5', 'loop', 'Game over', 'Level up!',
    'v1.0.3', '3 + 4', 'Error 404', 'Hi, Kibi', 'Score: 100', 'ON', 'OFF', 'Ready', 'Bot-7', 'Unit 42', '#1', '50%', 'start', 'stop', 'pause',
    'Hello', 'Bye!', 'Go, Kibi!', 'Seeds: 12', 'Day 7', 'Ping', 'Pong', 'Turbo', 'Save', 'Load', 'Retry', 'Done!', 'Level 3', 'XP +5', 'Kibi says hi',
    'Ready? Go!', 'Lap 2', 'Coins: 30', 'Map A', 'Zone 51', 'Mode: easy', 'Mode: hard', 'Tick', 'Tock', 'Nibble 4', 'Byte 8', 'Hex FF', 'Port 80',
    'Run!', 'Jump', 'Dash', 'Boss', 'Win', 'Lose', 'Draw', 'Next', 'Back', 'Menu', 'Exit', 'Hi there', 'Night mode', 'Sun', 'Moon', 'Star 5',
    'Seed 99', 'Team B', 'Room 12', 'Hall C', 'Wave 3', 'Round 9', 'Gate 7', 'Box 21', 'Note: hi', 'Tip: save', 'Kibi v3', 'Fix 1', 'Test 2'];
  const WORDS = ['kibi', 'nibble', 'pixel', 'robot', 'laser', 'radio', 'metal', 'piano', 'delta', 'orbit', 'seeds', 'cloud', 'stone', 'tiger', 'lemon',
    'mango', 'river', 'comet', 'eagle', 'frost', 'grape', 'honey', 'jelly', 'koala', 'lunar', 'magic', 'night', 'ocean', 'panda', 'quest', 'rocket',
    'solar', 'tower', 'ultra', 'vivid', 'water', 'zebra', 'apple', 'bread', 'candy'];
  const VARS = ['x', 'y', 'total', 'score', 'level', 'count', 'points', 'speed', 'coins', 'stars', 'steps', 'hits', 'bonus', 'seeds', 'lives', 'gems',
    'width', 'height', 'price', 'age', 'turns', 'laps'];

  /* ---------- utilidades ---------- */
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const uniq = a => [...new Set(a.map(String))];
  // Opciones de una respuesta numérica: la correcta primero y tres errores típicos distintos.
  function numOpts(r, near = []) {
    const s = new Set([String(r)]);
    for (const x of [...near, r + 1, r - 1, r * 2, r + 10, r + 2, r - 2, r * 3]) {
      if (s.size >= 4) break;
      if (Number.isInteger(x) && x >= 0) s.add(String(x));
    }
    return [...s];
  }

  function make(course, day, rnd, t) {
    const Lg = LANG[course];
    // Dificultad: 0 los días 1-10, 1 los días 11-20 y 2 los días 21-30 (números mayores y más pasos).
    const tier = day <= 10 ? 0 : day <= 20 ? 1 : 2;
    const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
    const pick = a => a[Math.floor(rnd() * a.length)];
    const out = (c, o, e, q = '') => ({ t: 'out', q, c, o: uniq(o).slice(0, 4), e, gen: 1 });
    const fill = (c, o, e, q) => ({ t: 'fill', q, c, o: uniq(o).slice(0, 4), e, gen: 1 });
    const write = (q, a, e, re) => ({ t: 'type', q, c: '', a, e, re, line: 'code', gen: 1 });
    const trace = r => t('gen.e.trace', { r });
    const show = e => Lg.show(course === 'cpp' ? `(${e})` : e);
    // Ejercicio de "¿qué muestra?" o, a veces, de completar el hueco del operador.
    const arithLike = (exprOf, ops, cmpt) => {
      const [a, b, op] = [ri(2, 12), ri(2, 9), pick(ops)];
      const r = cmpt(a, b, op), expr = exprOf(a, b, op);
      if (rnd() < 0.4) {
        const others = ops.filter(o => o !== op && cmpt(a, b, o) !== r);
        if (others.length >= 2) return fill(Lg.show(exprOf(a, b, '___')), [op, ...others.slice(0, 3)], t('gen.e.arith', { expr, r }), t('gen.fillFor', { r }));
      }
      return out(Lg.show(course === 'cpp' ? `(${expr})` : expr), numOpts(r, [cmpt(a, b, ops.find(o => o !== op))]), t('gen.e.arith', { expr, r }));
    };
    const calc = (a, b, op) => ({ '+': a + b, '-': a - b, '*': a * b, '%': a % b, '//': Math.floor(a / b), '/': Math.floor(a / b), '**': a ** b }[op]);

    const F = {
      // Escribir la instrucción que muestra un texto.
      print() {
        // Un texto de la lista o una palabra con un número: muchas combinaciones, para que no coincida entre personas.
        const s = rnd() < 0.5 ? pick(TEXTS) : `${pick(WORDS)} ${ri(2, 99)}`;
        const a = {
          python: [`print("${s}")`, `print('${s}')`],
          javascript: [`console.log("${s}");`, `console.log('${s}');`],
          java: [`System.out.println("${s}");`],
          cpp: [`std::cout << "${s}";`, `std::cout << "${s}\\n";`, `std::cout << "${s}" << "\\n";`, `std::cout << "${s}" << std::endl;`],
        }[course];
        const re = course === 'cpp' ? new RegExp(`^(std::)?cout<<"${esc(s.replace(/\s/g, ''))}(\\\\n)?"(<<("\\\\n"|(std::)?endl))?;?$`) : null;
        return write(t('gen.print', { s }), a, t('gen.e.print', { code: a[0] }), re);
      },
      // Operaciones básicas, con prioridad de * sobre + y -.
      arith() {
        if (tier >= 1 && rnd() < 0.5) {
          const [a, b, c, d] = [ri(2, 9), ri(2, 9), ri(2, 5), ri(1, 9)], expr = `(${a} + ${b}) * ${c} - ${d}`, r = (a + b) * c - d;
          return out(show(expr), numOpts(r, [a + b * c - d, (a + b) * (c - d)]), t('gen.e.paren', { expr, r }));
        }
        if (rnd() < 0.5) return arithLike((a, b, op) => `${a} ${op} ${b}`, ['+', '-', '*'], calc);
        const [a, b, c] = [ri(1, 9), ri(2, 6), ri(2, 6)], expr = `${a} + ${b} * ${c}`, r = a + b * c;
        return out(Lg.show(course === 'cpp' ? `(${expr})` : expr), numOpts(r, [(a + b) * c]), t('gen.e.arith', { expr, r }));
      },
      // División entera, resto y potencias.
      arith2() {
        const ops = ['%', Lg.idiv, Lg.pow].filter(Boolean);
        const [a, b] = [ri(7, 30), ri(2, 5)], op = pick(ops), bb = op === '**' ? ri(2, 3) : b, aa = op === '**' ? ri(2, 5) : a;
        const r = calc(aa, bb, op), expr = `${aa} ${op} ${bb}`;
        return out(Lg.show(course === 'cpp' ? `(${expr})` : expr), numOpts(r, [op === '%' ? Math.floor(aa / bb) : aa % bb, aa * bb]), t('gen.e.arith', { expr, r }));
      },
      // Varias cosas en la misma salida.
      chain() {
        const w1 = pick(WORDS), w2 = pick(WORDS.filter(w => w !== w1)), n = ri(1, 99);
        const v = {
          python: rnd() < 0.5 ? [`print("${w1}", ${n})`, `${w1} ${n}`, [`${w1}${n}`, `"${w1}" ${n}`, `${w1}, ${n}`]]
            : [`print("${w1}", "${w2}", sep="-")`, `${w1}-${w2}`, [`${w1} ${w2}`, `${w1}${w2}`, `${w1}-${w2}-`]],
          javascript: [`console.log("${w1}", ${n});`, `${w1} ${n}`, [`${w1}${n}`, `"${w1}" ${n}`, `${w1}, ${n}`]],
          java: [`System.out.print("${w1}");\nSystem.out.println(${n});`, `${w1}${n}`, [`${w1} ${n}`, `${w1}\n${n}`, `${n}${w1}`]],
          cpp: [`std::cout << "${w1}" << ${n} << "${w2}";`, `${w1}${n}${w2}`, [`${w1} ${n} ${w2}`, `${w1}${w2}${n}`, `${w1} << ${n}`]],
        }[course];
        return out(v[0], [v[1], ...v[2]], trace(v[1]));
      },
      // Repetir texto con * (solo Python).
      strmul() {
        const [w, n] = [pick(['ja', 'ok', 'na', 'bit', 'go', 'yo', 'hey', 'la', 'beep', 'pi', 'ha', 'zz', 'ab', 'xo', 'up', 'no', 'si', 'bo', 'ki', 'mu', 'ta', 'ze', 'ro', 'do', 're', 'mi', 'fa', 'lo', 'pa', 'tu']), ri(2, 8)], r = w.repeat(n);
        return out(Lg.show(`"${w}" * ${n}`), [r, `${w}${n}`, `${w} * ${n}`, w.repeat(n + 1)], t('gen.e.strmul', { r }));
      },
      // + entre texto y números.
      concat() {
        const [a, b] = [ri(1, 9), ri(1, 9)];
        if (course === 'python') return out(Lg.show(`"Total:", ${a} + ${b}`), [`Total: ${a + b}`, `Total: ${a}${b}`, `Total:${a + b}`, `"Total:" ${a + b}`], trace(`Total: ${a + b}`));
        if (course === 'cpp') return out(`std::cout << "Total: " << ${a} + ${b} << "\\n";`, [`Total: ${a + b}`, `Total: ${a}${b}`, `Total: ${a} + ${b}`, `${a + b}`], trace(`Total: ${a + b}`));
        if (rnd() < 0.5) return out(Lg.show(`"Total: " + ${a} + ${b}`), [`Total: ${a}${b}`, `Total: ${a + b}`, `Total: ${a} + ${b}`, `${a}${b}`], t('gen.e.concat', { r: `Total: ${a}${b}` }));
        return out(Lg.show(`${a} + ${b} + " total"`), [`${a + b} total`, `${a}${b} total`, `${a} + ${b} total`, `total ${a + b}`], t('gen.e.concat2', { r: `${a + b} total` }));
      },
      // Seguir el valor de variables.
      vars() {
        const [v1, v2] = [pick(VARS), pick(VARS)].map((v, i, arr) => (i && v === arr[0] ? 'y' + 2 : v));
        const n1 = ri(2, 12), n2 = ri(2, 9), mode = ri(0, 2);
        const lines = [Lg.decl(v1, n1), Lg.decl(v2, n2)];
        let r;
        if (mode === 0) { lines.push(Lg.set(v1, `${v1} + ${v2}`)); r = n1 + n2; }
        else if (mode === 1) { lines.push(Lg.add(v1, n2)); lines.push(Lg.set(v2, `${v1} * 2`)); r = (n1 + n2) * 2; lines.push(Lg.show(v2)); return out(lines.join('\n'), numOpts(r, [n2 * 2, n1 * 2]), trace(r)); }
        else { lines.push(Lg.set(v2, v1)); lines.push(Lg.set(v1, n2 + 1)); r = n1; lines.push(Lg.show(v2)); return out(lines.join('\n'), numOpts(r, [n2 + 1, n2]), trace(r)); }
        lines.push(Lg.show(v1));
        return out(lines.join('\n'), numOpts(r, [n1, n2]), trace(r));
      },
      // Escribir la declaración de una variable.
      varw() {
        const v = pick(VARS), n = ri(1, 99);
        const a = {
          python: [`${v} = ${n}`],
          javascript: [`let ${v} = ${n};`, `const ${v} = ${n};`, `var ${v} = ${n};`],
          java: [`int ${v} = ${n};`, `var ${v} = ${n};`],
          cpp: [`int ${v} = ${n};`, `auto ${v} = ${n};`, `int ${v}{${n}};`, `int ${v}(${n});`],
        }[course];
        return write(t('gen.var', { v, n }), a, t('gen.e.var', { code: a[0] }));
      },
      // Comparaciones y lógica: True/False, true/false o 1/0 según el lenguaje.
      cmp() {
        const [a, b, c] = [ri(1, 20), ri(1, 20), ri(1, 20)];
        let expr, r;
        if (rnd() < 0.6) { const op = pick(['>', '<', '>=', '==', '!=']); expr = `${a} ${op} ${b}`; r = { '>': a > b, '<': a < b, '>=': a >= b, '==': a === b, '!=': a !== b }[op]; }
        else { const op = pick([Lg.and, Lg.or]); expr = `${a} > ${b} ${op} ${c} > ${b}`; r = op === Lg.and ? a > b && c > b : a > b || c > b; }
        return out(Lg.show(course === 'cpp' ? `(${expr})` : expr), Lg.boolOpts(r), t('gen.e.bool', { expr, r: Lg.bool(r) }));
      },
      // Métodos de texto: longitud, mayúsculas, un carácter o un trozo.
      str() {
        const w = pick(WORDS), i = ri(0, w.length - 2), kind = pick(course === 'cpp' ? ['len', 'at', 'sub'] : ['len', 'up', 'at', 'sub']);
        const S = `"${w}"`;
        const code = {
          len: { python: `print(len(${S}))`, javascript: `console.log(${S}.length);`, java: `System.out.println(${S}.length());`, cpp: `std::string s = ${S};\nstd::cout << s.size() << "\\n";` },
          up: { python: `print(${S}.upper())`, javascript: `console.log(${S}.toUpperCase());`, java: `System.out.println(${S}.toUpperCase());` },
          at: { python: `print(${S}[${i}])`, javascript: `console.log(${S}[${i}]);`, java: `System.out.println(${S}.charAt(${i}));`, cpp: `std::string s = ${S};\nstd::cout << s[${i}] << "\\n";` },
          sub: { python: `print(${S}[${i}:${i + 2}])`, javascript: `console.log(${S}.slice(${i}, ${i + 2}));`, java: `System.out.println(${S}.substring(${i}, ${i + 2}));`, cpp: `std::string s = ${S};\nstd::cout << s.substr(${i}, 2) << "\\n";` },
        }[kind][course];
        const r = { len: String(w.length), up: w.toUpperCase(), at: w[i], sub: w.slice(i, i + 2) }[kind];
        const wrong = { len: [w.length - 1, w.length + 1, w.length * 2].map(String), up: [w, w[0].toUpperCase() + w.slice(1), w.toUpperCase().slice(0, -1)], at: [w[i + 1], w[i - 1] || w[w.length - 1], String(i)], sub: [w.slice(i, i + 3), w.slice(i + 1, i + 3), w.slice(i - 1 < 0 ? 0 : i - 1, i + 1)] }[kind];
        if (kind === 'len' && rnd() < 0.4) {
          const fc = { python: [`print(___(${S}))`, ['len', 'size', 'length', 'count']], javascript: [`console.log(${S}.___);`, ['length', 'size', 'len', 'count']], java: [`System.out.println(${S}.___());`, ['length', 'size', 'len', 'count']], cpp: [`std::string s = ${S};\nstd::cout << s.___() << "\\n";`, ['size', 'len', 'count', 'lenght']] }[course];
          return fill(fc[0], fc[1], t('gen.e.trace', { r }), t('gen.fillFor', { r }));
        }
        return out(code, [r, ...wrong].filter(x => x !== undefined && x !== ''), trace(r));
      },
      // Listas, arrays y vectores: índices, longitud y añadir al final.
      list() {
        const xs = [ri(1, 9), ri(10, 19), ri(20, 29), ri(30, 39)].slice(0, ri(3, 4)), i = ri(0, xs.length - 1), add = ri(40, 49);
        const kind = pick(['index', 'len', 'last']);
        const L = xs.join(', ');
        let code, r, wrong;
        if (kind === 'index') {
          code = { python: `nums = [${L}]\nprint(nums[${i}])`, javascript: `const nums = [${L}];\nconsole.log(nums[${i}]);`, java: `int[] nums = {${L}};\nSystem.out.println(nums[${i}]);`, cpp: `int nums[] = {${L}};\nstd::cout << nums[${i}] << "\\n";` }[course];
          r = xs[i]; wrong = [xs[i + 1], xs[i - 1], i].filter(x => x !== undefined);
        } else if (kind === 'len' || (course === 'java' && kind === 'last' && rnd() < 0.5)) {
          code = { python: `nums = [${L}]\nnums.append(${add})\nprint(len(nums))`, javascript: `const nums = [${L}];\nnums.push(${add});\nconsole.log(nums.length);`, java: `int[] nums = {${L}};\nSystem.out.println(nums.length);`, cpp: day >= 6 ? `std::vector<int> nums = {${L}};\nnums.push_back(${add});\nstd::cout << nums.size() << "\\n";` : `int nums[] = {${L}};\nstd::cout << nums[0] + nums[${xs.length - 1}] << "\\n";` }[course];
          r = course === 'java' ? xs.length : course === 'cpp' && day < 6 ? xs[0] + xs[xs.length - 1] : xs.length + 1;
          wrong = [xs.length, xs.length + 2, xs.length - 1, add];
        } else {
          code = { python: `nums = [${L}]\nprint(nums[-1])`, javascript: `const nums = [${L}];\nconsole.log(nums[nums.length - 1]);`, java: `int[] nums = {${L}};\nSystem.out.println(nums[nums.length - 1]);`, cpp: `int nums[] = {${L}};\nstd::cout << nums[${xs.length - 1}] << "\\n";` }[course];
          r = xs[xs.length - 1]; wrong = [xs[0], xs[xs.length - 2], xs.length];
        }
        return out(code, uniq([r, ...wrong]).slice(0, 4).length >= 3 ? [r, ...wrong] : numOpts(r), trace(r));
      },
      // Escribir la línea que añade un elemento al final.
      appendw() {
        const n = ri(1, 99);
        const a = { python: [`nums.append(${n})`], javascript: [`nums.push(${n});`], java: [`nums.add(${n});`], cpp: [`nums.push_back(${n});`] }[course];
        return write(t('gen.append', { n, v: 'nums' }), a, t('gen.e.append', { code: a[0] }));
      },
      // Condicionales: qué rama se ejecuta.
      cond() {
        const x = ri(1, 20), k = ri(5, 15), m = ri(2, 4), p = ri(1, 9);
        const big = x > k, r = big ? x * m : x + p;
        const body = {
          python: `x = ${x}\nif x > ${k}:\n    print(x * ${m})\nelse:\n    print(x + ${p})`,
          javascript: `let x = ${x};\nif (x > ${k}) {\n  console.log(x * ${m});\n} else {\n  console.log(x + ${p});\n}`,
          java: `int x = ${x};\nif (x > ${k}) {\n    System.out.println(x * ${m});\n} else {\n    System.out.println(x + ${p});\n}`,
          cpp: `int x = ${x};\nif (x > ${k}) {\n    std::cout << x * ${m} << "\\n";\n} else {\n    std::cout << x + ${p} << "\\n";\n}`,
        }[course];
        return out(body, numOpts(r, [big ? x + p : x * m]), t('gen.e.cond', { r }));
      },
      // Escribir la cabecera de un if.
      ifw() {
        const v = pick(['x', 'score', 'level', 'speed']), n = ri(1, 50);
        const a = course === 'python' ? [`if ${v} > ${n}:`] : [`if (${v} > ${n}) {`, `if (${v} > ${n})`];
        const re = course === 'python' ? new RegExp(`^if\\(?${v}>${n}\\)?:$`) : new RegExp(`^if\\(${v}>${n}\\)\\{?$`);
        return write(t('gen.if', { v, n }), a, t('gen.e.if', { code: a[0] }), re);
      },
      // Bucles: sumas, cuentas y saltos de 2.
      loop() {
        const n = ri(3, [12, 16, 20][tier]), step = pick(tier ? [1, 2, 3] : [1, 2]);
        const st = ri(1, 3);
        let r = 0; for (let i = st; i <= n; i += step) r += i;
        const body = {
          python: step === 1 ? `total = 0\nfor i in range(${st}, ${n + 1}):\n    total += i\nprint(total)` : `total = 0\nfor i in range(${st}, ${n + 1}, ${step}):\n    total += i\nprint(total)`,
          javascript: `let total = 0;\nfor (let i = ${st}; i <= ${n}; i${step === 1 ? '++' : ' += ' + step}) {\n  total += i;\n}\nconsole.log(total);`,
          java: `int total = 0;\nfor (int i = ${st}; i <= ${n}; i${step === 1 ? '++' : ' += ' + step}) {\n    total += i;\n}\nSystem.out.println(total);`,
          cpp: `int total = 0;\nfor (int i = ${st}; i <= ${n}; i${step === 1 ? '++' : ' += ' + step}) {\n    total += i;\n}\nstd::cout << total << "\\n";`,
        }[course];
        let r2 = 0; for (let i = st; i < n; i += step) r2 += i;
        return out(body, numOpts(r, [r2, r + n + 1]), t('gen.e.loop', { r }));
      },
      // Escribir la cabecera de un bucle que se repite n veces.
      loopw() {
        const n = ri(3, 40);
        const a = {
          python: [`for i in range(${n}):`],
          javascript: [`for (let i = 0; i < ${n}; i++) {`],
          java: [`for (int i = 0; i < ${n}; i++) {`],
          cpp: [`for (int i = 0; i < ${n}; i++) {`],
        }[course];
        const re = course === 'python'
          ? new RegExp(`^for([a-z_]\\w*)inrange\\((0,)?${n}\\):$`, 'i')
          : new RegExp(`^for\\((${course === 'javascript' ? 'let|var' : 'int'})([a-z_]\\w*)=0;\\2<${n};(\\2\\+\\+|\\+\\+\\2|\\2\\+=1)\\)\\{?$`, 'i');
        return write(t('gen.loop', { n }), a, t('gen.e.loop2', { code: a[0], n }), re);
      },
      // Funciones: qué devuelven.
      func() {
        const [a, b, c] = [ri(2, 9), ri(2, 9), ri(1, 5)];
        if (tier === 2 && rnd() < 0.5) {
          const [x, y] = [ri(1, 4), ri(2, 4)], inner = x * y + c, r2 = a * inner + c, call = `area(${a}, area(${x}, ${y}))`;
          const defs = {
            python: `def area(w, h):\n    return w * h + ${c}\n\nprint(${call})`,
            javascript: `function area(w, h) {\n  return w * h + ${c};\n}\nconsole.log(${call});`,
            java: `static int area(int w, int h) {\n    return w * h + ${c};\n}\n\nSystem.out.println(${call});`,
            cpp: `int area(int w, int h) {\n    return w * h + ${c};\n}\n\nstd::cout << ${call} << "\\n";`,
          }[course];
          return out(defs, numOpts(r2, [a * x * y + c, a * inner]), t('gen.e.nested', { inner, r: r2 }));
        }
        const r = a * b + c;
        const body = {
          python: `def area(w, h):\n    return w * h + ${c}\n\nprint(area(${a}, ${b}))`,
          javascript: `function area(w, h) {\n  return w * h + ${c};\n}\nconsole.log(area(${a}, ${b}));`,
          java: `static int area(int w, int h) {\n    return w * h + ${c};\n}\n\nSystem.out.println(area(${a}, ${b}));`,
          cpp: `int area(int w, int h) {\n    return w * h + ${c};\n}\n\nstd::cout << area(${a}, ${b}) << "\\n";`,
        }[course];
        if (rnd() < 0.35) {
          const ops = ['*', '+', '-'].filter(o => calc(a, b, o) + c !== r || o === '*');
          if (ops.length === 3) return fill(body.replace('w * h', 'w ___ h'), ops, t('gen.e.func', { r }), t('gen.fillFor', { r }));
        }
        return out(body, numOpts(r, [a * b, a + b + c, a * (b + c)]), t('gen.e.func', { r }));
      },
      // Escribir la llamada a una función y mostrar lo que devuelve.
      callw() {
        const [a, b] = [ri(1, 20), ri(1, 20)], call = `area(${a}, ${b})`;
        const ans = [Lg.show(call)];
        const re = course === 'cpp' ? new RegExp(`^(std::)?cout<<area\\(${a},${b}\\)(<<("\\\\n"|(std::)?endl))?;?$`) : null;
        return write(t('gen.call', { f: 'area', a, b }), ans, t('gen.e.call', { code: ans[0] }), re);
      },
      // Condicional con tres ramas (elif / else if): solo se ejecuta la primera que se cumple.
      cond3() {
        const x = ri(1, 30), [k1, k2] = [ri(15, 25), ri(5, 12)];
        const r = x > k1 ? 'high' : x > k2 ? 'mid' : 'low';
        const body = {
          python: `x = ${x}\nif x > ${k1}:\n    print("high")\nelif x > ${k2}:\n    print("mid")\nelse:\n    print("low")`,
          javascript: `let x = ${x};\nif (x > ${k1}) {\n  console.log("high");\n} else if (x > ${k2}) {\n  console.log("mid");\n} else {\n  console.log("low");\n}`,
          java: `int x = ${x};\nif (x > ${k1}) {\n    System.out.println("high");\n} else if (x > ${k2}) {\n    System.out.println("mid");\n} else {\n    System.out.println("low");\n}`,
          cpp: `int x = ${x};\nif (x > ${k1}) {\n    std::cout << "high" << "\\n";\n} else if (x > ${k2}) {\n    std::cout << "mid" << "\\n";\n} else {\n    std::cout << "low" << "\\n";\n}`,
        }[course];
        return out(body, [r, ...['high', 'mid', 'low'].filter(o => o !== r), 'high\nmid'], t('gen.e.cond3', { r }));
      },
      // Bucle con un if dentro: cuenta solo las vueltas que cumplen la condición.
      loopif() {
        const n = ri(5, [14, 18, 24][tier]), m = pick([2, 3, 4, 5]);
        let r = 0; for (let i = 1; i <= n; i++) if (i % m === 0) r++;
        const body = {
          python: `count = 0\nfor i in range(1, ${n + 1}):\n    if i % ${m} == 0:\n        count += 1\nprint(count)`,
          javascript: `let count = 0;\nfor (let i = 1; i <= ${n}; i++) {\n  if (i % ${m} === 0) {\n    count++;\n  }\n}\nconsole.log(count);`,
          java: `int count = 0;\nfor (int i = 1; i <= ${n}; i++) {\n    if (i % ${m} == 0) {\n        count++;\n    }\n}\nSystem.out.println(count);`,
          cpp: `int count = 0;\nfor (int i = 1; i <= ${n}; i++) {\n    if (i % ${m} == 0) {\n        count++;\n    }\n}\nstd::cout << count << "\\n";`,
        }[course];
        return out(body, numOpts(r, [n, n - r, r + 1]), t('gen.e.loopif', { m, r }));
      },
      // Escribir la línea que devuelve un resultado.
      retw() {
        const [x, y] = pick([['a', 'b'], ['w', 'h'], ['x', 'y'], ['p', 'q'], ['n', 'm'], ['left', 'right'], ['first', 'second'], ['base', 'extra'], ['price', 'tax'],
          ['old', 'gain'], ['top', 'bottom'], ['red', 'blue'], ['day', 'night'], ['cost', 'fee'], ['hp', 'heal'], ['k1', 'k2'], ['seeds', 'more'], ['xp', 'bonus']]);
        const a = [course === 'python' ? `return ${x} + ${y}` : `return ${x} + ${y};`];
        const re = new RegExp(`^return\\(?(${x}\\+${y}|${y}\\+${x})\\)?;?$`);
        return write(t('gen.ret', { a: x, b: y }), a, t('gen.e.ret', { code: a[0] }), re);
      },
      // Conjuntos: no guardan repetidos.
      setf() {
        const base = [ri(1, 9), ri(10, 19), ri(20, 29)], xs = [...base, base[ri(0, 2)], ...(tier ? [base[ri(0, 2)], ri(30, 39)] : [])];
        const extra = rnd() < 0.5 ? base[ri(0, 2)] : ri(40, 49), r = new Set([...xs, extra]).size, L = xs.join(', ');
        const body = {
          python: `s = {${L}}\ns.add(${extra})\nprint(len(s))`,
          javascript: `const s = new Set([${L}]);\ns.add(${extra});\nconsole.log(s.size);`,
          java: `Set<Integer> s = new HashSet<>();\n${xs.map(x => `s.add(${x});`).join('\n')}\ns.add(${extra});\nSystem.out.println(s.size());`,
          cpp: `std::set<int> s = {${L}};\ns.insert(${extra});\nstd::cout << s.size() << "\\n";`,
        }[course];
        return out(body, numOpts(r, [xs.length + 1, xs.length, r + 1]), t('gen.e.set', { r }));
      },
      // Diccionarios, objetos y mapas: leer, cambiar y contar claves.
      dict() {
        const [k1, k2] = [pick(['apple', 'pear', 'kiwi']), pick(['milk', 'bread', 'rice'])], [v1, v2, d] = [ri(1, 9), ri(1, 9), ri(2, 6)];
        const kind = course === 'javascript' && day < 10 ? 'get' : pick(['get', 'len', 'same']);
        let code, r, wrong;
        if (kind === 'get') {
          r = v1 + d; wrong = [v1, d, v2 + d, v1 + d + 1];
          code = {
            python: `stock = {"${k1}": ${v1}, "${k2}": ${v2}}\nstock["${k1}"] += ${d}\nprint(stock["${k1}"])`,
            javascript: `const stock = { ${k1}: ${v1}, ${k2}: ${v2} };\nstock.${k1} += ${d};\nconsole.log(stock.${k1});`,
            java: `Map<String, Integer> stock = new HashMap<>();\nstock.put("${k1}", ${v1});\nstock.put("${k2}", ${v2});\nstock.put("${k1}", stock.get("${k1}") + ${d});\nSystem.out.println(stock.get("${k1}"));`,
            cpp: `std::map<std::string, int> stock = {{"${k1}", ${v1}}, {"${k2}", ${v2}}};\nstock["${k1}"] += ${d};\nstd::cout << stock["${k1}"] << "\\n";`,
          }[course];
        } else {
          // 'same': guardar otra vez una clave que ya existe cambia su valor, no añade otra.
          const key = kind === 'same' ? k1 : 'egg';
          r = kind === 'same' ? 2 : 3; wrong = [kind === 'same' ? 3 : 2, 1, 4];
          code = {
            python: `stock = {"${k1}": ${v1}, "${k2}": ${v2}}\nstock["${key}"] = ${d}\nprint(len(stock))`,
            javascript: `const stock = new Map([["${k1}", ${v1}], ["${k2}", ${v2}]]);\nstock.set("${key}", ${d});\nconsole.log(stock.size);`,
            java: `Map<String, Integer> stock = new HashMap<>();\nstock.put("${k1}", ${v1});\nstock.put("${k2}", ${v2});\nstock.put("${key}", ${d});\nSystem.out.println(stock.size());`,
            cpp: `std::map<std::string, int> stock = {{"${k1}", ${v1}}, {"${k2}", ${v2}}};\nstock["${key}"] = ${d};\nstd::cout << stock.size() << "\\n";`,
          }[course];
        }
        return out(code, uniq([r, ...wrong]).slice(0, 4), t(kind === 'get' ? 'gen.e.dict' : 'gen.e.dictLen', { k: k1, r }));
      },
      // Escribir la línea que guarda un valor con una clave.
      dictw() {
        const k = pick(['kiwi', 'lime', 'plum']), n = ri(1, 20);
        const a = {
          python: [`stock["${k}"] = ${n}`, `stock['${k}'] = ${n}`],
          javascript: [`stock.${k} = ${n};`, `stock["${k}"] = ${n};`, `stock['${k}'] = ${n};`],
          java: [`stock.put("${k}", ${n});`],
          cpp: [`stock["${k}"] = ${n};`],
        }[course];
        return write(t('gen.dict', { k, n, v: 'stock' }), a, t('gen.e.dictw', { code: a[0] }));
      },
      // Recorrer una lista con una función: comprensiones, filter, streams o algoritmos de la STL.
      hof() {
        const xs = [ri(1, 5), ri(6, 10), ri(11, 15), ri(16, 20), ri(21, 25)].slice(0, tier === 2 ? 5 : 4), k = ri(4, 16), L = xs.join(', ');
        const big = xs.filter(x => x > k);
        if (course === 'python') {
          const r = `[${big.map(x => x * 2).join(', ')}]`;
          return out(`nums = [${L}]\nprint([x * 2 for x in nums if x > ${k}])`,
            uniq([r, `[${xs.map(x => x * 2).join(', ')}]`, `[${big.join(', ')}]`, `[${xs.filter(x => x <= k).map(x => x * 2).join(', ')}]`, `[${big.map(x => x * 2 + 1).join(', ')}]`]).slice(0, 4), t('gen.e.hof', { r }));
        }
        const r = big.length, code = {
          javascript: `const nums = [${L}];\nconsole.log(nums.filter(x => x > ${k}).length);`,
          java: `List<Integer> nums = List.of(${L});\nSystem.out.println(nums.stream().filter(x -> x > ${k}).count());`,
          cpp: `std::vector<int> nums = {${L}};\nstd::cout << std::count_if(nums.begin(), nums.end(), [](int x) { return x > ${k}; }) << "\\n";`,
        }[course];
        return out(code, numOpts(r, [xs.length - r, xs.length]), t('gen.e.hof', { r }));
      },
      // Excepciones: qué se muestra cuando la función lanza un error y cuando no.
      exc() {
        const x = rnd() < 0.5 ? -ri(1, 30) : ri(1, 30), m2 = ri(2, 5), bad = x < 0, r = bad ? 'error' : String(x * m2);
        const code = {
          python: `def check(x):\n    if x < 0:\n        raise ValueError("neg")\n    return x * ${m2}\n\ntry:\n    print(check(${x}))\nexcept ValueError:\n    print("error")`,
          javascript: `function check(x) {\n  if (x < 0) throw new Error("neg");\n  return x * ${m2};\n}\ntry {\n  console.log(check(${x}));\n} catch (e) {\n  console.log("error");\n}`,
          java: `static int check(int x) {\n    if (x < 0) throw new IllegalArgumentException("neg");\n    return x * ${m2};\n}\n\ntry {\n    System.out.println(check(${x}));\n} catch (IllegalArgumentException e) {\n    System.out.println("error");\n}`,
          cpp: `int check(int x) {\n    if (x < 0) throw std::invalid_argument("neg");\n    return x * ${m2};\n}\n\ntry {\n    std::cout << check(${x}) << "\\n";\n} catch (const std::invalid_argument& e) {\n    std::cout << "error" << "\\n";\n}`,
        }[course];
        return out(code, uniq([r, bad ? String(x * m2) : 'error', 'neg', `${x * m2}\nerror`]), t(bad ? 'gen.e.excThrow' : 'gen.e.excOk', { r }));
      },
      // Clases: un objeto guarda su estado entre llamadas a sus métodos.
      cls() {
        const [a, b, c] = [ri(1, 9), ri(1, 9), ri(1, 9)], r = a + b + c;
        const code = {
          python: `class Counter:\n    def __init__(self, start):\n        self.n = start\n\n    def add(self, k):\n        self.n += k\n\nc = Counter(${a})\nc.add(${b})\nc.add(${c})\nprint(c.n)`,
          javascript: `class Counter {\n  constructor(start) {\n    this.n = start;\n  }\n  add(k) {\n    this.n += k;\n  }\n}\nconst c = new Counter(${a});\nc.add(${b});\nc.add(${c});\nconsole.log(c.n);`,
          java: `static class Counter {\n    int n;\n    Counter(int start) {\n        n = start;\n    }\n    void add(int k) {\n        n += k;\n    }\n}\n\nCounter c = new Counter(${a});\nc.add(${b});\nc.add(${c});\nSystem.out.println(c.n);`,
          cpp: `class Counter {\npublic:\n    int n;\n    void add(int k) {\n        n += k;\n    }\n};\n\nCounter c;\nc.n = ${a};\nc.add(${b});\nc.add(${c});\nstd::cout << c.n << "\\n";`,
        }[course];
        return out(code, numOpts(r, [a + c, a, b + c]), t('gen.e.cls', { r }));
      },
      // Herencia: la clase hija sustituye un método y hereda el otro.
      inh() {
        const [P, C, s1, s2a] = pick([['Animal', 'Dog', 'hmm', 'woof'], ['Robot', 'Kibi', 'beep', 'nibble'], ['Shape', 'Square', 'shape', 'square'], ['Animal', 'Cat', 'hmm', 'meow'],
          ['Animal', 'Cow', 'hmm', 'moo'], ['Vehicle', 'Car', 'go', 'vroom'], ['Vehicle', 'Bike', 'go', 'ring'], ['Bird', 'Duck', 'tweet', 'quack'], ['Pet', 'Hamster', 'hi', 'squeak'],
          ['Device', 'Phone', 'on', 'ring'], ['Toy', 'Drum', 'tap', 'boom'], ['Clock', 'Alarm', 'tick', 'beep'], ['Instrument', 'Guitar', 'sound', 'strum']]);
        const s2 = s2a + pick(['', '!', '!!', '?', '...', '2', '3']);
        const own = rnd() < 0.6, m = own ? 'sound' : 'kind', r = own ? s2 : 'base';
        const code = {
          python: `class ${P}:\n    def sound(self):\n        return "${s1}"\n\n    def kind(self):\n        return "base"\n\nclass ${C}(${P}):\n    def sound(self):\n        return "${s2}"\n\nx = ${C}()\nprint(x.${m}())`,
          javascript: `class ${P} {\n  sound() {\n    return "${s1}";\n  }\n  kind() {\n    return "base";\n  }\n}\nclass ${C} extends ${P} {\n  sound() {\n    return "${s2}";\n  }\n}\nconst x = new ${C}();\nconsole.log(x.${m}());`,
          java: `static class ${P} {\n    String sound() {\n        return "${s1}";\n    }\n    String kind() {\n        return "base";\n    }\n}\n\nstatic class ${C} extends ${P} {\n    @Override\n    String sound() {\n        return "${s2}";\n    }\n}\n\n${P} x = new ${C}();\nSystem.out.println(x.${m}());`,
          cpp: `class ${P} {\npublic:\n    virtual std::string sound() {\n        return "${s1}";\n    }\n    std::string kind() {\n        return "base";\n    }\n};\n\nclass ${C} : public ${P} {\npublic:\n    std::string sound() override {\n        return "${s2}";\n    }\n};\n\n${C} c;\n${P}& x = c;\nstd::cout << x.${m}() << "\\n";`,
        }[course];
        return out(code, uniq([r, own ? s1 : s2, own ? 'base' : s1, C]), t(own ? 'gen.e.inh' : 'gen.e.inh2', { m, r }));
      },
      // C++: paso por referencia frente a paso por valor.
      ref() {
        const [a, k] = [ri(1, 9), ri(2, 9)], byRef = rnd() < 0.5, r = byRef ? a + k : a;
        const code = `void bump(int${byRef ? '&' : ''} n) {\n    n += ${k};\n}\n\nint x = ${a};\nbump(x);\nstd::cout << x << "\\n";`;
        return out(code, numOpts(r, [byRef ? a : a + k, k]), t(byRef ? 'gen.e.ref' : 'gen.e.val', { r }));
      },
      // C++: cambiar una variable a través de un puntero.
      ptr() {
        const [a, m] = [ri(2, 30), ri(2, 6)], r = a * m;
        const code = `int x = ${a};\nint* p = &x;\n*p = *p * ${m};\nstd::cout << x << "\\n";`;
        return out(code, numOpts(r, [a, m]), t('gen.e.ptr', { r }));
      },
    };
    return Object.assign(F, topics(course, { ri, pick, out, trace, numOpts, uniq }));
  }

  // boost: días (1-30) de los temas que el alumno falla más; sus familias salen el doble.
  function generate(course, day, count, rnd = Math.random, t = k => k, boost = []) {
    if (!LANG[course]) return [];
    const F = make(course, day, rnd, t), un = UNLOCK[course];
    const fams = Object.keys(un).filter(f => un[f] <= day && F[f]);
    if (!fams.length) return [];
    // Peso según la antigüedad del tema: lo de hoy y lo reciente sale más; lo de hace semanas, poco
    // (sigue apareciendo como repaso). Así la dificultad sube con los días.
    const weight = f => { const age = day - un[f]; return (age <= 1 ? 4 : age <= 4 ? 3 : age <= 9 ? 2 : age <= 19 ? 1 : 0.4) * (boost.includes(un[f]) ? 2 : 1); };
    const sum = fams.reduce((acc, f) => acc + weight(f), 0);
    const draw = () => { let x = rnd() * sum; for (const f of fams) { x -= weight(f); if (x < 0) return f; } return fams[fams.length - 1]; };
    const res = [], seen = new Set(), used = {};
    let last = '';
    // Primero, como mucho 2 de cada familia (así un nivel no es todo "muestra el texto…");
    // solo si faltan ejercicios se permiten más.
    for (const cap of [2, Infinity]) {
      for (let tries = 0; res.length < count && tries < count * 20; tries++) {
        const f = draw();
        if ((f === last && fams.length > 1) || (used[f] || 0) >= cap) continue;
        const ex = F[f]();
        const key = ex.t + '|' + ex.c + '|' + ex.q;
        if (seen.has(key)) continue;
        if ((ex.t === 'out' || ex.t === 'fill') && ex.o.length < 3) continue;
        seen.add(key); last = f; used[f] = (used[f] || 0) + 1; ex.fam = f; res.push(ex);
      }
    }
    return res;
  }


  /* ---------- programas: escribir código que se ejecuta de verdad (Python y JavaScript) ----------
     Cada uno pide un programa corto y se corrige por su salida, así que vale cualquier forma de escribirlo.
     { t: 'run', q, start, in, out, sol, e }: in es la entrada (input() o prompt()), out la salida exacta y
     sol una solución, que scripts/check-practice.mjs ejecuta para comprobar que out es correcta. */
  const RUN_UNLOCK_ID = {
    python: { show: 'py-intro', vars: 'py-vars', greet: 'py-strings', word: 'py-strings', parity: 'py-conditionals', count: 'py-loops',
      sum: 'py-loops', list: 'py-lists', dict: 'py-dicts', area: 'py-functions', max: 'py-functions' },
    javascript: { show: 'js-intro', vars: 'js-types', word: 'js-types', parity: 'js-conditionals', count: 'js-loops', sum: 'js-loops',
      list: 'js-arrays', area: 'js-functions', max: 'js-functions', dict: 'js-objects' },
  };
  const RUN_UNLOCK = {};
  for (const c in RUN_UNLOCK_ID) { RUN_UNLOCK[c] = {}; for (const f in RUN_UNLOCK_ID[c]) RUN_UNLOCK[c][f] = (ORDER[c] || []).indexOf(RUN_UNLOCK_ID[c][f]) + 1; }
  const NAMES = ['Ana', 'Leo', 'Mia', 'Hugo', 'Sara', 'Iker', 'Noa', 'Teo'];

  function programs(course, day, count, rnd = Math.random, t = k => k) {
    const un = RUN_UNLOCK[course]; if (!un) return [];
    const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1)), pick = a => a[Math.floor(rnd() * a.length)];
    const py = course === 'python', start = (py ? '# ' : '// ') + t('gen.run.start') + '\n';
    const run = (q, out, sol, e, input = '') => ({ t: 'run', q, start, in: input, out, sol, e, gen: 1 });
    const T = {
      show() {
        const s = pick(TEXTS), a = ri(2, 12), b = ri(2, 12);
        return run(t('gen.run.show', { s, a, b }), `${s}\n${a + b}`,
          py ? `print("${s}")\nprint(${a} + ${b})` : `console.log("${s}");\nconsole.log(${a} + ${b});`, t('gen.run.e.show'));
      },
      vars() {
        const a = ri(2, 15), b = ri(2, 9);
        return run(t('gen.run.vars', { a, b }), String(a * b),
          py ? `price = ${a}\nqty = ${b}\nprint(price * qty)` : `const price = ${a};\nconst qty = ${b};\nconsole.log(price * qty);`, t('gen.run.e.vars'));
      },
      greet() {
        const n = pick(NAMES), hi = t('gen.run.hi');
        return run(t('gen.run.greet', { hi }), `${hi}, ${n}`, `name = input()\nprint("${hi}, " + name)`, t('gen.run.e.greet'), n + '\n');
      },
      word() {
        const w = pick(WORDS);
        return run(t('gen.run.word', { w }), `${w.length}\n${w.toUpperCase()}`,
          py ? `w = "${w}"\nprint(len(w))\nprint(w.upper())` : `const w = "${w}";\nconsole.log(w.length);\nconsole.log(w.toUpperCase());`, t('gen.run.e.word'));
      },
      parity() {
        const n = ri(3, 99), even = t('gen.run.even'), odd = t('gen.run.odd');
        return run(t('gen.run.parity', { n, even, odd }), n % 2 ? odd : even,
          py ? `n = ${n}\nif n % 2 == 0:\n    print("${even}")\nelse:\n    print("${odd}")` : `const n = ${n};\nif (n % 2 === 0) {\n  console.log("${even}");\n} else {\n  console.log("${odd}");\n}`, t('gen.run.e.parity'));
      },
      count() {
        const n = ri(3, 6);
        return run(t('gen.run.count', { n }), Array.from({ length: n }, (_, i) => i + 1).join('\n'),
          py ? `for i in range(1, ${n + 1}):\n    print(i)` : `for (let i = 1; i <= ${n}; i++) {\n  console.log(i);\n}`, t('gen.run.e.count'));
      },
      sum() {
        const n = ri(4, 20);
        return run(t('gen.run.sum', { n }), String(n * (n + 1) / 2),
          py ? `total = 0\nfor i in range(1, ${n + 1}):\n    total += i\nprint(total)` : `let total = 0;\nfor (let i = 1; i <= ${n}; i++) {\n  total += i;\n}\nconsole.log(total);`, t('gen.run.e.sum'));
      },
      list() {
        const v = [ri(1, 20), ri(1, 20), ri(1, 20)];
        return run(t('gen.run.list', { a: v[0], b: v[1], c: v[2] }), `${v[0] + v[1] + v[2]}\n3`,
          py ? `nums = [${v.join(', ')}]\nprint(sum(nums))\nprint(len(nums))` : `const nums = [${v.join(', ')}];\nconsole.log(nums.reduce((s, x) => s + x, 0));\nconsole.log(nums.length);`, t('gen.run.e.list'));
      },
      dict() {
        const a = ri(1, 9), b = ri(10, 30);
        return run(t('gen.run.dict', { a, b }), String(b),
          py ? `prices = {"seed": ${a}, "nut": ${b}}\nprint(prices["nut"])` : `const prices = { seed: ${a}, nut: ${b} };\nconsole.log(prices.nut);`, t('gen.run.e.dict'));
      },
      area() {
        const a = ri(2, 12), b = ri(2, 12);
        return run(t('gen.run.area', { a, b }), String(a * b),
          py ? `def area(w, h):\n    return w * h\n\nprint(area(${a}, ${b}))` : `function area(w, h) {\n  return w * h;\n}\nconsole.log(area(${a}, ${b}));`, t('gen.run.e.area'));
      },
      max() {
        const a = ri(1, 50), b = ri(1, 50);
        return run(t('gen.run.max', { a, b }), String(Math.max(a, b)),
          py ? `def bigger(a, b):\n    if a > b:\n        return a\n    return b\n\nprint(bigger(${a}, ${b}))` : `function bigger(a, b) {\n  return a > b ? a : b;\n}\nconsole.log(bigger(${a}, ${b}));`, t('gen.run.e.max'));
      },
    };
    // Los temas recientes salen más; nunca dos iguales seguidos.
    const fams = Object.keys(un).filter(f => un[f] > 0 && un[f] <= day && T[f]);
    if (!fams.length) return [];
    const res = [];
    for (let i = 0, last = ''; res.length < count && i < count * 10; i++) {
      const recent = fams.filter(f => day - un[f] <= 4), f = rnd() < 0.6 && recent.length ? pick(recent) : pick(fams);
      if (f === last && fams.length > 1) continue;
      const ex = T[f](); ex.fam = f; res.push(ex); last = f;
    }
    return res;
  }


  /* ---------- caza el bug y revisión (bloque 17) ----------
     special(curso, día, 'bug' | 'review', rnd, t) -> un ejercicio de ese tipo sobre un tema ya visto.
     bug:    { t: 'bug', q, c, line, o, out, e }  c tiene UNA línea mal (line, desde 0); o: arreglos para esa línea,
             el correcto primero; out: lo que muestra el programa arreglado (check-practice y check-compiled lo comprueban).
     review: { t: 'review', q, c, o, e }  c funciona; o: versiones del código, la mejor revisión primero. */
  const SPECIAL_BASE = {
    bug: { print: 'print', arith: 'arith', vars: 'vars', cond: 'cond', loop: 'loop', list: 'list', func: 'func' },
    review: { style: 'print', names: 'vars', repeat: 'vars', bool: 'cond', sum: 'loop', ret: 'func' },
  };
  function special(course, day, kind, rnd = Math.random, t = k => k) {
    const Lg = LANG[course], un = UNLOCK[course]; if (!Lg || !SPECIAL_BASE[kind]) return null;
    const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1)), pick = a => a[Math.floor(rnd() * a.length)];
    const py = course === 'python', js = course === 'javascript', cpp = course === 'cpp';
    const ind = js ? '  ' : '    ', end = py ? [] : ['}'];
    const iff = c => (py ? `if ${c}:` : `if (${c}) {`);
    const forTo = (from, cmp, to) => `for (${js ? 'let' : 'int'} i = ${from}; i ${cmp} ${to}; i++) {`;
    const forPy = (a, b) => `for i in range(${a === 0 ? '' : a + ', '}${b}):`;
    const bool = py ? 'True' : 'true', boolDecl = v => (py ? `${v} = True` : js ? `const ${v} = true;` : `${cpp ? 'bool' : 'boolean'} ${v} = true;`);
    const B = {
      print() {
        const s1 = pick(TEXTS), s2 = pick(TEXTS.filter(x => x !== s1));
        const good = Lg.show(`"${s2}"`), q2 = `"${s2}"`;
        const w3 = py ? good.slice(0, -1) : good.endsWith(');') ? good.slice(0, -2) + ';' : good.slice(0, -1);
        return [[Lg.show(`"${s1}"`), good.replace(q2, `"${s2}`)], 1, [good, good.replace(q2, `'${s2}"`), w3, good.replace(q2, `'${s2}`)], `${s1}\n${s2}`];
      },
      arith() {
        const a = ri(3, 12), b = ri(3, 9), tot = op => Lg.decl('total', `price ${op} qty`);
        return [[Lg.decl('price', a), Lg.decl('qty', b), tot('+'), Lg.show('total')], 2, [tot('*'), tot('-'), tot('%'), tot(py ? '//' : '/')], String(a * b)];
      },
      vars() {
        const v = pick(['total', 'score', 'level', 'count', 'points', 'speed']), n = ri(5, 99), typo = v[0] + v[2] + v[1] + v.slice(3);
        return [[Lg.decl(v, n), Lg.show(typo)], 1, [Lg.show(v), Lg.show(`"${v}"`), Lg.show(v[0].toUpperCase() + v.slice(1)), Lg.show(`${v} + 1`)], String(n)];
      },
      cond() {
        const n = ri(10, 30);
        return [[Lg.decl('x', n), iff(`x > ${n}`), ind + Lg.show('"ok"'), ...end], 1, [iff(`x >= ${n}`), iff(`x < ${n}`), iff(`x != ${n}`), iff(`x == ${n + 1}`)], 'ok'];
      },
      loop() {
        const n = ri(3, 5), body = [ind + Lg.show('i'), ...end];
        const heads = py ? [forPy(1, n + 1), forPy(0, n), forPy(0, n + 1), forPy(2, n + 1)] : [forTo(1, '<=', n), forTo(0, '<', n), forTo(0, '<=', n), forTo(2, '<=', n)];
        return [[py ? forPy(1, n) : forTo(1, '<', n), ...body], 0, heads, Array.from({ length: n }, (_, i) => i + 1).join('\n')];
      },
      list() {
        const v = [ri(1, 9), ri(10, 19), ri(20, 29)].sort(() => rnd() - 0.5);
        const decl = py ? `nums = [${v.join(', ')}]` : js ? `const nums = [${v.join(', ')}];` : course === 'java' ? `int[] nums = {${v.join(', ')}};` : `std::vector<int> nums = {${v.join(', ')}};`;
        const at = i => Lg.show(cpp ? `nums.at(${i})` : `nums[${i}]`);
        return [[decl, at(3)], 1, [at(2), at(1), at(0), at(4)], String(v[2])];
      },
      func() {
        const a = ri(3, 9), b = ri(3, 9), call = Lg.show(`area(${a}, ${b})`);
        const head = py ? 'def area(w, h):' : js ? 'function area(w, h) {' : course === 'java' ? 'static int area(int w, int h) {' : 'int area(int w, int h) {';
        const stmt = s => ind + s + (py ? '' : ';');
        return [[head, stmt('w * h'), ...end, '', call], 1, [stmt('return w * h'), stmt('return w + h'), ind + Lg.show('w * h'), stmt(py || js ? 'w = w * h' : 'int r = w * h')], String(a * b)];
      },
    };
    const R = {
      style() {
        const s = pick(TEXTS), good = Lg.show(`"${s}"`);
        const spaced = py ? `print( "${s}" )` : js ? `console.log( "${s}" ) ;` : course === 'java' ? `System.out.println( "${s}" ) ;` : `std::cout<<"${s}"<<"\\n" ;`;
        const noParen = py ? `print "${s}"` : js ? `console.log "${s}";` : course === 'java' ? `System.out.println "${s}";` : `std::cout "${s}" << "\\n";`;
        const caps = py ? good.replace('print', 'Print') : js ? good.replace('console', 'Console') : course === 'java' ? good.replace('System', 'system') : good.replace('cout', 'Cout');
        return [spaced, [good, noParen, caps, good.replace(`"${s}"`, `"${s}`)]];
      },
      names() {
        const a = ri(2, 9), b = ri(2, 9), code = (x, y, z) => [Lg.decl(x, a), Lg.decl(y, b), Lg.decl(z, `${x} * ${y}`), Lg.show(z)].join('\n');
        return [code('a', 'b', 'c'), [code('price', 'qty', 'total'), (py ? '# ' : '// ') + t('gen.rev.cmt') + '\n' + code('a', 'b', 'c'), Lg.show(String(a * b)), code('x1', 'x2', 'x3')]];
      },
      repeat() {
        const a = ri(2, 9), b = ri(2, 9), e = `${a} * ${b}`;
        const orig = [1, 2, 3].map(k => Lg.show(`${e} + ${k}`)).join('\n');
        return [orig, [[Lg.decl('base', e), ...[1, 2, 3].map(k => Lg.show(`base + ${k}`))].join('\n'), [1, 2, 3].map(k => Lg.show(String(a * b + k))).join('\n'),
          [Lg.decl('base', e), orig].join('\n'), Lg.show(`${e} + 1 + 2 + 3`)]];
      },
      bool() {
        const code = c => [boolDecl('done'), iff(c), ind + Lg.show('"ready"'), ...end].join('\n');
        const eq = js ? '===' : '==';
        return [code(`done ${eq} ${bool}`), [code('done'), code(`done ${eq} "${bool}"`), code(py ? 'not done == False' : `!(done ${eq} false)`), code(py ? 'True' : 'true')]];
      },
      sum() {
        const tail = [Lg.show('total')], add = k => Lg.add('total', k);
        const loop = to => (py ? [forPy(1, to + 1), ind + Lg.add('total', 'i')] : [forTo(1, '<=', to), ind + Lg.add('total', 'i'), '}']);
        const orig = [Lg.decl('total', 0), ...[1, 2, 3, 4].map(add), ...tail].join('\n');
        return [orig, [[Lg.decl('total', 0), ...loop(4), ...tail].join('\n'), [Lg.decl('total', 10), ...tail].join('\n'), [Lg.decl('total', 0), ...loop(3), ...tail].join('\n'),
          (py ? '# ' : '// ') + t('gen.rev.cmtSum') + '\n' + orig]];
      },
      ret() {
        const name = py ? 'is_adult' : 'isAdult', ret = x => (py ? `return ${x}` : `return ${x};`);
        const head = py ? `def ${name}(age):` : js ? `function ${name}(age) {` : `${cpp ? 'bool' : 'static boolean'} ${name}(int age) {`;
        const T = py ? 'True' : 'true', F = py ? 'False' : 'false', i2 = ind + ind;
        const full = py ? [head, ind + iff('age >= 18'), i2 + ret(T), ind + 'else:', i2 + ret(F)] : [head, ind + iff('age >= 18'), i2 + ret(T), ind + '} else {', i2 + ret(F), ind + '}', '}'];
        const one = x => [head, ind + ret(x), ...end].join('\n');
        const noElse = py ? [head, ind + iff('age >= 18'), i2 + ret(T)].join('\n') : [head, ind + iff('age >= 18'), i2 + ret(T), ind + '}', '}'].join('\n');
        return [full.join('\n'), [one('age >= 18'), one('age > 18'), one(T), noElse]];
      },
    };
    const fams = Object.keys(SPECIAL_BASE[kind]).filter(f => un[SPECIAL_BASE[kind][f]] && un[SPECIAL_BASE[kind][f]] <= day);
    if (!fams.length) return null;
    const recent = fams.filter(f => day - un[SPECIAL_BASE[kind][f]] <= 6), f = rnd() < 0.6 && recent.length ? pick(recent) : pick(fams);
    if (kind === 'bug') {
      const [lines, line, o, out] = B[f]();
      return { t: 'bug', q: t('gen.bug.q'), c: lines.join('\n'), line, o: uniq(o), out, e: t('gen.bug.e.' + f), gen: 1, fam: 'bug-' + f };
    }
    const [c, o] = R[f]();
    return { t: 'review', q: t('gen.rev.q.' + f), c, o: uniq(o), e: t('gen.rev.e.' + f), gen: 1, fam: 'review-' + f };
  }

  /* ---------- reto diario (bloque 19) ----------
     El mismo ejercicio para todos los que van por la misma semana del curso ese día: la semilla es la fecha,
     el curso y la semana, y solo usa temas del primer día de esa semana (todos los de la semana ya los han visto). */
  const WEEK_ENDS = [7, 14, 21, 30];
  const weekOf = day => WEEK_ENDS.findIndex(e => day <= e) + 1 || WEEK_ENDS.length;
  // Generador con semilla (FNV-1a de la semilla + mulberry32): la misma semilla da la misma serie en cualquier navegador.
  function seeded(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
    let a = h >>> 0;
    return () => { a = (a + 0x6D2B79F5) >>> 0; let x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
  }
  function daily(course, date, day, t = k => k) {
    const w = weekOf(day), first = w === 1 ? 1 : WEEK_ENDS[w - 2] + 1;
    const [ex] = generate(course, first, 1, seeded(`${date}|${course}|${w}`), t);
    return ex ? Object.assign(ex, { week: w }) : null;
  }

  // Un ejercicio de los temas que se enseñan justo ese día (null si ese día no tiene familias).
  function topic(course, day, rnd = Math.random, t = k => k) {
    const F = make(course, day, rnd, t), un = UNLOCK[course] || {}, fams = Object.keys(un).filter(f => un[f] === day && F[f]);
    for (let tries = 0; fams.length && tries < 10; tries++) {
      const f = fams[Math.floor(rnd() * fams.length)], ex = F[f]();
      if ((ex.t === 'out' || ex.t === 'fill') && ex.o.length < 3) continue;
      return Object.assign(ex, { fam: f });
    }
    return null;
  }
  // Un ejercicio nuevo de una familia concreta (repaso de un fallo en un ejercicio generado).
  function family(course, fam, rnd = Math.random, t = k => k) {
    const day = (UNLOCK[course] || {})[fam]; if (!day) return null;
    const F = make(course, day, rnd, t);
    for (let tries = 0; F[fam] && tries < 10; tries++) { const ex = F[fam](); if (!((ex.t === 'out' || ex.t === 'fill') && ex.o.length < 3)) return Object.assign(ex, { fam }); }
    return null;
  }

  g.NibblePractice = { generate, topic, family, programs, special, daily, weekOf, seeded, SPECIAL_BASE, UNLOCK, UNLOCK_ID, RUN_UNLOCK_ID, families: course => Object.keys(UNLOCK[course] || {}) };
})(typeof window !== 'undefined' ? window : globalThis);
