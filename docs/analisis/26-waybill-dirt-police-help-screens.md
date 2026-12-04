# 26 · Módulos menores CMSV6: hoja de ruta/despacho, escombros, ChengWei, policía, ayuda y pantallas grandes

> Solo análisis (nada implementado). Fuente: `.analysis/mirror/808gps` (html/js), `lang_es.js` (etiquetas «es»; `«~texto»` = clave ausente en es, se usó `lang_en.js`; `«?clave»` = sin texto), `endpoints_by_file.tsv`, `00-menu-servidor.txt`, `userRole.js`. Verificación en vivo SOLO con GET de listado/consulta (1 página, 2 registros, sin escrituras); la cuenta de prueba no tiene datos de hoja de ruta/escombros (todos los `infos` vacíos o `null`), por lo que los campos de respuesta salen del código (fillCellInfo/colModel) y los de forma (claves) de las respuestas reales. Complementa 24-reportes.md (que lista columnas de DirtTruck/ChengWei de forma automática; aquí se añade comportamiento, parámetros, permisos y pantallas grandes).

## 0 · Módulos y prioridad

| Módulo | Pantallas | Etiqueta | Prioridad fuera de China | Notas |
|---|---|---|---|---|
| ElectronicWaybillManagement (hoja de ruta/despacho) | 12 | GENÉRICO (origen «ZSY» = flota corporativa PetroChina; flag `isZSYRoadList`, bit enable 16, solo `vType=v0`) | MEDIA | Flujo solicitud→aprobación multinivel→despacho→seguimiento→tarjeta de marcaciones. Útil para flotas corporativas. |
| DirtTruckManagement + reportes `muck_*` (escombros) | 11 + 13 reportes | CHINA-ESPECÍFICO | BAJA | Certificados de transporte/eliminación/paso, obras y sitios de consumo, aprobaciones de ingeniería, lista negra (alarmas Sichuan/«SBAC»). Conceptos reutilizables: sitios (geocercas), pesaje por viaje. |
| Protocolo 809 (interconexión plataforma superior) | transversal (no tiene pantalla propia) | CHINA-ESPECÍFICO | BAJA | `isEnableShangHai809`, `isEnableXinjiang809LevelAlarm` (bit 45), estados de reporte 809 en `supervision_alarm.js`; ver §3 y §11. |
| SupervisionReportChengWei (control conjunto de red) | 8 (+1 vía `swtichVehiNetInPage`) | CHINA-ESPECÍFICO | BAJA | Resúmenes alarma/empresa/vehículo de alarmas clave (11,49,136,151,306,311,314,328,428,429). Forma de agregado reutilizable. |
| PoliceManagement | 2 (contenedor + pantalla visual) | CHINA-ESPECÍFICO (variante «policía» de la plataforma) | BAJA | `getPolicePage` devuelve `{result}` sin páginas en esta cuenta (módulo no habilitado). La pantalla visual añade control facial/matrícula. |
| HelpCenter | 4 reales + 7 pestañas 404 | GENÉRICO (pero propio del proveedor) | BAJA | Brontobyte debe tener su propia ayuda; la doc es un iframe externo (`faq.cmsv8.com`). |
| bigScreen (operate/safe/taxi/combinación) | 8 | GENÉRICO | ALTA (operate, safe, combinación) / MEDIA (taxi) | Dashboards ejecutivos; datos de 3 endpoints `/screen/*` más estado/alarmas ya existentes. |
| zh-screen (zh-screen, zh-screen-3, supervision, epidemic) | 4 | zh-screen-3 GENÉRICO; supervision/epidemic CHINA-ESPECÍFICO | MEDIA (zh-screen-3) / BAJA (resto) | Mapa de flota + alarmas en vivo + riesgo conductor/vehículo. |
| wisdomMuck + muckScreenNew + muck-screen + direction-screen | 4 | CHINA-ESPECÍFICO | BAJA | Pantallas de escombros (flujo de tierra). |
| SafeDashboardManagement `dataDashboard/dataSupervisionBoard/dataWisdomMuckBoard/safeBigScreen` | 4 | dataDashboard GENÉRICO; resto CHINA-ESPECÍFICO | MEDIA (dataDashboard, safeBigScreen) / BAJA | Los html de la raíz `808gps/dataDashboard.html` etc. son 404; las reales viven en `SafeDashboardManagement/`. |

Permisos (privi) del menú servidor: `waybill` privi=20, `dirtTruck` privi=55 (resto de ramas sin privi propio: heredan). Habilitación de pantallas (`userRole.js`): `isSupervisionBoard` = permiso 166 + rol 14; `isSupervisionCloudScreen` = 167; `isMuckScreen` = 168 + DirtTruck + bit 33; `isDirectionScreen` = 169 + DirtTruck + bit 34; `isOperateScreen` = 170 + bit 36; `isSafetyScreen` = 171 + bit 37; `isOperateScreen3D` = 173 + bit 38; `isSafetyScreen3D` = 174 + bit 39; `isEnableEpidemicScreen` = 175 + bit 40; `isEnableTaxiOperationScreen` = 176 + bit 42; `isEnableTaxiRevenueScreen` = 177 + bit 43; `isEnableCombinationLargeScreen` = 178 + bit 44; `isDirtTruckSiteConsumption` = 551 + DirtTruck. Enable bits = `enableParam_` por cuenta (`isEnableRole(n)`); `isPermit(n)` = el código está en `privileges[]`.

## 1 · Convenciones comunes (aplican a todo el documento)

- Auth: cookie `JSESSIONID` (`StandardLoginAction_sessionLogin.action?userSession=<jsession>`) o `jsession=` en query. Las pantallas grandes reciben `?userSession=&lang=` en la URL y llaman `SessionLogin.directLogin`.
- Rejilla flexigrid: params POST `page`, `rp` (=15 por defecto, `useRp`), `sortname`, `sortorder`, `query`, `qtype` + los filtros. Respuesta JSON: `{result, pagination{currentPage,totalPages,pageRecords,totalRecords,startRecord,endRecord,nextPage,previousPage,hasNextPage,hasPreviousPage,primaryKey,sortParams,page,directQuery}, infos[]}`. `result=0` OK. Verificado en vivo (`infos:[]`/`null` sin datos; `pagination:null` si no hay registros).
- Exportación: `document.reportForm.action = <X>Excel.action?...&exportType=1|2|3` (1 Excel, 2 CSV, 3 PDF) con los mismos filtros; los reportes `/report/*` con `ajaxSubmit` responden `result==0` (encola en centro de descargas, ver 24-reportes.md).
- Cifrado: `StandardLoginAction_getDirtTruckPage.action` devuelve `pages` como cadena AES-128-ECB base64 (clave `ttx123456Aes1234`; `decrypt(json.pages, getKey())`), verificado en vivo. El resto de endpoints de este documento respondieron JSON en claro.
- Selector de tiempo común `getSelectTime(n)` + `begintime`/`endtime`; árbol empresa/departamento (`selectDepartmentTree`, `companyDblClickEvent`); selección de vehículos por diálogo `StatisticalReports/selectInfo.html?type=selVehicle...`.
- Ojo: muchos endpoints de ESCRITURA son GET (p. ej. `moveIntoApproval`, `changeStatus`, `del*`, `/site/delete?id=`). En el clon usar POST/DELETE + CSRF; no replicar el verbo.
- Rutas REST tipo `/site/list`, `/muck_vehi_certificate/*`, `/HelpCenter/*`, `/faceLibrary/queryList`, `/visualization/*`, `/epidemic/queryScreenData`, `/taxiAndRideHailingScreen/*` devolvieron una página HTML de error con GET (probablemente exigen POST/otro enrutado); contrato tomado del código.

---

## 2 · ElectronicWaybillManagement (hoja de ruta electrónica / despacho)

Menú (`getWayBillPage` real, 9 pestañas, orden): Department · approvalProcess · approvalProcessNew · dispatchProcess · VehicleDynamic · ApplyForUseCar · Examine · AllotCar · VehicleCard. Roles de UI (`userRole`): `isZSYUseCar()` (=!665 && 667) oculta «Solicitar vehículo» y borrar; `isZSYApprovalCar()` (=!668 && 667) oculta contadores globales; `isZSYSendCar()` (=!666 && 667) oculta crear despacho/completar/anular (solo lectura de departamento). Filtros comunes en 5 pantallas: período (`selecttime`/`begintime`/`endtime`, error `errQueryTimeRange` si inicio>fin), departamento (árbol; valor `companyId[-departmentId]`), tipo de aprobación `typeId` (carga `StandardVehicleDynamicAction_getWayBillType.action?id=<companyId>` → `types[{id,name}]`; se anteponen `0=Todos`, `-1=Ninguno`, `-2=Ruta temporal`), estado, búsqueda por texto `name`. Parámetros que envían: `beginTime,endTime,name,status,typeId,departmentId,companyId` (si no hay selección `companyId=parent.companyId`).

### 2.1 `ElectronicWaybillManagement.html` (contenedor de pestañas)
- **propósito**: shell; construye pestañas desde `StandardEleCirAction_getWayBillPage.action`. Respuesta `{result,pages[{id,name,url,title,lang,privi,icon...}]}`. Respeta grupos de menú personalizados (`CustomMenuGroupHandler`).
- **permisos**: menú `waybill` privi=20; solo si `isZSYRoadList()`.

### 2.2 `Department.html` — Administración de departamento (`department_management`)
- **propósito**: árbol empresa→departamentos; asignar usuarios a departamentos (arrastrar/botones).
- **filtros**: buscar departamento (`name`), buscar usuario asignado (`vehiName`), buscar usuario libre (`freeName`).
- **columnas** (2 tablas idénticas, flexigrid con checkbox): «Indice» [index] · «Nombre» [name] (oculta [id]) · «Empresa» [company] (se resuelve `companyId` → nombre vía lista de empresas). Tabla izquierda = usuarios del departamento; derecha = usuarios libres de la empresa (con contador `vehicle_team_unassignedCount`).
- **acciones**: Agregar/Editar departamento (diálogo `department_info.html`, NO espejado → campos desconocidos; endpoint add/edit no visto), Eliminar (`confirm`; bloquea si tiene hijos `department_groupHasChild` o es nodo empresa `department_editNotCompanyNode`), Mover departamento (diálogo o arrastrar; solo dentro de la misma empresa, `zsy_department_move_tips`), Mover usuarios seleccionados al departamento / Quitar del departamento (requiere nodo y filas; avisos `department_selectFreeVehi`, `department_selectTeamNode`).
- **endpoints**: `GET StandardDepAction_loadDepartmentsCount.action` → `{result, comInfos[{id,name,parentId,count}], depInfos[{id,companyId,name,parentId,count}]}` (verificado: 12 empresas, 0 departamentos); `StandardDepAction_loadUsersByCompany.action` params `id`, `type` (0 = libres de la empresa, 1 = del departamento) + flexigrid → `infos[{id,userId,name,companyId}]`; `POST StandardDepAction_move.action?groupId=<id>` body `depParentId`; `POST StandardDepAction_moveSelect.action?groupId=` body `userIds` (coma); `StandardDepAction_removeSelect.action` (params no mostrados; mismo patrón `userIds`); `GET StandardDepAction_delete.action?id=`.
- **notas**: ids de árbol `companyId` o `companyId-departmentId`; `level 1` empresa, `level 2` departamento; arrastrar solo sobre nodos de grupo.

