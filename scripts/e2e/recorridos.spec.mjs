// Recorridos principales de Nibble en el navegador (móvil 375 px y escritorio 1280 px), sin Supabase.
// La app se abre con ?e2e=1: cada sección de la lección deja su solución en #lesson[data-sol].
import { test, expect } from '@playwright/test';
// El código dentro de page.evaluate se ejecuta en la página, con sus globales del navegador.
/* global window, document, getComputedStyle, addEventListener, removeEventListener, innerWidth */
import { readFileSync } from 'node:fs';

const exact = w => new RegExp('^' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$');

// Pantalla de edad y condiciones (bloque 22): mueve la barra, acepta y entra.
async function passGate(page, age = 20) {
  await expect(page.locator('.gate')).toBeVisible();
  await page.locator('#gateAge').fill(String(age));
  await page.locator('#gateTerms').check();
  await page.locator('#gateGo').click();
  await expect(page.locator('.gate')).toHaveCount(0);
}

// Abre el curso por primera vez (entra directo, sin la bienvenida antigua), salta la bienvenida y deja el mapa a la vista.
async function start(page) {
  await page.goto('/curso.html?e2e=1');
  await passGate(page);
  await page.locator('[data-ob="skip"]').click();
  await expect(page.locator('#modal')).toBeHidden();
  await expect(page.locator('.dayrow')).toHaveCount(30);
}

// Contesta la sección actual, bien o mal, y pulsa Continuar.
async function answer(page, right) {
  const lesson = page.locator('#lesson');
  const raw = await lesson.getAttribute('data-sol');
  const { t, sol, line } = JSON.parse(raw);
  if (t === 'order') {
    if (right) for (const w of sol) await page.locator('#bank .chip:not(.used)').filter({ hasText: exact(w) }).first().click();
    else await page.locator('[data-act="skip"]').click();
  } else if (t === 'bug') {
    // Primero, si se pide mal, una línea que no es; después la buena y el arreglo.
    await page.locator(`[data-bugline="${line}"]`).click();
    const n = await page.locator('#bugfix [data-opt]').count();
    await page.locator(`#bugfix [data-opt="${right ? sol : (sol + 1) % n}"]`).click();
  } else if (t === 'run') {
    await page.locator('#runIn').fill(right ? sol : 'x = (');
  } else if (t === 'type') {
    await page.locator('#typeIn').fill(right ? sol : 'respuesta_equivocada_123');
  } else {
    const n = await page.locator('[data-opt]').count();
    await page.locator(`[data-opt="${right ? sol : (sol + 1) % n}"]`).click();
  }
  const btn = page.locator('#checkBtn');
  if (await btn.getAttribute('data-act') === 'check') await btn.click();
  // Un programa se ejecuta de verdad: la primera vez, Python tarda unos segundos en cargarse.
  // Los programas y las secciones de predecir se ejecutan de verdad: la primera vez, Python tarda unos segundos.
  await expect(btn).toHaveAttribute('data-act', 'next', { timeout: 30000 });
  await btn.click();
  // Espera a que cambie la sección o a que aparezca la pantalla final.
  await expect.poll(async () => (await page.locator('.done-screen').count()) > 0 || (await lesson.getAttribute('data-sol')) !== raw
    || (await page.locator('#lesson .ex').count()) === 0).toBe(true);
}

async function completeLevel(page) {
  for (let i = 0; i < 40 && !(await page.locator('.done-screen').count()); i++) await answer(page, true);
  await expect(page.locator('.done-screen:not(.fail)')).toBeVisible();
  await page.locator('[data-act="end"]').click();
  await expect(page.locator('#lesson')).toBeHidden();
}

test('1. bienvenida antigua (curso.html#inicio), ejercicio de prueba y bienvenida', async ({ page }) => {
  await page.goto('/curso.html?e2e=1#inicio');
  await expect(page.locator('#landing h1')).toBeVisible();
  await page.locator('[data-trial="1"]').click();
  await expect(page.locator('.trial-fb.ok')).toBeVisible();
  await page.locator('#landing [data-land="start"]').first().click();
  await passGate(page);
  await page.locator('[data-obgoal="10"]').click();
  await page.locator('[data-ob="next"]').click();
  await page.locator('[data-ob="next"]').click();
  await page.locator('#obtime').fill('19:30');
  await page.locator('[data-ob="next"]').click();
  await expect(page.locator('#modal')).toBeHidden();
  await expect(page.locator('.hero h1')).toBeVisible();
  const st = await page.evaluate(() => JSON.parse(localStorage.getItem('sintaxis.v3.local')));
  expect(st.goal).toBe(10);
  expect(st.remind).toBe('19:30');
});

test('2. completar el nivel 1 de Python', async ({ page }) => {
  await start(page);
  await page.goto('/curso.html?e2e=1#day-1-practice');
  await page.locator('.level.current [data-start]').click();
  await expect(page.locator('#lesson')).toBeVisible();
  await completeLevel(page);
  await expect(page.locator('.level.done')).toHaveCount(1);
  await expect(page.locator('.daybyte .hex')).toHaveText('0x80');
  await expect(page.locator('.stat.xp b')).toHaveText('5');
  // Nivel de 8 secciones perfecto: 25 - 8 + 5 de energía, y 5 + 3 semillas.
  await expect(page.locator('.stat.hearts b')).toHaveText('22');
  await expect(page.locator('.stat.seeds b')).toHaveText('8');
});

test('3. fallar hasta quedarse sin energía (cada sección gasta 1)', async ({ page }) => {
  await start(page);
  await page.goto('/curso.html?e2e=1#day-1-practice');
  await page.locator('.level.current [data-start]').click();
  test.setTimeout(90000);
  for (let i = 0; i < 25; i++) await answer(page, false);
  await expect(page.locator('.done-screen.fail')).toBeVisible();
  await expect(page.locator('#foot [data-act="extra"]')).toBeVisible();
});

test('4. cambiar a francés y a tema oscuro', async ({ page }) => {
  await start(page);
  await page.goto('/curso.html?e2e=1#profile-ajustes');
  await page.locator('.prow [data-locale="fr"]').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
  await expect(page.locator('.page h1')).toHaveText('Ta progression');
  await page.locator('[data-theme-set="dark"]').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(11, 26, 25)'); // --bg oscuro: el papel oscuro de la portada
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
});

test('5. el progreso sigue ahí al recargar', async ({ page }) => {
  await start(page);
  await page.goto('/curso.html?e2e=1#day-1-practice');
  await page.locator('.level.current [data-start]').click();
  await completeLevel(page);
  await page.reload();
  await expect(page.locator('.level.done')).toHaveCount(1);
  await page.goto('/curso.html?e2e=1#map');
  await expect(page.locator('.dayrow').first().locator('.hex')).toHaveText('0x80');
});

test('6. el editor se carga solo al abrirlo y el borrador sigue tras recargar', async ({ page }) => {
  const vendor = [];
  page.on('request', r => { if (r.url().includes('/assets/vendor/codemirror-')) vendor.push(r.url()); });
  await start(page);
  await page.goto('/curso.html?e2e=1#day-1-guide');
  await page.locator('.labcard [data-go]').click();
  await expect(page.locator('#editor .cm-content')).toBeVisible();
  expect(vendor.length).toBe(1);
  await page.locator('#editor .cm-content').click();
  await page.keyboard.press('Control+End');
  await page.keyboard.type('print(42)');
  await expect(page.locator('#draftNote')).not.toBeEmpty();
  await page.reload();
  await expect(page.locator('#editor .cm-content')).toContainText('print(42)');
  await page.locator('[data-act="code-reset"]').click();
  await expect(page.locator('#editor .cm-content')).not.toContainText('print(42)');
});

test('7. vestir a Kibi: lo libre se pone, lo bloqueado no, y se guarda al recargar', async ({ page }) => {
  await start(page);
  await page.locator('.kibistrip [data-go="kibi"]').click();
  // La tienda carga seis destacados y una sola página del catálogo.
  await expect(page.locator('.cattile')).toHaveCount(24);
  await expect(page.locator('.wslot .wtile')).toHaveCount(0);
  await expect(page.locator('.shoptile.forsale')).toHaveCount(6);
  // Cartel: el libro (libre) sustituye al cartel </> que Kibi lleva en las patas.
  await page.locator('[data-wtab="sign"]').click();
  await page.locator('[data-outfit="book"]').click();
  await expect(page.locator('[data-outfit="book"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.stage .kibi .card path[fill="#2F7DD1"]')).toHaveCount(1);
  await page.locator('[data-wtab="head"]').click();
  await page.locator('[data-outfit="cap"]').click();
  await expect(page.locator('[data-outfit="cap"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('[data-outfit="crown"]').click();
  await expect(page.locator('.toast')).toBeVisible();
  await expect(page.locator('[data-outfit="crown"]')).toHaveAttribute('aria-pressed', 'false');
  await page.reload();
  await page.locator('[data-wtab="head"]').click();
  await expect(page.locator('[data-outfit="cap"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('.stage [data-act="poke"]').click();
  await expect(page.locator('.stage .bubble p')).not.toBeEmpty();
});

test('8. Python: Comprobar marca los casos, un error se explica y un bucle infinito se corta en 5 s', async ({ page }) => {
  test.setTimeout(90000);
  await start(page);
  await page.goto('/curso.html?e2e=1#day-1-code-0');
  const editor = page.locator('#editor .cm-content'), out = page.locator('#outpanel');
  const write = async code => { await editor.click(); await page.keyboard.press('ControlOrMeta+A'); await page.keyboard.press('Delete'); await page.keyboard.insertText(code); };
  // El texto esperado depende del idioma del navegador: se lee de la propia página.
  const greet = (await page.locator('.expect pre').innerText()).split('\n')[0];
  await write(`print(${JSON.stringify(greet)})\nprint(7 * 6)\n`);
  await page.locator('[data-act="code-check"]').click();
  await expect(out.locator('.case.ok')).toHaveCount(1, { timeout: 60000 });
  await write('print(nombre)\n');
  await page.locator('[data-act="code-run"]').click();
  await expect(out.locator('.stderr')).toContainText('NameError');
  await expect(out.locator('.runhelp')).toBeVisible();
  await write('while True:\n    pass\n');
  await page.locator('[data-act="code-run"]').click();
  await expect(out.locator('.runstate.busy')).toBeVisible();
  // La página sigue respondiendo mientras corre el bucle.
  expect(await page.evaluate(() => 1 + 1)).toBe(2);
  await expect(out.locator('.runhelp')).toBeVisible({ timeout: 9000 });
  await write("print('otra vez')\n");
  await page.locator('[data-act="code-run"]').click();
  await expect(out.locator('.stdout')).toHaveText('otra vez', { timeout: 30000 });
});

// Abre sandbox.html como lo hace la web y ejecuta programas sueltos en él.
async function sandbox(page) {
  await page.goto('/curso.html?e2e=1');
  await page.evaluate(() => new Promise((ok, ko) => {
    const f = window.__sb = document.createElement('iframe');
    f.setAttribute('sandbox', 'allow-scripts'); f.src = 'sandbox.html'; f.hidden = true;
    addEventListener('message', function h(e) { if (e.source === f.contentWindow && e.data && e.data.ready) { removeEventListener('message', h); ok(); } });
    setTimeout(() => ko(new Error('sandbox sin respuesta')), 10000);
    document.body.append(f);
  }));
  return (code, input = '') => page.evaluate(([code, input]) => new Promise(ok => {
    const f = window.__sb, id = Math.random();
    addEventListener('message', function h(e) { if (e.source === f.contentWindow && e.data && e.data.id === id) { removeEventListener('message', h); ok(e.data); } });
    f.contentWindow.postMessage({ id, code, input }, '*');
  }), [code, input]);
}

test('9. @motores JavaScript aislado: no lee localStorage, cookies ni la propia web', async ({ page }) => {
  const run = await sandbox(page);
  await page.evaluate(() => { localStorage.setItem('nibble.secreto', 'no-debe-salir'); document.cookie = 'secreto=1'; });
  for (const code of ["console.log(localStorage.getItem('nibble.secreto'))", 'console.log(document.cookie)',
    "const r = await fetch('/index.html'); console.log(r.status, await r.text())", "console.log(parent.document.title)",
    "indexedDB.open('x')"]) {
    const r = await run(code);
    expect(r.type, code).toBeTruthy();
    expect(r.out + r.err, code).not.toContain('no-debe-salir');
    expect(r.out, code).not.toMatch(/^200/);
  }
  const ok = await run("console.log('Hola, Kibi'); console.log(7 * 6); console.log([1, 'a'], { b: 2 })");
  expect(ok.type).toBeNull();
  expect(ok.out).toBe("Hola, Kibi\n42\n[ 1, 'a' ] { b: 2 }\n");
  const io = await run("const n = prompt(); setTimeout(() => console.log('Hola ' + n), 30); console.log('primero')", 'Ana\n');
  expect(io.out).toBe('primero\nHola Ana\n');
  const bad = await run('let a = 1\nconsole.log(b)');
  expect(bad.type).toBe('ReferenceError');
  expect(bad.line).toBe(2);
  // Abierta directamente (con el origen de la web), la página no ejecuta nada.
  await page.goto('/sandbox.html');
  expect(await page.evaluate(() => typeof window.__nibbleSandbox)).toBe('undefined');
});

test('10. @motores JavaScript en el editor: Comprobar y un bucle infinito cortado en 5 s', async ({ page }) => {
  test.setTimeout(60000);
  await start(page);
  await page.goto('/curso.html?e2e=1#courses');
  await page.locator('[data-course="javascript"][data-open]').click();
  // El cambio de curso termina en el mapa: se espera a que acabe antes de ir al editor.
  await expect(page.locator('.hero .eyebrow')).toContainText('JavaScript');
  await page.goto('/curso.html?e2e=1#day-1-code-0');
  await expect(page.locator('.expect pre')).toBeVisible();
  const editor = page.locator('#editor .cm-content'), out = page.locator('#outpanel');
  const write = async code => { await editor.click(); await page.keyboard.press('ControlOrMeta+A'); await page.keyboard.press('Delete'); await page.keyboard.insertText(code); };
  const greet = (await page.locator('.expect pre').innerText()).split('\n')[0];
  await write(`console.log(${JSON.stringify(greet)});\nconsole.log(7 * 6);\n`);
  await page.locator('[data-act="code-check"]').click();
  await expect(out.locator('.case.ok')).toHaveCount(1);
  await write('while (true) {}\n');
  await page.locator('[data-act="code-run"]').click();
  await expect(out.locator('.runstate.busy')).toBeVisible();
  expect(await page.evaluate(() => 1 + 1)).toBe(2); // la página sigue respondiendo
  await expect(out.locator('.runhelp')).toBeVisible({ timeout: 9000 });
  await write("console.log('otra vez')\n");
  await page.locator('[data-act="code-run"]').click();
  await expect(out.locator('.stdout')).toHaveText('otra vez');
});

test('11. Java en obras: avisa antes de entrar y Ejecutar lo explica sin llamar al servidor', async ({ page }) => {
  const calls = [];
  page.on('request', r => { if (r.url().includes('/functions/v1/')) calls.push(r.url()); });
  await start(page);
  await page.goto('/curso.html?e2e=1#courses');
  await expect(page.locator('.ccard.wip')).toHaveCount(2);
  await page.locator('[data-course="java"][data-open]').click();
  await expect(page.locator('#modal .wipmodal')).toBeVisible();
  await page.locator('#modal [data-wipok]').click();
  await expect(page.locator('.hero .eyebrow')).toContainText('Java');
  await expect(page.locator('.wipbanner')).toBeVisible();
  await page.goto('/curso.html?e2e=1#day-1-code-0');
  await expect(page.locator('#editor .cm-content')).toBeVisible();
  await expect(page.locator('#outpanel .note')).toBeVisible();
  await page.locator('[data-act="code-run"]').click();
  await expect(page.locator('#outpanel .runhelp')).toBeVisible();
  expect(calls).toHaveLength(0);
});

test('Proyectos de Kibi @motores · catálogo, filtros y desbloqueo por curso', async ({ page }) => {
  await start(page);
  await page.goto('/curso.html?e2e=1#taller');
  await expect(page.locator('.wsproj')).toHaveCount(20);
  await expect(page.locator('.wsproj.locked')).toHaveCount(19);
  await expect(page.locator('[data-project="logs"]')).toHaveCount(1);
  await expect(page.locator('[data-project="race"]')).toHaveCount(0);
  await page.locator('[data-filter="shop"]').click();
  await expect(page.locator('.wsproj')).toHaveCount(12);
  await page.locator('[data-filter="open"]').click();
  await expect(page.locator('.wsproj')).toHaveCount(1);
  await page.locator('[data-go="taller-badge-1"]').click();
  await expect(page.locator('#tryIn')).toHaveValue('Ada\nB\n10');
  await page.locator('[data-act="hint"]').click();
  await expect(page.locator('.hint')).toBeVisible();
  await page.locator('.crumb').click();
  await page.locator('[data-filter="active"]').click();
  await expect(page.locator('.wspage [role="status"]')).toBeVisible();
  await page.locator('[data-filter="all"]').click();
  await expect(page.locator('.wsproj')).toHaveCount(20);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});


test('Proyectos de Kibi · guía, datos propios, progreso y tienda independiente', async ({ page }) => {
  await start(page);
  await page.goto('/curso.html?e2e=1#day-1-guide');
  await page.locator('.wsbanner').click();
  await expect(page.locator('.wsproj')).toHaveCount(1);
  await page.locator('[data-go="taller-badge-1"]').click();
  const editor = page.locator('#editor .cm-content');
  for (let i = 0; i < 3; i++) {
    await expect(editor).toContainText('name');
    await editor.click();
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.press('Backspace');
    const code = await page.evaluate(i => window.NibbleWorkshop.workshops.find(w => w.id === 'badge').projects[0].steps[i].sol.python, i);
    await page.keyboard.insertText(code);
    if (!i) {
      await page.locator('#tryIn').fill('Nora');
      await page.locator('[data-act="code-run"]').click();
      await expect(page.locator('.stdout')).toHaveText('Nora', { timeout: 30000 });
    }
    await page.locator('[data-act="code-check"]').click();
    await page.locator('.wsdone [data-go]').click();
  }
  await expect(page.locator('.wsproj.done')).toHaveCount(1);
  await page.reload();
  await page.locator('[data-filter="done"]').click();
  await expect(page.locator('.wsproj.done')).toHaveCount(1);
  await page.locator('[data-filter="shop"]').click();
  await expect(page.locator('.shop .pc.on')).toHaveCount(0);
});

test('Proyectos de Kibi · actualiza una pestaña abierta sin interrumpir el editor', async ({ page }) => {
  await start(page);
  await page.goto('/curso.html?e2e=1#taller');
  await expect(page.locator('[data-go="taller-badge-1"]')).toBeVisible();
  await page.evaluate(() => {
    const store = window.SintaxisStore;
    store.user = { id: 'test' };
    store.client = {};
    store.pull = async mode => {
      if (mode !== 'refresh') return false;
      store.state.ws['python:ws:badge:0'] = 1;
      store.emit('remote');
      return true;
    };
    window.dispatchEvent(new Event('focus'));
    store.user = null;
    store.client = null;
  });
  await page.locator('[data-go="taller-badge-2"]').click();
  const editor = page.locator('#editor .cm-content');
  await expect(editor).toBeVisible();
  await editor.click();
  await page.keyboard.insertText('# local');
  await page.evaluate(() => window.SintaxisStore.emit('remote'));
  await expect(editor).toContainText('# local');
});

test('12. Taller de Kibi: los pasos se encadenan y el proyecto terminado añade una pieza a la tienda', async ({ page }) => {
  test.setTimeout(90000);
  await start(page);
  // Progreso hasta el día 7 (abre el primer taller) sin jugar los niveles.
  await page.evaluate(() => { const st = window.SintaxisStore.state; for (let d = 0; d < 6; d++) for (let k = 0; k < 8; k++) st.done['python:' + window.NibbleOrder.python[d] + ':' + k] = true; window.SintaxisStore.save(); });
  await page.goto('/curso.html?e2e=1#taller');
  await expect(page.locator('.wsproj')).toHaveCount(20);
  await expect(page.locator('.shop .pc.on')).toHaveCount(0);
  await page.locator('[data-go="taller-stock-1"]').click();
  const editor = page.locator('#editor .cm-content'), out = page.locator('#outpanel');
  const sol = i => page.evaluate(i => window.NibbleWorkshop.workshops.find(w => w.id === 'register').projects.find(p => p.id === 'stock').steps[i].sol.python, i);
  for (let i = 0; i < 3; i++) {
    await expect(editor).toBeVisible();
    // Cada paso empieza con el código del anterior.
    if (i) await expect(editor).toContainText('bag');
    await editor.click(); await page.keyboard.press('ControlOrMeta+a'); await page.keyboard.press('Backspace'); await page.keyboard.insertText(await sol(i));
    await page.locator('[data-act="code-check"]').click();
    await expect(out.locator('.wsdone')).toBeVisible({ timeout: 60000 });
    await out.locator('.wsdone [data-go]').click();
  }
  await expect(page.locator('.shop .pc.on')).toHaveCount(1);
  await expect(page.locator('.wsproj.done')).toHaveCount(1);
});

test('13. Caza el bug: tocar una línea buena no corrige; la del error muestra los arreglos', async ({ page }) => {
  await start(page);
  await page.goto('/curso.html?e2e=1#day-1-practice');
  await page.locator('.level.current [data-start]').click();
  const lesson = page.locator('#lesson');
  for (let i = 0; i < 12; i++) {
    const { t, line } = JSON.parse(await lesson.getAttribute('data-sol'));
    if (t === 'bug') {
      const other = line === 0 ? 1 : 0;
      await page.locator(`[data-bugline="${other}"]`).click();
      await expect(page.locator('#bugfix')).toBeHidden();
      await page.locator(`[data-bugline="${line}"]`).click();
      await expect(page.locator('#bugfix')).toBeVisible();
      return;
    }
    await answer(page, true);
  }
  throw new Error('el nivel 1 no tiene caza el bug');
});

test('14. Pruébalo: un ejemplo de la guía se abre en el editor y se ejecuta', async ({ page }) => {
  test.setTimeout(60000);
  await start(page);
  await page.goto('/curso.html?e2e=1#day-1-guide');
  await page.locator('.copybtn.try').first().click();
  await expect(page.locator('#editor .cm-content')).toBeVisible();
  await expect(page.locator('[data-act="code-check"]')).toHaveCount(0);
  await page.locator('[data-act="code-run"]').click();
  await expect(page.locator('#outpanel .runstate.ok')).toBeVisible({ timeout: 45000 });
});

test('15. @motores Python aislado: sin caché, almacenamiento ni red, y un resultado falso no mete HTML en la página', async ({ page }) => {
  test.setTimeout(120000);
  await start(page);
  await page.goto('/curso.html?e2e=1#day-1-code-0');
  const editor = page.locator('#editor .cm-content'), out = page.locator('#outpanel');
  const write = async code => { await editor.click(); await page.keyboard.press('ControlOrMeta+A'); await page.keyboard.press('Delete'); await page.keyboard.insertText(code); };
  // El Worker tiene el origen de la web: con caches podría cambiar index.html en la caché del service worker.
  await write("import js\nfor k in ['caches', 'indexedDB', 'fetch', 'XMLHttpRequest', 'WebSocket', 'Worker']:\n    print(k, hasattr(js, k))\n");
  await page.locator('[data-act="code-run"]').click();
  await expect(out.locator('.stdout')).toHaveText('caches False\nindexedDB False\nfetch False\nXMLHttpRequest False\nWebSocket False\nWorker False', { timeout: 60000 });
  // El programa envía resultados falsos (con HTML) para todos los id posibles; la página no debe pintarlo.
  await write("import js\nfrom pyodide.ffi import to_js\nfor i in range(1, 200):\n    js.postMessage(to_js({'id': i, 'line': '<img id=pwn src=x>', 'type': '<b id=pwn2>X</b>', 'out': '<i id=pwn3>'}, dict_converter=js.Object.fromEntries))\n");
  await page.locator('[data-act="code-run"]').click();
  await expect(out.locator('.runhelp, .stdout').first()).toBeVisible({ timeout: 30000 });
  await expect(page.locator('#pwn, #pwn2, #pwn3')).toHaveCount(0);
});

test('16. Repaso de hoy: sin pendientes no hay tarjeta; con fallos que tocan, sale, da XP y desaparece al hacerlo', async ({ page }) => {
  await start(page);
  await expect(page.locator('.repcard')).toHaveCount(0);
  // Tres ejercicios del día 1 fallados ayer: su repaso toca hoy.
  await page.evaluate(() => {
    const S = window.SintaxisStore.state, id = window.NibbleOrder.python[0], ayer = Date.now() - 86400000;
    for (const i of [0, 1, 2]) S.review[`python:${id}:${i}`] = [ayer, 0, Date.now() - 1000, 0];
    window.SintaxisStore.save();
  });
  await page.reload();
  const card = page.locator('.repcard');
  await expect(card).toBeVisible();
  await expect(card).toContainText('3');
  await card.click();
  await expect(page.locator('#lesson')).toBeVisible();
  await completeLevel(page);
  await expect(page.locator('.stat.xp b')).toHaveText('9');
  // Acertados: el siguiente repaso es dentro de un día, así que hoy ya no hay tarjeta.
  await expect(page.locator('.repcard')).toHaveCount(0);
  const next = await page.evaluate(() => Object.values(window.SintaxisStore.state.review).map(r => r[3]));
  expect(next).toEqual([1, 1, 1]);
});

test('17. Tienda de Kibi y reto diario: comprar con semillas, no comprar sin ellas; el reto da XP una vez', async ({ page }) => {
  await start(page);
  // Reto diario: un ejercicio; al hacerlo da 15 XP y 10 semillas, y la tarjeta desaparece hasta mañana.
  await page.locator('.dcard').click();
  await expect(page.locator('#lesson')).toBeVisible();
  await completeLevel(page);
  await expect(page.locator('.stat.xp b')).toHaveText('15');
  await expect(page.locator('.stat.seeds b')).toHaveText('10');
  await expect(page.locator('.dcard')).toHaveCount(0);
  // Tienda del día: 6 disfraces. Con justo el precio del más barato, ese se compra y el más caro no.
  await page.goto('/curso.html?e2e=1#kibi');
  const tiles = page.locator('.shoptile.forsale');
  await expect(tiles).toHaveCount(6);
  const offer = await tiles.evaluateAll(ts => ts.map(x => [x.dataset.outfit, +x.dataset.price]).sort((m, n) => m[1] - n[1]));
  const [[cheap, cp], [dear, dp]] = [offer[0], offer[offer.length - 1]];
  await page.evaluate(n => { window.NibbleProgress.add(window.SintaxisStore.state, 'e2e', { seeds: n }); window.SintaxisStore.save(); }, cp - 10);
  await page.reload();
  if (dp > cp) {
    await page.locator(`.shoptile[data-outfit="${dear}"]`).click();
    await expect(page.locator('#modal [data-act="buy"]')).toBeDisabled();
    await page.locator('#modal [data-act="close"]').click();
  }
  await page.locator(`.shoptile[data-outfit="${cheap}"]`).click();
  await page.locator('#modal [data-act="buy"]').click();
  // Comprado: sale de la tienda, se lo pone y queda en su hueco del armario; también al recargar.
  await expect(page.locator(`.shoptile[data-outfit="${cheap}"]`)).toHaveCount(0);
  await expect(page.locator(`[data-outfit="${cheap}"]`)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.stat.seeds b')).toHaveText('0');
  const slot = await page.locator('[data-wtab][aria-selected=true]').getAttribute('data-wtab');
  await page.reload();
  await page.locator(`[data-wtab="${slot}"]`).click();
  await expect(page.locator(`[data-outfit="${cheap}"]`)).toHaveAttribute('aria-pressed', 'true');
});

test('18. dos personas no ven el mismo nivel en el mismo orden', async ({ browser }) => {
  test.setTimeout(120000);
  const orders = [];
  for (let i = 0; i < 2; i++) {
    const ctx = await browser.newContext(), page = await ctx.newPage();
    await start(page);
    await page.goto('/curso.html?e2e=1#day-1-practice');
    await page.locator('.level.current [data-start]').click();
    const seen = [];
    for (let k = 0; k < 40 && !(await page.locator('.done-screen').count()); k++) { seen.push(await page.locator('#lesson').getAttribute('data-sol')); await answer(page, true); }
    orders.push(seen);
    await ctx.close();
  }
  expect(orders[0].length).toBe(8);
  expect(orders[0]).not.toEqual(orders[1]);
});

test.describe('sin conexión', () => {
  test.use({ serviceWorkers: 'allow' });
  test('19. descargar el curso, cortar la red y completar un nivel', async ({ page, context }) => {
    test.setTimeout(180000);
    await start(page);
    // El service worker toma el control de la página al activarse (clients.claim).
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller), { timeout: 30000 }).toBe(true);
    await page.goto('/curso.html?e2e=1#profile-ajustes');
    await page.locator('[data-act="download"]').click();
    await expect.poll(() => page.evaluate(() => localStorage.getItem('nibble.dl')), { timeout: 90000 }).toContain('"py":1');
    await expect(page.locator('[data-act="download"]')).toBeEnabled();
    await context.setOffline(true);
    await page.reload();
    await expect(page.locator('[data-offline]')).toBeVisible();
    await page.goto('/curso.html?e2e=1#day-1-practice');
    await page.locator('.level.current [data-start]').click();
    await expect(page.locator('#lesson')).toBeVisible();
    await completeLevel(page);
    await expect(page.locator('.level.done')).toHaveCount(1);
    await context.setOffline(false);
    await expect(page.locator('[data-offline]')).toHaveCount(0);
  });
});

test('20. Liga: sin servidor lo explica; con servidor (simulado) se entra, se cambia el nombre, se añade un amigo y se reporta', async ({ page }) => {
  await start(page);
  await page.goto('/curso.html?e2e=1#liga');
  await expect(page.locator('.lgnote')).toBeVisible();
  // Servidor simulado: responde a las funciones de schema.sql (sección 6) como lo haría Supabase.
  await page.evaluate(() => {
    const db = window.__lgdb = { name: 'Kibi-AB12', public: false, friends: [], reports: 0, username: null, reqs: [{ username: 'bea_b', name: 'Bea' }], sent: [] };
    const ok = data => Promise.resolve({ data, error: null });
    const chain = { upsert: () => ok(null), insert: () => ok(null), select: () => chain, eq: () => chain, maybeSingle: () => ok(null) };
    const S = window.SintaxisStore;
    S.user = { id: '00000000-0000-4000-8000-0000000000e2', email: 'e2e@nibble.test' };
    S.client = {
      from: () => chain,
      rpc: (n, a) => {
        if (n === 'league_me') return ok([{ name: db.name, public: db.public, tier: 1, invite_code: 'ABCD1234', league_id: db.public ? 1 : null, week_end: '2026-12-06', promote: 5, demote: 5, username: db.username }]);
        if (n === 'user_set') { if (a.p_username === 'pillado') return Promise.resolve({ data: null, error: { hint: 'taken', message: 'taken' } }); db.username = a.p_username; return ok(a.p_username); }
        if (n === 'friend_requests') return ok(db.reqs);
        if (n === 'friend_answer') { db.reqs = db.reqs.filter(q => q.username !== a.p_username); if (a.p_accept) db.friends.push({ code: 'BEAB1234', name: 'Bea', streak: 2, tier: 1, username: a.p_username }); return ok(null); }
        if (n === 'league_awards') return ok(db.awards || []);
        if (n === 'friend_request') { if (a.p_username !== 'dani_d') return Promise.resolve({ data: null, error: { hint: 'nouser', message: 'nouser' } }); db.sent.push(a.p_username); return ok('sent'); }
        if (n === 'league_set') { if (a.p_name !== undefined) db.name = a.p_name; if (a.p_public !== undefined) db.public = a.p_public; return ok(null); }
        if (n === 'league_standings') return ok([{ ref: 'r1', name: db.name, points: 40, me: true, rank: 1 }, { ref: 'r2', name: 'Bea', points: 30, me: false, rank: 2 }]);
        if (n === 'friend_list') return ok(db.friends);
        if (n === 'friend_add') { if (a.p_code !== 'CARL1234') return Promise.resolve({ data: null, error: { hint: 'code', message: 'code' } }); db.friends.push({ code: a.p_code, name: 'Carla', streak: 4, tier: 2 }); return ok('Carla'); }
        if (n === 'league_report') { db.reports++; return ok(null); }
        return ok(1);
      },
    };
  });
  await page.goto('/curso.html?e2e=1#map');
  await page.goto('/curso.html?e2e=1#liga');
  await page.locator('[data-act="lg-join"]').click();
  await expect(page.locator('.lgladder li')).toHaveCount(10);
  await expect(page.locator('.lgprize .trophy')).toHaveCount(3);
  await expect(page.locator('.lgtable .lgrows li')).toHaveCount(2);
  await expect(page.locator('.lgrows li.me')).toContainText('Kibi-AB12');
  // Nombre: el filtro del navegador rechaza lo que no cumple el formato antes de llamar al servidor.
  await page.locator('#lgName').fill('<b>');
  await page.locator('[data-act="lg-name"]').click();
  await expect(page.locator('.toast')).toBeVisible();
  await page.locator('#lgName').fill('Ana_99');
  await page.locator('[data-act="lg-name"]').click();
  await expect(page.locator('.lgrows li.me')).toContainText('Ana_99');
  // Amigos: un código que no existe da aviso; uno bueno aparece en la lista con su racha y su liga.
  await page.locator('#frCode').fill('ZZZZZZZZ');
  await page.locator('[data-act="fr-add"]').click();
  await expect(page.locator('.lgfriends .lgrows:not(.lgreqs) li')).toHaveCount(0);
  await page.locator('#frCode').fill('carl1234');
  await page.locator('[data-act="fr-add"]').click();
  await expect(page.locator('.lgfriends .lgrows:not(.lgreqs) li')).toContainText('Carla');
  // Reportar a alguien del grupo.
  await page.locator('[data-lgreport="r2"]').click();
  await page.locator('#modal [data-act="lg-rep"][data-kind="name"]').click();
  await expect.poll(() => page.evaluate(() => window.__lgdb.reports)).toBe(1);
  // @usuario: se elige (en minúsculas, sin símbolos); uno ocupado da aviso dentro de la ventana.
  await page.locator('.lguser [data-act="un-edit"]').click();
  await page.locator('#unIn').fill('Pillado!');
  await expect(page.locator('#unIn')).toHaveValue('pillado');
  await page.locator('#unGo').click();
  await expect(page.locator('#unMsg')).toHaveClass(/bad/);
  // Trofeos: el servidor da un top 3 (2.º en Brote); al recargar la liga sale el premio con el disfraz.
  await page.evaluate(() => { window.__lgdb.awards = [{ week: '2026-11-23', tier: 1, rank: 2, points: 50 }]; });
  await page.locator('#unIn').fill('ana.dev');
  await page.locator('#unGo').click();
  await expect(page.locator('#modal .awardmodal')).toBeVisible();
  await page.locator('#modal [data-act="close"]').click();
  await expect(page.locator('.lguser')).toContainText('@ana.dev');
  expect(await page.evaluate(() => Object.keys(window.SintaxisStore.state.ach).filter(k => k.startsWith('lg:')))).toEqual(['lg:2026-11-23:1:2']);
  // Solicitudes: la de Bea se acepta y pasa a amigos; pedir amistad por @usuario envía una solicitud.
  await page.locator('[data-frans="bea_b"][data-ok="1"]').click();
  await expect(page.locator('.lgreqs')).toHaveCount(0);
  await expect(page.locator('.lgfriends .lgrows:not(.lgreqs) li')).toContainText(['@bea_b']);
  await page.locator('#frCode').fill('@nadie');
  await page.locator('[data-act="fr-add"]').click();
  await expect(page.locator('.toast').filter({ hasText: '@' }).last()).toBeVisible();
  await page.locator('#frCode').fill('@Dani_D');
  await page.locator('[data-act="fr-add"]').click();
  await expect.poll(() => page.evaluate(() => window.__lgdb.sent)).toEqual(['dani_d']);
});

test('21. Edad y cuenta: con menos de 14 no se entra; se descargan los datos y se elimina la cuenta (servidor simulado)', async ({ page }) => {
  await page.goto('/curso.html?e2e=1');
  const go = page.locator('#gateGo');
  await expect(go).toBeDisabled();
  await page.locator('#gateAge').fill('12');
  await page.locator('#gateTerms').check();
  await expect(page.locator('.gate.under')).toBeVisible();
  await expect(page.locator('#gateMsg')).not.toBeEmpty();
  await expect(go).toBeDisabled();
  await page.locator('#gateAge').fill('14');
  await expect(go).toBeEnabled();
  await go.click();
  await page.locator('[data-ob="skip"]').click();
  // Solo se guarda la aceptación y la versión, nunca la edad; al recargar no se vuelve a preguntar.
  const gate = await page.evaluate(() => localStorage.getItem('nibble.gate'));
  expect(Object.keys(JSON.parse(gate)).sort()).toEqual(['at', 'v']);
  await page.reload();
  await expect(page.locator('.dayrow').first()).toBeVisible();
  await expect(page.locator('.gate')).toHaveCount(0);
  // Descargar mis datos (sin cuenta: el progreso de este navegador).
  await page.goto('/curso.html?e2e=1#profile-ajustes');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('[data-act="data-export"]').click()]);
  const data = JSON.parse(readFileSync(await dl.path(), 'utf8'));
  expect(data.app).toBe('PouchByte');
  expect(data.progress).toBeTruthy();
  // Eliminar la cuenta: hay que escribir la palabra exacta; después se llama a delete-account y se vuelve al acceso.
  await page.evaluate(() => {
    const ok = data => Promise.resolve({ data, error: null }), chain = { upsert: () => ok(null), insert: () => ok(null), select: () => chain, eq: () => chain, maybeSingle: () => ok(null) };
    window.__del = [];
    const S = window.SintaxisStore;
    S.user = { id: '00000000-0000-4000-8000-0000000000e3', email: 'e2e@nibble.test', user_metadata: {} };
    S.client = { from: () => chain, rpc: () => ok(1), functions: { invoke: (n, o) => { window.__del.push([n, o.body]); return ok({ ok: true }); } },
      auth: { signOut: () => ok(null), updateUser: () => ok(null) } };
  });
  await page.goto('/curso.html?e2e=1#map');
  await page.goto('/curso.html?e2e=1#profile-ajustes');
  await page.locator('[data-act="del-open"]').click();
  const word = await page.locator('#modal label b').textContent();
  await page.locator('#delIn').fill('no');
  await expect(page.locator('#delYes')).toBeDisabled();
  await page.locator('#delIn').fill(word.toLowerCase());
  await page.locator('#delYes').click();
  await expect(page.locator('#auth')).toBeVisible();
  expect(await page.evaluate(() => window.__del)).toEqual([['delete-account', { confirm: true }]]);
});

test('22. Tienda con catálogo completo y piezas secretas de Kibi', async ({ page }) => {
  await start(page);
  await page.evaluate(() => { window.NibbleProgress.add(window.SintaxisStore.state, 'e2e', { seeds: 300 }); window.SintaxisStore.save(); });
  await page.goto('/curso.html?e2e=1#kibi');
  // Además de los 6 destacados del día, el catálogo tiene el resto (disfraces y accesorios) y se compra igual.
  await expect(page.locator('.shoptile.forsale')).toHaveCount(6);
  const cat = page.locator('.cattile');
  expect(await cat.count()).toBeGreaterThan(20);
  const id = await cat.first().getAttribute('data-outfit');
  await cat.first().click();
  await page.locator('#modal [data-act="buy"]').click();
  await expect(page.locator(`.cattile[data-outfit="${id}"]`)).toHaveCount(0);
  await expect(page.locator(`[data-outfit="${id}"]`)).toHaveAttribute('aria-pressed', 'true');
  // Secretos: sin descubrir salen como «???»; tocar a Kibi 5 veces y escribir 1987 los desbloquean.
  await page.locator('[data-wtab="sign"]').click();
  await expect(page.locator('.wslot:not([hidden]) .wtile.secret[data-outfit="mic"] b')).toHaveText('???');
  for (let i = 0; i < 5; i++) await page.locator('.stage [data-act="poke"]').click();
  await page.locator('body').press('1'); await page.locator('body').press('9'); await page.locator('body').press('8'); await page.locator('body').press('7');
  await expect(page.locator('[data-outfit="mic"]')).not.toHaveClass(/locked/);
  await expect(page.locator('[data-outfit="cupcake"]')).not.toHaveClass(/locked/);
  // El Kibi de las obras: tres toques dan el chaleco y el cono.
  await page.goto('/curso.html?e2e=1#courses');
  for (let i = 0; i < 3; i++) await page.locator('.ccard.wip [data-act="wip-poke"]').first().click();
  expect(await page.evaluate(() => !!window.SintaxisStore.state.ach.egg_wip)).toBe(true);
});

test('23. Todas las pantallas en los 4 idiomas: sin errores, sin desbordes, con nombres accesibles y sin textos sin traducir', async ({ page }) => {
  test.setTimeout(240000);
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await start(page);
  await page.evaluate(() => { window.SintaxisStore.state.ach['lg:2026-11-23:3:1'] = 1; window.SintaxisStore.save(); });
  const ROUTES = ['#map', '#today', '#courses', '#kibi', '#liga', '#taller', '#profile', '#profile-logros', '#profile-ajustes', '#suggest', '#day-1', '#day-1-code-0'];
  for (const loc of ['es', 'en', 'fr', 'it']) {
    await page.evaluate(l => { window.SintaxisStore.state.locale = l; window.SintaxisStore.save(); localStorage.setItem('sintaxis.locale', l); }, loc);
    await page.reload();
    for (const r of ROUTES) {
      await page.goto('/curso.html?e2e=1' + r);
      await expect(page.locator('#main')).not.toBeEmpty();
      await page.waitForTimeout(r.includes('code') ? 1500 : 350);
      const info = await page.evaluate(() => {
        const over = document.documentElement.scrollWidth > innerWidth + 1;
        const noname = [...document.querySelectorAll('button, a[href], input, select')].filter(b => b.offsetParent && !b.closest('.cm-editor')
          && !(b.textContent.trim() || b.getAttribute('aria-label') || b.getAttribute('title') || b.labels?.length || b.getAttribute('placeholder'))).map(b => b.outerHTML.slice(0, 80));
        const keys = (document.querySelector('#main').innerText.match(/\b[a-z]{2,8}\.[a-zA-Z]{2,}(\.[a-zA-Z0-9]+)?\b/g) || [])
          .filter(k => /^(lg|fr|un|tr|kibi|shop|wip|egg|outfit|ws|profile|map|day|run|code|nav|ach|stats|done|today|courses)\./.test(k) && k !== 'kibi.say');
        return { over, noname, keys: [...new Set(keys)] };
      });
      expect(info, `${loc} ${r}`).toEqual({ over: false, noname: [], keys: [] });
    }
  }
  expect(errs).toEqual([]);
});

test('24. Secretos de noche y, con cuenta, el @usuario y los trofeos se piden al entrar', async ({ page }) => {
  test.setTimeout(90000);
  // Turno de noche: terminar un nivel a las 2:30 da el uniforme de guardia.
  await page.clock.setFixedTime(new Date('2026-12-01T02:30:00'));
  await start(page);
  await page.goto('/curso.html?e2e=1#day-1-practice');
  await page.locator('.level.current [data-start]').click();
  await completeLevel(page);
  expect(await page.evaluate(() => !!window.SintaxisStore.state.ach.egg_night)).toBe(true);
  // Seguir con la app abierta al dar las 6: el reloj de las 6 AM.
  await page.clock.setFixedTime(new Date('2026-12-01T06:00:30'));
  await expect.poll(() => page.evaluate(() => !!window.SintaxisStore.state.ach.egg_six)).toBe(true);
  // Con cuenta y sin @usuario: al entrar se pide y no se puede saltar; los trofeos nuevos se anuncian.
  await page.evaluate(() => {
    const db = window.__db = { username: null };
    const ok = data => Promise.resolve({ data, error: null }), chain = { upsert: () => ok(null), insert: () => ok(null), select: () => chain, eq: () => chain, maybeSingle: () => ok(null) };
    const S = window.SintaxisStore;
    S.user = { id: '00000000-0000-4000-8000-0000000000e4', email: 'e2e@pouchbyte.test' };
    S.client = { from: () => chain, rpc: (n, a) => {
      if (n === 'league_me') return ok([{ name: 'Kibi-E2E4', public: false, tier: 0, invite_code: 'E2E4E2E4', league_id: null, week_end: '2026-12-06', promote: 5, demote: 5, username: db.username }]);
      if (n === 'user_set') { db.username = a.p_username; return ok(a.p_username); }
      if (n === 'league_awards') return ok([{ week: '2026-11-23', tier: 6, rank: 1, points: 90 }]);
      return ok([]);
    } };
  });
  await page.evaluate(() => window.__e2e.checkUsername());
  await expect(page.locator('#modal .unreq')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.locator('#modal').click({ position: { x: 5, y: 5 } });
  await expect(page.locator('#modal .unreq')).toBeVisible();
  await page.locator('#unIn').fill('kibi_fan');
  await page.locator('#unGo').click();
  await expect(page.locator('#modal')).toBeHidden();
  expect(await page.evaluate(() => window.__db.username)).toBe('kibi_fan');
  await page.evaluate(() => window.__e2e.loadAwards());
  await expect(page.locator('#modal .awardmodal .trophy')).toBeVisible();
  await page.locator('#modal [data-go="profile-logros"]').click();
  await expect(page.locator('.trophycase .shelf-tr')).toHaveCount(1);
  // El disfraz de la liga Miel (6) queda desbloqueado en el armario.
  await page.goto('/curso.html?e2e=1#kibi');
  await page.locator('[data-wtab="body"]').click();
  await expect(page.locator('[data-outfit="lg_honey"]')).not.toHaveClass(/locked/);
});

test('25. Pruébalo: sin botón en los ejemplos que no funcionan en el navegador, y con su entrada en los que piden datos', async ({ page }) => {
  test.setTimeout(90000);
  await start(page);
  // Día 13 de Python (módulos y pip): 6 ejemplos, solo 2 se pueden probar aquí; los otros 4 llevan la nota.
  await page.goto('/curso.html?e2e=1#day-13-guide');
  await expect(page.locator('.codewrap')).toHaveCount(6);
  await expect(page.locator('.copybtn.try')).toHaveCount(2);
  await expect(page.locator('.trylocal')).toHaveCount(4);
  // Día 2, sección 5: input() con la entrada de ejemplo, que se puede cambiar.
  await page.goto('/curso.html?e2e=1#day-2-try-4');
  await expect(page.locator('#tryIn')).toHaveValue('30');
  await page.locator('[data-act="code-run"]').click();
  await expect(page.locator('#outpanel')).toContainText('31', { timeout: 60000 });
  await page.locator('#tryIn').fill('41');
  await page.locator('[data-act="code-run"]').click();
  await expect(page.locator('#outpanel')).toContainText('42', { timeout: 30000 });
});

test.describe('Colección de Kibi', () => {
  test.use({ locale: 'es-ES' });
  test('Kibi 500 · catálogo, pistas y compras persistentes @motores', async ({ page, browserName }) => {
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => {
      if (m.type() !== 'error') return;
      // WebKit avisa de una opción de viewport de Chromium. Firefox cancela tareas al recargar.
      // Solo se excluyen esos diagnósticos del navegador. Los errores de página se registran siempre.
      if (browserName === 'webkit' && m.text() === 'Viewport argument key "interactive-widget" not recognized and ignored.') return;
      if (browserName === 'firefox' && m.text() === '[JavaScript Error: "InvalidStateError: Navigated away from page"]') return;
      errors.push(m.text());
    });
    await start(page);
    await page.evaluate(() => { window.NibbleProgress.add(window.SintaxisStore.state, 'e2e', { seeds: 300 }); window.SintaxisStore.save(); });
    await page.goto('/curso.html?e2e=1#kibi');
    const tab = key => page.locator(`[data-wtab="${key}"]`).click();
    const tile = id => page.locator(`[data-outfit="${id}"]`);
    await expect(page.locator('.cattile')).toHaveCount(24);
    const items = await page.locator('.daily .wtile').evaluateAll(nodes => nodes.map(n => n.dataset.outfit));
    for (let i = 0; i < 6; i++) {
      if (i) await page.locator('.whead [data-wpage="1"]').click();
      items.push(...await page.locator('.cattile').evaluateAll(nodes => nodes.map(n => n.dataset.outfit)));
    }
    expect(items.length).toBe(150);
    expect(new Set(items).size).toBe(150);
    await page.locator('#wFilter').selectOption('body');
    await page.locator('#wSearch').fill('ajolote');
    await expect(page.locator('.wtile')).toHaveCount(1);
    await tile('kb_hood_axolotl').click();
    await page.locator('#modal [data-act="buy"]').click();
    await expect(tile('kb_hood_axolotl')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.stat.seeds b')).toHaveText('40');
    await tab('secrets');
    await expect(page.locator('.wslot h2')).toContainText('/50');
    await page.locator('#wSearch').fill('puntada');
    await expect(page.locator('.wtile')).toHaveCount(0);
    await page.locator('#wSearch').fill('');
    await expect(tile('kb_find_stitch').locator('b')).toHaveText('???');
    await tile('kb_find_stitch').click();
    await page.locator('#wRiddle input').fill('sin respuesta');
    await page.locator('#wRiddle input').press('Enter');
    await expect(page.locator('#wRiddle [role="status"]')).not.toBeEmpty();
    await page.locator('#wRiddle input').fill(' KAwS ');
    await page.locator('#wRiddle button[type=submit]').click();
    await page.locator('[data-reveal]').click();
    await expect(tile('kb_find_stitch')).toHaveAttribute('aria-pressed', 'true');
    await page.reload();
    await tab('face');
    await page.locator('#wFilter').selectOption('mine');
    await expect(tile('kb_find_stitch')).toHaveAttribute('aria-pressed', 'true');
    await tab('body');
    await expect(tile('kb_hood_axolotl')).toHaveAttribute('aria-pressed', 'true');
    await tab('shop');
    await page.locator('#wSearch').fill('ajolote');
    await expect(page.locator('.wtile')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(errors).toEqual([]);
  });
});

test('Invitado con Supabase configurado y cuenta opcional @motores', async ({page}) => {
  const calls=[];
  await page.route('**/assets/js/config.js*',r=>r.fulfill({ contentType:'text/javascript',
    body:"window.SINTAXIS_CONFIG={supabaseUrl:'https://mock.supabase.co',supabaseAnonKey:'test',google:false};" }));
  await page.route('https://mock.supabase.co/**',r=>{
    const url=new URL(r.request().url());
    if(!url.pathname.endsWith('/settings'))calls.push(url.pathname);
    return r.fulfill({json:{},headers:{'Access-Control-Allow-Origin':'*'}});
  });
  await page.goto('/curso.html?empezar=javascript');
  await passGate(page);
  await page.locator('[data-ob="skip"]').click();
  await expect(page.locator('.dayrow')).toHaveCount(30);
  expect(await page.evaluate(()=>window.SintaxisStore.key())).toBe('sintaxis.v3.local');
  await page.evaluate(()=>{
    const store=window.SintaxisStore;
    store.state.drafts.test='persist';
    store.save();
  });
  await page.reload();
  await expect(page.locator('.dayrow')).toHaveCount(30);
  expect(await page.evaluate(()=>window.SintaxisStore.state.course)).toBe('javascript');
  await page.evaluate(()=>{window.location.hash='profile';});
  await page.locator('[data-land=signin]').click();
  await expect(page.locator('#authForm')).toBeVisible();
  await page.locator('#auth [data-land=start]').click();
  await expect(page.locator('#shell')).toBeVisible();
  expect(await page.evaluate(()=>window.SintaxisStore.state.drafts.test)).toBe('persist');
  expect(calls).toEqual([]);
});
