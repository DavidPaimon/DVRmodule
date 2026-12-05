# 13 - LocationManagement parte 2: alarmas en tiempo real y mecanismo de tiempo real

Fuentes (mirror `/808gps/`): `LocationManagement/js/monitorAlarm_cheetah.js` (8100 l.), `monitorAlarmMotion.js`, `monitorControlAlarm.js`, `InspectAlarm.js`, `locationPlugin/alarmHandle.js`, `riskLevelVehicle/riskLevelVehicle.js`, `monitorAlarm_dialog.js`, `talkRequestProcess.js`, `monitorTableCustomize.js`, `monitorStatusCol.js`; globales `js/index.js`, `js/alarmStorage.js`, `js/AlarmShieldManager.js`, `js/alarmManager.js` (catalogo), `js/vehicleAlarm.js` (parseo), `js/standardStatus.js`, `js/myajax.js`, `js/userRole.js`, `index/common/vehicle-status-refresh.js`; `Location.html` (DOM); `.analysis/lang_es.js` (ES, con fallback a `lang_en.js` marcado `[EN]`).
Sin llamadas vivas al servidor (todo extraido del codigo y de `.analysis/api/StandardLoginAction_loadIndexCommData.json`).

## 1. Hallazgo clave: NO hay WebSocket

`grep` de `WebSocket|ws://|wss://` en todo el mirror: solo `open/js/apiPage.js` y `open/player/videoExampleH5.html` (documentacion de API abierta, fuera de la plataforma). **Todo el "tiempo real" es polling HTTP**:

| Canal | Mecanismo | Destino |
|---|---|---|
| Alarmas/eventos | `POST` periodico (10 s) con lista de dispositivos | **User Server (C++)**, `{proto}//{userServerIp}:{userServerPort}/66/11` (en este despliegue `dvr.bronto-byte.com:6603`; https => puerto `1`+puerto = `16603` salvo `httpsMapHttpPortParamsMap`) |
| Estado/posicion (lista) | `POST` periodico (10 s, 20 s si la pestana no es "weizhi") | Java `StandardPositionAction_statusEx.action` |
| Posicion GPS rapida | `POST` periodico (60 s) + al cambiar vehiculo foco | Java `StandardPositionAction_refreshGpsStatus.action` |
| Atencion de alarma (escritura) | `POST` | User Server `/2/124?jsession=...` (+ prechequeo Java `/report/alarm_appeal/getAlarmAppealByGuidStr`) |

Consecuencia para el clon: el navegador habla directo con el puerto 6603 (otro origen => CORS/mixed content); el clon debe poner un proxy/gateway propio (SSE/WebSocket hacia el front es opcional, pero la fuente sigue siendo polling a 66/11).

## 2. Polling de alarmas (index.js, mecanismo maestro)

Una sola funcion global (`indexLoadAlarm`, `js/index.js:3689`) alimenta a todas las pantallas; `monitorAlarm` solo consume.

**Arranque:** `indexAlarmRefresh()` (index.js:3639) tras cargar la lista de vehiculos (`getUserVehicleExForIndex`), solo si `isCanFreshAlarm()` = estilo police **o** pestana activa en `safety_monitor | weizhi | shipin` (index.js:2981). Antes, `loadStorageAlarm()` (index.js:3658, solo si `isCacheAlarmStorage=true`, por defecto **false**) repone alarmas desde `localStorage['alarmList-'+userId]` (maximo 100, `Hashtable.putLimit`).

**Intervalo:** `setInterval` cada `indexAlarmTimeInterval` = **10000 ms** por defecto; cookie `AlarmRefInterval` (segundos) lo sobreescribe (`setIndexAlarmRefinterval`, index.js:3622). Guardia `alarmLoading` (no solapa peticiones). `XMLHttpRequest.timeout = 60000`.

**Request** (`getLoadAlarmUrl`, index.js:3706; `myajax.postCUrl`, myajax.js:204): `POST` `http(s)://{ip}:{port}/66/11`, header `Content-type: application/x-www-form-urlencoded;charset=utf-8` pero **el cuerpo es JSON**:
```
{ "jsession": "<cookie JSESSIONID>!",
  "ACCOUNT": "<userData.allData.act>",
  "toMap": <tipo de mapa para convertir coordenadas>,
  "DevIDNO": ["<devIdno1>", "<devIdno2>", ..., "@<areaId>"(opcional, trafico), "@@NOTIFY_EVENT@@"] }
```
`DevIDNO` = TODOS los dispositivos autorizados (`vehicleManager.getAllDevIdnos()`) + areas `@id` (departamentos de trafico) + el token especial `@@NOTIFY_EVENT@@` (eventos de notificacion sin vehiculo). Eleccion de IP (`getUserServerIp`): si `location.hostname` coincide con `clientIp/lanip/clientIp2/clientIp3` de `userServerInfo` se usa ese hostname, si no `clientIp`.

**Response:** `{ "result": 0, "more": <int>, "alarmlist": [ <alarm>... ] }`. `result != 0` => `showDialogErrorMessage(result, cmsserver, resultTip)` (resultTip = `message` si falta). `json == null` (error de red/abort/timeout): se hace `clearInterval`, se marca `indexAlarmRefreshIsStart=false` y se **reintenta a los 30 s**. `more > 0` => `isMoreAlarm=true` y se **vuelve a llamar de inmediato** (sin esperar el intervalo) hasta vaciar; mientras `isMoreAlarm` el consumidor (`flashVehicleAlarm`) espera.

**Filtros en index.js antes de encolar** (orden): `filterAlarmByV9` (solo estilo police: descarta tipos 18 y 68 GPS perdido) -> `filterAlarmByShieldVehicle` (descarta alarmas de vehiculos en `alarmShieldVids`, cargados por GET `StandardVehicleAlarmShieldAction_getVehicleAlarmShield.action?accountId=<userId>` -> `json.info[].vehiId`; no se carga si `funRoleCheck`) -> `ignoreAlarm` (tipo 143 descartado) -> asigna `alarm.driverInfo` desde `alarm.p4` (id de conductor) salvo tipos en `usedParam4Alarm` (11,17,67,109,110,113,116,129,130,143,168,169,200,235-239,340-342) -> si `type==113 && info==18` guarda `allDevDataReportMap[DevIDNO]={data:img,time}` -> `loadSafeAlarm` (personalizacion de seguridad activa, ver 5.4) -> `otherAlarmData.push` + si `monitorAlarm.isValidVehicle` encola solicitud de intercom -> `fiterStorageAlarm` (no cachea 113 con info 21/28/29/44/72, ni tipos 17/67/127) -> `alarmStorage.put`.

## 3. Formato del mensaje de alarma (`alarm`)

| Campo | Significado (codigo `standardArmInfo.setAlarm`, vehicleAlarm.js:29) |
|---|---|
| `DevIDNO` | id de dispositivo (puede ser `@...` en zonas peligrosas/areas) |
| `guid` | id unico del evento (se limpia de caracteres no `\w./`); inicio y fin comparten guid |
| `time` | `"YYYY-MM-DD HH:mm:ss"` del evento |
| `type` | tipo de ESTE mensaje (inicio o fin) |
| `stType` | tipo de INICIO de la alarma. **`type == stType` (o `stType==0`) => es el inicio; distinto => es el fin** (`isStart`; excepcion tipo 149: fin si `(p1 & 4) > 0`) |
| `info` | subtipo (113: tipo de notificacion; 129/130: id de servidor; zonas: id de area) |
| `p1..p4` | parametros dependientes del tipo (p3 en 11 = limite de velocidad; p4 = id de conductor) |
| `desc` | descripcion libre; con prefijo `SBAC=`/`CBVB=`/`HBAC=`/`YBAC=`/`JBAC=`/`CB21AC=` identifica protocolo de adjuntos (habilita "subir adjuntos" si `img>0`) |
| `img` | ruta de imagen o, en seguridad activa, **numero de adjuntos** (`mediaNum=parseInt(img)`) |
| `hd` | handle (estado de atencion), `hdc` contenido de atencion (113/21/28) |
| `rve` | duracion de grabacion (s); `srcAt` 1 imagen/2 video/5 audio; `srcTm` hora inicio de grabacion |
| `Gps` | estado en el momento: `lng,lat` (reales), `mlng,mlat` (para el mapa segun `toMap`), `glng,glat` (geocodificar), `gt` hora GPS (se recorta a 19 car.), `sp` velocidad (1/10 km/h), `tsp` velocidad del registrador, `ol`, `s1..s4`, `t4` = id de registro (`recId`, usado al atender), `pk` (en 130: tipo de origen 100/144/150), `ps` direccion ya resuelta por servidor |
| `startPos` | posicion de inicio (para alarmas de fin en cache) |
| `co`,`con` | id/nombre de empresa (alarmas 340-342 de plataforma) |
| `userHandleInfo` | atencion previa guardada en servidor |
| `cache` (cliente) | marca de alarma repuesta desde cache local; `alarmPackNumber` (cliente) numero de lote |

Reglas de fusion (`standardAlarm`, vehicleAlarm.js:118): un `guid` -> un objeto con `startAlarm` y `endAlarm`; `parseAlarmInfo` devuelve `{idno,startTime,startPos,startMapLngLat,isStartGpsValid,endTime,endPos,...,armType,type(texto),desc,color}`. Posicion invalida (`0,0`, `0.000000,0.000000`, `0.000003,0.000001/2`, `0.000002,0.000002` o sin `mlng`) => texto `monitor_gpsUnvalid` ("GPS Invalido"). Velocidad: `speedConversion(sp/10)` (unidad del usuario km/mph/nudos), limite = `p3` o `vehicle.getSpeedLimit()`; columna "limite/velocidad" = `"<lim>/<vel con 1 decimal>"`.

Fin de alarma = inicio + 50 en la mayoria (11->61, 18->68, 1024->1074, 300->350, 1416->1466...); NO siempre (mapSafetyAlarm trae pares explicitos, p.ej. 636->636, 530->530: alarmas "sin fin"; `armEnd` vacio en catalogo). Ver catalogo (seccion 9).

Tipos especiales (no son alarmas de usuario): 17/67 en linea/fuera de linea (actualizan arbol/estado, no tabla; guardan guid de "en linea" para emparejar el "fuera de linea"); 109 evento de archivos (oculto, `mapHideAlarm`); 113 notificacion personalizada con `info` (19 tarea offline, 21 puesta de inspeccion 809, 28 mensaje de plataforma, 29 supervision, 44/45 pedir/parar video en vivo (`p1`=canal, `p2`=stream), 49/50 nivel de agua sube/baja, 53 progreso de actualizacion, 59 resultado de actualizacion, 62 respuesta descarga BD de conductores, 64 config de conductor, 65 verificacion de identidad, 66 informe de reparacion, 67 descarga BD identidad, 70/71 cambio de nivel de riesgo, 72 compartir video (`p1`=canal,`p2`=stream,`p3`=usuario origen,`desc`=lista de usuarios destino), 18 reporte de datos comprimidos (`img`)); 127 solicitud de intercom; 129/130 archivo descargado/subido (130 con `Gps.pk` 100/144/150 => imagen de control); 124 `info==206`/638/688 adjunto completado ("Archivo adjunto de alarma cargado"); 140/146/147 dispatch (`DevIDNO=desc`); 384 alarma sin atender a tiempo (`DevIDNO=desc.split(';')[0]`); 100/144/150 control de rostro/placa (panel aparte); 232-234/282-284 zonas prohibidas (id `alarm-<waybill>`); 340-342 plataforma taxi (id `alarm-co-<co>`); 149 hoja de ruta temporal (PetroChina).

## 4. Pipeline cliente (monitorAlarm_cheetah.js)

1. `monitorAlarm.initialize()` (location_ztree.js:6860): `initMapSafetyAlarm` (parejas inicio->fin de seguridad activa, 324 inicios, ver 9.3), `initMapHideAlarm` (solo 109), `loadTrafficAreaParam`, `initAlarmClass`, `runUpdateAlarmTableTimer`. `runAlarmTimer()` se llama al terminar de cargar el arbol de vehiculos (location_ztree.js:2631).
2. `runAlarmTimer`: espera a `ttxMap.isLoadSuc()` (reintenta cada 500 ms) y encadena `setTimeout(flashVehicleAlarm, 500)`. `flashVehicleAlarm` (l.4114): si `rootElement.otherAlarmData` vacio, re-arma; si `isMoreAlarm`, espera; si no: ordena por `time` asc (alarmas `stType==130` al final), descarta para usuario police tipos 638/13/63 y para no-police 1024-1027, asigna `alarmPackNumber`, mete en `alarmAcceptList`, dispara `handleTalkRequest` si `type==127` y permiso 623, `alarmPackNumber++`, `changeOnlineStatus()` (17/67 -> `updateOnline` + `flashUpdateOnline`), arma `runAlarmCacheTimer` y **vacia `otherAlarmData`**.
3. `flashVehicleAlarmCache` (50 ms): para cada alarma guarda `userHandleInfo` en `mapAlarmHandled`, gestiona `alarmMotion.isNewAlarm`/sonido por lote, y llama `doRecvAlarm` (usuarios `isZSYRoadList`: tipos 21/22/48/71/72/149 con retraso de 10 s).
4. `doRecvAlarm` (l.4476, ~760 l.): descarta 329 si no es 809 link; resuelve `vehicle` (`getVehiByDevIdno`, o `getDispatchMemByDevIdno` si dispatcher); ramas por `type`: 113/info 21,28,29 (`analysisGovernmentOperate`), 113/72 (toast Zui "Video compartido" con boton "Abrir" -> dialogo `LocationManagement/shareVideo.html?devIdno&chn&stream`, 2 min), 638 [11397,11398] / 130 pk [100,144,150] (evento `addControlFillImg`), 638 adjunto IA (marca `success` en `mapSafetyAlarmList` y abre `doAIAlarmHandle` si `monitorSafetyAlarmWinOccasionDialog===0`), alarmas de rostro (`doFaceRecognition` -> dialogo `EvidenceManagement/driver_identification.html`). Luego **descarta** si no hay vehiculo (salvo `@`), vehiculo deshabilitado (`getIsDisable`) o fuera de periodo de servicio (`isServicePeriod`). Si `!isAlarmShield(stType, info)` (bloqueo de usuario, ver 5.4): crea `standardArmInfo` + `standardAlarm` (cache de 10240 alarmas; al exceder, purga 1024 antiguas), `parseAlarmInfo`, completa `data` (driverInfo, stType, `mediaNum`, `selfNumbered`, `vehiIdno`, `vehiId`, `speedStr`, `limitSpeedStr`, `limitSpeedAndSpeed`, `driveRecorderspeed` solo 808 no-taxi905 con velocidad>0, `company` = nombre del equipo/empresa del vehiculo, `recId=Gps.t4`, `armDesc=desc`, `id`), eventos 100/144/150 -> `Event.trigger('addControlAlarm')`, tipos 129/130/113-19/62/64/65/66/67/53 se enrutan a `monitorMedia` (otras pestanas, no a esta tabla), y para el resto: guarda lista corta por vehiculo `mapSafetyAlarmList[vehiId]` (max 32, solo inicios de seguridad activa) con `{guid,alarmType,alarmTime,alarmTypeStr,speedStr,devIdno,vehiIdno,fileNum,desc}`, `putAlarmClass(data)`, popup `alarmDialogObj.putAlarm` si `isAlarmOpenDialog(type)`, `addAlarmToEventList.push`, arma timer 50 ms `flashAddAlarmToEvent`, dispara **alarm linkage** (`alarmMotion.doAlarmMotion`) si permiso 661 y `!alarm.cache`, y popup IA por tiempo de recepcion (`monitorSafetyAlarmWinOccasionDialog===1`).
5. `flashAddAlarmToEventPlus` (l.6060): fila **por vehiculo** (`data.id='alarm-'+vehiId`; sin vehiId `'alarm-type-'+stType`; 340-342 `'alarm-co-'+co`; zonas peligrosas `'alarm-'+waybill`). Contadores por fila (`mapAlarmCountList`): `armSum` (+1 solo si el guid es nuevo), `aiArmSum` (+1 si es seguridad activa), `armSumHandled` (+1 si ya atendida). La fila guarda la ULTIMA alarma (columnas tipo/info/hora/posicion) y se mueve al tope (`index` creciente, orden desc). Guarda `mapNomalAlarmList[guid]` (detalle) y `mapNomalHistoryAlarmList[vehiId][]`. Solo se pinta la clase que coincide con la pestana abierta (`isMatchAlarmClass`); las demas solo quedan en cache y se marcan.
6. Pintado: `setInterval 500 ms` (solo si `rootElement.pageIsVisible`) llama `reloadGridDataAlarmClassify()` (+`invalidate()`); recarga completa con debounce 20 ms (`reloadAlarmGridDataTimer`). Solo se geocodifican las filas visibles (scroll virtual, fila 35 px).
7. Geocodificacion inversa de `startPos/endPos`: `ttxMap.geocoderAddress` (cliente, mapa del usuario `toMapLoaction`), prioridad si cola > 200 se omite; refresco de direcciones `flashPositionInterval` 10 ms -> 50 ms con lote -> 120000 ms en reposo. Cache `ttxMap.mapWindows.mapAddress[lat-lng-toMap]`.