### 2.3 `approvalProcess.html` — Proceso de aprobación (`approval_process`)
- **propósito**: por departamento, definir tipos de aprobación («Nombre del tipo») y los usuarios aprobadores por orden.
- **filtros**: árbol departamento + búsqueda.
- **vistas**: lista de tipos (`approvalTypeName`, botones `addType`/`delType`/`upMove`/`downMove`), aprobadores asignados (checkbox, 1 por proceso, casilla «Enviar mensaje push» `pushInformation`), usuarios disponibles `vehicleTable`.
- **columnas aprobadores**: «Indice» · «Nombre» [name] · «Empresa» [company].
- **acciones**: Añadir tipo / Eliminar tipos (diálogo `approvalType_add.html?departmentId=…|deleteType&getCheckedId=` NO espejado), subir/bajar (`moveApprovalType?changeId&moveId`), Añadir aprobadores (`moveIntoApproval?approvalTypeId&vehiGroupId&idnos&pushData`), Quitar (`removeIntoApproval?approvalId=`), editar mensajes push (diálogo `pushInformation.html?pushId&pushData`). Marca `missionComplete` («tarea completa»).
- **endpoints**: `StandardEleCirAction_loadAllApprovalType.action?departmentId=` → `{result, approvalInfo[...]}` (verificado vacío); `StandardEleCirAction_loadAssignedApprovalUserInfo.action` params `departmentId, companyId, typeId, isApprovalProcess (0 = disponibles, 1 = asignados)`; `…_moveApprovalType`, `…_moveIntoApproval`, `…_removeIntoApproval` (escrituras GET); `StandardDepAction_loadDepartmentsCount.action` (árbol).

### 2.4 `approvalProcessNew.html` — Proceso de aprobación (actualizado, `approval_process_update`)
- **propósito**: como 2.3 + niveles («leave») ordinarios y de «escalamiento» (upgrade) con grado.
- **diferencias**: `loadAllApprovalType.action?new=1&departmentId=`; niveles: `StandardApprovalLeaveAction_loadAllApprovalLeave.action?approvalId=` → `{approvalLeave[], approvalLeave_[] (escalamiento)}`; `…_loadAssignedApprovalUserInfo.action` (+ `leaveId, grade`); `…_moveIntoApproval?grade&leaveId&approvalTypeId&vehiGroupId&idnos&pushData`; `…_removeIntoApproval?approvalId=`; `…_moveApprovalLeave?changeId&moveId`. Diálogos `approvalLeave_add.html?upgrade&departmentId|deleteType&getCheckedId` y `pushInformationNew.html` (NO espejados). Dos casillas push (`pushInformation` y `pushInformation_` para el grupo de escalamiento).

### 2.5 `dispatchProcess.html` — Despachadores (`dispatch_process`)
- **propósito**: usuarios que pueden despachar vehículos por departamento.
- **columnas**: «Indice» · «Nombre» [name]. Dos tablas (asignados / libres), checkbox.
- **endpoints**: `StandardEleCirAction_loadAssignedDispatchUserInfo.action` params `departmentId, companyId, isDispatchProcess=1` (+flexigrid); `…_moveIntoDispatch?departmentId&idnos`; `…_removeIntoDispatch?idnos`.

### 2.6 `VehicleDynamic.html` — Dinámica de vehículos (`vehicle_dynamics`)
- **propósito**: tablero de seguimiento de misiones en curso con refresco automático.
- **filtros**: período, departamento, tipo, estado (ids: 6 Todos, 1 No despachado, 2 No aprobado, 3 Despachado, 4 Completado, 5 Anulado, 0 Aprobación pendiente), búsqueda `companyIdno`, intervalo de refresco (30/60/90/120/180/240/300 s; defecto 30 s).
- **columnas**: «Indice» · «Estado del vehículo» [vehiStatus] (círculo de color según `row.color`: `#DC143C` rojo, `#0071c6` azul) · «Empresa/Unidad» [cn] · «Placa» [vn] · «Tipo de misión» [task] · «Tipo de ruta» [wn] · «Lugar de salida» [startLocation] · «Destino» [endLocation] · «Controlador actual» [driver] · «Tiempo esperado» [time] (se arma de `dt` separado por `|` si `ls==1`; `ul`/`el` para origen/destino) · «Información del pasajero» [pg] · «Progreso» [progress] · «Última marcación» [finalTime] · «Posición última marcación» [finalLocation] · «Hora GPS» [gspTime] · «Posición» [location]. Posiciones: `row.vhst.{jd,wd}` (última marcación) y `{gjd,gwd}` (GPS) se geocodifican en cliente (`gpsGetPosition`).
- **contadores**: `extra{executing,complete,unexecuted,timeOut,countPeople}` (verificado) → «en ejecución, completadas, sin ejecutar, vencidas, personas».
- **acciones**: clic en fila → diálogo `applyForm.html?wayBillId=&type=record` (NO espejado); exportar `StandardVehicleDynamicAction_excel.action?status&name&beginTime…`.
- **endpoints**: `StandardVehicleDynamicAction_loadVehicleDynamic.action` (verificado: `{result,pagination,extra,infos}`), `…_excel`, `…_getWayBillType`.
- **notas**: timer `setTimeout(refreshTime*1000)` recarga la consulta completa (no incremental).

### 2.7 `ApplyForUseCar.html` — Solicitud de vehículo (`vehicle_application`)
- **propósito**: listar/crear solicitudes de uso de vehículo.
- **filtros**: período, departamento, tipo (`typeId`), estado (`status`: 5 Todos, 1 Aprobado, 2 Rechazado, 3 Vehículo despachado, 4 Completado, 0 Aprobación pendiente), `companyIdno` (texto → `name`), tipo de ruta `roadType` (0 Todos, 1 Ruta temporal; solo cargado).
- **columnas**: «Operador» · «Indice» · «Número de solicitud» [an] · «~Approval Code» [ids] · «~Approval Type» [wn] · «~Application Time» [time ← `fd`] · «~Applicant» [anm] · «~User/person in charge» [up] · «~Reasons for using car» [rs] · «~Car Unit» [cn] · «~Approval Status» [status ← `st`] · «~Next Approver» [mnm] · «Despachador» [snm]. Estados de fila: 0 pendiente, 1 aprobado, 2 rechazado, 3 despachado, 4 completado, 99 «aprobación exitosa final».
- **acciones**: Ver (`applyForm.html?wayBillId=&type=` 975×520), Eliminar (confirmación `confirm_dele_requisition`, `delWayBillInfo?id=`; oculto si `isZSYUseCar`), Solicitar vehículo («write_requisition», diálogo `ElectronicWaybillManagement/select.html` NO espejado → campos y endpoint de alta desconocidos), Exportar Excel.
- **endpoints**: `StandardWaybillAction_loadWayBills.action` (verificado vacío), `StandardWaybillAction_excel.action?status&name&beginTime&typeId&endTime&departmentId&companyId`, `StandardWaybillAction_delWayBillInfo.action?id=`.

### 2.8 `Examine.html` — Aprobación de hoja de ruta (`road_bill_approval`)
- **filtros**: período, departamento, tipo, estado (Todos `''` · 0 no aprobado · 1 aprobación final), búsqueda; cuadro «Mi conductor» (`myDriver`, definición parcial).
- **columnas**: «Operador» · «Indice» · «Número de solicitud» [num] · «Approval Code» [ids] · «Application Type» [atp] · «Application date» [tm ← `time`] · «Applicant» [anm] · «User/person in charge» [up] · «Reasons for using car» [rs] · «Approval Status» [st ← `stu`: 0 no aprobado, 2 error de aprobación, 99 aprobado final, otro = aprobado].
- **contadores**: `approvalCount{count1 (pendientes), count2 (completadas)}` (verificado: `approvalCount:null` sin datos).
- **acciones**: Ver detalle (`approvalInfo.html?id=&type=`), Aprobar (solo si `stu==0` y `row.uid == usuario actual`, `approvalInfo.html?id=&type=edit`; NO espejado → campos y endpoint de aprobar desconocidos), Exportar.
- **endpoints**: `StandardApprovalAction_loadApprovalInfos.action`, `StandardApprovalAction_excel.action`.

### 2.9 `AllotCar.html` — Programación del vehículo (`vehicle_scheduling`)
- **filtros**: período, departamento, tipo, estado (3 Todos, 0 Sin terminar, 1 Completado), búsqueda `serchIdno`; botones de acceso rápido «Sin despachar» / «Despachado».
- **columnas**: «Operador» · «Indice» · «N.º de despacho» [sn] · «Approval Code» [ids] · «Tipo de ruta» [wn] · «Solicitante» [anm] · «Responsable» [up] · «Hora de uso» [ut] · «Lugar de recogida» [rp] · «Inicio» [qd] · «Fin» [zd] · «Placa» [vn] · «Controlador» [dn] · «Hora de despacho» [sendTime ← `st`] · «Despachador» [sp] · «Unidad» [cn] · «Información adicional» [rk]; ocultas «Teléfono» [linkPhone] y «Departamento superior» [parentName].
- **acciones**: Crear despacho (`selectWaybillType.html` → `selectInfo.html?type=wayBills&singleSelect&selectAll&driveType=0|1&send=1`; NO espejados), Gestión de escalamiento (`selectInfoEx.html?type=assignUpgrade`), Ver (`DispatchCar.html?id=`), Completar (solo si `zt==0` y sin `isZSYSendCar`; exige teclear la palabra literal «dispatcher_operate_success» para confirmar → `StandardSendCarAction_changeStatus.action?id=`), Anular (teclear «void» → `changeStatus.action?type=1&id=`), Exportar.
- **endpoints**: `StandardSendCarAction_loadSendForm.action` (verificado vacío), `…_excel`, `…_changeStatus`.

### 2.10 `VehicleCard.html` — Tarjeta perforada del vehículo (`vehicle_card`)
- **propósito**: marcaciones («punch card») por vehículo; contenedor de dos pestañas (`pageTypeDetail`, `pageTypeSummary`) iframe a `vehicleCard_detail.html` / `vehicleCard_summary.html`. Solo con `objectType=1`.

### 2.11 `vehicleCard_detail.html` — Detalle
- **filtros**: período, vehículo (autocompletado + diálogo de selección múltiple `vehiIdnos`), `toMap`, empresa `selCompanyId`, `vehicleType`.
- **columnas**: «Indice» · «Approval Code» [rn] · «Placa» [vn] · «Controlador» [dr] · «N.º de despacho» [sn] · «Tiempo» [time] · «Tipo de misión» [type] · «Tipo de misión detallado» [ld] · «Posición de marcación» [startPosition] (clic → mapa con `sj,sw`).
- **endpoints**: `StandardTastReportAction_detail.action`, `StandardTastReportAction_detailExcel.action`.

### 2.12 `vehicleCard_summary.html` — Resumen
- **columnas**: «Indice» · «Approval Code» [rn] · «Placa» [vn] · «Controlador» [dr] · «Tipo de misión» [armType] · «Tipo detallado» [ld] · «Detalle de misión» [detailInfo] · «N.º total de marcaciones» [ct] · «Primera marcación» [stime] · «Última marcación» [etime] · «Posición primera marcación» [startPosition ← `sp`,`tjd`,`ep`] · «Posición última» [endPosition] (clic → mapa `sj,sw` / `ej,ew`; ordenables `StatusStart`/`StatusEnd`).
- **acciones**: botón «Informe de registro de viaje» (`zsy_trip_record_report`) = descarga modelo Excel `StandardEleCirAction_printExeclModel.action?beginTime&endTime&toMap`; exportar `StandardTastReportAction_summaryExcel.action?exportType&toMap&begintime&endtime…`.
- **endpoints**: `StandardTastReportAction_summary.action`, `…_summaryExcel`, `StandardEleCirAction_printExeclModel`.

