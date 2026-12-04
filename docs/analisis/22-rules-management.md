# 22 · CMSV6 RulesManagement (Gestión de reglas) — análisis para clonado

Fuente: `.analysis/mirror/808gps/RulesManagement` (21 html, 17 js) + estáticos del servidor no incluidos en el espejo (`RuleMaintain.html/js`, `nav/js/main.js`, 45 pares `<Tipo>.html/.js` de reglas, `AreaInfo`, `mapFenceInfo`, `SelectInfo`, `paramTaskInfoNew`, `remoteUpgradeTaskInfoNew`, `manageOmTasksInfo`; descargados solo por GET estático). Etiquetas: `lang_es.js` (`en:` = clave sin traducción al español, texto inglés). Sin escrituras en el servidor. Lecturas vivas confirmadas: `getRuleCustomizeConfig`, `loadVehicleRules` (vacío), `loadCustomizeVehicleRules` (vacío), `loadUpgrades` (vacío), `markerLists`.
Marcadores: **CHINA-ESPECÍFICO** · **PRIORIDAD ALTA/MEDIA/BAJA** (producto fuera de China).

## 0. Mapa del módulo

Menú servidor: `guize | RulesManagement/RulesManagement.html | privi=5`. `RulesManagement.html` es solo un contenedor: `RulesManagement.js` construye pestañas con `NavRule.getNav()` (`js/nav-data/nav-rule.js`) y carga cada una en el iframe `#rightPanel` (`RulesManagement/<name>.html?ctype=`). Soporta `showPageSubName` y filtrado por "grupo de menú personalizado" (`CustomMenuGroupHandler.filterPageByGuize`).

| # | Pestaña (lang es) | name / html | Condición de visibilidad | Prioridad |
|---|---|---|---|---|
| 1 | Mantenimiento de reglas | `RuleMaintain` (→ `RuleMaintain_old.html` por tipo) | `ruleShow.dataValue != -2` (config servidor) | ALTA |
| 2 | Asignar regla - Por vehículo | `AssignMaintain` | ruleShow | ALTA |
| 3 | Gestión de reglas de vehículos | `VehicleRuleManagement` | ruleShow | ALTA |
| 4 | Automatic upgrade task (en) | `AutoUpgradeSuBiao` | no policía + permiso 684 | MEDIA (ver §6) |
| 5 | Param Task Configuration (en) | `paramTask` | no policía + permiso 683 | MEDIA |
| 6 | Param Task RPT (en) | `paramTaskLog` | permiso 683 | MEDIA |
| 7 | Remote Upgrade Task (en) | `remoteUpgradeTask` | permiso 685 | MEDIA |
| 8 | Remote Upgrade Rpt (en) | `remoteUpgradeLog` | permiso 685 | MEDIA |
| 9 | Manage OM tasks (en) | `manageOmTasksRule` | permiso 686 y `vType==="v8"` | BAJA |
| 10 | Regla de búsqueda | `InspectMaintain` | `isHaiJu()` (rol 18 + checkRule) y admin | CHINA-ESPECÍFICO · BAJA |
| 11 | Actualización automática | `AutoUpgrade` | (siempre en código; `isRuleAutomaticUpgrade`=682) | MEDIA |
| 12 | Regla de búsqueda (verificación 809) | `CheckPostRules` | `enableCityPlatform` + permiso 650 | CHINA-ESPECÍFICO · BAJA |
| 13 | Regla de mensajes | `MessageRules` | `enableCityPlatform` + permiso 690 | CHINA-ESPECÍFICO · BAJA |

`showPic.html` (visor de foto de alarma con mapa, anotación) es utilitario (§7). En modo "policía" (`isPolice()`) el módulo se reduce: se ocultan categorías de reglas y las pestañas 4-9 (se renombran clases de pestañas 3/2).

Permisos (`userRole.js`): `isCanAddRule`=privi 677 (botón Agregar), `isEnableRuleBindCompany`=rol 27 (asignar regla a empresa), `isMatchingVehiclesAndGlobalSharing` (muestra "Coincidir con todos los vehículos" y "Participación global"), `isOpenFenceLine`=rol 31, `isEpidemicSupport`=rol 41, `isEnableXinjiang809LevelAlarm`=rol 45, `isEnableChuanBiao`, `isZSYRoadList`, `isHaveRole(4)`, `isEnableRole(29)`, cookie `enableNetworkControlAlarmReportBlackLabel`. Editar/borrar solo se condicionan por visibilidad de la pestaña (no hay privi propio en cliente → validar en servidor).

Convenciones técnicas: peticiones `GET`/`POST` form a `*.action` (Struts), respuesta JSON `{result:0,...}`; `result!=0` → diálogo de error (`resultTip`/`message`). Cifrado: algunas respuestas/endpoints pueden venir cifrados AES-ECB, clave `ttx123456Aes1234` (no observado en las lecturas hechas). Paginado estándar flexigrid: `pagination{currentPage,totalPages,pageRecords,totalRecords,startRecord,endRecord,hasNextPage,...}` + `infos[]`, `rp=15`. Tablas "ops" (`/paramTaskController/*`, `/remoteUpgrade*Controller/*`, `/maintenance/*`) usan `jsonPostEx` (form `pagin`+`json` URL-encoded), responden 405 a GET (existen, solo POST; no probadas).

## 1. Estructura común de una regla (modelo de datos)

Todas las reglas de la lista "Mantenimiento de reglas" son filas de una misma entidad enviada a `StandardVehicleRuleAction_mergeVehicleRule.action` (POST):

`id?` · `name` · `type` (entero §3) · `param` (CSV posicional, §1.2) · `text` (voz de alarma; en varios tipos varias voces separadas por `;`) · `armType` · `matchAllVehi` 0/1 · `globalShare` 0/1 · `markId`/`areaType`/`parentId` (zona §5) · `beginTime`/`endTime` (segundos desde 00:00; `end+86400` si cruza medianoche; `endTime==0` → error "La hora de finalización no puede ser cero") · `notifyVehicleContact` (bit0 SMS, bit1 voz) · `repeatReminder` (segundos = minutos×60) · `alarmInterval` (solo 5) · `selatp` (tipos de alarma, 13/34/…).

