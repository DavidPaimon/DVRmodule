# 25 · Seguridad activa (bloque `safety`) — análisis para clonar con UI nueva

Fuente: espejo `.analysis/mirror/808gps` (JS/HTML), `lang_es.js`, `00-menu-servidor.txt`, lecturas GET/POST de consulta sobre el servidor (solo listados, 1 registro, datos anonimizados). Servidor = producción: no se probó ninguna escritura.
Complementa `15-safety-monitor.md`, `16-safedashboard-playback.md`, `24-reportes.md`.

Leyenda: **[CN]** = CHINA-ESPECÍFICO (JT808 Su-Biao/GB, 809). **[ALTA|MEDIA|BAJA]** = prioridad fuera de China. **[INF]** = inferido del código, no confirmado en servidor. **[HUECO]** = no hay código/HTML en el espejo.

## 0. Convenciones transversales

- **Auth**: cookie `JSESSIONID` (web, vía `StandardLoginAction_sessionLogin.action?userSession=<jsession>`) o `jsession=` en query (API `StandardApiAction_*`). Respuestas JSON planas (en esta instancia NO cifradas; si algún endpoint viniera cifrado: AES-ECB clave `ttx123456Aes1234`).
- **Respuesta estándar de listados** (`/report/...`): `{result:0, message, pagination:{currentPage,totalPages,pageRecords(10 por defecto),totalRecords,startRecord,endRecord,nextPage,previousPage,hasNextPage,hasPreviousPage,primaryKey:"id",sortParams:{}}, infos:[...]}`. Verificado en `loadAppealPage`, `loadTickePage`, `detail`. `result!=0` = error (`10001` = sin permiso/params, `cmsserver:1` = error del servidor C++ → `getServerErrorMessage`).
- **Paginación**: flexigrid POST form `page`, `rp` (15 en UI; el servidor devolvió 10/página al probar con `rp=1` → usar el parámetro `pageRecords`/`currentPage` en la API nueva [INF]). Orden `sortname/sortorder` (todas las columnas `sortable:false`).
- **Filtros comunes** (`searchOption.getQueryDataNew`): `begintime`,`endtime` (`yyyy-MM-dd HH:mm:ss`), selector de tiempo `SelectTimeTypes` {0 personalizado,1 hoy,2 ayer,3 últimos 2 días,4 últimos 7,5 mes,6 90 días,7 6 meses,8 todo}; vehículo(s) `vehiIdnos`/`vehiIdno` (`*` = todos), `selCompanyId`, `vehicleType`, `queryTypeLike`+`queryValueLike` (búsqueda por campo), `objectType` (1 vehículo, 2 conductor), `toMap` (tipo de mapa: 2=Google), `json` = `encodeURIComponent(JSON.stringify({vehiIdnos,begintime,endtime,...}))`, `isNotCache=1`, `isInt=1`, `excelType`, `isTicket=Y`, `showLn=true`.
- **Exportación**: `FlexPanelUtil.submitFormByParams(url, params)` form POST `exportType` 1=Excel, 2=CSV, 3=PDF. Las de `detailExcel*` son **asíncronas**: responden vacío/`result:0` y el archivo aparece en "centro de descargas" (`add_to_down_load_center`).
- **Mapeos de valores**
  - Coordenadas `startJingDu/startWeiDu/jd/wd` = grado×1e6 (entero, p.ej. `-73733832` → -73.733832). `mapJingDu/mapWeiDu` ya en grados.
  - Velocidad `startSpeed/endSpeed/sp` = km/h×10.
  - `armTimeStart/armTimeEnd/createTime` epoch ms; `bTimeStr/eTimeStr/dtStr` cadenas `yyyy-MM-dd HH:mm:ss` (las que se envían como `begintime` a evidencia).
  - `statusStart|statusEnd` = cadena `a|b|c|...` pipe; altura = campo índice 7 (si hay >8 campos).
  - `plateType` (color placa): 1 azul,2 amarillo,3 negro,4 blanco,5 verde,91 agr.amarillo,92 agr.verde,93 amarillo-verde,94 verde degradado,224/225 verde/blanco-verde,9 otro.
  - `armDesc` = `<PROTO>AC=<hex>` con PROTO ∈ {SB,CB,HB,YB,JB,CB21,SB809,CB809,HB809,YB809,JB809,CB21809} [CN] (regex `regexUpload`); el hex identifica el adjunto en el terminal.
  - `alramLeave` ("1级/2级"→Nivel uno/dos/3). Cada tipo de alarma ADAS/DSM tiene par nivel1/nivel2 (códigos consecutivos impar/par, p.ej. 618/619) y a veces nivel 3 (12xx).
  - `handleStatus`: `0` no procesada, `>0` procesada (valor = `handleWay`); `5` = falso positivo (ver §5). `picId` = estado del reporte a plataforma superior: 0 no informado, 1 procesando, 2 procesado, 3 no procesado, 4 procesamiento futuro, 17-22 Shanghai-809 [CN], 210-216 Fujian-809 [CN].
  - `handleWay` (método de manejo, enum): 2 audio abajo, 3 notificar por teléfono, 4 aviso/advertencia, 5 parar y ajustar (**= falso positivo / "stop_adjust" en la UI de lista; en el diálogo dispara el selector de motivo**), 6 otro, 8 confirmar, 9 "conductor corrige a tiempo", 10 recordatorio+liberar, 11 +informar a empresa, 12 +informar a policía, 13 personalizar, 14 notificar por WeChat [CN]. (7 `misjudgment` oculto).
  - `handleContent`: formato `"<handleWay>&<texto>"`; la UI muestra la parte tras `&`.
- **Gateway C++** (no `.action`): `POST {proto}://{ip}:{port}/{cparam}?jsession=...` con cuerpo JSON; ip/port salen de `StandardLoginAction_getGateStoServer.action` → `json.userServer{clientIp,lanip,clientIp2,clientIp3,clientPort}` y `json.gatewayServer[0]{...}`; en https el puerto = `'1'+port` (o mapa `httpsMapHttpPortParamsMap`). Respuesta `{result:0}` = OK. Usado en: manejar alarma (`2/124` en userServer) y pedir adjuntos al terminal (`2/112` en gatewayServer).
- **Permisos (privi)**: `safeDashboard`=24, `safety_monitor`=28, `playback`=26, `safety`=27 (menú, ver 00-menu-servidor). Sub-páginas sin privi propio en menú. Códigos usados en JS: **158** = puede apelar (`isPermit('158')`); **680** = *deniega* manejo de alarmas (`isAlarmHandle = admin || master || !isPermit(680)`); **656** = TTS/mensaje al terminal; 162 = dashboard seguridad, 18 = monitor IA seguro (+ función habilitada), 20 = pantalla nube seguridad, 171 = pantalla taxi. Flags de cuenta: `isPolice` (oculta reporte 809 y opciones >6 de handleWay), `isEnableAlarmRepeatProcessing` (permite re-procesar y envía `HmHandle=1`), `isEnableHuanQi`, `isEnableFuJian809`, `isEnableShangHai809`, `isCustomNake` (customerId==1: checkbox "refrescar tras manejar").
- **Navegación del bloque** (`SafetyManagement.html`): `GET StandardLoginAction_getSafetyReportPage.action` → `{pages:[{name,lang|title,listSubPrivi:[{name,lang|title,url}]}]}`; el menú izquierdo se construye de ahí (grupos `subiaoAlarmHandle`, `driverAbnormal`, `subiaoSafety`, `subiaoarmSummary`, `subiaoarmPortrait`, `subiaoarmReport`, `cycle`) y cada ítem abre su `url` en pestaña; filtrable por menú personalizado y por `sname/excludeSName` (home).
- **Evidencia: "MEDIA"** ver §3. **Nombres de alarma personalizables**: `POST StandardLoginAction_loadAlarmNameData.action` → `lstAlarmName[{alarmType,langType(1 zh,2 tw,3 en),newName}]` reemplaza `lang.alarm_name_<type>`.

---

## 1. Menú y mapa de pantallas (23)

| # | Pantalla | URL espejo | Doc § |
|---|---|---|---|
|1|Dashboard seguridad (SafeDashboard2)|`SafeDashboardManagement/SafeDashboard2`|§2.1|
|2|Monitor IA Safe|`safety-monitor/safety-monitor.html`|§2.2|
|3|Pantalla grande seguridad|`SafeDashboardManagement/safeBigScreen.html`|§2.3|
|4|Playback seguridad / Track seguridad / VideoReplay|`SafeDashboardManagement/Playback.html`, `TrackManagement/TrackSafety`|§2.4|
|5|Manejo de alarmas seguridad activa (lista)|`StatisticalReports/safeAlarmHandle.html?objectType=7`|§4.1|
|6|Apelación de alarma|`alarmAppeal/safeAlarmAppeal.html?pageType=1`|§4.2|
|7|Auditoría de apelación|`...?pageType=2`|§4.3|
|8|Consulta falsos positivos|`alarmFalsePositiveQuery/...`|§5|
|9|Tickets: manejo|`ticketHandle/ticketHandle.html`|§6.1|
|10|Tickets: archivo|`ticketFile/ticketFile.html`|§6.2|
|11|Evidencia/consulta media (fotos/video)|`safeAlarm_performance.html`|§3.4|
|12|Evidencia conductor (identificación)|`drivingBehavior_unknow.html?pageType=0/3` + `driver_identification_subiao`|§7.3|
|13|Centros de evidencia por categoría (ADAS, anormal, TPMS, BSD, violenta, satélite, detección inteligente, identificación, operación, fallo equipo, IO)|`*_shubiao.html`, `*_subiao.html`|§7|
|14|Alarma clave integral|`safeStatisticalReports/comprehensiveKeyAlarm/...`|§7.4|
|15|Alarmas sin adjunto|`noAttachmentAlarmDetail`|§7.5|
|16|Kilometraje sin alarma|`UnalarmedMileageAnalysis`|§7.6|
|17|Análisis alarma empresa/vehículo/conductor/tipo de vehículo|`*ArmSummary_subiao`, `vehicleTypeSummary_subiao`|§8|
|18|Retrato riesgo vehículo|`vehiclePortrait.html`|§9.1|
|19|Retrato riesgo conductor|`driverPortrait.html`|§9.2|
|20|Retrato riesgo empresa|`companyPortrait.html`|§9.3|
|21|Calificación conductor/vehículo/empresa|`driverGradeSummary_subiao.html?objectType=`|§9.4|
|22|Norma de calificación|`gradeDesciption.html`|§9.5|
|23|Reportes seguridad (Co.Control, Co.Safety, Vehicle Safety, Co.Complex)|`companyConReport/companySafetyReport/vehicleSafetyReport/companyComplexReport`|§9.6|
|—|Eventos/dialogos auxiliares|`EvidenceManagement/new.html`, `alarmHandleNew.html`, `driver_identification.html`, `generateTicket`, `AlarmAppealInfo`, `ticketHandleTip`|§3, §4|

Menú 'safety' (privi=27): ver tabla completa en `00-menu-servidor.txt` líneas 7-50.

---

## 2. Dashboard y monitor

### 2.1 Dashboard seguridad `SafeDashboard2` (privi 24; seguridad 162)
- **Propósito**: panel multi-tab (operación, seguridad, taxi, datos, supervisión, "smart muck"); aquí seguridad = tarjetas + ranking + gráficas.
- **Filtros**: rango `searchDays` ∈ {0 (hoy), 6 (7 días), 29 (30 días)}; `status` (0 conteo, 1.. subcategorías en gráficas: valor para "por 100 km"); `isChangedVehicle`/`isChangedVehiGroup` (selección vehículo/flota en el padre).
- **Widgets/endpoints** (todos GET `/report/StandardReportAlarmSuBiao_*.action?searchDays=N`):
  - `getBoardSummary` → `infos{vehiCount,onlineVehiCount,todayOnlineVehiCount,alarmVehiCount,companyCount,driverCount,licheng,workTime}` (refresco cada 3 min). Verificado.
  - `getInstrumentPanel` → `info{vehiCount,adasCount,dsmCount,bsdCount,fdCount,spCount,idcount,driverCount(educación pendiente),expiryCount(certificados vencidos),handleRate,unHandleCount(7 días)}`; total alarmas = adas+dsm+bsd+fd+sp+idcount (excluye TPMS).
  - `getInstrumentPanelAlarm?value=0..` → `chartsData[[{<armType>_count..., licheng, totalCount}]]` (tendencia por día, normalización `100*count/licheng`; `value` 0 total, 1 ADAS, 2 DSM,...).
  - `getVehicleArmTop` → `vehicleChartsData`; `getDriverScoreTop` → `driverChartsData`; `getCompanyArmTop` → `companyChartsData`; `getInstrumentPanelAlarmHandleRate` → `chartsData[{x,y}]` (tasa de manejo por día).
  - Paneles V6 (tab "operación"): `getV6BasicPanelData` → `infos{normalVehi,stopVehi,payEndVehi,isRunStop}`, `getV6VehicleAlarmTop` → `infos`, `getV6VehicleLichengTop` → `lichengTop`, `getV6VehicleWorkTimeTop` → `workTimeTop`; `inspectSituation?type=` → `infos`.
  - API `StandardApiAction_*` con `jsession`: `getBaseData`, `getMileageOrderAndRevenueData?pageRecords=5&type&sortType`, `getMileageUtilizationData?type`; `getSupervisionBoardData`, `getWisdomMuckBoardData` (tabs supervisión/muck) [CN-obra civil: muck truck = camiones de escombros, BAJA].
  - Nombres de alarma personalizados: `loadAlarmNameData`.
