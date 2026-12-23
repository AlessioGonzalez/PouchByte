-- Nibble: base de datos en Supabase.
-- Ejecuta este archivo en Supabase > SQL Editor. Se puede volver a ejecutar sin perder datos
-- y también actualiza las instalaciones anteriores (las de la tabla progress sin versiones).

-- =====================================================================
-- 1. Progreso: una fila por usuario con el estado completo de la app.
-- =====================================================================
create table if not exists public.progress (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  state      jsonb       not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.progress add column if not exists revision   bigint      not null default 0;
alter table public.progress add column if not exists created_at timestamptz not null default now();

-- El estado debe ser un objeto JSON y ocupar menos de 512 KB.
alter table public.progress drop constraint if exists progress_state_ok;
alter table public.progress add constraint progress_state_ok
  check (jsonb_typeof(state) = 'object' and pg_column_size(state) < 524288);

-- updated_at lo pone el servidor, no el reloj del navegador.
create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists progress_touch on public.progress;
create trigger progress_touch before insert or update on public.progress
  for each row execute function public.touch_updated_at();

-- Seguridad a nivel de fila: cada usuario solo puede leer y escribir su propia fila.
alter table public.progress enable row level security;

drop policy if exists "progress: leer la propia fila" on public.progress;
create policy "progress: leer la propia fila"
  on public.progress for select
  using ((select auth.uid()) = user_id);

drop policy if exists "progress: crear la propia fila" on public.progress;
create policy "progress: crear la propia fila"
  on public.progress for insert
  with check ((select auth.uid()) = user_id);

drop policy if exists "progress: actualizar la propia fila" on public.progress;
create policy "progress: actualizar la propia fila"
  on public.progress for update
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "progress: borrar la propia fila" on public.progress;
create policy "progress: borrar la propia fila"
  on public.progress for delete
  using ((select auth.uid()) = user_id);

-- Guardado con control de versiones. La app envía la revisión que leyó:
--   - si coincide con la de la base de datos, guarda y devuelve la revisión nueva;
--   - si otro dispositivo guardó antes, no toca nada y devuelve null. La app vuelve
--     a leer, combina las dos copias (sin perder niveles) y reintenta.
create or replace function public.save_progress(p_state jsonb, p_revision bigint)
returns bigint language plpgsql security invoker set search_path = '' as $$
declare
  r bigint;
begin
  if auth.uid() is null then
    raise exception 'save_progress: sesión no iniciada';
  end if;
  insert into public.progress as p (user_id, state, revision)
  values (auth.uid(), p_state, 1)
  on conflict (user_id) do update
    set state = excluded.state, revision = p.revision + 1
    where p.revision = p_revision
  returning p.revision into r;
  return r;
end $$;
revoke all on function public.save_progress(jsonb, bigint) from public, anon;
grant execute on function public.save_progress(jsonb, bigint) to authenticated;

-- =====================================================================
-- 2. Historial: una fila por cada nivel, reto, nivel extra, prueba o repaso terminados.
-- =====================================================================
create table if not exists public.level_results (
  id         bigint generated always as identity primary key,
  user_id    uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  course     text        not null check (course in ('python', 'java', 'javascript', 'cpp')),
  locale     text        not null check (locale in ('es', 'en', 'fr', 'it')),
  mode       text        not null,
  day        smallint    check (day between 1 and 30),
  level      smallint    check (level between 1 and 8),
  sections   smallint    not null check (sections between 1 and 50),
  correct    smallint    not null check (correct >= 0),
  mistakes   smallint    not null check (mistakes >= 0),
  xp         smallint    not null check (xp between 0 and 100),
  seconds    integer     not null check (seconds between 0 and 86400),
  created_at timestamptz not null default now()
);
create index if not exists level_results_user_time on public.level_results (user_id, created_at desc);
-- Modos (repaso: el "Repaso de hoy" del mapa). Se rehace para que las instalaciones anteriores acepten los nuevos.
alter table public.level_results drop constraint if exists level_results_mode_check;
-- taller: un paso del Taller de Kibi (level = número de paso); proyecto: un proyecto del Taller terminado (xp 0, day_id = id del proyecto).
alter table public.level_results add constraint level_results_mode_check check (mode in ('practice', 'reto', 'extra', 'test', 'repaso', 'diario', 'taller', 'proyecto'));

-- Identificador que pone la app a cada resultado. Si un envío llega pero se pierde la respuesta,
-- o dos pestañas envían lo mismo, la fila repetida se ignora (upsert con ignoreDuplicates).
-- Las filas antiguas quedan con client_id vacío: los NULL no chocan entre sí.
alter table public.level_results add column if not exists client_id uuid;
create unique index if not exists level_results_client_id on public.level_results (client_id);

-- Identificador estable del día (assets/js/order.js), además de su número: si el temario se reordena,
-- el historial sigue diciendo qué tema se practicó. Las filas antiguas lo tienen vacío.
alter table public.level_results add column if not exists day_id text check (day_id ~ '^[a-z]+(-[a-z]+)*$');
-- Tope de largo: el más largo del temario tiene unos 22 caracteres; sin tope, cada fila podría ocupar cientos de KB.
alter table public.level_results drop constraint if exists level_results_day_id_len;
alter table public.level_results add constraint level_results_day_id_len check (char_length(day_id) <= 64);

alter table public.level_results enable row level security;

drop policy if exists "level_results: leer las propias" on public.level_results;
create policy "level_results: leer las propias"
  on public.level_results for select
  using ((select auth.uid()) = user_id);

drop policy if exists "level_results: crear las propias" on public.level_results;
create policy "level_results: crear las propias"
  on public.level_results for insert
  with check ((select auth.uid()) = user_id);

drop policy if exists "level_results: borrar las propias" on public.level_results;
create policy "level_results: borrar las propias"
  on public.level_results for delete
  using ((select auth.uid()) = user_id);

-- Resultados imposibles o en masa: el trigger los descarta en silencio (return null) en lugar de dar error,
-- porque la app envía su cola de resultados en un solo lote y un error atascaría la cola para siempre.
--   - más de 120 resultados por usuario y hora;
--   - menos de 2 segundos por sección;
--   - más aciertos que secciones, o más XP de la que da ese modo (práctica 5, reto 25, extra 10, prueba 20, repaso 30, reto diario 15,
--     paso del Taller 15, proyecto terminado 0).
-- security definer: cuenta las filas del usuario sin depender de RLS; nadie puede llamarla directamente.
-- La fecha la pone el servidor: con una fecha antigua, la fila no contaría para el límite por hora.
create or replace function public.level_results_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.created_at := now();
  if new.seconds < 2 * new.sections
     or new.correct > new.sections
     or new.xp > (case new.mode when 'practice' then 5 when 'reto' then 25 when 'extra' then 10 when 'repaso' then 30 when 'diario' then 15 when 'taller' then 15 when 'proyecto' then 0 else 20 end)
     or (select count(*) from public.level_results r
         where r.user_id = new.user_id and r.created_at > now() - interval '1 hour') >= 120 then
    return null;
  end if;
  return new;
end $$;
revoke all on function public.level_results_guard() from public, anon, authenticated;
drop trigger if exists level_results_guard on public.level_results;
create trigger level_results_guard before insert on public.level_results
  for each row execute function public.level_results_guard();

-- Resumen por curso del usuario que consulta (respeta las políticas de arriba).
create or replace view public.my_stats with (security_invoker = true) as
select
  course,
  count(*) filter (where mode in ('practice', 'reto'))                    as levels,
  count(*) filter (where mode = 'reto')                                   as retos,
  coalesce(sum(xp), 0)                                                    as xp,
  round(100.0 * sum(correct) / nullif(sum(correct + mistakes), 0))        as accuracy,
  sum(seconds)                                                            as seconds,
  max(created_at)                                                         as last_played
from public.level_results
group by course;

-- =====================================================================
-- 3. Sugerencias: el formulario "Sugerencias" de la app.
--    Solo los usuarios con sesión pueden enviarlas, y nadie puede leerlas desde la app:
--    se revisan en PouchByte Admin > Sugerencias (o en Supabase > Table Editor > suggestions).
-- =====================================================================
create table if not exists public.suggestions (
  id         bigint generated always as identity primary key,
  user_id    uuid        default auth.uid() references auth.users (id) on delete cascade,
  kind       text        not null check (kind in ('idea', 'bug', 'content', 'other')),
  message    text        not null check (char_length(btrim(message)) between 10 and 2000),
  course     text        check (course in ('python', 'java', 'javascript', 'cpp', 'rust')),
  locale     text        check (locale in ('es', 'en', 'fr', 'it')),
  day        smallint    check (day between 1 and 90),
  status     text        not null default 'new' check (status in ('new', 'read', 'done')),
  created_at timestamptz not null default now()
);
create index if not exists suggestions_time on public.suggestions (created_at desc);
-- La app de escritorio tiene Rust y 90 días: los límites anteriores (4 cursos, 30 días) rechazaban esas sugerencias.
alter table public.suggestions drop constraint if exists suggestions_course_check;
alter table public.suggestions add constraint suggestions_course_check check (course in ('python', 'java', 'javascript', 'cpp', 'rust'));
alter table public.suggestions drop constraint if exists suggestions_day_check;
alter table public.suggestions add constraint suggestions_day_check check (day between 1 and 90);
-- Al eliminar una cuenta (Edge Function delete-account) se borran también sus sugerencias: no queda ninguna fila suya.
-- Las instalaciones anteriores tenían "on delete set null": se rehace la clave.
alter table public.suggestions drop constraint if exists suggestions_user_id_fkey;
alter table public.suggestions add constraint suggestions_user_id_fkey foreign key (user_id) references auth.users (id) on delete cascade;

alter table public.suggestions enable row level security;

drop policy if exists "suggestions: enviar las propias" on public.suggestions;
create policy "suggestions: enviar las propias"
  on public.suggestions for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

-- Cada usuario puede leer solo las suyas (para "Descargar mis datos"); nadie lee las de otros.
drop policy if exists "suggestions: leer las propias" on public.suggestions;
create policy "suggestions: leer las propias"
  on public.suggestions for select
  to authenticated
  using ((select auth.uid()) = user_id);

-- Como mucho 5 sugerencias por usuario y hora. La función es security definer para contar sin depender
-- de las políticas de RLS; nadie puede llamarla directamente.
create index if not exists suggestions_user_time on public.suggestions (user_id, created_at desc);
-- La fecha y el estado los pone el servidor: con una fecha antigua, la sugerencia no contaría para el límite.
create or replace function public.suggestions_rate_limit()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.created_at := now();
  new.status := 'new';
  if (select count(*) from public.suggestions s
      where s.user_id = new.user_id and s.created_at > now() - interval '1 hour') >= 5 then
    raise exception 'suggestions: límite de 5 por hora' using hint = 'rate_limit';
  end if;
  return new;
end $$;
revoke all on function public.suggestions_rate_limit() from public, anon, authenticated;
drop trigger if exists suggestions_rate on public.suggestions;
create trigger suggestions_rate before insert on public.suggestions
  for each row execute function public.suggestions_rate_limit();
-- =====================================================================
-- 4. Medición sin datos personales: tabla events y vistas en el esquema analytics.
--    Cada evento guarda solo el tipo, el curso, el día, el idioma y la fecha: sin usuario, sin
--    identificador del navegador y sin cookies, así que no se puede asociar a nadie.
--    Tipos: trial (respondió el ejercicio de la portada), start (pulsó Empezar), signup (creó cuenta),
--    level (terminó un nivel) y day (desbloqueó un día).
--    Se envían desde la app (anon o con sesión) y nadie puede leerlos desde la app: se consultan en
--    Supabase > SQL Editor, p. ej. select * from analytics.retention;
-- =====================================================================
create table if not exists public.events (
  id         bigint generated always as identity primary key,
  type       text        not null,
  course     text        check (course in ('python', 'java', 'javascript', 'cpp')),
  day        smallint    check (day between 1 and 30),
  locale     text        check (locale in ('es', 'en', 'fr', 'it')),
  created_at timestamptz not null default now()
);
alter table public.events drop constraint if exists events_type_ok;
alter table public.events add constraint events_type_ok check (type in ('trial', 'start', 'signup', 'level', 'day'));
create index if not exists events_time on public.events (created_at desc);

alter table public.events enable row level security;
drop policy if exists "events: enviar" on public.events;
create policy "events: enviar"
  on public.events for insert
  to anon, authenticated
  with check (true);
-- Sin política de lectura: desde la app no se puede leer ningún evento.

-- La fecha la pone el servidor. Como mucho 600 eventos por minuto y 10 000 al día entre todos (el resto se descarta
-- sin error) y, de vez en cuando, se borran los eventos de hace más de 24 meses. Cualquiera puede enviarlos sin cuenta:
-- sin el tope diario, un envío continuo llenaría la base de datos del plan gratuito (500 MB) en una semana.
-- 10 000 al día dan para unas 1000 personas activas; si la app crece, sube el número.
create or replace function public.events_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.created_at := now();
  if (select count(*) from public.events e where e.created_at > now() - interval '1 minute') >= 600
     or (select count(*) from public.events e where e.created_at > now() - interval '1 day') >= 10000 then
    return null;
  end if;
  if random() < 0.01 then
    delete from public.events where created_at < now() - interval '24 months';
  end if;
  return new;
end $$;
revoke all on function public.events_guard() from public, anon, authenticated;
drop trigger if exists events_guard on public.events;
create trigger events_guard before insert on public.events
  for each row execute function public.events_guard();

-- Vistas para el titular (no se publican por la API: el esquema analytics no está expuesto).
create schema if not exists analytics;
revoke all on schema analytics from public, anon, authenticated;

-- Retención de las cuentas: de los registrados hace al menos N días, cuántos terminaron un nivel
-- N días o más después de registrarse.
create or replace view analytics.retention as
select n.days,
  count(u.id) filter (where u.created_at <= now() - make_interval(days => n.days)) as cohort,
  count(u.id) filter (where u.created_at <= now() - make_interval(days => n.days) and exists (
    select 1 from public.level_results r
    where r.user_id = u.id and r.created_at >= u.created_at + make_interval(days => n.days))) as returned
from (values (1), (7), (30)) as n(days) cross join auth.users u
group by n.days order by n.days;

-- Embudo por curso: cuántas cuentas han llegado a cada día (su día más alto con un nivel terminado).
create or replace view analytics.funnel as
with reach as (
  select user_id, course, max(day) as day from public.level_results where day is not null group by user_id, course
)
select c.course, d.day, count(r.user_id) as users
from (select distinct course from reach) c cross join generate_series(1, 30) as d(day)
left join reach r on r.course = c.course and r.day >= d.day
group by c.course, d.day order by c.course, d.day;

-- Precisión por día de curso (primeros intentos acertados sobre respuestas), para revisar los días difíciles.
create or replace view analytics.accuracy as
select course, day, count(*) as levels,
  round(100.0 * sum(correct) / nullif(sum(correct + mistakes), 0), 1) as accuracy
from public.level_results
where mode in ('practice', 'reto') and day is not null
group by course, day order by course, day;

-- Eventos por día y tipo (incluye a quien aún no tiene cuenta: portada, ejercicio de prueba, registro).
create or replace view analytics.events_daily as
select created_at::date as day, type, count(*) as events
from public.events group by 1, 2 order by 1 desc, 2;

-- Días desbloqueados por curso según los eventos (cuentas y portada juntas, sin identificar a nadie).
create or replace view analytics.days_reached as
select course, day, count(*) as times from public.events where type = 'day' group by course, day order by course, day;

-- =====================================================================
-- 5. Ejecución de Java y C++: cuota diaria por usuario (la usa la Edge Function run-code).
-- =====================================================================
-- Una fila por usuario y día con las ejecuciones gastadas. Cada usuario puede leer la suya;
-- solo el servidor (service_role, desde la Edge Function) la cambia, con consume_run_quota.
create table if not exists public.run_quota (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null default current_date,
  used int not null default 0 check (used >= 0),
  primary key (user_id, day)
);
alter table public.run_quota enable row level security;
drop policy if exists "run_quota: leer la propia" on public.run_quota;
create policy "run_quota: leer la propia" on public.run_quota for select to authenticated using (user_id = (select auth.uid()));
revoke insert, update, delete on public.run_quota from anon, authenticated;

-- Gasta una ejecución si quedan. Devuelve las que quedan hoy (0 o más) o -1 si ya no quedaba ninguna.
-- El límite lo pone la Edge Function (variable RUN_DAILY_LIMIT; los Pro tendrán más, bloque 24):
-- por eso solo service_role puede llamarla, nunca el navegador.
create or replace function public.consume_run_quota(p_user uuid, p_limit int)
returns int language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  insert into public.run_quota (user_id, day, used) values (p_user, current_date, 1)
  on conflict (user_id, day) do update set used = public.run_quota.used + 1
    where public.run_quota.used < p_limit
  returning used into n;
  if n is null then return -1; end if;
  return p_limit - n;
end $$;
revoke all on function public.consume_run_quota(uuid, int) from public, anon, authenticated;
grant execute on function public.consume_run_quota(uuid, int) to service_role;

-- Los días viejos no sirven para nada: se borran los de hace más de una semana al gastar.
create or replace function public.run_quota_trim() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.run_quota where day < current_date - 7;
  return null;
end $$;
revoke all on function public.run_quota_trim() from public, anon, authenticated;
drop trigger if exists run_quota_trim on public.run_quota;
create trigger run_quota_trim after insert on public.run_quota for each statement execute function public.run_quota_trim();

-- =====================================================================
-- 6. Ligas semanales y amigos (bloque 21).
-- =====================================================================
-- Diez ligas (tier 0-9), de la tierra al cielo: Semilla, Brote, Trigo, Avellana, Bellota, Girasol, Miel, Ámbar, Luna y Estrella.
-- Los 3 primeros de cada grupo (con algún punto) ganan el trofeo de su liga y su disfraz exclusivo (league_awards). La semana va de lunes a domingo en Europe/Madrid.
-- Cada semana se forman grupos de unas 30 personas por liga; al cerrar la semana suben los primeros y bajan los últimos.
-- Los puntos se calculan aquí, nunca en el navegador, a partir de level_results:
--   - los resultados de tiempo imposible (menos de min_section_seconds por sección) no cuentan;
--   - repetir un nivel ya hecho da cada vez menos (XP / número de vez: 1, 1/2, 1/3...);
--   - el primer reto diario de cada día y cada proyecto del Taller terminado dan un bonus;
--   - cada día cuenta como mucho daily_cap puntos (así la semana nunca pasa de 7 × daily_cap).
-- Nadie lee las tablas de esta sección: todo pasa por funciones security definer que solo devuelven
-- el nombre visible, la liga y los puntos del propio grupo, y el nombre, la racha y la liga de los amigos.
-- Participar en ligas es voluntario (players.public, desactivado por defecto). Sin foto, sin texto libre y sin chat.
-- El cierre semanal lo hace pg_cron (actívalo en Supabase > Database > Extensions y vuelve a ejecutar este archivo).

-- Cifras configurables (una sola fila). Se cambian en Supabase > Table Editor > league_config.
create table if not exists public.league_config (
  id                  boolean primary key default true check (id),
  group_size          int not null default 30 check (group_size between 5 and 100),
  promote             int not null default 5  check (promote >= 0),
  demote              int not null default 5  check (demote >= 0),
  daily_cap           int not null default 150 check (daily_cap > 0),
  min_section_seconds int not null default 3  check (min_section_seconds >= 0),
  bonus_daily         int not null default 10 check (bonus_daily >= 0),
  bonus_project       int not null default 30 check (bonus_project >= 0)
);
insert into public.league_config default values on conflict do nothing;

-- Perfil de juego: nombre visible (Kibi-XXXX al principio), si participa en ligas, su liga y su código de amigo.
create table if not exists public.players (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  name        text not null check (name ~ '^[A-Za-z0-9ÁÉÍÓÚÜÑÇÀÈÌÒÙáéíóúüñçàèìòù_-]{3,20}$'),
  public      boolean not null default false,
  tier        smallint not null default 0 check (tier between 0 and 5),
  invite_code text not null unique check (invite_code ~ '^[A-Z0-9]{8,16}$'),
  created_at  timestamptz not null default now()
);
-- Códigos de amigo de 16 caracteres al azar (los de 8 se podían adivinar probando): en bases ya creadas se
-- cambia el check y se renuevan una sola vez los códigos antiguos de 8.
alter table public.players drop constraint if exists players_invite_code_check;
alter table public.players add constraint players_invite_code_check check (invite_code ~ '^[A-Z0-9]{8,16}$');
update public.players set invite_code = upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 16))
  where char_length(invite_code) = 8;