---

## 3 · DirtTruckManagement (escombros) — CHINA-ESPECÍFICO

Menú (`getDirtTruckPage`, cifrado AES): dirtTruckBase, dirtTruckCity, dirtTruckOperation, dirtTruckTrips, dirtTruckViolation, EngineeringManagement, approvalManagement, regulatoryAuthoritiesManagement, blackVehicleListReport (ver 00-menu-servidor.txt, líneas 55-89). Permiso menú `dirtTruck` privi=55; habilita `enableDirtTruck` (+ `isMuck_` bit 12) y `isDirtTruckSiteConsumption` = 551. Páginas de diálogo referenciadas NO espejadas (404 de 488 bytes): `siteInfo.html`, `consumptionSiteInfo.html`, `MuckVehiCertificateInfo.html`, `muckCertificateInfo.html`, `project_filing_info.html`, `approval_details.html`, `approval_process_name.html`, `approval_process_node.html`, `RegulatoryAuthoritiesInfo.html`, `EvidenceManagement/new.html`, `RulesManagement/showPic.html`, `RulesManagement/addAreaOrLine.html`. Resultado: campos de los formularios de alta/edición desconocidos.

Catálogos (de `public.js`): «Categoría de baldío» (`wastelandCategory`): 1 limo · 2 basura de decoración secundaria · 3 basura de construcción · 4 despojo recargable · 5 arenisca · 6 barro · 7 mina de carbón · 8 suelo de montaña · 9 otro. Tipo de certificado (`type`): 0 permiso de transporte · 1 eliminación · 2 paso. Estados de proyecto (`approvalStatus`): 1 no informado · 2 en revisión · 3 rechazado · 4 revisión final aprobada. Función de departamento regulador (bits 0-4): Gestión de transporte del proyecto · Eliminación de residuos · Aprobación de rutas de ingeniería · Tiempo y velocidad · Aprobación final de Muck Office.

### 3.1 `MuckVehiCertificate/AllMuckVehiCertificateInfo.html` — Certificado de vehículo (`muck_vehi_certificate`)
- **filtros**: `startTime`/`endTime` (valida inicio>fin: `checkDate`), búsqueda por número, empresa (árbol, `companyId`).
- **columnas**: «Operador» · «Indice» · «Número» [code] · «Unidad constructora» [constructUnit] · «Unidad de construcción» [companyName] · «Nombre del proyecto» [projectName] · «Ruta de transporte» [transportRoute] · «Vehículos Nº» [vehicleNumber] · «Inicio» [startTime] · «Fin» [endTime].
- **acciones**: Agregar/Ver/Editar (diálogo `MuckVehiCertificateInfo.html?type=add|view|edit&id=`, no espejado), Eliminar por lote (`GET /muck_vehi_certificate/delete` data `ids`), Exportar (`/muck_vehi_certificate/export` por form con filtros), Descargar ZIP (`GET /muck_vehi_certificate/downloadZip?id=` → `{data: ruta}`; solo si empresa raíz/`quasiTransport==1` o `level==15`; gris si `vehicleNumber==0`), asociar vehículos (`OperationManagement/SelectInfo.html?type=bindTrainee…`).
- **endpoints**: `/muck_vehi_certificate/list` (flexigrid, GET falló en vivo: HTML), `/delete`, `/export`, `/downloadZip`, `StandardLoginAction_loadCompanyList.action` (árbol empresas; ver 24).
- **permisos**: sin privi propio; botón ZIP según empresa.

### 3.2 `muckCertificateManagement/muckCertificateManagement.html` — Certificados (`muck_certificate`)
- **filtros**: tipo (`type`: sin límite/0/1/2; sin selección = todos).
- **columnas**: «Indice» · «Operador» · «Tipo» [type] · «Inicio» [startTimeStr] · «Fin» [endTimeStr] · «Contenido» [content ← `transportCertificate` | `disposalCertificate` | `passCertificate` según `type`].
- **acciones**: Agregar/Ver/Editar (`muckCertificateInfo.html?type=add|edit&id=`), Eliminar y eliminar por lote (`{root}/CertificateController_delete.action?id=<id[,id…]>`, aviso `errSelectedRequired` si ninguna fila).
- **endpoints**: `CertificateController_listMuckCertificates.action` (verificado: `{result,pagination,infos}` vacío), `CertificateController_delete.action`.

### 3.3 `siteManagement/siteManagement.html` — Sitios de obra (Gestión del sitio)
- **filtros**: «Nombre del sitio / Dirección» (`name`).
- **columnas** (checkbox + edición en línea del nombre): «Operador» (detalle/editar/borrar) · «Indice» · «Id sitio» [id] (oculta) · «Nombre» [name] · «Abreviatura» [abbreviation] · «Dirección» [address] · «Hora inicio» [startTime] · «Hora fin» [endTime]. Sólo dígitos permitidos en la edición en línea del nombre (`inputValid`).
- **acciones**: Agregar (`siteInfo.html?type=add` 975×620), Ver/Editar, Eliminar, Eliminar por lote (`/site/delete?id=a,b,c`), edición en línea (`POST /site/autoSave` JSON `{…fila}` → `{result==0}`; en error `saveFailure`). El formulario enlaza un área del mapa (`mapMarkerId`, tipo marcador sitio); tras guardar `parent.loadDirtTruckMarkMap()`.
- **endpoints**: `/site/list` (name + flexigrid), `/site/delete`, `/site/autoSave`.

### 3.4 `consumptionSiteManagement/consumptionSiteManagement.html` — Sitios de consumo
- Igual a 3.3 con «Nombre del sitio de consumo» y `consumptionSiteInfo.html`. Endpoints: `consumptionSiteController_list.action` (verificado vacío con `sortParams:{}`), `consumptionSiteController_delete.action?id=` (individual y lote). `autoEditSave` vacío (sin edición en línea).

### 3.5 `project_filing.html` — Archivo de proyecto (Gestión de ingeniería)
- **filtros**: estado (`selectStatus` vacío/1/2/3/4), búsqueda `name`.
- **columnas**: «Operador» · «Indice» · «Nombre del proyecto» [projectName] · «Zona» [companyName] · «Número de solicitud» [oddNumbers] · «Estado de aprobación» [approvalStatus] (enlace a `approval_details.html?id=` salvo 1) · «Compañía de transporte» [transportUnitName] (enlace a `CompanyInfo.html?id=transportUnitId`) · «Fecha inicio envío» [shippingStartDate] · «Fecha fin envío» [shippingEndDate] · «Si es entre regiones» [whetherCrossEegion] · «Categoría baldío» [wastelandCategory] · «Personal informante» [reportingStaffName] · «Fecha del informe» [reportingDate].
- **acciones por estado**: 1 y 3 (no informado/rechazado): detalle, editar, enviar a aprobación, borrar; 2 (en revisión): detalle, retirar; 4: solo detalle. Alta `project_filing_info.html?type=add`; enviar a aprobación abre `StatisticalReports/selectInfo.html?type=approval&singleSelect=true&…&id=` (elige proceso `idno`) → `submitApproval?id&idno`; retirar (`withdrawFirm`) → `withdrawApproval?id`.
- **endpoints**: `StandardRegulatoryAuthoritiesAction_loadProjectFiling.action` (params `name,status`; verificado vacío), `…_excel.action?name&status`, `…_delProjectFiling?id`, `…_submitApproval?id&idno`, `…_withdrawApproval?id`.

### 3.6 `engineering_approval.html` — Aprobación de ingeniería
- Mismas columnas que 3.5; filtros `name`, `status` (vacío/2/4) y `companyId` (árbol `loadCompanyList`). Solo estado 2 con `row.auditPermissions==1` permite «Aprobación de ingeniería» (abre `project_filing_info.html?type=review`; decisión y endpoint de resolver en el diálogo no espejado). Exporta con `…_excel`.
- **endpoints**: `…_loadEngineeringApproval.action`, `…_loadCompanyList.action` (3 usos), `…_excel`.

### 3.7 `approval_process_management.html` — Gestión del proceso de aprobación
- **columnas**: «Indice» · «Nombre del proceso de aprobación» [name] · «Nodo de aprobación» [departmentId = lista separada por comas, se muestran numerados 1:…, 2:…] · «Operador» (añadir nodo, editar, borrar).
- **acciones**: Agregar (`approval_process_name.html`), Añadir nodo (`approval_process_node.html?id=&type=edit`), Editar nombre, Eliminar (`…_delApprovalProcess?id`).
- **endpoints**: `…_loadApprovalProcess.action` (filtro `name`; verificado vacío).

### 3.8 `OperationManagement/RegulatoryAuthorities.html` — Autoridades reguladoras
- **columnas**: «Operador» · «Indice» · «Nombre del departamento» [name] · «Tipo de función del departamento» [type = máscara de 5 bits → nombres separados por coma].
- **acciones**: Agregar/Ver/Editar (`RegulatoryAuthoritiesInfo.html?type=`), Eliminar (`…_delDepartmentInfo?id`). **endpoints**: `…_loadDepartmentInfo.action` (verificado vacío).

### 3.9 `blackVehicleAlarm.html` (menú «Informe de acuerdo de alarma en la lista negra», `swtichVehiNetInPage.html?objectType=blackVehicle`)
- **propósito**: detalle de alarmas de vehículos en lista negra con tramitación.
- **filtros**: período, vehículos (`queryIdnos`, `*` = todos) o conductores (`objectType`), tipo de alarma (árbol), nivel (`status`: 0 Todos, 1 Nivel uno, 2 Nivel dos), estado de tramitación (`handleStatus`), método (`handleWay`), búsqueda libre `queryTypeLike`/`queryValueLike`.
- **columnas**: «Indice» · «Operador» · «Adjuntos Nº.» [imgInfo] · «Placa» [vehiIdno] · «Controlador» [driverInfo] · «Empresa» [companyName] · «Color de Placa» [plateType] · «Tipo de Alarma» [armTypeStr] · «Nivel de alarma» [alramLeave] · «Fuente» [alarmSource] · «Inicio/Fin» [armTimeStart/armTimeEnd] · «Duración» [timeLength] · «Velocidad inicial/final» [startSpeed/endSpeed] · «Altura inicial/final» [startGaodu/endGaodu] · «Lat/Lon inicial/final» [startJingWei/endJingWei] · «Posición inicial/final» [startPosition/endPosition] · «Info de alarma» [armInfoDesc] · «Estado del informe» [picId] · «Estado» [handleStatus] · «Usuario» [handleuser] · «Contenido» [handleContent] · «Método de procesamiento» [handleWay] · «Tiempo de manejo» [handleTime] (+ ocultas guid, devIdno, bTimeStr, armType, recId, armDesc).
- **acciones**: Procesar (diálogo `StatisticalReports/processingReport.html?alarmId=` → `POST /report/StandardReportAlarmAction_rocessingReport.action`), procesar por lote (`EvidenceManagement/alarmHandleNew.html?isBatch=1&handle=` → `POST StandardPositionAction_saveAlarmHandle.action`), evidencia (`EvidenceManagement/new.html?guid&alarmType&armStartTime…`), reenviar instrucción 2/112 al gateway de almacenamiento (`getGateStoServer` → `postC(ip,port,'2/112',{DevIDNO,Guid,AlarmCode,jsession})`; código SBAC `SBAC=…` y alarmas continuas `guidB,guid` se normalizan), exportar Excel/CSV/PDF.
- **endpoints**: `POST /report/StandardReportAlarmSuBiao_detail.action` (params: `json`, `begintime`, `endtime`, `handleStatus`, `handleWay`, `status`, `type`, `excelType=1`, `isInt=1`, `objectType`, `toMap`, `selCompanyId`, `vehicleType`, `isNotCache=1`, `queryTypeLike`, `queryValueLike`, `isBlackVehicle=true`), export `…_detailExcel.action?pageType=3&isInt=1&objectType&excelType=6&exportType&…&isBlackVehicle=true&xzOrPage=1`, `StandardLoginAction_getGateStoServer.action`, `StandardReportAlarmAction_rocessingReport`, `StandardPositionAction_saveAlarmHandle`.
- **notas**: reutiliza el motor de alarma de seguridad activa (ver 24-reportes.md y 22 de alarmas) con el filtro `isBlackVehicle=true`.