- **Permisos**: privi 24 (menú), 162 (tab seguridad), `isHaveRole(10)`.
- **Notas**: `dataDashboard.html`/`dataSupervisionBoard.html`/`dataWisdomMuckBoard.html` son variantes pantalla-completa con `getDataMainBoard`, `getChoiceVehiOnlineDate?day=`, `getKeyAlarmConfig` (tipos clave configurables, ver §7.4). **[MEDIA]** dashboard seguridad; supervisión/muck [CN] BAJA.

### 2.2 Monitor IA Safe `safety-monitor` (privi 28; role 18 + función habilitada)
- **Propósito**: monitor en vivo de alarmas ADAS/DSM con nivel de riesgo por vehículo/conductor, panel de evidencia y atención rápida. **PRIORIDAD ALTA**.
- **Tarjetas superiores** (`#risk-list`, arrastrables): conteo de vehículos por nivel de riesgo (bajo/medio/alto = `riskLevelCur` 1/2/3), alto riesgo hoy, idem conductores; clic abre modal de ranking (top 10 por `riskScoreCur` desc, filtrado por nivel).
- **Filtros**: input búsqueda `vehi_search` (placa); checkbox "activar popup de alarma" / "activar sonido" / engranaje de configuración de escudo.
- **Columnas** (tabla `vehi_table`): ☐ selección, Nivel de riesgo, Placa (`plate_number`), Empresa (`belong_company`), Conductor (`query_by_driver`), Posición actual, Última alarma (`alarm_latest_alarm`), Info de alarma (`monitor_alarmInfo`), Inicio (`begintime`), Fin (`endtime`).
- **Acciones**: borrado por lote de filas locales (`batchDelete`, solo cliente); "Alarmas históricas" (`doAIAlarmFind` → lista de manejo §4.1); panel derecho con adjuntos (carrusel imágenes/video), mapa, datos; **Manejar** (formulario: método `handleWay`, contenido; submit → `saveAlarmHandle`); **Descargar zip** `GET /report/StandardReportAlarmSuBiao_zipdownload.action?guid&begintime&alarmType&toMap&language`.
- **Endpoints**:
  - `POST /report/StandardZHScreenAction_loadSafetyMonitorInfo.action` (cada 5 min + chequeo cada 5 s si `refushSafetyAlarm`) → `{drivers[{id,name,company{name}}], riskScoreList[{vehiID,vehiIdno,riskLevelCur,riskScoreCur,riskLevelMax,lowRiskLevelCountCur,midRiskLevelCountCur,highRiskLevelCountCur,companyName}], driverRiskList[{driverID,driverName,riskLevelCur,riskScoreCur,riskLevelMax,*CountCur,companyName}], aiAlarmShield:"csv tipos", aiAlarmSoundEnableString, aiArmSoundEnable(0/1), aiAlarmWinEnableString, aiArmWinEnable(0/1), aiArmWinOccasion(0 adjunto subido,1 alarma recibida), protocol_:"csv|-1"}`.
  - `POST loadVehicleRiskScoreInfo.action` / `loadDriverRiskScoreInfo.action` (cada 10 s mientras modal abierto; lista "safeVehicle" cada 10 min) → `riskScoreList` / `driverRiskList`.
  - **Feed de alarmas en vivo**: no es WebSocket de esta pantalla; viene del monitor global (`js/index.js`) que hace polling `POST /808gps/StandardPositionAction_alarm.action` (body `devIdnos`=csv + `@@NOTIFY_EVENT@@`; intervalo `alarminterval` s) → `{alarmlist:[{guid,type,stType,DevIDNO,time,p1,p2,p3,info,desc,...}], more}`. `loadSafeAlarm` filtra: solo `mapSafetyAlarm`, tipos personalizados (`protocol_`), `alertAlarmTypes=[686,646,647,648,649,696,697,698,664]` (identidad conductor), `msgAlarmTypes=[638,688]` (**notificación "adjunto subido"**, no se muestra, solo actualiza evidencia), `type 113` info 70/71 (**cambio de nivel de riesgo**: p1=id vehículo/conductor, p2=nivel, p3=puntaje), black-list `530-537`. Bucle local 500 ms procesa `rootElement.safetyAlarmData` (orden por `time`), ignora vehículos no activos/vencidos. Solo cuenta alarmas "inicio" (`stType==type`) o fin.
  - Evidencia: `POST /report/StandardReportAlarmSuBiao_alarmEvidence.action?guid&begintime&alarmType&toMap` (ver §3).
  - Manejar: `POST /808gps/StandardPositionAction_saveAlarmHandle.action` body `{vehiIdnos:guid(s), condiIdno:"way&texto", typeIdno, sourceIdno, vehiColor, devIdnos, handleStatus}`.
  - Config: `POST StandardPositionAction_saveAlarmShield.action?type=1` `{armString:"csv inicio,fin"}`; `saveAlarmWinEnable.action`; `saveAlarmSoundEnable.action` (mismo patrón; checkboxes por tipo, ids 100000+/200000+type para inicio/fin).
- **Notas**: niveles de riesgo 1 bajo,2 medio,3 alto (0 sin dato); los puntajes los calcula el servidor (no se ve fórmula). Pop-up y sonido por tipo de alarma persistidos por usuario. Alarmas nivel 2 reutilizan tipo+1 (par).

### 2.3 Pantalla grande seguridad `safeBigScreen`
- Polling cada `alarmTimeInterval` a `StandardPositionAction_alarm.action?isBigScreen=B&toMap=2`; ranking por puntaje: `POST /report/StandardReportAlarmSuBiao_loadBigScreenInfo.action` (→`infos` ranking vehículos), `...InfoExx` (→`daily` últimos 7 días), `...InfoEx` (→`interValDate`,`listAlarm` línea); riesgo `loadVehicleRiskScoreInfo` (body `vehicleIds`); lista `StandardLoginAction_getUserVehicleExForIndex.action`, `loadCompanyList.action`. Privi 20 + role. **[BAJA]** (nice-to-have).

### 2.4 Playback / Track / Video seguridad (privi 26)
- `Playback.html?roleType=1`: reproducción sincronizada; track `StandardTrackAction_query.action`, exporta `gpstrackExcel`, días válidos `listMonthValidTrackDays`, `StandardVideoTrackAction_listMonthValidMediaDays`, `saveMapCenter`. Desde manejo de alarma el icono "ver recorrido" abre `showAlarmLine(devIdno, vehiIdno, bTimeStr, eTimeStr)` → trayecto de la alarma. Ver `16-safedashboard-playback.md`/`17-track.md`. **[MEDIA]**

---

## 3. Evidencia (fotos, video, adjuntos)

### 3.1 Visor de evidencia `EvidenceManagement/new.html` (diálogo 1020×540)
- **Propósito**: ver adjuntos de una alarma (video + fotos + mapa + datos de conductor/vehículo), descargar zip, manejar y generar ticket. **ALTA**.
- **Params de URL**: `guid`, `alarmType`, `armStartTime` (=`bTimeStr`), `lang`, `handle` (si existe → muestra botón manejar), `isBlackVehicle`, `hideReport`, `xzOrPage`, `showInfringementNotice`, y para video: `isVideo`,`vehiIdno`,`mediaType`,`channel`,`fileType`,`fileLocation`,`sourceId`.
- **Datos mostrados** (`infos`): conductor `dn` nombre, `dp` teléfono, `dc` licencia, `dm` certificado, foto `ph`; placa `vn` (+color `pl`), empresa `cn`, hora `dtStr`, tipo `tp`, velocidad `sp/10`, posición `lc` + `jd/wd`; mapa iframe `ttxmap2.0.html?mType=alarm&jingDu=<mapJingDu>&weiDu=<mapWeiDu>&zoom=16`.
- **Tabs**: Video de alarma / JPEG de alarma / "datos de estado" (si `bins`, abre `binExport.html?did&path=<fl>&pathdown=<fsl>`), botón exportar detalle (zip).
- **Acciones**: `Procesar alarma` (si `isAlarmHandle` → §4.4), `Generar ticket` (si objectType 1, no v2, no oculto; primero `judgmentTicketExist`), `Exportar detalle`.
- **Endpoint**: `POST /report/StandardReportAlarmSuBiao_alarmEvidence.action?guid=&begintime=&alarmType=&toMap=&language=[&isBlackVehicle][&isVideo=1&vehiIdno=..&mediaType..]` (sin cuerpo). Verificado:
  - Respuesta `{result:0, cache:1, images[], vedios[], bins[], others, currTime, gpsValue{jingDu,weiDu,mapJingDu,mapWeiDu,geoJingDu,geoWeiDu}, infos{vn,did,pl,cn,jd,wd,sp,tp,dt,lc,dn,dp,dc,dm,ph,phmd5,im(nº adjuntos),hc,gu,abbr,rec(recId),sa,pt,dtStr}}`.
  - Cada ítem media: `fl` ruta en el DVR (`C:/gStorage/JPEG_FILE/<fecha>/<n>.picfile`, `.../RECORD_FILE/<did>/<fecha>/*.mp4`), `ft` (0 foto,1 video), `fs` tamaño, `fo` offset (las fotos son `.picfile` contenedor: se leen por offset+longitud), `st`, `did`, `vid`, `fb/fe` epoch ms inicio/fin, `chn`, `fn`, `loc`, `sr`, y **URLs listas**: `fsl` (reproducir/ver, `http(s)://<media-host>:<port>/3/5?...&jsession=`), `wfsl` (misma por WebSocket `wss://...:16611/3/5?...`, preferida si no es IE), `dsl` y `downloadUrl` (descarga con nombre `SAVENAME`), `psl` (vídeo vía WS reproductor), `flmd5`, `fileSvr`, `ip/port`.
  - Fotos se muestran con `<img src=fsl>`; video con reproductor Flash `Cmsv6Player` `startVod(i, wfsl||fsl, 1)` (1/4/9 ventanas según nº videos). **Clonar con `<video>`/HLS-MSE propio o proxy: la URL `/3/5` es del media server C++ (formato propietario)**. Marca de agua opcional (`isEnableWatermarkOverlay`).
- **Variante legacy**: foto por `MobileAction_imageName.action?FLENGTH&FOFFSET&FPATH&MTYPE=1&SAVENAME[&jsession]` y `/StandardReportMediaAction_reOffsetImg.action?fileSize&fileOffset&filePath&MTYPE=1&SAVENAME` (rutas `GWMEDIA_FACE`); `/report/StandardReportAlarmSuBiao_downLoad.action?isTure=1&path=`.
- **API pública equivalente** (open/webApi): `StandardApiAction_alarmEvidence.action?jsession&devIdno&guid&alarmType&begintime&toMap` y `zipAlarmEvidence` (mismos params), `queryAlarmDetail` (`devIdno,begintime,endtime,armType=csv,handle,currentPage,pageRecords,toMap`), `queryIdentifyAlarm` (`vehiIdno,begintime,endtime,toMap`), `vehicleAlarm` (`DevIDNO`), `performanceReportPhotoListSafe` (ver §3.4).
- **Casos borde**: sin adjuntos → mensaje `no_image`/`errNoExist` y cierra diálogo; alarma sin `infos` → "sin datos"; adjunto aún no subido: el terminal sube después (alarma 638/688 notifica fin); botón "subir adjunto" (§3.2).

### 3.2 Solicitar adjunto al terminal (re-subida)
- Icono "subir archivo adjunto" en fila (`doAlarmUploadOprate(guid, devIdno, armDesc)`): solo habilitado si `imgInfo>0` y `armDesc` casa `regexUpload` [CN-protocolo SB/CB/...].
- `POST {gatewayServer}/2/112?jsession=` body `{DevIDNO, Guid, AlarmCode(hex tras '='), jsession}` → toast `sendInstructionSuccess`. Anti doble clic (`isUpload_`). **ALTA** (en protocolo propio de DVR se reemplaza por comando de re-subida).

