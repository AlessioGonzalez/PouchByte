-- Nibble: pruebas de la base de datos (seguridad RLS, guardado con versiones, historial y sugerencias).
-- Ejecútalo en Supabase > SQL Editor DESPUÉS de schema.sql, mejor en un proyecto de pruebas.
-- Todo va dentro de una transacción que se deshace al final (rollback): no deja usuarios ni datos.
-- Si una comprobación falla, se detiene con un error que dice cuál. Si todo va bien, termina con
-- el aviso "Nibble: todas las pruebas de la base de datos han pasado".

begin;

-- Dos usuarios de prueba (solo existen dentro de esta transacción).
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000000a', 'prueba-a@nibble.test'),
  ('00000000-0000-4000-8000-00000000000b', 'prueba-b@nibble.test');

-- Para "entrar" como un usuario se cambian los claims: auth.uid() lee de ellos el sub.

set local role authenticated;

-- 1. save_progress: control de versiones.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
do $$
declare r bigint;
begin
  r := public.save_progress('{"v":3,"xp":10}'::jsonb, 0);
  assert r = 1, 'save_progress: el primer guardado debería devolver la revisión 1';
  r := public.save_progress('{"v":3,"xp":20}'::jsonb, 0);
  assert r is null, 'save_progress: guardar con una revisión antigua debería devolver null (conflicto)';
  r := public.save_progress('{"v":3,"xp":30}'::jsonb, 1);
  assert r = 2, 'save_progress: guardar con la revisión actual debería devolver 2';
  assert (select (state->>'xp')::int from public.progress) = 30, 'progress: no se guardó el último estado';
end $$;

-- 2. Un usuario no ve ni cambia el progreso de otro.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}', true);
do $$
declare n int;
begin
  assert (select count(*) from public.progress) = 0, 'RLS progress: B ve la fila de A';
  update public.progress set state = '{}'::jsonb where user_id = '00000000-0000-4000-8000-00000000000a';
  get diagnostics n = row_count;
  assert n = 0, 'RLS progress: B ha podido cambiar la fila de A';
  begin
    insert into public.progress (user_id, state) values ('00000000-0000-4000-8000-00000000000a', '{}'::jsonb);
    raise exception 'RLS progress: B ha podido crear una fila a nombre de A';
  exception when insufficient_privilege or unique_violation then null;
  end;
end $$;

-- 3. level_results: client_id evita duplicados y nadie escribe por otro.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
do $$
begin
  insert into public.level_results (client_id, course, locale, mode, day, level, sections, correct, mistakes, xp, seconds)
    values ('11111111-1111-4111-8111-111111111111', 'python', 'es', 'practice', 1, 1, 8, 8, 0, 5, 60)
    on conflict (client_id) do nothing;
  insert into public.level_results (client_id, course, locale, mode, day, level, sections, correct, mistakes, xp, seconds)
    values ('11111111-1111-4111-8111-111111111111', 'python', 'es', 'practice', 1, 1, 8, 8, 0, 5, 60)
    on conflict (client_id) do nothing;
  assert (select count(*) from public.level_results) = 1, 'level_results: el reenvío con el mismo client_id se ha duplicado';
  begin
    insert into public.level_results (user_id, course, locale, mode, sections, correct, mistakes, xp, seconds)
      values ('00000000-0000-4000-8000-00000000000b', 'java', 'es', 'extra', 5, 5, 0, 10, 30);
    raise exception 'RLS level_results: A ha podido guardar un resultado a nombre de B';
  exception when insufficient_privilege then null;
  end;
  assert (select count(*) from public.my_stats) = 1, 'my_stats: A debería ver un solo curso';
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}', true);
do $$
begin
  assert (select count(*) from public.level_results) = 0, 'RLS level_results: B ve el historial de A';
  assert (select count(*) from public.my_stats) = 0, 'my_stats: B ve el resumen de A';
end $$;

