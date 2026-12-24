# Arquitectura

Web estática (sin compilar) que funciona sin conexión gracias al service worker (`sw.js`). Supabase es opcional: sin `config.js`, todo se guarda en el navegador.

## Dos páginas

- `index.html` es la **portada** (`/`): qué es PouchByte, el vídeo del recorrido, la instalación de la app (Mac y Windows), el curso web de 30 días, las diferencias entre la web y la app, los planes Gratis y Premium y las licencias. Usa solo `assets/site/` (`early.js`, `site.js`, `site.css`, `temario.js`, `img/`, `media/`). La CSP solo permite scripts propios.
- `curso.html` es el **curso** (`/curso` en Cloudflare). `curso.html?empezar=python` entra directo al curso elegido; `curso.html#inicio` muestra la antigua presentación interna.
- Al publicar, `scripts/build-site.mjs` junta los scripts de `curso.html` en `assets/js/curso.js` y comprime `app.css`, solo en la copia `_site`. En el repositorio siguen sueltos. Para probar esa copia: `SITE=<carpeta> npm run e2e`.
- `assets/site/temario.js` se genera con `node scripts/build-temario.mjs` a partir de `content/*/es.js` (días 1–30). El CI falla si no está al día (`--check`).
- El service worker sigue en la raíz porque `sandbox.html` lo necesita, pero no guarda la portada: `/`, `/index.html` y `/assets/site/*` siempre van a la red. Sin conexión, una navegación a la portada abre el curso guardado. Al activarse una versión nueva, recarga las pestañas que estaban en la portada.
- El vídeo `assets/site/media/pouchbyte-recorrido.mp4` (38 s, 1440x900) se monta fuera del repositorio con PouchFrames a partir de grabaciones reales de la web y de la app 8.1, con planos de PouchCine, voz de PouchVoice, palabras de PouchScribe y mezcla de PouchMix.

## Scripts del curso, en orden de carga (`curso.html`)

| Archivo | Qué hace |
|---|---|
| `assets/js/theme.js` | Tema, tamaño de letra y bloqueo de iframes ajenos (antes de pintar) |
| `assets/js/config.js` | Configuración de Supabase y CAPTCHA (la escribe el CI) |
| `assets/js/content-api.js`, `order.js` | Registro del temario y orden de los días |
| `assets/js/i18n.js`, `i18n/*.js` | Textos de la interfaz en 4 idiomas |
| `assets/js/progress.js` | Lógica pura del progreso (racha, repaso, uniones); probada en `scripts/test-progress.mjs` |
| `assets/js/store.js` | Estado del usuario, guardado local y sincronización con Supabase |
| `assets/js/kibi.js` | Dibujos de Kibi, su ropa y los trofeos (sin estado); probado en `scripts/test-kibi.mjs` |
| `assets/js/app.js` | Núcleo de la interfaz: `VERSION`, estado, utilidades, iconos, contenido y navegación |
| `assets/js/app/chrome.js` | Barra superior, menú lateral y barra de hoy |
| `assets/js/app/learn.js` | Mapa, día (guía y niveles) y editor de programas |
| `assets/js/app/runner.js` | Ejecuta el código del alumno: Python en un Worker, JavaScript en un iframe aislado |
| `assets/js/app/workshop.js` | Taller de Kibi |
| `assets/js/app/wardrobe.js` | Cursos y armario (tienda de semillas) |
| `assets/js/app/league.js` | Liga, amigos, @usuario y trofeos |
| `assets/js/app/profile.js` | Perfil, estadísticas, logros, ajustes y descarga sin conexión |
| `assets/js/app/shell.js` | Bienvenida, sugerencias, render principal, modales y paleta de comandos |
| `assets/js/app/lesson-build.js` | Cómo se arma cada nivel, el repaso, el reto diario y el examen |
| `assets/js/app/lesson.js` | Motor de lecciones: ejercicio, corrección y pantalla final |
| `assets/js/app/landing.js` | Portada, acceso, arranque y control de edad |
| `assets/js/app/events.js` | Eventos de la página; llama a `boot()` y va el último |

`practice.js` (ejercicios generados) y CodeMirror se cargan solo cuando hacen falta.

## Reglas

- Los archivos de `app.js` y `app/` son scripts clásicos que comparten el ámbito global: no se reescribe nada al moverlos, pero un nombre de primer nivel no puede repetirse en dos archivos. Al cargar solo se declaran cosas; nada se ejecuta hasta `boot()`.
- Un archivo nuevo en `app/` va en `curso.html` y en `CORE` de `sw.js`, en el mismo orden. Ningún módulo pasa de 400 líneas.
- `scripts/test-security.mjs` comprueba todo esto, además de que ningún dato ajeno entra en el HTML sin pasar por `esc()`.
- Al publicar un cambio de la web, sube `VERSION` en `assets/js/app.js` y en `sw.js` a la vez.

## Pruebas

`npm run lint` (ESLint: a cada módulo de la interfaz se le pasan los nombres que declaran los demás, así encuentra cualquier nombre sin definir), `npm test` (lógica, Kibi, seguridad, funciones del servidor), `npm run test:db` (base de datos en PGlite), `node scripts/validate.mjs` (temario) y `npm run e2e` (Playwright con las cabeceras de `_headers`).