### 3.10 `blackVehicleListReportEvidence.html` — Informe de evidencia de la lista negra
- **propósito**: galería de fotos/videos de alarmas de lista negra, carga infinita (layui flow) 10 por página, barra de progreso `cargados/total`.
- **filtros**: período, vehículo(s) `vehiIdnos` (`*`=todos), tipo de media `mediaType` (-1 Todos, 0 Fotos, 1 Video), tipo de alarma (árbol), búsqueda `queryTypeLike/queryValueLike`.
- **endpoint**: `GET /StandardReportMediaAction_performanceReportPhotoListSafe.action?byId=1&begintime&endtime&alarmType&toMap&mediaType&selCompanyId&status=0&queryTypeLike&queryValueLike&isBlackVehicle=true` + paginación (`pageRecords=10`); respuesta `{infos[], pagination{totalRecords,totalPages,currentPage,pageRecords}}`. Clic en imagen → `RulesManagement/showPic.html?imgId&totalRecords` / `EvidenceManagement/new.html`.

### 3.11 `StatisticalReports/muck_*` — Reportes de escombros (menú dirtTruckOperation/Trips/Violation)
Todos usan el contrato flexigrid + filtros comunes (`json`, `begintime`, `endtime`, `selCompanyId`, `vehicleType`, `toMap`); export `reportForm`.

| Pantalla | Endpoint (método) | Params extra | Columnas (etiqueta [campo]) |
|---|---|---|---|
| `muck_track` Detalle estado operativo | `StandardReportMuckAction_trackDetail.action?byId=1` (POST); export `…_gpstrackExcel` | `distance` (0, 0.01, 0.1, 0.5, 1, 3, 5 km), `vehiIdno` (un vehículo), `toMap`; gráfica `type=graphSpeed` con `pagin=''` | Placa [vehiIdno] · Color [plateType] · Empresa [companyName] · Tiempo [gpsTime] · Combustible (L) [youLiang] · Kilometraje [liCheng] · Posición [position] · Peso (t) [weight] · «Lift/Lay» [lift] · Abrir/Cerrar [cover] · % carga [loadPercent] · Sobrecarga [overLoad] · Velocidad [speed]. `isMuckTruck(extraFlag)` decide mostrar |
| `muck_overload_summary` | `StandardReportMuckAction_summary.action?byId=1`; `…_summaryExcel` | `armType=332` | Placa · Empresa [name] · Color · Inicio [beginTime] · Fin [endTime] · «Sobrecarga (plataforma)/Procesado» [countStr0] |
| `muck_overload_detail` | `StandardReportMuckAction_detail.action?byId=1`; `…_detailExcel` | `armType=332`, `handleStatus`, `handleWay` | Columnas de alarma estándar (placa, empresa, color, tipo, fuente, inicio, fin, duración, velocidades, posiciones, info, estado informe, estado, usuario, contenido, método, tiempo) |
| `muck_cover_summary` | `/report/StandardReportMuckAction_summary.action`; `…_summaryExcel` | `armType=333` | «Apertura ilegal del área (plataforma)/Procesado» [countStr0] |
| `muck_cover_detail` | `…_detail.action?byId=1`; `…_detailExcel` | `armType=333` | = overload_detail |
| `muck_lift_summary` | `/report/…_summary.action`; `…_summaryExcel` | `armType=348` | «Levantamiento ilegal regional (plataforma)/Procesado» [countStr0] |
| `muck_lift_detail` | `…_detail.action`; `…_detailExcel` | `armType=348` | = overload_detail |
| `muck_alarm_detail` | `POST /report/StandardReportAlarmAction_detail.action?byId=1`; procesar `…_rocessingReport`, `saveAlarmHandle` | tipos enfocados: 820-838, 448, 449, 817, 818, 819, 1240, 1241 | alarmas estándar |
| `muck_certificate_record` | `CertificateController_certificateDetail.action`; `CertificateController_exportExcel.action` | `type` (permiso/eliminación/paso), `status` (estado de emisión) | Placa [sendToVehicleIdno] · Dispositivo [deviceIdno] · Empresa [sendToVehicleCompany] · Tipo [type] · Estado [status] · Hora de emisión [sendTimeStr] · Hora de eliminación [deleteTimeStr] · Contenido [content] + columnas por tipo: permiso (Nombre del sitio [siteName_permit], Área de descarga [unloadArea], Ruta [routeDesc], N.º aprobación [approvalNumber], Proyecto [projectName_permit], Transporte [companyName_pass], N.º licencia [transportNumber], Vehículo [vehicleIdno]); eliminación (Proyecto [projectName], Sitio [siteName], Unidad constructora [buildUnit]/[constructionUnit], Transporte [companyName], Campo consumidor [fieldName], N.º emisión [emissionNumber]); paso (Ruta de transporte [mapMarkerName]). Se ocultan/muestran `th` por tipo |
| `construction_unearthed` Informe excavación del sitio | `/report/StandardUnearthedQuantityAction_constructionSummary.action?byId=1`; `…_constructionExcel` | `type` (diario/mensual `daily|monthly`), `construction` (sitios, multi), `toMap` (el fin de día se corre con `getNextDay()` en diario) | Sitio de construcción [loadPointName] · Fecha [date] · Desenterrado (t) [weight] · Volumen (m³) [squareVolume] · Viajes [trips] |
| `receiving_unearthed` Campo del consumidor | `StandardUnearthedQuantityAction_receiveSummary.action?byId=1`; `…_recevieExcel` | idem con campos consumidor | Campo consumidor [unLoadPointName] · Fecha · Colección (t) [weight] · m³ [squareVolume] · Viajes [trips] |
| `muckTruckReport/field_unearthed_volume_report` | `/constructionSiteController/sitefield/list`; export `/constructionSiteController/sitefield/export` (form) | `pageType` (resumen/detalle), `reportType=1`, `selCompanyId`, `vehicleType`; campo consumidor obligatorio (`Choose_consumer_field`) | Resumen: Campo consumidor [filedName] · Peso [weight]. Detalle: Placa [vn] · Empresa [cn] · Tipo vehículo [vehicleType] · Color [plateColor] · Hora carga [btimeStr] · Sitio [siteName] · Hora descarga [etimeStr] · Campo [filedName] · Peso [weight] · Duración [length] · Distancia km [mile] |
| `…/site_unearthed_volume_report` | igual | idem, sitio de obra (`Choose_site`) | «Peso de suelo desenterrado» [weight] por sitio + mismo detalle |

Estados/leyendas: estado de procesamiento y método (`handleStatus`, `handleWay`) por `getHandleWayArray()`; niveles `alarm_name_11111/22222`. `StatisticalReports/swtichVehiNetInPage.html?rtype=2&objectType=23` y `drivingBehavior_unknow.html?pageType=4` (viaje/estadística de viajes) son plantillas genéricas ya cubiertas en 24-reportes.md.

---

## 4 · SupervisionReportChengWei (control conjunto de red) — CHINA-ESPECÍFICO

Menú `supervisionReportChengWei` (00-menu líneas 241-251): 10 entradas; 8 plantillas html. Alarmas clave que cubre: 11 exceso de velocidad, 49 fatiga, 136 desplazamiento sin conexión (plataforma), 151 operación de madrugada, 306 fatiga (plataforma), 311 exceso por clase de vía, 314 exceso nocturno, 328 fuera de línea prolongado, 428 advertencia de velocidad, 429 advertencia de fatiga. Sin privi propio. Filtros base de todas: período (`getSelectTime(1)`, día), vehículos o empresa (`selCompanyId`, `selCompanyLeave`, `vehicleType`), `json` (requireParam).

### 4.1 `supervision_alarm.html?rtype=2&pageType=2|3|4` — Procesamiento de alarma clave (desplazamiento sin conexión / fatiga / madrugada)
- **propósito**: detalle y tramitación de alarmas de supervisión. `pageType`: 2 → tipos «136» (+1502-1506 si aplica); 3 → «49,429,306,1121,1109» (+1319-1323); 4 → «151» (+1334,1335,1336,1500,1501) (sin columna tipo de alarma); 5 (alarmEx) → «11,311,314,1333,1508,1514» (+1315-1318,1346); 6 → 1315-1318,1346; 7 → 1319-1323; 8 → 1121,1126,1127; 9 → 220,221; 10 → 231; 11 → 303; 13 → 2051-2066…; 14 → 1502-1506; 15 → 1334-1336,1500,1501; 16 → 1515-1517; 1 → lista configurable `getKeyAlarmConfigEx` (`info.dataValue`) + extras. Sin `pageType`: «428,11,49,429,151,306,311,314,136».
- **filtros**: período, tipo de alarma (árbol limitado a los de la página), duración mínima (`alarmLength`, segundos, 9 dígitos), % de exceso (`overspeedRatio`, solo páginas de velocidad), estado del informe (`reportStatus`: 5 Todos, 0 no informado, 2 procesado, 3 no procesado, 4 procesado a futuro; + estados Shanghai 809 si `isEnableShangHai809`), tramitación (`handleStatus`, `handleWay`), vehículo(s)/dispositivo, nivel.
- **columnas**: Operador · Placa [vehiName]/[vehiIdno] · Conductor [driverInfo] · Empresa [companyName] · Flota [fleetName] · Color [plateType] · Tipo [armTypeStr] (no en pageType 4) · Fuente [alarmSource] · Inicio [armTimeStart] · Fin [armTimeEnd]; velocidad: Vel. máx. [maxSpeed], Límite [overspeedLimit], % exceso [overspeedRatio] (5/6); Duración [timeLength]; Vel. inicial/final [startSpeed/endSpeed]; (1) velocidad registrador `startDriveRecorderSpeed/endDriveRecorderSpeed`; Kilometraje inicial/final/total [startLiCheng/endLiCheng/liCheng]; (7) velocidad media [avgSpeed]; Posición inicial/final; Info [armInfoDesc]; Estado del informe [picId]; Estado/Usuario/Contenido/Método/Tiempo de manejo.
- **endpoints**: `POST /report/StandardReportAlarmAction_detail.action?byId=1` (params `json, begintime, endtime, isKey, handleStatus, handleWay, reportStatus, objectType, type, status, alarmLengthValue, overspeedRatio, toMap, selCompanyId, vehicleType` y `ifSupervisionAlarm=1` solo para cuentas HengYeDaCheng); export `POST /report/StandardReportAlarmAction_detailExcelModel.action`; `GET /report/StandardReportAlarmAction_getKeyAlarmConfigEx.action`; escritura `…_rocessingReport`, `StandardPositionAction_saveAlarmHandle`.