### 1.1 Bloques de formulario comunes (`common.js`/`RuleCommon.js`)
- **Nombre de la regla** · input 40 · obligatorio ("¡El nombre de la regla no puede estar vacío!").
- **Intervalo de tiempo** (beginTime–endTime) · `HH:mm:ss` readonly (WdatePicker) · default 00:00:00–23:59:59.
- **Guardar imágenes** `camera` radio sí/no (default no) + `cameraWebcam` 16 checkboxes CH1–16 + "Seleccionar todo". Si sí y ninguno → "Seleccione una cámara web con fotos".
- **Tiempo de grabación** `video` input(4) segundos, 0–1800 (default 0; vacío→0) + `videoWebcam` 16 checkboxes. Si video>0 y ninguno marcado → error; >1800 → "tiempo de video no puede ser mayor".
- **Teléfono (SMS)** textarea 250, números separados por `;` (isNaN → "número de teléfono no válido"); **Correo** textarea 250, `;`, regex email; **Notificación por teléfono (voz)** textarea (`phoneMessage`, `;`) + `voiceTemplateID` input; checkboxes "notificar contacto del vehículo" (SMS bit0 / voz bit1).
- **Voz de advertencia** `voice` textarea 250 → `text`.
- **Repetir recordatorio** `repeatReminder` input(2) minutos, 0–30, default 0 → ×60 s.
- **Coincidir con todos los vehículos** `matchAll` radio 0/1 y **Participación global** `globalShare` radio 0/1 (ocultos si `!isMatchingVehiclesAndGlobalSharing`; una regla `matchAll` evalúa todos, los vehículos asignados NO se juzgan aparte).
- **Reportar 809 Xinjiang** `xinjiang809level` radio 0 plataforma de ciudad / 1 región autónoma — solo con rol 45 · CHINA-ESPECÍFICO.
- Compatibilidad: máscaras de canal legacy de 8 o índice 0–11 se convierten a 16 bits (`compatibleOldChn`).

### 1.2 Serialización de `param` (`ajaxSaveRule`)
`param = [prefijo_tipo + ","] + camera , cameraWebcam(16 bits "0101…") , video , videoWebcam(16 bits) , phone[|phoneVoice|voiceTemplateID] , mail [, ioStatus (tipos 2,3,50)] [, paramTail]`
- Tipos "sin prefijo": índices fijos 0=camera,1=cams,2=video,3=vidcams,4=phone(|voz|tpl),5=mail,**6..=tail** (p. ej. tipo 42 `param[6]`=minutos).
- Tipos con prefijo propio (1,4,5,7,11,14,15,16,17,22,36…): ver §3.
- Tipos "ligeros" (23,24,26,30*,32,44,38,51,54,25…) tienen `ajaxSaveRule` propio sin bloques media/phone.
- Riesgo: formato posicional frágil; el servidor no valida (el cliente valida). Clonar con esquema JSON y serializar al formato legacy solo si se requiere compatibilidad con el servidor existente.

## 2. Pantalla: Mantenimiento de reglas (`RuleMaintain.html` + `nav/js/main.js` + `RuleMaintain_old.html`)

**Propósito**: árbol izquierdo de categorías/tipos de regla (con buscador) + lista CRUD de reglas del tipo seleccionado en iframe.
**Árbol** (`getRuleGroup()` en `js/public.js`; se filtra por `getRuleCustomizeConfig?type=1` → `info.dataValue` "-1"=todas, o CSV de ids permitidos). Categorías (id negativo) → tipos (§3). Buscador `ruleType` filtra por nombre. Botón de ayuda abre `RulesManagement/preview/rule_doc_<lang>.html`.
**Filtros** (`RuleMaintain_old`): buscador "Nombre de la regla/Nombre de la empresa" → param `name`; combo "Tipo de alarma" `armType` (solo en `alarmMotion`); botón "Todas las reglas" (reset).
**Botones**: Todas las reglas · Agregar (privi 677) · Borrar Lote · Asignación por lotes (oculto en 28/29/52). Texto guía: "Reglas de uso: 1. Agregar 2. Condiciones 3. Autorizar vehículo 4. Si la regla coincide con todos los vehículos, el asignado no se juzga".
**Tabla** (`ruleTable`, checkbox, rp=15): columnas comunes: Operador · Índice · Nombre de la regla (`name`) · Empresa (`company.name`; nivel 2 muestra la empresa padre) + columnas específicas del tipo (`<tab>_<campo>` calculadas desde `param`, ver §3) + Intervalo de tiempo (`beginTime/endTime`; si `end>=86400` añade marca "día siguiente") + Repetir recordatorio (`repeatReminder/60`) + Voz de advertencia (`text`) + Coincidir con todos (`matchAllVehi`) + Participación global (`globalShare`) + Actualizar hora (`updateTime`).
**Acciones por fila**: Asignar a empresa (rol 27; no en 28/29/nonKey) · Asignar a vehículo (diálogo §4) · Detalle (`type=` vista) · Editar · Borrar (confirmación "No es posible restaurar…"). Reglas `linerangelimit` legacy (param sin `N`) bloquean asignar/ver/editar ("elimínela y cree una nueva").
**Diálogos Agregar/Ver/Editar**: iframe `RulesManagement/<Tipo>.html?ruleType=<id>&id=&type=add|edit|view` (tamaño por tipo, 400×666 por defecto; 700 con zonas). Carga en edición: `StandardVehicleRuleAction_findVehicleRule.action?id=` → `{rule:{...}}`.
**Endpoints**:
- `GET StandardVehicleRuleAction_loadVehicleRules.action?type=1&ruleType=<tab>&page&rp[&name&armType]` (tab = string, p. ej. `fatigue`; el entero devuelve `result:217`) → `{pagination,infos[]}`. Verificado: respuesta vacía (`totalRecords:0`) en el tenant de prueba.
- `GET findVehicleRule.action?id=` · `POST mergeVehicleRule.action` · `GET delVehicleRule.action?id=` · `GET batchDelVehicleRule.action?ids=`.
- Zonas: `StandardLoginAction_markerLists/allMarkerLists`, `StandardVehicleRuleAction_getMapFenceRules.action?ruleType=forbidInto,forbidOut[&isAll=1]`, `listMark`.
**Carga previa**: para tipos con zona (areaSpeed, linerangelimit, parkingTooLong, forbidInto/Out, lineOffset, gather/hotArea/nonKey, alarmMask, crossRegional, wayPoint, illegalBoardingAlighting, comingEpidemic, roadGrade, collision) espera `mapMarkManager.getMapmarkers()`.
**Notas**: respuesta de fila (inferida del código, sin datos reales para confirmar): `{id,name,type,param,text,armType,matchAllVehi,globalShare,beginTime,endTime,repeatReminder,notifyVehicleContact,updateTime,company{id,name,level,parentId},markId,areaName,areaType}`. Estas columnas dependen de `RuleCommon.analyzeParameter` (3 300 líneas de parseo posicional).

## 3. Catálogo de tipos de regla (id → tab → html)

Todos los formularios incluyen el bloque §1.1 salvo que se indique "ligero". Rangos de la UI (no del servidor). `*`=obligatorio.

### Categoría Conducción fatigada (alarm_name_49)
- **1 fatigue** `FatigueInfo` — PRIORIDAD ALTA. Campos: Tiempo de viaje `travelTime` min input(3) *, default 240 · Tiempo de descanso `restTime` min input(3) *, ≠0, default 20 · Velocidad mínima `minSpeed` km/h input(3) *, default 0 · Estado ACC `idling` radio 0 todos/1 ACC on/2 ACC off → `armType` · Estadísticas tiempo de viaje `driverWork` 0/1 · Estadísticas descanso `driverRest` 0/1 · Tarjeta de conductor `driverSign` 0/1 · Tipo `warningAlarm` 0 alarma/1 alerta temprana (1 oculta nivel) · Alarma por niveles `levelAlarm` 0/1 → `levelOne..Five` min input(3) * si sí · `doubled4Night` 0/1 → Noche `nightBeginTime–nightEndTime` (end 0 con doble → error) · `daytime_night` 0 no agregar/1 fatiga diurna/2 nocturna · Repetir ≤30 · voz · matchAll · globalShare · 809.
  `param`=`travel*60,rest*60,minSpeed,<media…>,driverWork,driverRest,driverSign,warningAlarm,repeat*60,levelAlarm,l1|l2|l3|l4|l5,doubled4Night,nightBegin|nightEnd(seg),daytime_night,xinjiang809`.
  Columnas lista: `fatigue_travelTime/restTime/minSpeed/idling/driverWork/driverRest/driverSign/warningAlarm/levelAlarm/levelOne..Five/repeatReminder/doubled4Night`, `ruleTimeRange`, `text`, `matchAllVehi`.
