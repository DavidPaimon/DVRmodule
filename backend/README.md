# DVRmodule backend (BFF)

FastAPI que expone `/api/*` al frontend y habla con CMSV6. Sin base de datos; el estado compartido va detrás de la interfaz `Store` (`app/core/store.py`): `RedisStore` si hay `REDIS_URL`, `MemoryStore` si no (solo dev, tests o un único worker).

```
uv venv .venv --python 3.14 && uv pip install --python .venv/bin/python -r requirements-dev.txt
cp .env.example .env   # definir SESSION_SECRET
.venv/bin/uvicorn app.main:app --reload
.venv/bin/pytest && .venv/bin/ruff check .
```

Endpoints: `GET /api/health`, `POST /api/auth/login|logout`, `GET /api/auth/me`, `GET|POST /api/cms/{action}`.
Todo método no GET exige `X-CSRF-Token` igual a la cookie `dvr_csrf` (login exento).
Tras un proxy inverso, el límite de intentos usa la IP del socket: configurar uvicorn con `--proxy-headers --forwarded-allow-ips`.
Los tests simulan CMSV6 con respx; nunca tocan el servidor real.

## Servicio de medios
`uvicorn app.media_main:app` sirve solo `/api/health` y `/api/media/*` (mismo `SESSION_SECRET`/cookies que el BFF). Contrato completo en `../docs/media-proxy.md`. Desde el frontend: `mediaUrl(path, params)` (`src/shared/api/mediaUrl.ts`).
Rutas (todas GET, sesión obligatoria, sin CSRF): `live`, `lookup`, `flv`, `hls/playlist`, `hls/file`, `files`, `playback`, `download`, `image`, `alarm-image`.
Los tests simulan CMSV6 con respx y Redis con fakeredis; nunca tocan servidores reales.

## Rutas

| Ruta | Descripción | Control |
|---|---|---|
| `GET /api/health` | vivo | - |
| `GET /api/ready` | 200 si CMS (timeout `READY_TIMEOUT_SECONDS`) y Store responden; si no 503 `{code:"not_ready", cms, store}` | - |
| `GET /metrics` | Prometheus (contadores y latencias por plantilla de ruta y por upstream). Solo red interna; `METRICS_ENABLED=false` lo quita | nginx |
| `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me` | sesión | rate limit, CSRF |
| `GET\|POST /api/cms/{Accion}` | `{CMS}/{Accion}.action` | `allowed_actions.txt` + `EXTRA_ALLOWED_ACTIONS` |
| `GET\|POST /api/rest/{ruta}` | `{CMS}/{ruta}` | regex estricta (sin `..`, `.action` solo al final) + primer segmento en `allowed_rest_prefixes.txt` + `EXTRA_ALLOWED_REST_PREFIXES` |
| `GET\|POST /api/gw/{destino}/{grupo}/{codigo}` | servidor C++ (`gateway\|user\|storage\|login`) `/{grupo}/{codigo}` | tripleta en `allowed_gw.txt` + `EXTRA_ALLOWED_GW` |

Las tres pasarelas comparten núcleo (`app/core/passthrough.py`): sesión, CSRF en todo método (`X-CSRF-Token` = cookie `dvr_csrf`; solo login exento), `jsession` y cookie inyectados en servidor (el del cliente se descarta), `check_result`, descifrado `encry`, respuestas no JSON endurecidas y límites de cuerpo.

`/api/gw`: el host:puerto lo resuelve el servidor con `StandardLoginAction_getGateStoServer` (cache por sesión, `SERVERS_CACHE_TTL_SECONDS`). Se elige la IP que coincide con el host de `CMS_BASE_URL`; el host DEBE estar en `CMS_ALLOWED_HOSTS` (por defecto el de `CMS_BASE_URL`) o responde 502 `gateway_host_not_allowed`. Cada comando deja un log de auditoría (`dvr.audit`: cuenta, destino, grupo/código, DevIDNO, resultado, duración; sin `jsession` ni cuerpos).

## Errores nuevos

`400 invalid_path|invalid_command`, `403 path_not_allowed|command_not_allowed`, `502 gateway_host_not_allowed`, `503 store_unavailable` (Redis caído: rate limit, denylist y lectura de sesión fallan cerrado; las cachés `/me` y servidores degradan a sin caché), `503 not_ready`.

## Variables