create table if not exists public.leagues (
  id         bigint generated always as identity primary key,
  week       date not null,
  tier       smallint not null check (tier between 0 and 5),
  closed     boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists leagues_week_tier on public.leagues (week, tier);
create table if not exists public.league_members (
  league_id    bigint not null references public.leagues (id) on delete cascade,
  user_id      uuid not null references auth.users (id) on delete cascade,
  week         date not null,
  final_points int,
  final_rank   int,
  primary key (league_id, user_id),
  unique (user_id, week)
);
create table if not exists public.friends (
  user_id    uuid not null references auth.users (id) on delete cascade,
  friend_id  uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, friend_id),
  check (user_id <> friend_id)
);
-- Reportes de un nombre o de una puntuación. Se revisan en Supabase > Table Editor > reports (status 'done').
create table if not exists public.reports (
  id         bigint generated always as identity primary key,
  reporter   uuid not null references auth.users (id) on delete cascade,
  target     uuid not null references auth.users (id) on delete cascade,
  kind       text not null check (kind in ('name', 'score')),
  name       text,
  points     int,
  week       date,
  status     text not null default 'new' check (status in ('new', 'done')),
  created_at timestamptz not null default now()
);

-- Sin políticas: con RLS activo y sin permisos, el navegador no puede leer ni escribir estas tablas directamente.
alter table public.league_config  enable row level security;
alter table public.players        enable row level security;
alter table public.leagues        enable row level security;
alter table public.league_members enable row level security;
alter table public.friends        enable row level security;
alter table public.reports        enable row level security;
revoke all on public.league_config, public.players, public.leagues, public.league_members, public.friends, public.reports from public, anon, authenticated;