- **41 fatigueSingle** (`overspeedInfo?ruleType=41`) — ALTA: duración infracción leve/general/grave `durationTimeLow/Normal/Hight` min (>0, ≤60; defaults 10/20/30) + 3 voces (`text` = leve;general;grave). `param`=`low,normal,high`.
- **42 vehicleRunningTimeout** `vehicleOvertimeDriving` — MEDIA: `drivingTime` min input(4) *, 1–1440, default 480; `param`=media… + `,drivingTime` (índice 6).

### Categoría Límite de velocidad (rule_class_speed_limit)
- **4 areaSpeed** (`AreaRuleInfo`) — ALTA: Zona (§5 selector `radioArea` 1 personalizada / 2 administrativa provincia→ciudad→distrito) * · `maxSpeed`,`minSpeed` km/h * (no ambos 0; min≤max) · `lastTime` s 0–600 default 0 · Prioridad `priority` 1 alta/2 media/3 baja (default 1) · `issueMaxSpeed` radio (enviar límite al vehículo) · `basicSpeeLimit` km/h * default 80 · `warningAlarm` + `earlyWarnPercent` 1–100 default 1 · voz y `Warning_voice` (`text`=voz;voz alerta). `param`=`markId,max,min,,<media…>,lastTime,priority,issueMax,basic,warning,pct`.
- **11 linerangelimit** `LineRangeLimitInfo` — ALTA: Línea (marca tipo línea) * · Tabla de secciones (≥1): posición inicial, final, vel. mínima, máxima, radio · `lastTime` s 0–600 · Prioridad · `downVehicle` 0/1 (enviar velocidad al vehículo) · warning/percent 1–100. `param`=`N<markId>,ini|fin|min|max|radio)…` + media + tail `lastTime,priority,downVehicle,warning,pct`. Reglas legacy sin `N` no editables.
- **14 roadGrade** `RoadGradeInfo` (si rol 4) — MEDIA/CHINA-ESPECÍFICO (niveles de carretera chinos): velocidades `highway,cityhighway,state,provincial,county,township,other,nine` km/h * (8 clases) · `lastTime` s * · warning + `earlyWarnPercent` 1–100 · `warningInterval` s * · Áreas protegidas (zonas) · 9 flags `alarmReminder1..9`+voz c/u · proveedor de mapa de vías `roadServiceType` (0 por defecto,1 Barra de mapa,2 Careland,3 Autonavi,4 4D,5 Baidu,6 Alibaba). `param`=`h,ch,st,pr,co,tw,ot,ni,lastTime|warn,pct,interval,regiones("-"),maskAlarmReminder,roadSvc`; `text`=voz;warn;v2..v9.
- **5 periodSpeed** `PeriodSpeedInfo` — ALTA: Tipo de regla `ruleType` 0 exceso por horario/1 exceso nocturno/2 operación madrugada (plataforma)/3 no circular de noche · Tipo límite `limitType` 0 fijo/1 % info vehículo/2 % reporte dispositivo/3 límite por nivel de vía/4 % por nivel de vía · `maxSpeed`*,`minSpeed` km/h (default 5/0, min≤max) · `timeLast` s ≤6000 · `speedPercentage` ≤100 · `alarm_interval` min ≤120 · niveles `levelAlarm` + `levelRate_0..4` % y `levelTime_0..4` min · `dateRange` + `beginDate–endDate` (inicio ≤ fin) · `roadServiceType`. `param`=`N,ruleType,timeLast,max,min,<media…>,limitType,levelAlarm,rate;time|…(5),alarmInterval,dateRange,beginDate,endDate,speedPct,809,roadSvc`.
- **58 roadClass** `RoadClassInfo` — MEDIA/CHINA-ESPECÍFICO: ruleType, 5 niveles (rate;time), `dateRange`, `roadServiceType`, 8 velocidades por clase vial, voz y `Warning_voice`. `param`=`N` + `rate;time|…,dateRange,bd,ed,809,roadSvc,h,ch,st,pr,co,tw,ot,ni,ruleType`.
- **39 overspeed / 40 nightOverspeed** (`overspeedInfo`) — MEDIA/CHINA-ESPECÍFICO (clasificación leve/general/grave): `overrateLow/Normal/Hight` % (1–100) y `durationTime*` s (>0; ≤300 leve/general, grave ≤3600 aunque el mensaje dice 300) + 3 voces. `param`=`rL,dL,rN,dN,rH,dH`.
- **15 abnormalPosition** `AbnormalPosition` — MEDIA: `intervalTime` s *, `intervalDistance` m * (≠0), niveles `levelAlarm` + `levelTime_0..4` s / `levelDistance_0..4` m (input 6). `param`=`intervalTime,intervalDistance` + media + `levelAlarm,t;d|…,809`.
- **55 overMileageLevelAlarm** — BAJA/CHINA-ESPECÍFICO: `operatingMileage` km 1–3000 *; param media + `,mileage`; `ajaxSaveRule` propio.
- **56 emergencyButtonLevel** — BAJA/CHINA-ESPECÍFICO: `onwLeve`,`twoLeve` (0–1440 min, nivel1 ≤ nivel2); param media + `,l1,l2`.

### Categoría Sensores (rule_class_sensor)
- **31 OverrunReminder** (TimingPlanInfo 31): cámaras (`param`=máscara 16 bits); horario fijo 00:00:00–23:59:59. MEDIA.
- **19 accAbnormal** `accAbnormal`: `intervalTime` min * (>0) duración; `intervalDistance` km/h * (>0) umbral de velocidad. `param`=`t,v` + media. MEDIA.
- **25 alarmBlackscreen** `AlarmBlackScreen`: solo nombre + matchAll/globalShare (ligero). BAJA.
- **6 parkingTooLong** `ParkingTooLongInfo`: zona `radioArea` 1 personalizada/2 administrativa/3 línea (+`lineWidth` m * default 100); `parkTime` s 60–9999 * default 60; `idling` (armType) 0/1/2. `param`=`parkTime` (+ tail lineWidth; `areaType`=2 si línea). ALTA.
- **20 positionAbnormal**: `intervalTime` min * >0. `param`=`t`. MEDIA.
- **21 offlineAbnormal**: `ruleType`(armType) 0 offline prolongado/1 offline anormal; `idling` 0/1/2 y `speed` km/h (solo tipo 1); `intervalTime` min >0. tail `idling,speed` (o `0,0`). MEDIA.

