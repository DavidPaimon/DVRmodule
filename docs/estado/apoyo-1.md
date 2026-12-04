# Estado Apoyo 1 (worktree monitoreo, rama feature/monitoreo)
Tarea: implementar fases 1 (Monitoreo) y 2 (Reproducción) de docs/PLAN.md. Peer: sesión DVRmodule. Reglas en el mensaje original: solo en este worktree, commit+push frecuentes, sin tocar shared/ui|api, app/, navigation/, shell/ (salvo UserMenu mínimo); archivos NUEVOS en shared/ui; backend solo app/routers/media.py + registro en main.py; CMS real solo lecturas, sin comandos/PTZ/TTS/escrituras; no login con clave mala.
## Hecho
- Setup: npm ci, venv backend; deps fijas añadidas (leaflet 1.9.4, markercluster 1.5.3, hls.js 1.6.15, mpegts.js 1.8.0, react-virtual 3.13.12 + types). Base verde: pytest 36, vitest 55, build ok.
## Plan
Ola 1 (Sonnet, dirs disjuntos, yo commit): A backend media proxy · B monitoreo-core (flota, mapa, árbol, detalle, estados) · F cuenta.
Ola 2: C alarmas+video/PTZ/comandos · D grupos/multi-seguimiento/AI/inicio · E reproducción (recorrido, video grabado, descargas, evidencias).
Luego: revisión, capturas PC/móvil, tests/lint/build, push.
## Decisiones / huecos
(ninguno aún)
