// Portada (index.html): lo que se puede tocar sin cuenta. La lección del día 1, el temario y las pestañas.
import { test, expect } from '@playwright/test';

// Respuestas correctas de los ocho niveles de assets/site/site.js (LEVELS[i].opts[ok]).
const RIGHT = ['Hola, Kibi', '6', 'print', 'La primera', 'bytes', 'float', '4', 'True'];
const exact = s => new RegExp(`^${s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`);

test('portada: la lección del día 1 enciende los 8 bits y termina en 0xFF @motores', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('/');
  await expect(page.locator('h1')).toContainText('byte a byte');
  await expect(page.locator('#hex')).toHaveText('0x00');
  // Un fallo no avanza: el botón queda desactivado y el bit sigue apagado.
  await page.locator('#qOpts .opt').filter({ hasText: exact('"Hola, Kibi"') }).click();
  await expect(page.locator('#qOpts .opt.wrong')).toBeDisabled();
  await expect(page.locator('#byte span.on')).toHaveCount(0);
  for (const [i, a] of RIGHT.entries()) {
    await expect(page.locator('#qKind')).toContainText(`Nivel ${i + 1}`);
    await page.locator('#qOpts .opt').filter({ hasText: exact(a) }).click();
    await expect(page.locator('#byte span.on')).toHaveCount(i + 1);
  }
  await expect(page.locator('#hex')).toHaveText('0xFF');
  await expect(page.locator('#lessonDone')).toBeVisible();
  await page.locator('#lessonAgain').click();
  await expect(page.locator('#hex')).toHaveText('0x00');
  expect(errors).toEqual([]);
});

test('portada: temario de 30 días por lenguaje y enlace al curso', async ({ page }) => {
  await page.goto('/#curso');
  await expect(page.locator('#days .day')).toHaveCount(30);
  await expect(page.locator('#days .day.week')).toHaveCount(4);
  await page.locator('#days .day[data-n="7"]').click();
  await expect(page.locator('#dayNum')).toContainText('Día 7 de 30');
  await expect(page.locator('#dayTitle')).not.toBeEmpty();
  await page.locator('#langTabs [data-lang="javascript"]').click();
  await expect(page.locator('#courseCta')).toHaveAttribute('href', 'curso.html?empezar=javascript');
  await expect(page.locator('#dayNum')).toContainText('Día 7 de 30');
  // Flechas del teclado entre pestañas.
  await page.locator('#langTabs [data-lang="javascript"]').focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#langTabs [data-lang="java"]')).toHaveAttribute('aria-selected', 'true');
});

test('portada: descargas de macOS y Windows', async ({ page }) => {
  await page.goto('/#instalar');
  await expect(page.locator('#p-mac a[href$="-arm64.dmg"]')).toBeVisible();
  await page.locator('#t-win').click();
  await expect(page.locator('#p-win a[href$="Windows-x64.zip"]')).toBeVisible();
  await expect(page.locator('#p-mac')).toBeHidden();
});

test('portada: "Empezar el curso" abre curso.html sin la bienvenida antigua', async ({ page }) => {
  await page.goto('/#curso');
  await page.locator('#courseCta').click();
  await expect(page).toHaveURL(/curso\.html$/);
  await expect(page.locator('#landing')).toBeHidden();
  await expect(page.locator('#gateGo')).toBeVisible();
});

test('una dirección que no existe responde 404 con la página propia', async ({ page }) => {
  const res = await page.goto('/no/existe');
  expect(res.status()).toBe(404);
  await expect(page.getByRole('heading', { name: 'Esta página no existe' })).toBeVisible();
  expect(await page.locator('img').evaluate(i => i.naturalWidth)).toBeGreaterThan(0);
  await page.getByRole('link', { name: 'Volver a la portada' }).click();
  await expect(page.locator('#top h1')).toBeVisible();
});