### 4.2 `supervision_alarmEx.html?pageType=5` — Procesamiento de exceso de velocidad
- Misma lógica que 4.1 (mismo `supervision_alarm.js`, `pageType=5`), con filtros extra duración/ratio visibles.

### 4.3 `supervision_overSpeed_summary.html?rtype=2` — Resumen de exceso de velocidad del vehículo
- **filtros**: período, vehículo(s), duración mínima (`alarmLength`, s), % exceso (`overspeedRatio`).
- **columnas**: Indice · Placa [vehiIdno] · Empresa [companyName] · Color [plateColor] · «Alarma de exceso de velocidad» [alarm_11] · «Exceso nocturno» [alarm_314].
- **endpoints**: `POST /report/StandardSupervisionReportChengWeiAction_listDailySummaryAlarm2.action?type=2` (+ `json,begintime,endtime,alarmLengthValue,overspeedRatio,selCompanyId,vehicleType`); gráfica `…?type=2&ecahrt=1&alarmLengthValue=&overspeedRatio=` (ECharts); export `…_vehicleSpeedExcel`.
- **notas**: `alarmNumber` = cadena `"<tipo>_<n>,<tipo>_<n>"` que el cliente parsea (se reutiliza en 4.4-4.7).

### 4.4 `supervision_overSpeed_summary_company.html` — Resumen de exceso por empresa
- **columnas**: Indice · Empresa [companyName] · Total vehículos [totalVehicle] · por tipo 11 y 314: Número [alarm_N] · Duración [time_N] · «por coche» [range_N] (= n/total, 2 decimales, `NaN→0`). **endpoints**: `POST …_listDailySummaryAlarm.action?type=1` y gráfica `&ecahrt=1`; export `…_exportExcel.action?alarmTypes=11,314&objectType=2&exportType`.

### 4.5 `supervision_unonline.html` — Vehículos fuera de línea
- **filtros**: fecha (`selectdate`, máx. ayer), rango horario del último reporte (`lastbeginTime`/`lastendTime` HH:mm:ss), duración sin conexión mínima (`offLength`, s), vehículos, empresa (`selCompanyId`, `selCompanyLeave`).
- **columnas**: Indice · Placa [vehiIdno] · Empresa [companyName] · Color [plateColor] · Hora de inicio [beginTime] · Última vez [endTime] · Tiempo sin conexión [offTime] · Última ubicación [endPosition].
- **endpoints**: `POST /report/StandardSupervisionReportChengWeiAction_listVehicleUnonlineSummary.action` (params `json,begintime,lastbeginTime,lastendTime,offLength,selCompanyId,selCompanyLeave`; verificado: con parámetros mínimos devuelve `{result}`), export `…_exportExcel.action?objectType=5&exportType`.

### 4.6 `supervision_violation.html?rtype=2` — Resumen de infracciones por vehículo
- **filtros**: período, vehículo(s), tipos de alarma (árbol limitado a 11,49,136,151,306,311,314,328,428,429). **columnas**: Indice · Placa · Empresa · Color · por cada tipo: `alarm_N` y `time_N` (cantidad y duración). **endpoints**: `…_listDailySummaryAlarm.action?type=2`; export `…_exportExcel.action?alarmTypes=&objectType=3`.

### 4.7 `supervision_violation_company.html` — Resumen de infracciones por empresa
- Columnas: Empresa [companyName] · Total vehículos [totalVehicle] · por tipo (428,11,314,429,49,151,136): «Número» [alarm_N] y «por coche» [time_N = n/total]. Endpoint `…_listDailySummaryAlarm.action?type=1` (verificado vacío con `infos:[]`); export `objectType=4`.

### 4.8 «Procesamiento de alarma de clave» (`swtichVehiNetInPage.html?objectType=chengweiAlarm`)
- Plantilla genérica ya cubierta en 24-reportes.md. Sin plantilla propia.

---

## 5 · PoliceManagement — CHINA-ESPECÍFICO (variante «policía»)

### 5.1 `PoliceManagement.html` (contenedor)
- **propósito**: shell del módulo policía. Si `isPoliceStyle` usa el menú lateral nuevo (`LeftNav.urlTotalMap['info']`); si no, pestañas desde `StandardLoginAction_getPolicePage.action` → `{result, pages[...]}` (verificado: devuelve solo `{result}` en esta cuenta).
- **permisos**: `isPolice_` + bit 9; `isPoliceOperation` (versión general con gestión policial); con rol despachador `isPoliceOfficer`. Flags de terminología: la API abierta (`open/js/apiPage.js`, `this.police`) cambia «empresa»→«organización», añade `devType` de policía y `ptt` (intercom) y los métodos `getPoliceParamItems`, `getPoliceBackInfoItems`.

### 5.2 `visualizationScreen/visualizationScreen.html` — Pantalla de visualización (`lang.dataBigSrceen`)
- **propósito**: pantalla grande de monitoreo policial: mapa Baidu WebGL (`api.map.baidu.com`, + maptalks/ttxmap) en estilo `dark` (param `style`), paneles arrastrables y animados, video en vivo, control de personas y vehículos.
- **widgets**: cabecera (título/logo desde `information`, reloj, contadores animados En línea / Fuera de línea / Total `rollNum`); `left-top`: lista de alarmas (tipos `2` botón de emergencia, `211` fuera de área, `302` entrada/salida de área, `100/150` rostro, `144` matrícula, `130`); `left-middle`: distribución de alarmas (pie) con selector ayer/7 días; `right-top`: tendencia de en línea (línea); `right-middle` y `right-bottom` (AIControl): alertas de control de persona (foto, nombre, tipo, similitud, hora, tipo de alarma) y de vehículo (foto, vehículo, conductor, tipo, hora); barra de herramientas: selección de empresa, búsqueda de personal (`personSearchDialog`, tabla), organización, ajustes (checkbox por panel `showSetting`: alarmInfo, alarm_distribution, online_trends, face_control, vehiIdno_control); diálogos de video en tiempo real (voz/intercom, fluido/suave, pantalla completa, plugin `cmsv6flash`, `ttxvideo/downLoader.html`), detalle de alarma (genérico, identificación rostro, vehículo).
- **fuentes de datos / refresco**: `StandardLoginAction_information.action?byId=true&cAccount=` (título/logo); `StandardLoginAction_getUserVehicleExForIndex.action?companyId&toMap` (vehículos/grupos); `POST StandardPositionAction_statusEx.action?loadAll=1|''&toMap` cada 10 s (`flashStatusTimer`, primera vez `loadAll=1`); `POST /StandardPositionAction_alarm.action?isBigScreen=T&toMap` cada 10 s con `devIdnos=<en línea>,@@NOTIFY_EVENT@@` → `{alarmlist[],more}` (filtra tipos `[2,211,302,100,144,150,130]`); `POST /visualization/queryAlarmDistributedData` `{vids,type(1 ayer|7 días),selCompanyId}` → `data{2,211,302}`; `POST /visualization/queryOnlineThrend` `{vids,selCompanyId}` → `data{interValDate[],vehicleOnlineScale[{date,count}]}`; `POST /faceLibrary/queryList` → `infos[{id,type,...}]` (biblioteca de control, `ControlListType`); `POST /media/queryMeidaImg` `{guids[]}` (lotes, 1 s) → `data[{label,downloadUrl}]` (foto de la alarma); `StandardLoginAction_getLoginServer/getGateStoServer` (video/gateway); `StandardH5Action_getMapHttpsPort`; `MobileAction_imageName.action?FLENGTH&FOFFSET&FPATH&MTYPE=1&SAVENAME`; geocodificación Baidu (jsonp) con reintento de versión de clave (`status 240`).
- **mapa**: Baidu WebGL + mapv/maptalks (capas), también `ttxmap2.0`. Gráficas ECharts 5.3 (pie y línea).
- **notas**: no soporta IE; parámetros URL `userSession`, `account/password` (login directo por URL: riesgo de exposición de credenciales), `showProgress`, `cancelVideoClose`; cierra el video automáticamente por temporizador.

---

## 6 · HelpCenter — GENÉRICO / BAJA

### 6.1 `helpcenter.html` (shell, `/808gps/js/helpCenter.js`)
- **propósito**: portal de ayuda con 4 pestañas: Tutorial en video (defecto) · Documentación de ayuda (iframe `http://faq.cmsv8.com/web/#/3?page_id=275`) · HelpCenter inglés (`/5?page_id=1084`) · Gestión de usuarios (admin). Más pestañas previstas pero inexistentes en el espejo (404 de 488 bytes): `serverConfig`, `devCenter` (`?devId`), `xzCenter` (centro de descargas), `backManage`, `manufactorManagement`, `productClass`, `devManagement`. La raíz `/helpcenter.html` es un 404.
- **cabecera**: logo + título «CMSV6/CMSV9 Centro de ayuda», usuario, cerrar sesión (`/HelpCenter/logout`), menú rápido «Cambiar contraseña» (`OperationManagement/user_mpwd.html?super=0&helpCenter=1&id=`) y «Editar cuenta» (`HelpCenter/helpCenterUser/helpCenterUserInfo.html?type=edit&id=`; no espejado). Sesión: `StandardLoginAction_checkHelpCenterSession.action`; login propio `StandardLoginAction_loginHelpCenter.action` (+ captcha `/ttx/rand.action?d=` y `information.action?isLogin=1`); rol admin en `localStorage helpCenterIsAdmin` (0 admin, 1 normal).
- **modo público**: `videoTutorial.html?noLogin=1&nodeId=&videoId=` (solo lectura, enlaces compartibles).

### 6.2 `helpCenterVideo/videoTutorial.html` — Tutoriales en video
- **layout**: árbol de directorios (izquierda) + lista de videos del nodo (derecha, tarjetas paginadas `clientPagination`) + reproductor.
- **filtros**: búsqueda de contenido en árbol (`content`, Enter).
- **tarjeta de video**: `photo{id,pid,name,videoPath,vedioDuration,introduction,introductionType,userName,accNum,updateTime}`; acciones: reproducir (`../../../<videoPath>`), adjuntos (`appendix/videoAppendix.html?type=edit&id&noLogin`), editar (no `noLogin`), eliminar (solo admin).
- **acciones admin**: Agregar/Editar/Eliminar directorio (`videoDirectory.html?type=add|edit&id=`, no espejado; borrar con confirmación), Agregar/Editar video (`videoInfo.html?type=add|edit&id=`, subida de archivo; no espejado).
- **endpoints**: `GET /HelpCenter/loadAllDirectory`; `GET /HelpCenter/queryContentTree?content=`; `GET /HelpCenter/loadCatalogVideosById?nodeId=` (paginado: `pagination.pageRecords`, `infos[]`); `GET /HelpCenter/loadOneVideoInfoById?id=`; escrituras `POST /HelpCenter/delCatalogue?id=`, `POST /HelpCenter/delVideoInfo?id=`.
- **notas**: tabla alterna (`safeProductInfoTable`): Nombre [name] · Clasificación [classificationName] · Empresa [companyName] · Usuario [accountName] · Fecha [updateTime]; `level==3` se indenta. `helpCenterVideo.js` / `tree-list(.Ex).js` son lib de reproductor/árbol.