### Reconocimiento de identidad
- **17 driverCheck** `DriverCheck` — MEDIA/CHINA-ESPECÍFICO (DSM/tarjeta): `alarmType` 1 tarjeta magnética (código 624)/4 DSM instantánea automática/8 inspección de identidad · `idling` ACC · `alarmTimes` canal captura DMS * · `alarmNumber` reintentos * · `alarmOk` (>=) * · `alarmFail` (<) * (fail ≤ ok) · voz éxito / voz fallo (`text`=ok|fail). `param`=`tipo,times,number,ok,fail,idling|`.
- **22 driverCheckAuto** `DriverCheckAuto`: `alarmType` intervalo s 180–3600 *; `matchType`; resto igual. MEDIA.

### Regional/líneas (rule_class_regional)
- **2 forbidInto / 3 forbidOut** (`AreaRuleInfo`) — ALTA: zona * · `io` IO1–IO6 + estado abrir/cerrar (`ioStatus`=`ioIndex,estado`) · (policía+DirtTruck: `lift`/`cover` en vez de IO; CHINA-ESPECÍFICO) · forbidInto: `entryTime` min 0–60. `param`=`markId,,,…`.
- **7 lineOffset** — ALTA: línea (marca tipo línea) *, `maxSpeed`*,`minSpeed`*, `offsetWidth` m 20–999 * default 50, `lastTime` s 0–600, `offsetTime` s. tail `lastTime,offsetTime`.
- **12 keypoint** `KeyPointInfo` — MEDIA: `keyType` 4 línea/1 punto clave *, marca * , `offsetWidth` m 20–999 * default 50, `type` radio sí/no. `param`=`keyType,markId,<lon,lat|nombre>,radio,type`.
- **27 fenceLineRule** `FenceLineRule` (rol 31) — BAJA: línea de valla (`lineId`) (ligero). `param`=`lineId`.
- **28 gatherAlarmRule** — MEDIA: zona *, `lastTime` nº vehículos 1–9999 *. `param`=`markId,n`. Sin asignación manual (juzga a toda la organización).
- **29 hotAreaAlarmRule** — MEDIA: zona, `warningType` 0 alerta/1 alarma, `warningLevel` 0/1, `warningEmpty` coches vacíos ≥0, `warningStop` ≥0, `overallQuantity` ≥0, `heavyVehicles` ≥0, `vehicleSpeed` ≥0 (todos 0 → error), `warningCondition` 0 O/1 Y.
- **49 nonKeyAreas** (deshabilitado en `getRuleGroup`) — `maximumQuantity` ≥1, `rangeRadius` ≥1.
- **52 collisionAlarmRule** — BAJA: zona, `displacementDistance` m 1–9999.
- **34 wayPointStatistics** `way_point_statistics` — BAJA: punto clave *, radio m 20–999.
- **36 crossRegionalInfo** `Cross_regional_operations` — BAJA/CHINA-ESPECÍFICO: punto *, radio m 20–99999.
- **46 inAndoutEpidemicArea / 47 comingEpidemicArea** — CHINA-ESPECÍFICO · BAJA (epidemia, rol 41): textos riesgo alto/medio (sin `|`) / provincia-ciudad-distrito + días en zona de riesgo.
- **50 illegalBoardingAlighting** (`AreaRuleInfo`) — CHINA-ESPECÍFICO · BAJA: tipo 0 subida/1 bajada ilegal + zona.

### Categoría Alarmas (rule_class_alarm)
- **13 alarmMotion** (vinculación de alarmas) — ALTA: subtipos de alarma (árbol, máx. 32) * · `completed` 0/1 adjunto completado · `autoHandle` 0/1 · `handleUser` input(20) · `rReport` · `handleWay` (2 Entrega de voz, 3 Teléfono, 4 Recordatorio (default), 5 Falso positivo, 6 Otro, 8 Confirmar, 9–14 correcciones/WeChat…). `param`=`ids|` + `completed,autoHandle,handleUser,rReport,4,handleWay`; `armType`=0, `selatp`.
- **16 alarmRule** `AlarmGrade` — MEDIA: tipos de alarma *, `alarmTimes` s *, `alarmNumber` veces *. `param`=`tipos|637,687,times,number|`.
- **24 alarmReminder** — MEDIA: tipos (máx 32; >249 se parte en `text`), tiempo máx. de procesamiento s 180–86400 (mensaje dice 180–3600). `param`=`tipos|segundos` (ligero).
- **26 platformAlarmLevel** (rol 29) — MEDIA: nivel 1–3, tipos, umbral velocidad ≥0, `sizeType` 1 >,2 >=,3 =,4 <,5 <=. `param`=`nivel|tipos|speed|sizeType`.
- **32 alarmMask** — MEDIA: zona (1 personalizada / administrativa) + `shieldArea` + tipos. `param`=`tipos|shield,markId`.
- **33 falsePositive** — BAJA: marca de juicio `idling` 0 (parada ajustable/sub-reporte), 1 (parada ajustable), 2 (sin detalle verificado).
- **43 threeLevelRiskRule** — CHINA-ESPECÍFICO · BAJA (nombre+tiempo).
- **44 alarmClassifiedHandling** — BAJA: un solo tipo de alarma, `param0` timeout nivel 1 (default 30), `param1` nivel 2 (default 30).
- **45 noTravelRules** (Chuanbiao) / **48 noTravelRulesHeiBiao** — CHINA-ESPECÍFICO · BAJA.
- **35 fiveLevelAlarm** (desactivado; foshan) — CHINA-ESPECÍFICO.
- **53 alarmFrequent** `frequentAlarm` — MEDIA: tipos *, nivel *, `withinTime` s o `withinMileage` m (1–9999, al menos uno), `similarAlarmsExceed` ≥1. `param`=`tipos|nivel|t|m|n`.

### Tareas programadas (param_task_type_timing)
- **9 timerRecording**: 2 franjas horarias; cámaras; `streamType` 0 principal/1 sub; `idling`. MEDIA.
- **8 timingPicture**: 2 franjas; `modeType` 1 circular/2 independiente; cámaras; `interval` s 2–9999; resolución (0 mínima,1 320×240,2 640×480,3 800×600,4 1024×768,5 QCIF,6 CIF,7 HALF D1,8 D1,255 máxima; default 3); `idling`; personal de captura; `status` 1 en línea/2 conduciendo; notas(200). MEDIA.
- **10 wifiDownload**: 2 franjas; `downType` 1 todos/2 video/3 foto/4 registro alarma/5 JPEG alarma (4/5 requieren tipo de alarma). MEDIA/BAJA. Requiere configurar sitio/servidor de descarga en ServerManagement.
- **30 timingTts**: modo 0 circular/1 único; `interval` s 60–86399 (circular); rango de fechas; texto *. MEDIA.
- **37 customizedInfo**: modo, `interval` s 60–86399, `informationType` 0 texto/1 estado vial/2 clima/3 emergencia/4 bienestar/5 crédito empresa/6 crédito conductor; texto *. CHINA-ESPECÍFICO · BAJA.
- Común timing: `param`=`b1,e1,b2,e2,…`; sin franja 2 → 00:00:00–00:00:00.