Memoria acotada: `alarmList` 10240 (purga 1024), `mapSafetyAlarmList` 32 por vehiculo, panel de control 300 por tipo, sonidos 100, `alarmStorage` 100.

## 5. Pantalla de alarmas (`Location.html` + `monitorAlarm_cheetah.js`)

### 5.1 Proposito
Pestanas de la ventana inferior del monitor (V6): una tabla por categoria con una fila por vehiculo (ultima alarma + contadores), atencion individual/por lote, detalle con adjuntos y popups.

### 5.2 Elementos UI

**Pestanas (`li.CMSV6`)** (ids -> ES): `gps-safety-alarm` "Alarma segura" (`safeAlarmLabel`); `gps-speed-alarm` "Alarma de exceso de velocidad" (`alarm_name_11`); `gps-fatigue-alarm` "Conducir por fatiga" (`alarm_name_49`); `gps-displacement-alarm` "Desplazamiento / Madrugada"; `gps-fence-alarm` "Valla del mapa" (`mapFence`); `gps-ohter-alarm` "Otra alarma"; `gps-driver-alarm` "Relojes del conductor". (Variante V9/police: una sola pestana `gps-alarm` + tabla `#alarmTable` plana; el titulo se pone rojo `#gps_alarm_title` al llegar alarma si la pestana no esta activa o ventana minimizada.) Al llegar una alarma de una clase no visible, su pestana/boton recibe la clase `ttx-subtip` (rojo) hasta abrirla o pulsar "Limpiar".

**Subbotones por categoria** (barra `*_alarm_sub_class`, "TODOS"=`all` + los siguientes; visibles solo si la clase esta habilitada en `mapSafetyAlarmClass`):
- Seguridad: ADAS, DSM, TPMS, BSD, FD, SP, ID, "Identificación del conductor", "Operación del vehículo", "Fallo del equipo", "Seguridad activa(Plataforma)", AEBS, "Otra Alarma" (clases `activeSafety*`, `safetyPlatformAlarm`).
- Velocidad: "Básico", "Área", "Línea", "Exceso de velocidad de tiempo", "Carretera".
- Fatiga: "Conducir por fatiga", "Advertencia de conducción por fatiga".
- Desplazamiento: "Posicionamiento anormal" (offline), "Operación por la mañana temprano".
- Valla: "En", "Fuera", "Desviación de línea", "Otro".
- Otra y Relojes: sin subbotones.

**Barra de herramientas por tabla** (`*_alarm_button`, botones `.fbutton`): filtro de texto (`input.filter_alarm`, placeholder "plate number/company/type"); "Empty processed" (id `<clase>ClearProcessed`, quita de la tabla/cache las ya atendidas, `removeProcessedAlarmClass`); "Clear all alarms" (`<clase>ClearAlarm`, `removeAlarmClass`: vacia la categoria y quita rojo); "Manejo de Alarma" (`<clase>findAlarm`, **solo si `isAlarmHandle()`**; atiende en lote las filas marcadas; si ninguna sin atender: toast "¡Seleccione la lista de alarmas sin procesar!"); "Editar columna" (dialogo `LocationManagement/monitorStatusCol.html` 250x430); "Ver" (`<clase>viewAlarm`, `doAlarmFind`: dialogo `LocationManagement/vehicleAlarmList.html[?vehiIdno=]` 1200x635, titulo "Lista de alarmas", muestra 200 primeros vehiculos + "*all").

**Columnas** (cheetahGrid, fila 35 px; `field` -> ES; todas ocultables salvo check/detalle/atender): check (50) · "Detalle de alarma" (60, icono, abre detalle) · "Manejo de Alarma" (60, icono, atiende ESA fila; solo `isAlarmHandle`) · `company` "Empresa" (130) · `idno` "Placa" (110; usa `abbr` si existe, en police siempre `abbr`) · `armSumAndHandled` "Total / Procesado" (120, `"<armSum>/<armSumHandled>"`) · `type` "Última alarma" (160) · `desc` "Info de Alarma" (300) · `startTime` inicio (130) · `endTime` "Finalizo" (130) · solo categoria Velocidad: `driveRecorderspeed` "Velocidad de la grabadora de unidades (km/h|mph|kn)" (200), `limitSpeedAndSpeed` "Límite de velocidad / Velocidad (KM/H)" (130) · `driver` "Controlador" (130, `driverInfo`) · `beginPos` "Posicion Inicial" (200; direccion o `lat,lng`; vacio si GPS invalido) · `endPos` "Posición final" (200). Personalizacion de columnas por tabla (`tableId` = clase) en BD: POST `/user/table/customize/list` (JSON, devuelve `infos[{tableId,fileds}]`, `fileds` = `",col1,col2,"`) y POST `/user/table/customize/merge` (form `tableId`, `fields=",a,b,"`; minimo 1 columna, si no `choose_at_least_one`); sin registro = todas.

**Filtro de texto** (`filterMethodPlus`): coincide (contiene, sin mayusculas) con `vehiIdno`/`abbr` (placa), `company`, `type`. Filtro de empresas: `LS['open-alarm-company']` (ids) -> `setFilterAlarmCompanyIds`; compara nombre de empresa del vehiculo con las seleccionadas.

**Detalle** (`showAlarmClassDetail`, dialogo "Detalle de alarma"): tabla layui: Indice, "Tipo de Alarma", inicio, "Finalizo", Duracion (solo no-seguridad), "Info de Alarma", "Límite de velocidad / Velocidad" (si velocidad), "Controlador", "Estado" (`Procesado`/`No Resuelta`), "Adjuntos Nº." (seguridad), columna operador (icono editar `ALARM_HANDLE_ROW`, detalle `SAFETY_ALARM_DETAIL_ROW`), check + boton "Manejo de Lote". Panel izquierdo (seguridad activa): placa (con color de placa), empresa, tipo, inicio, fin, descripcion, conductor, direccion inicio/fin, visor de imagenes/video de adjuntos, botones "estado bin" (si `bins`), "exportar evidencia", "subir adjunto" (si `isSupportUpload`: `img>0` + guid + dev + `desc` con prefijo `XXAC=`), anterior/siguiente.
- Adjuntos: `POST /report/StandardReportAlarmSuBiao_alarmEvidence.action?guid=<guid>&begintime=<startTime|endTime>&alarmType=<armType>&toMap=<toMap>` (sin cuerpo). Respuesta: `{result:0, cache:bool, infos:{gu,dn(nombre conductor),dp(telefono)}, images:[{fsl}], vedios:[{fsl,wfsl}], bins:[...]}`. `cache:true` => no reconsultar. Se reintenta mientras no haya adjuntos dentro de los 30 min posteriores al inicio (retardo de ingesta).

**Popups/dialogos disparados por alarmas**: popup de alarma (`monitorAlarm_dialog.js`, `alarmDialogObj`: lista `dialogAlarms` con anterior/siguiente/ir a indice, al cerrar salta a la ultima; segun `alarmOpenDialog` del usuario y `aiArmWinEnable`); "Procesamiento de alarma AI" (`EvidenceManagement/batchHandle.html?vehiId&lang&toMap`, 910x600; si no hay alarmas IA: toast "¡No he recibido la alarma AI!"); "Solicitud de conversación" (`LocationManagement/talkRequestDialog.html` 620x600, modal; si `type==127` y permiso 623 y no `isEnableShieldIntercomPop`; estados 0 sin recibir/1 aceptado/2 rechazado; clave `127+DevIDNO+Gps.gt`); "Inspeccionar lista" (`governmentAndInspectAlarmList.html?reportType=1|2` 900x620) por 113/21 (si `inspectAlarmDialog`) y 113/28|29 (si `governmentAlarmDialog`).