### 6.3 `helpCenterUser/helpCenterAllUserInfo.html` — Usuarios del centro de ayuda
- **filtros**: búsqueda por nombre; `isAdmin`; `id` (usuario actual).
- **columnas**: Operador · Indice · «Cuenta de ingreso» [account] · «Nombre de usuario» [userName] · «Tipo de usuario» [accountType: 0 administrador, otro usuario promedio] · «Estado» [useStatus: 0 deshabilitado, otro en uso].
- **acciones**: Crear usuario (`helpCenterUserInfo.html?type=add`), Cambiar contraseña (`OperationManagement/user_password.html?super&helpCenter=1&id=`; solo el propio usuario o admin), Editar, Deshabilitar/Habilitar (`GET /HelpCenter/disable` / `/dismiss_disable`, con confirmación; no sobre admin), Eliminar (`/HelpCenter/delUserInfo?id=`, no sobre admin).
- **endpoints**: `/HelpCenter/loadAllUserInfo` (flexigrid), `/disable`, `/dismiss_disable`, `/delUserInfo`.

---

## 7 · Pantallas grandes (bigScreen / zh-screen / wisdomMuck / SafeDashboard)

### 7.0 Infraestructura común (casi todas)
- Entrada: `index.html`/`home.js` abren `window.open('<pantalla>?userSession=<JSESSIONID>&lang=')`; en la pantalla `SessionLogin.directLogin` valida la sesión. Habilitación por permisos de §0 (`vType`: v0 corporativo, v2 escombros, v3 supervisión, v5 taxi 905).
- Reloj y clima: `weatherManager.js` (`cityjson` IP→ciudad), reloj `setTimeout 1 s`.
- Vehículos: `StandardLoginAction_getUserVehicleExForIndex.action?companyId&toMap` → `{result, groupVehicles{}, vehicles[{id,nm,pid,pnm,ic,dl[],pvg,pth}], infos[{id,name,parentId,level,companyId}], vehicleTemporaryGroups[]}` (verificado: 912 vehículos). Taxi: `…getUserVehicleExForIndexTaxi.action`.
- Estado en vivo: `POST StandardPositionAction_statusEx.action?geoaddress=1&loadAll=1&toMap` (`refeshStatusTime` 60 s; operate 5 min; police 10 s) → `{status[{id,ol,...}]}`.
- Alarmas en vivo: `POST StandardPositionAction_alarm.action?sign|isBigScreen=T|B|isScreen=T|isScreen2=T|isMuckSystem=T&toMap` cada 10 s (combinación 5 s) con `devIdnos=<todos>,@@NOTIFY_EVENT@@` → `{alarmlist[{type,time,guid,...}],more}`.
- Otros: `StandardLoginAction_loadIndexCommData.action?notFilterHtml=1` (datos comunes de inicio), `StandardLoginAction_loadCompanyList.action?team=1` (árbol de empresas para filtrar), `StandardLoginAction_getLoginServer.action`/`StandardServerAction_getServerByType.action?type=21` (servidor de video), `StandardH5Action_getMapHttpsPort.action`, `StandardLoginAction_information.action` (título/logo).
- Mapas: Baidu (`api.map.baidu.com` con `ak` incrustada en el html: ver riesgos), ECharts 5.3.2 (`echarts532-resource.js`) + `echarts-gl` (globo 3D `earth`), maptalks/ttxmap2.0, mapv. Auto-tooltip `echarts-auto-tooltip.js`.

### 7.1 `bigScreen/operateScreen/operateScreen.html` (+ `operateScreenNew.html`) — Pantalla de operación
- **widgets**: estado actual de vehículos (circulando, estacionado, fuera de línea 3/7/30 días, normal/deshabilitado/reparación/atrasos/nunca en línea, fuera de línea del día, 1-3, 4-5, 6-7 días, larga), operación (kilometraje de ayer y de 30 días), tendencia de vehículos en línea (7/30 días, línea), mapa de distribución (globo 3D/mapa), total de vehículos, alarmas de hoy/procesadas, en línea hoy/tiempo real/ayer, resumen de alarmas del día (tabla N.º, tipo, cantidad, procesadas; tipos 11,49,151,… con `dataIndex`), TOP10 kilometraje de ayer y TOP10 conducción de ayer (barras), selector de tipo de vehículo (`changeType` valor `Datas.currType` defecto 6; taxi/público/rural/chárter/personalizado/línea/mercancías peligrosas/regular), árbol de empresa.
- **fuentes**: `GET /screen/queryOperateScreen/{currType}` → `data{onlineCount,count1(3 d),count2(7 d),count3(30 d),onlineCondition[{gpsDate,count}],interValDate[],monitor{arm{N}Count,arm{N}HandleCount… N=1..},vehicleIds?…}` (verificado); `POST /screen/queryOperateScreenLicheng` `{vehicleIds}` → `data` (km 30 días); `GET /report/StandardReportAlarmSuBiao_getV6VehicleLichengTop.action?searchDays=0&status=0&isChangedVehicle=true` → `lichengTop[]`; `GET /report/StandardReportAlarmSuBiao_getV6VehicleWorkTimeTop.action?…` → conducción; `StandardUserAction_loadCountry.action`; más §7.0.
- **refresco**: datos `/screen` cada 3 min (`60000*3`), vehículos cada 10 min, estado cada 5 min, alarmas 10 s.
- **notas**: la versión «New» omite árbol de empresa/globo, usa solo `/screen/queryOperateScreen`, kilometraje/tiempos TOP10 y 4 gráficas. Permisos 170/bit 36 (2D) y 173/bit 38 (3D).

### 7.2 `bigScreen/safeScreen/safeScreen.html` (+ `safeScreenNew.html`) — Pantalla de seguridad (seguridad activa)
- **widgets**: análisis de seguridad activa de las dos semanas previas (barras comparativas `lastCompared[{rate,…}]`, top 7), ranking de vehículos con alarmas hoy TOP10, distribución de tipos de alarma de seguridad activa del día, tendencia de 7 días (`near7ListOf`), mapa de distribución, total de alarmas hoy, procesadas, no procesadas, vehículos de seguridad activa, en línea hoy, y evidencia de alarmas proactivas (4 reproductores de video `cmsv6flash1-4` + imágenes).
- **fuentes**: `GET|POST /screen/querySafeScreen/{0|1}` (1 = refresco: solo hoy) body `{vehicleIds}` → `data{interValDate[],lastCompared[],near7ListOf[],percent}`; `POST /screen/querySafeScreenEx` → `data{armTotal{<tipo>:[total,procesadas]},todayArmTotal[{vid,vehiIdno,count,date}],todayOnlineVehi[]}` (verificado: ~40 tipos, 724 vehículos en línea); `POST /media/queryMeidaImg` `{guids[]}` → fotos; `StandardServerAction_getServerByType.action?type=21` (video); §7.0.
- **refresco**: `/screen` cada 10 s (alarmas) y estado 60 s; con `timing` solo hoy.
- **notas**: `safeScreen.js` (1.3 KB) es solo bootstrap; lógica en `commonHandle.js` + `safeScreenNew.js`. Permisos 171/bit 37 (2D) y 174/bit 39 (3D).

### 7.3 `bigScreen/taxiAndRideHailingScreen/operationScreen.html` — Operación taxi / vehículo de alquiler
- **widgets**: totales (taxis: vehículos/conductores/en línea; alquiler: idem; empresas), distribución en tiempo real de vehículos (mapa: vacío/pesado/en servicio/interrumpido/vencido), ranking de conducción en vacío (Top5/Bottom5), distribución de evaluación de servicio (satisfecho/regular/disgusto/queja/sin evaluación; infracciones), ranking de horas de operación, tendencia de kilometraje (km, pasajero, vacío, factor de carga), tendencia de vehículos operando y de horas de operación; selector 1/7/30 días y tipo (0 = ambos, 4 taxi, 18 alquiler).
- **fuentes**: `POST /taxiAndRideHailingScreen/loadData` `{searchDays, vehicleType}` (dos llamadas si tipo 0: 4 y 18; caché en cliente) → `data{searchDays,vehicleType,operateNumberPerVehicle,mileagePerVehicle,serviceEvaluation,emptyDriverRankTop5/Bottom5,operationDurationRankTop5/Bottom5,interValDateStr,…}`; `StandardLoginAction_getUserVehicleExForIndexTaxi.action`, `StandardPositionAction_statusEx.action?geoaddress=1&toMap`.
- **refresco**: contadores de estado cada 3 min; estado 60 s. Permisos 176/bit 42, solo `vType=v5`.

### 7.4 `…/revenueScreen.html` — Ingresos taxi / alquiler
- **widgets**: resumen (kilometraje conducido, pedidos, empresas, km de pasajero, ingresos (10 000), conducción), distribución por rango de distancia (0-3, 3-5, 5-10, 10-20, >20 km), comparación ingresos noche blanca/turno diurno, tendencia de pedidos e ingresos, ranking de pedidos y de ingresos (Top5/Bottom5). Selector 1/7/30 días + tipo.
- **fuente**: `POST /taxiAndRideHailingScreen/loadRevenueData` `{searchDays, vehicleType}` → `data{companyTotal,drivingTotal,mileageTotal,orderTotal,passengerMileageTotal,revenueTotal,haulDistanceDistribution,ordersRankTop5/Bottom5,revenueRankTop5/Bottom5,…}`. Permisos 177/bit 43.

### 7.5 `bigScreen/combinationLargeScreen/index.html` — Pantalla combinada
- **propósito**: contenedor 2/4/6 bloques (`body_block_1..6`) con iframes de otras pantallas, selector «agregar pantalla» (opciones según permisos/vType): 1 zh-screen-3, 2 safeBigScreen, 3 `TaxiOperationDataAnalysis/index.html`, 4/5 taxi operación/ingresos, 6 supervisión, 7 `wisdomCarManagement/muck-screen.html`, 8 `direction-screen.html`, 9/10 operate (2D/3D), 11/12 safe (2D/3D), 13 `muckScreenNew/index.html`. Título desde cookie `maintitle`. Pantalla completa por bloque (reinicia el iframe al salir); `iframeSelfAdaption` escala el contenido (`transform: scale`).
- **fuentes**: solo `POST /808gps/StandardPositionAction_alarm.action?isBigScreen=B&toMap` cada 5 s (mantiene vivo el flujo de alarmas) y reloj 1 s. Permisos 178/bit 44.

### 7.6 `zh-screen/zh-screen.html` — Pantalla inteligente (v1)
- **widgets**: estado (circulando/estático/fuera de línea), riesgo actual conductor y vehículo (alto/medio/bajo), mensajes de alarma, resumen (total vehículos, conductores, kilometraje total de ayer y promedio), ranking de riesgo de vehículos y conductores (modales: nivel, placa, valor, empresa, conductor), mapa.
- **fuentes**: `POST /report/StandardZHScreenAction_loadInfo.action` `{toMap, alarmTypes (113,11,61), vehicleIds}` → `{drivers[], riskScoreList[], licheng{pageList[{liCheng}]}}` cada 5 min (`infoInterval`); `POST …loadDriverRiskScoreInfo.action` → `driverRiskList[]`; `POST …loadVehicleRiskScoreInfo.action` → vehículos; `statusEx`/`alarm?isScreen=T`/vehículos de §7.0 (alarmas 10 s). La raíz `/808gps/zh-screen.html` es 404.