-- @usuario: único, de 3 a 20 minúsculas, números, _ o . (se guarda en minúsculas). Se elige al crear la cuenta.
alter table public.players add column if not exists username text;
alter table public.players add column if not exists username_at timestamptz;
alter table public.players drop constraint if exists players_username_ok;
alter table public.players add constraint players_username_ok check (username is null or username ~ '^[a-z0-9_.]{3,20}$');
create unique index if not exists players_username_key on public.players (username);
-- Solicitudes de amistad por @usuario: la otra persona las acepta o rechaza, así nadie te añade sin permiso.
create table if not exists public.friend_requests (
  from_id    uuid not null references auth.users (id) on delete cascade,
  to_id      uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (from_id, to_id),
  check (from_id <> to_id)
);
create index if not exists friend_requests_to on public.friend_requests (to_id);
-- Diez ligas (antes seis): amplía los límites de tier en las instalaciones anteriores.
alter table public.players drop constraint if exists players_tier_check;
alter table public.players add constraint players_tier_check check (tier between 0 and 9);
alter table public.leagues drop constraint if exists leagues_tier_check;
alter table public.leagues add constraint leagues_tier_check check (tier between 0 and 9);
-- Premios: un trofeo por cada vez que alguien queda entre los 3 primeros de su grupo (lo rellena league_close).
create table if not exists public.league_awards (
  user_id    uuid not null references auth.users (id) on delete cascade,
  week       date not null,
  tier       smallint not null check (tier between 0 and 9),
  rank       smallint not null check (rank between 1 and 3),
  points     int not null,
  created_at timestamptz not null default now(),
  primary key (user_id, week)
);
alter table public.league_awards enable row level security;
revoke all on public.league_awards from public, anon, authenticated;
alter table public.friend_requests enable row level security;
revoke all on public.friend_requests from public, anon, authenticated;