-- 3b. level_results_guard: los resultados imposibles y los envíos en masa se descartan sin error.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
do $$
declare before_n int;
begin
  before_n := (select count(*) from public.level_results);
  -- 8 secciones en 3 segundos, más aciertos que secciones y más XP de la que da una práctica.
  insert into public.level_results (course, locale, mode, day, level, sections, correct, mistakes, xp, seconds)
    values ('python', 'es', 'practice', 1, 2, 8, 8, 0, 5, 3),
           ('python', 'es', 'practice', 1, 2, 8, 9, 0, 5, 60),
           ('python', 'es', 'practice', 1, 2, 8, 8, 0, 50, 60);
  assert (select count(*) from public.level_results) = before_n, 'level_results_guard: ha aceptado un resultado imposible';
  -- Repaso de hoy: hasta 30 XP; reto diario: hasta 15. Más, no. Se quitan después para no cambiar los recuentos de abajo.
  insert into public.level_results (course, locale, mode, sections, correct, mistakes, xp, seconds)
    values ('python', 'es', 'repaso', 10, 10, 0, 30, 60), ('python', 'es', 'repaso', 10, 10, 0, 31, 60),
           ('python', 'es', 'diario', 1, 1, 0, 15, 10), ('python', 'es', 'diario', 1, 1, 0, 16, 10);
  assert (select count(*) from public.level_results where mode = 'repaso') = 1, 'level_results: el repaso con 30 XP debería entrar y con 31 no';
  assert (select count(*) from public.level_results where mode = 'diario') = 1, 'level_results: el reto diario con 15 XP debería entrar y con 16 no';
  delete from public.level_results where mode in ('repaso', 'diario');
  -- Un lote de 200 resultados válidos: solo entran 120 en la misma hora, sin error.
  insert into public.level_results (course, locale, mode, day, level, sections, correct, mistakes, xp, seconds)
    select 'python', 'es', 'practice', 1, 3, 8, 8, 0, 5, 60 from generate_series(1, 200);
  assert (select count(*) from public.level_results) = 120, 'level_results_guard: el límite de 120 por hora no se aplica';
end $$;

-- 4. Sugerencias: cada uno ve solo las suyas y hay como mucho 5 por hora.
do $$
begin
  for i in 1..5 loop
    insert into public.suggestions (kind, message) values ('idea', 'Sugerencia de prueba número ' || i);
  end loop;
  assert (select count(*) from public.suggestions) = 5 and (select count(*) from public.suggestions where user_id <> '00000000-0000-4000-8000-00000000000a') = 0,
    'RLS suggestions: A debería ver solo sus 5 sugerencias';
  begin
    insert into public.suggestions (kind, message) values ('idea', 'La sexta sugerencia de la hora');
    raise exception 'suggestions: la sexta sugerencia en una hora debería rechazarse';
  exception when raise_exception then
    if sqlerrm not like 'suggestions: límite%' then raise; end if;
  end;
end $$;

-- 4b. Los límites por hora no se saltan con una fecha antigua: la fecha (y el estado de la sugerencia) los pone el servidor.
--     Con B, que aún no tiene filas: si contara la fecha del navegador, ninguna de estas filas sería "de la última hora".
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}', true);
do $$
begin
  insert into public.level_results (course, locale, mode, day, level, sections, correct, mistakes, xp, seconds, created_at)
    select 'python', 'es', 'practice', 1, 3, 8, 8, 0, 5, 60, '2000-01-01' from generate_series(1, 130);
  assert (select count(*) from public.level_results) = 120, 'level_results_guard: una fecha antigua se salta el límite de 120 por hora';
  assert (select count(*) from public.level_results where created_at < now() - interval '1 hour') = 0, 'level_results_guard: la fecha no la ha puesto el servidor';
  for i in 1..5 loop
    insert into public.suggestions (kind, message, created_at, status) values ('idea', 'Sugerencia con fecha antigua ' || i, '2000-01-01', 'done');
  end loop;
  begin
    insert into public.suggestions (kind, message, created_at) values ('idea', 'La sexta, también con fecha antigua', '2000-01-01');
    raise exception 'suggestions: una fecha antigua se salta el límite de 5 por hora';
  exception when raise_exception then
    if sqlerrm not like 'suggestions: límite%' then raise; end if;
  end;
end $$;
reset role;
do $$ begin
  assert (select count(*) from public.suggestions where user_id = '00000000-0000-4000-8000-00000000000b' and (status <> 'new' or created_at < now() - interval '1 hour')) = 0,
    'suggestions: la fecha o el estado no los ha puesto el servidor';
end $$;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);

-- 5. Sin sesión (anon) no se puede guardar progreso.
reset role;
set local role anon;
do $$
begin
  begin
    perform public.save_progress('{}'::jsonb, 0);
    raise exception 'save_progress: anon ha podido ejecutarla';
  exception when insufficient_privilege then null;
  end;
end $$;