### 5.3 Formulario de atencion (`#alarm_handle_div`, `locationPlugin/alarmHandle.js`)
Capa flotante (se centra: `left=(ancho-800)/2`, `top=100`) con mascara. Titulo "Manejo de Alarma" ("(Batch)" en lote). Campos y etiquetas ES:
- **Tipo de mensaje** (checkboxes, TTS al terminal): "Urgencia"(1) · "Pantalla de terminal"(100->4) · "TTS"(1000->8) · "Pantalla de visualización"(10000->16). `TtsFlag` = suma (`parseInt(valor,2)`).
- **Msg / Procesando contenido** (textarea, max 240, no puede contener `@#,|?<>\`), botones "usar frase" y "frases comunes" (gestion: alta `POST StandardTTSAction_addFixedTtsInfo.action` JSON `{...}`->`infos`=id; baja `GET StandardTTSAction_delFixedTtsInfo.action?ttsId=`; ultima/lista `GET StandardTTSAction_getLastMsg.action` -> `infos[]{type,content,types}`, `listTTs[]{id,type,content}` con `type==1`; doble clic inserta; si `result` de alta repetida: "commonWordsExists").
- **Handle data upload** (1 archivo: jpg, jpeg, png, txt, doc, docx, pdf; >0 B y <= 10000 KB; `StandardReportAlarmAction_uploadAlarmHandlingFileuq.action`, campo `uploadFile`, manual, no auto).
- **Método de procesamiento** (`way`): 2 "Entrega de voz" · 3 "Notificación por teléfono" · 4 "Recordatorio de advertencia" · 5 "Falso positivo" · 6 "Otro" · 8 "confirmar" · 9 "El controlador corrige a tiempo" · 10 "Se ha emitido un recordatorio para corregir la instrucción. Luego se borra la alarma" · 11 "...informe a la agencia de gestión de seguridad corporativa y finalmente se libera la alarma" · 12 "...Como aún no se ha corregido, informe al departamento de gestión de tráfico..." · 13 "Personalizar" · 14 "WeChat Notify [EN]" (7 comentado). Con `way==5` aparece **motivo de falso positivo**: 7 "Verified false positives [EN]"->`verified`, 2 "Fallo del equipo"->`equipmentfailure`, 3 "The weather is bad [EN]"->`badweather`, 5 "Sensitivity Too High [EN]"->`sensitivityHigh`, 4 "Otro"->`other`.
- **Procesando RPT** (`report`): 2 "Procesamiento completado" · 3 "No procesado" · 4 "Procesamiento futuro"; 210-216 solo `isEnableFuJian809` (Sistema falsa alarma, Terminal Failure, Driver Education Training, Driver Economic Punishment, Interview With Person In Charge..., Punish Transportation Enterprises, Shutdown For Rectification); lista extra si `isEnableShangHai809` (`getShangHai809ReportStatus`).
- **Módulo de procesamiento** (checkboxes `sign`, bits): m1 "Enviar mensaje"(bit0=1), m2 "Manejo de Alarma"(bit1=2), m3 "Procesando RPT"(bit2=4), m4 "Limpiar Alarma"(bit3=8), m5 "Re-informe de alarma"(bit4=16) + "Todos".
- Botones: **"Un procesamiento"** (`sendOne`, envia los modulos marcados), "Enviar mensaje" (bit0), "Manejo de Alarma" (bit1), "Procesando RPT" (bit2), "Limpiar Alarma" (bit3), "Re-informe de alarma" (bit4).
- Precarga: ultimo mensaje y combinacion usados (`AlarmHandleLastMsg.infos[].types` = `"tts|way|result|sign|falsePos"`).

**Validaciones:** sin `sign` -> tip "Seleccione un módulo de procesamiento"; `(m1||m2)` exige contenido no vacio ("El contenido no puede estar en blanco"), >240 "Mensaje no puede exceder 240 caracteres!"; `m2` exige `way` ("Elija el método de identificación"); `m3` exige `report` ("Seleccione el método de informe"); sin alarmas seleccionadas "Seleccione la alarma que se procesará en el mensaje de alarma". En acciones individuales: `way=0` si no es bit1; `result=0` si no es bit2.

**Que alarmas se envian** (`getSelectedAlarmTableInfos`, l.1531), 4 origenes: (1) fila individual -> todas las no atendidas del vehiculo (`alarmHandleByVehiId`); (2) detalle -> guids elegidos (`alarmHandleByGuid`, permite re-atender una sola); (3) popup -> `dialogAlarmHandleByGuid`; (4) lote -> filas con check, historial del vehiculo menos las ya atendidas. Cada item: `{Guid, DevIDNO(=idno), InfoID(=recId), ArmType, ArmDesc, AccountID, Time(epoch s de startTime o endTime)}`; sin `Time` se descarta.

**Envio:** 1) `POST /report/alarm_appeal/getAlarmAppealByGuidStr` `{guidStr:"g1,g2"}` -> `data[{guid,approvalStatus}]`: se **excluyen** las alarmas con apelacion en curso (`approvalStatus != 3`); si no queda ninguna -> "The alarm has been appealed and cannot be processed [EN]"; 2) `POST {userServer}/2/124?jsession=<JSESSIONID>` cuerpo JSON:
```
{ "HandleFlag": sign, "TtsFlag": n, "AccountID": userId, "HandleInfo": "...",
  "HandleWay": n, "FalseArmReason": "verified|equipmentfailure|badweather|sensitivityHigh|other" (si way==5),
  "Result": n, "LIST": [ {Guid,DevIDNO,InfoID,ArmType,ArmDesc,AccountID,Time} ],
  "Types": "tts|way|result|sign|falsePos", "HmHandle": 1 (si isEnableAlarmRepeatProcessing) }
```
Respuesta `result==0` -> toast "Guardado Exitosamente!"; luego `GET /base/clearQueryCache`. Cliente: si bit1, `alarmHandleMap[guid]={handleInfo,handleWay}` y `mapAlarmHandled[guid]={content,handleWay,handleReport,handleTime(ms),MsgType,handleType}`; `handleAlarmClassSuccess(sign)` repinta (bit3 "Limpiar": quita las alarmas de la tabla y de `alarmStorage`; bit1 atendidas se muestran como "Procesado" y suman `armSumHandled`; "Empty processed" las quita). `clearHandledAlarm`=`isHaveRole(25)` (bit 25 de `alarmParam_`).
**Posible bug del original (no replicar):** el submit `clearAlarm` (alarmHandle.js ~l.593-660) construye `json` pero luego usa `datas.LIST`/`datas.HmHandle` sin declarar -> ReferenceError; el boton "Limpiar Alarma" del formulario probablemente no funciona; la limpieza operativa real es via "Un procesamiento" con m4 o los botones de la barra.

### 5.4 Permisos y configuracion que afectan a la tabla
| Control | Origen | Efecto |
|---|---|---|
| `isAlarmHandle()` | `isAdmin()||isMaster()||!isPermit(680)` (userRole.js:1449) | muestra columna/boton "Manejo de Alarma" |
| `isAlarmLinkageSupport()` | `isPermit(661)` | habilita linkage (video/sonido/seguir en mapa) |
| `isTalkbackSupport()` | `isPermit(623)` | solicitudes de intercom (type 127) |
| `isAlarmMaskSupport()` | `isPermit(662)` | bloqueo de alarmas (config) |
| `isHaveRole(25)` | bit 25 de `alarmParam_` | `clearHandledAlarm` |
| `isAiAlarmHandle/Alone` | bits 1/2 de `alarmParam_` | proceso IA propio / separado (pestana `safety`) |
| `isEnableAlarmRepeatProcessing()` | flag | envia `HmHandle=1` |
| `isEnableShieldIntercomPop()` | flag | no abrir popup de intercom |
| `isPolice()` / `isDispatcher()` / `isZSYRoadList()` / `isGovernmentHandle()` / `isEnableCheckPostRemind()` / `isGovernmentAction()` / `isEnableFuJian809()` / `isEnableShangHai809()` | roles/verticales | variantes de UI y filtros |
| `alarmShield` (CSV de tipos; este despliegue: 71 tipos) | `loadIndexCommData.alarmShield` + `AlarmShieldManager` | **bloquea** la alarma (no entra en tabla): `isAlarmShield(stType)`; si `shieldReport` cookie=1 anade 207,257,194,195,231,174,176,217,267,218,268,8,58,182,232,183,233,192,193,244,294,245,295,248,298 |
| `aiAlarmShield` (69 tipos) | idem | bloquea popup/aviso IA (y tambien la alarma por `isAlarmShield`->`isAiAlarmShield`) |
| `alarmOpenDialog`, `alarmLinkageOpenDialog` (CSV, null aqui) | idem | tipos que abren popup |
| `aiArmWinEnable` (0), `aiArmWinOccasion` (0 = al completar adjuntos, 1 = al recibir), `aiAlarmWinEnableString` (lista bloqueo de ventana) | idem | popup de seguridad activa |
| `protocol_` / `enableProtocolValue` (CSV de tipos de seguridad activa personalizados; `-1` = todos) | idem | **filtra** (`loadSafeAlarm`) las alarmas de seguridad no habilitadas (excepto plataforma, 638/688 y siempre 696,664) y define que subbotones existen |
| `alarmShieldVids` | GET `StandardVehicleAlarmShieldAction_getVehicleAlarmShield` | vehiculos silenciados |
| Cookies/LS: `AlarmRefInterval`, `RefreshInterval`, `EnableShowFaceVehiPanel`, `faceDialogSettings`, `governmentAlarmDialog`, `inspectAlarmDialog`, `open-alarm-company` | navegador | ver secciones |
IDs de permisos `privi=` del menu no mapean estos 680/661/662/623 (el menu `00-menu-servidor.txt` no los lista); su etiqueta ES no se pudo determinar (ver Huecos).

## 6. Linkage de alarmas, sonidos y avisos (`monitorAlarmMotion.js`)

- Carga (solo permiso 661): `GET StandardAlarmMotionAction_findAlarmMotion.action` -> `motions[]` indexados por `atp` (tipo de alarma). Campos usados: `atp` tipo, `enb` habilitado, `btm`/`etm` (hora de inicio/fin, segundos del dia en el primer elemento CSV), `ird` previsualizar video, `rtm` segundos de grabacion (0 => cierra al terminar la alarma, usa tipo de fin), `rch` mascara de canales (-1 todos; bit i = canal i), `sd` activar sonido, `sds` nombre del sonido, `uid` usuario dueno del sonido, `sam` seguir vehiculo en el mapa, `cp/cpch` captura (comentado/inactivo).
- Disparo: `doAlarmMotion(vehiIdno, armType, isEnd, packNumber, data)`: si hay motion y esta `enb` y la hora actual cae en [btm,etm] -> (a) video: `previewVideo(vehi, canal, null, rtm, {type, name, endType, alarmPackNumber})` si el dispositivo de video esta en linea y no es terminal de despacho y el lote no tiene todas las ventanas ocupadas; (b) sonido: cola `alarmSoundList` (max 100), reproduce `sounds/<uid>/<nombre doble-URIencoded>.mp3` (u `.ogg`) con `<audio>` HTML5; sondea `ended` cada 50 ms (sin HTML5: 2000 ms por sonido); sonidos por defecto (uid 0): `Alarm1, ErrorPassword, FindDevice, FindVideo, LostDevice, LostVideo, Msg, Photo`; (c) `sam==1`: `monitorStatus.selectVehicle(vehi, centrar...)` tras 200 ms, solo si es lote nuevo (`isNewAlarm`) o ya termino la ultima alarma. Una alarma de fin cierra el video con `ttxVideo.setWindowEndArmType`.
- Un lote nuevo (cambio de `alarmPackNumber`) vacia la cola de sonidos y ponderan `isNewAlarm`.
- Sonidos adicionales sin linkage: seguridad activa con voz activada (`monitorSafetyAlarmAudio`, hoy `false`) -> `{sd:1,sds:'Msg'}`; inspeccion/puesto de control (`initInspectTimer`, permiso `isEnableCheckPostRemind && isGovernmentAction`): cada **5000 ms** POST `/report/StanardReportGovernmentAction_detail.action?adminRecvPlatformType1=2&toMap=2&pagin=&begintime=<hoy 00:00:00>&endtime=<hoy 23:59:59>` con `{typeIdno:21,condiIdno:0}`; si `infos.length>0` suena `Alarm1`.
- Aviso visual: pestana/titulo en rojo (`ttx-subtip`, `#gps_alarm_title`, `footer-icon-tip` en V9), toasts Zui. Seguridad activa en index: icono `safety-bar-num` con contador de `safetyAlarmDataAll` (guids unicos de inicios) y parpadeo cuando sube (`setSafetyNum`).
- Los archivos `.mp3` no estan en el mirror (hueco).

## 7. Otros paneles de tiempo real de esta carpeta

### 7.1 Panel de control de rostros/placas (`monitorControlAlarm.js`, `#controlAlarmPanel` en Location.html)
Proposito: alarmas de lista de control (100 rostro, 150 rostro de plataforma, 144 placa). Visible si cookie `EnableShowFaceVehiPanel` es 1 o indefinida; arrastrable (Tdrag), cerrable. Pestanas `.control-list` (`data-value` 0 rostros, 1 placas, 2 sin casco). Entrada: `Event 'addControlAlarm'` (de `doRecvAlarm`) con `{alarm,data}`; descarta si `getControlPeopleById(p1|p3)`/`getControlVehiById(p1)` no existe; max 300 por tipo (FIFO). Tarjeta: foto capturada, similitud (rostro: `stType==100 ? p2 : p1/100`), nombre/tipo/direccion, botones "Ver" (abre `PoliceManagement/controllistPepoleNew/controllistPepoleNew.html?id=<guid>` 550x750, o `PoliceManagement/controlListPepole.html?...`, o `controlVehiDetail/controlVehiDetail.html?id=` 550x760) y "Map" (centra), burbuja en el mapa (`ttxMap.addV9FaceAlarm` con `Gps.mlng/mlat`). Imagen: evento `addControlFillImg` (de 638 p1 11397/11398 o 130 pk 100/144/150) -> cola `alarmImgPasingList`, `setTimeout 1000 ms` y `POST /media/queryMeidaImg` `{guids:[...]}` -> `data[{label,downloadUrl,alarmType}]` (`label`=guid; la union 100<->130 es por `srcTm` de 130 == `time` de 100). Ajustes `LS.faceDialogSettings {face_vehi_dialog, face_platform_dialog}` autoabren detalle.

### 7.2 Inspecciones / supervision superior (`InspectAlarm.js`, `governmentVehicleAlarm.js`, 113 info 21/28/29)
Tabla flexigrid "Inspeccionar lista": botones "Limpiar", "Ver" (`LocationManagement/inspectViewAlarmList.html`, 1280x600), check "Open pop-up window" (cookie `inspectAlarmDialog`, default true). Columnas: Operador, Plataforma, "hora de consulta", "hora de respuesta", tipo de objeto, id de mensaje, empresa, contenido, informacion de respuesta, cuenta de respuesta. Atencion: `OperationManagement/governmentHandle.html?type=21`. Carga inicial/refresco (si `isGovernmentHandle`): POST `/report/StanardReportGovernmentAction_detail.action?adminRecvPlatformType1=2&toMap=2&pagin=&begintime=&endtime=` `{typeIdno:21,condiIdno:0}` cada `10*60*60*1000` ms (10 h, valor del codigo).

### 7.3 Nivel de riesgo de vehiculo (`riskLevelVehicle.js`, vertical sustancias peligrosas)
Boton `#risk_level_query` (titulo "Nivel de riesgo") -> selector de vehiculo (`TrackManagement/selectVehicle.html?single=true`) -> `GET /StandardHttpSendAction_setRiskLevel.action?vehiIdno=<placa>` (pese al nombre es consulta; **no ejecutado**) -> `{code:200,data:{level(1-4),transportDocument{carNo,carType,enterprise,chemicalName,mass,chemicalPoisonous,chemicalInflammable,chemicalExplosive},weatherNow,sp,r25Of10..100,r150Of*,r1500Of*,r2Of*,r1Of*,rOf*,RdOf*,RljOf*,RsjOf*}}`. Colores nivel 4->1: `#00aaff,#ffc700,#ff7f00,#e80a01`. Simulacion: tipo (toxico/inflamable/explosivo/ninguno), severidad 10/40/70/100 %, parametros -> circulos concentricos en el mapa alrededor del vehiculo (radio en km*1000 o m segun parametro). Aviso de cambio de nivel por mensaje 113 info 70/71 (`safetyAlarmData`).

### 7.4 Solicitud de intercom (`talkRequestProcess.js`) ver 5.2.

## 8. Polling de estado/posicion (`index/common/vehicle-status-refresh.js`)

Objeto global `VehicleStatusRefresh`; `startTimer()` (index.js:2974, tras cargar vehiculos) arranca `runTimer` y `runGpsTimer`. Encadenados con `setTimeout` (no solapan; si hay excepcion se re-arma).

| Llamada | Intervalo | Request | Notas |
|---|---|---|---|
| Carga inicial `runIndexFirst` | una vez | `POST StandardPositionAction_statusEx.action?toMap=<n>&loadAll=1&vType=<v>` data `{devIdnos:"*"}` | `firstSuccess` espera `isLoadVehiList` (100 ms) |
| `run` (estado) | `flashInterval`: **10000 ms** si `pageclik=='weizhi'` (cookie/LS `RefreshInterval` en segundos), **20000 ms** en otras pestanas | `POST StandardPositionAction_statusEx.action?toMap=<n>[&loadAll=1]&vType=<v>` data `{devIdnos:"a,b,c"}` | `loadAll=1` cada **5 min** (`flashAllInterval`) con TODOS los dispositivos (dispatcher: `getAllDispatchDevIdnos`) |
| `runGps` | **60000 ms** | `POST /StandardPositionAction_refreshGpsStatus.action?convert=1&toMap=<n>` data `{devIdnos:"solo los en linea"}` | solo lat/lng/hora/ol/s1-s4/sp |
| `freshSelectVehiGps` | al cambiar vehiculo foco (guardia `freshGpsIng`) | igual que `runGps` | dispositivos del vehiculo seleccionado |
Politica (<=200 en linea): todos los en linea cada ciclo. >200 en linea: cada ciclo 200 (rotando `freshVehiArr` con `splice(0,200)`) + dispositivos del vehiculo seleccionado + nodos visibles del arbol (`getTreeVisibleVehicleNode`); si el mapa no tiene vehiculos al azar 200 (`getRandomArrayElements`). Si no hay `devIdnos`, se salta y re-arma. Error de red/`result!=0`: toast `monitor_flashVehicleError` "¡Falla en Refrescar Vehiculo!" (2 s) y el ciclo continua.

**Respuesta** `{result:0, status:[ {id:<devIdno>, ol, lng,lat,mlng,mlat,glng,glat, gt, sp, tsp, hx, lc, yl, s1..s4, t1..t4, gd, pk, net, ps(direccion), pt(protocolo), dt, ft, fdt, sn, lg(=2 => bloque largo: rt,ls,ct,ios,es,aq,adas1/2,dsm1/2,bsd1/2,fvs,dst,rfd,dvt,rft,fl,yn,cet,wc,tp), p1..p10, dsw,dswS,djn,dif,clc,wbl,ust(uso del vehiculo), lid,drid,dct,sfg,snm,sst (lineas), or,os,ov,ojt,ost,ojm (OBD), pu,pd,pc (pasajeros)... } ], zsyVehicleStatus[], zsyVehicleTask[] }` (mapeo `standardStatus.propertiesMap`, standardStatus.js:140). Los valores 0 pueden venir omitidos (el servidor no envia atributos en 0). Un dispositivo se actualiza solo si `gt` (hora GPS, 19 car.) cambio (`isEqualStatus`), esta en servicio (`isServicePeriod`) y no deshabilitado; `refreshGpsStatus` usa `setGpsStatus` (solo pos/hora/ol/s1-s4/sp). Tras aplicar: `execCallBack` (-> `monitorStatus.flashVehicleStatus`), `setTeamVehiNumAndOnlineNum`, `IndexCallEvent.flashVehicleStatusEnd`. Online/offline tambien llega por alarma 17/67 (`changeOnlineStatus` -> `updateOnline` + refresco del arbol, `flashUpdateOnline` 50 ms, `reflashTeamTreeTimer` 300 ms).

Otros timers de la pantalla: `reflashTeamTreeTimer` 300 ms; `reflashPaneVehicleInfoTimer` (panel de info del vehiculo, solo si el panel > 50 px y hay seleccionado); ambos con guardia `pageIsVisible` (Page Visibility API, index.js:4130). `rootElement.pageIsVisible` NO frena el polling de alarmas ni de estado, solo el repintado.

## 9. Catalogo de alarmas

### 9.1 Convenciones
- Codigo de **inicio** y de **fin** (`armEnd`; vacio = evento sin fin). Textos = `lang.alarm_name_<codigo>` en ES (`lang_es.js`); `[EN]` = no existe en ES, el cliente mostraria ingles/cadena vacia (el servidor ES real puede completarlos; verificar en vivo).
- Fuente: `AlarmManager.initObject` (alarmManager.js) con 844 combinaciones unicas (inicio,fin,clase) de todas las ramas (`trackBackShowMap`, `AlarmMaskLinkage`, `dailySummary`, lista completa, filtros por vertical/protocolo). La lista efectiva del usuario depende de `alarmFilter`, `isRemovePlatform`, `isRemoveSafety`, police y verticales; aqui se lista el universo.
- Etiquetas de clase (`AlarmManager.langs`): ver cabeceras 9.4. Clase de agrupacion de la **tabla** (no del catalogo) en 9.2.
- Texto de fila: `type` = texto del tipo (+ " Inicio/Fin" via `getAlarmStartEnd`) y `desc` generado por `getFormatMDVRAlarmString(armType)` (vehicleAlarm.js:7482, ~1200 codigos, helpers `getXxxAlarm` que arman `strType/strMark/strDesc`). Cuando `shieldReport`=1 (usuarios Keritong) los tipos 207,194,231,174,217,218,8,182,183,192,244,245,248 se muestran "desconocido".

### 9.2 Clasificacion de la tabla (`mapAlarmClassList`, tipo de INICIO -> clase)
| Clase (id DOM) | Codigos |
|---|---|
| Velocidad `overSpeedBase` | 11, 1315, 1316, 1317, 1318, 1346 |
| `overSpeedArea` | 200, 300 |
| `overSpeedLine` | 309 |
| `overSpeedTime` | 304, 314 |
| `overSpeedRoad` | 311, 1333, 1508, 1514 |
| Desplazamiento `offlineDisconnect` | 136, 1502-1506 |
| `nightAlarm` | 151, 1334, 1335, 1336, 1500, 1501 |
| Fatiga `fatigueAlarm` | 49, 306, 210, 1121, 1126-1129, 1319-1323 |
| `fatigueWarning` | 429, 1109 |
| Valla `fenceIn` | 27 · `fenceOut` 28 · `fenceLineDeviate` 214 |
| `fenceOther` | 29,30,31,32,33,34,12,211,212,213,302,823,1312 |
| Relojes `driverClock` | 442 |
| Seguridad activa | las de la clase del catalogo `activeSafety*`/`safetyPlatformAlarm` (cada `beginType` del catalogo -> su clase; ver 9.4), mas: 1429->`activeSafetyDsm`; 1428,1433,1436,1437,1438,1446->`activeSafetyOther`; 1441,1442->`safetyPlatformAlarm` |
| Otras `other_class_all` | 1018 explicito + **todo codigo sin clase** (si el codigo >= 600 sin clase, prueba clase de `codigo-100` y luego `codigo-50`, para fines de alarmas "fin") |
Clases "TODOS": `safety_class_all`, `overSpeed_class_all`, `fatigueDriving_class_all`, `displacement_nightAlarm`, `fence_class_all` (= union de sus hijas). Excluidas de todo: 638 (`mapRemoveAlarmClassList`). Seguridad activa en tabla = `mapSafetyAlarm` (9.3).

### 9.3 Seguridad activa (`mapSafetyAlarm`, inicio->fin)
Conjunto de 324 inicios definido en `monitorAlarm_cheetah.js:712-1190` = (casi) todas las entradas del catalogo con clase `activeSafety*` y `safetyPlatformAlarm` (340 en catalogo). Diferencias: se **anaden** 1319-1323 (fatiga por nivel, plataforma); **no entran** 664, 696, 1234, 1235, 1236, 1334, 1412, 1413, 1500-1506, 1603-1605, 6321-6323. Pares con fin distinto de inicio+50 se declaran uno a uno (p.ej. 636->636, 686->686, 530-537 sin fin, 637->687, 643, 719, 614-617, 628-631). `getSafetyAlarmClass()` deriva `{beginType,endType,classify}` del catalogo. Tipos de aviso/mensaje fuera de tabla: `alertAlarmTypes` 686,646,647,648,649,696,697,698,664 y `msgAlarmTypes` 638,688; lista negra 530-537.

### 9.4 Catalogo completo por clase (inicio / fin / texto ES)

#### `otherAlarm` — Otra Alarma (91)

| inicio | fin | texto ES |
|---|---|---|
| 1 | - | Alarma personalizada |
| 7 | 57 | Alarma tres veces de contraseña incorrecta |
| 8 | 58 | Alarma de incendio ilegal |
| 9 | 59 | Alarma de temperatura |
| 13 | 63 | Alarma anormal de la puerta del interruptor |
| 14 | 64 | Alarma de estacionamiento de horas extras |
| 14 | - | Alarma de estacionamiento de horas extras |
| 16 | 66 | Alarma ACC |
| 36 | - | Anti-hijacking alarm [EN] |
| 48 | - | Task free vehicle [EN] |
| 100 | - | Face control alarm [EN] |
| 116 | - | Recopilación de INFO del controlador notificada |
| 125 | - | Alarma de fatiga 84220 |
| 135 | - | Estadísticas de flujo de pasajeros |
| 138 | - | Descarga de área ilegal |
| 139 | - | Cubierta abierta de carro pesado (139) |
| 143 | - | Incidente de informe de identificación del conductor |
| 144 | - | Alarma de placa de distribución |
| 146 | - | En camino sin conexión |
| 147 | - | Evento de vehículo desconocido |
| 148 | - | Súper recordatorio |
| 149 | - | Temporary Road Alarm [EN] |
| 153 | 154 | Recopilación de alarma |
| 155 | 156 | Línea de corte de UPS |
| 159 | 160 | El panel frontal abierto es forzado a abrir |
| 166 | 167 | Alarma de SIM perdida |
| 178 | - | Curve Speeding Alarm [EN] |
| 180 | - | Straight Speeding Alarm [EN] |
| 182 | 232 | Desbloqueo del dispositivo |
| 182 | - | Desbloqueo del dispositivo |
| 183 | 233 | Dispositivo bloqueado |
| 183 | - | Dispositivo bloqueado |
| 184 | - | Aumento anormal del nivel del agua |
| 185 | - | Reducción anormal del nivel de agua |
| 192 | 193 | Baja concentración de oxígeno |
| 194 | 195 | Alarma de inducción de humo |
| 201 | 251 | Alerta temprana |
| 205 | 255 | Subtensión de alimentación principal |
| 206 | 256 | Fallo del suministro principal |
| 210 | 260 | Se agotó el tiempo de conducción acumulativo del día |
| 210 | - | Se agotó el tiempo de conducción acumulativo del día |
| 217 | 267 | Vehículos robados |
| 217 | - | Vehículos robados |
| 218 | 268 | Alarma de desplazamiento ilegal |
| 231 | 281 | Alarma de sobrepoblación de bus |
| 235 | 285 | (Presión de los neumáticos) Alarma de temperatura de los neumáticos |
| 236 | 286 | Alarma de error de configuración (presión de los neumáticos) |
| 237 | 287 | (Presión de los neumáticos) Alarma sin sensor |
| 238 | 288 | (Presión de los neumáticos) Alarma de bajo voltaje |
| 239 | - | Alarma de presión de neumáticos |
| 244 | 294 | Fallo de otro equipo de video |
| 245 | 295 | Umbral de grabación |
| 246 | 296 | Aceleración rápida |
| 247 | 297 | Desaceleración rápida |
| 248 | 298 | Conducción anormal |
| 331 | - | Operational state change events [EN] |
| 411 | - | Tarjeta desconectada |
| 442 | - | Deslizar controlador |
| 443 | - | Deslizamiento del estudiante |
| 445 | 495 | Alarma de comportamiento de conducción peligroso |
| 600 | - | Forward Collision Warning |
| 601 | - | Forward Collision Alarm |
| 602 | - | Lane Departure Warning |
| 603 | - | Lane Departure Alarm |
| 618 | - | Fatigue driving warning |
| 619 | - | Fatigue Driving Alarm |
| 621 | - | Handheld to make and receive calls to alarm |
| 623 | - | Smoking Alarm |
| 640 | - | Infrared blocking sunglasses failure alarm |
| 703 | - | Alarm without looking ahead for a long time |
| 709 | - | Alarm when the driver is not in the driving position |
| 735 | - | Occlusion failure alarm |
| 1000 | 1050 | Alarma de reenvío |
| 1001 | 1051 | Alarma inversa |
| 1013 | - | Passenger temperature abnormality alarm [EN] |
| 1014 | - | Passengers do not wear masks and alarm [EN] |
| 1015 | 1065 | Passenger alarm [EN] |
| 1018 | - | Door Magnetic Status Alarm [EN] |
| 1018 | 1068 | Door Magnetic Status Alarm [EN] |
| 1113 | - | Driver's normal shift handover event(Platform) [EN] |
| 1114 | - | Driver's wrong shift handover incident(Platform) [EN] |
| 1249 | - | The driver did not press the inspection button to trigger the alarm [EN] |
| 1324 | 1374 | Weight Increase Alarm [EN] |
| 1325 | 1375 | Weight reduction alarm [EN] |
| 1433 | 1483 | Students brush their faces [EN] |
| 1436 | 1486 | Anti legacy alarm [EN] |
| 1437 | 1487 | Overload alarm [EN] |
| 1438 | 1488 | Passenger's seat belt not fastened alarm [EN] |
| 1446 | 1496 | Photos are not qualified [EN] |
| 9999 | - | Sobrecarga |
| -100 | - | No grabar imágenes |

#### `activeSafetyDriverIdentification` — Identificación del conductor (13)

| inicio | fin | texto ES |
|---|---|---|
| 511 | 561 | Alarma de falla de lectura del certificado de calificación de la tarjeta IC |
| 636 | - | Evento de identificación del conductor (plataforma) |
| 643 | - | Evento de identificación del conductor |
| 646 | - | Evento de informe de identificación de comparación de tarjetas |
| 647 | - | Evento de informe de identificación de comparación de patrulla |
| 648 | - | Evento de informe de identificación de la relación de ignición |
| 649 | - | Dejar el retorno para comparar el evento del informe de identidad |
| 664 | - | Discrepancia de ID de persona (plataforma) |
| 686 | - | Verificación dinámica (plataforma) |
| 696 | - | Evento de identificación del conductor |
| 697 | - | Incidente de identidad de informe de signos faciales |
| 698 | - | Evento de identificación de publicación de verificación dinámica |
| 699 | - | Informe de resultados de comparación de controladores |

#### `activeSafetyVehicleOperationMonitoring` — Operación del vehículo (6)

| inicio | fin | texto ES |
|---|---|---|
| 512 | 562 | Alarma de exceso de velocidad |
| 513 | 563 | Alarma de desviación de ruta |
| 514 | 564 | Alarma de zona / sección de carretera prohibida |
| 515 | 565 | Alarma de accidente |
| 523 | 573 | Operación del vehículo de inspección de la plataforma |
| 524 | 574 | Comportamiento de conducción de inspección de la plataforma |

#### `activeSafetyEquipmentFailureMonitoring` — Fallo del equipo (7)

| inicio | fin | texto ES |
|---|---|---|
| 516 | 566 | Alarma anormal de la memoria principal |
| 517 | 567 | Alarma anormal de memoria de respaldo |
| 518 | 568 | Alarma de señal de satélite anormal |
| 519 | 569 | Alarma de señal de comunicación anormal |
| 520 | 570 | Alarma de bajo voltaje de la batería de respaldo |
| 521 | 571 | Alarma de falla de batería de respaldo |
| 522 | 572 | Alarma de falla del módulo de certificado de calificación de la tarjeta IC |

#### `activeSafetyDsm` — DSM (100)

| inicio | fin | texto ES |
|---|---|---|
| 510 | 560 | Alarma por discrepancia fiscalNivel uno |
| 525 | 575 | Reproducir teléfono celularNivel uno |
| 526 | 576 | Evento de captura de encendido |
| 541 | 591 | Reproducir teléfono celularNivel dos |
| 618 | 668 | Alarma de fatiga fisiológicaNivel uno |
| 619 | 669 | Alarma de fatiga fisiológicaNivel dos |
| 620 | 670 | Llamar alarmaNivel uno |
| 621 | 671 | Llamar alarmaNivel dos |
| 622 | 672 | Alarma de fumarNivel uno |
| 623 | 673 | Alarma de fumarNivel dos |
| 624 | 674 | Alarma de conducción distraídaNivel uno |
| 625 | 675 | Alarma de conducción distraídaNivel dos |
| 626 | 676 | Alarma anormal del conductorNivel uno |
| 627 | 677 | Alarma anormal del conductorNivel dos |
| 628 | - | Evento de captura automáticaNivel uno |
| 629 | - | Evento de captura automáticaNivel dos |
| 630 | - | Evento de cambio de controladorNivel uno |
| 631 | - | Evento de cambio de controladorNivel dos |
| 639 | 689 | Fallo de gafas de solNivel uno |
| 640 | 690 | Fallo de gafas de solNivel dos |
| 641 | 691 | Tarjeta IC del controlador anormalNivel uno |
| 642 | 692 | Tarjeta IC del controlador anormalNivel dos |
| 643 | - | Evento de identificación del conductor |
| 644 | 694 | Alarma de agua potableNivel uno |
| 645 | 695 | Alarma de agua potableNivel dos |
| 702 | 752 | No mire hacia adelante por mucho tiempoNivel uno |
| 703 | 753 | No mire hacia adelante por mucho tiempoNivel dos |
| 704 | 754 | El sistema no funcionaNivel uno |
| 705 | 755 | El sistema no funcionaNivel dos |
| 706 | 756 | Alarma de cinturón de seguridad desabrochadoNivel uno |
| 707 | 757 | Alarma de cinturón de seguridad desabrochadoNivel dos |
| 708 | 758 | Alarma de conductor no detectadoNivel uno |
| 709 | 759 | Alarma de conductor no detectadoNivel dos |
| 710 | 760 | Alarma de ambas manos fuera del volanteNivel uno |
| 711 | 761 | Alarma de ambas manos fuera del volanteNivel dos |
| 717 | 767 | Alarma de falla de la función de monitoreo del comportamiento del conductorNivel uno |
| 718 | 768 | Alarma de falla de la función de monitoreo del comportamiento del conductorNivel dos |
| 719 | - | Identidad anormal del conductor |
| 734 | 784 | Alarma de oclusión de sondaNivel uno |
| 735 | 785 | Alarma de oclusión de sondaNivel dos |
| 736 | 786 | Alarma de conducción de sustituciónNivel uno |
| 737 | 787 | Alarma de conducción de sustituciónNivel dos |
| 738 | 788 | Alarma de conducción de horas extrasNivel uno |
| 739 | 789 | Alarma de conducción de horas extrasNivel dos |
| 745 | 795 | Alarma de volante de una manoNivel uno |
| 746 | 796 | Alarma de volante de una manoNivel dos |
| 842 | - | Incidente de captura de rostro del conductor |
| 843 | - | Evento de retorno del controlador |
| 844 | - | Evento de falla de autenticación de identidad |
| 845 | 895 | Alarma de conducción prolongadaNivel uno |
| 846 | 896 | Alarma de conducción prolongadaNivel dos |
| 847 | - | Evento de éxito de autenticación de identidad |
| 1200 | 1250 | Alarma de fatiga fisiológicaNivel 3 |
| 1201 | 1251 | Alarma de conducción distraídaNivel 3 |
| 1202 | 1252 | Alarma de fumarNivel 3 |
| 1203 | 1253 | Llamar alarmaNivel 3 |
| 1204 | 1254 | Alarma de ambas manos fuera del volanteNivel 3 |
| 1205 | 1255 | Alarma de cinturón de seguridad desabrochadoNivel 3 |
| 1206 | 1256 | Alarma anormal del conductorNivel 3 |
| 1226 | 1276 | Prueba de vino finoNivel uno |
| 1227 | 1277 | Prueba de vino finoNivel dos |
| 1228 | 1278 | Sin prueba de vinoNivel uno |
| 1229 | 1279 | Sin prueba de vinoNivel dos |
| 1230 | 1280 | Después de conducir en estado de ebriedadNivel uno |
| 1231 | 1281 | Después de conducir en estado de ebriedadNivel dos |
| 1232 | 1282 | Conducir en estado de ebriedadNivel uno |
| 1233 | 1283 | Conducir en estado de ebriedadNivel dos |
| 1238 | 1288 | Número de prohibiciones de 1 a 4 en puntoNivel uno |
| 1239 | 1289 | Número de prohibiciones de 1 a 4 en puntoNivel dos |
| 1404 | 1454 | IC Card Reading Failure Alarm [EN]Nivel uno |
| 1405 | 1455 | IC Card Reading Failure Alarm [EN]Nivel dos |
| 1408 | 1458 | Continuous Overtime Driving [EN]Nivel uno |
| 1409 | 1459 | Continuous Overtime Driving [EN]Nivel dos |
| 1410 | 1460 | Continuous Prohibition Traffic At Night [EN]Nivel uno |
| 1411 | 1461 | Continuous Prohibition Traffic At Night [EN]Nivel dos |
| 1429 | 1479 | Driver Not Wearing Mask [EN] |
| 1434 | 1484 | No mire hacia adelante por mucho tiempoNivel 3 |
| 1435 | 1485 | Alarma de conductor no detectadoNivel 3 |
| 1447 | 1497 | Alarma por discrepancia fiscalNivel dos |
| 1448 | 1498 | Alarma por discrepancia fiscalNivel 3 |
| 618-619 | 668 | Alarma de fatiga fisiológica |
| 620-621 | 670 | Llamar alarma |
| 622-623 | 672 | Alarma de fumar |
| 624-625 | 674 | Alarma de conducción distraída |
| 626-627 | 676 | Alarma anormal del conductor |
| 630-631 | - | Evento de cambio de controlador |
| 639-640 | 689 | Fallo de gafas de sol |
| 641-642 | 691 | Tarjeta IC del controlador anormal |
| 644-645 | 694 | Alarma de agua potable |
| 702-703 | 752 | No mire hacia adelante por mucho tiempo |
| 704-705 | 754 | El sistema no funciona |
| 706-707 | 756 | Alarma de cinturón de seguridad desabrochado |
| 708-709 | 758 | Alarma de conductor no detectado |
| 710-711 | 760 | Alarma de ambas manos fuera del volante |
| 717-718 | 767 | Alarma de falla de la función de monitoreo del comportamiento del conductor |
| 734-735 | 784 | Alarma de oclusión de sonda |
| 736-737 | 786 | Alarma de conducción de sustitución |
| 738-739 | 788 | Alarma de conducción de horas extras |
| 745-746 | 795 | Alarma de volante de una mano |
| 845-846 | 895 | Alarma de conducción prolongada |

#### `activeSafetyZnjc` — ID (12)

| inicio | fin | texto ES |
|---|---|---|
| 527 | 577 | Cinturones de seguridad del pasajero no inspeccionados |
| 528 | 578 | Cinturones de seguridad del pasajero inspeccionados |
| 529 | 579 | Movimiento nocturno |
| 545 | 595 | Over Road Load [EN] |
| 549 | 599 | Over Vehilce Load [EN] |
| 740 | 790 | Advertencia de sobrecarga del automóvilNivel uno |
| 741 | 791 | Advertencia de sobrecarga del automóvilNivel dos |
| 742 | 792 | Alarma de pasajeros fuera del sitioNivel uno |
| 743 | 793 | Alarma de pasajeros fuera del sitioNivel dos |
| 1237 | 1287 | Over Limit Height [EN] |
| 740-741 | 790 | Advertencia de sobrecarga del automóvil |
| 742-743 | 792 | Alarma de pasajeros fuera del sitio |

#### `activeSafetyProximity` — BSD (15)

| inicio | fin | texto ES |
|---|---|---|
| 633 | 683 | Alarma de aproximación trasera |
| 634 | 684 | Alarma de aproximación en la parte trasera izquierda |
| 635 | 685 | Alarma de cierre trasero derecho |
| 747 | 797 | Alarma de nivel 1 de persiana derecha |
| 748 | 798 | Alarma de nivel 2 de persiana derecha |
| 749 | 799 | Alarma de nivel 3 de persiana derecha |
| 1234 | 1284 | Ahead Blind Zone Alarm [EN]Nivel uno |
| 1235 | 1285 | Ahead Blind Zone Alarm [EN]Nivel dos |
| 1414 | 1464 | Right Blind Spot Alarm [EN] |
| 1415 | 1465 | Front Blind Spot Alarm [EN] |
| 1432 | 1482 | Right Front Proximity Alarm [EN] |
| 1444 | - | Forward approach alarm [EN] |
| 1445 | - | Right turn without stopping or insufficient parking time [EN] |
| 1603 | - | Left turn without stopping or insufficient parking time [EN] |
| 1604 | - | Reverse alarm [EN] |

#### `activeSafetyActiveBraking` — AEBS [EN] (4)

| inicio | fin | texto ES |
|---|---|---|
| 1600 | - | Forward radar level one alarm [EN] |
| 1601 | - | Forward radar secondary alarm [EN] |
| 1602 | - | Forward radar level three alarm [EN] |
| 1605 | - | Active braking [EN] |

#### `activeSafetyFierce` — FD (23)

| inicio | fin | texto ES |
|---|---|---|
| 720 | 770 | Alarma acelerada |
| 721 | 771 | Alarma de desaceleración rápida |
| 722 | 772 | Alarma de giro brusco |
| 723 | 773 | Alarma de velocidad de ralentí |
| 724 | 774 | Alarma de llama anormal |
| 725 | 775 | Alarma de inercia neutral |
| 726 | 776 | Alarma de vuelco del motor |
| 1236 | 1286 | Alarma de Volcado |
| 1242 | 1292 | Alarma de Colision |
| 1243 | 1293 | Start Up [EN] |
| 1244 | 1294 | Stop [EN] |
| 1416 | 1466 | IO_1 [EN] |
| 1417 | 1467 | IO_2 [EN] |
| 1418 | 1468 | IO_3 [EN] |
| 1419 | 1469 | IO_4 [EN] |
| 1420 | 1470 | IO_5 [EN] |
| 1421 | 1471 | IO_6 [EN] |
| 1422 | 1472 | IO_7 [EN] |
| 1423 | 1473 | IO_8 [EN] |
| 1424 | 1474 | IO_9 [EN] |
| 1425 | 1475 | IO_10 [EN] |
| 1426 | 1476 | IO_11 [EN] |
| 1427 | 1477 | IO_12 [EN] |

#### `activeSafetyAdas` — ADAS (78)

| inicio | fin | texto ES |
|---|---|---|
| 530 | 580 | Alarma en la lista negraNivel uno |
| 531 | 581 | Alarma en la lista negraNivel dos |
| 532 | 582 | Alarma en lista blancaNivel uno |
| 533 | 583 | Alarma en lista blancaNivel dos |
| 534 | 584 | Autorizar alarmaNivel uno |
| 535 | 585 | Autorizar alarmaNivel dos |
| 536 | 586 | Desautorizar alarmaNivel uno |
| 537 | 587 | Desautorizar alarmaNivel dos |
| 542 | 592 | Alarma de detección de peatones Pasillo del carroNivel uno |
| 543 | 593 | Alarma de detección de peatones Pasillo del carroNivel dos |
| 600 | 650 | Alarma de colisión frontalNivel uno |
| 601 | 651 | Alarma de colisión frontalNivel dos |
| 602 | 652 | Alarma de desviación de carrilNivel uno |
| 603 | 653 | Alarma de desviación de carrilNivel dos |
| 604 | 654 | Distancia del automóvil cerca de la alarmaNivel uno |
| 605 | 655 | Distancia del automóvil cerca de la alarmaNivel dos |
| 606 | 656 | Alarma de colisión de peatonesNivel uno |
| 607 | 657 | Alarma de colisión de peatonesNivel dos |
| 608 | 658 | Variación frecuenteNivel uno |
| 609 | 659 | Variación frecuenteNivel dos |
| 610 | 660 | Alarma de rebasamiento para señales de tráficoNivel uno |
| 611 | 661 | Alarma de rebasamiento para señales de tráficoNivel dos |
| 612 | 662 | Alarma de barreraNivel uno |
| 613 | 663 | Alarma de barreraNivel dos |
| 614 | - | Evento de identificación de señales de tráficoNivel uno |
| 615 | - | Evento de identificación de señales de tráficoNivel dos |
| 616 | - | Evento de instantánea activaNivel uno |
| 617 | - | Evento de instantánea activaNivel dos |
| 700 | 750 | Advertencia de velocidad en curvaNivel uno |
| 701 | 751 | Advertencia de velocidad en curvaNivel dos |
| 715 | 765 | Alarma de falla de la función de asistencia a la conducciónNivel uno |
| 716 | 766 | Alarma de falla de la función de asistencia a la conducciónNivel dos |
| 728 | 778 | Alarma de intersección pasada rápidamenteNivel uno |
| 729 | 779 | Alarma de intersección pasada rápidamenteNivel dos |
| 730 | 780 | Alarma de cambio de línea continuaNivel uno |
| 731 | 781 | Alarma de cambio de línea continuaNivel dos |
| 732 | 782 | Alarma de recordatorio de falla del equipoNivel uno |
| 733 | 783 | Alarma de recordatorio de falla del equipoNivel dos |
| 839 | 889 | Lanzamiento en la carretera |
| 840 | 890 | Advertencia de colisión de vehículo delantero a baja velocidadNivel uno |
| 841 | 891 | Advertencia de colisión de vehículo delantero a baja velocidadNivel dos |
| 1207 | 1257 | Alarma de colisión frontalNivel 3 |
| 1208 | 1258 | Distancia del automóvil cerca de la alarmaNivel 3 |
| 1209 | 1259 | Alarma de desviación de carrilNivel 3 |
| 1210 | 1260 | Alarma de colisión de peatonesNivel 3 |
| 1211 | 1261 | Alarma de detección de punto ciegoNivel uno |
| 1212 | 1262 | Alarma de detección de punto ciegoNivel dos |
| 1213 | 1263 | Alarma de detección de punto ciegoNivel 3 |
| 1214 | 1264 | Alarma de límite de velocidadNivel uno |
| 1215 | 1265 | Alarma de límite de velocidadNivel dos |
| 1216 | 1266 | Alarma de límite de velocidadNivel 3 |
| 1217 | 1267 | Alarma de límite altoNivel uno |
| 1218 | 1268 | Alarma de límite altoNivel dos |
| 1219 | 1269 | Alarma de límite altoNivel 3 |
| 1220 | 1270 | Alarma de límite de anchoNivel uno |
| 1221 | 1271 | Alarma de límite de anchoNivel dos |
| 1222 | 1272 | Alarma de límite de anchoNivel 3 |
| 1223 | 1273 | Alarma de límite de pesoNivel uno |
| 1224 | 1274 | Alarma de límite de pesoNivel dos |
| 1225 | 1275 | Alarma de límite de pesoNivel 3 |
| 1400 | 1450 | Collision Rollover Alarm [EN]Nivel uno |
| 1401 | 1451 | Collision Rollover Alarm [EN]Nivel dos |
| 1402 | 1452 | Impolite Pedestrians At Intersections [EN]Nivel uno |
| 1403 | 1453 | Impolite Pedestrians At Intersections [EN]Nivel dos |
| 1439 | 1489 | SOS Active Alarm [EN]Nivel uno |
| 1440 | 1490 | SOS Active Alarm [EN]Nivel dos |
| 600-601 | 650 | Alarma de colisión frontal |
| 602-603 | 652 | Alarma de desviación de carril |
| 604-605 | 654 | Distancia del automóvil cerca de la alarma |
| 606-607 | 656 | Alarma de colisión de peatones |
| 608-609 | 658 | Variación frecuente |
| 610-611 | 660 | Alarma de rebasamiento para señales de tráfico |
| 612-613 | 662 | Alarma de barrera |
| 700-701 | 750 | Advertencia de velocidad en curva |
| 715-716 | 765 | Alarma de falla de la función de asistencia a la conducción |
| 728-729 | 778 | Alarma de intersección pasada rápidamente |
| 730-731 | 780 | Alarma de cambio de línea continua |
| 732-733 | 782 | Alarma de recordatorio de falla del equipo |

#### `activeSafetySatellite` — SP (6)

| inicio | fin | texto ES |
|---|---|---|
| 727 | 777 | Alarma de velocidad de umbral excedida |
| 744 | 794 | Excediendo la alarma de límite de velocidad en la carretera |
| 1406 | 1456 | Continuous Exceeding Threshold Speed [EN] |
| 1407 | 1457 | Continuous Exceeding Road Speed Limit [EN] |
| 1412 | 1462 | Threshold Speed Alarm Exceeded [EN] |
| 1413 | 1463 | Exceeding The Road Speed Limit Alarm [EN] |

#### `activeSafetyOther` — Otra Alarma (6)

| inicio | fin | texto ES |
|---|---|---|
| 1428 | 1478 | Student swiping card [EN] |
| 1433 | 1483 | Students brush their faces [EN] |
| 1436 | 1486 | Anti legacy alarm [EN] |
| 1437 | 1487 | Overload alarm [EN] |
| 1438 | 1488 | Passenger's seat belt not fastened alarm [EN] |
| 1446 | 1496 | Photos are not qualified [EN] |

#### `muckAlarm` — Alarma de camión sucio (38)

| inicio | fin | texto ES |
|---|---|---|
| 448 | 498 | Desinstalar el área ofensiva |
| 449 | 499 | Cubierta de vehículo pesado sin cerrar |
| 530 | 580 | Alarma en la lista negra |
| 531 | 581 | Alarma en la lista negra |
| 532 | 582 | Alarma en lista blanca |
| 533 | 583 | Alarma en lista blanca |
| 534 | 584 | Autorizar alarma |
| 535 | 585 | Autorizar alarma |
| 536 | 586 | Desautorizar alarma |
| 537 | 587 | Desautorizar alarma |
| 546 | 596 | Break the Ban [EN] |
| 547 | 597 | ACC Ignition [EN] |
| 548 | 598 | Invalid Heavy Vehicle Approval Certificate [EN] |
| 817 | 867 | Rapidez en trampas |
| 818 | 868 | Hacer trampa en la caja de interruptores |
| 819 | 869 | El GPS no localiza durante mucho tiempo |
| 820 | 870 | Alarma anormal de lona |
| 821 | 871 | Alarma anormal de elevación |
| 822 | 872 | Alarma anormal sin carga pesada |
| 823 | 873 | Alarma de valla electrónica de entrada y salida |
| 824 | 874 | Levantar trampa |
| 825 | 875 | Truco de lona |
| 826 | 876 | Truco vacío y pesado |
| 827 | 877 | Truco GPS |
| 828 | 878 | ECU Cheat |
| 829 | 879 | Alarma de corte de línea de velocidad |
| 830 | 880 | Alarma de conducción sin sellar (vehículo pesado) |
| 831 | 881 | Levante ilegal |
| 832 | 882 | Sin documentar |
| 833 | 883 | Credenciales no válidas |
| 834 | 884 | Contrabando |
| 835 | 885 | Fuera de límites |
| 836 | 886 | Restricción de coche bloqueado |
| 837 | 887 | Restricción de límite de velocidad |
| 838 | 888 | Ascensor restringido |
| 1240 | 1290 | Unloading Alarm [EN] |
| 1241 | 1291 | Loading Alarm [EN] |
| 1245 | 1295 | Overload Alarm [EN] |

#### `speendAlarm` — Alarma de exceso de velocidad / fatiga (4)

| inicio | fin | texto ES |
|---|---|---|
| 11 | 61 | Alarma de exceso de velocidad |
| 49 | 99 | Conducir por fatiga |
| 428 | 478 | Advertencia de exceso de velocidad |
| 429 | 479 | Advertencia de conducción por fatiga |

#### `fenceAlarm` — Alarma Geocerca (14)

| inicio | fin | texto ES |
|---|---|---|
| 12 | 62 | Alarma transfronteriza |
| 27 | 77 | Dentro de la alarma de cerca |
| 28 | 78 | Alarma de valla exterior |
| 29 | 79 | Exceso de velocidad en la cerca |
| 30 | 80 | Valla de salida de exceso de velocidad |
| 31 | 81 | Baja velocidad hacia la cerca |
| 32 | 82 | Valla de salida de baja velocidad |
| 33 | 83 | Estacionar en la cerca |
| 34 | 84 | Cerca de estacionamiento |
| 200 | 250 | Alarma regional de exceso de velocidad |
| 211 | 261 | Alarma fuera del área |
| 212 | 262 | Fuera de línea |
| 213 | 263 | Carreteras y falta de tiempo o demasiado largo |
| 214 | 264 | Desviación de ruta |

#### `operateAlarm` — Alarma de Operacion (2)

| inicio | fin | texto ES |
|---|---|---|
| 2 | 52 | Alarma de botón de emergencia |
| 6 | 56 | Alarma de puerta ilegal |

#### `faultAlarm` — Alarma de Falla (15)

| inicio | fin | texto ES |
|---|---|---|
| 18 | 68 | Alarma de pérdida de señal GPS |
| 45 | 85 | GPS no válido |
| 202 | 252 | Fallo del módulo GNSS |
| 203 | 253 | Antena GNSS perdida o cortada |
| 204 | 254 | Cortocircuito de antena GNSS |
| 207 | 257 | LCD o falla de pantalla |
| 208 | 258 | Fallo del módulo TTS |
| 209 | 259 | Mal funcionamiento de la cámara |
| 209 | - | Mal funcionamiento de la cámara |
| 215 | 265 | Fallo de VSS |
| 405 | 455 | Fallo del equipo |
| 538 | 588 | Alarma de bajo voltaje de la batería de respaldo |
| 539 | 589 | Alarma de falla de batería de respaldo |
| 540 | 590 | Alarma de falla de memoria de respaldo |
| 712 | 762 | Fallo del módulo de la tarjeta IC de permiso de transporte por carretera |

#### `fuelAlarm` — Alarma de Combustible (3)

| inicio | fin | texto ES |
|---|---|---|
| 46 | 86 | Agregar alarma de combustible |
| 47 | 87 | Alarma de reducción de aceite |
| 216 | 266 | Excepción de combustible |

#### `gSensor` — Alarma del sensor G (7)

| inicio | fin | texto ES |
|---|---|---|
| 219 | 269 | Alarma de vuelco de colisión |
| 246 | 296 | Aceleración rápida |
| 247 | 297 | Desaceleración rápida |
| 439 | 489 | GSensor Start |
| 440 | 490 | GSensor Stop |
| 441 | 491 | GSensor RollOver |
| 444 | 494 | Giro cerrado |

#### `platformAlarm` — Alarma de Plataforma (96)

| inicio | fin | texto ES |
|---|---|---|
| 136 | - | Desplazamiento sin conexión (plataforma) |
| 140 | - | Advertencia fuera de línea (plataforma) |
| 141 | 142 | Prohibida ninguna orden de tráfico por la noche (plataforma) |
| 145 | - | Tiempo de conducción agotado (plataforma) |
| 150 | - | Control de alarma de reconocimiento facial |
| 151 | 152 | Operación por la mañana temprano (plataforma) |
| 220 | - | Passenger Vehicles Prohibited [EN] |
| 221 | - | Mountain Road Prohibited [EN] |
| 231 | - | Alarma de sobrepoblación de bus |
| 300 | 350 | Alarma de exceso de velocidad regional (plataforma) |
| 301 | 351 | Alarma regional de baja velocidad (plataforma) |
| 302 | 352 | Área de entrada y salida (plataforma) |
| 303 | 353 | Desplazamiento de línea (plataforma) |
| 304 | 354 | Alarma de exceso de velocidad de período (plataforma) |
| 305 | 355 | Periodo de alarma de baja velocidad (plataforma) |
| 306 | 356 | Conducción por fatiga (plataforma) |
| 307 | 357 | Estacionamiento en horas extras (plataforma) |
| 308 | 358 | La alarma de monitoreo de punto clave (plataforma) |
| 309 | 359 | Alarma de exceso de velocidad de línea (plataforma) |
| 310 | 360 | Alarma de exceso de velocidad de línea baja (plataforma) |
| 311 | 361 | Alarma de exceso de velocidad de clase de carretera (plataforma) |
| 312 | 362 | GPS drift alarm (platform) [EN] |
| 313 | 363 | Track discontinuity alarm (platform) [EN] |
| 314 | 364 | Alarma de exceso de velocidad nocturna (plataforma) |
| 326 | 376 | Alarma anormal de señal ACC (plataforma) |
| 327 | 377 | Alarma de excepción de información de ubicación (plataforma) |
| 328 | 378 | Fuera de línea anormal a largo plazo (plataforma) |
| 329 | - | 809 Connection Disconnection Alarm (platform) [EN] |
| 332 | 382 | Sobrecarga de carga (plataforma) |
| 333 | 383 | Área de apertura ilegal (plataforma) |
| 340 | 390 | Recopilar alarma (plataforma) |
| 341 | 391 | Advertencia de punto de acceso (plataforma) |
| 342 | 392 | Alarma de punto de acceso (plataforma) |
| 343 | - | Alarma de conductor ilegal (plataforma) |
| 344 | - | Bus Overrun (Platform) |
| 348 | 398 | Levantamiento ilegal regional (plataforma) |
| 544 | - | Alarma de embargo vencida (plataforma) |
| 1101 | - | GPS interrumpido (plataforma) |
| 1103 | - | Alarma de positivos (plataforma) |
| 1105 | - | Falsa alarma (plataforma) |
| 1107 | - | Waypoint (plataforma) |
| 1109 | - | Advertencia de conducción por fatiga (plataforma) |
| 1109 | 1110 | Advertencia de conducción por fatiga (plataforma) |
| 1113 | - | ControladorNormal shift handover [EN] |
| 1114 | - | ControladorHandover at the wrong time [EN] |
| 1121 | - | Cumulative fatigue (platform) [EN] |
| 1126 | - | Daytime fatigue [EN] |
| 1127 | - | Night fatigue [EN] |
| 1128 | - | Day Fatigue (Platform)  [EN] |
| 1129 | - | Night Fatigue (Platform)  [EN] |
| 1134 | - | Tiempo de recordatorio de vencimiento (plataforma) |
| 1141 | - | Shutdown and travel ban alarm (platform) [EN] |
| 1142 | - | Figure passenger flow statistics (platform) [EN] |
| 1312 | 1362 | Area Overtime Parking (platform) [EN] |
| 1313 | - | Non-key area area gathering alarm (platform) [EN] |
| 1314 | - | Vehicle Abnormal Offline Reminder(platform) [EN] |
| 1314 | 1364 | Vehicle Abnormal Offline Reminder(platform) [EN] |
| 1315 | 1365 | Platform Speeding Level 1 [EN] |
| 1316 | 1366 | Platform Speeding Level 2  [EN] |
| 1317 | 1367 | Platform Speeding Level 3  [EN] |
| 1318 | 1368 | Platform Speeding Level 4  [EN] |
| 1319 | - | Platform Tired Driving Level 1  [EN] |
| 1319 | 1369 | Platform Tired Driving Level 1  [EN] |
| 1320 | - | Platform Tired Driving Level 2  [EN] |
| 1320 | 1370 | Platform Tired Driving Level 2  [EN] |
| 1321 | - | Platform Tired Driving Level 3  [EN] |
| 1321 | 1371 | Platform Tired Driving Level 3  [EN] |
| 1322 | - | Platform Tired Driving Level 4  [EN] |
| 1322 | 1372 | Platform Tired Driving Level 4  [EN] |
| 1323 | - | Platform Tired Driving Level 5  [EN] |
| 1323 | 1373 | Platform Tired Driving Level 5  [EN] |
| 1333 | - | Road Level Speeding Warning (Platform) [EN] |
| 1334 | - | Ledger Operation (Platform) [EN]Nivel uno |
| 1335 | - | Ledger Operation (Platform) [EN]Nivel dos |
| 1336 | - | Ledger Operation (Platform) [EN]Nivel 3 |
| 1346 | 1396 | Platform Speeding Level 5  [EN] |
| 1347 | - | Regional Aggregation Early Warning in Non-Key Areas (Platform) [EN] |
| 1348 | - | Illegal boarding alarm(platform) [EN] |
| 1349 | - | Illegal alighting alarm(platform) [EN] |
| 1430 | 1480 | Entering Leaving Epidemic Area(Platform) [EN] |
| 1431 | 1481 | Car Alarm In Epidemic Area(Platform) [EN] |
| 1441 | 1491 | Frequent platform alarms Level 1 [EN] |
| 1442 | 1492 | Frequent platform alarms Level 2 [EN] |
| 1443 | - | Platform impact warning [EN] |
| 1500 | - | Ledger Operation (Platform) [EN]Nivel 4 |
| 1501 | - | Ledger Operation (Platform) [EN]Nivel 5 |
| 1502 | 1552 | Platform Offline Displacement Alarm [EN]Nivel uno |
| 1503 | 1553 | Platform Offline Displacement Alarm [EN]Nivel dos |
| 1504 | 1554 | Platform Offline Displacement Alarm [EN]Nivel 3 |
| 1505 | 1555 | Platform Offline Displacement Alarm [EN]Nivel 4 |
| 1506 | 1556 | Platform Offline Displacement Alarm [EN]Nivel 5 |
| 1508 | - | High-speed abnormal parking alarm (platform) [EN] |
| 1514 | - | Tunnel section speed measurement alarm (platform) [EN] |
| 1515 | 1565 | Level 5 alarm for over mileage operation (platform) [EN] |
| 1516 | 1566 | Emergency Level 1 alarm (platform) [EN] |
| 1517 | 1567 | Emergency Level 2 alarm (platform) [EN] |

#### `safetyPlatformAlarm` — Seguridad activa(Plataforma) (104)

| inicio | fin | texto ES |
|---|---|---|
| 637 | 687 | Alarma de conducción por distracción en la plataformaNivel dos |
| 900 | - | Alarma de colisión frontal de plataformaNivel uno |
| 901 | - | Alarma de colisión frontal de plataformaNivel dos |
| 902 | - | Alarma de colisión frontal de plataformaNivel 3 |
| 903 | - | Alarma de desviación de carril de la plataformaNivel uno |
| 904 | - | Alarma de desviación de carril de la plataformaNivel dos |
| 905 | - | Alarma de desviación de carril de la plataformaNivel 3 |
| 906 | - | Distancia del vagón de la plataforma cerca de la alarmaNivel uno |
| 907 | - | Distancia del vagón de la plataforma cerca de la alarmaNivel dos |
| 908 | - | Distancia del vagón de la plataforma cerca de la alarmaNivel 3 |
| 909 | - | Alarma de recordatorio de falla del equipo de la plataformaNivel uno |
| 910 | - | Alarma de recordatorio de falla del equipo de la plataformaNivel dos |
| 911 | - | Alarma de recordatorio de falla del equipo de la plataformaNivel 3 |
| 912 | - | Alarma de fatiga fisiológica de la plataformaNivel uno |
| 913 | - | Alarma de fatiga fisiológica de la plataformaNivel dos |
| 914 | - | Alarma de fatiga fisiológica de la plataformaNivel 3 |
| 915 | - | Alarma PlatformCallNivel uno |
| 916 | - | Alarma PlatformCallNivel dos |
| 917 | - | Alarma PlatformCallNivel 3 |
| 918 | - | Alarma para fumar en la plataformaNivel uno |
| 919 | - | Alarma para fumar en la plataformaNivel dos |
| 920 | - | Alarma para fumar en la plataformaNivel 3 |
| 921 | - | Evento de identificación del controlador de plataformaNivel uno |
| 922 | - | Evento de identificación del controlador de plataformaNivel dos |
| 923 | - | Evento de identificación del controlador de plataformaNivel 3 |
| 924 | - | Fallo de los anteojos de sol de la plataformaNivel uno |
| 925 | - | Fallo de los anteojos de sol de la plataformaNivel dos |
| 926 | - | Fallo de los anteojos de sol de la plataformaNivel 3 |
| 927 | - | La plataforma no mira hacia adelante durante mucho tiempoNivel uno |
| 928 | - | La plataforma no mira hacia adelante durante mucho tiempoNivel dos |
| 929 | - | La plataforma no mira hacia adelante durante mucho tiempoNivel 3 |
| 930 | - | Cinturón de seguridad desabrochado de la plataformaNivel uno |
| 931 | - | Cinturón de seguridad desabrochado de la plataformaNivel dos |
| 932 | - | Cinturón de seguridad desabrochado de la plataformaNivel 3 |
| 933 | - | Alarma de controlador de plataforma no detectadaNivel uno |
| 934 | - | Alarma de controlador de plataforma no detectadaNivel dos |
| 935 | - | Alarma de controlador de plataforma no detectadaNivel 3 |
| 936 | - | Alarma de volante con ambas manos fuera de la plataformaNivel uno |
| 937 | - | Alarma de volante con ambas manos fuera de la plataformaNivel dos |
| 938 | - | Alarma de volante con ambas manos fuera de la plataformaNivel 3 |
| 939 | - | Alarma de oclusión de sonda de plataformaNivel uno |
| 940 | - | Alarma de oclusión de sonda de plataformaNivel dos |
| 941 | - | Alarma de oclusión de sonda de plataformaNivel 3 |
| 942 | - | Alarma de cierre trasero derecho de plataformaNivel uno |
| 943 | - | Alarma de cierre trasero derecho de plataformaNivel dos |
| 944 | - | Alarma de cierre trasero derecho de plataformaNivel 3 |
| 945 | - | Alarma de advertencia de sobrecarga de vagón de plataformaNivel uno |
| 946 | - | Alarma de advertencia de sobrecarga de vagón de plataformaNivel dos |
| 947 | - | Alarma de advertencia de sobrecarga de vagón de plataformaNivel 3 |
| 948 | - | Alarma de colisión frontal de plataformaNivel 4 |
| 949 | - | Alarma de colisión frontal de plataformaNivel 5 |
| 950 | - | Alarma de desviación de carril de la plataformaNivel 4 |
| 951 | - | Alarma de desviación de carril de la plataformaNivel 5 |
| 952 | - | Distancia del vagón de la plataforma cerca de la alarmaNivel 4 |
| 953 | - | Distancia del vagón de la plataforma cerca de la alarmaNivel 5 |
| 954 | - | Alarma de fatiga fisiológica de la plataformaNivel 4 |
| 955 | - | Alarma de fatiga fisiológica de la plataformaNivel 5 |
| 956 | - | Alarma PlatformCallNivel 4 |
| 957 | - | Alarma PlatformCallNivel 5 |
| 958 | - | Alarma para fumar en la plataformaNivel 4 |
| 959 | - | Alarma para fumar en la plataformaNivel 5 |
| 960 | - | Evento de identificación del controlador de plataformaNivel 5 |
| 961 | - | Fallo de los anteojos de sol de la plataformaNivel 4 |
| 962 | - | Fallo de los anteojos de sol de la plataformaNivel 5 |
| 963 | - | Alarma de controlador de plataforma no detectadaNivel 4 |
| 964 | - | Alarma de controlador de plataforma no detectadaNivel 5 |
| 965 | - | Alarma de oclusión de sonda de plataformaNivel 4 |
| 966 | - | Alarma de oclusión de sonda de plataformaNivel 5 |
| 967 | - | Alarma de conducción por distracción en la plataformaNivel uno |
| 968 | - | Alarma de conducción por distracción en la plataformaNivel 3 |
| 969 | - | Alarma de conducción por distracción en la plataformaNivel 4 |
| 970 | - | Alarma de conducción por distracción en la plataformaNivel 5 |
| 971 | - | Alarma de conducción de tiempo extra de la plataformaNivel uno |
| 972 | - | Alarma de conducción de tiempo extra de la plataformaNivel dos |
| 973 | - | Alarma de conducción de tiempo extra de la plataformaNivel 3 |
| 974 | - | Alarma de conducción de tiempo extra de la plataformaNivel 4 |
| 975 | - | Alarma de conducción de tiempo extra de la plataformaNivel 5 |
| 1315 | 1365 | Platform Speeding Level 1 [EN] |
| 1316 | 1366 | Platform Speeding Level 2  [EN] |
| 1317 | 1367 | Platform Speeding Level 3  [EN] |
| 1318 | 1368 | Platform Speeding Level 4  [EN] |
| 1334 | 1384 | Ledger Operation (Platform) [EN]Nivel uno |
| 1334 | - | Ledger Operation (Platform) [EN]Nivel uno |
| 1335 | 1385 | Ledger Operation (Platform) [EN]Nivel dos |
| 1335 | - | Ledger Operation (Platform) [EN]Nivel dos |
| 1336 | 1386 | Ledger Operation (Platform) [EN]Nivel 3 |
| 1336 | - | Ledger Operation (Platform) [EN]Nivel 3 |
| 1337 | - | Play Cell Phone (Platform) [EN]Nivel uno |
| 1338 | - | Play Cell Phone (Platform) [EN]Nivel dos |
| 1339 | - | Play Cell Phone (Platform) [EN]Nivel 3 |
| 1340 | - | Pedestrian detection Alarm Carriage Aisle (Platform) [EN]Nivel uno |
| 1341 | - | Pedestrian detection Alarm Carriage Aisle (Platform) [EN]Nivel dos |
| 1342 | - | Pedestrian detection Alarm Carriage Aisle (Platform) [EN]Nivel 3 |
| 1343 | - | Solid Line Change Alarm (Platform) [EN]Nivel uno |
| 1344 | - | Solid Line Change Alarm (Platform) [EN]Nivel dos |
| 1345 | - | Solid Line Change Alarm (Platform) [EN]Nivel 3 |
| 1346 | 1396 | Platform Speeding Level 5  [EN] |
| 1500 | 1550 | Ledger Operation (Platform) [EN]Nivel 4 |
| 1501 | 1551 | Ledger Operation (Platform) [EN]Nivel 5 |
| 1502 | 1552 | Platform Offline Displacement Alarm [EN]Nivel uno |
| 1503 | 1553 | Platform Offline Displacement Alarm [EN]Nivel dos |
| 1504 | 1554 | Platform Offline Displacement Alarm [EN]Nivel 3 |
| 1505 | 1555 | Platform Offline Displacement Alarm [EN]Nivel 4 |
| 1506 | 1556 | Platform Offline Displacement Alarm [EN]Nivel 5 |

#### `adasAlarm` — Alarma ADAS (32)

| inicio | fin | texto ES |
|---|---|---|
| 168 | 169 | Alarma de presión de neumáticos (ADAS) |
| 170 | 171 | Advertencia orientada |
| 172 | 173 | Advertencia de ojos cerrados |
| 174 | 175 | Advertencia móvil |
| 176 | 177 | Advertencia de fumar |
| 186 | 187 | Salir del trabajo |
| 188 | 189 | Mirar a derecha e izquierda |
| 190 | 191 | Bostezo |
| 249 | 299 | Fatiga facial |
| 400 | 450 | Advertencia de colisión del vehículo delantero |
| 401 | 451 | Advertencia de salida de carril |
| 402 | 452 | Detección de peatones |
| 403 | 453 | Desviación de la lente |
| 404 | 454 | Sin cinturones de seguridad |
| 406 | 456 | Distancia del automóvil cerca de la alarma |
| 407 | 457 | Freno de golpe |
| 408 | 458 | Giro cerrado a la izquierda |
| 409 | 459 | Giro cerrado a la derecha |
| 410 | 460 | Cabeza baja |
| 421 | 471 | Impactar a los peatones |
| 430 | 480 | Advertencia de colisión frontal |
| 431 | 481 | Advertencia de cambio de carril |
| 432 | 482 | Advertencia de presión de los neumáticos |
| 433 | 483 | Advertencia de vuelco |
| 446 | 496 | Alarma de curva pronunciada / curva en S |
| 447 | 497 | Golpes feroces |
| 713 | 763 | Conducción irregular |
| 714 | 764 | Alarma anormal de zona ciega de giro a la derecha |
| 1024 | 1074 | Unhat alarm [EN] |
| 1025 | 1075 | Impact alarm [EN] |
| 1026 | 1076 | Fall alarm [EN] |
| 1027 | 1077 | Near current alarm [EN] |

#### `activeSafetyTmps` — TPMS (4)

| inicio | fin | texto ES |
|---|---|---|
| 632 | 682 | Alarma de presión de neumáticos |
| 6321 | - | Alarma exorbitante de presión de los neumáticos |
| 6322 | - | Alarm for low tire pressure [EN] |
| 6323 | - | Alarma de temperatura alta |

#### `supervisionAlarm` — (sin etiqueta ES; alarmas 1326-1328 y afines) (9)

| inicio | fin | texto ES |
|---|---|---|
| 49 | 49 | Fatigue driving (black label) [EN] |
| 136 | 136 | Offline Displacement (Black Mark) [EN] |
| 151 | 151 | No Night (Black Label) [EN] |
| 1326 | 1326 | Daytime level 1 overspeed [EN] |
| 1327 | 1327 | Daytime Level 2 overspeed [EN] |
| 1328 | 1328 | Daytime Level 3 overspeed [EN] |
| 1329 | 1329 | Night level 1 speed [EN] |
| 1330 | 1330 | Night level 2 speed [EN] |
| 1331 | 1331 | Night level 3 speed [EN] |

#### `diskAlarm` — Alarma de Disco (6)

| inicio | fin | texto ES |
|---|---|---|
| 10 | 60 | Error de disco |
| 39 | - | Disco 1 no existe |
| 40 | - | El disco 2 no existe |
| 157 | 158 | Alarma de sobretemperatura total |
| 162 | 163 | Espacio en disco insuficiente |
| 335 | 385 | Alarma de falla de celda de memoria |

#### `videoAlarm` — Alarma de Video (3)

| inicio | fin | texto ES |
|---|---|---|
| 4 | 54 | Alarma de pérdida de video |
| 5 | 55 | Alarma de cámara cubierta |
| 15 | 65 | Alarma de detección de movimiento |

#### `taxiAlarm` — Taxi (20)

| inicio | fin | texto ES |
|---|---|---|
| 800 | 850 | Fallo del dispositivo de cálculo de impuestos |
| 801 | 851 | Fallo del evaluador de servicios (fila delantera y trasera) |
| 802 | 852 | Fallo en la pantalla de publicidad LED |
| 803 | 853 | Fallo en la pantalla de cristal líquido (LCD) |
| 804 | 854 | Fallo del módulo de acceso de seguridad |
| 805 | 855 | Fallo de la luz del techo del vehículo de crucero |
| 806 | 856 | Tiempo de espera de conducción continuo |
| 807 | 857 | Camino prohibido |
| 808 | 858 | Fallo del dispositivo de visualización de cristal líquido (LCD) |
| 809 | 859 | Fallo del dispositivo de grabación |
| 810 | 860 | El reloj en tiempo real del dispositivo de medición excede el rango de error especificado |
| 811 | 861 | Fallo del botón de alarma de emergencia |
| 812 | 862 | El automóvil de crucero no funciona en la mesa / Recorrido en automóvil de red con pasajeros |
| 813 | 863 | El reconocimiento facial del conductor no coincide con la alarma |
| 814 | 864 | Evento de carga de datos operativos |
| 815 | 865 | Detection [EN] |
| 816 | 866 | Without Mask [EN] |
| 848 | 898 | Customers Not Use Meter [EN] |
| 849 | 899 | No Customers Use Meter [EN] |
| 1002 | - | Driver's abnormal temperature alarm [EN] |

#### `monitorAlarmAbnormal` — Abnormal Alarm [EN] (9)

| inicio | fin | texto ES |
|---|---|---|
| 3 | 53 | Nivel G excedido |
| 205 | 255 | Alarma de baja presión de batería |
| 220 | 270 | Passenger Vehicles Prohibited [EN] |
| 221 | 271 | Mountain Road Prohibited [EN] |
| 411 | 461 | Tarjeta desconectada |
| 412 | 462 | Unable to recognize card [EN] |
| 413 | 463 | Driving not reset [EN] |
| 1019 | 1069 | Low Power Alarm [EN] |
| 1020 | 1070 | Optical Alarm [EN] |

#### `IOAlarm` — IO Alarm (12)

| inicio | fin | texto ES |
|---|---|---|
| 19 | 69 | IO_1 |
| 20 | 70 | IO_2 |
| 21 | 71 | IO_3 |
| 22 | 72 | IO_4 |
| 23 | 73 | IO_5 |
| 24 | 74 | IO_6 |
| 25 | 75 | IO_7 |
| 26 | 76 | IO_8 |
| 41 | 91 | IO_9 |
| 42 | 92 | IO_10 |
| 43 | 93 | IO_11 |
| 44 | 94 | IO_12 |

#### `loginAlarm` — Alarma En Linea / Desconectado (2)

| inicio | fin | texto ES |
|---|---|---|
| 17 | - | Dispositivo en línea |
| 67 | - | Dispositivo OFL |

#### `government` — Plataforma de supervisión superior (2)

| inicio | fin | texto ES |
|---|---|---|
| ((113 << 16) + 21).toString() | - | Inspección de plataforma |
| ((113 << 16) + 29).toString() | - | Supervisión de alarmas |

#### `customAlarm` — Alarma personalizada (2)

| inicio | fin | texto ES |
|---|---|---|
| 113 | - | Alarma personalizada |
| 638 | - | Archivo adjunto de alarma cargado |

#### `lockAlarm` — Cerraduras electrónicas (9)

| inicio | fin | texto ES |
|---|---|---|
| 1003 | 1053 | Seal Failure [EN] |
| 1004 | 1054 | Lock Rope Error [EN] |
| 1005 | 1055 | Child Lock Connection Timed Out [EN] |
| 1006 | 1056 | Block Open [EN] |
| 1007 | 1057 | Cover Open Alarm [EN] |
| 1008 | 1058 | Chain Cut Alarm [EN] |
| 1009 | 1059 | Card Lock Alarm [EN] |
| 1010 | 1060 | Low Battery [EN] |
| 1012 | 1062 | Swipe With An Illegal Card [EN] |

#### `superiorPlatformAlarm` — Alarm from superior platform [EN] (90)

| inicio | fin | texto ES |
|---|---|---|
| 2051 | 2101 | Overspeed alarm (Superior) [EN] |
| 2052 | 2102 | Fatigue driving alarm (Superior) [EN] |
| 2053 | 2103 | 5 o'clock operation alarm (Superior) [EN] |
| 2054 | 2104 | Illegal departure (Superior) [EN] |
| 2055 | 2105 | Entry and exit without license (Superior) [EN] |
| 2056 | 2106 | Multiple entry and exit (Superior) [EN] |
| 2057 | 2107 | Origin-destination super (Superior) [EN] |
| 2058 | 2108 | Prohibited area (Superior) [EN] |
| 2059 | 2109 | Entry at non-designated crossings (Superior) [EN] |
| 2060 | 2110 | Exiting at non-designated crossings (Superior) [EN] |
| 2061 | 2111 | Abnormal disconnection (Superior) [EN] |
| 2062 | 2112 | Abnormal online (Superior) [EN] |
| 2063 | 2113 | Yangpu Bridge Traffic Restriction Alarm (Superior) [EN] |
| 2064 | 2114 | Early warning for incident handling of vehicles that should be stopped (Superior) [EN] |
| 2065 | 2115 | Offline offset warning (Superior) [EN] |
| 2066 | 2116 | Vehicle offline warning (Superior) [EN] |
| 2067 | 2117 | The waybill was not submitted and the vehicle was not dispatched (Superior) [EN] |
| 2068 | 2118 | There is a track but no waybill (Superior) [EN] |
| 2069 | 2119 | There is a waybill but no track (Superior) [EN] |
| 2070 | 2120 | Not carrying the waybill with the vehicle (Superior) [EN] |
| 2071 | 2121 | The loading place does not match the waybill (Superior) [EN] |
| 2072 | 2122 | The unloading place does not match the waybill (Superior) [EN] |
| 2073 | 2123 | Heavy vehicle parking (Superior) [EN] |
| 2074 | 2124 | Empty off-site parking (Superior) [EN] |
| 2075 | 2125 | Emergency call (Superior) [EN] |
| 2076 | 2126 | Enter the designated area to call the police (Superior) [EN] |
| 2077 | 2127 | Call the police after leaving the designated area (Superior) [EN] |
| 2078 | 2128 | Road section congestion alarm (Superior) [EN] |
| 2079 | 2129 | Dangerous road section alarm (Superior) [EN] |
| 2080 | 2130 | Cross-border alarm (superior) [EN] |
| 2081 | 2131 | Burglar (Superior) [EN] |
| 2082 | 2132 | Police Robbery (Superior) [EN] |
| 2083 | 2133 | Off-route alarm (Superior) [EN] |
| 2084 | 2134 | Vehicle movement alarm (Superior) [EN] |
| 2085 | 2135 | Overtime driving alarm (Superior) [EN] |
| 2086 | 2136 | Others (Superior) [EN] |
| 2087 | 2137 | Answer the phone (superior) [EN] |
| 2088 | 2138 | Smoking alarm (superior) [EN] |
| 2089 | 2139 | Alarm for distraction (superior) [EN] |
| 2090 | 2140 | Driver abnormality alarm (superior) [EN] |
| 2091 | 2141 | Collision alarm (higher level) [EN] |
| 2092 | 2142 | Change lanes frequently (superior) [EN] |
| 2093 | 2143 | Tire pressure alarm (advanced) [EN] |
| 2094 | 2144 | Rollover alarm (superior) [EN] |
| 2095 | 2145 | Forward Collision Warning (Advanced) [EN] |
| 2096 | 2146 | Lane Departure Warning (Advanced) [EN] |
| 2097 | 2147 | Vehicle too close warning (advanced) [EN] |
| 2098 | 2148 | Pedestrian Collision Warning (Advanced) [EN] |
| 2099 | 2149 | Drowsy Driving (Advanced) [EN] |
| 2100 | 2150 | Distracted driving alarm (superior) [EN] |
| 2151 | 2201 | Driver ID Authentication Alarm (Superior) [EN] |
| 2152 | 2202 | Rear Approach Alarm (Superior) [EN] |
| 2153 | 2203 | Left rear proximity alarm (superior) [EN] |
| 2154 | 2204 | Right rear proximity alarm (superior) [EN] |
| 2155 | 2205 | Tire pressure reported regularly (superior) [EN] |
| 2156 | 2206 | Excessive tire pressure alarm (superior) [EN] |
| 2157 | 2207 | Low tire pressure alarm (superior) [EN] |
| 2158 | 2208 | Excessive tire temperature alarm (superior) [EN] |
| 2159 | 2209 | Abnormal sensor alarm (superior) [EN] |
| 2160 | 2210 | Tire pressure imbalance alarm (superior) [EN] |
| 2161 | 2211 | Slow air leakage alarm (superior) [EN] |
| 2162 | 2212 | Low battery alarm (superior) [EN] |
| 2163 | 2213 | Frequent lane change warning (superior) [EN] |
| 2164 | 2214 | Sudden braking (superior) [EN] |
| 2165 | 2215 | Idling stop (upper level) [EN] |
| 2166 | 2216 | Low gear and high speed (upper level) [EN] |
| 2167 | 2217 | Gliding in Neutral (Advanced) [EN] |
| 2169 | 2219 | Alarm for long-term remote operation (superior) [EN] |
| 2170 | 2220 | Timeout Fatigue Driving Alarm (Superior) [EN] |
| 2171 | 2221 | Cumulative driving timeout alarm (upper level) [EN] |
| 2172 | 2222 | Illegal vehicle displacement (superior) [EN] |
| 2173 | 2223 | No vehicle online for more than three days (superior) [EN] |
| 2174 | 2224 | The driver proactively called the police (superior) [EN] |
| 2175 | 2225 | Insufficient zone travel time (superior) [EN] |
| 2176 | 2226 | The driver proactively called the police (superior) [EN] |
| 2177 | 2227 | Electronic Fence (Advanced) [EN] |
| 2178 | 2228 | Storage unit failure alarm (upper level) [EN] |
| 2179 | 2229 | GNSS module failed (upper level) [EN] |
| 2180 | 2230 | GNSS antenna is not connected or cut off (superior) [EN] |
| 2181 | 2231 | GNSS antenna short circuit (upper level) [EN] |
| 2182 | 2232 | Terminal main power supply undervoltage (upper level) [EN] |
| 2183 | 2233 | Terminal main power supply lost (upper level) [EN] |
| 2184 | 2234 | Terminal LCD or display failure (upper level) [EN] |
| 2185 | 2235 | TTS module failure (upper level) [EN] |
| 2186 | 2236 | Camera failure (superior) [EN] |
| 2187 | 2237 | Vehicle VSS failure (superior) [EN] |
| 2188 | 2238 | Abnormal vehicle fuel level (superior) [EN] |
| 2189 | 2239 | Road Transport Certificate IC Card Module (Superior) [EN] |
| 2190 | 2240 | Overtime parking alarm (superior) [EN] |
| 2191 | 2241 | Identity authentication failure event (upper level) [EN] |
### 9.5 Codigos que solo existen en el parseo (`getFormatMDVRAlarmString`) y no en el catalogo de configuracion
(eventos/estados internos; ES si existe `alarm_name_<codigo>`, si no descripcion EN del comentario del codigo)

| código | ES | descripción (EN, comentario del código) |
|---|---|---|
| 51 | - | End of custom alarm |
| 101 | - | parking incident |
| 102 | - | Incident of not turning off the engine after parking |
| 103 | - | flow |
| 104 | - | come on |
| 105 | - | Steal oil |
| 106 | - | speeding incident |
| 107 | - | In and out of zone events |
| 108 | - | Regional parking incident |
| 109 | - | There is a problem uploading image files or video files. |
| 110 | - | Station information |
| 111 | - | Ship status alarm |
| 114 | - | speed warning |
| 115 | - | Low speed warning |
| 117 | - | Station reporting information begins |
| 118 | - | Stop alarm starts |
| 129 | - |  |
| 130 | - | Download alarm picture files or video files |
| 132 | - | Transparent transmission of data |
| 161 | - | Shut down and report alarm |
| 234 | - | Vehicle entry from other places |
| 282 | - |  |
| 283 | - |  |
| 284 | - |  |
| 289 | - |  |
| 384 | - | Alarm timeout not handled (Platform) |
| 492 | - | Driver swipes card |
| 493 | - | Driver swipes card |
| 665 | - | Road sign recognition incident level 2 |
| 666 | - | Active capture event level 1 |
| 667 | - | Active capture event level 2 |
| 678 | - | Automatic capture event level 1 |
| 679 | - | Automatic capture event level 2 |
| 680 | - | Driver Change Event Level 1 |
| 681 | - | Driver Change Event Level 2 |
| 976 | - |  |
| 977 | - |  |
| 978 | - |  |
| 1102 | - |  |
| 1104 | - |  |
| 1106 | - |  |
| 1108 | - |  |
| 1111 | - | Cross-regional operations |
| 1112 | - | Cross-regional operations (end) |
| 1192 | - |  |
| 1493 | - | Collision warning |
Ademas: tipos de notificacion `113` por `info` -> texto ES (`alarm_name_113_<info>`; el resto de infos usa el texto fijo del helper `getCustomAlarmInfo`, vehicleAlarm.js:3189):

| info | texto |
|---|---|
| 53 | Informe de progreso de actualización del terminal |
| 59 | Notificación de resultado de actualización de terminal |
| 64 | Respuesta de configuración de información de identidad del controlador |
| 65 | Informe de verificación de identidad del conductor |
| 66 | INFORMACIÓN de reparación del informe del equipo |
| 67 | Respuesta de descarga de la base de datos de identidad del controlador |
| 97 | Face Recognition [EN] |
| 98 | License Plate Recognition [EN] |
Etiquetas de los infos de 113 sin clave propia (por codigo/comentario): 1 imagen de dispositivo, 2 envio de archivo de actualizacion, 3 configuracion de parametros, 4 configuracion wifi, 5 actualizacion FTP, 19 tarea offline (param2: 0 no ejecutada, 1 en curso, 2 exito, 3 fallo), 21 consulta de puesto, 28 mensaje de plataforma, 29 supervision, 44/45 video en vivo, 49/50 nivel de agua, 70/71 nivel de riesgo, 72 video compartido, 18 datos comprimidos.

Reconocimiento facial (`faceRecognitionClassifyAlarmTypes`): 636, 646, 647, 648, 649, 664, 686, 696, 697, 698 (699 comentado) -> popup de identificacion del conductor (`EvidenceManagement/driver_identification.html?type=1&files=&alarmInfo=`; no aplica en `safeDashboard`).

## 10. Codigos de resultado
`result==0` OK. `result==2` o `111002` (sesion/permiso): `toLoginPage()` (relogin automatico si hay `loginInfo` en LS, si no `/808gps/login[_vX].html`); excepcion: si `sessionStorage.isCountdownLoginOut==1` no redirige. `cmsserver==1` => mensaje del servidor (`getServerErrorMessage`: 1 excepcion, 2 sin privilegio, 3 parametro, 4 BD, 5 no existe, 6 desconocido, 7 nombre repetido, 21-44 dispositivos...). Tabla completa en `js/public.js:1986` (fuera de esta pantalla). `doAjaxSubmit` de la clase: `textStatus` timeout=3, error=1 -> dialogo.

## 11. Notas para el clon

1. **Sustituir 66/11 por un backend propio**: replicar `POST` con `DevIDNO[]` es costoso (se envian TODOS los dispositivos cada 10 s). Mejor suscripcion server-side (por cuenta/empresa) + SSE/WebSocket al navegador, conservando el modelo: mensaje por evento, `guid` comun inicio/fin, `more` => reentrega inmediata.
2. Modelo de datos del front: alarma (guid) ->{inicio,fin}; fila por vehiculo con `armSum/aiArmSum/armSumHandled`; contadores solo suman guid nuevo; `armSumHandled` suma si ya atendida. Mantener limites (10240/32/300/100).
3. Orden de procesado importante: lotes (`alarmPackNumber`) para linkage (sonido/mapa solo en lote nuevo); alarmas 130 al final del lote; tipos 17/67 antes de pintar.
4. Aplicar filtros en cliente igual que el original: bloqueo por usuario (`alarmShield`), por vehiculo (`alarmShieldVids`), vehiculo deshabilitado/fuera de servicio, `protocol_`, ocultos (109), ignorados (143), V9 (18/68), police (638/13/63) / no-police (1024-1027).
5. Fechas: `"YYYY-MM-DD HH:mm:ss"` hora local de servidor (sin zona); `Time` de atencion = epoch **segundos** de `startTime` (o `endTime`). Coordenadas: usar `mlng/mlat` para el mapa del usuario (`toMap`), `lng/lat` reales; velocidades `sp` en 1/10 km/h; unidad de usuario (km/h, mph, nudos).
6. Atencion: la escritura va al User Server (`2/124`), no al Java; incluir `jsession`; prechequeo de apelaciones; despues `clearQueryCache`. Bits de `HandleFlag`/`TtsFlag` ya documentados. Idempotencia: el cliente impide re-atender masivo (solo individual con `ignoreHandle`).
7. Sesion vencida: `result` 2/111002 en cualquier llamada => login; en el polling de alarmas un `null` reintenta a los 30 s (no cierra sesion).
8. Respuestas cifradas AES-ECB (clave `ttx123456Aes1234`): en las llamadas analizadas de esta pantalla no se observo cifrado (JSON plano); el cifrado aplica al login (`EnableAESLogin`).
9. Paginacion: no hay; la tabla es en memoria (scroll virtual). El detalle (`vehicleAlarmList.html`) hace consulta historica (no presente en mirror).
10. Dependencias: `vehicleManager` (vehiculos/dispositivos/equipos), `ttxMap` (geocodificacion y mapa), `alarmClassNew` (bloqueos), `alarmDialogObj`, `monitorStatus`/`ttxVideo`/`monitorMedia` (linkage y eventos), `Event` bus (`addControlAlarm`, `addControlFillImg`), `LS`/cookies.
11. Responsive: tabla ancha (~1300 px de columnas) => en movil usar tarjetas por vehiculo (placa, ultima alarma, X/Y atendidas, hora) con detalle en pagina completa; formulario de atencion en pantalla completa; touch >= 44 px; el panel de control y el popup deben ser sheets.
12. Seguridad: no exponer 6603 al navegador sin autenticacion fuerte; la `jsession` viaja en el cuerpo/URL y en cookie; validar `HandleInfo` (240, caracteres prohibidos) y archivos (extension y 10 MB) en servidor.
13. UI sugerida (informacion): unificar pestanas V6/V9, severidad por color + icono (no solo color), sonido con permiso de autoplay del navegador, cola con tope.

## 12. Huecos/riesgos

- **Sin verificacion en vivo**: no se llamo a `66/11`, `2/124`, `statusEx`, `refreshGpsStatus`, `alarmEvidence`, `findAlarmMotion` (POST/consultas sobre produccion, evitado por la regla de solo GET minimos). Formas de respuesta deducidas del codigo; campos no usados por el cliente quedan sin listar. Confirmar con una captura real de red antes de implementar el backend.
- Faltan en el mirror: `vehicleAlarmList.html`/`vehicleAlarmListEx.html` (consulta historica y su endpoint), `talkRequestDialog.html`, `shareVideo.html`, `governmentAndInspectAlarmList.html`, `inspectViewAlarmList.html`, `monitorStatus` pestana de eventos, los `.mp3` de `sounds/`, `EvidenceManagement/batchHandle.html` (proceso IA; existe `alarmHandleNew.js` de EvidenceManagement con logica similar y `StandardReportAlarmAction_*`, no analizado aqui).
- Etiquetas ES: ~290 textos de catalogo y varias etiquetas de UI no existen en `lang_es.js` (`[EN]`); falta tambien el ES de `alarm_name_127/129/130/124/109/110/688`. No se pudo leer el idioma real servido.
- IDs de permisos (`isPermit(680/661/662/623)`) y bits de `alarmParam_` (1, 2, 25) sin etiqueta ES: la fuente es `userRole.privileges` (entregado en login), no en este mirror ni en `00-menu-servidor.txt`.
- La lista efectiva de alarmas por usuario depende de `alarmFilter` (`rootElement.getAlarmFilter`), `protocol_` y verticales; el catalogo 9.4 es el universo (deduplicado por inicio/fin/clase; el mismo codigo puede figurar en varias ramas con distinta clase, p.ej. 14 y 11).
- `setGpsStatus`/`setStatus`: campos de `statusEx` listados por el cliente; el servidor puede enviar mas.
- No se determino la pantalla/UI donde el usuario fija `AlarmRefInterval`/`RefreshInterval` (solo se leen cookies; no esta en este mirror).
- `alarmStorage` (cache local de alarmas) esta desactivado por defecto (`isCacheAlarmStorage=false`); no se confirmo si algun flag del servidor lo activa.
- Bug probable del formulario "Limpiar Alarma" (5.3): no replicar.
- Verticales (PetroChina ZSY, taxi, residuos, bus, hazmat, Shanghai/Fujian 809, police/V9) solo mencionadas donde afectan al flujo; no se documentaron todas sus ramas de `doRecvAlarm`.

## Correcciones con espejo autenticado
Implementado en `features/monitoreo/alarms`:
- **Histórico**: `POST StandardPositionAction_queryAlarmDetail` con `begintime`, `endtime`, `toMap`, `json` (= `encodeURIComponent` de `{vehiIdnos, vehiIds, typeIdno, condiIdno, sourceIdno, reportStatus, handleWay, alarmLengthValue}`) y `pagin` (`{currentPage,pageRecords}`); filas con `guid, idno, vehiIdno, companyName, armTypeStr, bTimeStr/eTimeStr, timeLength, startPosition, armInfoDesc, handleStatus (0 = sin atender), handleuser, handleContent ('a&texto'), handleTime`. Los valores del filtro `condiIdno` ('' / 0 / 1) son inferidos.
- **Bloqueo**: `POST StandardPositionAction_saveAlarmShield?type=1|2|99` con `armString` (tipos de inicio separados por coma); por vehículo `StandardVehicleAlarmShieldAction_mergeVehicleAlarmShield` con `addList`/`delList` (el CMS manda solo las diferencias).
- **Solicitudes de conversación** (`talkRequestDialog`): una fila por equipo, cuenta atrás de 10 s, «Hablar» (uno solo), «Rechazar» y casilla `POST StandardServerAction_toBlockIntercomRequests` (`dataValue` 1/0). El audio bidireccional sigue sin soporte en el proxy.
- **Imágenes de rostros/placas**: `POST /media/queryMeidaImg` (`{guids}` por lotes de 10) → `data[{label, downloadUrl, alarmType}]`; parecido = `p2` (tipo 100) o `p1/100` (144/150).
- **Frases de atención**: `getLastMsg` es correcto aquí (solo el panel de alarma lo usa).
