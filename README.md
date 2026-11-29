# Nibble

Aprende **Python, Java, JavaScript y C++** byte a byte, con retos de 30 días, rachas, vidas, experiencia y ejercicios cortos. Un *nibble* son 4 bits, uno por cada lenguaje del curso; cada día del reto es un byte y cada uno de sus 8 niveles, un bit.

El formato de reto de 30 días se inspira en retos de la comunidad como 30 Days Of Python de Asabeneh. El temario, las lecciones y los ejercicios de Nibble son propios.

Te acompaña **Kibi**, un hámster programador que mordisquea código. Lleva una tarjeta `</>` del color del curso que estás haciendo. Tiene armario con 43 disfraces: 14 llegan con los logros y 29 al completar niveles (del 3 al 240) que le pones en la pestaña **Kibi**. Los disfraces se dibujan encima de Kibi sin cambiar su forma, su cara ni sus colores.


En JavaScript, los programas se ejecutan en `sandbox.html`, abierta en un `<iframe sandbox="allow-scripts">` con su propia CSP: origen aislado, sin acceso a la sesión, localStorage, IndexedDB, cookies ni red, y con un Worker dentro. `console.log` va al panel de salida y `prompt()` lee la entrada del ejercicio.

Java y C++ se compilan en el servidor: la Edge Function `supabase/functions/run-code` reenvía el código a [Judge0](https://judge0.com) (propio o de RapidAPI) solo para usuarios con sesión y con un límite diario por usuario (tabla `run_quota`). Sin conexión o sin cuenta, la app lo explica. Para activarlo: vuelve a ejecutar `supabase/schema.sql`, define los secretos de la función (`JUDGE0_URL`, `JUDGE0_KEY`, `JUDGE0_HOST`, `ALLOWED_ORIGINS` y, si quieres, `RUN_DAILY_LIMIT`; detalles al principio de `index.ts`) y publícala con `supabase functions deploy run-code`. La clave de Judge0 vive solo en los secretos de Supabase.

En el curso de Python, los programas del editor se ejecutan en el propio navegador con [Pyodide](https://pyodide.org) dentro de un Web Worker: **Ejecutar** muestra la salida y los errores (explicados en una frase), y **Comprobar** pasa las pruebas del ejercicio. Un programa que tarda más de 5 s se corta sin congelar la página. Pyodide (unos 13 MB) se descarga la primera vez que se pulsa Ejecutar y después funciona sin conexión.

El **Taller de Kibi** (pestaña Taller) tiene 12 proyectos por curso sobre la tienda de Kibi: 3 en cada uno de los días 7, 14, 21 y 30 (la caja registradora, la agenda de clientes, el informe de ventas y la tienda completa). Cada proyecto son 3 pasos encadenados: cada paso parte del código del anterior. Hay pistas en 3 niveles (la idea, la línea clave y la solución, que deja el paso sin XP) y cada proyecto terminado añade una pieza a la ilustración de la tienda. Los proyectos están en `content/workshop/` y `node scripts/check-code.mjs` ejecuta sus soluciones en los 4 lenguajes.

El **Repaso de hoy** (tarjeta del mapa) trae los ejercicios del temario que fallaste cuando toca repasarlos: un fallo vuelve al día siguiente y cada acierto lo aleja 1, 3, 7 y 14 días; el siguiente acierto lo da por aprendido. Como mucho 10 por sesión, 3 XP por cada acierto a la primera y sin vidas en juego. La tarjeta solo sale si hay algo pendiente. El calendario y la unión entre dispositivos están en `assets/js/progress.js` (pruebas en `scripts/test-progress.mjs`).

Si falta la traducción de un curso, la app muestra la versión en español.

## Pruebas

```
npm test                          # progreso, textos, generador, seguridad y la función run-code
npm install && npx playwright install chromium firefox webkit
node scripts/check-code.mjs       # soluciones del Taller y del editor contra sus pruebas (Java y C++ si hay javac y g++)
npm run e2e                       # 14 recorridos a 375 y 1280 px; los de JavaScript aislado, también en Firefox y WebKit
node scripts/validate.mjs         # contenido de los 4 cursos (y ejecuta las soluciones de los programas de Python y JavaScript)
node scripts/build-vendor.mjs     # regenera CodeMirror y copia Pyodide a assets/vendor/
```

Base de datos: `npm run test:db` ejecuta `supabase/schema.sql` y `supabase/test-rls.sql` en PGlite (un Postgres sin servidor, también en el CI); en Supabase, `test-rls.sql` también se puede ejecutar en el SQL Editor (seguridad por filas, límites y medición). Copias de seguridad y qué hacer ante un incidente: [docs/INCIDENTES.md](docs/INCIDENTES.md).

## Licencia

Todos los derechos reservados (ver [LICENSE](LICENSE)). Hasta el 27 de noviembre de 2026 el proyecto se publicó con licencia MIT; esas copias anteriores conservan esa licencia. Los componentes de terceros mantienen las suyas: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

Seguridad: [SECURITY.md](SECURITY.md).