### 7.7 `zh-screen/zh-screen-3.html` — Pantalla de nube inteligente (v3)
- **widgets**: estado y resumen (totales, kilometraje de hoy y promedio, vehículos fuera de provincia + tabla `outprivince` de provincias y detalle por placa/color/conductor/tiempo/posición), filtros por tipo de vehículo (1..10: todos, taxi, transporte público, rural, regular, chárter, personalizado, línea, mercancías peligrosas, carga, escombros), alarmas en lista (`alarm-list`, p. ej. fumar 622) con foto de evidencia, selector de empresa, ocultar contenido configurable por cuenta, mapa.
- **fuentes**: `statusEx?loadAll=1`, `alarm?isScreen2=T` (10 s), `getUserVehicleExForIndex?companyId`, `loadCompanyList?team=1`, `StandardServerAction_getWisdomScreenAlarmConfig.action?toMap` → `{names{},langNames{},info{dataValue}}` (tipos a mostrar; verificado), `StandardWisdomScreenConfigAction_getEntityByAccountId.action` → `info{accountId,hideContent}` (verificado), `POST /report/StandardReportAlarmSuBiao_alarmEvidence.action?guid&begintime…` → `images[{fsl}]`, `POST /808gps/SafeDashboardManagement/StandardReportAlarmSuBiao_getAlarmCountScreen.action` `{vehicleIds}` → `{alarm, order}`, `StandardServerAction_getServerByType?type=21`. Guardado de config: `StandardServerAction_saveWisdomScreenAlarmConfig.action` (no llamado en pantalla). Permisos: menú home.
- **notas**: tiempos 3 s/10 s; vistas por `vType`.

### 7.8 `zh-screen/supervision-screen.html` — Pantalla de supervisión (CHINA-ESPECÍFICO)
- **widgets**: totales (vehículos en red, en línea, alarmas clave hoy y procesadas, empresas, conductores, por clase: pasajeros/peligrosos/carga/otros), mapa regional con deslizamiento a subregión (`regionEx`, «volver»), alarmas por vehículo y tendencia, en línea regional, tendencia de tasa en línea, ranking de empresas y de vehículos por alarmas clave, estadísticas de alarmas por periodo (hoy/7/30 días), distribución de alarmas.
- **fuentes**: `POST /report/StandardZHScreenAction_loadSupervisionScreenInfo.action?regionEx=<código>` (`result==0`); `POST …loadSupervisionScreenDeviceDailyInfo.action` `{days: n-1}` → `{alarmNumDateMap, alarmCountMap}`; refresco 60 s. Requiere gestión de regiones (`isOpenRegion`, alerta `must_open_region`). Raíz `/808gps/supervision-screen.html` es 404. Permiso 167.

### 7.9 `zh-screen/epidemic/epidemic-screen.html` — Pantalla epidemia (CHINA-ESPECÍFICO, COVID)
- **widgets**: zonas de alto/mediano riesgo del país, datos de epidemia de hoy por región (nuevos confirmados/existentes), ranking de vehículos en zonas de riesgo, tendencia de entrada desde zonas afectadas (3/7/30 días), vehículos en zona de riesgo (alto/medio/bajo), proporción por nivel (pie), mapa Baidu.
- **fuentes**: `POST /epidemic/queryScreenData` → `data.riskArea`; `GET /epidemic/queryRegionalTrafficTrends/{días}` → `data{interValDate[],map{fecha:n}}` (verificado: 8 fechas); `StandardLoginAction_queryAllAreaEx.action`; alarmas 1430/1431 (plataforma); `/v1/query`, `/modules/list` (módulos externos). Refresco 10 s. Permiso 175/bit 40, `isEpidemicSupport` bit 41. BAJA/obsoleta.

### 7.10 `wisdomMuck/index.html` — Escombros inteligentes (Vue) — CHINA-ESPECÍFICO
- **widgets**: cabecera (empresas, vehículos totales, en línea, campos de consumo, sitios de obra), estados (consumo, obras, videos), mapa ECharts (`effectScatter` de sitios, flujo de tierra), alarmas clave por tipo, ranking de empresas, gráficas (pie), botones sitio/consumo; menú de navegación (`getNavPage?clientLogin=`): dashboard, centro de monitoreo, seguridad activa, aprobaciones, análisis de datos, gestión de plataforma.
- **fuentes**: `StandardTripDetailedAction_loadMuckScreenSystemInfo.action` → `{companyCount,totalVehi,onlineVehi,consumerCount,constructionSiteCount,videoNum,mapPoint{pointPos1..5{spot1,spot2}},keyAlarm{armCount11…},focusArmTypes,muckDatas[],descCompanyListTen}` (verificado, 57 KB con 0 `muckDatas`); `…loadMuckVehiStatus.action` → `{onlineVehi}`; `…loadDirectionScreenInfo.action?days=29` → `{fieldList[],siteList[{squareVolume…}],directionVos[],mapConsumerField{},mapConstructionSite{},fieldUnearthed,siteUnearthed,mapMarkerIds{}}` (verificado); `POST alarm?isMuckSystem=T&toMap=2` 10 s; `getUserVehicleExForIndex?companyId=null&toMap=2`; `getNavPage.action?clientLogin=`. `vType=v2`, `isLogin=1`.

### 7.11 Pantallas de escombros referenciadas (no incluidas en el alcance pero enlazadas por home/combinación)
- `wisdomCarManagement/muck-screen.html` (+`js/muck-screen.js`, permiso 168) y `direction-screen.html` (flujo de tierra, permiso 169) usan `loadMuckScreenInfo`, `loadMuckScreenSystemInfo`, `loadMuckVehiStatus`, `loadDirectionScreenInfo`, `loadAlarmNameData`. `wisdomCarManagement/muckScreenNew/index.html` añade `StandardZHScreenAction_loadMuckRegionMapInfo.action[?regionEx=]` y `/geo/…` (geojson).

### 7.12 `SafeDashboardManagement/` (las raíces `dataDashboard.html`, `dataSupervisionBoard.html`, `dataWisdomMuckBoard.html` son 404)
- `dataDashboard.html`: estado en línea de vehículos (pie), usuarios en línea, efectividad GPS, estadísticas en línea (semana/mes/trimestre/medio año/año). `GET /report/StandardReportAlarmSuBiao_getDataMainBoard.action` → `infos{count,date,vehiCount,devices,gpsError,onlineUsers,users}` (verificado); `…getChoiceVehiOnlineDate.action?day=`.
- `dataSupervisionBoard.html`: totales (vehículos en red, en línea, empresas, plataformas inferiores, alarmas clave), vehículos por región, clase (pasajeros/peligro/carga/otros), tasa en línea regional, alarmas por región, distribución (exceso, fatiga, madrugada, posición anormal), ranking de empresas. `GET /StandardApiAction_getSupervisionBoardData.action?searchDays=` (verificado: `{result,message}` sin datos) + `getKeyAlarmConfig.action`. Permiso 166 + rol 14.
- `dataWisdomMuckBoard.html`: totales + sitios de obra, campos de consumo, tendencia de viaje, ranking de sitios/campos desenterrados, vehículos pesados/vacíos/en línea/fuera de línea, viajes, peso transportado. `GET /StandardApiAction_getWisdomMuckBoardData.action?searchDays=`.
- `safeBigScreen.html` (pantalla de seguridad v6): `loadBigScreenInfo / loadBigScreenInfoEx / loadBigScreenInfoExx`, `StandardZHScreenAction_loadVehicleRiskScoreInfo`, alarmas `isBigScreen=B`. `SafeDashboard.js` (dashboard de seguridad): `getInstrumentPanel(+Alarm, AlarmHandleRate)`, `getVehicleArmTop`, `getDriverScoreTop`, `getCompanyArmTop`, `getV6BasicPanelData`, `getV6VehicleAlarmTop/LichengTop/WorkTimeTop`, `getBoardSummary`, `inspectSituation`, `StandardApiAction_getMileageOrderAndRevenueData`, `getMileageUtilizationData`, `getBaseData`. `TaxiOperationDataAnalysis/index.html`: `getBaseData`, `getMileageUtilizationData`.

---

## 8 · Tabla resumen de endpoints

Leyenda: L = lectura, E = escritura (no ejecutada), X = exportación; V = verificado en vivo (forma de respuesta); C = solo por código. Todos relativos a la raíz del servidor (`/808gps/` donde se indica).

