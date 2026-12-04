# Estado (REANUDAR)

Actualizado: 2026-12-04

## Hecho
- Repo, ramas `main` y `developer`, rama `feature/analisis-y-arquitectura`.
- Espejo estático de CMSV6 (1549 archivos) e índice de 676 endpoints en `.analysis/`.
- Menú real descifrado: 361 funciones (`docs/analisis/00-menu-servidor.txt`).
- `docs/ARQUITECTURA.md`.

## En curso
- Apoyo 1: análisis monitoreo/video/reproducción → `docs/analisis/1x-*`.
- Apoyo 2: análisis gestión/reglas/servidor/reportes → `docs/analisis/2x-*`.
- Subagente: inventario cliente escritorio → `docs/analisis/30-cliente-escritorio.md`.
- Subagentes Sonnet: base `backend/` (BFF) y base `frontend/` (login, shell, UI kit).

## Siguiente
1. Revisar bases, validar, auditoría de seguridad (auth/sesión), merge a developer.
2. Plan por fases desde los análisis (`docs/PLAN.md`) y reparto por worktrees entre sesiones.
3. Fases: Monitoreo → Reproducción → Gestión → Reportes → Seguridad activa → Reglas → Sistema → otros módulos.

## Reglas
- CMSV6 es producción: solo lecturas; sin logout upstream (jsession compartido).
- Tests nunca contra producción.