| Variable | Defecto | Descripción |
|---|---|---|
| `CMS_BASE_URL` | - | `http(s)://host[:puerto]` del CMS |
| `CMS_MEDIA_URL` | vacío | origen de medios (servicio `media`) |
| `SESSION_SECRET` / `_PREVIOUS` | - | mín. 32 caracteres; rotación con previos separados por coma |
| `COOKIE_SECURE`, `SESSION_COOKIE_NAME`, `CSRF_COOKIE_NAME` | true, dvr_session, dvr_csrf | cookies (`__Host-` si secure) |
| `ALLOWED_ORIGINS` | `[]` | CORS (lista JSON) |
| `SESSION_TTL_SECONDS` / `SESSION_IDLE_SECONDS` | 28800 / 7200 | expiración absoluta / por inactividad |
| `CMS_TIMEOUT_SECONDS` | 20 | timeout a upstream |
| `MAX_REQUEST_BODY_BYTES`, `MAX_AUTH_BODY_BYTES`, `MAX_UPSTREAM_JSON_BYTES` | 1 MiB, 8 KiB, 20 MiB | límites |
| `MAX_UPLOAD_BYTES`, `MAX_UPLOAD_PARTS` | 10 MiB, 10 | multipart en `/api/cms` y `/api/rest`: tamaño máx. (independiente del límite JSON) y nº máx. de partes. Tipos: jpg, png, pdf, doc, docx, txt (MIME + extensión + firma mágica); nombres saneados |
| `DEFAULT_BODY_ENCODING` | form | cómo se reenvía un cuerpo JSON a `/api/cms` y `/api/rest`: `form` (aplanado `a.b=1`, `ids=1&ids=2`, `items[0].k=1`), `json`, `json-field` (`json=<cadena>`). Por petición: cabecera `X-Body-Encoding` |
| `LOGIN_MAX_ATTEMPTS`, `LOGIN_MAX_ATTEMPTS_PER_ACCOUNT`, `LOGIN_WINDOW_SECONDS` | 5, 10, 300 | rate limit de login |
| `ME_CACHE_TTL_SECONDS` | 300 | caché de `/me` |
| `REDIS_URL` | vacío | `redis://`, `rediss://` o `unix://`; vacío = memoria |
| `STORE_TIMEOUT_SECONDS` | 1 | timeout de conexión/operación Redis |
| `SERVERS_CACHE_TTL_SECONDS` | 60 | caché de `getGateStoServer` por sesión |
| `EXTRA_ALLOWED_ACTIONS` / `EXTRA_ALLOWED_REST_PREFIXES` / `EXTRA_ALLOWED_GW` | `[]` | ampliaciones de allowlist (GW: `"gateway/2/9"`) |
| `CMS_ALLOWED_HOSTS` | `[]` (= host de `CMS_BASE_URL`) | hosts válidos para `/api/gw` |
| `CMS_GW_SCHEME` | http | esquema hacia los servidores C++ |
| `CMS_GW_BODY_CONTENT_TYPE` | application/x-www-form-urlencoded; charset=UTF-8 | Content-Type con que `/api/gw` reenvía el cuerpo JSON |
| `CMS_HTTPS_PORT_MAP` | vacío | con `https`: `"6603:16603;6604:16604"` |
| `TRUSTED_PROXIES` | `[]` | IP/CIDR de proxies de confianza (lista JSON) |
| `LOG_LEVEL` | INFO | nivel de logs JSON a stdout |
| `METRICS_ENABLED` | true | expone `/metrics` |
| `READY_TIMEOUT_SECONDS` | 2 | timeout de `/api/ready` |

Todas se validan al arrancar; un valor inválido impide el arranque.

## Producción

- Detrás de nginx: `uvicorn app.main:app --proxy-headers --forwarded-allow-ips=<IP de nginx>` y `TRUSTED_PROXIES=["<IP de nginx>"]`. La IP para el rate limit es la del socket; `X-Forwarded-For` solo se usa si el par directo está en `TRUSTED_PROXIES` (se toma la primera IP no confiable de derecha a izquierda). Nunca `--forwarded-allow-ips='*'`.
- Con varios workers/réplicas, `REDIS_URL` es obligatorio (la memoria no se comparte). Las métricas son por proceso.
- Logs: una línea JSON por evento con `request_id` (acepta `X-Request-ID` de 8-64 caracteres `[A-Za-z0-9._-]`, si no genera uno y lo devuelve). `jsession`, `password`, cookies y tokens se redactan de forma central.
- Servicio `media`: `app.core.base.build_base_app(settings)` entrega la app común (middlewares, errores, Store, sesión, health/ready/metrics); el punto de entrada añade sus routers.