-- 6. events: anon puede enviar eventos válidos, no leerlos, ni poner otra fecha o un tipo desconocido.
do $$
begin
  insert into public.events (type, course, day, locale, created_at) values ('level', 'python', 1, 'es', '2000-01-01');
  begin
    insert into public.events (type) values ('hack');
    raise exception 'events: se ha aceptado un tipo desconocido';
  exception when check_violation then null;
  end;
  assert (select count(*) from public.events) = 0, 'RLS events: anon puede leer los eventos';
end $$;
reset role;
do $$
begin
  assert (select count(*) from public.events where created_at > now() - interval '1 minute' and type = 'level') = 1,
    'events_guard: la fecha del evento no la ha puesto el servidor';
  assert not has_schema_privilege('anon', 'analytics', 'usage'), 'analytics: anon puede usar el esquema';
  assert not has_schema_privilege('authenticated', 'analytics', 'usage'), 'analytics: authenticated puede usar el esquema';
  perform * from analytics.retention; perform * from analytics.funnel; perform * from analytics.accuracy;
end $$;

-- 6b. events: con 10 000 eventos en el último día, los nuevos se descartan sin error (tope contra el llenado de la base).
alter table public.events disable trigger events_guard;
insert into public.events (type, created_at) select 'start', now() - interval '2 hours' from generate_series(1, 10000);
alter table public.events enable trigger events_guard;
set local role anon;
insert into public.events (type) values ('trial');
reset role;
do $$ begin
  assert (select count(*) from public.events where type = 'trial') = 0, 'events_guard: el tope de 10 000 eventos al día no se aplica';
end $$;

-- 6. run_quota: el navegador no puede gastar cuota ni ver la de otros; el servidor sí gasta hasta el límite.
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
do $$
begin
  begin
    perform public.consume_run_quota('00000000-0000-4000-8000-00000000000a', 1000);
    raise exception 'consume_run_quota: un usuario ha podido llamarla desde el navegador';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.run_quota (user_id, used) values ('00000000-0000-4000-8000-00000000000a', 0);
    raise exception 'run_quota: un usuario ha podido escribir su cuota';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
set local role service_role;
do $$
declare r int;
begin
  r := public.consume_run_quota('00000000-0000-4000-8000-00000000000a', 2);
  assert r = 1, 'consume_run_quota: con límite 2, la primera ejecución debería dejar 1';
  r := public.consume_run_quota('00000000-0000-4000-8000-00000000000a', 2);
  assert r = 0, 'consume_run_quota: la segunda debería dejar 0';
  r := public.consume_run_quota('00000000-0000-4000-8000-00000000000a', 2);
  assert r = -1, 'consume_run_quota: pasada la cuota debería devolver -1';
end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}', true);
do $$ begin
  assert (select count(*) from public.run_quota) = 0, 'RLS run_quota: B ve la cuota de A';
end $$;
reset role;

-- 7. Ligas y amigos (bloque 21). C y D son usuarios nuevos: A y B ya tienen resultados de las pruebas anteriores.
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000000c', 'prueba-c@nibble.test'),
  ('00000000-0000-4000-8000-00000000000d', 'prueba-d@nibble.test');
do $$ begin
  assert public.name_ok('Kibi-AB12') and public.name_ok('Ana_99'), 'name_ok: rechaza nombres normales';
  assert not public.name_ok('a'), 'name_ok: acepta un nombre de 1 letra';
  assert not public.name_ok('<script>'), 'name_ok: acepta símbolos';
  assert not public.name_ok('xFuCkx') and not public.name_ok('p0ll4z0'), 'name_ok: acepta palabras ofensivas';
end $$;

set local role anon;
do $$ begin
  begin
    perform public.league_me();
    raise exception 'ligas: anon puede llamar a league_me';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

set local role authenticated;
-- A: perfil privado por defecto (no entra en ligas hasta activarlo), nombre con filtro.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
do $$
declare me record;
begin
  select * into me from public.league_me();
  assert me.name like 'Kibi-%' and not me.public and me.tier = 0 and me.league_id is null, 'league_me: perfil nuevo mal creado';
  begin
    perform public.league_join();
    raise exception 'ligas: un perfil privado ha entrado en una liga';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.league_set('Pu7a_Loca', null);
    raise exception 'ligas: se ha aceptado un nombre ofensivo';
  exception when invalid_parameter_value then null;
  end;
  perform public.league_set('Ana', true);
  perform public.league_join();
  assert (select public from public.league_me()), 'league_set: no ha activado las ligas';
  begin
    perform count(*) from public.players;
    raise exception 'RLS ligas: se puede leer la tabla players';
  exception when insufficient_privilege then null;
  end;
  begin
    perform count(*) from public.league_members;
    raise exception 'RLS ligas: se puede leer la tabla league_members';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.week_points('00000000-0000-4000-8000-00000000000b', public.league_week());
    raise exception 'ligas: se pueden pedir los puntos de otro usuario';
  exception when insufficient_privilege then null;
  end;