-- Lunes de la semana (Europe/Madrid) de un instante.
create or replace function public.league_week(p_ts timestamptz default now())
returns date language sql stable set search_path = '' as $$
  select date_trunc('week', p_ts at time zone 'Europe/Madrid')::date
$$;

-- Nombre visible aceptable: 3-20 letras, números, - o _, y sin palabras ofensivas (también escritas con números: p0ll4).
create or replace function public.name_ok(p_name text)
returns boolean language sql immutable set search_path = '' as $$
  select p_name ~ '^[A-Za-z0-9ÁÉÍÓÚÜÑÇÀÈÌÒÙáéíóúüñçàèìòù_-]{3,20}$'
    and not exists (
      select 1 from unnest(array[
        'puta', 'puto', 'mierda', 'polla', 'cono', 'joder', 'cabron', 'maricon', 'gilipollas', 'zorra', 'follar', 'verga', 'pendejo', 'chingar', 'culero',
        'fuck', 'shit', 'bitch', 'cunt', 'dick', 'cock', 'nigg', 'fag', 'slut', 'whore', 'porn', 'rape', 'pussy', 'asshole',
        'merde', 'putain', 'salope', 'connard', 'encule', 'batard', 'pute',
        'cazzo', 'merda', 'stronzo', 'puttana', 'troia', 'vaffanculo', 'minchia', 'coglione',
        'nazi', 'hitler', 'admin', 'moderador', 'moderator', 'nibble', 'soporte', 'support'
      ]) w
      where translate(lower(p_name), '0134578@$áéíóúüñçàèìòù_-', 'oieastbasaeiouuncaeiou') like '%' || w || '%'
    )
