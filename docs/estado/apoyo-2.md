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

## Fase 4 Reportes (B2, feature/gestion)
Hecho: motor `ReportPage` (filtros recordados por pantalla, rango con máximo de días, VehiclePicker empresa→grupo→vehículo, vista vehículo/conductor-empresa, tabla paginada en servidor, gráfica de barras opcional con tabla alternativa, exportación 1|2|3 por la pasarela con aviso de centro de descargas o blob, estados vacío/carga/error/sin permiso, reintento con formato de fecha alterno ante `cmsResult` 8). Catálogo generado por `frontend/scripts/gen-report-catalog.py` (+ `report-overrides.json`, lee espejo y `mirror_auth`): 257 reportes = hojas de menú de tongji/safety/dirtTruck/wisdomCar; 178 con consulta por la pasarela. Portada de sección con buscador y marca «(China)». Componentes nuevos en shared/ui: DateRangePicker (+dateRange.ts), VehiclePicker (+vehicleSelection.ts, useVehicleOptions.ts), ExportButton, PagedTable; shared/lib/serverTime.ts. Pruebas: 35 verdes (Vitest+MSW). Lecturas reales: kilometraje diario (1 día, empresa pequeña) y ~40 consultas de sonda acotadas; capturas PC/móvil sin scroll horizontal.
Huecos: 79 reportes quedan como «Todavía no disponible»: ~34 usan acciones `StandardReportAlarmSuBiao_*`/`Acction_*` que no pasan el `ACTION_RE` de la pasarela (arreglo de una línea en backend/app/config.py, decisión del dueño) y ~30 usan servicios REST (`/taxiQueryCount/...`, `/report/netSafeRpt/...`, etc.) sin router propio. Sin componentes dedicados (drivingBehavior, kilometraje, informes diario/semanal/mensual usan el genérico o quedan pendientes). Selector de conductores/usuarios/dispositivos solo acota por empresa. Parámetros específicos de algunos reportes (≈15 % de las consultas devuelven `cmsResult` 1) requieren afinar `report-overrides.json`. Falta listado del centro de descargas. Offset horario del servidor: `setServerOffsetMinutes` (por defecto misma zona). Etiquetas del menú (labels.dict) de varias hojas siguen en inglés fuera del catálogo.

## Fase 3 Gestión (B1, feature/gestion)

Hecho: motor `CrudPage` declarativo (`frontend/src/features/gestion/engine`) y catálogos de las 19 pestañas (17 con CRUD, más Flotas y Funciones comunes con página propia). Formularios y cargas útiles tomados del código real (mirror_auth): conductores, licencias, certificados, seguros, reparaciones, empresas, regiones, anuncios, banners, usuarios, SIM, vencimientos, grupos de menú. Editor de permisos con 200 permisos en 15 grupos (dinámico desde `getRolePage`, etiquetas en español, 662/680 invertidos). Escrituras: confirmación nombrando el objeto, anti doble envío, validación previa, errores propios, `json=` como formulario, contraseñas MD5 en el cuerpo, secretos nunca mostrados, fechas como el cliente original. 48 acciones nuevas en `allowed_actions.txt`. Pruebas: motor (14), catálogos (14), md5. Humo real en solo lectura (PC 1366 y móvil 375).
Huecos: (1) Mantenimiento programado, Grupos de menú y Funciones comunes usan rutas REST (`/upkeep_manage/*`, `/custom/menu/*`, `/common/use/function/*`) que la pasarela no expone (`ACTION_RE` y sufijo `.action`): quedan en «Disponible próximamente». Falta un router `/api/gestionrest/{path}` con lista cerrada, `CmsClient.send(suffix="")` y su registro en `main.py`. (2) Sin importar/exportar Excel, copiar, alta rápida por rango, autorización vehículo-usuario ni subida de imágenes (la pasarela rechaza multipart): Banners sin alta. (3) Sin verificar contra un alta real: relaciones de dispositivo al crear vehículo, `changePassword` por POST (el CMS usa GET con hash en la URL), borrar vehículo (se conservan dispositivos, `deldev=2`), flotas (`add/save/moveSelect`). (4) Alta de licencias, certificados y reparaciones acepta una placa a la vez.
- Fase 3 (cierre, 2026-12-05): catálogos alineados con docs/analisis/42 (tabla base §A.0 y contradicciones §E): obligatorios por diálogo (seguros, certificados, licencias, reparaciones, SIM, usuario, conductor), fin>inicio estricto salvo reparación, `vehicleRestoreVehicId`, `module` en la relación de dispositivo, remark y `vehicleId` numérico en mantenimiento, selectList GET en Funciones comunes. Test determinista `catalog/baseTable.test.ts` (16 entidades). TODO-verificar resueltos.
- Tests: helper `mockVehicleOptions` (renderApp), precarga de módulos lazy en `test/setup.ts`, asserts de reportes actualizados (ReportPage sirve licheng-summary). Rutas REST: pendiente router `/api/gestionrest` (PENDIENTES).

## Cierre fases 3-4 (2026-12-05)
- feature/gestion 070cfcc pusheado (developer fusionado, vitest 137/137, build OK). Aviso a DVRmodule enviado con bloqueos: router /api/gestionrest, reportes REST sin pasarela, ACTION_RE. Siguiente: esperar instrucciones.

- Fase 3/4 REST (2026-12-05): Mantenimiento programado, Grupos de menú y Funciones comunes activos por `/api/rest` (postBody con `X-Body-Encoding: json`); reportes REST 50 vistas disponibles, 28 bloqueadas con motivo (catálogo regenerado). Vitest 146/146, build OK.
- Pendiente: banners con imagen / importar Excel (multipart), edición de funciones comunes, afinar parámetros REST con tráfico real.

## PAUSA (orden del dueño vía DVRmodule, 2026-12-05)
- Detenido el subagente de Fase 8 (hoja de ruta/escombros/taxi) a mitad; sin procesos míos activos (el vite :5188 es del worktree monitoreo, no mío).
- Último hash pusheado: 9821f0e (REST desbloqueado). Fase 8 puede tener cambios sin commit en este worktree: revisar `git status` y `git diff --stat` antes de reanudar; reanudar con un agente nuevo leyendo este archivo y PENDIENTES.md.
- Hasta nuevo aviso: no hacer nada.

## PAUSA 2 (2026-12-05)
- Fase 8 detenida a mitad. Commits: d1ba602 (wip: motor con filtros fecha/departamento, detalle, refresco; hoja de ruta: solicitud, aprobación, programación, dinámica — SIN validar: tests/lint/build no corridos) + merge developer 5e8dbf4 (9d1e87f). Falta: departamentos/procesos aprobación-despacho/tarjeta perforada, escombros, taxi, privilegios, tests, humo, PENDIENTES.
- Reanudar: nuevo agente Sonnet, leer este archivo; correr primero `npx vitest run` de lo tocado + build para validar el wip. Sin procesos activos míos.
