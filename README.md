# PouchByte

**https://pouchbyte.com** tiene dos partes:

- **La portada** (`index.html`): explica qué es PouchByte con un vídeo narrado de 38 s, cómo instalar la app en Mac o Windows, el curso web gratis de 30 días, en qué se diferencian la web y la app, los planes (Gratis y Premium, 14,99 € en compra única, con 7 días de prueba) y los cinco tipos de licencia.
- **El curso web** (`curso.html`, en `/curso`): 30 días por lenguaje en Python, Java, JavaScript y C++, gratis y sin instalar nada.

La **app de escritorio** (Mac Apple Silicon y Windows x64) es la ampliación del curso web: añade Rust, lleva cada curso hasta el día 120, incluye *Mis proyectos* y lo ejecuta todo en el equipo, también sin conexión. Su código no está en este repositorio; aquí solo se enlazan sus descargas desde [Releases](https://github.com/AlessioGonzalez/PouchByte/releases).

Aprende **Python, Java, JavaScript y C++** byte a byte, con retos de 30 días, rachas, energía, semillas, experiencia y ejercicios cortos. Un *nibble* son 4 bits, uno por cada lenguaje del curso; cada día del reto es un byte y cada uno de sus 8 niveles, un bit.

El formato de reto de 30 días se inspira en retos de la comunidad como 30 Days Of Python de Asabeneh. El temario, las lecciones y los ejercicios de PouchByte son propios.

Te acompaña **Kibi**, un hámster programador que mordisquea código. Lleva una tarjeta `</>` del color del curso que estás haciendo. Tiene armario con 43 disfraces: 14 llegan con los logros y 29 al completar niveles (del 3 al 240) que le pones en la pestaña **Kibi**. Los disfraces se dibujan encima de Kibi sin cambiar su forma, su cara ni sus colores.


En JavaScript, los programas se ejecutan en `sandbox.html`, abierta en un `<iframe sandbox="allow-scripts">` con su propia CSP: origen aislado, sin acceso a la sesión, localStorage, IndexedDB, cookies ni red, y con un Worker dentro. `console.log` va al panel de salida y `prompt()` lee la entrada del ejercicio.

Java y C++ se compilan en el servidor: la Edge Function `supabase/functions/run-code` reenvía el código a [Judge0](https://judge0.com) (propio o de RapidAPI) solo para usuarios con sesión y con un límite diario por usuario (tabla `run_quota`). Sin conexión o sin cuenta, la app lo explica. Para activarlo: vuelve a ejecutar `supabase/schema.sql`, define los secretos de la función (`JUDGE0_URL`, `JUDGE0_KEY`, `JUDGE0_HOST`, `ALLOWED_ORIGINS` y, si quieres, `RUN_DAILY_LIMIT`; detalles al principio de `index.ts`) y publícala con `supabase functions deploy run-code`. La clave de Judge0 vive solo en los secretos de Supabase. Para no depender del límite de RapidAPI, Judge0 puede ir en un equipo propio con un túnel de Cloudflare: ver [docs/JUDGE0-PORTATIL.md](docs/JUDGE0-PORTATIL.md) (secretos `JUDGE0_URL` y `JUDGE0_TOKEN`).

Ligas semanales y amigos (pantalla Liga): necesitan cuenta. Diez ligas (de Semilla a Estrella; los 3 primeros de cada grupo ganan un trofeo y el disfraz de la liga, tabla league_awards), grupos de unas 30 personas y semana de lunes a domingo en Europe/Madrid. Los puntos los calcula la base de datos a partir de `level_results` (tope diario, menos XP al repetir niveles, sin resultados de tiempo imposible y bonus por reto diario y Taller); el navegador solo ve el nombre visible y los puntos de su grupo, y el nombre, la racha y la liga de sus amigos. Para activarlas: vuelve a ejecutar `supabase/schema.sql` con la extensión **pg_cron** activada (Supabase > Database > Extensions) para que el cierre semanal se programe solo. Las cifras (tamaño del grupo, cuántos suben y bajan, tope diario, bonus) están en la tabla `league_config`, y los reportes de nombres o puntuaciones, en `reports`. Cada cuenta elige un @usuario único (players.username, función user_set) y los amigos se añaden por código o con una solicitud por @usuario que la otra persona acepta (friend_request, friend_requests, friend_answer).

Cuenta y privacidad: antes de empezar, la app pide la edad (mínimo 14 años, sin excepción con permiso de los padres) y confirmar que se ha leído la política de privacidad; solo se guarda esa confirmación y la versión de los textos, nunca la edad. En Perfil > Ajustes se pueden **descargar los datos** (JSON) y **eliminar la cuenta** (escribiendo ELIMINAR). Para que eliminar funcione, publica la Edge Function con `supabase functions deploy delete-account` (usa el secreto `ALLOWED_ORIGINS`, el mismo que run-code); borra el usuario y, en cascada, todas sus filas. Textos legales: `terminos.html`, `privacidad.html`, `aviso-legal.html` (rellena los huecos de nombre, NIF y domicilio) y `condiciones-centros.html`; deben revisarlos un profesional antes de cobrar.

Dominio: la web se publica en **https://pouchbyte.com** (Cloudflare Pages, proyecto `pouchbyte`; así el repositorio puede ser privado). El workflow `pages.yml` sube la web a Cloudflare si existen los secretos `CLOUDFLARE_API_TOKEN` y `CLOUDFLARE_ACCOUNT_ID`; si no, la publica en GitHub Pages. El dominio se añade en Cloudflare > Workers & Pages > pouchbyte > Custom domains. Tras cambiar de dominio, añade `https://pouchbyte.com` en Supabase (Authentication > URL Configuration: Site URL y Redirect URLs), en Google Cloud (orígenes de JavaScript autorizados) y en el secreto `ALLOWED_ORIGINS` de las Edge Functions. Desde la versión 4.39 el curso vive en `/curso`: el inicio de sesión vuelve a `https://pouchbyte.com/curso`, así que esa dirección también tiene que estar en Redirect URLs. El progreso sin cuenta vive en el navegador de cada origen, así que no pasa solo de la dirección antigua a la nueva; con cuenta se recupera al iniciar sesión.

En el curso de Python, los programas del editor se ejecutan en el propio navegador con [Pyodide](https://pyodide.org) dentro de un Web Worker: **Ejecutar** muestra la salida y los errores (explicados en una frase), y **Comprobar** pasa las pruebas del ejercicio. Un programa que tarda más de 5 s se corta sin congelar la página. Pyodide (unos 13 MB) se descarga la primera vez que se pulsa Ejecutar y después funciona sin conexión.

El **Taller de Kibi** (pestaña Taller) tiene 12 proyectos por curso sobre la tienda de Kibi: 3 en cada uno de los días 7, 14, 21 y 30 (la caja registradora, la agenda de clientes, el informe de ventas y la tienda completa). Cada proyecto son 3 pasos encadenados: cada paso parte del código del anterior. Hay pistas en 3 niveles (la idea, la línea clave y la solución, que deja el paso sin XP) y cada proyecto terminado añade una pieza a la ilustración de la tienda. Los proyectos están en `content/workshop/` y `node scripts/check-code.mjs` ejecuta sus soluciones en los 4 lenguajes.

El **Repaso de hoy** (tarjeta del mapa) trae los ejercicios del temario que fallaste cuando toca repasarlos: un fallo vuelve al día siguiente y cada acierto lo aleja 1, 3, 7 y 14 días; el siguiente acierto lo da por aprendido. Como mucho 10 por sesión, 3 XP por cada acierto a la primera y sin gastar energía. La tarjeta solo sale si hay algo pendiente. El calendario y la unión entre dispositivos están en `assets/js/progress.js` (pruebas en `scripts/test-progress.mjs`).

**Energía**: hasta 25. Cada sección de un nivel o reto gasta 1, bien o mal; un nivel perfecto devuelve 5. Se recupera 1 cada 2 minutos y el nivel extra la llena. El repaso, el reto diario y la prueba de nivel no la gastan.

**Semillas y tienda de Kibi**: las semillas se ganan al terminar niveles (5, +3 si es perfecto), retos (15), repasos, la prueba de nivel, el reto diario (10) y pasos del Taller (5). Se gastan en la tienda (pantalla Kibi), que rota cada día: de los 19 disfraces de tienda, ofrece 6 que aún no tienes, elegidos con la fecha (igual para todos) y cambia a medianoche. Lo comprado queda en su hueco del armario. Las semillas ganadas se cuentan por dispositivo y las compras se unen, así que jugar en dos dispositivos no las duplica ni las pierde. Kibi tiene 109 disfraces (37 de ellos, ropa) en 5 huecos: cabeza, cara, cuello, ropa (recortada a su silueta, así su forma no cambia) y cartel (lo que lleva en las patas en lugar del cartel `</>`).

**Secciones de cada persona**: cada nivel se arma de nuevo en cada partida, con ejercicios generados con valores al azar, y sus secciones se barajan. El generador (`assets/js/practice.js`) cubre los 30 días de los 4 cursos: cada día tiene al menos una familia de su tema, que da el ejercicio propio de cada nivel y el reto final. El temario escrito a mano solo se usa si no hay generador. Un fallo en un ejercicio generado vuelve al repaso como otro nuevo de la misma familia. Dos personas comparten algún ejercicio de un nivel en un 1,4-1,7 % de los casos de media (el día con más coincidencias, un 6 %); `scripts/test-app.mjs` falla si pasa del 6 %.

**Reto diario**: un ejercicio que es el mismo para todos los que van por la misma semana del curso ese día (semilla: fecha, curso y semana; solo temas del primer día de la semana). Da 15 XP y 10 semillas una vez al día. **Protectores de racha**: se gana 1 cada 7 días seguidos (como mucho 2) y se gasta solo si falta un día. Se guardan con identificadores (inicio de la racha y día, y el día perdido), así unir dos dispositivos no los duplica ni los pierde.

Si falta la traducción de un curso, la app muestra la versión en español.

## Pruebas

```
npm test                          # progreso, textos, generador, seguridad y la función run-code
npm install && npx playwright install chromium firefox webkit
node scripts/check-code.mjs       # soluciones del Taller y del editor contra sus pruebas (Java y C++ si hay javac y g++)
npm run check:guide               # ejemplos de la guía ("Pruébalo") de Python y JavaScript, como en la app
npm run lint                      # ESLint: errores comunes y nombres sin definir entre módulos
npm run e2e                       # recorridos del curso y de la portada a 375 y 1280 px; los de JavaScript aislado, también en Firefox y WebKit
node scripts/build-temario.mjs    # regenera el temario de la portada (assets/site/temario.js); --check solo comprueba
node scripts/validate.mjs         # contenido de los 4 cursos (y ejecuta las soluciones de los programas de Python y JavaScript)
node scripts/build-vendor.mjs     # regenera CodeMirror y copia Pyodide a assets/vendor/
```

Base de datos: `npm run test:db` ejecuta `supabase/schema.sql` y `supabase/test-rls.sql` en PGlite (un Postgres sin servidor, también en el CI); en Supabase, `test-rls.sql` también se puede ejecutar en el SQL Editor (seguridad por filas, límites y medición). Copias de seguridad y qué hacer ante un incidente: [docs/INCIDENTES.md](docs/INCIDENTES.md). Qué hay en cada archivo de la web: [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md).

## Licencia

Todos los derechos reservados (ver [LICENSE](LICENSE)). Hasta el 27 de noviembre de 2026 el proyecto se publicó con licencia MIT; esas copias anteriores conservan esa licencia. Los componentes de terceros mantienen las suyas: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

Seguridad: [SECURITY.md](SECURITY.md).