$$;

-- @usuario aceptable: el formato y el mismo filtro de palabras que el nombre visible.
create or replace function public.user_ok(p text)
returns boolean language sql immutable set search_path = '' as $$
  select coalesce(p ~ '^[a-z0-9_.]{3,20}$' and public.name_ok(translate(p, '.', '_')), false)
$$;

-- Crea el perfil de juego la primera vez: nombre Kibi-XXXX y un código de amigo de 8 caracteres.
create or replace function public.player_ensure(p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare code text;
begin
  if exists (select 1 from public.players where user_id = p_user) then return; end if;
  loop
    code := upper(substr(replace(pg_catalog.gen_random_uuid()::text, '-', ''), 1, 16));
    exit when not exists (select 1 from public.players where invite_code = code);
  end loop;
  insert into public.players (user_id, name, invite_code)
    values (p_user, 'Kibi-' || upper(substr(md5(random()::text), 1, 4)), code)
    on conflict (user_id) do nothing;
end $$;

-- Puntos de liga de un usuario en una semana (ver las reglas al principio de la sección).
create or replace function public.week_points(p_user uuid, p_week date)
returns int language sql stable security definer set search_path = '' as $$
  with cfg as (select * from public.league_config limit 1),
  r as (
    select l.mode, l.xp, l.seconds, l.sections, (l.created_at at time zone 'Europe/Madrid')::date as d,
      -- Cuántas veces se ha hecho ya este mismo nivel (todo el historial, no solo esta semana).
      row_number() over (partition by l.course, l.mode, coalesce(l.day_id, l.day::text), l.level order by l.created_at, l.id) as n,
      -- Cuántos de este modo van ya ese día (el bonus del reto diario es una vez al día).
      row_number() over (partition by l.mode, (l.created_at at time zone 'Europe/Madrid')::date order by l.created_at, l.id) as nd
    from public.level_results l
    where l.user_id = p_user and l.created_at < ((p_week + 7)::timestamp at time zone 'Europe/Madrid')
  ),
  pts as (
    select r.d,
      case
        when r.mode = 'test' then 0
        when r.seconds < cfg.min_section_seconds * r.sections then 0
        when r.mode = 'proyecto' then case when r.n = 1 then cfg.bonus_project else 0 end
        when r.mode = 'diario' then case when r.nd = 1 then r.xp + cfg.bonus_daily else 0 end
        else r.xp / r.n
      end as p
    from r, cfg
    where r.d >= p_week and r.d < p_week + 7
  )
  select coalesce(sum(least(x.dp, (select daily_cap from cfg))), 0)::int
  from (select d, sum(p) as dp from pts group by d) x
$$;

-- Identificador opaco de un miembro dentro de su grupo (para reportar sin conocer su id de usuario).
create or replace function public.league_ref(p_user uuid, p_league bigint)
returns text language sql immutable set search_path = '' as $$
  select substr(md5(p_user::text || ':' || p_league::text), 1, 12)
$$;

-- Mi perfil de juego (lo crea si no existe), mi grupo de esta semana, si tengo, y cuántos suben y bajan.
-- (drop: la versión anterior no devolvía username y Postgres no deja cambiar las columnas con create or replace).
drop function if exists public.league_me();
create function public.league_me()
returns table (name text, public boolean, tier smallint, invite_code text, league_id bigint, week_end date, promote int, demote int, username text)
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'auth' using errcode = '28000'; end if;
  perform public.player_ensure(uid);
  return query select p.name, p.public, p.tier, p.invite_code,
    (select m.league_id from public.league_members m where m.user_id = uid and m.week = public.league_week()),
    public.league_week() + 6, c.promote, c.demote, p.username
  from public.players p, public.league_config c where p.user_id = uid;
end $$;

-- Elegir o cambiar mi @usuario. Errores: 'uname' (formato o palabra no permitida), 'taken' (ya lo tiene otra persona)
-- y 'wait' (cambiarlo, como mucho una vez al día: así nadie va rotando de nombre para hacerse pasar por otros).
create or replace function public.user_set(p_username text)
returns text language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); u text := lower(ltrim(trim(coalesce(p_username, '')), '@'));
begin
  if uid is null then raise exception 'auth' using errcode = '28000'; end if;
  perform public.player_ensure(uid);
  if not public.user_ok(u) then raise exception 'uname' using errcode = '22023', hint = 'uname'; end if;
  if exists (select 1 from public.players p where p.username = u and p.user_id <> uid) then
    raise exception 'taken' using errcode = '23505', hint = 'taken';
  end if;
  if exists (select 1 from public.players p where p.user_id = uid and p.username is not null and p.username <> u
             and p.username_at > now() - interval '1 day') then
    raise exception 'wait' using errcode = '55000', hint = 'wait';
  end if;
  update public.players set username = u, username_at = now() where user_id = uid and username is distinct from u;
  return u;
