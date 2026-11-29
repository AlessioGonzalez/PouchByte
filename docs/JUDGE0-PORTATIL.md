# Judge0 propio en un portátil con Debian

Ejecuta Java y C++ sin el límite de RapidAPI. Supabase (función `run-code`) llega al portátil por un túnel de Cloudflare: no se abren puertos en el router y la IP de casa no se publica.

```
navegador → Supabase run-code → https://judge.pouchbyte.com (Cloudflare Tunnel) → portátil: Judge0 en Docker
```

Antes de empezar: el portátil ejecutará código de desconocidos. Judge0 lo aísla, pero úsalo solo para esto (sin tus archivos personales ni sesiones abiertas) y mantenlo actualizado.

## 1. Comprobar Debian y cgroups

```sh
cat /etc/debian_version
stat -fc %T /sys/fs/cgroup
```

Judge0 1.13.1 necesita **cgroups v1**. Si el segundo comando dice `tmpfs`, ya está; si dice `cgroup2fs`, sigue:

```sh
sudo nano /etc/default/grub
# En GRUB_CMDLINE_LINUX añade: systemd.unified_cgroup_hierarchy=0
# (Debian 13 o posterior: añade también SYSTEMD_CGROUP_ENABLE_LEGACY_FORCE=1)
sudo update-grub
sudo reboot
```

Tras reiniciar, `stat -fc %T /sys/fs/cgroup` debe decir `tmpfs`. Si sigue en `cgroup2fs`, Judge0 no podrá ejecutar nada: para aquí.

## 2. Que el portátil no se duerma

```sh
sudo sed -i 's/^#\?HandleLidSwitch=.*/HandleLidSwitch=ignore/; s/^#\?HandleLidSwitchExternalPower=.*/HandleLidSwitchExternalPower=ignore/' /etc/systemd/logind.conf
sudo systemctl mask sleep.target suspend.target hibernate.target hybrid-sleep.target
sudo apt install -y unattended-upgrades
```

## 3. Docker y Judge0

```sh
sudo apt update && sudo apt install -y docker.io docker-compose unzip openssl
wget https://github.com/judge0/judge0/releases/download/v1.13.1/judge0-v1.13.1.zip
unzip judge0-v1.13.1.zip && cd judge0-v1.13.1
```

Contraseñas y token (el token irá también a Supabase):

```sh
sed -i "s/^REDIS_PASSWORD=.*/REDIS_PASSWORD=$(openssl rand -hex 24)/; s/^POSTGRES_PASSWORD=.*/POSTGRES_PASSWORD=$(openssl rand -hex 24)/; s/^AUTHN_TOKEN=.*/AUTHN_TOKEN=$(openssl rand -hex 32)/" judge0.conf
grep '^AUTHN_TOKEN=' judge0.conf
```

Que Judge0 solo escuche dentro del portátil (el túnel es la única entrada; Docker se salta el cortafuegos si el puerto queda abierto):

```sh
sed -i 's/"2358:2358"/"127.0.0.1:2358:2358"/' docker-compose.yml
```

Arrancar (los contenedores tienen `restart: always`: vuelven solos tras un reinicio):

```sh
sudo docker-compose up -d db redis
sleep 10
sudo docker-compose up -d
```

Probar (cambia `TU_TOKEN` por el valor de `AUTHN_TOKEN`; debe salir `"Accepted"` con la salida `Hola` en base64 o texto):

```sh
curl -s -X POST 'http://127.0.0.1:2358/submissions?wait=true' \
  -H 'Content-Type: application/json' -H 'X-Auth-Token: TU_TOKEN' \
  -d '{"language_id":62,"source_code":"public class Main { public static void main(String[] a) { System.out.println(\"Hola\"); } }"}'
```

## 4. Túnel de Cloudflare

1. Cloudflare > **Zero Trust** > **Networks** > **Tunnels** > **Create a tunnel** > **Cloudflared**, nombre `judge0`.
2. Elige **Debian** y ejecuta en el portátil el comando que muestra (lleva un token: no lo compartas).
3. **Public hostname**: subdominio `judge`, dominio `pouchbyte.com`, servicio `HTTP` y `localhost:2358`. Guarda.
4. Desde otro equipo, repite la prueba del paso 3 cambiando `http://127.0.0.1:2358` por `https://judge.pouchbyte.com`: debe salir `"Accepted"`. Sin la cabecera `X-Auth-Token` debe dar error 401.

## 5. Supabase

En **Edge Functions > Secrets**:

| Nombre | Valor |
|---|---|
| `JUDGE0_URL` | `https://judge.pouchbyte.com` |
| `JUDGE0_TOKEN` | el `AUTHN_TOKEN` de `judge0.conf` |
| `RUN_DAILY_LIMIT` | por ejemplo `500` (tope por alumno y día, contra abusos) |

Si existían `JUDGE0_KEY` o `JUDGE0_HOST` (RapidAPI), bórralos. Después:

```sh
npx supabase functions deploy run-code
```

## Si deja de funcionar

- `sudo docker-compose ps` en la carpeta de Judge0: todos los contenedores deben estar `Up`.
- `sudo systemctl status cloudflared`: el túnel debe estar `active (running)`.
- Sin portátil o sin internet, la app sigue funcionando; solo Java y C++ avisan de que no están disponibles.
