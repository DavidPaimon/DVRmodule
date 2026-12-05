---
description: Implementa una fase de docs/PLAN.md con el flujo de DVRmodule (analista → ingeniero Sonnet → validador).
---
Fase a implementar: $ARGUMENTS

1. Lee `docs/ESTADO.md`, `docs/PLAN.md`, `docs/PENDIENTES.md` y el análisis de la fase.
2. Crea worktree `../DVRmodule-wt/<fase>` con rama `feature/<fase>` desde `developer`.
3. Si hay campos o endpoints supuestos, lanza `dvr-cms-analyst` (Sonnet) para extraerlos de `.analysis/mirror_auth`.
4. Implementa con `dvr-frontend-engineer` / `dvr-backend-engineer` (Sonnet, `model` explícito) según rutas.
5. Valida con `dvr-validator`. Seguridad solo si toca auth, pasarelas, secretos o dependencias.
6. Actualiza `docs/PENDIENTES.md` y `docs/ESTADO.md`; commit + push. No fusiones a `developer` sin GO.