exception when unique_violation then
  -- Dos personas eligiendo el mismo a la vez: el índice único decide.
  raise exception 'taken' using errcode = '23505', hint = 'taken';
end $$;

-- Cambia el nombre visible (con filtro) o la participación en ligas. Dejar de participar te saca del grupo de esta semana.
create or replace function public.league_set(p_name text default null, p_public boolean default null)
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'auth' using errcode = '28000'; end if;
  perform public.player_ensure(uid);
  if p_name is not null then
    if not public.name_ok(p_name) then raise exception 'name' using errcode = '22023', hint = 'name'; end if;
    update public.players set name = p_name where user_id = uid;
  end if;
  if p_public is not null then
    update public.players set public = p_public where user_id = uid;
    if not p_public then
      delete from public.league_members m using public.leagues g
        where m.league_id = g.id and m.user_id = uid and g.week = public.league_week() and not g.closed;
    end if;
  end if;
end $$;

-- Entra en un grupo de esta semana de su liga (el primero con sitio, o uno nuevo). Devuelve el grupo.
create or replace function public.league_join()
returns bigint language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); wk date := public.league_week(); t smallint; lid bigint; size int;
begin
  if uid is null then raise exception 'auth' using errcode = '28000'; end if;
  perform public.player_ensure(uid);
  select m.league_id into lid from public.league_members m where m.user_id = uid and m.week = wk;
  if lid is not null then return lid; end if;
  if not (select p.public from public.players p where p.user_id = uid) then
    raise exception 'private' using errcode = '42501', hint = 'private';
  end if;
  select p.tier into t from public.players p where p.user_id = uid;
  select c.group_size into size from public.league_config c;
  -- Dos personas que entran a la vez no llenan el mismo grupo por encima del tamaño.
  perform pg_advisory_xact_lock(hashtext('nibble-league:' || wk || ':' || t));
  select g.id into lid from public.leagues g
    where g.week = wk and g.tier = t and not g.closed
      and (select count(*) from public.league_members m where m.league_id = g.id) < size
    order by g.id limit 1;
  if lid is null then insert into public.leagues (week, tier) values (wk, t) returning id into lid; end if;
  insert into public.league_members (league_id, user_id, week) values (lid, uid, wk);
  return lid;
end $$;

