---
description: Fusiona ramas feature validadas en developer con batería completa.
---
Ramas a integrar: $ARGUMENTS

1. Comprueba que cada rama tiene GO en `docs/ESTADO.md`.
2. En un worktree de integración desde `developer`: `git merge --no-ff` de cada rama; resuelve conflictos (allowlists por unión; `package.json`/lock regenerando el lock).
3. Unifica helpers duplicados en `shared/api` y `shared/ui` si dos fases crearon lo mismo.
4. Batería completa una vez (backend y frontend) + humo en navegador PC y móvil.
5. Solo en verde: push a `developer`. A `main`, únicamente con orden del dueño.
