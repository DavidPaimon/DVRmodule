# DVRmodule — guía del proyecto y flujo multiagente

> El flujo ligero y la política de tokens de `~/.claude/CLAUDE.md` PREVALECEN. Este archivo añade lo específico de DVRmodule.

## Qué es
Clon completo de CMSV6 (web 7.33 + cliente de escritorio) con interfaz sencilla, poco ruido y responsive. CMSV6 sigue siendo el motor; DVRmodule es una capa nueva: `frontend/` (React) + `backend/` (BFF FastAPI: `api` y `media`) + `deploy/` (nginx, Docker, Redis).

## Leer antes de trabajar (en este orden)
1. `docs/ESTADO.md` — estado vivo y reparto entre sesiones.
2. `docs/ARQUITECTURA.md` — servicios, pasarelas, decisiones.
3. `docs/ESPEC-TRANSVERSAL.md` — reglas comunes de UX, seguridad y pruebas.
4. `docs/PLAN.md` y `docs/PENDIENTES.md` — fases y huecos abiertos.
5. `docs/analisis/NN-*.md` — especificación funcional de CMSV6 por módulo (leer por secciones, son largos).
6. `.analysis/` (no versionado): `mirror_auth/` (espejo autenticado de CMSV6: fuente de verdad de campos y endpoints), `endpoints_by_file*.tsv`, `lang_es.js`, `api/navpages.json`, `cred.env`.

## Roles
- **Orquestador (modelo mayor):** analiza, planifica, reparte, revisa e integra. No escribe código de producto.
- **Implementación: siempre Sonnet** (`model: sonnet` explícito), con el agente de la tabla.

| La fase toca… | Agente |
|---|---|
| `frontend/` | `dvr-frontend-engineer` |
| `backend/` | `dvr-backend-engineer` |
| `deploy/`, `.github/`, Docker, nginx | `dvr-infra-engineer` |
| Extraer campos/endpoints reales de CMSV6 (`.analysis/`) | `dvr-cms-analyst` (solo lectura) |
| Validar y revisar una entrega (tests, lint, build, capturas PC/móvil) | `dvr-validator` |
| Seguridad (auth, sesión, pasarelas, secretos, deps) | `secure-code-auditor`, `dependency-and-build-auditor`, `secrets-and-leak-detector` (globales) |
| Mixto o menor | `implementer` (global) |

## Flujo por fase
plan breve → `dvr-cms-analyst` si hay campos/endpoints supuestos → implementación → `dvr-validator` → seguridad solo si toca auth/permisos/pasarelas/secretos/deps → merge a `developer`.

## Git
- Una rama `feature/<fase>` por funcionalidad, en su propio worktree (`../DVRmodule-wt/<fase>`); commit + push frecuentes.
- `feature/*` → `developer` → `main` (a `main` solo con orden del dueño o entregable validado).
- Mensajes en español; sin `--no-verify`; sin force-push a `main`/`developer`.
- `backend/app/core/allowed_*.txt` se fusionan por unión.

## Reglas duras
- **CMSV6 es producción con equipos reales.** Contra él solo lecturas. Altas, ediciones, borrados y comandos a dispositivos (PTZ, TTS, parámetros, reinicio, actualización) se prueban SOLO con mocks, salvo orden explícita del dueño.
- Nunca cerrar sesión en CMSV6 (el `jsession` es compartido por cuenta). Nunca login con contraseña errónea en cuentas reales.
- Tests nunca contra producción (respx / MSW / fakeredis).
- No registrar ni mostrar `jsession`, contraseñas, hashes ni claves que devuelva el CMS.
- Ninguna función «terminada» con campos o endpoints supuestos: se verifican contra `.analysis/mirror_auth` o se declaran en `docs/PENDIENTES.md`.
- Cada sesión mantiene su estado en `docs/estado/<sesión>.md`.

## Comandos
`/fase <n>` (implementa una fase del plan), `/validar <rama>` (valida y revisa una rama), `/integrar <ramas…>` (fusiona a `developer` con batería completa).