-- La clasificación de mi grupo de esta semana: solo nombre visible, @usuario, puntos y un identificador para reportar.
drop function if exists public.league_standings();
create function public.league_standings()
returns table (ref text, name text, points int, me boolean, rank int, username text)
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); lid bigint;
begin
  if uid is null then raise exception 'auth' using errcode = '28000'; end if;
  select m.league_id into lid from public.league_members m where m.user_id = uid and m.week = public.league_week();
  if lid is null then return; end if;
  return query
    select public.league_ref(s.user_id, lid), s.name, s.pts, s.user_id = uid,
      (row_number() over (order by s.pts desc, s.name, s.user_id))::int, s.username
    from (select m.user_id, p.name, p.username, public.week_points(m.user_id, m.week) as pts
          from public.league_members m join public.players p on p.user_id = m.user_id
          where m.league_id = lid) s
    order by 5;
end $$;

-- Cierre de una semana: guarda puntos y puestos, sube a los primeros (con algún punto) y baja a los últimos.
-- Solo lo llama pg_cron (o el administrador desde el SQL Editor).
create or replace function public.league_close(p_week date)
returns int language plpgsql security definer set search_path = '' as $$
declare g record; cfg public.league_config; n int; done int := 0;
begin
  select * into cfg from public.league_config limit 1;
  for g in select * from public.leagues l where l.week = p_week and not l.closed loop
    update public.league_members m set final_points = public.week_points(m.user_id, p_week) where m.league_id = g.id;
    update public.league_members m set final_rank = r.rn
      from (select x.user_id, row_number() over (order by x.final_points desc, x.user_id) as rn from public.league_members x where x.league_id = g.id) r
      where m.league_id = g.id and m.user_id = r.user_id;
    select count(*) into n from public.league_members m where m.league_id = g.id;
    -- Trofeos del top 3 (con la liga en la que estaban), antes de subir y bajar.
    insert into public.league_awards (user_id, week, tier, rank, points)
      select m.user_id, p_week, g.tier, m.final_rank, m.final_points from public.league_members m
      where m.league_id = g.id and m.final_rank <= 3 and m.final_points > 0
      on conflict (user_id, week) do nothing;
    update public.players p set tier = least(9, p.tier + 1)
      from public.league_members m
      where m.league_id = g.id and m.user_id = p.user_id and m.final_rank <= cfg.promote and m.final_points > 0;
    update public.players p set tier = greatest(0, p.tier - 1)
      from public.league_members m
      where m.league_id = g.id and m.user_id = p.user_id and m.final_rank > greatest(n - cfg.demote, cfg.promote);
    update public.leagues l set closed = true where l.id = g.id;
    done := done + 1;
  end loop;
  return done;
end $$;

-- Amigos por código de invitación: los dos se ven el uno al otro (nombre, racha y liga). Como mucho 100.
create or replace function public.friend_add(p_code text)
returns text language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); other uuid; nm text;
begin
  if uid is null then raise exception 'auth' using errcode = '28000'; end if;
  perform public.player_ensure(uid);
  select p.user_id, p.name into other, nm from public.players p where p.invite_code = upper(trim(p_code));
  if other is null then raise exception 'code' using errcode = '22023', hint = 'code'; end if;
  if other = uid then raise exception 'self' using errcode = '22023', hint = 'self'; end if;
  if (select count(*) from public.friends f where f.user_id = uid) >= 100 then raise exception 'limit' using errcode = '54000', hint = 'limit'; end if;
  insert into public.friends (user_id, friend_id) values (uid, other), (other, uid) on conflict do nothing;
  return nm;
end $$;

-- Quitar un amigo: deja de verse en los dos sentidos.
create or replace function public.friend_remove(p_code text)
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); other uuid;
begin
  if uid is null then raise exception 'auth' using errcode = '28000'; end if;
  select p.user_id into other from public.players p where p.invite_code = upper(trim(p_code));
  delete from public.friends f where (f.user_id = uid and f.friend_id = other) or (f.user_id = other and f.friend_id = uid);
end $$;

-- Mis amigos: código (para quitarlo), nombre, racha (0 si no ha jugado ni hoy ni ayer), liga y @usuario.
drop function if exists public.friend_list();
create function public.friend_list()
returns table (code text, name text, streak int, tier smallint, username text)
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'auth' using errcode = '28000'; end if;
  return query
    select p.invite_code, p.name,
      -- streak lo escribe el propio usuario: si no es un número, 0 (un ::int fallido rompería la lista de todos sus amigos).
      coalesce(case when pr.state->>'streak' ~ '^\d{1,6}$'
                     and (pr.state->>'lastDay') >= to_char((now() at time zone 'Europe/Madrid')::date - 1, 'YYYY-MM-DD')
                    then (pr.state->>'streak')::int end, 0),
      p.tier, p.username
    from public.friends f
    join public.players p on p.user_id = f.friend_id
    left join public.progress pr on pr.user_id = f.friend_id
    where f.user_id = uid
    order by p.name;
end $$;