end $$;
-- B y D entran en la liga Bit (el mismo grupo que A); C está en otra liga y no debe verse.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}', true);
do $$ begin
  perform public.league_set('Bea', true); perform public.league_join();
  perform set_config('nibble.code_b', (select invite_code from public.league_me()), false);
end $$;
reset role;
do $$ begin perform public.player_ensure('00000000-0000-4000-8000-00000000000c'); end $$;
update public.players set tier = 2 where user_id = '00000000-0000-4000-8000-00000000000c';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000c","role":"authenticated"}', true);
do $$ begin perform public.league_set('Carla', true); perform public.league_join(); end $$;
-- D juega: puntos con las reglas del servidor.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000d","role":"authenticated"}', true);
do $$ begin
  perform public.league_set('Dani', true); perform public.league_join();
  insert into public.level_results (course, locale, mode, day, day_id, level, sections, correct, mistakes, xp, seconds) values
    ('python', 'es', 'practice', 1, 'intro', 1, 8, 8, 0, 5, 60),     -- 5
    ('python', 'es', 'practice', 1, 'intro', 1, 8, 8, 0, 5, 60),     -- repetido: 5 / 2 = 2
    ('python', 'es', 'test',     3, 'intro', null, 8, 8, 0, 20, 60), -- la prueba de nivel no da puntos
    ('python', 'es', 'practice', 1, 'intro', 2, 8, 8, 0, 5, 20),     -- 20 s para 8 secciones: imposible, 0
    ('python', 'es', 'diario',   1, 'intro', null, 1, 1, 0, 15, 30), -- 15 + 10 de bonus
    ('python', 'es', 'diario',   1, 'intro', null, 1, 1, 0, 15, 30); -- segundo reto diario del día: 0
end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
do $$
declare names text;
begin
  select string_agg(name, ',' order by name) into names from public.league_standings();
  assert names = 'Ana,Bea,Dani', 'league_standings: A ve a gente fuera de su grupo o le falta alguien: ' || coalesce(names, '');
  assert (select points from public.league_standings() where name = 'Dani') = 32, 'week_points: los puntos de D deberían ser 32, son '
    || (select points from public.league_standings() where name = 'Dani');
  assert (select rank from public.league_standings() where name = 'Dani') = 1, 'league_standings: D debería ir primero';
  -- Amigos: A añade a B con su código; los dos se ven, C no ve a nadie.
  assert char_length(current_setting('nibble.code_b')) = 16, 'player_ensure: el código de amigo no tiene 16 caracteres';
  assert public.friend_add(current_setting('nibble.code_b')) = 'Bea', 'friend_add: no devuelve el nombre del amigo';
  assert (select count(*) from public.friend_list()) = 1, 'friend_list: A debería tener 1 amigo';
  begin
    perform public.friend_add('ZZZZZZZZ');
    raise exception 'friend_add: se ha aceptado un código que no existe';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.friend_add((select invite_code from public.league_me()));
    raise exception 'friend_add: se ha aceptado el propio código';
  exception when invalid_parameter_value then null;
  end;
  -- Reportes: solo de alguien de mi grupo, y nadie los lee desde la app.
  perform public.league_report((select ref from public.league_standings() where name = 'Dani'), 'name');
  begin
    perform public.league_report('000000000000', 'score');
    raise exception 'league_report: se ha reportado a alguien fuera del grupo';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform count(*) from public.reports;
    raise exception 'RLS reports: se pueden leer los reportes';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.league_close(public.league_week());
    raise exception 'league_close: un usuario puede cerrar la semana';
  exception when insufficient_privilege then null;
  end;
end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}', true);
do $$ begin
  assert (select name from public.friend_list()) = 'Ana', 'friend_list: B no ve a A como amiga';
