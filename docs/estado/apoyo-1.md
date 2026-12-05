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
- E reproducción commit (estado parcial: huecos en settingPlus/searchParam/downloadTasklist/getVideoTag/binExport; E recibió aviso mirror_auth y puede seguir)
- D commit (grupos, multi, AI, inicio). cmsPost enruta acciones /report/ a /api/rest/report/<a>.action (actionPath). Pendiente: alarmas AI sin feed (VITE_ALARM_FEED=server, POST /api/alarms/feed inexistente); mocks sin conectar a src/mocks/handlers.ts
- Doc 41 (delta) recibido: G cancelado (deviceSetting→fase 9); H y E2 corrigen contradicciones. Peer: deviceSetting NO es mío.
- G: análisis 14b commit; código dispositivo-remoto SIN verificar aparcado en scratchpad/parked (fase 9).
- E2 commit. Pendiente BFF: allowlist (downloadTasklist, get/setVideoTag, saveViolationRecord, judgmentTicketExist, generateTicket, parsingBinFile, binFileExcel, StandardReportAlarmSuBiao_detail, gw user/2/124), /api/rest/user/system/param/*. SegmentDialog sin uso.
- Integración: remark añadido, mocks en browser.ts, allowed_actions.txt (66), tsc+eslint verdes; tests por timeouts bajo carga (load 24). Siguiente: dvr-validator (suite+build+capturas) y auditoría seguridad media proxy.
- Peer: developer 8bb21ed (multipart, ACTION_RE SuBiao, X-Body-Encoding). Fusionar developer al cerrar bloque (tras endurecimiento media + validador). Auditoría media: F-001 alto + 3 medios en corrección.
- Media endurecido commit (F-001..004 + bajos). Residual: lista claves q HLS supuesta; estado en memoria (1 worker).
## PAUSA (orden del dueño vía DVRmodule, 5-dic)
- Detenidos: validador (ac45a41…, sin informe) y vite mock (puerto 5188). Sin agentes ni procesos activos.
- Último hash pusheado: 5acf5aa (feature/monitoreo). Sin cambios sin commit salvo este archivo.
- Al reanudar: (1) fusionar developer (8bb21ed+: multipart, X-Body-Encoding; ojo main.py create_app(routers) y allowed_actions.txt por unión), (2) relanzar dvr-validator (suite completa sin carga, build, capturas PC/móvil con dev:mock; libs chromium: extraer a scratchpad si faltan), (3) revisar GET/POST real de statusEx con 1 lectura real, (4) cierre al peer.
- Huecos conocidos: ver bloques C1/C2/D/E/H arriba; diálogos sin cubrir: SnapCommand, RecordingCommand, PhoneBook, QuestionsIssued, EventSettings, InformationSetting, SettingInformation2003/2012, equipmentInspection, 809, muckTruck/taxi/Hebei; alarmas: feed AI sin /api/alarms/feed, 66/11 consume cola; interfono WS no soportado.
## PAUSA 2 (5-dic) 
- Merge developer 5e8dbf4 hecho (resueltos package.json/lock/rest.ts=versión developer con encoding; media.py usa settings.session_cookie). Verde: pytest 256 (pre-5e8dbf4), tsc -b. Sin validar: vitest completo, build, capturas, eslint/pytest tras 5e8dbf4.
- Validador detenido sin informe. Siguiente: relanzar dvr-validator, 1 lectura real de statusEx, cierre al peer.
