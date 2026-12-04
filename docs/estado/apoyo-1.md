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
- cuenta (F) commit; hueco: /xz_center/* no pasa por pasarela (ACC_RE) → resolver en BFF
## Actualización (ola 1 cerrada, ola 2 lanzada)
- Commits: f8ca0d9 (proxy medios), 760f8b3 (cuenta), mediaUrl, 7ca7e3b (núcleo monitoreo + slots; location/extensions.ts importa alarms/register y video/register).
- Ola 2 en curso (Sonnet): C1 alarmas (monitoreo/alarms), C2 video/PTZ/comandos (monitoreo/video), D grupos+multi+AI+inicio (monitoreo-grupos, aimonitor, inicio), E reproducción (reproduccion).
- Pendiente tras ola 2: integrar mocks monitoreo en mocks/handlers.ts (compartido; decidir), backend: ruta para /xz_center/*, alarmas 66/11, comandos C++ (/2/7,/2/5…), README backend con rutas media, allowed_actions.txt (ESPEC §1; no existe aún en esta rama), auditoría seguridad del proxy media, validación completa, capturas PC/móvil, 1 prueba de lectura real (GET/POST de statusEx: verificar).
- Reglas extra: docs/ESPEC-TRANSVERSAL.md del repo principal (copia en scratchpad).
- C1 alarmas commit. Huecos: 66/11 consume cola (aislado fetchAlarms), flags.userId asumido, faltan intercom popup, inspecciones, queryMeidaImg
- C2 video commit. Hueco: interfono deshabilitado; PTZ confirma una vez por canal; LocationPage.test falla (placeholder reemplazado por alarmas) → arreglar en integración
- Ola 3 lanzada: G (deviceSetting → features/dispositivo-remoto + docs/analisis/14b), H (reconcilia video/ y alarms/ con .analysis/mirror_auth), E avisado del mirror_auth. Allowlist: .analysis/allowed_actions_v2.txt → copiar a backend/app/core/allowed_actions.txt las acciones usadas (al final, script grep).