### Otras (rule_class_other)
- **18 temporaryRoad** (PetroChina, `isZSYRoadList`) — CHINA-ESPECÍFICO · BAJA.
- **23 accessory**: tipos de alarma, `completed` 1 adquisición automática/0 no, `delay` s. `param`=`tipos|completed,delay`. MEDIA.
- **38 dueReminder / 51 expirationReminder**: tipos de vencimiento (bit `1<<n`, desde servidor) → `armType`; 51 añade `reminderDays`. MEDIA.
- **54 outageProhibition**: nombre+tiempo+voz (ligero). BAJA.
- **57 passengerStatistics**: `internalLens`/`frontPassenger` 0/1 + canal (≠ entre sí). `param`=`i|ch,f|ch2`. MEDIA (conteo de pasajeros).

Los **58 tipos** salen de `getRuleGroup()`; la plantilla de columnas/serialización se define en `RuleCommon.js` (156 KB) — usar como especificación de campos al clonar.

## 4. Asignación de reglas a vehículos/grupos/empresas

### 4.1 `AssignMaintain` — "Asignar regla - Por vehículo" (ALTA)
**Propósito**: árbol de vehículos (izq., ztree: empresa/flota → vehículo) y árbol de reglas con checkboxes (der., dhtmlx, 3 estados, agrupado por categoría de `getRuleGroup()`); guarda el conjunto de reglas del vehículo.
**Filtros**: buscar vehículo (`name`, maxlength 64, por nombre/idno, keyup) · buscar regla (`ruleName`, maxlength 32).
**Interacción**: doble clic en empresa → (carga de reglas por empresa deshabilitada: `loadRuleTree` hace `return`); doble clic en vehículo → `loadRulesByVehicle`; marcar reglas; "Guardar configuración". Texto: "las reglas solo se pueden asignar al vehículo en la empresa".
**Reglas del árbol**: `getRuleCustomizeConfig.action?type=1` → `info.dataValue` (`-1` = todas excepto 28,29,49; CSV = ids permitidos, siempre sin 28/29).
**Guardar**: confirmación "¿Se debe guardar la configuración?"; exige ≥1 regla ("No valid creation rules selected") y que el vehículo coincida con el último seleccionado ("La regla seleccionada y el vehículo no coincide").
**Endpoints**:
- `GET StandardVehicleRuleAction_getRuleCustomizeConfig.action?type=1` → `{result,info:{dataValue,...}}` (verificado, valor `-1`).
- `GET StandardLoginAction_loadCompanyList.action` → `{companys[]}`.
- `GET StandardVehicleRuleAction_loadCompanyRules.action?id=<companyId>` → `{ruleList[]}` (código muerto).
- `GET StandardVehicleRuleAction_loadRulesByVehicle.action?vehiIdno=` → `{ruleList[] (todas las reglas del grupo), myRuleList[] (asignadas, id)}`.
- `POST StandardVehicleRuleAction_saveVehicleRulePermit.action?vehiIdno=` body `permits=id1,id2,…` (reemplaza el conjunto).
**Permisos**: pestaña `ruleShow`; guardado sin privi cliente. **Notas**: la regla debe pertenecer a la misma empresa/subárbol que el vehículo; reglas globales (`globalShare`) usan la empresa raíz.

### 4.2 Diálogo `SelectInfo.html?type=assignRule|assignCompanyRule` (desde cada fila de RuleMaintain) (ALTA)
Tabla de vehículos con combo "Elegir estado" (Asignado=1 / Sin asignar=0; default 0), buscador placa/nº dispositivo, combo empresa/flota (`companyId`), tipo de vehículo (`isShowVehicleType`), exportación; botón Asignar / Cancelar asignación (por selección o `assignAll`). Aviso rojo si la regla es `matchAll` ("los vehículos asignados no están sujetos al juicio de la regla"). Avisos específicos: `timerRecording` (asociar terminales con almacenamiento en ServerManagement), `wifiDownload` (sitio/servidor de descarga). `mapFence=1` → asignar vallas desde el mapa.
**Endpoints**: `getAssignVehicles.action?id=&ruleType=[&isQueryAbbr=true&defaultCompanyId=]` (lista paginada), `getBatchAssignVehicles.action?none=1`, `getAssignRuleCompany.action?id=` (empresas), `saveRulePermitNew.action?id=&isAssign=0|1[&assignAll=true&name=&companyId=&defaultCompanyId=&ruleType=&vehicleType=]` + selección (ids), `saveBatchRulePermitNew.action?ids=&isAssign=`, `saveCompanyRulePermitNew.action?id=&isAssign=&ruleType=<int>&cid=`, `listMarkArea.action?markType=2,3` (valla→zonas), `queryAreaLineForBusinessUseSituation.action?vehIds=`.
**Batch**: reglas seleccionadas deben ser todas `globalShare` o de la misma empresa ("rule_batch_assign_tips").

### 4.3 `VehicleRuleManagement` — "Gestión de reglas de vehículos" (ALTA)
**Propósito**: listar y borrar asignaciones regla↔vehículo (vista inversa).
**Filtros**: buscador "Placa/ID de dispositivo" → `nameLike` (Enter o botón).
**Columnas** (rp=15, checkbox): Operador (borrar `id`) · Índice · Placa (`vehicle.vehiIDNO`) · Nombre de regla (`rule.name`) · Tipo de regla (`rule.type` → nombre vía `getRuleGroup()`).
**Acciones**: Borrar lote (confirmación) / borrar fila.
**Endpoints**: `GET StandardVehicleRuleAction_loadCustomizeVehicleRules.action?page&rp&nameLike=` → `{pagination,infos:[{id,vehicle:{vehiIDNO},rule:{name,type}}]}` (verificado vacío; forma inferida) · `GET delCustomizeVehicleRules.action?id=<id1,id2>`.

## 5. Geocercas / zonas (marcadores)

