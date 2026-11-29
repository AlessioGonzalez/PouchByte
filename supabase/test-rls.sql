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

-- 4. Sugerencias: nadie las lee desde la app y hay como mucho 5 por hora.
do $$
begin
  for i in 1..5 loop
    insert into public.suggestions (kind, message) values ('idea', 'Sugerencia de prueba número ' || i);
  end loop;
  assert (select count(*) from public.suggestions) = 0, 'RLS suggestions: un usuario puede leer las sugerencias';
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

do $$ begin raise notice 'Nibble: todas las pruebas de la base de datos han pasado'; end $$;
rollback;