### 3.3 Adjunto de manejo (archivo del operador)
- En el formulario de manejo (§4.4): `upload` layui, campo `uploadFile`, `POST StandardReportAlarmAction_uploadAlarmHandlingFileuq.action` con param `json={fileName(encodeURI), dataList:[LIST]}` multipart; **permitidos**: jpg,jpeg,png,txt,doc,docx,pdf; **tamaño** >0 y ≤10 000 KB (valida `file.size/1024>10000`); un solo archivo; se sube **antes** de enviar el manejo (`clickUpload`). Respuesta `{result:0}`.

### 3.4 Consulta de evidencia multimedia (`safeAlarm_performance`) (menú "Consulta de seguridad activa")
- **Propósito**: galería paginada de fotos/vídeos de alarmas por vehículo. **MEDIA**.
- **Filtros**: tiempo, vehículo(s) (`vehiIdnos`), empresa, `mediaType` (0 foto de vehículo, 1 video; -1 todos), tipo de alarma (árbol §10, `alarmType` csv), `queryTypeLike/queryValueLike`, `vehicleType`.
- **Endpoint**: `GET /StandardReportMediaAction_performanceReportPhotoListSafe.action?byId=1&begintime&endtime&alarmType&toMap&mediaType&selCompanyId&status=0&queryTypeLike&queryValueLike&vehicleType&desc=1` + paginación `currentPage`,`pageRecords=10` (cuerpo `vehiIdnos`). Respuesta `infos[media]` + `pagination`; miniaturas con marca de agua opcional.

---

## 4. Gestión de alarmas (manejo, apelación, auditoría)

### 4.1 Manejo de alarmas seguridad activa `safeAlarmHandle` (también `safePlatformAlarmHandle` y `swtichVehiNetInPage?objectType=…`)
- **Propósito**: listar alarmas de seguridad activa y atenderlas (individual/lote), generar ticket, apelar. **ALTA**.
- **Filtros**: tiempo (por defecto hoy); vehículo o conductor (`objectType` 1/2; selector con árbol, `*` todos); empresa; tipo de vehículo; tipo de alarma (árbol multi-selección, `type`=csv de ids, vacío = todos los del árbol §10); condición de manejo `handleStatus` {2 todos,0 no procesada,1 procesada} (defecto 2→todos); método `handleWay` (enum §0, `''` todos); estado del reporte `reportStatus` {5 todos,0..4,210-216} (oculto si policía); nivel `status` {0 todos,1 nivel uno,2 nivel dos}; búsqueda libre `queryTypeLike/queryValueLike`; checkbox "refrescar tras manejar" (`isCustomNake`).
- **Columnas** (☐ + etiqueta → campo): Índice `index`; Operador `operator` (acciones); Adjuntos nº `imgInfo`; Placa `vehiIdno`; ID dispositivo `devIdno`; Conductor `driverInfo`; Empresa `companyName`; Flota `fleetName` (si HuanQi); Color placa `plateType`; Tipo vehículo `vehicleType`; Estado vehículo `vehiStatus` (taxi, oculta salvo 808check); Tipo de alarma `armTypeStr`; Nivel `alramLeave`; Fuente `alarmSource` (设备=dispositivo/platform); Inicio `armTimeStart`(←`bTimeStr`); Fin `armTimeEnd`(←`eTimeStr`); Duración `timeLength`; Vel. inicial/final `startSpeed/endSpeed` (÷10, km/h); Altura inicial/final `startGaodu/endGaodu`; Lat/Lon inicial/final `startJingWei/endJingWei`; Posición inicial/final `startPosition/endPosition` (link a mapa); Info alarma `armInfoDesc`; Estado reporte `picId`; Estado `handleStatus`; Usuario `handleuser`; Contenido `handleContent`; Método `handleWay`; Tiempo manejo `handleTime`. Ocultas: `vehiId,armType,isGenerateTicket,guid,devIdno,bTimeStr,recId,armDesc,handleStatusEx,endtime`. Selector de columnas persistente (`toggleColToChange`).
- **Campos de fila (verificado con 1 registro real)**: `guid,id,vehiId,vehiIdno,companyId,companyName,fleetName,devIdno,armTimeStart,armTimeEnd,armType,armInfo,param1-4,armDesc,statusStart,statusEnd,imgInfo,handleStatus,handleInfo,createTime,timeLength,startPosition/endPosition ("lat,lng"),recId,picId,alarmSource,handleuser,handleContent,handleTime,handleWay,plateType,startJingDu,startWeiDu,smlat,endJingDu,endWeiDu,emlat,startSpeed,endSpeed,startLiCheng,endLiCheng,armInfoDesc,vehicleType,alramLeave,driverInfo,driverId,bTimeStr,eTimeStr,velocityType,isGenerateTicket,approvalStatus,installVideo,handleUserId` (+ ~60 campos null de otros reportes).
- **Acciones por fila (`operator`)**: (1) **Manejar** (lápiz) habilitada si `handleStatus==0` o (`handleStatus<0 && approvalStatus==3`) o (`handleStatus>0 && repeatProcessing`); gris si ya procesada → abre visor+manejo (§3.1/4.4); (2) **subir adjunto** (§3.2); (3) **ver recorrido** (`showAlarmLine`); (4) **Generar ticket** (solo `objectType==1`): gris si `isGenerateTicket==1` (ya tiene ticket) o si `handleStatus==5` (falso positivo no genera ticket); (5) **Apelar** (priv 158): gris si `handleStatus!=0`, ya existe apelación (`approvalStatus` truthy) o pasaron >48 h desde `createTime`.
- **Acciones de lote** (toolbar, requiere `isAlarmHandle`): **Manejo por lote** (`doAlarmBatchHandle`: arma `idnoStr`/`alarmTypes` csv → diálogo `alarmHandleNew.html?isBatch=1&handle=<0|1>` 800×550); **Generar ticket** por lote (misma placa obligatoria `select_same_vehi`; sin tickets previos `alarm_have_ticket`; sin falsos positivos `false_alarm_ticket`); **Procesar reporte por lote** (`processingReport.html?alarmId=<recIds csv>` 300×200; submit `ajaxSaveAlarmHandle(type)`).
- **Endpoints**:
  - Lista: `POST /report/StandardReportAlarmSuBiao_detail.action` (verificado; ver filtros arriba + `page`,`rp`, `json`, `vehiIdnos`, `excelType=1`, `isInt=1`, `isTicket=Y`). Paginación estándar (36 661 alarmas en 2 días con 10 tipos DSM/ADAS → usar rangos pequeños).
  - Export: `POST /report/StandardReportAlarmSuBiao_detailExcel2.action?showFleetName=&objectType=&excelType=6&exportType=1|2|3&toMap=&selCompanyId=&status=&handleStatus=&handleWay=&queryTypeLike=&queryValueLike=&vehicleType=&reportStatus=` (asíncrono → centro de descargas). Otras variantes: `detailExcel.action?isInt=1&objectType=` (centros por categoría), `detailExcelHuanQi.action` (alarma clave).
  - Manejo: §4.4.
  - Procesar reporte: `POST /report/StandardReportAlarmAction_rocessingReport.action` body `{LIST:[{Guid,DevIDNO,InfoID,ArmType,ArmDesc,AccountID,Time,Result}]}` → `{result:0}` o `{cmsserver:1,result:<code>}`; tras OK actualiza la celda `picId`. [CN] (reporte a plataforma 809).
  - Gateway: `getGateStoServer`.
- **Permisos**: `isAlarmHandle` (sin privi 680), 158 (apelar), 656 (TTS), `isPolice`.
- **Notas/borde**: guid como PK; `recId` es el InfoID para el terminal; el lote exige `Time` válido (`bTimeStr` parseable, o `endtime` fallback); doble envío bloqueado con `isSend_`; tras éxito la fila se deshabilita localmente (o recarga a 1 s si checkbox). `handleContent` con `&` separa método/texto; para falso positivo (way 5) el texto es el motivo (§5). Fila con apelación pendiente no se puede manejar en lote (se filtran: `getAlarmAppealByGuidStr` → solo pasan las sin apelación o con `approvalStatus==3`; si ninguna → `alarm_areade_shensu`).

### 4.2 Apelación de alarma (`safeAlarmAppeal.html?pageType=1`) — rol **apelante** (priv 158)
- **Propósito**: listar y seguir las apelaciones propias de alarmas ya generadas (reclamar falso positivo/error del sistema) y editarlas cuando el auditor las devolvió. **ALTA**.
- **Filtros**: tiempo de apelación (`label_appeal_time`, selector §0), vehículo (o conductor), tipo de alarma (árbol), estado de aprobación `approvalStatus` {0 todos,2 pendiente,4 aprobada,1 "primera revisión no aprobada",3 auditoría no aprobada,5 revisión vencida}.
- **Columnas** (etiqueta → campo): Índice; Operador `operator`; Placa `vehiIdno`; Tiempo de proceso `processTime`; Estado aprobación `approvalStatusStr` (clase CSS `appealStatus<N>`); Hora de apelación `newAppealTime`; Auditor `newAuditUserName`; Hora auditoría `newAuditTime`; Conductor `driverInfo`; Empresa `companyName`; Color placa `plateType`; Tipo vehículo `vehicleType`; Estado `vehiStatus`; Tipo alarma `armTypeStr`; Nivel `alramLeave`; Fuente `alarmSource`; Inicio/Fin `armTimeStart(btimeStr)/armTimeEnd(etimeStr)`; Duración `timeLength`; Vel. ini/fin; Altura ini/fin (de `statusStart|End[7]`); Lat/Lon; Posición ini/fin. Ocultas: `vehiId,armType,isGenerateTicket,start/endJingDu/WeiDu`. Campos de apoyo: `id` (id de apelación), `approvalStatus`, `devIdno`, `guid`.
- **Acciones**: icono editar (si `approvalStatus==1`) → `editAppeal(id,2)`: pre-chequea `GET /report/alarm_appeal/getAlarmAppealById?id=` y si el estado ya cambió muestra `appeal_is_exist`; abre diálogo `StatisticalReports/alarmAppeal/safeAlarmAppealInfo.html?type=edit&id=` (975×700) [HUECO: HTML no presente → campos/validaciones del formulario de apelación y el endpoint de guardado no están en el espejo]; en cualquier otro estado icono "detalle" (`type=view`). Icono trayecto `showAlarmLine`. Tras guardar: `doSaveSuc` recarga + toast `saveok`.
- **Crear apelación** (desde §4.1): `doAppeal(row)` → `GET /report/alarm_appeal/getAlarmAppealByGuid?guid=` → `data[]` vacío = se puede; si existe → `appeal_is_exist`. Abre `AlarmAppealInfo.html?guid=` (900×400, [HUECO]). Regla: solo alarma `handleStatus==0`, sin apelación previa y `createTime` ≤ 48 h. Éxito: `doSaveAppealSuc`.
- **Endpoints**: `POST /report/alarm_appeal/loadAppealPage` (params: `pageType`=1, `approvalStatus`, `vehiIdno`,`type`,`begintime`,`endtime`, `handleStatus=2`, `objectType`, `toMap`, `selCompanyId`, `vehicleType`, `isTicket=Y`, `reportStatus=5`, `json`, page/rp). Verificado: `{result,message,data,pagination,infos:[],key,resMap}`. Export `POST /report/alarm_appeal/export?exportType=1|2|3` (form: `vehiIdno,approvalStatus,begintime,endtime,pageType,type,toMap,selCompanyId,vehicleType,xzOrPage=1`). Lectura: `getAlarmAppealById?id=` → `{data:{approvalStatus,...}}`; `getAlarmAppealByGuid?guid=` → `{data:[...]}`; `POST getAlarmAppealByGuidStr {guidStr:"g1,g2"}` → `{data:[{guid,approvalStatus}]}`.
- **Flujo y estados (INF por UI)**: alarma generada → (operador no manejó, <48 h) **apelante crea** apelación → `approvalStatus=2 Pendiente` → **auditor** revisa: `4 Aprobada` (alarma queda como falso positivo/legítima), `1 Primera revisión no aprobada` (vuelve al apelante, editable en su página), `3 Auditoría no aprobada` (rechazo final: la alarma vuelve a poder manejarse, `getOperatorAlarmHandle` la rehabilita), `5 Revisión vencida` (timeout, auditable de nuevo). Mientras exista apelación (≠3) la alarma no puede manejarse (ni individual ni lote).
- **Permisos**: página accesible desde menú `safeAlarmAppeal`; apelar requiere priv 158; `pageType` decide rol.

