# Estado Apoyo 2 (análisis CMSV6 bloque GESTIÓN/REPORTES) — 2026-12-04

## Hecho
- 24-reportes.md: generado por script (.analysis/tools/report_table.py + gen_reports_md.py), 276 páginas, 15 sin parsear (cubiertas en 27).
- 25-safety-seguridad-activa.md (subagente Sonnet): completo. Huecos: formularios crear/auditar apelación y ticket sin HTML en espejo; fórmula de puntaje de retratos no está en cliente; handle de alarma va por gateway POST {userServer}/2/124.
- 26-waybill-dirt-police-help-screens.md (subagente Sonnet): completo. Huecos: diálogos alta/edición/aprobación son 404 en espejo (capturar tráfico real); cuenta de prueba sin datos de waybill/escombros/supervisión; policía no habilitado; riesgos: userSession y credenciales policía en URL, clave mapa Baidu en html, escrituras por GET.

- 27-wisdomcar-y-reportes-especiales.md (Sonnet): completo (~45 pantallas). Huecos: diálogos *_info 404 (algunos bajados por GET estático sin login), endpoints REST solo-POST sin verificar, informes periódicos sin programación en espejo, Industry_data_analysis es maqueta (no clonar).

- 22-rules-management.md (Sonnet): completo (13 pestañas, ~58 tipos de regla). Huecos: tenant sin reglas/tareas (filas inferidas del código), endpoints de tareas solo POST sin verificar, RuleMaintain y 45 formularios por regla no están en el espejo (bajados por GET estático a scratchpad).

- 23-server-management.md (Sonnet): completo (~60 pantallas). RIESGO: GET sin params a StandardServerAction_alarmPushConfig.action (era el endpoint de guardado) → {"result":1} rechazado, lectura posterior sin cambio; avisar al dueño. reportConfig devuelve secretos en claro (SMTP, AccessKeys, claves mapa): enmascarar en clon. Huecos: endpoints REST 504 al GET (inferidos del código), catálogos alarma solo conteo.

- 21-operation-management.md (Sonnet): completo, 19 pestañas, 200 privilegios, ~120 endpoints. Huecos: infos[] de varias listas (conductores, anuncios, banners, regiones, certificados) inferidas del código (listas vacías); banners y grupos de menú sin privilegio; company.level 3/4 inferido. Hallazgos seguridad: findVehicle devuelve hash loginPwd, MD5 sin sal en URL, borrados por GET, token hardcodeado en JS, Status expone IDs de sesión. Hubo 4 POST de solo lectura (listas vacías).

## En curso
- nada

## Siguiente
- Avisar a DVRmodule (hecho al cerrar).
- Al terminar los 4: verificar que existan los archivos, avisar a DVRmodule en 1-3 líneas (archivos + huecos/riesgos).

## Decisiones
- Solo lecturas en producción; sin commits ni cambio de rama; escribir solo docs/analisis/2x-* (+ este estado).
- Stubs de 488 bytes en el espejo = 404, excluidos.

## Tareas nuevas (orden del dueño vía DVRmodule, 2026-12-04): las sesiones de apoyo IMPLEMENTAN
- A (cerrar fase 0 en feature/base: fix readCsrfToken, verde, humo real RO, audit, commit+push+merge --no-ff a developer): subagente Sonnet en curso.
- B (fases 3 Gestión y 4 Reportes en worktree /home/paimon/Proyectos/DVRmodule-wt/gestion, rama feature/gestion): arrancar tras el merge de A (necesita allowed_actions.txt en developer). Plan: B1 gestion (CrudPage+catálogos 21) y B2 reportes (ReportPage+catálogo generado de 24/27) en paralelo, cada uno solo en frontend/src/features/<feature>/; shared/ui solo archivos nuevos (B1: FormField, ConfirmDialog; B2: DateRangePicker, VehiclePicker, ExportButton).

## Actualización
- A cerrada: feature/base 23d61ff, developer e29234d. Aviso enviado a DVRmodule (react-router 6→7 sin humo en navegador).
- B en curso (feature/gestion, worktree gestion, developer fusionado): subagente Sonnet B1 fase 3 (features/gestion) y B2 fase 4 (features/reportes) en paralelo. Al cerrar ambos: verificar `git log`, build/test verde una vez, avisar a DVRmodule con hash + huecos.
