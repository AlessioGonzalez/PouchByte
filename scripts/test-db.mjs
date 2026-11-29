// Prueba la base de datos sin Supabase: ejecuta supabase/schema.sql dos veces (debe poder repetirse sin errores)
// y después supabase/test-rls.sql, en PGlite (Postgres 17 de verdad, compilado a WebAssembly).
// De Supabase se simula solo lo que usan esos archivos: auth.users, auth.uid(), los roles anon, authenticated
// y service_role, y los permisos que Supabase da por defecto en el esquema public.
// No sustituye a ejecutar test-rls.sql en un proyecto de Supabase de pruebas (sin PostgREST ni límites de Auth).
//   node scripts/test-db.mjs
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'supabase');
const schema = readFileSync(path.join(DIR, 'schema.sql'), 'utf8');
// El aviso final de test-rls.sql se convierte en error para saber que se ha llegado hasta el final.
const END = "raise notice 'Nibble: todas las pruebas de la base de datos han pasado'";
const tests = readFileSync(path.join(DIR, 'test-rls.sql'), 'utf8');
if (!tests.includes(END)) { console.error('test-rls.sql ya no termina con el aviso esperado; actualiza scripts/test-db.mjs'); process.exit(1); }

const SUPABASE = `
create role anon nologin noinherit; create role authenticated nologin noinherit; create role service_role nologin noinherit bypassrls;
create schema auth;
create table auth.users (id uuid primary key, email text, created_at timestamptz not null default now());
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claims', true)::jsonb->>'sub', '')::uuid $$;
grant usage on schema auth to anon, authenticated, service_role;
grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;`;

const db = await PGlite.create();
async function run(name, sql, expectError) {
  try { await db.exec(sql); }
  catch (e) {
    if (expectError && e.message === expectError) { console.log('OK   ' + name); return; }
    console.error(`FALLO ${name}: ${e.message}${e.where ? '\n      ' + e.where.split('\n')[0] : ''}`);
    process.exit(1);
  }
  if (expectError) { console.error(`FALLO ${name}: no ha llegado al final`); process.exit(1); }
  console.log('OK   ' + name);
}
await run('simulación de Supabase', SUPABASE);
await run('schema.sql', schema);
await run('schema.sql otra vez (se puede repetir sin perder nada)', schema);
await run('test-rls.sql', tests.replace(END, "raise exception 'nibble-fin'"), 'nibble-fin');
await db.close();