### 4.3 Auditoría de apelación (`pageType=2`) — rol **auditor**
- Mismo listado/columnas/filtros que 4.2, título `safe_alarm_appeal_audit`; clases CSS `auditStatus<N>`/`auditProcessTime<N>`. Acción **Revisar** (icono `icon-ttx-shenhe`) solo si `approvalStatus ∈ {2,5}` → `editAppeal(id,2)` → diálogo `safeAlarmAppealInfo.html?type=edit&id=` con título `audit_alarm_appeal`; pre-chequeo `audit_is_exist` si el estado cambió. Demás estados: detalle. Endpoint de dictamen: [HUECO]. Mismos endpoints de lista/export con `pageType=2`.
- **Hueco**: resultado (aprobar/rechazar), motivo, adjuntos del auditor, plazo para "revisión vencida" (probablemente 48 h/horas configurables) no verificables.

### 4.4 Diálogo de manejo `EvidenceManagement/alarmHandleNew.html` (800×550)
- **Campos** (layui form): 
  - Tipo de mensaje (checkbox bitmask): urgente `1`, pantalla terminal `100`, audio terminal `1000`, pantalla publicitaria `10000` (suma binaria → `TtsFlag`) — solo si priv 656.
  - Contenido `handleContent` textarea **obligatorio** (si se envía mensaje o manejo), máx **240**; botones "frases comunes" (`selectHandleMsg`, doble clic para insertar) y "gestionar frases" (`settingHandleMsg`: añadir/borrar; `StandardTTSAction_addFixedTtsInfo.action {content(encodeURIComponent),type:1}`, `delFixedTtsInfo.action?ttsId=`, precarga último `StandardTTSAction_getLastMsg.action` → `infos[{type:1,content,types:"tts|way|result|sign|falseReason"}]`).
  - **Método de manejo** `way` (select, obligatorio si se marca "manejo"): 2,3,4,5,6,8,9,10,11,12,13,14 (policía solo ≤6). Si `5` aparece **Motivo de falso positivo** `falsePositiveReason`: 7 `verified` (falso positivo verificado), 2 `equipmentfailure` (fallo de equipo), 3 `badweather`, 5 `sensitivityHigh` (sensibilidad alta), 4 `other` → se envía como `FalseArmReason`.
  - **Reporte** `report` (obligatorio si se marca "reporte"): 2 procesado,3 no procesado,4 procesamiento futuro; 210-216 (Fujian-809 [CN]); 17-22 (Shanghai-809 [CN]); oculto en inglés/`hideReport`/policía.
  - Adjunto de manejo (§3.3).
  - "Enviar de una vez" `sendOneMoule`: checkboxes m1 mensaje, m2 manejo, m3 reporte, m4 limpiar alarma (oculta), m5 re-reporte → `HandleFlag` bits 1,2,4,8,16. Botones individuales: Enviar mensaje (bit1), Manejar alarma (bit2), Reporte (bit4), Re-reportar (bit16).
- **Envío** (`alarmHandle`): 1) valida; 2) sube adjunto si hay; 3) `POST /report/alarm_appeal/getAlarmAppealByGuidStr {guidStr}` y excluye alarmas con apelación activa; 4) `POST {userServer}/2/124?jsession=` body:
  `{HandleFlag, TtsFlag, AccountID, HandleInfo(≤240), HandleWay, FalseArmReason?, Result, Types:"tts|way|result|sign|falseReason", HmHandle?(1 si repeatProcessing), LIST:[{Guid,DevIDNO,InfoID(recId),ArmType,ArmDesc,AccountID,Time(seg epoch de bTimeStr)}]}`; 5) OK → `GET /base/clearQueryCache`, actualiza fila (estado "Procesado", usuario, contenido, método, hora), cierra a 600 ms. Errores: `getServerErrorMessage(result)`/`errSendRequired`.
- **Legacy**: `StandardPositionAction_saveAlarmHandle.action` (usado por monitor, falsos positivos, identificación conductor 636 con `alarmInfo` 0/1).
- **Casos borde**: batch con alarmas sin tiempo válido se descartan; `HandleWay=5` fija `FalseArmReason`; si no se marca "manejo" `HandleWay=0`; si no se marca "reporte" `Result=0`.

### 4.5 Ticket de infracción (resumen; detalle §6)

---

## 5. Falsos positivos `alarmFalsePositiveQuery`
- **Propósito**: lista de alarmas marcadas como falso positivo (handleStatus=1, handleWay=5) con su motivo; permite revisar/re-manejar. **MEDIA**.
- **Filtros**: tiempo, vehículo/conductor, empresa, tipo de alarma (árbol), nivel (`status`), tipo de vehículo.
- **Columnas**: Índice, Operador, Adjuntos nº `imgInfo`, Placa, Conductor `driverInfo`, Empresa, Color placa, Tipo alarma `armTypeStr`, Nivel `alramLeave`, Fuente `alarmSource`, Inicio/Fin, Duración, Vel. ini/fin, Altura ini/fin, Lat/Lon, Posición ini/fin, Info `armInfoDesc`, Estado reporte `picId`, Estado `handleStatus`, Usuario `handleuser`, **Motivo de falso positivo `handleContent`** (valores: verified/equipmentfailure/badweather/sensitivityHigh/other → "Falso positivo verificado / fallo de equipo (alarm_name_405) / mal clima / sensibilidad demasiado alta / otro"), Tiempo manejo.
- **Endpoints**: `POST /report/StandardReportAlarmSuBiao_detail.action` con `handleStatus=1&handleWay=5&reportStatus=5&isTicket=Y`; export `detailExcel2.action?isInt=1&objectType=...&handleStatus=1&handleWay=5`; manejo de nuevo vía `saveAlarmHandle`/`rocessingReport`.
- **Notas**: un falso positivo **no puede generar ticket**. El motivo es el único dato estructurado; no hay endpoint específico (es un filtro de `detail`).

---

## 6. Tickets (multas/infracciones internas)

### 6.1 Manejo de tickets `ticketHandle` (**MEDIA**)
- **Filtros**: tiempo (de creación/alarma), vehículo, empresa(s) (`selCompanyId`, `selCompanyLeave`), estado.
- **Tabla maestra** (☐, dblclick carga detalle): Índice, Operador, Estado `handle` (0 no resuelta/1 procesada), Código `id`, Placa `vehiIdno`, Empresa `companyName`, Nº alarmas `alarmCount`, Inicio alarma `armTimeStart`, Fin `armTimeEnd`, Creación `createTime`.
- **Tabla detalle** (alarmas del ticket, sin paginar): Índice, Estado, ID alarma `guid`, Tipo `armTypeStr`, Velocidad `speed`(÷10), Inicio/Fin, Dirección `startAddressStr`.
- **Acciones por ticket**: **Manejar** (`ticketHandle(id)` → diálogo `ticketHandleTip.html?id=` 600×300 [HUECO: campos]; al guardar recarga + `saveok`), **Editar** (`editTicketHandle(id)`), **Imprimir** (`printTicket`: carga relación y arma texto resumen por tipo `armTypeStr` N artículos, usa `alarmTicke{companyName,vehiIdno,...}`), export Excel.
- **Endpoints**: `POST /report/StandardReportTicketHandleAction_loadTickePage.action?type=handle` → `infos[{id,vehiId,vehiIdno,companyName,alarmCount,armTimeStart,armTimeEnd,ticketTimeStart,ticketTimeEnd,handle,createUserId,handleByUserId,handleUserName,handleTime,ticketUrl,certUrl,result,driverId,driverName,createTime}]` (verificado, 3 695 tickets). `POST ...loadTickeRelationPage.action?tickteId=<id>&toMap=` → `{infos:[alarmas], alarmTicke:{...}}`. `...detailExcel.action?begintime=...` export. **Generar** (desde alarma): `POST judgmentTicketExist.action {guids:[..]}` → `{message}` si alguna ya tiene ticket (muestra y aborta); luego diálogo `generateTicket.html` 900×600 con filas `{guid,vehiIdno,companyName,armTypeStr,armTimeStart,armTimeEnd,speed,startAddressStr,startAddress("lng,lat"),endAddress,vehiId,armType,driverName}` + [HUECO: `punishmentType/punishmentContent`, endpoint de guardado].
- **Notas**: ticket agrupa alarmas de **una misma placa**; excluye falsos positivos; `ticketUrl/certUrl` = documento/ certificado adjunto (subida [HUECO]).

### 6.2 Archivo de tickets `ticketFile` (**BAJA/MEDIA**)
- Igual a 6.1 pero `type=file`; columnas: Índice, Operador, `handle`(oculta), Código `id`, Placa, Empresa, Nº alarmas, Manejado por `handleUserName`, Tiempo de manejo `handleTime`, Creación `createTime`. Solo consulta, detalle por `loadTickeRelationPage`, export `detailExcel`.

---

## 7. Centros de evidencia por categoría y reportes derivados

Todos comparten **un solo endpoint** `POST /report/StandardReportAlarmSuBiao_detail.action` (mismos params y columnas de §4.1) cambiando el `type` (lista de ids) y el título; export `detailExcel.action?isInt=1&objectType=<n>` (o `langTitle=<clave>`). Pestañas (menú `subiaoSafety`, `swtichVehiNetInPage.html?objectType=N` decide la variante; `objectType`: 2 anormal, 3 TPMS, 4 BSD, 11 violenta, 12 satélite, 13 detección inteligente, 15 identificación conductor, 16 operación vehículo, 17 fallo equipo, `fierceDrivingIo` IO).
Filtros extra de estas pantallas: duración de alarma (`label_alarmLength`), nivel (`reportInfo_grade`), estado de reporte (`rocessing_report_status_label`, no en policía), manejo, conductor/vehículo. Acciones: manejar/ver evidencia/trayecto/ticket igual que §4.1. Tipos por pantalla (token del árbol → ver §10):

| Pantalla | Título (clave lang) | Tokens `type` |
|---|---|---|
|ADAS `alarm_detail_shubiao`|`subiao_safety`|alarmLeaveType_600/602/604/606/542/1211/1214/1217/1220/1223/1400/1402/1439, frequent, signs, barrier, identify, snapshot, curvedCar, auxiliarySB, intersectionSB, solidLineSB, deviceFailureSB, lowSpeedFcwWarning, alarmType_839, blacklisted, whitelisted, authorizeOverdue, unauthorized|
|Anormal (DSM) `abnormal_detail_shubiao`|`subiao_abnormality`|alarmLeaveType_618/620/622/624/626/702/706/708/710/525/1226/1228/1230/1232/1238/1408, automatic, change, notWork, drinkWater, driverIC, driverident, sunglassFailure, driverMonitoringSB, driverAbnormalSB, occlusionSB, substitutionSB, overtimeSB, oneHandsOff, longDrivingDsm, driverReturnDsm, driverIdentityFailureDsm, driverIdentitySuccessDsm, driverFaceCaptureDsm, alarmType_526|
|TPMS `tire_detail_shubiao`|`subiao_tire`|tiretime, tireovertop(6321), tirelow(6322), tirehigh(6323), tiresensor, tirebalance, tireair, tirebattery (todo = 632)|
|BSD `other_detail_shubiao`|`subiao_rear`|rear(633), leftRear(634), rightRear(635), alarmType_747/748/749, alarmLeaveType_1234, alarmType_1414/1415/1432/1444/1445|
|Violenta `fierce_driving_shubiao`|`fierce_driving`/`safety_io`|acceleratedSB(720), decelerationSB(721), sharpTurnSB(722), idleSpeedSB(723), flameoutSB(724), coastingSB(725), overturnSB(726), alarmType_1236/1242/1243/1244/1416-1427|
|Satélite `satellite_position_shubiao`|`satellite_position`|overspeedSB(727), overspeedSBRoad(744), alarmType_1406/1407/1412/1413|
|Detección inteligente `intelligent_detection_shubiao`|`intelligent_testing_evidence_center`|carOverloadSB(740/741), offSitePassengerSB(742/743), alarmType_527/528/529/545/549/1237|
|Identificación conductor `driver_identification_subiao`|`driver_identification_evidence_center`|alarmType_511/636/643/646/647/648/649/664/686/696/697/698/699 [CN]|
|Operación vehículo `vehicle_operation_monitoring_subiao`|`vehicle_operation_monitoring_evidence_center`|alarmType_512/513/514/515/523/524 [CN]|
|Fallo de equipo `equipment_failure_monitoring_subiao`|`equipment_failure_monitoring_evidence_center`|alarmType_516-522 [CN]|

(Tokens `alarmLeaveType_N` expanden a par nivel1/nivel2 N,N+1 [+nivel 3]; `alarmType_N` = código exacto. La expansión token→códigos la hace el servidor [HUECO: tabla exacta; ver `getTypeByarmType`/`getAllAlarmTypesId` en `alarmTreeSelect.js`].)
**Prioridad**: ADAS, anormal(DSM), TPMS, BSD, violenta: **ALTA**; satélite/detección inteligente: **MEDIA**; identificación, operación vehículo, fallo equipo [CN] (JT808 Su-Biao): **BAJA** salvo identificación facial (MEDIA).