| Endpoint | Tipo | Pantalla(s) | Params clave | Respuesta / verificación |
|---|---|---|---|---|
| `StandardEleCirAction_getWayBillPage` | L | waybill shell | — | `{result,pages[9]}` V |
| `StandardVehicleDynamicAction_getWayBillType` | L | waybill (varias) | `id` (companyId) | `{result,types[]}` V |
| `StandardVehicleDynamicAction_loadVehicleDynamic` / `_excel` | L / X | VehicleDynamic | filtros comunes | `{result,pagination,extra{executing,complete,unexecuted,timeOut,countPeople},infos}` V |
| `StandardWaybillAction_loadWayBills` / `_excel` / `_delWayBillInfo` | L / X / E | ApplyForUseCar | filtros comunes / `id` | flexigrid V |
| `StandardApprovalAction_loadApprovalInfos` / `_excel` | L / X | Examine | filtros comunes | `{infos,approvalCount{count1,count2}}` V |
| `StandardSendCarAction_loadSendForm` / `_excel` / `_changeStatus` | L / X / E | AllotCar | filtros / `id[,type=1]` | flexigrid V; changeStatus completa o anula (GET) |
| `StandardDepAction_loadDepartmentsCount` | L | 5 pantallas | — | `{comInfos,depInfos}` V |
| `StandardDepAction_loadUsersByCompany` | L | Department | `id,type` | flexigrid V |
| `StandardDepAction_move` / `_moveSelect` / `_removeSelect` / `_delete` | E | Department | `groupId`, body `depParentId`/`userIds`; `id` | C |
| `StandardEleCirAction_loadAllApprovalType` | L | approvalProcess(New) | `departmentId[,new=1]` | `{approvalInfo[]}` V |
| `StandardEleCirAction_loadAssignedApprovalUserInfo` / `StandardApprovalLeaveAction_loadAssignedApprovalUserInfo` | L | approvalProcess(New) | `departmentId,companyId,typeId,isApprovalProcess[,leaveId,grade]` | flexigrid C |
| `StandardApprovalLeaveAction_loadAllApprovalLeave` | L | approvalProcessNew | `approvalId` | `{approvalLeave,approvalLeave_}` C |
| `StandardEleCirAction_moveApprovalType`, `_moveIntoApproval`, `_removeIntoApproval`; `StandardApprovalLeaveAction_moveApprovalLeave`, `_moveIntoApproval`, `_removeIntoApproval` | E | approvalProcess(New) | `changeId,moveId` / `approvalTypeId,vehiGroupId,idnos,pushData[,grade,leaveId]` / `approvalId` | C |
| `StandardEleCirAction_loadAssignedDispatchUserInfo`, `_moveIntoDispatch`, `_removeIntoDispatch` | L / E / E | dispatchProcess | `departmentId,companyId,isDispatchProcess` / `idnos` | C |
| `StandardTastReportAction_summary` / `_summaryExcel` / `_detail` / `_detailExcel`, `StandardEleCirAction_printExeclModel` | L / X | VehicleCard | `beginTime,endTime,vehiIdnos,toMap,selCompanyId,vehicleType` | C |
| `StandardLoginAction_getDirtTruckPage` | L | DirtTruck shell | — | `{result,pages}` AES-ECB V |
| `StandardLoginAction_getPolicePage` | L | Police shell | — | `{result}` V |
| `CertificateController_listMuckCertificates` / `_delete` | L / E | muckCertificate | `type` | flexigrid V |
| `CertificateController_certificateDetail` / `_exportExcel` | L / X | muck_certificate_record | `type,status` | C |
| `/muck_vehi_certificate/list` / `delete` / `export` / `downloadZip` | L / E / X / L | MuckVehiCertificate | `startTime,endTime,companyId,code` / `ids` / `id` | C (GET devolvió HTML) |
| `/site/list` / `/site/delete` / `/site/autoSave` | L / E / E | siteManagement | `name` / `id` / JSON | C (GET devolvió HTML) |
| `consumptionSiteController_list` / `_delete` | L / E | consumptionSite | `name` / `id` | flexigrid V |
| `StandardRegulatoryAuthoritiesAction_loadProjectFiling` / `_loadEngineeringApproval` / `_loadApprovalProcess` / `_loadDepartmentInfo` / `_loadCompanyList` | L | project/engineering/approval/regulatory | `name,status[,companyId]` | flexigrid V |
| `StandardRegulatoryAuthoritiesAction_excel` | X | project_filing, engineering_approval | `name,status` | C |
| `StandardRegulatoryAuthoritiesAction_submitApproval` / `_withdrawApproval` / `_delProjectFiling` / `_delApprovalProcess` / `_delDepartmentInfo` | E | idem | `id[,idno]` | C |
| `StandardReportMuckAction_trackDetail` / `_gpstrackExcel` / `_summary` / `_summaryExcel` / `_detail` / `_detailExcel` | L / X | muck_* | `armType` 332/333/348, `distance`, `vehiIdno`… | C |
| `StandardUnearthedQuantityAction_constructionSummary` / `_constructionExcel` / `_receiveSummary` / `_recevieExcel` | L / X | construction/receiving_unearthed | `type,construction,toMap` | C |
| `/constructionSiteController/sitefield/list` / `export` | L / X | field/site_unearthed_volume | `pageType,reportType,selCompanyId,vehicleType,…` | C |
| `StandardReportAlarmSuBiao_detail` / `_detailExcel` | L / X | blackVehicleAlarm | ver §3.9 | C (motor común) |
| `StandardReportMediaAction_performanceReportPhotoListSafe` | L | blackVehicleListReportEvidence | `byId=1,begintime,endtime,alarmType,mediaType,…,isBlackVehicle=true` + paginación | C |
| `StandardReportAlarmAction_detail` / `_detailExcelModel` / `_getKeyAlarmConfigEx` | L / X / L | supervision_alarm, muck_alarm_detail | ver §4.1 | C |
| `StandardReportAlarmAction_rocessingReport`, `StandardPositionAction_saveAlarmHandle` | E | tramitación de alarmas (negra, muck, supervisión) | body de resultado | C |
| `StandardLoginAction_getGateStoServer` + gateway `2/112` | L / E | blackVehicleAlarm, police | — | C |
| `StandardSupervisionReportChengWeiAction_listDailySummaryAlarm` (`type=1|2`) / `_listDailySummaryAlarm2` / `_listVehicleUnonlineSummary` / `_exportExcel` / `_vehicleSpeedExcel` | L / X | ChengWei | `json,begintime,endtime,alarmLengthValue,overspeedRatio,offLength,lastbeginTime,lastendTime,selCompanyId,selCompanyLeave` | flexigrid V (type=1), resto C |
| `/HelpCenter/loadAllDirectory`, `queryContentTree`, `loadCatalogVideosById`, `loadOneVideoInfoById`, `loadAllUserInfo` | L | HelpCenter | ver §6 | C |
| `/HelpCenter/delCatalogue`, `delVideoInfo`, `delUserInfo`, `disable`, `dismiss_disable`, `logout` | E | HelpCenter | `id` | C |
| `StandardLoginAction_loginHelpCenter`, `_checkHelpCenterSession`, `/ttx/rand.action` | L / E | HelpCenter | credenciales + captcha | C |
| `StandardLoginAction_getUserVehicleExForIndex` (+`Taxi`) | L | todas las pantallas | `companyId,toMap` | `{groupVehicles,vehicles,infos,vehicleTemporaryGroups}` V |
| `StandardPositionAction_statusEx` / `_alarm` | L | todas las pantallas | `loadAll,geoaddress,toMap,isBigScreen…` body `devIdnos` | C (ver monitoreo) |
| `StandardLoginAction_loadIndexCommData`, `_loadCompanyList`, `_information`, `_getLoginServer`, `StandardServerAction_getServerByType`, `StandardH5Action_getMapHttpsPort`, `StandardUserAction_loadCountry`, `StandardLoginAction_queryAllAreaEx` | L | pantallas | varios | C |
| `/screen/queryOperateScreen/{tipo}` | L | operate | `tipo` 1-… | `{data{onlineCount,count1..3,onlineCondition,interValDate,monitor{arm{N}Count…}}}` V |
| `/screen/queryOperateScreenLicheng` | L | operate | `vehicleIds` | `data` km C |
| `/screen/querySafeScreen/{0|1}`, `/screen/querySafeScreenEx` | L | safe | `vehicleIds` | `data{armTotal,todayArmTotal,todayOnlineVehi}` V (Ex) |
| `StandardReportAlarmSuBiao_getV6VehicleLichengTop` / `…WorkTimeTop` (+ ~12 de SafeDashboard) | L | operate, safeBigScreen | `searchDays,status,isChangedVehicle` | C |
| `/taxiAndRideHailingScreen/loadData`, `/loadRevenueData` | L | taxi | `searchDays,vehicleType` | C (GET devolvió HTML) |
| `StandardZHScreenAction_loadInfo`, `_loadDriverRiskScoreInfo`, `_loadVehicleRiskScoreInfo`, `_loadSupervisionScreenInfo`, `_loadSupervisionScreenDeviceDailyInfo`, `_loadMuckRegionMapInfo` | L | zh-screen, supervisión, muck | `alarmTypes,vehicleIds,toMap,regionEx,days` | `{result}` V (sin parámetros) |
| `StandardServerAction_getWisdomScreenAlarmConfig` / `_saveWisdomScreenAlarmConfig`, `StandardWisdomScreenConfigAction_getEntityByAccountId` | L / E / L | zh-screen-3 | — | V (L) |
| `StandardReportAlarmSuBiao_alarmEvidence`, `…_getAlarmCountScreen` | L | zh-screen-3 | `guid,begintime` / `vehicleIds` | C |
| `StandardTripDetailedAction_loadMuckScreenSystemInfo`, `_loadMuckVehiStatus`, `_loadDirectionScreenInfo`, `_loadMuckScreenInfo` | L | wisdomMuck, muck screens | `days=29` | V |
| `/epidemic/queryScreenData`, `/epidemic/queryRegionalTrafficTrends/{n}` | L | epidemic | `n` días | V (trends) |
| `/visualization/queryAlarmDistributedData`, `/visualization/queryOnlineThrend`, `/faceLibrary/queryList`, `/media/queryMeidaImg` | L | police, safe | `vids,type,selCompanyId` / `guids[]` | C |
| `StandardApiAction_getSupervisionBoardData`, `_getWisdomMuckBoardData`, `StandardReportAlarmSuBiao_getDataMainBoard` | L | boards | `searchDays` | V |

## 9 · Riesgos y huecos

1. Diálogos NO espejados (404 de 488 B): waybill `select.html`, `applyForm.html`, `approvalInfo.html`, `DispatchCar.html`, `selectInfo.html`, `selectInfoEx.html`, `selectWaybillType.html`, `department_info.html`, `approvalType_add.html`, `approvalLeave_add.html`, `pushInformation(New).html`; DirtTruck (lista en §3); HelpCenter (`videoInfo`, `videoDirectory`, `videoAppendix`, `helpCenterUserInfo`, y las 7 pestañas). Faltan por tanto: campos y validaciones de TODAS las altas/ediciones (solicitud de vehículo, alta de despacho, aprobar/rechazar, departamento, tipos y niveles de aprobación, proyecto, sitios, certificados, usuarios/videos de ayuda) y los endpoints de alta/edición/aprobación (probablemente `…_add/_save/_update/_approve`). Habría que recopilarlos con capturas de red del servidor real antes de clonar.
2. La cuenta de prueba no tiene datos de hoja de ruta/escombros/supervisión: los campos de fila salen del código (`fillCellInfo`); falta confirmar tipos y nulabilidad con datos reales.
3. Escrituras por GET (`changeStatus`, `moveInto*`, `del*`, `/site/delete`, `/HelpCenter/disable`): vulnerables a CSRF y a prefetch; en el clon exigir verbo no seguro, token y registro de auditoría. `changeStatus` sirve para completar Y anular (`type=1`), con confirmación solo en cliente (teclear texto): validar en servidor.
4. Autorización en cliente: `isZSY*` sólo oculta botones; el servidor debe aplicar los privi 665-668 y la pertenencia a departamento/empresa (`companyId[-departmentId]`) en cada endpoint. `Examine` expone «Aprobar» sólo si `row.uid == usuario`: verificar en servidor.
5. Pantallas grandes: `userSession` y hasta `account`/`password` viajan en la URL (police) → fugas por historial/referer; la clave de mapa Baidu (`ak`) está incrustada en el html; alarmas sin paginación (`more`) con polling de 10 s por pantalla × N pantallas (combinación abre 6 iframes) → carga; `statusEx loadAll=1` baja todas las posiciones.
6. Rendimiento: `VehicleDynamic` recarga toda la consulta cada 30-300 s y geocodifica en cliente; `safeScreen` envía `vehicleIds` completos en body (miles); `operate/safe` calculan agregados por vehículo en servidor sin caché visible; `/taxiAndRideHailingScreen/*` cachea en cliente por día/tipo.
7. Cifrado: `getDirtTruckPage` cifra el menú con clave AES-ECB pública en el cliente (`ttx123456Aes1234`): ofuscación, no seguridad. ECB sin IV.
8. Flujos propietarios sin equivalente: protocolo 809 (`isEnableShangHai809`, estados 809, nivel de alarma Xinjiang), supervisión ChengWei, escombros, policía (control facial `faceLibrary`), epidemia: decidir si se omiten (recomendado: BAJA) o se abstraen como «alarma clave por plataforma superior».
9. Variantes duplicadas: `approvalProcess` vs `approvalProcessNew`; `operateScreen` vs `operateScreenNew`; `safeScreen` vs `safeScreenNew` (y 3D con globo); la versión «New» omite funciones. Clonar solo la nueva y migrar la antigua como configuración.
10. i18n: muchas claves sin traducción en `lang_es.js` (marcadas `«~»` = inglés, `«?»` = vacío): hay que traducir al menos waybill (aprobación, despacho), escombros y pantallas antes de exponerlas.
11. Dependencias externas: documentación en `faq.cmsv8.com` (HTTP, sin TLS), geocodificación Baidu jsonp, plugin flash/`cmsv6flash` para video en vivo de la pantalla policial y de seguridad (obsoleto).
12. `HelpCenter` tiene login, roles y almacenamiento de videos propios (`/HelpCenter/*`, `localStorage helpCenterIsAdmin`): la marca de admin en cliente no es un control de acceso; si se clona, reutilizar auth de Brontobyte.
13. Hoja de ruta (`isZSYRoadList`) solo activa con `vType=v0` y bit 16: es un módulo opcional por cuenta; el clon debe ser un módulo activable, no menú fijo.
14. No verificado en vivo (por exigir POST con body o por devolver HTML en GET): `/site/*`, `/muck_vehi_certificate/*`, `/HelpCenter/*`, `/faceLibrary`, `/visualization/*`, `/epidemic/queryScreenData`, `/taxiAndRideHailingScreen/*`, `/screen/querySafeScreen/*`, `StandardUnearthedQuantityAction_*`, `StandardReportMuckAction_*`, `StandardTastReportAction_*`, `StandardSendCarAction_*` (con filtros reales).