end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000c","role":"authenticated"}', true);
do $$ begin
  assert (select string_agg(name, ',') from public.league_standings()) = 'Carla', 'league_standings: C ve gente de otra liga';
  assert (select count(*) from public.friend_list()) = 0, 'friend_list: C ve amigos que no son suyos';
end $$;
reset role;

-- Resultados falsos en masa (sin pasar por el trigger, con fechas a elección): la semana nunca pasa de 7 × daily_cap.
-- 280 niveles distintos (sin repetidos, que ya valen menos) más 1400 copias repetidas, repartidos en los 7 días.
alter table public.level_results disable trigger level_results_guard;
insert into public.level_results (user_id, course, locale, mode, day, level, sections, correct, mistakes, xp, seconds, created_at)
  select '00000000-0000-4000-8000-00000000000c', (array['python', 'java'])[1 + (i % 280) / 240], 'es', 'practice',
         1 + (i % 240) % 30, 1 + (i % 240) / 30, 8, 8, 0, 5, 60,
         ((public.league_week() - 7)::timestamp at time zone 'Europe/Madrid') + (i % 7) * interval '1 day' + interval '12 hours'
  from generate_series(0, 1679) i;
alter table public.level_results enable trigger level_results_guard;
do $$
declare cap int := (select daily_cap from public.league_config);
begin
  assert public.week_points('00000000-0000-4000-8000-00000000000c', public.league_week() - 7) = 7 * cap,
    'week_points: 1680 resultados falsos deberían quedarse en 7 × daily_cap';
  -- Cierre de la semana: D (primera con puntos) sube; quien no tiene puntos no sube.
  update public.league_config set promote = 1, demote = 1;
  assert public.league_close(public.league_week()) = 2, 'league_close: debería cerrar los 2 grupos de la semana';
  assert (select tier from public.players where user_id = '00000000-0000-4000-8000-00000000000d') = 1, 'league_close: D no ha subido de liga';
  assert (select tier from public.players where user_id = '00000000-0000-4000-8000-00000000000a') = 0, 'league_close: A ha cambiado de liga';
  -- Premios: D (1.º con puntos) gana el trofeo de la liga Semilla (0); sin puntos no hay trofeo.
  assert exists (select 1 from public.league_awards where user_id = '00000000-0000-4000-8000-00000000000d' and tier = 0 and rank = 1), 'league_close: D no tiene su trofeo';
  assert not exists (select 1 from public.league_awards where points = 0), 'league_close: trofeo sin puntos';
  -- Cerrar otra vez la misma semana (el cron repite, o alguien lo lanza a mano) no mueve a nadie ni duplica trofeos.
  declare n_awards int := (select count(*) from public.league_awards);
  begin
    assert public.league_close(public.league_week()) = 0, 'league_close: vuelve a cerrar grupos ya cerrados';
    assert (select count(*) from public.league_awards) = n_awards, 'league_close: duplica trofeos al repetir';
    assert (select tier from public.players where user_id = '00000000-0000-4000-8000-00000000000d') = 1, 'league_close: D sube dos veces';
  end;
  -- No hay liga por encima de Estrella (9) ni por debajo de Semilla (0).
  begin
    update public.players set tier = 10 where user_id = '00000000-0000-4000-8000-00000000000c';
    raise exception 'ligas: admite la liga 10';
  exception when check_violation then null;
  end;
  begin
    update public.players set tier = -1 where user_id = '00000000-0000-4000-8000-00000000000c';
    raise exception 'ligas: admite la liga -1';
  exception when check_violation then null;
  end;
  update public.players set tier = 9 where user_id = '00000000-0000-4000-8000-00000000000c';
  assert (select tier from public.players where user_id = '00000000-0000-4000-8000-00000000000c') = 9, 'ligas: no admite la liga 9';
  assert (select count(*) from public.reports where kind = 'name') = 1, 'league_report: no se ha guardado el reporte';
end $$;

-- 7b. @usuario y solicitudes de amistad: único, con filtro, y nadie es amigo de nadie sin aceptar.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000c","role":"authenticated"}', true);
do $$ begin
  assert (select username from public.league_me()) is null, 'usuario: un perfil nuevo ya tiene @usuario';
  begin
    perform public.friend_request('dani_d');
    raise exception 'usuario: se pide amistad sin tener @usuario';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.user_set('A');
    raise exception 'usuario: se acepta un @usuario de 1 letra';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.user_set('fuck.you');
    raise exception 'usuario: se acepta una palabra ofensiva';
  exception when invalid_parameter_value then null;
  end;
  assert public.user_set(' @Carla.Dev ') = 'carla.dev', 'usuario: no se guarda en minúsculas y sin @';
  assert public.user_set('carla.dev') = 'carla.dev', 'usuario: volver a guardar el mismo no debe contar como cambio';
  begin
    perform public.user_set('carla.otra');
    raise exception 'usuario: se puede cambiar dos veces el mismo día';
  exception when object_not_in_prerequisite_state then null;
  end;