### 7.3 Identificación del conductor (`drivingBehavior_unknow*`, `driver_identification`)
- **Propósito**: eventos de reconocimiento facial/IC del conductor (comparación con tarjeta, patrulla, encendido, retorno...). `pageType` 0 informe, 3 consulta de evidencia. **MEDIA** (facial) / [CN] BAJA el resto.
- **Filtros**: tiempo, vehículo, tipo (`type` -1 todos / ids 511,636,643,646-649,664,686,696-699), `typeStatus` {-1 todos,1 identificación correcta,0 fallo}, `handleStatus`, `handleWay`, nivel.
- **Columnas**: Índice, Operador, Placa, Conductor `driverInfo`, Empresa, Color placa, Tipo `armTypeStr`, Fuente, Hora `armTimeStart`, Altura, Posición, Velocidad, Info `armInfoDesc`, Estado reporte `picId`, Estado, Usuario, Contenido, Método, Tiempo manejo (+ resultado de identificación `report_subiao_safety_driver_abnormal_result`).
- **Endpoints**: `POST /report/StandardReportAlarmSuBiao_driverDetail.action?isInt=1` (+ `driverDetailPhoto.action?isInt=1` para fotos), export `detailExcel.action?isInt=1&type=`. Visor `EvidenceManagement/driver_identification.html` (`driver.js`): `GET /report/StandardDriverAction_findDriverEx.action?id=<driverId>&devIdno=` datos del conductor registrado; foto base vs foto capturada (`alarmEvidence` con `noSession=1` para tipos 510,511,699,643); **marcar resultado**: `saveAlarmHandle` con `typeIdno=636`, `alarmInfo` 1=éxito/0=fallo, `condiIdno`=descripción. Textos: "Identificación correcta/Fallo".

### 7.4 Alarma clave integral `comprehensiveSafeKeyAlarmReport` (**BAJA**, HuanQi/cliente específico)
- Filtros como §4.1 (árbol `initObject(10)` restringido por `GET StandardServerAction_getComprehenKeyAlarmConfig.action` → `info.dataValue` csv de tipos, agrupados por clasificación). Columnas: Índice, Operador, Placa, Conductor, Empresa, Color placa, Tipo vehículo, Tipo, Nivel, Inicio/Fin, Duración, Vel. ini/fin, Posición ini/fin, Estado, Usuario, Contenido, Método, Tiempo. Endpoint `detail.action` (+ `detailExcelHuanQi.action`). Configuración en admin ("alarma clave": `StandardServerAction_getKeyAlarmConfig`).

### 7.5 Alarmas sin adjunto `noAttachmentAlarmDetail` (**MEDIA**)
- Detecta alarmas sin media subida (para re-solicitar §3.2). Filtros: tiempo, vehículo, empresa, tipo de alarma, tipo vehículo. Columnas: Índice, Operador, Adjuntos nº, Placa, Conductor, Empresa, Color placa, Tipo, Nivel, Fuente, Inicio/Fin, Duración, Vel. ini/fin, Lat/Lon, Posición ini/fin, Info alarma.
- Endpoint: `detail.action` con `status=2&selectNoAttachmentAlarm=true` (+ `isTicket=Y`); export `detailExcel2.action?isInt=1&objectType=`; usa `judgmentTicketExist` y gateway.

### 7.6 Kilometraje sin alarma `UnalarmedMileageAnalysis` (**BAJA/MEDIA**)
- Vehículos con muchos km sin generar alarma (posible equipo ADAS inoperante). Filtros: vehículo, empresa, tipo de vehículo, `handleStatus`, `type`, **umbral** `unalarmedMileage` (km), `queryTypeLike/Value`.
- Columnas: Índice, Placa, Empresa, Color placa, Clasificación `classTypeStr`, En línea `online`, Última hora GPS `gpsTime`, Última alarma `alarmTime`, Último tipo `armTypeStr`, Km actual `liCheng`, Km en la última alarma `alarmMileage`, Km sin alarma `noAlarmMileage` (= liCheng − alarmMileage) [INF].
- Endpoints: `POST /LastSafetyAlarm/list` (en la prueba respondió `result:10001`: requiere parámetros/ permisos adicionales que no se pudieron inferir [HUECO]); export `POST /LastSafetyAlarm/export?objectType=1&exportType=`.

---

## 8. Análisis de alarmas (resúmenes subiao) **MEDIA**
- **Empresa** `companyArmSummary_subiao`: `POST getCompanyArmAnalyze.action`, gráficas `getCompanyArmAnalyzeForCharts.action`, export `companyArmAnalyzeExcelNew.action?toMap=`. Filtros: tiempo, empresas (`companyIds`,`selCompanyId`,`selCompanyLeave`), tipo de alarma (`armType`), `ischarts`. Columnas: Índice, Empresa `companyName`, Alarmas/100 km `armKilometers`, Total `armCount`, Distancia `liCheng`.
- **Vehículo** `vehicleArmSummary_subiao`: `getVehicleArmAnalyze`, `...ForCharts`, detalle `getVehicleArmDetail` (cols: hora `bTimeStr`, placa, conductor, velocidad, tipo, altura, lng, lat, domicilio, estado), export `vehicleArmAnalyzeExcelNew`/`vehicleArmDetailExcel`. Cols resumen: Placa, Alarmas/100 km, Total, Distancia, Empresa. Filtros: `vehiIdnos`,`byVehi`,`queryTypeLike/Value`,`vehicleType`.
- **Conductor** `driverArmSummary_subiao`: `getDriverArmAnalyze`, `...ForCharts`, `getDriverArmDetail`, export `driverArmAnalyzeExcelNew`/`driverArmDetailExcel`; cols Conductor `driverName`, Alarmas/100 km, Total, Distancia, Empresa, Calificación `totalScore`, `driverId`.
- **Tipo de vehículo** `vehicleTypeSummary_subiao`: `POST /report/ChuanBiaoVehicleTypeAlarmController/list` y `/export`; cols Tipo `vt`, Nº vehículos `vehiTotal`, Total alarmas `alarmSum`, Alarmas manejadas `alarmHandleSum`, Tasa de manejo `handleRate`, Tiempo medio de respuesta `handleTimeRate`. [CN-nombre "ChuanBiao"] funcionalidad útil.
- Fórmula transversal: alarmas/100 km = `100*count/licheng` (0 si licheng==0).

---

## 9. Retratos de riesgo y calificación **ALTA/MEDIA**

### 9.1 Retrato de vehículo `vehiclePortrait`
- **Filtros**: vehículo (obligatorio, `report_selectVehiNullErr`), tipo de informe (`rp`: 0 diario, 1 semanal, 2 mensual), fechas (diario ≤31 días `date_over30`, inicio ≤ fin). Si `rp!=0` o inicio==fin: modo "un día" → muestra comparación periodo anterior (HB/MoM) y rank anterior.
- **Endpoint**: `GET /report/StandardReportAlarmSuBiao_getVehicleScore.action?vid=<vehiId>&begintime&endtime&rp=` (verificado) → `infos{vehiName, listSummary{vehiId,licheng,workTime,totalScore,alarmCount,armKilometers,adasCount,dsmCount,bsdCount,fdCount,spCount,vomCount,vigilanceScore,awarenessScore,stationarityScore,concentrationScore,maneuverabilityScore}, avgCompanyData{(mismo)+vehiCount,armKilometers}, listVehi[{gpsDateI|weekDate|monthDate,totalScore,alarmCount}], companyListSummary[idem], interValDate[epoch ms]|interValDateStr[], alarmCountList[{armTypeStr,count,prevCount}], compAvgCount[], rank, vehiIds(total en empresa), prevRank, prevTotalScore, prevCompanyScore, prevLicheng}`.
- **Visualización**: puntaje total (2 dec), HB%, nivel estrellas, **radar 5 dimensiones** (0-100): Vigilancia `vigilanceScore`, Conciencia `awarenessScore`, Estabilidad `stationarityScore`, Concentración `concentrationScore`, Maniobrabilidad `maneuverabilityScore`; curva diaria de puntaje vs promedio empresa; alarmas/día vs empresa; ranking de comportamiento (alarmas/100 km vs periodo anterior vs promedio empresa); resumen (km, horas de trabajo, alarmas, promedio empresa `armKilometers/vehiCount`); rank `rank/vehiIds`. Exportar PDF.
- **Fórmulas en cliente**: `nivel = (avg==100) ? 5 : max(1, floor((avg-40)/10))` (≥90→5 estrellas, 80-89→4, 70-79→3, 60-69→2, <60→1; colores QR `["#2c9003","#0ae0ce","#096be3","#b80ce8","#d7074a"]` indexados `5-nivel`); `HB% = (avg-prev)/prev*100` (si prev vacío: `avg*100`); colores rojo si ≥0 / verde si <0 (¡invertido semánticamente: más puntaje = mejor!); alarmas/100 km `formatAlarm = 100*count/licheng`; promedio empresa por tipo `formatAlarm(compAvgCount, avgCompanyData.licheng)/vehiCount`.
- **Cálculo del puntaje (servidor, ver §9.5)** [INF]: cada dimensión parte de `weights` (24/18/22/16/20 = 100 total) y resta `deduction` por alarma de los tipos listados en la norma; `totalScore` = suma de dimensiones. La normalización (por 100 km o por día) **no es visible en el cliente** [HUECO: validar con datos reales antes de reimplementar].

### 9.2 Retrato de conductor `driverPortrait`
- Idéntico; `GET getDriverScore.action?did=<driverId>&begintime&endtime&rp` (mismo `infos` + `driverImg`, `vehiName`).

### 9.3 Retrato de empresa `companyPortrait`
- `GET getCompanyPortrait.action?cid=<companyId>&...` → `listVehi`, `prevListVehi`, `companyListSummary`, `driverImg`... Mismos widgets agregados por flota. 

### 9.4 Calificación (ranking) `driverGradeSummary_subiao.html?objectType=` (conductor/1 vehículo/2 empresa) — `driverGradeArmSummary_subiao.js`
- Filtros: tiempo, empresa(s), conductores `driverIds` (`StandardDriverAction_loadDrivers.action?type=0`), tipo vehículo, **filtro por puntaje** `scoreAlarmType`+`scoreAlarmValue`+`scoreNumber`, `selecttype`, `sortname/sortorder`.
- Columnas: Rango `index`, Nombre `driverName`, Empresa `companyName`, Puntuación `totalScore`.
- Endpoints: `POST getDriverGrade.action`; export `driverGradeExcel.action?toMap=`. Título según `objectType` (`subiao_driverGradeArmSummary`/`subiao_vehicleGradeArmSummary`/`Enterprise_Score_Report`).

### 9.5 Norma de calificación `gradeDesciption` (ADMIN, **ALTA** para reimplementar el score)
- **GET** `/report/StandardReportAlarmSuBiao_getGradeStandard.action` → `infos[{id,armType,parentId(dimensión 1-5),deduction,weights}]` (verificado, 60 filas). **Valores por defecto leídos del servidor**:

| Dim. (parentId) | Peso `weights` | armType:deducción por evento |
|---|---|---|
|1 Vigilancia|24|706:2, 707:3, 708:3, 709:5, 710:3, 711:5, 745:1.5, 746:3, 734:3, 735:5, 736:1.5, 737:2.5, 740:1.5, 741:2.5, 742:0.25, 743:0.5, 633:0.05, 634:0.05, 635:0.05|
|2 Conciencia|18|618:0.25, 619:0.5, 622:0.25, 623:0.5, 626:0.25, 627:0.5, 738:0.15, 739:0.25, 1226:0.25, 1227:0.5, 1228:0.25, 1229:0.5, 1230:0.25, 1231:0.5, 1232:0.25, 1233:0.25|
|3 Estabilidad|22|720:0.5, 721:1, 722:1, 723:0.5, 727:1|
|4 Concentración|16|620:0.5, 621:1, 624:0.5, 625:1, 702:2, 703:3, 644:0.5, 645:1|
|5 Maniobrabilidad|20|724:1, 725:0.5, 726:0.5, 641:0.1, 642:0.1, 704:0.1, 705:0.1, 717:0.1, 718:0.1, 719:0.1, 639:0.5, 640:1|

  (Los nombres de dimensión en lang_es: Vigilancia, Conciencia, Stationarity, Concentración, Maniobrabilidad. Suma pesos = 100.)
- **POST** `StandardReportAlarmSuBiao_saveGradeStandard.action` form `gradeStandards=JSON([{id,parentId,armType,deduction,weights}])` → `{result:0}`.
- **Validación UI**: celdas de deducción editables (texto con signo `-`); deducción ≤ peso de la dimensión (`The_deduction_value_cannot_exceed_the_weight_value`, borde rojo); botón Guardar y Exportar Excel (guarda antes de exportar). Tipos mostrados provienen de `getSafeTyAlarmTypes('_count','632')` (excluye TPMS 632).
- **Permisos**: admin (menú `subiao-gradeStandard`).