**Modelo `standardMapMark`** (de `StandardLoginAction_markerLists.action?markId=<maxId>`, incremental; `allMarkerLists` completo): claves cortas `i` id · `n` nombre · `m` markerType · `mt` mapType · `p`/`p1` padre admin · `a` nombre de área · `t` areaType (**1 = región administrativa**, otro = personalizada) · `s` compartir (0 no, 1 grupo, 2 global) · `c` creador · `u` empresa/usuario · `g` permiso de ver · `lat`/`lon` · `tt` tipo de lugar · `ifBindEd` · `icon`. Verificado: la lista devuelve regiones administrativas chinas precargadas (`t:1,m:3,tt:7`, `s:2`).
**markerType** (`m`): 1 punto · 2 círculo · 3 polígono · 10 punto con radio (círculo por lat/lon+`radius`) · 4 línea (en mapa 9) · 11/12/14 áreas prohibidas · 13 ruta prohibida. Compartir: punto 1; círculos/polígonos 2,3,10; líneas 4.
**Tipos de lugar (`type`)**: 2 Pueblo · 3 Fábrica · 4 Sitio de construcción · 5 Almacén · 6 Muelle · 7 Parque logístico · 8 Peaje · 9 Punto de seguimiento · 10 Área de trabajo · 11 Inspecciones regionales · 12 Otro · 13 Campo de consumidor · 14 Sección peligrosa.
**Diálogo `RulesManagement/AreaInfo.html`** (alta/edición desde el mapa, ALTA): Nombre `areaName` input(40) * (≠"TODOS") · Color (hex sin `#`, default `FF0000`) · Tipo `type` combo (arriba) · Compartir `share` (0 dejar de compartir, 1 grupo, 2 global solo con permiso) * · `jingDu` input(11) lon −180..180 y `weiDu` input(11) lat −90..90 (puntos 1/10) * · `banJing` radio m (markType 10) * ≠0 · `startPosition`/`endPosition` input(128) obligatorios solo para líneas en modo químicos (`isChemicals`) · imagen/icono (`iconType`) · descripción textarea(200) (`remark`) · `vehIdno`/`vehColor` (vista). Los vértices de polígono/línea se dibujan en el mapa (no en el formulario) y se envían con la geometría del mapa.
**Endpoints**: `POST StandardLoginAction_addMark.action` / `StandardLoginAction_editMark.action` (campos `name,markerType,color,jingDu,weiDu,remark,mapType,type,share,icon,radius,startPosition,endPosition[,id]`) · `GET StandardLoginAction_findArea.action?id=` · `GET StandardLoginAction_deleteArea.action?id=` · `StandardLoginAction_queryAllAreaEx.action` · `WHAreaAction_loadAllAdministrativeArea.action` (regiones) · API abierta equivalente `MapMarkerAction_addMark/editMark/findMark/deleteMark` (`jsession,name,mapType,markerType,radius,share,type,jingDu,weiDu,color`) y `StandardApiAction_getUserMarkers`.
**Valla desde el mapa** (`LocationManagement/mapFenceInfo.html`, MEDIA): Nombre*, Tipo de área (`radio-custom` personalizada / `radio-administrative` región admin con provincia→ciudad→distrito), Estado (`status` 2/3 "Prohibido" entrar/salir), tiempo de grabación s ≤1800 + cámaras, voz; guarda con `mergeVehicleRule` (type 2/3) y asigna vehículos (`SelectInfo?mapFence=1`). `getMapFenceRules?ruleType=forbidInto,forbidOut` + `delVehicleRule.action` para listar/borrar cercas en el mapa.
**Selector de zona en reglas** (`AreaRuleInfo`): `radioArea` 1 personalizada → `markId`; 2 administrativa → distrito (`areaType=1,parentId=1`), ciudad (`parentId=0`) o provincia (`parentId=-1`). Zonas administrativas: CHINA-ESPECÍFICO (datos de provincias/ciudades chinas) · reemplazar por jerarquía país/estado/ciudad o solo zonas propias.

## 6. Tareas de actualización (OTA/parámetros) y plantillas