end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000d","role":"authenticated"}', true);
do $$ begin
  begin
    perform public.user_set('CARLA.dev');
    raise exception 'usuario: dos personas con el mismo @usuario';
  exception when unique_violation then null;
  end;
  perform public.user_set('dani_d');
  assert public.friend_request('@carla.dev') = 'sent', 'solicitud: no se envía';
  assert not exists (select 1 from public.friend_list() where username = 'carla.dev'), 'solicitud: amigos sin aceptar';
  begin
    perform public.friend_request('nadie_xyz');
    raise exception 'solicitud: se acepta un @usuario que no existe';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.friend_request('dani_d');
    raise exception 'solicitud: se puede pedir amistad a uno mismo';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform count(*) from public.friend_requests;
    raise exception 'RLS: se puede leer la tabla friend_requests';
  exception when insufficient_privilege then null;
  end;
end $$;
-- A también pide amistad a C (queda pendiente: sirve para la sección 8).
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
do $$ begin perform public.user_set('ana_a'); assert public.friend_request('carla.dev') = 'sent', 'solicitud: A no puede pedir'; end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000c","role":"authenticated"}', true);
do $$ begin
  assert (select count(*) from public.friend_requests()) = 2, 'solicitud: C no ve las 2 solicitudes';
  perform public.friend_answer('dani_d', true);
  assert exists (select 1 from public.friend_list() where username = 'dani_d'), 'solicitud: aceptar no hace amigos';
  assert (select count(*) from public.friend_requests()) = 1, 'solicitud: sigue pendiente tras aceptarla';
  begin
    perform public.friend_answer('dani_d', true);
    raise exception 'solicitud: se acepta dos veces';
  exception when invalid_parameter_value then null;
  end;
end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000d","role":"authenticated"}', true);
do $$ begin
  assert exists (select 1 from public.friend_list() where username = 'carla.dev'), 'solicitud: la amistad no es en los dos sentidos';
  assert (select username from public.league_standings() where me) = 'dani_d', 'league_standings: no devuelve el @usuario';
  assert (select rank from public.league_awards()) = 1 and (select count(*) from public.league_awards()) = 1, 'league_awards: D no ve su trofeo';
end $$;
reset role;

-- 8. Eliminar la cuenta (bloque 22): al borrar el usuario no queda ninguna fila suya en ninguna tabla.
reset role;
delete from auth.users where id = '00000000-0000-4000-8000-00000000000a';
do $$
declare a uuid := '00000000-0000-4000-8000-00000000000a';
begin
  assert (select count(*) from public.progress where user_id = a) = 0, 'eliminar cuenta: queda progreso';
  assert (select count(*) from public.level_results where user_id = a) = 0, 'eliminar cuenta: queda historial';
  assert (select count(*) from public.suggestions where user_id = a) = 0, 'eliminar cuenta: quedan sugerencias';
  assert (select count(*) from public.run_quota where user_id = a) = 0, 'eliminar cuenta: queda cuota de ejecución';
  assert (select count(*) from public.players where user_id = a) = 0, 'eliminar cuenta: queda el perfil de liga';
  assert (select count(*) from public.league_members where user_id = a) = 0, 'eliminar cuenta: queda en un grupo de liga';
  assert (select count(*) from public.friends where user_id = a or friend_id = a) = 0, 'eliminar cuenta: quedan amistades';
  assert (select count(*) from public.reports where reporter = a or target = a) = 0, 'eliminar cuenta: quedan reportes';
  assert (select count(*) from public.friend_requests where from_id = a or to_id = a) = 0, 'eliminar cuenta: quedan solicitudes de amistad';
  assert (select count(*) from public.league_awards where user_id = a) = 0, 'eliminar cuenta: quedan trofeos';
end $$;

do $$ begin raise notice 'Nibble: todas las pruebas de la base de datos han pasado'; end $$;
rollback;
