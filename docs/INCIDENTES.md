# Qué hacer si algo va mal

Guía de una página para incidentes de seguridad o pérdida de datos en Nibble. Contacto público: nibblebytesproyect@gmail.com (ver `SECURITY.md`).

## 1. Una clave se ha filtrado

- **Clave `service_role` o `sb_secret_`** (la secreta): es lo más grave, porque salta la seguridad por filas.
  1. Supabase > Project Settings > API: genera una clave nueva y revoca la anterior.
  2. Busca dónde estaba (repositorio, capturas, chats) y bórrala. Si llegó a un commit, la clave ya es pública aunque borres el commit: lo importante es revocarla.
  3. Revisa en Supabase > Logs las peticiones hechas con ella desde la fecha de la filtración.
- **Clave `anon`** (la pública): no es secreta; está en la web a propósito. No hace falta nada.
- **Token de GitHub, Google o el correo (SMTP)**: revócalo en su panel y crea otro.

## 2. Alguien ha entrado en una cuenta que no es suya

1. Supabase > Authentication > Users: busca la cuenta, cierra sus sesiones y, si hace falta, bloquéala.
2. Avisa a la persona por correo y pídele que cambie la contraseña. Ella también puede usar «Cerrar sesión en todos los dispositivos» en su perfil.
3. Si se han tocado datos, restaura su fila de `progress` desde la última copia (apartado 4).

## 3. Datos personales expuestos (brecha)

1. Corta la causa: revoca claves, desactiva la función o la política RLS que falle y vuelve a ejecutar `supabase/test-rls.sql` en un proyecto de pruebas.
2. Apunta qué ha pasado, cuándo, qué datos y de cuántas personas.
3. Si hay riesgo para las personas, el RGPD obliga a avisar a la Agencia Española de Protección de Datos en 72 horas (sede.aepd.gob.es) y, si el riesgo es alto, a las personas afectadas.

## 4. Pérdida o borrado de datos

- **Copias**: `node scripts/export-backup.mjs` (instrucciones en el propio archivo) guarda cada tabla en `backups/AAAA-MM-DD/`. Hazlo cada semana y guarda las copias fuera del ordenador, cifradas. El plan gratuito de Supabase no incluye copias automáticas descargables.
- **Comprobar una copia**: `node scripts/restore-backup.mjs backups/AAAA-MM-DD` la lee entera y avisa de lo que no se podría restaurar (archivos rotos, filas sin cuenta). No toca nada. Hazlo después de cada copia: una copia que no se ha comprobado no cuenta.
- **Restaurar el progreso**: el mismo comando con `--apply` (todas las cuentas) o `--apply --user <id>` (una), con las variables de `export-backup.mjs`. Sube a una revisión nueva, así los dispositivos abiertos unen su copia local en vez de pisar la restaurada. Las cuentas y contraseñas no están en estas copias: si se borra una cuenta, solo vuelve con las copias de Supabase (plan Pro).
- **Restaurar una fila a mano**: Supabase > Table Editor > `progress`, o con SQL: `update public.progress set state = '<json de la copia>'::jsonb, revision = revision + 1 where user_id = '<id>';`
- El progreso también está en el navegador de cada persona: al iniciar sesión de nuevo, la app une su copia local con la de la nube.

## 5. Revisar accesos sospechosos (una vez por semana)

- Supabase > Logs > Auth: muchos inicios de sesión fallidos desde la misma IP o contra la misma cuenta, o cuentas creadas en masa. Si pasa, activa el CAPTCHA (variable `TURNSTILE_SITE_KEY` y Supabase > Authentication > Attack Protection) y baja los límites de Authentication > Rate Limits.
- Supabase > Logs > Edge Functions (`run-code`): muchas respuestas 401 o 429 seguidas.
- En SQL Editor, cuentas que gastan toda la cuota de ejecuciones o llegan al límite de sugerencias:
  `select user_id, day, used from public.run_quota order by used desc limit 20;`
  `select user_id, count(*) from public.suggestions where created_at > now() - interval '1 day' group by 1 order by 2 desc limit 20;`
- Si una cuenta abusa: Authentication > Users > la cuenta > Ban user (y sigue el apartado 2 si parece robada).

## 6. La web está caída o publica algo roto

1. GitHub > Actions: mira el último despliegue. Si falla una comprobación, no se publica nada nuevo y sigue la versión anterior.
2. Para volver atrás: `git revert <commit>` en `main` y `git push`. El despliegue se hace solo.
3. Si los usuarios ven una versión vieja, sube `VERSION` en `assets/js/app.js` y en `sw.js` a la vez: el service worker cambia de caché.

## Después

Escribe en un párrafo qué pasó, la causa y qué se cambia para que no vuelva a pasar.