-- Pedir amistad por @usuario. Si la otra persona ya me lo había pedido, quedamos como amigos al momento.
-- Devuelve 'sent' o 'friends'. Errores: 'nouname' (aún no tengo @usuario), 'nouser', 'self' y 'limit'
-- (100 amigos, 30 solicitudes al día y 50 pendientes por persona, contra el spam).
create or replace function public.friend_request(p_username text)
returns text language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); other uuid; u text := lower(ltrim(trim(coalesce(p_username, '')), '@'));
begin
  if uid is null then raise exception 'auth' using errcode = '28000'; end if;
  perform public.player_ensure(uid);
  if (select p.username from public.players p where p.user_id = uid) is null then raise exception 'nouname' using errcode = '22023', hint = 'nouname'; end if;
  select p.user_id into other from public.players p where p.username = u;
  if other is null then raise exception 'nouser' using errcode = '22023', hint = 'nouser'; end if;
  if other = uid then raise exception 'self' using errcode = '22023', hint = 'self'; end if;
  if exists (select 1 from public.friends f where f.user_id = uid and f.friend_id = other) then return 'friends'; end if;
  if exists (select 1 from public.friend_requests r where r.from_id = other and r.to_id = uid) then
    if (select count(*) from public.friends f where f.user_id = uid) >= 100 then raise exception 'limit' using errcode = '54000', hint = 'limit'; end if;
    insert into public.friends (user_id, friend_id) values (uid, other), (other, uid) on conflict do nothing;
    delete from public.friend_requests r where (r.from_id = other and r.to_id = uid) or (r.from_id = uid and r.to_id = other);
    return 'friends';
  end if;
  if (select count(*) from public.friend_requests r where r.from_id = uid and r.created_at > now() - interval '1 day') >= 30
    or (select count(*) from public.friend_requests r where r.to_id = other) >= 50 then
    raise exception 'limit' using errcode = '54000', hint = 'limit';
  end if;
  insert into public.friend_requests (from_id, to_id) values (uid, other) on conflict do nothing;
  return 'sent';
end $$;

-- Solicitudes que me han hecho (las más recientes primero): solo @usuario y nombre visible.
create or replace function public.friend_requests()
returns table (username text, name text)
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'auth' using errcode = '28000'; end if;
  return query
    select p.username, p.name from public.friend_requests r join public.players p on p.user_id = r.from_id
    where r.to_id = uid order by r.created_at desc limit 50;
end $$;

-- Aceptar o rechazar una solicitud. Aceptar nos hace amigos en los dos sentidos; rechazar solo la borra.
create or replace function public.friend_answer(p_username text, p_accept boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); other uuid;
begin
  if uid is null then raise exception 'auth' using errcode = '28000'; end if;
  select p.user_id into other from public.players p where p.username = lower(ltrim(trim(coalesce(p_username, '')), '@'));
  if other is null or not exists (select 1 from public.friend_requests r where r.from_id = other and r.to_id = uid) then
    raise exception 'nouser' using errcode = '22023', hint = 'nouser';
  end if;
  delete from public.friend_requests r where r.from_id = other and r.to_id = uid;
  if p_accept then
    if (select count(*) from public.friends f where f.user_id = uid) >= 100 then raise exception 'limit' using errcode = '54000', hint = 'limit'; end if;
    insert into public.friends (user_id, friend_id) values (uid, other), (other, uid) on conflict do nothing;
  end if;
end $$;

-- Mis trofeos de liga (semana, liga, puesto y puntos), del más reciente al más antiguo.
create or replace function public.league_awards()
returns table (week date, tier smallint, rank smallint, points int)
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'auth' using errcode = '28000'; end if;
  return query select a.week, a.tier, a.rank, a.points from public.league_awards a where a.user_id = uid order by a.week desc;
end $$;

-- Reportar el nombre o la puntuación de alguien de mi grupo de esta semana. Como mucho 20 al día.
create or replace function public.league_report(p_ref text, p_kind text)
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); lid bigint; tgt uuid;
begin
  if uid is null then raise exception 'auth' using errcode = '28000'; end if;
  if p_kind not in ('name', 'score') then raise exception 'kind' using errcode = '22023'; end if;
  select m.league_id into lid from public.league_members m where m.user_id = uid and m.week = public.league_week();
  select m.user_id into tgt from public.league_members m where m.league_id = lid and public.league_ref(m.user_id, lid) = p_ref;
  if tgt is null or tgt = uid then raise exception 'ref' using errcode = '22023', hint = 'ref'; end if;
  if (select count(*) from public.reports r where r.reporter = uid and r.created_at > now() - interval '1 day') >= 20 then
    raise exception 'limit' using errcode = '54000', hint = 'limit';
  end if;
  insert into public.reports (reporter, target, kind, name, points, week)
    select uid, tgt, p_kind, p.name, public.week_points(tgt, public.league_week()), public.league_week()
    from public.players p where p.user_id = tgt;
end $$;

revoke all on function public.player_ensure(uuid), public.week_points(uuid, date), public.league_close(date) from public, anon, authenticated;
revoke all on function public.league_me(), public.league_set(text, boolean), public.league_join(), public.league_standings(),
  public.friend_add(text), public.friend_remove(text), public.friend_list(), public.league_report(text, text),
  public.user_set(text), public.friend_request(text), public.friend_requests(), public.friend_answer(text, boolean), public.league_awards() from public, anon;
grant execute on function public.league_me(), public.league_set(text, boolean), public.league_join(), public.league_standings(),
  public.friend_add(text), public.friend_remove(text), public.friend_list(), public.league_report(text, text),
  public.user_set(text), public.friend_request(text), public.friend_requests(), public.friend_answer(text, boolean), public.league_awards() to authenticated;

-- Cierre semanal: los lunes a las 00:15 UTC (ya es lunes en Madrid, en invierno y en verano) se cierra la semana anterior.
-- Con el mismo nombre, volver a ejecutar este archivo actualiza la tarea en lugar de duplicarla.
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('nibble-league-close', '15 0 * * 1', 'select public.league_close(public.league_week() - 7)');
    -- Los reportes se guardan 12 meses como mucho (política de privacidad).
    perform cron.schedule('nibble-reports-purge', '30 0 * * 1', $c$delete from public.reports where created_at < now() - interval '12 months'$c$);
  end if;
end $$;
