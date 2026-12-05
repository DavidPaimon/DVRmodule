# Arquitectura DVRmodule

Objetivo: interfaz nueva, sencilla y responsive, con **todas** las funciones de CMSV6 (web 7.33 + cliente de escritorio). El servidor CMSV6 sigue siendo el motor (los MDVR se conectan a él); DVRmodule es una capa nueva encima.

## Hechos verificados (solo lectura, 4-dic-2026)

- Servidor `https://dvr.bronto-byte.com`, CMSV6 `7.33.0.7_20240508`. 912 vehículos, 12 empresas.
- API: `StandardApiAction_*` (documentada, `jsession` por query) y ~575 acciones internas `Standard*Action_*` (cookie `JSESSIONID` tras `StandardLoginAction_sessionLogin.action?userSession=<jsession>`). 676 endpoints en total (`.analysis/endpoints_all.txt`).
- Sin cabeceras CORS → el navegador no puede llamar directo: hace falta BFF.
- Errores: `result:0` ok; `result:1` credenciales; `result:5` / `111002` sesión inexistente.
- El `jsession` de una cuenta es **compartido** entre logins → cerrar sesión arriba tumbaría a otros clientes de la misma cuenta. El logout de DVRmodule solo borra su cookie.
- Menú y algunas respuestas vienen cifradas AES-128-ECB/PKCS7, clave `ttx123456Aes1234`.
- Medios en puerto 6604 solo HTTP (sitio en HTTPS → contenido mixto): se sirve vía proxy del BFF/nginx.

## Componentes

```
navegador ──HTTPS──> frontend (React, estático)
                └──> backend BFF (FastAPI) ──> CMSV6 (acciones .action, medios 6604)
```

### backend/ — FastAPI + httpx (sin base de datos)

- `app/config.py`: `CMS_BASE_URL`, `CMS_MEDIA_URL`, `SESSION_SECRET`, `COOKIE_SECURE`, `ALLOWED_ORIGINS`, timeouts.
- Sesión: cookie `dvr_session` httpOnly + Secure + SameSite=Lax, cifrada (Fernet) con `{jsession, cookie web, cuenta, exp}`. El `jsession` nunca llega al JS salvo en URLs de stream firmadas de vida corta.
- CSRF: token doble envío (`dvr_csrf` + cabecera `X-CSRF-Token`) obligatorio en todo lo que no sea GET.
- Login: límite de intentos por IP+cuenta (5 / 5 min), mensaje genérico, sin registrar contraseña ni jsession.
- `POST /api/auth/login` · `POST /api/auth/logout` · `GET /api/auth/me` (cuenta, privilegios, menú descifrado, flags).
- `GET|POST /api/cms/{action}`: pasarela a CMSV6. Solo nombres `^[A-Za-z]+Action_[A-Za-z0-9_]+$`, host fijo (sin SSRF), inyecta sesión, normaliza errores (`result` 5/111002 → 401; otros → 4xx/502 con `code` y `message`), descifra respuestas `encry:1`. Los permisos los sigue aplicando CMSV6 por sesión.
- `GET /api/media/*`: proxy de HLS/FLV/descargas hacia 6604 (detalle tras análisis 1x).
- Endpoints propios solo donde aporten (agregados, exportaciones, normalización de flota).
- Errores: JSON `{code, message, detail?}`; timeouts explícitos; logs sin datos sensibles.

### frontend/ — React 18 + Vite + TypeScript + Tailwind + TanStack Query + Zustand + React Router

- `src/shared/{api,ui,lib,i18n}` y `src/features/<módulo>/`. Español por defecto.
- Componentes base propios (Button, Input, Select, Dialog, Drawer, Table responsive, Tabs, Toast, EmptyState, Skeleton, TreeSelect de vehículos).
- Mapa: Leaflet + OSM. Video: hls.js / mpegts.js. Gráficas: Recharts.
- Diseño: mobile-first, poco ruido (un acento, sin cajas anidadas, sin mayúsculas sostenidas), táctiles ≥ 44 px, estado nunca solo por color, tema claro/oscuro.

## Arquitectura de servicios (v2, despliegue)