### 6.1 `AutoUpgrade` — "Actualización automática" (MEDIA, terminal 808 + periféricos)
**Filtros**: buscador "Nombre de la tarea" (`name`). **Columnas** (`StandardUpgradeAction_loadUpgrades`): Operador · Índice · Nombre (`nm`) · Versión destino (`vsr`) · Versión interna destino (`vid`). **Acciones**: Asignar vehículos (`SelectInfo?type=assignUpgrade&id=`, estado asignado/no) · Detalle · Editar · Borrar · Agregar.
**Diálogo `OperationManagement/upgradeInfo.html`** (campos `data.*`): `name` input(64) * · `soft` versión destino input(64) · `softInner` versión interna input(9) (al menos uno de ambos) · `begin`/`end` fecha-hora (inicio ≤ fin; default ahora) · Protocolo INFO: `url` input(256) · `dName` punto de marcación(32) · `dUser`(32) · `dPwd`(32) · `address`(256) · `tcpPort`(5) · `udpPort`(5) · `proId` fabricante(32) · `hardVer`(32) · `softVer` firmware(32) · `limitTime` s(9) (límite de conexión al servidor) · en alta: "autorización automática de versiones" `permitIds` (selector de versión).
**Endpoints**: `GET StandardUpgradeAction_loadUpgrades.action` · `findUpgrade.action?id=` → objeto con `name,soft,softInner,begin,end,url,dName,dUser,dPwd,address,tcpPort,udpPort,proId,limitTime,hardVer,softVer,permitIds,permitName` · `POST mergeUpgrade.action` · `GET deleteUpgrade.action?id=` · `saveUpgradePermit.action?id=&isPermit=` + `getPermitVehicles`. Verificado: lista vacía.
### 6.2 `AutoUpgradeSuBiao` — "Automatic upgrade task" (CHINA-ESPECÍFICO "SuBiao" = norma JT/T 808-2019 estándar; BAJA)
Igual que 6.1 pero columnas Operador·Índice·Nombre (`nm`)·**Tipo de actualización** (`type`)·Versión destino (`vsr`); filtro combo "Seleccionar tipo" `taskType`; diálogo `upgradeInfo_suBiao.html` con `type` obligatorio (0 Terminal, 100 ADAS, 101 DSM, 102 TPMS, 103 BSD) y sin versión interna. Endpoints `StandardUpgradeSuBiaoAction_{loadUpgrades,findUpgrade,mergeUpgrade,deleteUpgrade,saveUpgradePermit,getPermitVehicles}.action`.
### 6.3 `paramTask` — "Param Task Configuration" (tareas de parámetros) (MEDIA)
Dos pestañas (layui): **Comandos de parámetros** y **Tareas**.
- *Comandos* (plantillas reutilizables): filtro nombre; botón Agregar abre selector (tipo de comando + vehículo con `selectVehicle`) y luego `LocationManagement/deviceParamConfig.html?paramConfigType=1&commandSet=1` (modo 1 alta, 2 detalle, 3 edición con confirmación) — **un único tipo: "Configuración de parámetros (808-2011)"** con 13 sub-comandos: dispositivo, llamada/monitor, vehículo, servidor, sistema de alarma, GNSS, video, lista de canales A/V, otros, despertar, servidor secundario, fotos, CAN. Columnas: Operador · Índice · Nombre (`commandName`) · Tipo (`typeStr`) · Empresa (`company`) · Usuario creador (`account`) · Hora (`createTimeStr`) · Nota (`commandRemark`). Acciones: detalle/editar/borrar.
- *Tareas*: columnas Operador · Índice · Nombre (`taskName`) · Tipo (`taskTypeStr`) · Nº comandos (`commandNumber`) · Nº vehículos (`vehicleNumber`) · Empresa · Usuario · Hora · Nota (`taskRemark`). Acciones: Autorizar comando (`selectInfo?type=commandPermit`) · Autorizar vehículo (`selectInfo?type=vehiclePermit&companyId=`) · Detalle · Editar · Borrar.
- Diálogo `paramTaskInfoNew.html`: `taskName` input(64) * (solo letras/números) · `taskType` 0 inmediata / 1 programada · `startTime`/`endtime` (solo programada; ambos obligatorios, inicio < fin; default ahora y +30 min) · `taskRemark` textarea(256).
- Endpoints (POST, backend "ops"): `/paramCommandController/{list,delete,export}`, `/paramTaskController/{list,merge,delete,export}` (+ guardado de comando vía `deviceParamConfig`); `StandardLoginAction_getGateStoServer.action` (IPs/puertos de gateway/almacenamiento/usuario del servidor; contiene IPs → no documentadas). Exportación: tipos `TtxCommonType.ExportTypes` (`exportType`).
### 6.4 `paramTaskLog` — "Param Task RPT" (MEDIA)
3 sub-vistas: resumen por tarea (Índice, Tarea, Tipo, Hora de tarea, Nº vehículos, éxito, fallo, no enviados), por vehículo (placa, …) y estados (Tarea, hora, ejecución `runTimeStr`, estado `statusStr` {0 No ejecutado, 1 Éxito, 3/4/2 envío 1ª/2ª/3ª vez}, descripción `analyzeContent`, comando). Filtros: rango de fechas (máx. 1 mes según `checkDateRange(…,1)`), estado multi-selección, vehículo (placa `*`=todos), tarea (`selectInfo?type=selParamTask`), tipo de comando, `pageType`,`selCompanyId`,`vehicleType`,`delete`. Endpoints `/paramTaskReportController/{list,export}`.
### 6.5 `remoteUpgradeTask` — tareas de actualización remota (MEDIA)
Columnas: Operador · Índice · Nombre (`updateName`) · Empresa (`companyName`) · Versión destino (`updateTargetSoftVersion`) · Tipo de tarea (`taskTypeStr`) · Tipo de actualización (`updateTypeStr`) · Inicio/Fin (`taskBeginTimeStr/EndTimeStr`) · Nº vehículos (`vehicleNum`). Acciones: Autorizar vehículos (`selectVehicle/remoteUpgradeVehicle.html`) · Detalle · Editar · Borrar.
Diálogo `remoteUpgradeTaskInfoNew.html` (POST `/remoteUpgradeTaskController/merge`): `updateName` input(32) * · `updateTargetSoftVersion` input(64) * · `updateType` 0 Terminal/100 ADAS/101 DSM/102 TPMS/103 BSD * · `taskType` 0 inmediata/1 programada (`beginTime/endTime` obligatorios y fin>inicio) · `updateUrl` (256; subir archivo vía FTP `/remoteUpgradeTaskController/uploadEx` multipart → devuelve URL) · `updateDname`(32) · `updateDuser`(32) · `updateDpwd`(32) · `updateAddress`(256) · `updateTcpPort` y `updateUdpPort` (0–65535) · `updateProId`(32) · `updateHardVer`(32) · `updateSoftVer`(32) · `updateLimitTime`(9). Sin `;` en los inputs.
### 6.6 `remoteUpgradeLog` — Rpt de actualización remota (MEDIA)
Vistas resumen/vehículo/estado: columnas resumen (tarea, empresa, versión, tipo, fechas, nº vehículos, éxito, enviados, fallo, no enviados), detalle por vehículo (placa, tarea, versión, hora tarea, inicio, estado `statusStr`, fin `replyTimeStr`, versión posterior `versionNew`) y por dispositivo. Estados: 0 no ejecutado, 1 éxito, 7, 5 no soportado, 6 sin periféricos, 3/4/2 envíos, 8, 9 cancelado, 10 dispositivo perdido, 11 no coincide, 12 misma versión, 13 versión de software, 14 repetido, 15 offline, 16 fallo, 17 error, 18 no soportado. Filtros: fechas, estado, tipo de actualización, vehículo, tarea. `/remoteUpgradeLogController/{list,export}`.
### 6.7 `manageOmTasksRule` — "Manage OM tasks" (BAJA, solo `vType==="v8"`)
Tareas de transmisión transparente de operación y mantenimiento (config parámetros / upgrade / otro). Pestañas tarea y registro. Columnas tarea: Operador · Índice · Nombre (`maintenanceName`) · Tipo (`type` 1 config parámetros/2 upgrade/3 otro) · Empresa · Creador (`userName`) · Archivo (`taskFileUrl`) · Definición (`taskContent`) · Descripción (`taskDescribe`) · Fecha (`createTime`); registro: placa `vehicleNo`, tarea, estado `taskStatus`, motivo de fallo `failReason`, ejecución `executeTime`. Diálogo `manageOmTasksInfo.html`: `maintenanceName` input(50) *, `type` *, `taskFileUrl` input(123), `taskContent` textarea(2000), `taskDescribe` textarea(2000). Endpoints `/maintenance/{list,listLog,delete,excel,excelLog,merge}`; autorizar comando/vehículo (`selectInfo`/`maintenanceSelectInfo`).
### 6.8 Plantillas
No existe módulo de plantillas de reglas. Equivalentes: (a) **Comandos de parámetros** (`paramCommand`) = plantilla de parámetros 808 reutilizable en varias tareas; (b) copiar una regla = crear nueva (no hay "duplicar"); (c) reglas globales (`globalShare`) + `matchAll` hacen de plantilla por organización. Recomendación clon: "duplicar regla" y plantillas por tipo (PRIORIDAD MEDIA).

## 7. Pantallas específicas de China y utilitarias

### 7.1 `InspectMaintain` — "Regla de búsqueda" (CHINA-ESPECÍFICO · BAJA; admin + rol 18)
Auto-inspección de usuarios (revisión periódica de cuentas de empresa de transporte para autoridades). Campos: función automática `status` (combo, default 1 habilitado) · nº de búsquedas `count` input(20) * ≤50 · horas `timing_inspect` (lista de `HH:mm:ss`, se envían `strHHMMSSToS` unidos por `;` en `time`) · lista blanca de usuarios `whiteListUsers` (selector de usuarios, "Todos los usuarios") · lista de respuesta automática `autoListUsers`. `GET loadRule.action` → `{rule[]}`; `POST mergeRule.action` (`status,count,whiteListUsers,autoListUsers,time,id`).
### 7.2 `CheckPostRules` — verificación 809 (CHINA-ESPECÍFICO · BAJA; `enableCityPlatform`+privi 650)
Campos: `status`, `checkNumber` ≤50 *, `checkTimeParam` (horas `;`), lista blanca de empresas `whitelist` (`*`=todas), `selCompanyId`; botón "Manual check" (verificación manual). `GET loadUserInspectRule.action` → `{rule[]}`; `POST mergeUserInspectRule.action` (`+id,replyTimeoutParam,createTime`).
### 7.3 `MessageRules` — reglas de mensajes (CHINA-ESPECÍFICO · BAJA; privi 690)
Igual con `infoNumber`, `infoTimeParam`, `whitelist`; botón "Manual message". `loadUserInfoRule.action` / `mergeUserInfoRule.action`.
### 7.4 `showPic` (BAJA, utilitario compartido con Evidencias/Reportes)
Visor de foto de alarma: anterior/siguiente/descargar/guardar, datos (ID, tipo de alarma, fecha, posición geocodificada, velocidad, rumbo), mapa, combo de notas `remark` (máx. 30, historial por cuenta) y "opciones de alarma/violación". `POST StandardLoginAction_analysisLocation.action` (geocodificación inversa) · `POST StandardReportMediaAction_updateMediaRemark.action` (guardar nota; **escritura**).

