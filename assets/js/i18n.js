/* Textos de la interfaz: núcleo. Cada idioma está en assets/js/i18n/<idioma>.js (español, inglés, francés e italiano)
   y se descarga solo el que se usa (I18N.load); theme.js ya lo pide por adelantado.
   t('clave', {variables}). Las claves con _one/_other se eligen según la variable n. */
(function (g) {
  const D = {}, LOCALES = ['es', 'en', 'fr', 'it'], pending = {};
  let cur = 'es';
  function pick(dict, k, v) {
    if (!dict) return undefined;
    if (v && typeof v.n === 'number' && dict[k + '_one'] !== undefined) return v.n === 1 ? dict[k + '_one'] : dict[k + '_other'];
    return dict[k];
  }
  function t(k, v) {
    let s = pick(D[cur], k, v);
    if (s === undefined) s = pick(D.es, k, v);
    if (s === undefined) return k;
    return String(s).replace(/\{(\w+)\}/g, (m, x) => (v && v[x] !== undefined ? v[x] : m));
  }
  // Descarga un idioma (una sola vez). Sin conexión, el service worker lo sirve de su caché.
  function load(l) {
    if (!LOCALES.includes(l)) l = 'es';
    if (D[l]) return Promise.resolve();
    return pending[l] || (pending[l] = new Promise((res, rej) => {
      const el = document.createElement('script');
      el.src = 'assets/js/i18n/' + l + '.js';
      el.onload = res;
      el.onerror = () => { delete pending[l]; el.remove(); rej(new Error('i18n ' + l)); };
      document.head.appendChild(el);
    }));
  }
  g.I18N = {
    locales: LOCALES,
    add(l, dict) { D[l] = Object.assign(D[l] || {}, dict, g.NibbleKibi?.collectionLabels?.[l]); },
    load,
    set(l) { cur = D[l] ? l : 'es'; },
    get() { return cur; },
    t,
    list(k) { return (D[cur] && D[cur][k]) || (D.es && D.es[k]); },
    _dict: D,
  };
})(window);