test('portada: en el móvil no se descarga el vídeo y lo largo va plegado', async ({ page }) => {
  const movil = page.viewportSize().width <= 640, videos = [];
  page.on('request', r => { if (r.url().includes('.mp4')) videos.push(r.url()); });
  await page.goto('/');
  await expect(page.locator('#top h1')).toHaveCSS('opacity', '1');
  const rows = page.locator('#compare tbody tr'), more = page.locator('#compareMore'), req = page.locator('#p-mac .req');
  if (movil) {
    await page.waitForTimeout(800);
    expect(videos).toEqual([]);
    await expect(req).not.toHaveAttribute('open');
    await expect(rows.nth(5)).toBeHidden();
    await more.click();
    await expect(more).toHaveAttribute('aria-expanded', 'true');
    // El vídeo se pide al pulsar Reproducir.
    await page.locator('#tourPause').click();
    await expect.poll(() => videos.length).toBeGreaterThan(0);
  } else {
    await expect.poll(() => videos.length).toBeGreaterThan(0);
    await expect(more).toBeHidden();
    await expect(req).toHaveAttribute('open');
  }
  await expect(rows.last()).toBeVisible();
});

test('portada: la licencia se pide por correo (tarjeta Premium, pie de licencias y dudas)', async ({ page }) => {
  await page.goto('/#licencias');
  const mail = 'mailto:pouchbyte@gmail.com?subject=Licencia%20de%20PouchByte';
  await expect(page.locator('.plan-mail')).toContainText('Para obtener la licencia, escríbenos a pouchbyte@gmail.com');
  for (const a of ['.plan-mail a', '.lic-foot p a', '.lic-foot .btn']) await expect(page.locator(a)).toHaveAttribute('href', mail);
  await page.getByText('¿Cómo consigo la licencia Premium?').click();
  await expect(page.locator('.faq details[open] a')).toHaveAttribute('href', mail);
});

test('portada: a la vista, la licencia que se compra; las otras cuatro, al desplegar', async ({ page }) => {
  await page.goto('/#licencias');
  await expect(page.locator('.lic-name:visible')).toHaveText(['Personal']);
  await page.locator('.lic-more summary').click();
  await expect(page.locator('.lic-name:visible')).toHaveCount(5);
});

test('edad: la lección de muestra se puede probar antes, sin guardar nada', async ({ page }) => {
  await page.goto('/curso.html');
  await page.locator('.gate-try').click();
  await expect(page).toHaveURL(/\/#lesson$/);
  await expect(page.locator('#lesson')).toBeInViewport();
  await page.locator('#qOpts .opt').filter({ hasText: exact('Hola, Kibi') }).click();
  await expect(page.locator('#byte span.on')).toHaveCount(1);
  expect(await page.evaluate(() => localStorage.getItem('nibble.gate'))).toBeNull();
  // Entrar al curso sigue pidiendo la edad.
  await page.goto('/curso.html');
  await expect(page.locator('#gateGo')).toBeVisible();
});

test('edad: en la primera visita se pide sin esperar a la conexión con las cuentas', async ({ page }) => {
  let soltar; const espera = new Promise(r => { soltar = r; });
  await page.route('**/assets/js/config.js*', r => r.fulfill({ contentType: 'text/javascript', body: "window.SINTAXIS_CONFIG={supabaseUrl:'https://prueba.supabase.co',supabaseAnonKey:'prueba'};" }));
  await page.route('**/assets/vendor/supabase-js*', async r => { await espera; await r.abort(); });
  await page.route('https://prueba.supabase.co/**', r => r.abort());
  await page.goto('/curso.html', { waitUntil: 'commit' });
  await page.locator('#gateAge').fill('20');
  await page.locator('#gateTerms').check();
  await page.locator('#gateGo').click();
  await expect(page.locator('.gate')).toHaveCount(0);
  soltar();
  await expect(page.locator('#shell')).toBeVisible();
  await expect(page.locator('.gate')).toHaveCount(0);
});

test('portada: en el móvil lo largo va plegado y al ensanchar no se pierde nada', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const pasos = page.locator('#p-mac .steps');
  await expect(pasos).toBeHidden();
  await page.locator('#p-mac .fold > summary').click();
  await expect(pasos).toBeVisible();
  await page.locator('#p-mac .fold > summary').click();
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(pasos).toBeVisible();
  await expect(page.locator('.fold > summary').first()).toBeHidden();
});