### 9.6 Reportes de seguridad (HTML/PDF por entidad) **MEDIA/BAJA**
- `companyConReport` (`getCompanyReportEx.action?cid=`), `companySafetyReport` (`getCompanySafetyReportEx.action?cid=`), `vehicleSafetyReport` (`getVehiSafetyReportEx.action?vid=`), `companyComplexReport` (`getCompanyComplexReportEx.action?cid=`): gráficas ECharts (índice y puntaje por empresa/vehículo, tendencia de alarmas normales vs de seguridad, pie por tipo) + tabla (Índice, Nombre de alarma, Nº alarmas, Nº manejadas, `huanbi` variación vs periodo anterior). Params: periodo (diario/semanal/mensual) + `cid`/`vid`. Exportables a PDF.

---

## 10. Catálogo de tipos de alarma (código → nombre es, grupo)

Fuente: `js/alarmTreeSelect.js` (`alarmTreeManager`) + `lang_es.js` (`alarm_name_<code>`). Nivel: pares `N`=nivel uno, `N+1`=nivel dos; sufijo 3 = nivel 3 (rango 12xx). Los nombres se pueden sobrescribir por servidor (`loadAlarmNameData`). Grupos del árbol `alarmTreeManager`: adas(-1), dsm(-2), tmps(-3), bsd(-4), fd(-5, conducción violenta), sp(-6, posicionamiento satelital), ID(-7, detección inteligente), common(-8), speed(-9), fatigue(-10), video(-11), disk(-12), malfunction(-13), operate(-14), fuel(-15), other(-16), io(-17), fence(-18), safe(-19, ADAS "asistido" legacy), platform(-20), driverIdentification(-21), gsensor(-22), login(-23), government(-24), custom(-25), safetyDriverIdentification(-26), safetyVehicleOperationMonitoring(-27), safetyEquipmentFailureMonitoring(-28), taxi(-29), adas_other(-31), aebs(-32).
Variantes del árbol por `initObject(type)`: 1 = seguridad activa numérica (códigos), **2 = seguridad activa por token (usado por Apelación/Manejo: ids `alarmLeaveType_N`)**, 3,4 (DSM)...13+ específicos de reportes. [CN]: grupos 26/27/28, 809 (Fujian/Shanghai), taxi 800-816, 530-537 lista negra/blanca (vehículos de obra civil).

Resumen de seguridad activa núcleo (**ALTA**): ADAS 600-613, 700-701, 715-716, 728-733, 839-841, 1207-1225, 1400-1403, 1439-1440 · DSM 618-627, 639-646, 702-711, 717-719, 734-739, 745-746, 845-847, 1200-1206, 1226-1233 · BSD 633-635, 747-749, 1234-1235 · TPMS 632 (6321 sobrepresión, 6322 baja presión, 6323 alta temperatura, sensor, desbalance, fuga lenta, batería baja) · Conducción violenta 720-726, 1236, 1242-1244, 1416-1427 · Satélite 727, 744, 1406-1413 · Detección inteligente 527-529, 545, 549, 740-743, 1237. Eventos (sin riesgo, "captura"): 614-617, 628-631, 526, 643, 719, 842-844, 847 (ocultables con `hideEvent`).
Notificaciones de sistema (no son alarmas): **638/688** adjunto cargado, **113** (info 70/71) cambio de nivel de riesgo.

### Catálogo completo extraído (código=nombre, agrupado por grupo del árbol; nombres es de `lang_es`)

