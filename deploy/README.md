# Despliegue de DVRmodule

Servicios: `nginx` (TLS, único puerto publicado) → `web` (SPA), `api` (`SERVICE=api`, `app.main:app`) y `media` (`SERVICE=media`, `app.media_main:app`, requiere ese módulo en la imagen) → `redis` (con contraseña, sin puerto publicado). `api` y `media` salen de la misma imagen (`backend/Dockerfile`); `SERVICE`, `PORT`, `WEB_CONCURRENCY` y `FORWARDED_ALLOW_IPS` parametrizan `docker-entrypoint.sh`.

El backend debe leer `REDIS_URL` (la arquitectura v2 lo prevé). Sin base de datos: la única configuración es `deploy/.env` y los certificados.

## Despliegue paso a paso
1. Servidor con Docker Engine + Compose v2; DNS apuntando al host; puertos 80/443 libres.
2. `cp deploy/.env.example deploy/.env && chmod 600 deploy/.env`; completar `SERVER_NAME`, `SESSION_SECRET` (`python -c "import secrets; print(secrets.token_urlsafe(48))"`), `REDIS_PASSWORD` (`openssl rand -hex 24`), `CMS_*`, `ALLOWED_ORIGINS`.
3. Certificados en `deploy/certs/` (`fullchain.pem`, `privkey.pem`; ruta cambiable con `CERTS_DIR`/`TLS_*_PATH`). Legibles por uid 101.
4. `IMAGE_TAG=$(git rev-parse --short HEAD) make build && make up`.
5. Verificar: `docker compose -f deploy/docker-compose.yml --env-file deploy/.env ps` (todos `healthy`) y `curl -fsS https://$SERVER_NAME/api/health`.

## Actualización sin caída
`git pull`, `IMAGE_TAG=<nuevo> make build`, luego por servicio: `docker compose ... up -d --no-deps api` y después `media`, `web`. Con réplicas (`--scale api=2`) el reinicio es continuo; con una sola, la ventana es de segundos y las sesiones sobreviven (cookie cifrada + Redis). Retroceso: volver a `IMAGE_TAG` anterior y repetir `up -d`.

## Rotación de SESSION_SECRET
1. `SESSION_SECRET_PREVIOUS=<secreto actual>` y `SESSION_SECRET=<nuevo>`.
2. `up -d api media` (ambos deben tener el mismo par).
3. Tras `SESSION_TTL_SECONDS` (8 h por defecto) vaciar `SESSION_SECRET_PREVIOUS` y reiniciar. Varios anteriores: separados por coma.

## Copia de seguridad
No hay BD. Respaldar `deploy/.env` y `deploy/certs/` (cifrados, fuera del servidor). Redis es efímero (sesiones revocadas/caché); perderlo no pierde datos, solo revocaciones pendientes hasta que expire la sesión.

## Diagnóstico
- Logs: `docker compose ... logs -f --tail=100 nginx api media`. Los de nginx no llevan query string y incluyen `rid=` (= `X-Request-ID`, también devuelto al cliente).
- `/metrics` responde 404 desde fuera; consultarlo desde la red interna: `docker compose exec api python -c "import urllib.request as u;print(u.urlopen('http://127.0.0.1:8000/metrics').read()[:500])"`.
- Validar nginx: `docker compose ... exec nginx nginx -t`.
- 502 en `/api/`: `api` no `healthy` (revisar `SESSION_SECRET` de 32+ caracteres y Redis). Video cortado: revisar `media` y los timeouts (`/api/media/` sin límite).
- Brotli: la imagen oficial no lo trae; ver `nginx/brotli.conf`. gzip activo.

## Desarrollo
`make dev` (compose.dev: recarga en api/media/web; usa `backend/.env`). Frontend en `http://localhost:5173`.
