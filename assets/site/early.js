/* Portada: lo que tiene que pasar antes de pintar.
   - Vuelta de Google o de un enlace de correo de Supabase que cae en la portada (si la dirección de vuelta del
     proyecto es la raíz): se reenvía al curso, que es quien sabe leerla.
   - La app instalada en el móvil (PWA antigua con start_url "./") abre directamente el curso.
   - Marca <html class="js"> para que el CSS sepa que hay JavaScript. */
(function () {
  'use strict';
  var l = location;
  if (/(access_token|refresh_token|error_description|[?&#]code)=/.test(l.hash + l.search)) {
    l.replace('curso.html' + l.search + l.hash);
    return;
  }
  try {
    if (window.matchMedia && matchMedia('(display-mode: standalone)').matches) { l.replace('curso.html'); return; }
  } catch (e) { /* sin matchMedia */ }
  document.documentElement.classList.add('js');
})();