- **custom** '-25', 'Custom alarm': 1=Alarma personalizada | 638=Archivo adjunto de alarma cargado
- **operate** '-14', 'Operation alarm': 2=Alarma de botón de emergencia | 6=Alarma de puerta ilegal
- **other** '-16', 'Other alarms': 3=Nivel G excedido | 7=Alarma tres veces de contraseña incorrecta | 8=Alarma de incendio ilegal | 9=Alarma de temperatura | 13=Alarma anormal de la puerta del interruptor | 14=Alarma de estacionamiento de horas extras | 16=Alarma ACC | 116=Recopilación de INFO del controlador notificada | 125=Alarma de fatiga 84220 | 135=Estadísticas de flujo de pasajeros | 138=Descarga de área ilegal | 139=Cubierta abierta de carro pesado (139) | 143=Incidente de informe de identificación del conductor | 144=Alarma de placa de distribución | 146=En camino sin conexión | 147=Evento de vehículo desconocido | 148=Súper recordatorio | 149=alarm_name_149 | 150=Controlar el reconocimiento facial | 153=Recopilación de alarma | 155=Línea de corte de UPS | 159=El panel frontal abierto es forzado a abrir | 166=Alarma de SIM perdida | 178=alarm_name_178 | 180=alarm_name_180 | 182=Desbloqueo del dispositivo | 183=Dispositivo bloqueado | 184=Aumento anormal del nivel del agua | 185=Reducción anormal del nivel de agua | 192=Baja concentración de oxígeno | 194=Alarma de inducción de humo | 201=Alerta temprana | 205=Subtensión de alimentación principal | 206=Fallo del suministro principal | 217=Vehículos robados | 218=Alarma de desplazamiento ilegal | 231=Alarma de sobrepoblación de bus | 235=(Presión de los neumáticos) Alarma de temperatura de los neumáticos | 236=Alarma de error de configuración (presión de los neumáticos) | 237=(Presión de los neumáticos) Alarma sin sensor | 238=(Presión de los neumáticos) Alarma de bajo voltaje | 239=Alarma de presión de neumáticos | 244=Fallo de otro equipo de video | 245=Umbral de grabación | 248=Conducción anormal | 344=Bus Overrun (Platform) | 411=Tarjeta desconectada | 442=Deslizar controlador | 443=Deslizamiento del estudiante | 445=Alarma de comportamiento de conducción peligroso | 1000=Alarma de reenvío | 1001=Alarma inversa | 9999=Sobrecarga
- **video** '-11', 'Video alarm': 4=Alarma de pérdida de video | 5=Alarma de cámara cubierta | 15=Alarma de detección de movimiento
- **disk** '-12', 'Hard drive alarm': 10=Error de disco | 39=Disco 1 no existe | 40=El disco 2 no existe | 157=Alarma de sobretemperatura total | 162=Espacio en disco insuficiente
- **speed** '-9', 'speed alarm': 11=Alarma de exceso de velocidad | 428=Advertencia de exceso de velocidad
- **fence** '-18', 'fence alarm': 12=Alarma transfronteriza | 27=Dentro de la alarma de cerca | 28=Alarma de valla exterior | 29=Exceso de velocidad en la cerca | 30=Valla de salida de exceso de velocidad | 31=Baja velocidad hacia la cerca | 32=Valla de salida de baja velocidad | 33=Estacionar en la cerca | 34=Cerca de estacionamiento | 200=Alarma regional de exceso de velocidad | 211=Alarma fuera del área | 212=Fuera de línea | 213=Carreteras y falta de tiempo o demasiado largo | 214=Desviación de ruta
- **login** '-23', 'Alarm on and off line': 17=Dispositivo en línea | 67=Dispositivo OFL
- **malfunction** '-13', 'error alarm': 18=Alarma de pérdida de señal GPS | 45=GPS no válido | 202=Fallo del módulo GNSS | 203=Antena GNSS perdida o cortada | 204=Cortocircuito de antena GNSS | 207=LCD o falla de pantalla | 208=Fallo del módulo TTS | 209=Mal funcionamiento de la cámara | 215=Fallo de VSS | 712=Fallo del módulo de la tarjeta IC de permiso de transporte por carretera
- **io** '-17', 'IO alarm': 19=IO_1 | 20=IO_2 | 21=IO_3 | 22=IO_4 | 23=IO_5 | 24=IO_6 | 25=IO_7 | 26=IO_8 | 41=IO_9 | 42=IO_10 | 43=IO_11 | 44=IO_12
- **fuel** '-15', 'Oil level alarm': 46=Agregar alarma de combustible | 47=Alarma de reducción de aceite | 216=Excepción de combustible
- **fatigue** '-10', 'Fatigue alarm': 49=Conducir por fatiga | 210=Se agotó el tiempo de conducción acumulativo del día | 249=Fatiga facial | 306=Conducción por fatiga (plataforma) | 429=Advertencia de conducción por fatiga
- **platform** '-20', 'Platform alarm': 136=Desplazamiento sin conexión (plataforma) | 140=Advertencia fuera de línea (plataforma) | 141=Prohibida ninguna orden de tráfico por la noche (plataforma) | 145=Tiempo de conducción agotado (plataforma) | 151=Operación por la mañana temprano (plataforma) | 300=Alarma de exceso de velocidad regional (plataforma) | 301=Alarma regional de baja velocidad (plataforma) | 302=Área de entrada y salida (plataforma) | 303=Desplazamiento de línea (plataforma) | 304=Alarma de exceso de velocidad de período (plataforma) | 305=Periodo de alarma de baja velocidad (plataforma) | 307=Estacionamiento en horas extras (plataforma) | 308=La alarma de monitoreo de punto clave (plataforma) | 309=Alarma de exceso de velocidad de línea (plataforma) | 310=Alarma de exceso de velocidad de línea baja (plataforma) | 311=Alarma de exceso de velocidad de clase de carretera (plataforma) | 314=Alarma de exceso de velocidad nocturna (plataforma) | 326=Alarma anormal de señal ACC (plataforma) | 327=Alarma de excepción de información de ubicación (plataforma) | 328=Fuera de línea anormal a largo plazo (plataforma) | 332=Sobrecarga de carga (plataforma) | 333=Área de apertura ilegal (plataforma) | 340=Recopilar alarma (plataforma) | 341=Advertencia de punto de acceso (plataforma) | 342=Alarma de punto de acceso (plataforma) | 343=Alarma de conductor ilegal (plataforma) | 637=Alarma de conducción por distracción en la plataforma Nivel dos | 1312=alarm_name_1312 | 1314=alarm_name_1314 | 1333=alarm_name_1333 | 1441=alarm_name_1441 | 1442=alarm_name_1442 | 1443=alarm_name_1443
- **safe** '-19', 'Safety assisted driving alarm': 168=Alarma de presión de neumáticos (ADAS) | 170=Advertencia orientada | 172=Advertencia de ojos cerrados | 186=Salir del trabajo | 188=Mirar a derecha e izquierda | 190=Bostezo | 400=Advertencia de colisión del vehículo delantero | 401=Advertencia de salida de carril | 402=Detección de peatones | 403=Desviación de la lente | 406=Distancia del automóvil cerca de la alarma | 407=Freno de golpe | 408=Giro cerrado a la izquierda | 409=Giro cerrado a la derecha | 410=Cabeza baja | 430=Advertencia de colisión frontal | 431=Advertencia de cambio de carril | 432=Advertencia de presión de los neumáticos | 433=Advertencia de vuelco | 446=Alarma de curva pronunciada / curva en S | 447=Golpes feroces | 713=Conducción irregular | 714=Alarma anormal de zona ciega de giro a la derecha
- **common** '-8', 'Commonly used': 174=Advertencia móvil | 176=Advertencia de fumar | 404=Sin cinturones de seguridad
- **gsensor** '-22', 'G-Sensor alarm': 219=Alarma de vuelco de colisión | 246=Aceleración rápida | 247=Desaceleración rápida | 439=GSensor Start | 440=GSensor Stop | 441=GSensor RollOver | 444=Giro cerrado
- **dsm** '-2', 'Abnormal driving': 510=Alarma por discrepancia fiscal Nivel uno | 525=Reproducir teléfono celular Nivel uno | 526=Evento de captura de encendido | 541=Reproducir teléfono celular Nivel dos | 618=Alarma de fatiga fisiológica Nivel uno | 619=Alarma de fatiga fisiológica Nivel dos | 620=Llamar alarma Nivel uno | 621=Llamar alarma Nivel dos | 622=Alarma de fumar Nivel uno | 623=Alarma de fumar Nivel dos | 624=Alarma de conducción distraída Nivel uno | 625=Alarma de conducción distraída Nivel dos | 626=Alarma anormal del conductor Nivel uno | 627=Alarma anormal del conductor Nivel dos | 628=Evento de captura automática Nivel uno | 629=Evento de captura automática Nivel dos | 630=Evento de cambio de controlador Nivel uno | 631=Evento de cambio de controlador Nivel dos | 639=Fallo de gafas de sol Nivel uno | 640=Fallo de gafas de sol Nivel dos | 641=Tarjeta IC del controlador anormal Nivel uno | 642=Tarjeta IC del controlador anormal Nivel dos | 643=Evento de identificación del conductor | 644=Alarma de agua potable Nivel uno | 645=Alarma de agua potable Nivel dos | 702=No mire hacia adelante por mucho tiempo Nivel uno | 703=No mire hacia adelante por mucho tiempo Nivel dos | 704=El sistema no funciona Nivel uno | 705=El sistema no funciona Nivel dos | 706=Alarma de cinturón de seguridad desabrochado Nivel uno | 707=Alarma de cinturón de seguridad desabrochado Nivel dos | 708=Alarma de conductor no detectado Nivel uno | 709=Alarma de conductor no detectado Nivel dos | 710=Alarma de ambas manos fuera del volante Nivel uno | 711=Alarma de ambas manos fuera del volante Nivel dos | 717=Alarma de falla de la función de monitoreo del comportamiento del conductor Nivel uno | 718=Alarma de falla de la función de monitoreo del comportamiento del conductor Nivel dos | 719=Identidad anormal del conductor | 734=Alarma de oclusión de sonda Nivel uno | 735=Alarma de oclusión de sonda Nivel dos | 736=Alarma de conducción de sustitución Nivel uno | 737=Alarma de conducción de sustitución Nivel dos | 738=Alarma de conducción de horas extras Nivel uno | 739=Alarma de conducción de horas extras Nivel dos | 745=Alarma de volante de una mano Nivel uno | 746=Alarma de volante de una mano Nivel dos | 842=Incidente de captura de rostro del conductor | 843=Evento de retorno del controlador | 844=Evento de falla de autenticación de identidad | 845=Alarma de conducción prolongada Nivel dos | 846=Alarma de conducción prolongada Nivel uno | 847=Evento de éxito de autenticación de identidad | 1200=Alarma de fatiga fisiológica Nivel 3 | 1201=Alarma de conducción distraída Nivel 3 | 1202=Alarma de fumar Nivel 3 | 1203=Llamar alarma Nivel 3 | 1204=Alarma de ambas manos fuera del volante Nivel 3 | 1205=Alarma de cinturón de seguridad desabrochado Nivel 3 | 1206=Alarma anormal del conductor Nivel 3 | 1226=Prueba de vino fino Nivel uno | 1227=Prueba de vino fino Nivel dos | 1228=Sin prueba de vino Nivel uno | 1229=Sin prueba de vino Nivel dos | 1230=Después de conducir en estado de ebriedad Nivel uno | 1231=Después de conducir en estado de ebriedad Nivel dos | 1232=Conducir en estado de ebriedad Nivel uno | 1233=Conducir en estado de ebriedad Nivel dos | 1238=Número de prohibiciones de 1 a 4 en punto Nivel uno | 1239=Número de prohibiciones de 1 a 4 en punto Nivel dos | 1404=alarm_name_1404 Nivel uno | 1405=alarm_name_1404 Nivel dos | 1408=alarm_name_1408 Nivel uno | 1409=alarm_name_1408 Nivel dos | 1410=alarm_name_1410 Nivel uno | 1411=alarm_name_1410 Nivel dos | 1429=alarm_name_1429 | 1434=No mire hacia adelante por mucho tiempo Nivel 3 | 1435=Alarma de conductor no detectado Nivel 3 | 1447=Alarma por discrepancia fiscal Nivel dos | 1448=Alarma por discrepancia fiscal Nivel 3
- **safetyDriverIdentification** '-26', 'Driver Identification【Heilongjiang】': 511=Alarma de falla de lectura del certificado de calificación de la tarjeta IC | 636=Evento de identificación del conductor (plataforma) | 646=Evento de informe de identificación de comparación de tarjetas | 647=Evento de informe de identificación de comparación de patrulla | 648=Evento de informe de identificación de la relación de ignición | 649=Dejar el retorno para comparar el evento del informe de identidad | 664=Discrepancia de ID de persona (plataforma) | 686=Verificación dinámica (plataforma) | 696=Evento de identificación del conductor | 697=Incidente de identidad de informe de signos faciales | 698=Evento de identificación de publicación de verificación dinámica | 699=Informe de resultados de comparación de controladores
- **safetyVehicleOperationMonitoring** '-27', 'Vehicle operation monitoring': 512=Alarma de exceso de velocidad | 513=Alarma de desviación de ruta | 514=Alarma de zona / sección de carretera prohibida | 515=Alarma de accidente | 523=Operación del vehículo de inspección de la plataforma | 524=Comportamiento de conducción de inspección de la plataforma
- **safetyEquipmentFailureMonitoring** '-28', 'Equipment failure monitoring': 516=Alarma anormal de la memoria principal | 517=Alarma anormal de memoria de respaldo | 518=Alarma de señal de satélite anormal | 519=Alarma de señal de comunicación anormal | 520=Alarma de bajo voltaje de la batería de respaldo | 521=Alarma de falla de batería de respaldo | 522=Alarma de falla del módulo de certificado de calificación de la tarjeta IC
- **ID** '-7', 'Intelligent detection': 527=Cinturones de seguridad del pasajero no inspeccionados | 528=Cinturones de seguridad del pasajero inspeccionados | 529=Movimiento nocturno | 545=alarm_name_545 | 549=alarm_name_549 | 740=Advertencia de sobrecarga del automóvil Nivel uno | 741=Advertencia de sobrecarga del automóvil Nivel dos | 742=Alarma de pasajeros fuera del sitio Nivel uno | 743=Alarma de pasajeros fuera del sitio Nivel dos | 1237=alarm_name_1237
- **adas** '-1', 'active safety': 530=Alarma en la lista negra Nivel uno | 531=Alarma en la lista negra Nivel dos | 532=Alarma en lista blanca Nivel uno | 533=Alarma en lista blanca Nivel dos | 534=Autorizar alarma Nivel uno | 535=Autorizar alarma Nivel dos | 536=Desautorizar alarma Nivel uno | 537=Desautorizar alarma Nivel dos | 542=Alarma de detección de peatones Pasillo del carro Nivel uno | 543=Alarma de detección de peatones Pasillo del carro Nivel dos | 600=Alarma de colisión frontal Nivel uno | 601=Alarma de colisión frontal Nivel dos | 602=Alarma de desviación de carril Nivel uno | 603=Alarma de desviación de carril Nivel dos | 604=Distancia del automóvil cerca de la alarma Nivel uno | 605=Distancia del automóvil cerca de la alarma Nivel dos | 606=Alarma de colisión de peatones Nivel uno | 607=Alarma de colisión de peatones Nivel dos | 608=Variación frecuente Nivel uno | 609=Variación frecuente Nivel dos | 610=Alarma de rebasamiento para señales de tráfico Nivel uno | 611=Alarma de rebasamiento para señales de tráfico Nivel dos | 612=Alarma de barrera Nivel uno | 613=Alarma de barrera Nivel dos | 614=Evento de identificación de señales de tráfico Nivel uno | 615=Evento de identificación de señales de tráfico Nivel dos | 616=Evento de instantánea activa Nivel uno | 617=Evento de instantánea activa Nivel dos | 700=Advertencia de velocidad en curva Nivel uno | 701=Advertencia de velocidad en curva Nivel dos | 715=Alarma de falla de la función de asistencia a la conducción Nivel uno | 716=Alarma de falla de la función de asistencia a la conducción Nivel dos | 728=Alarma de intersección pasada rápidamente Nivel uno | 729=Alarma de intersección pasada rápidamente Nivel dos | 730=Alarma de cambio de línea continua Nivel uno | 731=Alarma de cambio de línea continua Nivel dos | 732=Alarma de recordatorio de falla del equipo Nivel uno | 733=Alarma de recordatorio de falla del equipo Nivel dos | 839=Lanzamiento en la carretera | 840=Advertencia de colisión de vehículo delantero a baja velocidad Nivel uno | 841=Advertencia de colisión de vehículo delantero a baja velocidad Nivel dos | 1207=Alarma de colisión frontal Nivel 3 | 1208=Distancia del automóvil cerca de la alarma Nivel 3 | 1209=Alarma de desviación de carril Nivel 3 | 1210=Alarma de colisión de peatones Nivel 3 | 1211=Alarma de detección de punto ciego Nivel uno | 1212=Alarma de detección de punto ciego Nivel dos | 1213=Alarma de detección de punto ciego Nivel 3 | 1214=Alarma de límite de velocidad Nivel uno | 1215=Alarma de límite de velocidad Nivel dos | 1216=Alarma de límite de velocidad Nivel 3 | 1217=Alarma de límite alto Nivel uno | 1218=Alarma de límite alto Nivel dos | 1219=Alarma de límite alto Nivel 3 | 1220=Alarma de límite de ancho Nivel uno | 1221=Alarma de límite de ancho Nivel dos | 1222=Alarma de límite de ancho Nivel 3 | 1223=Alarma de límite de peso Nivel uno | 1224=Alarma de límite de peso Nivel dos | 1225=Alarma de límite de peso Nivel 3 | 1400=alarm_name_1400 Nivel uno | 1401=alarm_name_1400 Nivel dos | 1402=alarm_name_1402 Nivel uno | 1403=alarm_name_1402 Nivel dos | 1439=alarm_name_1439 Nivel uno | 1440=alarm_name_1439 Nivel dos
- **tmps** '-3', 'tire pressure': 632=Alarma de presión de neumáticos
- **bsd** '-4', 'Blind spot monitoring': 633=Alarma de aproximación trasera | 634=Alarma de aproximación en la parte trasera izquierda | 635=Alarma de cierre trasero derecho | 747=Alarma de nivel 1 de persiana derecha | 748=Alarma de nivel 2 de persiana derecha | 749=Alarma de nivel 3 de persiana derecha | 1234=alarm_name_1234 Nivel uno | 1235=alarm_name_1234 Nivel dos | 1414=alarm_name_1414 | 1415=alarm_name_1415 | 1432=alarm_name_1432 | 1444=alarm_name_1444 | 1445=alarm_name_1445 | 1603=alarm_name_1603 | 1604=alarm_name_1604
- **fd** '-5', 'Aggressive driving': 720=Alarma acelerada | 721=Alarma de desaceleración rápida | 722=Alarma de giro brusco | 723=Alarma de velocidad de ralentí | 724=Alarma de llama anormal | 725=Alarma de inercia neutral | 726=Alarma de vuelco del motor | 1236=Alarma de Volcado | 1242=Alarma de Colision | 1243=alarm_name_1243 | 1244=alarm_name_1244 | 1416=alarm_name_1416 | 1417=alarm_name_1417 | 1418=alarm_name_1418 | 1419=alarm_name_1419 | 1420=alarm_name_1420 | 1421=alarm_name_1421 | 1422=alarm_name_1422 | 1423=alarm_name_1423 | 1424=alarm_name_1424 | 1425=alarm_name_1425 | 1426=alarm_name_1426 | 1427=alarm_name_1427
- **sp** '-6', 'Satellite positioning': 727=Alarma de velocidad de umbral excedida | 744=Excediendo la alarma de límite de velocidad en la carretera | 1406=alarm_name_1406 | 1407=alarm_name_1407 | 1412=alarm_name_1412 | 1413=alarm_name_1413
- **taxiMonitoring** '-29', 'taxi': 800=Fallo del dispositivo de cálculo de impuestos | 801=Fallo del evaluador de servicios (fila delantera y trasera) | 802=Fallo en la pantalla de publicidad LED | 803=Fallo en la pantalla de cristal líquido (LCD) | 804=Fallo del módulo de acceso de seguridad | 805=Fallo de la luz del techo del vehículo de crucero | 806=Tiempo de espera de conducción continuo | 807=Camino prohibido | 808=Fallo del dispositivo de visualización de cristal líquido (LCD) | 809=Fallo del dispositivo de grabación | 810=El reloj en tiempo real del dispositivo de medición excede el rango de error especificado | 811=Fallo del botón de alarma de emergencia | 812=El automóvil de crucero no funciona en la mesa / Recorrido en automóvil de red con pasajeros | 813=El reconocimiento facial del conductor no coincide con la alarma | 814=Evento de carga de datos operativos | 815=alarm_name_815 | 816=alarm_name_816 | 848=alarm_name_848 | 849=alarm_name_849 | 1002=alarm_name_1002
- **adas_other** '-31', 'Active safety other alarms school': 1249=alarm_name_1249 | 1428=alarm_name_1428 | 1433=alarm_name_1433 | 1436=alarm_name_1436 | 1437=alarm_name_1437 | 1438=alarm_name_1438 | 1446=alarm_name_1446
- **aebs** '?', '': 1600=alarm_name_1600 | 1601=alarm_name_1601 | 1602=alarm_name_1602 | 1605=alarm_name_1605


---

## 11. Tabla resumen de endpoints

