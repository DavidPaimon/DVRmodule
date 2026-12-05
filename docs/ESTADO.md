# Estado (REANUDAR) — sesión DVRmodule (orquestador)

Actualizado: 2026-12-05. EN PAUSA por orden del dueño; al reanudar: relanzar dvr-validator (humo navegador developer 5e8dbf4) y avisar a los apoyos.

## Órdenes vigentes del dueño
- Clonar TODO CMSV6 (web + escritorio) con UI sencilla, poco ruido, responsive. Sin vacíos.
- No parar; decidir yo; implementar con subagentes Sonnet; revisar antes de entregar; auditoría de seguridad; pruebas como usuario.
- Rama por funcionalidad, commit+push frecuentes, `feature/*` → `developer` → `main` (autorizó promover hasta main al terminar).
- Salidas mínimas; cada sesión mantiene su archivo de estado.

## Sesiones
| Sesión | Trabajo | Dónde | Estado propio |
|---|---|---|---|
| DVRmodule (yo) | orquesta, revisa, integra, seguridad | repo principal, `feature/base` | este archivo |
| Apoyo 1 | fases 1-2 (monitoreo, reproducción, cuenta, proxy de medios) | `../DVRmodule-wt/monitoreo`, `feature/monitoreo` | `docs/estado/apoyo-1.md` |
| Apoyo 2 | análisis 2x (en curso) → luego fases 3-4 (gestión, reportes) | `../DVRmodule-wt/gestion`, `feature/gestion` | `docs/estado/apoyo-2.md` |

## Reparto vigente (18:05, orden del dueño: yo analizo/planifico/reviso; implementan Sonnet)
- Apoyo 2: tarea A = cerrar fase 0 en repo principal (fix tipos client.ts, verde, humo real, pip-audit/npm audit, commit, `feature/base` → `developer`); tarea B = fases 3-4 en `../DVRmodule-wt/gestion`.
- Apoyo 1: fases 1-2 en `../DVRmodule-wt/monitoreo`.
- Subagentes Sonnet míos (worktrees desde 9f092c7): fase 5 `seguridad-activa` (a2cb53c…), fase 6 `reglas` (ab06a20…), fase 7 `sistema` (abf4654…). Cada uno deja `docs/acciones-pendientes-*.txt` para la allowlist.
- 18:10 Tarea A cerrada por Apoyo 2: `feature/base` 23d61ff, `developer` e29234d (pytest 66, vitest 58, lint, build, pip-audit 0, npm audit 0). OJO: subió react-router-dom 6→7.18.7 con humo en navegador solo en v6; las demás ramas salieron de 9f092c7 (v6) → al integrar: fusionar `developer` en cada rama, resolver package.json/lock y repetir humo en navegador con v7.
- Pendientes de encargar: fase 8 (otros módulos: 26, 27), fase 9 (escritorio: 30), fase 10 (integración, e2e, Docker+nginx, auditoría final, main).
- Endurecimiento de seguridad del backend (11 fixes, 66 tests) está SIN commit en repo principal hasta que Apoyo 2 cierre la tarea A.
- `docs/ESPEC-TRANSVERSAL.md`: reglas comunes de UX/seguridad/pruebas para todas las fases.
- Aviso al dueño pendiente: Apoyo 2 hizo un GET sin parámetros a `StandardServerAction_alarmPushConfig` (endpoint de guardado); respondió rechazado y la lectura posterior no mostró cambios.
- Integración: `allowed_actions.txt` se fusiona por unión; conflictos esperados solo ahí y en package.json/lock.

## 2026-12-05
- Pausa del dueño levantada. Integración 2 GO: `developer` 5e8dbf4 (fases 5-6-7; pytest 224, vitest 492, lint/build/audit verdes; `encoding` unificado en shared/api; fechas en `shared/lib/datetime.ts`). Siguiente: dvr-validator humo navegador en developer (router v7); apoyos fusionan developer.
- Docker aún no visible en WSL.

## Hecho (hash)
- `e970602` base repo · `008c698` arquitectura · backend BFF (36 tests verdes, ruff limpio; verificado real en solo lectura: login, /me 345 privilegios/14 secciones, estado 912 equipos).
- `3f56c3c` frontend base (55 tests, lint, build verdes; capturas PC/móvil OK).
- `9f092c7` registro de pantallas por feature (`frontend/src/app/featureRegistry.ts`, autodescubre `features/*/registry.ts`) + análisis 10-19.
- Análisis listos: 10-19 (monitoreo/video), 24 (reportes), 25 (seguridad activa), 30 (escritorio).

## En curso
- Subagente frontend (id aebdcc3…): etiquetas crudas del menú real, 22 px de scroll horizontal en móvil en /s/reportes, barra inferior móvil. Al volver: tests+lint+build, capturas, commit.
- Apoyo 1 implementando fases 1-2. Apoyo 2 terminando análisis 2x.

## Siguiente (en orden)
1. Recibir arreglos de frontend → validar → `feature/base` → `developer`.
2. Auditoría de seguridad de la base (`secure-code-auditor`, Sonnet): sesión, CSRF, pasarela, rate limit.
3. Al terminar Apoyo 2 el análisis: encargarle fases 3 (CrudPage declarativo) y 4 (ReportPage declarativo desde 24-reportes) en su worktree.
4. Yo: fases 5-9 con subagentes Sonnet en worktrees nuevos (seguridad activa, reglas, sistema, otros módulos, escritorio) conforme haya análisis.
5. Integrar ramas en `developer` (resolver conflictos, batería completa una vez), e2e Playwright, Docker+nginx, auditoría final, `main`.

## Datos técnicos clave
- CMS: `https://dvr.bronto-byte.com`, v7.33.0.7. Credenciales en `.analysis/cred.env` (gitignored). Producción: solo lecturas; nunca logout upstream (jsession compartido); no más logins fallidos con admin (ya hubo 2 de prueba).
- Sesión web interna: `StandardLoginAction_sessionLogin.action?userSession=<jsession>` + cookie JSESSIONID. AES-128-ECB clave `ttx123456Aes1234`.
- Medios: 6604 (HTTP stream/HLS/descarga), 6605 (lookup `/3/1`), 6611 (almacenamiento), 6603; HTTPS mapeados 166xx. HLS: `/hls/1_{dev}_{chn}_{stream}.m3u8?jsession=`.
- BFF: CSRF exigido en todo método de `/api/cms/*` (el CMS escribe por GET). Rate limit y caché /me en memoria (1 worker o mover a Redis).
- Navegador headless local: `LD_LIBRARY_PATH=<scratchpad>/libs/ext/usr/lib/x86_64-linux-gnu` + `~/.cache/ms-playwright/chromium_headless_shell-1248/*/chrome-headless-shell` + playwright-core (script en `<scratchpad>/shots/shot.mjs`). No usar `pkill -f` con el patrón en el mismo comando (mata el shell).
- Local: backend `SESSION_SECRET=… COOKIE_SECURE=false CMS_BASE_URL=… .venv/bin/uvicorn app.main:app --port 8000`; frontend `npx vite --port 5173`.

## Riesgos abiertos
- Códigos JT808 y bits de estado del análisis 30 no verificados.
- Comandos a dispositivos y escrituras solo se prueban con mocks hasta orden del dueño.