## 8. Resumen de endpoints

| Método | Ruta | Parámetros clave | Respuesta / notas | Estado |
|---|---|---|---|---|
| GET | `StandardVehicleRuleAction_loadVehicleRules.action` | `type=1`,`ruleType`(tab),`page`,`rp`,`name`,`armType` | `{pagination,infos[]}` | leído (vacío) |
| GET | `…findVehicleRule.action` | `id` | `{rule}` | código |
| POST | `…mergeVehicleRule.action` | §1 | `{result}` | código (escritura) |
| GET | `…delVehicleRule.action` / `batchDelVehicleRule.action` | `id` / `ids` | `{result}` | código |
| GET | `…getRuleCustomizeConfig.action` | `type=1` | `{info:{dataValue}}` | leído |
| GET | `…loadRulesByVehicle.action` | `vehiIdno` | `{ruleList,myRuleList}` | código |
| GET | `…loadCompanyRules.action` | `id` | `{ruleList}` | código (no usado) |
| POST | `…saveVehicleRulePermit.action` | `vehiIdno`, `permits` | `{result}` | código |
| GET/POST | `…getAssignVehicles/getBatchAssignVehicles/getAssignRuleCompany/saveRulePermitNew/saveBatchRulePermitNew/saveCompanyRulePermitNew` | §4.2 | paginado / `{result}` | código |
| GET | `…loadCustomizeVehicleRules.action` / `delCustomizeVehicleRules.action` | `nameLike`,`page`,`rp` / `id` | `{infos}` | leído (vacío) |
| GET | `…getMapFenceRules.action`, `listMark.action`, `listMarkArea.action`, `queryAreaLineForBusinessUseSituation.action` | `ruleType`,`isAll`,`markType`,`vehIds` | marcas/cercas | código |
| GET | `StandardLoginAction_markerLists.action` / `allMarkerLists.action` | `markId` | `{markers[]}` claves cortas | leído |
| POST/GET | `StandardLoginAction_addMark/editMark/findArea/deleteArea/queryAllAreaEx.action`, `WHAreaAction_loadAllAdministrativeArea.action` | §5 | marca | código |
| GET | `StandardLoginAction_loadCompanyList.action`, `getGateStoServer.action` | — | empresas / servidores (IPs) | código |
| GET/POST | `StandardUpgradeAction_{loadUpgrades,findUpgrade,mergeUpgrade,deleteUpgrade,saveUpgradePermit,getPermitVehicles}.action` | §6.1 | `{pagination,infos}` | leído (vacío) |
| GET/POST | `StandardUpgradeSuBiaoAction_*` (mismo set) | §6.2 | idem | leído (vacío) |
| POST | `/paramCommandController/{list,delete,export}`, `/paramTaskController/{list,merge,delete,export}`, `/paramTaskReportController/{list,export}` | `pagin`+`json` | tabla / export | GET→405 (solo POST) |
| POST | `/remoteUpgradeTaskController/{list,merge,delete,export,uploadEx}`, `/remoteUpgradeLogController/{list,export}` | §6.5-6.6 | idem | GET→405 |
| POST | `/maintenance/{list,listLog,merge,delete,excel,excelLog}` | §6.7 | idem | no probado |
| GET/POST | `StandardVehicleRuleAction_{loadRule,mergeRule,loadUserInspectRule,mergeUserInspectRule,loadUserInfoRule,mergeUserInfoRule}.action` | §7 | `{rule[]}` | código |
| POST | `StandardLoginAction_analysisLocation.action`, `StandardReportMediaAction_updateMediaRemark.action` | §7.4 | — | código |

Exportaciones: solo en las tablas "ops" (`exportType` de `TtxCommonType.ExportTypes`; Excel/PDF/CSV según config) y SelectInfo (`exportUrlByAssign`).

## 9. Riesgos y huecos

1. **No observado en datos reales**: el tenant de prueba no tiene reglas, upgrades ni tareas (todas las listas `totalRecords:0`); la forma de la fila `rule`, `findVehicleRule` y las tablas "ops" (POST) se infieren del código. Pedir un export/captura con datos para validar columnas calculadas por `analyzeParameter`.
2. **`RuleMaintain.*` y los 45 formularios de tipo no están en el espejo** (`.analysis/mirror`): se obtuvieron del servidor por GET estático; conviene incorporarlos al espejo.
3. **Formato `param` posicional** (CSV con `|`, `;`, `-`): sin esquema ni validación servidor; diferencias de índice entre tipos y lectura/escritura duplicadas (`RuleCommon` vs formularios). Riesgo alto de regresión al clonar → definir JSON tipado y adaptador.
4. **Inconsistencias de la UI legacy**: mensaje "inferior a 300 s" con límite 3600 en overspeed grave; `alarmReminder` mensaje 180–3600 vs límite 86400; `loadRuleTree` por empresa desactivado; `fiveLevelAlarm`, `nonKeyAreas` desactivados; reglas `linerangelimit` sin prefijo `N` obsoletas.
5. **Validación solo en cliente** (rangos, ≤30 de repetición, ≤1800 s video, 32 tipos de alarma); replicar y endurecer en servidor.
6. **Cadena de dependencias de UI**: jQuery/flexigrid/lhgdialog/dhtmlx/ztree/layui/WdatePicker; formularios en iframes con `frameElement.api`; todo basado en `rootElement` global (`lang`, `myUserRole`, `vehicleManager`, `mapMarkManager`).
7. **Permisos**: no hay privis separados para editar/borrar/asignar (solo 677 agregar, 683-686 tareas, 650/690 China); aplicar RBAC por acción en el clon. `getGateStoServer` expone IPs internas al navegador.
8. **Seguridad**: `dPwd`/contraseñas de FTP de actualización en claro en formularios y `findUpgrade`; `uploadEx` sube archivo; endpoints `*.action` por GET con efectos (`delVehicleRule?id=`) → CSRF.
9. **CHINA-ESPECÍFICO** para podar en producto internacional: 809 (Xinjiang, verificación, mensajes, Chuanbiao/Heibiao, tres niveles de riesgo, epidemia, niveles de vía chinos y proveedores 4D/Careland/Autonavi/Baidu/Alibaba, regiones administrativas chinas, SuBiao, PetroChina, DirtTruck lift/cover, cinco niveles Foshan, Haiju/inspección).
10. **Prioridades de clon**: ALTA — categoría Velocidad/Fatiga/Regional (1,41,4,11,5,2,3,7,6), vinculación de alarmas (13), asignación (4.1-4.3), geocercas (§5), tipos de lugar/compartir. MEDIA — sensores, horarios (8,9,10,30), reportes de upgrade/param y comandos de parámetros 808. BAJA — todo CHINA-ESPECÍFICO, OM tasks, showPic.
11. **Idioma**: claves sin traducción (`en:`) en etiquetas de nivel (level_1…5), road service, 809, mensajes de límite; completar i18n en el clon.
