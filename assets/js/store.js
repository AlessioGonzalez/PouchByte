/* Estado del usuario y sincronización con Supabase.
   - Sin configurar Supabase (assets/js/config.js vacío): modo local, el progreso vive en localStorage.
   - Con Supabase: login con email y contraseña; el progreso se guarda en la tabla `progress`
     (una fila por usuario, con control de versiones mediante save_progress, ver supabase/schema.sql)
     y en localStorage como copia local. Cada nivel terminado se añade a la tabla `level_results`. */
(function (g) {
  const CFG = g.SINTAXIS_CONFIG || {};
  // El SDK necesita solo la dirección del proyecto (https://xxxx.supabase.co): si se copió con /rest/v1/
  // u otra ruta detrás, se quita; con ella, el inicio de sesión iría a una dirección que no existe.
  try { if (CFG.supabaseUrl) CFG.supabaseUrl = new URL(CFG.supabaseUrl).origin; } catch (e) { CFG.supabaseUrl = ''; }
  // Copia propia de supabase-js (sin CDN en tiempo de ejecución; licencia MIT, ver THIRD_PARTY_NOTICES.md).
  const SDK = 'assets/vendor/supabase-js-2.121.0.min.js';
  const P = g.NibbleProgress;
  const MAXH = P.MAXH, fresh = P.fresh, merge = P.merge;
  const uuid = () => (g.crypto && crypto.randomUUID ? crypto.randomUUID()
    : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3) | 8).toString(16); }));
  const LAST_USER = 'nibble.lastUser';
  // Identificador de este navegador para sus contadores (ver progress.js). No identifica a la persona.
  const device = () => { try { let d = localStorage.getItem('nibble.device'); if (!d) { d = uuid().slice(0, 8); localStorage.setItem('nibble.device', d); } return d; } catch (e) { return 'nostore'; } };

  const Store = {
    MAXH,
    cfg: CFG,
    configured: !!(CFG.supabaseUrl && CFG.supabaseAnonKey),
    client: null,
    user: null,
    state: fresh(),
    sync: 'local',
    _listeners: [],
    _timer: null,
    dev: device(),
    uid: null, // sin red al arrancar: usuario de la última sesión, para usar su copia local

    on(fn) { this._listeners.push(fn); },
    emit(ev, data) { this._listeners.forEach(f => f(ev, data)); },
    key() { return 'sintaxis.v3.' + (this.user ? this.user.id : this.uid || 'local'); },
    readLocal() {
      try { const s = JSON.parse(localStorage.getItem(this.key())); if (s && (s.v === 3 || s.v === P.V)) return s; /* una v3 la convierte upgrade() al usarla */ } catch (e) { /* sin almacenamiento */ }
      return null;
    },
    writeLocal() { try { localStorage.setItem(this.key(), JSON.stringify(this.state)); } catch (e) { /* sin almacenamiento */ } },
    use(s) { this.state = P.totals(P.upgrade(s)); return this.state; },
    // resetAt hace que las copias anteriores (otros dispositivos, la nube) no devuelvan el progreso borrado.
    reset() {
      // Se conservan las preferencias (no son progreso): curso, idioma, tema, sonido, letra, animaciones y bienvenida.
      const { course, locale, theme, sound, font, motion, codeTheme, onboarded, remind } = this.state;
      this.use(Object.assign(fresh(), { course, locale, theme, sound, font, motion, codeTheme, onboarded, remind, resetAt: Date.now() }));
      this.save();
    },
    save() {
      this.state.savedAt = Date.now();
      this.writeLocal();
      if (this.user) { clearTimeout(this._timer); this._timer = setTimeout(() => this.push(), 1200); }
    },
    flush() { if (this._timer) { clearTimeout(this._timer); this._timer = null; this.push(); } },
    setSync(s) { this.sync = s; this.emit('sync', s); },

    async loadSdk() {
      if (g.supabase) return;
      await new Promise((res, rej) => {
        const s = document.createElement('script');
        s.src = SDK; s.onload = res; s.onerror = rej;
        document.head.appendChild(s);
      });
    },

    /* Devuelve { needsAuth } */
    guestMode() {
      try { return localStorage.getItem('pouchbyte.web.guest') === '1'; }
      catch { return false; }
    },
    startGuest() {
      if (this.user) return;
      this.uid = null;
      this.use(this.readLocal());
      this.setSync('local');
      try { localStorage.setItem('pouchbyte.web.guest','1'); } catch { /* solo esta visita */ }
    },
    async init() {
      if (!this.configured) { this.use(this.readLocal()); this.setSync('local'); return { needsAuth: false }; }
      try { await this.loadSdk(); }
      catch (e) {
        // Sin red: se sigue con la copia local del último usuario, que se subirá en la próxima visita con red.
        this.configured = false;
        // Un fallo al cargar el SDK no identifica a la persona que está usando el navegador.
        this.uid = null;
        this.use(this.readLocal()); this.setSync('err'); return { needsAuth: false, sdkError: true };
      }
      this.client = g.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
      });
      // Proveedores activos en Supabase (para no enseñar "Continuar con Google" si no está activado).
      // Sin red o si falla, providers queda en null y el botón se muestra igual.
      this.providers = await fetch(CFG.supabaseUrl + '/auth/v1/settings', { headers: { apikey: CFG.supabaseAnonKey } })
        .then(r => (r.ok ? r.json() : null)).then(j => (j && j.external) || null).catch(() => null);
      this.client.auth.onAuthStateChange((ev) => {
        if (ev === 'PASSWORD_RECOVERY') this.emit('recovery');
        if (ev === 'SIGNED_OUT' && this.user) {
          this.user = null;
          this.uid = null;
          this.use(this.readLocal());
          this.emit('signedout');
        }
      });
      try {
        const { data } = await this.client.auth.getSession();
        if (data.session) { await this.startUser(data.session.user); return { needsAuth: false }; }
      } catch (e) { /* sin red o sesión corrupta: se pide entrar de nuevo */ }
      return { needsAuth: true };
    },

    async startUser(user) {
      try { localStorage.removeItem('pouchbyte.web.guest'); } catch { /* solo esta visita */ }
      this.user = user;
      this.rev = 0;
      try { localStorage.setItem(LAST_USER, user.id); } catch (e) { /* */ }
      this.use(this.readLocal());
      if (await this.pull()) await this.push();
    },

    // Lee la copia de la nube y la combina con la local. Devuelve false si falla.
    async pull(mode = 'login') {
      if (!this.user) return false;
      const user = this.user, state = this.state, revision = this.rev;
      const refresh = mode === 'refresh';
      if (refresh && (this._timer || this.sync === 'busy' || this._reading)) return false;
      if (refresh) this._reading = true;
      else this.setSync('busy');
      try {
        const { data, error } = await this.client.from('progress').select('state, revision').eq('user_id', user.id).maybeSingle();
        if (this.user !== user || this.state !== state) return false;
        // Una lectura en segundo plano no puede adelantar un guardado ni pisar un cambio local.
        if (refresh && (this._timer || this.sync === 'busy' || this.rev !== revision)) return false;
        if (error) { this.setSync('err'); return false; }
        if (refresh && (!data || data.revision <= revision)) return false;
        if (data?.state) {
          const next = merge(state, data.state);
          if (mode !== 'login') {
            next.course = state.course;
            next.locale = state.locale;
          }
          // La interfaz conserva una referencia a este objeto incluso durante un reintento.
          for (const key of Object.keys(state)) if (!Object.hasOwn(next, key)) delete state[key];
          Object.assign(state, next);
        }
        this.rev = data?.revision || 0;
        this.writeLocal();
        if (mode !== 'login') this.emit('remote');
        return true;
      } finally {
        if (refresh) this._reading = false;
      }
    },

    // Guarda con control de versiones (save_progress en schema.sql): si otro dispositivo
    // guardó antes, vuelve a leer, combina y reintenta.
    async push(tries = 0) {
      if (!this.user || !this.client) return;
      const user = this.user;
      this._timer = null;
      this.setSync('busy');
      let { data, error } = await this.client.rpc('save_progress', { p_state: this.state, p_revision: this.rev || 0 });
      if (this.user !== user) return;
      if (error && error.code === 'PGRST202') {
        // La base de datos aún no tiene save_progress (schema.sql antiguo): guardado directo.
        ({ error } = await this.client.from('progress').upsert({ user_id: this.user.id, state: this.state }));
        this.setSync(error ? 'err' : 'ok');
        if (!error) this.flushResults();
        return;
      }
      if (error) { this.setSync('err'); return; }
      if (data === null) {
        if (tries < 3 && await this.pull('conflict')) return this.push(tries + 1);
        if (this.user === user) this.setSync('err'); return;
      }
      this.rev = data;
      this.setSync('ok');
      this.flushResults();
    },

    // Historial de niveles terminados (tabla level_results). Se guarda en una cola local
    // y se envía cuando hay conexión, así no se pierde nada sin red.
    resultsKey() { return this.key() + '.results'; },
    logResult(r) {
      if (!this.user) return;
      try {
        const q = JSON.parse(localStorage.getItem(this.resultsKey()) || '[]');
        q.push(Object.assign({ client_id: uuid() }, r));
        localStorage.setItem(this.resultsKey(), JSON.stringify(q.slice(-200)));
      } catch (e) { /* sin almacenamiento */ }
      this.flushResults();
    },
    async flushResults() {
      if (!this.user || !this.client || this._flushing) return;
      let q;
      try { q = JSON.parse(localStorage.getItem(this.resultsKey()) || '[]'); } catch (e) { return; }
      if (!q.length) return;
      this._flushing = true;
      const key = this.resultsKey();
      // client_id es único (schema.sql): si un envío llegó pero se perdió la respuesta, o dos pestañas
      // envían la misma cola, el servidor ignora las filas repetidas.
      const rows = q.map(r => Object.assign({}, r, { user_id: this.user.id }));
      let { error } = await this.client.from('level_results').upsert(rows, { onConflict: 'client_id', ignoreDuplicates: true });
      if (error && /PGRST204|42703|42P10/.test(error.code || '')) {
        // Base de datos sin la columna client_id (schema.sql antiguo): envío normal.
        ({ error } = await this.client.from('level_results').insert(rows.map(({ client_id, day_id, ...r }) => r)));
      }
      // Un modo que la base de datos aún no conoce (schema.sql sin actualizar) rechaza el lote entero: se envían de una
      // en una y solo se descartan las que rechaza, para que la cola no se quede atascada para siempre.
      if (error && error.code === '23514') {
        error = null;
        for (const r of rows) {
          const res = await this.client.from('level_results').upsert([r], { onConflict: 'client_id', ignoreDuplicates: true });
          if (res.error && res.error.code !== '23514') { error = res.error; break; }
        }
      }
      this._flushing = false;
      if (error) return;
      try { localStorage.setItem(key, JSON.stringify(JSON.parse(localStorage.getItem(key) || '[]').slice(q.length))); } catch (e) { /* */ }
    },

    /* Medición sin datos personales (tabla events, ver schema.sql): solo tipo, curso, día e idioma.
       Sin usuario, sin identificador y sin cookies. Si falla (sin red, sin la tabla), el evento se pierde. */
    track(type, r = {}) {
      if (!this.user) return;
      if (!this.client) return;
      this.client.from('events').insert({ type, course: r.course || null, day: r.day || null, locale: r.locale || null })
        .then(() => {}, () => {});
    },

    /* Sugerencias. Con sesión iniciada se guardan en la tabla `suggestions` (schema.sql).
       Sin Supabase, o si esa tabla aún no existe, devuelve un enlace para abrirla como incidencia
       en GitHub (config.feedbackUrl, que el workflow rellena solo). Sin ninguno de los dos: Error('off'). */
    async sendSuggestion(row) {
      if (this.user && this.client) {
        const { error } = await this.client.from('suggestions').insert(row);
        if (!error) return { via: 'db' };
        // Tabla inexistente (schema.sql antiguo): se intenta por GitHub. Cualquier otro error se muestra.
        if (error.hint === 'rate_limit') throw new Error('limit');
        if (!/PGRST205|42P01/.test(error.code || '')) throw error;
      }
      const base = CFG.feedbackUrl;
      if (!base) throw new Error('off');
      const title = `[${row.kind}] ${row.message.replace(/\s+/g, ' ').slice(0, 70)}`;
      const body = row.message + (row.course ? `\n\n---\n${row.course} · día ${row.day} · ${row.locale}` : `\n\n---\n${row.locale}`);
      return { via: 'github', url: `${base}${base.includes('?') ? '&' : '?'}title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}` };
    },

    /* Ejecuta Java o C++ en el servidor (Edge Function run-code, que usa Judge0). Necesita conexión y sesión.
       Devuelve { out, err, type, cut, remaining } o lanza Error con message 'offline' | 'auth' | 'quota' | 'runner'. */
    async runRemote(lang, code, input) {
      if (!navigator.onLine) throw new Error('offline');
      if (!this.configured || !this.client || !this.user) throw new Error('auth');
      const { data, error } = await this.client.functions.invoke('run-code', { body: { lang, code, input } });
      if (!error) return data;
      const status = error.context && error.context.status;
      throw new Error(status === 401 ? 'auth' : status === 429 ? 'quota' : error.name === 'FunctionsFetchError' ? 'offline' : 'runner');
    },

    // Inicio de sesión con Google: Supabase lleva a la página de Google y vuelve a esta misma dirección,
    // donde init() recoge la sesión de la URL (detectSessionInUrl). Requiere activar Google en Supabase.
    async signInGoogle() {
      const { error } = await this.client.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname } });
      if (error) throw error;
    },
    // captcha: token de Cloudflare Turnstile (solo si config.js trae captchaSiteKey). Cada token sirve una vez.
    captcha: null,
    takeCaptcha() { const c = this.captcha; this.captcha = null; return c || undefined; },
    async signIn(email, password) {
      const { data, error } = await this.client.auth.signInWithPassword({ email, password, options: { captchaToken: this.takeCaptcha() } });
      if (error) throw error;
      await this.startUser(data.user);
    },
    async signUp(email, password) {
      const { data, error } = await this.client.auth.signUp({
        email, password, options: { emailRedirectTo: location.origin + location.pathname, captchaToken: this.takeCaptcha(), data: this.gateData() },
      });
      if (error) throw error;
      if (data.session) { await this.startUser(data.user); return 'in'; }
      return 'confirm';
    },
    async sendReset(email) {
      const { error } = await this.client.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname, captchaToken: this.takeCaptcha() });
      if (error) throw error;
    },
    // Al cambiarla se cierran las sesiones de los demás dispositivos: si alguien había entrado, deja de estar dentro.
    async updatePassword(password) {
      const { error } = await this.client.auth.updateUser({ password });
      if (error) throw error;
      await this.client.auth.signOut({ scope: 'others' }).catch(() => {});
    },
    /* Llama a una función de la base de datos (ligas y amigos, schema.sql sección 6). Necesita sesión.
       Lanza Error con message: el hint del servidor ('name', 'code', 'self', 'limit', 'private', 'ref'),
       'auth' sin sesión u 'offline' sin red. */
    async rpc(name, args = {}) {
      if (!this.user || !this.client) throw new Error('auth');
      if (!navigator.onLine) throw new Error('offline');
      const { data, error } = await this.client.rpc(name, args);
      if (error) throw new Error(error.hint || error.message || 'error');
      return data;
    },
    // Aceptación de las condiciones y de la edad mínima (pantalla de edad de app.js): se guarda con la cuenta, sin la edad.
    gateData() {
      try { const g = JSON.parse(localStorage.getItem('nibble.gate') || 'null'); return g ? { terms_v: g.v, terms_at: g.at, age_ok: true } : {}; } catch (e) { return {}; }
    },
    /* Descargar mis datos: el progreso y, con cuenta, el historial de niveles, las sugerencias propias y el perfil de liga. */
    async exportData(state) {
      const out = { app: 'PouchByte', exported_at: new Date().toISOString(), progress: state };
      if (!this.user || !this.client) return out;
      out.account = { email: this.user.email, created_at: this.user.created_at, terms: this.user.user_metadata || {} };
      const rows = [];
      for (let i = 0; ; i += 1000) {
        const { data, error } = await this.client.from('level_results').select('*').order('id').range(i, i + 999);
        if (error) throw error;
        rows.push(...data);
        if (data.length < 1000) break;
      }
      out.level_results = rows;
      const sug = await this.client.from('suggestions').select('kind, message, course, locale, day, status, created_at').order('created_at');
      if (sug.error) throw sug.error;
      out.suggestions = sug.data;
      try { out.league = (await this.rpc('league_me'))[0]; out.friends = await this.rpc('friend_list'); out.friend_requests = await this.rpc('friend_requests'); out.league_awards = await this.rpc('league_awards'); } catch (e) { /* base de datos sin ligas */ }
      return out;
    },
    /* Eliminar mi cuenta: la Edge Function delete-account borra el usuario y, en cascada, todas sus filas.
       Después se borra también lo que había de esa cuenta en este navegador. */
    async deleteAccount() {
      if (!navigator.onLine) throw new Error('offline');
      if (!this.user || !this.client) throw new Error('auth');
      const { error } = await this.client.functions.invoke('delete-account', { body: { confirm: true } });
      if (error) throw error;
      try { localStorage.removeItem(this.resultsKey()); localStorage.removeItem(this.key()); localStorage.removeItem(LAST_USER); } catch (e) { /* */ }
      if (this._timer) { clearTimeout(this._timer); this._timer = null; }
      await this.client.auth.signOut({ scope: 'local' }).catch(() => {});
      this.user = null;
      this.use(this.readLocal());
    },
    // scope 'global' cierra la sesión en todos los dispositivos (invalida todas las sesiones de la cuenta).
    async signOut(scope = 'local') {
      if (this._timer) { clearTimeout(this._timer); await this.push(); }
      await this.client.auth.signOut({ scope });
      this.user = null;
      try { localStorage.removeItem(LAST_USER); } catch (e) { /* */ }
    },
  };

  g.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') Store.flush(); });
  g.addEventListener('online', () => { if (Store.user) Store.push(); });
  g.SintaxisStore = Store;
})(window);