Leyenda columna V: ✔ verificado en servidor (lectura), C = solo código. Todos bajo el host CMS salvo gateway/media (host de media server, puertos 6605/16611 etc.).

| Método | Ruta | Uso | Params clave | Respuesta | V |
|---|---|---|---|---|---|
|GET|`/StandardApiAction_login.action`|login API|account,password|`jsession`|✔|
|GET|`/StandardLoginAction_sessionLogin.action`|sesión web|userSession|cookie|✔|
|GET|`StandardLoginAction_getSafetyReportPage.action`|menú del bloque|—|`pages[].listSubPrivi[]`|C|
|GET|`StandardLoginAction_getGateStoServer.action`|ip/puerto gateway|—|`userServer`,`gatewayServer[]`|C|
|POST|`StandardLoginAction_loadAlarmNameData.action`|nombres personalizados|—|`lstAlarmName[]`|C|
|POST|`/report/StandardReportAlarmSuBiao_detail.action`|lista alarmas (todas las pantallas §4,5,7)|begintime,endtime,type,handleStatus,handleWay,status,reportStatus,vehiIdnos,json,page,rp,…|`infos[]`+`pagination`|✔|
|POST|`.../detailExcel.action` `detailExcel2.action` `detailExcelHuanQi.action`|export async|mismos + exportType 1/2/3|vacío (centro descargas)|C|
|POST|`.../driverDetail.action?isInt=1`, `driverDetailPhoto.action`|identificación conductor|type,typeStatus,…|`infos[]`|C|
|POST|`.../alarmEvidence.action`|evidencia (fotos/video/bins/info)|guid,begintime,alarmType,toMap,language|`images[],vedios[],bins[],infos,gpsValue`|✔|
|GET|`.../zipdownload.action`|zip evidencia|guid,begintime,alarmType[,background_export]|archivo|C|
|GET|`.../downLoad.action?isTure=1&path=`|descarga archivo|path|archivo|C|
|GET|`StandardApiAction_alarmEvidence.action` `zipAlarmEvidence` `queryAlarmDetail` `queryIdentifyAlarm` `vehicleAlarm` `performanceReportPhotoListSafe`|API pública|jsession,…|JSON|C(doc open API)|
|GET|`/StandardReportMediaAction_performanceReportPhotoListSafe.action`|galería media|byId,begintime,endtime,alarmType,mediaType,…,currentPage,pageRecords|`infos[],pagination`|C|
|GET|`MobileAction_imageName.action`, `/StandardReportMediaAction_reOffsetImg.action`|foto por offset|FPATH,FOFFSET,FLENGTH|imagen|C|
|POST|`{userServer}/2/124?jsession=`|**manejar alarma / TTS / reporte / limpiar / re-reportar**|JSON `HandleFlag,TtsFlag,HandleInfo,HandleWay,FalseArmReason,Result,Types,HmHandle,LIST[]`|`{result}`|C|
|POST|`{gatewayServer}/2/112?jsession=`|pedir adjunto al terminal|DevIDNO,Guid,AlarmCode|`{result}`|C|
|POST|`/808gps/StandardPositionAction_saveAlarmHandle.action`|manejo legacy/monitor/identificación|vehiIdnos,condiIdno,typeIdno,sourceIdno,vehiColor,devIdnos,handleStatus|`{result}`|C|
|POST|`/report/StandardReportAlarmAction_rocessingReport.action`|reporte a plataforma superior [CN]|`LIST[...Result]`|`{result}`|C|
|POST|`StandardReportAlarmAction_uploadAlarmHandlingFileuq.action`|adjunto del operador|multipart uploadFile + json|`{result}`|C|
|GET/POST|`StandardTTSAction_getLastMsg / addFixedTtsInfo / delFixedTtsInfo`|frases comunes|content,type,ttsId|`infos`|C|
|GET|`/base/clearQueryCache`|invalidar caché tras manejar|—|—|C|
|POST|`/report/alarm_appeal/loadAppealPage`|lista apelaciones|pageType,approvalStatus,vehiIdno,type,begintime,endtime,…|`infos[]`+`pagination`|✔|
|GET|`/report/alarm_appeal/getAlarmAppealById?id=` `getAlarmAppealByGuid?guid=`|estado apelación|id/guid|`data`|C|
|POST|`/report/alarm_appeal/getAlarmAppealByGuidStr`|chequeo por lote|guidStr|`data[{guid,approvalStatus}]`|C|
|POST|`/report/alarm_appeal/export?exportType=`|export|filtros|archivo|C|
|—|`alarm_appeal/save|audit` (guardar/auditar)|—|—|**HUECO**|
|POST|`/report/StandardReportTicketHandleAction_loadTickePage.action?type=handle|file`|lista tickets|begintime,endtime,vehiIdno…|`infos[],pagination`|✔|
|POST|`...loadTickeRelationPage.action?tickteId=`|alarmas de un ticket|tickteId,toMap|`infos[],alarmTicke`|C|
|POST|`...judgmentTicketExist.action`|¿ya hay ticket?|guids[]|`message?`|C|
|POST|`...detailExcel.action`|export tickets|begintime,…|archivo|C|
|—|generar/guardar/manejar ticket|—|—|—|**HUECO**|
|POST|`/report/StandardZHScreenAction_loadSafetyMonitorInfo.action`|estado monitor IA|—|`riskScoreList,driverRiskList,drivers,aiAlarm*`|C|
|POST|`...loadVehicleRiskScoreInfo.action` `loadDriverRiskScoreInfo.action`|ranking riesgo|(vehicleIds)|`riskScoreList`/`driverRiskList`|C|
|POST|`/808gps/StandardPositionAction_alarm.action`|polling alarmas en vivo|devIdnos|`alarmlist[],more`|C|
|POST|`StandardPositionAction_saveAlarmShield|WinEnable|SoundEnable.action`|preferencias de aviso|armString|`{result}`|C|
|GET|`/report/StandardReportAlarmSuBiao_getBoardSummary|getInstrumentPanel|getInstrumentPanelAlarm|getInstrumentPanelAlarmHandleRate|getVehicleArmTop|getDriverScoreTop|getCompanyArmTop|getV6*|inspectSituation.action`|dashboard|searchDays,status,value|ver §2.1|✔(BoardSummary)|
|POST|`.../loadBigScreenInfo|Ex|Exx.action`|pantalla grande|vehicleIds|`infos|daily|listAlarm`|C|
|POST|`.../getCompanyArmAnalyze|getVehicleArmAnalyze|getDriverArmAnalyze(+ForCharts,+Detail).action`, `ChuanBiaoVehicleTypeAlarmController/list`|análisis|ver §8|`infos`|C|
|GET|`.../getVehicleScore?vid=` `getDriverScore?did=` `getCompanyPortrait?cid=`|retratos|vid/did/cid,begintime,endtime,rp|`infos{...}`|✔(vehículo)|
|POST|`.../getDriverGrade.action`|ranking calificación|filtros §9.4|`infos[]`|C|
|GET|`.../getGradeStandard.action`|norma calificación|—|`infos[{id,armType,parentId,deduction,weights}]`|✔|
|POST|`.../saveGradeStandard.action`|guardar norma|gradeStandards JSON|`{result}`|C|
|GET|`.../getCompanyReportEx|getCompanySafetyReportEx|getVehiSafetyReportEx|getCompanyComplexReportEx`|reportes seguridad|cid/vid,periodo|`infos`|C|
|POST|`/LastSafetyAlarm/list` `export`|km sin alarma|page,rp,unalarmedMileage,…|`result:10001` sin params correctos|✔(error)|
|GET|`StandardServerAction_getComprehenKeyAlarmConfig.action`, `getKeyAlarmConfig`|tipos clave configurables|—|`info.dataValue` csv|C|
|POST|`StandardServerAction_reportConfig / saveCustomizeFunctionConfig`|config servidor (`safetyEvaluationConfig`)|fileType, crosUrl, xssFilter…|`{result}`|C|

---

## 12. Riesgos, huecos y recomendaciones para el clon

**Huecos (no hay código/HTML en el espejo; confirmar en servidor o con ingeniería inversa del tráfico)**
1. Formularios y endpoints de **crear/editar/auditar apelación** (`AlarmAppealInfo.html`, `safeAlarmAppealInfo.html`): campos (motivo, adjuntos, comentario del auditor), validaciones, plazo de "revisión vencida" y significado exacto de cada `approvalStatus` (aquí inferido).
2. **Generar/editar/manejar ticket** (`generateTicket.html`, `ticketHandleTip.html`, `editTicketHandle`, `ticketUrl/certUrl`): campos `punishmentType/punishmentContent` y guardado.
3. **`processingReport.html`** (diálogo de lote de reporte) y `binExport.html` (datos de estado).
4. **Fórmula del puntaje** (totalScore/dimensiones) y normalización; solo se conocen pesos/deducciones (§9.5) y la conversión a estrellas (§9.1). Validar contra datos reales con script determinista antes de reimplementar. `riskScoreCur/riskLevelCur` (monitor) y sus umbrales no aparecen en cliente.
5. **Expansión de tokens** de tipo (`alarmLeaveType_N`, `frequent`, `signs`, `auxiliarySB`, …) → lista de códigos: la hace el servidor/`getAllAlarmTypesId`; reproducir con la tabla §10.
6. `LastSafetyAlarm/list` (requiere params no deducibles; devolvió 10001) y estructuras de `getInstrumentPanel*` completas (solo campos usados).
7. Protocolo de **media server** `/3/5?...` (`DownType`, `FLENGTH/FOFFSET`, `.picfile` con offset) y comandos gateway `2/112`, `2/124`: propietarios del CMSV6; el clon necesita proxy o reimplementación (ver evidencia/RTSP/HLS).

**Riesgos**
- **Escrituras vía gateway C++ (2/124)** y no `.action`: auth por `jsession` en query, sin CSRF visible; el cliente envía `AccountID` y `Time` → el servidor debe validarlos (no confiar en el cliente). Anti doble envío solo en cliente (`isSend_`); el servidor debe ser idempotente por `Guid`.
- Respuestas de listados **muy grandes** (36 661 alarmas en 2 días con 10 tipos): paginar siempre y limitar rango; `isNotCache`/`clearQueryCache` indican caché de consultas en servidor (invalidar tras escribir).
- **Seguridad**: URLs de media incluyen `jsession` en query (fuga por logs/Referer); `wfsl` expone `wss` con sesión; conductor `ph` (foto) y datos personales (licencia/teléfono) en `infos` → tratar como datos personales; adjuntos de manejo (jpg/png/txt/doc/docx/pdf ≤10 MB) requieren validación de MIME en servidor y antivirus.
- Semántica invertida en retratos (rojo si sube el puntaje) y `handleWay=5` mezclado ("parar y ajustar" vs falso positivo): normalizar en el clon (campo explícito `falsePositive`).
- `privi 680` es **negativo** (presencia = sin permiso de manejo) y 158 (apelar) no está en el menú del servidor: documentar en el modelo de permisos nuevo.
- Idioma: nombres de alarma llegan en chino desde `detail` (`armTypeStr`, `alarmSource`, `timeLength`: "设备", "0秒") → mapear por código con el catálogo, no confiar en el texto del servidor.
- Dependencias [CN]: JT808 Su-Biao/GB (`SBAC/CBAC...` prefijos, grupos 26/27/28), reporte 809 (`picId` 17-22, 210-216, `processingReport`), `HuanQi`, obras civiles (muck, `ChuanBiao`), taxi 8xx. Excluir del MVP fuera de China.

**Prioridades de clonación**
- **ALTA**: visor de evidencia, manejo (individual/lote, falso positivo con motivo, adjunto, frases), apelación+auditoría (cuando se resuelvan huecos), lista de alarmas con filtros/exportación, monitor en vivo + riesgo, catálogo de tipos ADAS/DSM/BSD/TPMS, retrato de vehículo/conductor y norma de calificación, dashboard seguridad.
- **MEDIA**: tickets, consulta falsos positivos, galería media, alarmas sin adjunto, análisis empresa/vehículo/conductor/tipo de vehículo, ranking de calificación, pantalla grande, retrato de empresa, reportes de seguridad, playback seguridad.
- **BAJA**: identificación conductor Su-Biao [CN], operación vehículo [CN], fallo de equipo [CN], alarma clave integral (HuanQi), km sin alarma, supervisión/muck dashboards, tickets archivados.

**Ruta de validación sugerida (scripts deterministas, GO/NO-GO)**: (1) comparar `detail` vs conteos de `getInstrumentPanel` por tipo; (2) recalcular `getVehicleScore` con la norma §9.5 sobre un día y reportar diferencia máxima; (3) verificar que cada `armType` de datos reales existe en el catálogo §10 (reportar los 5 peores huecos).