```
            ┌──────────── nginx (TLS, CSP, límites, WS) ────────────┐
navegador ─>│  /            → web   (estático, React)                │
            │  /api/*       → api   (FastAPI, N workers)             │──> CMSV6 web (.action, REST)
            │  /api/media/* → media (FastAPI/uvicorn, streaming)     │──> CMSV6 medios (6604/6605/6611)
            └────────────────────────────────────────────────────────┘
                         api ⇄ redis (sesiones revocadas, rate limit, caché)
```

| Servicio | Responsabilidad | Por qué separado |
|---|---|---|
| `web` | SPA estática | caché y despliegue independientes |
| `api` | auth, sesión, pasarelas `.action` / REST / comandos, agregados | peticiones cortas, escala horizontal |
| `media` | proxy de streaming (HLS/FLV/WS), descargas, imágenes | conexiones largas y ancho de banda; no debe ahogar a `api` |
| `redis` | estado compartido: denylist de sesiones, rate limit, caché `/me` y de servidores | permite varios workers/réplicas |
| `nginx` | TLS, cabeceras, límites de cuerpo, upgrade WS, compresión | único punto de entrada |

- `api` y `media` comparten el paquete `app/core` (sesión, CSRF, errores) y tienen puntos de entrada distintos (`app.main:app`, `app.media_main:app`).
- Estado detrás de una interfaz `Store` (Redis en producción, memoria en desarrollo/tests).
- Observabilidad: logs JSON con `request_id` (sin datos sensibles), `/api/health` (vivo) y `/api/ready` (CMS y Redis alcanzables), métricas Prometheus en `/metrics` (solo red interna).
- CI (GitHub Actions): lint + tests + build + `pip-audit`/`npm audit` en cada PR a `developer`/`main`.
- Sin base de datos propia mientras el CMS sea la fuente de verdad; si aparece dato propio (auditoría de comandos, preferencias) se añade PostgreSQL con migraciones Alembic.

### Pasarelas del `api`

| Ruta | Destino | Control |
|---|---|---|
| `/api/cms/{Accion}` | `{CMS}/{Accion}.action` | allowlist `allowed_actions.txt` |
| `/api/rest/{ruta}` | `{CMS}/{ruta}` (REST y `/report/*.action`) | allowlist de prefijos `allowed_rest_prefixes.txt` + regex estricta |
| `/api/gw/{destino}/{grupo}/{codigo}` | servidores C++ del CMS (`gateway`, `user`, `storage`, `login`): comandos PTZ, TTS, manejo de alarmas, calendario de grabaciones | allowlist `(destino, grupo, código)`; host resuelto en servidor con `getGateStoServer` y validado contra hosts permitidos; registro de auditoría de cada comando |

En todas: sesión obligatoria, CSRF en todo método, `jsession` inyectado en servidor, sin host ni URL aportados por el cliente, errores normalizados.

## Navegación simplificada (todo CMSV6 reagrupado)

| Sección | Contiene (origen CMSV6) |
|---|---|
| Inicio | Panel de seguridad/flota (safeDashboard) |
| Monitoreo | Mapa + árbol + video en vivo + alarmas en vivo (weizhi), monitoreo por grupos, multi-seguimiento, monitor AI |
| Reproducción | Recorridos y video grabado (playback, TrackManagement, VideoManagement), descargas |
| Seguridad activa | Gestión/apelación de alarmas, evidencias, análisis, retratos (safety) |
| Reportes | Todos los de tongji, por categoría, con buscador |
| Gestión | Vehículos, grupos, conductores, usuarios, roles, empresas, dispositivos, SIM, documentos, mantenimiento, avisos (yunying) |
| Reglas | Reglas, asignación, geocercas (guize) |
| Sistema | Servidores y parámetros (server), registros |
| Otros módulos | Hoja de ruta electrónica, volquetas, taxi (según privilegio) |

## Pruebas y seguridad

- Tests nunca contra producción: backend con `respx`, frontend con MSW; e2e Playwright contra BFF con CMS simulado.
- Verificación manual en solo lectura contra el servidor real; ninguna escritura ni comando a dispositivos sin orden del dueño.
- Auditoría de seguridad antes de cada promoción a `main` (toca auth/sesión).

## Flujo git

`feature/*` → `developer` → `main` (promoción a `main` cuando el dueño lo indique o al cerrar un entregable validado).
