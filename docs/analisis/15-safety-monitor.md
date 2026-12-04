# 15 - Monitor de seguridad activa (AI Safe) · `/808gps/safety-monitor/`

Fuente: `.analysis/mirror/808gps/safety-monitor/{safety-monitor.html, js/safety-monitor.js (4084 l.), vehicle_risk_score.js, driver_risk_score.js, CommUtil.js, HashMap.js, GeoUtils.js, AddressUtil.js}`. Etiquetas ES de `.analysis/lang_es.js` (clave i18n entre paréntesis). Menú: `safety_monitor` "AI Safe" · `privi=28` (docs/analisis/00-menu-servidor.txt:4).

## 0. Arquitectura (crítico para el clon)

- Página **embebida en iframe** del shell (`index.html`); si `top.location==self.location` redirige a `/808gps/login.html`. No funciona en solitario: depende del objeto `rootElement = _getRootFrameElement()` (ventana raíz) para:
  `lang`, `vehicleManager` (getVehicle/getVehiByDevIdno/getTeam/mapAllVehiList), `safetyAlarmData` (cola de alarmas), `alarmStorage` (caché localStorage), `alarmHandleMap`, `myUserRole`, `toMap`, `alarmClassNew`, `refushSafetyAlarm`, `alarmShieldWinArr`, `monitorSafetyAlarmDialog`, `monitorSafetyAlarmWinOccasionDialog`, `protocol_`, `userId`, `jsessionId`, `csrfToken`.
- Las alarmas **no se piden desde esta pantalla**: las alimenta el shell (`js/index.js`): cada `indexAlarmTimeInterval`=10 s (cookie `AlarmRefInterval` en segundos lo sobrescribe) hace `POST http(s)://<userServerIp>:<userServerPort>/66/11` (servidor C++ "user server", puerto HTTPS = `httpsMapHttpPortParamsMap[port]` o `'1'+port`) con JSON `{jsession:"<JSESSIONID>!", ACCOUNT, toMap, DevIDNO:[...todos los dev, ..., "@@NOTIFY_EVENT@@"]}`; respuesta `{alarmlist:[...], more}` (si `more>0` repite). Cada alarma pasa por `loadSafeAlarm()` (index.js:4034) que la mete en `safetyAlarmData` si es tipo de seguridad activa habilitado. **Este POST es de lectura pero consume cola de servidor: no llamarlo manualmente.**
- Esta pantalla consume `rootElement.safetyAlarmData` cada **500 ms** (`alarmTimeInterval`) y lo vacía.
- Credenciales/servidores: `GET /808gps/StandardLoginAction_getGateStoServer.action` -> `gatewayServer[0]{clientIp,lanip,clientIp2,clientIp3,clientPort}` y `userServer{...}`; IP elegida con `getComServerIp(lst)` (misma IP del hostname si coincide, si no la primera).
- Formato de llamadas `$.myajax.jsonPost(url, obj, false, cb)`: `POST url` form-urlencoded `json=<JSON.stringify(obj)>`, cabeceras `csrfToken` (se refresca desde la cabecera de respuesta `csrfToken`) y `jsessionId`; éxito = `json.result==0`; si no, diálogo `showDialogErrorMessage(result, cmsserver, resultTip)`. Ej. `result=111002` "Sesión no existe" (key `errLogin_Session`). Llamadas al servidor C++ (`postC`): `POST http://ip:port/<cparam>` cuerpo `JSON.stringify(data)`, timeout 60 s, éxito `json.result==0`.

## 1. Pantalla principal

**Propósito**: consola en tiempo real de alarmas de seguridad activa (ADAS/DSM/BSD/etc.) por vehículo, con nivel de riesgo, evidencias (imágenes/vídeo), gestión (procesar/borrar), avisos sonoros/emergentes y rankings de riesgo.

### Elementos UI
- **Barra superior de contadores de riesgo** (arrastrables con Sortable; orden y visibilidad en cookies `riskNumItemsOrder<accountId>` / `riskNumItemsDisplay<accountId>`, 365 d). Cada tarjeta: icono, título, "hoy" y número actual. Por defecto visibles r1,r2,r3,r7; ocultos r4,r5,r6.

| id | Título (clave) | Sub-etiqueta hoy | Nivel/tipo | Cómo se calcula |
|---|---|---|---|---|
| r1 `risk-level-num-3` | Vehículo actual de alto riesgo (`high_risk_vehicle`) | Vehículos de alto riesgo de hoy: (`today_high_risk_vehicle`) | 3, vehicle | actual = nº vehículos con `riskLevelCur==3`; hoy = nº con `highRiskLevelCountCur>0` |
| r2 | Vehículo actual de riesgo medio (`medium_risk_vehicle`) | `today_medium_risk_vehicle` | 2 | `riskLevelCur==2` / `midRiskLevelCountCur>0` |
| r3 | Vehículo actual de bajo riesgo (`low_risk_vehicle`) | `today_low_risk_vehicle` | 1 | `riskLevelCur==1` / `lowRiskLevelCountCur>0` |
| r7 `risk-level-num-7` | Vehículo en línea de seguridad activa (`safetyVehiOnline`) | Vehículo de seguridad activa: (`safeTyVehi`) | -1 | actual = vehículos `isSafeTyVehi()` en línea; hoy = total `isSafeTyVehi()` |
| r4 | Controlador actual de alto riesgo (`high_risk_driver`) | `today_high_risk_driver` | 3, driver | análogo con `driverRiskScoreMap` |
| r5 | Controlador de riesgo medio actual (`medium_risk_driver`) | `today_medium_risk_driver` | 2 | |
| r6 | Controlador actual de bajo riesgo (`low_risk_driver`) | `today_low_risk_driver` | 1 | |

  Solo cuentan vehículos con `vehicle.use==0` y `isServicePeriod()`. Clic en tarjeta abre el modal de ranking correspondiente (sección 3).
- **Toolbar** (`.tab-list`): input búsqueda `#vehi_search` (placeholder "Ingrese una consulta aproximada" `name_param`; filtra por placa/idno, empresa y conductor; sobre `vehiRealTimeMapAll`); botón "Borrar Lote" (`batch_deletion`); botón "Manejo de alarmas históricas" (`historical_alarm_handling`); botón "Configuración de ventana emergente de alarma" (`alarm_popup_activation`, abre modal en pestaña 2); botón "Configuración de sonido de alarma" (`alarm_sound_activated`, pestaña 3); icono engranaje `#alarm-shield-setting` (abre modal pestaña 1). (Botón reconocimiento facial `monitorDriverEventCheck` está comentado.)
- **Tabla `#vehi_table`** (máx. **50 vehículos**, `maxLenght`, ordenados por última alarma recibida desc.). Columnas: [checkbox masivo `#customCheckTotal`] · Nivel de riesgo (`risk_level`; badge Alto riesgo rojo / Riesgo medio amarillo / Riesgo bajo claro / Sin riesgo verde, con parpadeo `tr-flicker` + punto `tr-new` hasta que se hace clic en la fila) · Placa (`plate_number`) · Empresa (`belong_company`, nombre del equipo/team padre) · Controlador (`query_by_driver`; "Controlador desconocido" `unknown_driver` si no hay; prioridad: `getGpsDevice().getDriverInfo()` > `vehi.driverName`) · Posición actual (`position_current`; lat,lng que se sustituye por dirección geocodificada) · Última alarma (`alarm_latest_alarm`) · Info de Alarma (`monitor_alarmInfo`) · Inicio (`begintime`) · Finalizó (`endtime`). Fila vacía: "sin datos" (`no_data`). Clic en fila = selecciona/abre panel derecho.
- **Panel derecho** (`.right-bar`, clase `right-bar-enabled` en body; cierra con ×). Cabecera: badge de nivel (`high`/`level_mid`="Middle"/`level_low`="Bajo"/`nothing`; clases badge-danger/warning/light/success) + placa. Datos: Controlador actual (`driver_current`), Foto del controlador (`driver_img`, enlace lightbox `ctxPath+licenseSrc`, "Sin foto" `no_photo`), Velocidad actual (`speed_current`), Grabación (`alarm_type_record_state`, `status.videoStatus`), Estado del GPS (`gPSStatus`; `gpsAlarm,gpsStatus`), Posición actual. Botones: "Manejo de Lote" (`monitor_batch_handle`, `.handle-alarm-btn`, se elimina del DOM si `!myUserRole.isAlarmHandle()`), "Borrar Lote", "Limpiar" (`clear`). (Botón "Enviar mensaje" comentado, pero la lógica TTS existe, ver 2.9.)
  Lista: contador "Total {} eventos" (`safety_monitor_alarm_count`) y "({} se ha procesado" (`safety_monitor_alarm_handle_count`); checkbox "Sel TODOS" (`selectAll`), "Mostrar procesado" (`show_handled`); multiselect `#alarmTypeSelect` (bootstrap-select, liveSearch, actionsBox, título "Tipo de Alarma" `vehicle_alarmaction_alarmType`, "Sel TODOS"/"Limpiar TODOS", `selectedTextFormat:count`; i18n de plugin `bootstrap-select/js/i18n/defaults-{es?→en_US,zh_CN,zh_TW}.js`; se inicializa con retraso 1500 ms). Timeline `#alarmList` con items: icono check/lock, tipo de alarma, icono de adjuntos (reloj de arena `hourglass.svg` con progreso `n/total`, o icono imagen), "Velocidad de inicio" (`start_speed`) `speed/10 KM / H`, hora, y si está procesado: "Método de procesamiento" + "Contenido".
- **Popup detalle de alarma `#alarm-info`** (al clic en item; con `.full-bg` oscuro; cierra con X o clic fuera): título tipo; visor imagen/vídeo 328x263 + tira de miniaturas (`.alarm-info-m-item`); lista: Controlador de alarma (`safety_alarm_driver`, `nombre(contacto)`), Inicio, Finalizó, Posición Inicial (`report_normal_beginPosition`), Posición final (`endPosition`), Estado de inicio (`alarm_begin_status`), Estado final (`alarm_end_status`), Info de Alarma (`monitor_alarmInfo`) (cada fila se oculta si vacía). Botones: "Exportar" (`export_detail`), "Manejo de Alarma" (`monitor_alarm_handle`, `data-type=one`; oculto tras procesar y para quien no tenga permiso), "Subir"/"Volver a cargar" (`upload_attachment`/`upload_attachment_again`).
- **Modales** (Bootstrap 4 dark):
  - `#handle-modal` "Manejo de Alarma": ver 2.7.
  - `#msg-modal` "Enviar mensaje" (`send_message`): ver 2.9.
  - `#video-play-modal` "Vista de adjuntos" (`medis_view`) con "Todos los juegos" (`all_play`) / "Toda la pausa" (`all_pause`) -> `videoPlayAll/Stop`, cuerpo `#video-play-body` (código de reproducción multi-vídeo, funciones referenciadas pero sin disparador visible en este HTML).
  - `#alarm-shield-modal` "Configuracion de Parametros" (`monitor_paramConfig`) con **4 pestañas**: ver 2.5/2.6.
  - `#vehicle-risk-modal`, `#safeVehicle-risk-modal`, `#driver-risk-modal` rankings (sección 3).
  - Botón pantalla completa (`fullScreen1`, "Pantalla completa") -> Fullscreen API.
- `#soundDiv` (audio), `#reportForm` (descarga ZIP), iframe oculto `../ttxmap/ttxmap.html?isMapv=1&rectSearch=1&150613` (solo geocodificación inversa; `TtxMap('safety-frameMap').geocoderAddress(key,lng,lat,cb,{mapType: rootElement.toMap})`).

## 2. Comportamiento y endpoints

### 2.1 Carga inicial / refresco de configuración
`POST /report/StandardZHScreenAction_loadSafetyMonitorInfo.action` (body `json={}`), inmediato y cada **5 min** (`safetyMonitorInfoInterval`), y cada **5 s** si `rootElement.refushSafetyAlarm` (tras guardar ajustes). Respuesta usada:
`drivers[]{id,name,contact,licenseSrc,company{name}}`, `riskScoreList[]{vehiID,vehiIdno,riskLevelCur,riskLevelMax,riskScoreCur,companyName,lowRiskLevelCountCur,midRiskLevelCountCur,highRiskLevelCountCur}`, `driverRiskList[]{driverID,driverName,... mismos campos}`, `aiAlarmShield` (csv tipos bloqueados), `aiAlarmSoundEnableString` (csv), `aiArmSoundEnable` (1/0), `aiAlarmWinEnableString` (csv), `aiArmWinEnable` (1/0), `aiArmWinOccasion` (0=adjunto recibido,1=alarma recibida), `protocol_` (csv de tipos de alarma habilitados, `-1` = todos). `protocol_` se expande con `alarmTypeStartAndEndMap` (tipo -> "inicio,fin") y se le añaden `696,664`; faltante `?` en respuesta = mantener valor previo.

### 2.2 Ciclo de alarmas (`loadAlarm`, 500 ms)
Para cada alarma `{guid,type,stType,info,time,DevIDNO,p1..p4,img,desc,Gps,hd,srcAt,srcTm,rve,startPos}` de `safetyAlarmData` (ordenadas por `time`):
1. `type 638/688` = notificación de adjunto recibido -> `mediaNumMap[desc(guid)]++`, actualiza `n/total` en el item y recarga detalle si está abierto.
2. Descarta si vehículo no encontrado, `use!=0` o fuera de servicio, o si `alarmShieldMap` contiene `stType` (para reconocimiento facial se normaliza con `changeFaceRecognitionClassifyAlarmType`).
3. `type 113`: `info 70` = cambio de nivel de riesgo **vehículo** (`p1=vehiID`, `p2=nivel`, `p3=puntaje`) -> actualiza contadores y ranking; `info 71` = **conductor** (`p1=driverID`). No genera fila.
4. Inicio vs fin: `isStart(type,stType,p1)`: para `type 149` es inicio si `(p1&4)==0`; resto: inicio si `stType==type || stType==0`. Una alarma = par inicio/fin con el mismo `guid`. `vehiLastAlarmMapAll[idno]`, `vehiRealTimeMapAll[idno]{guid->alarma}`. `startLngLat/endLngLat = (jingDu/1e6, weiDu/1e6)` -> "lng,lat" 6 decimales; `'0.000000,0.000000'` = sin GPS.
5. **Sonido**: si `isAlarmEnableSoundMap(type,info)` && `aiArmSoundEnable` && riesgo del vehículo > 0 && (`protocol_` vacío o contiene el tipo) -> encola `riskLevelCur` (1/2/3) en `soundPlayList`. Reproductor cada **1500 ms**: `<audio autoplay src="/808gps/safety-monitor/sound/{1|2|3}.mp3">`.
6. Re-render de tabla (`filterDataByMaxLength` + `setTableContent`: reordena fila existente al final, conserva checkbox) y lista derecha si el vehículo seleccionado cambió.
Geocodificación: cada 1 s (`resolutionGps`) solo filas visibles en pantalla (`isOnScreen`); la dirección sustituye el texto "lat,lng".

### 2.3 Detalle / evidencias
`POST /report/StandardReportAlarmSuBiao_alarmEvidence.action?guid=<guid>&begintime=<alarm.time>&alarmType=<type>&toMap=<toMap>` (body null). Respuesta: `infos|vedios|images|gpsValue`; `images[]{fsl}` (URL imagen), `vedios[]{fsl, wfsl}` (`wfsl` preferida salvo IE). Si ninguna clave -> `alert("¡La información no existe!" errNoExist)` y `alarmNoExist=true` (bloquea exportar). Vídeo se reproduce en `<iframe src="/808gps/open/player/...">` (URL guardada con `setLocalStorage('video-replay-url', src)`; reproductor 328x263).
`exportDetail`: `form POST /report/StandardReportAlarmSuBiao_zipdownload.action?guid&begintime&alarmType&toMap` (descarga ZIP).

### 2.4 Subir adjunto (comando a dispositivo — NO ejecutar en pruebas)
Visible si `mediaNum>0` y `desc` empieza por `SBAC=`; regex de soporte `/^((SB|CB|HB|YB|JB|CB21)AC=).*/i`, si no: toast `device_nosupport`. `POST http://<gatewayIp>:<clientPort>/2/112` body `{DevIDNO,Guid,AlarmCode(valor tras "=" y antes de ","),jsession}` -> `result==0` toast "Enviar comando exitoso" y botón pasa a "Volver a cargar". Es solicitud de subida al dispositivo.

### 2.5 Ajustes (modal, 4 pestañas) — escritura de preferencias de usuario
| Pestaña | Endpoint | Body |
|---|---|---|
| Configuracion Escudo de Alarma (`monitor_alarm_shield`) | `POST StandardPositionAction_saveAlarmShield.action?type=1` | `{armString:"<csv tipos bloqueados, cada tipo expandido a inicio,fin>"}` |
| Configuración emergente de alarma (`alarm_popup_setting`) | `POST StandardPositionAction_saveAlarmWinEnable.action` | `{armString, enable:0/1, occasion:0/1}` |
| Configuración de sonido (`alarm_sound_setting`) | `POST StandardPositionAction_saveAlarmSoundEnable.action` | `{armString, enable:0/1}` |
| Config. etiqueta de datos de riesgo (`risk_item_setting`) | solo cookie `riskNumItemsDisplay<accountId>` | switches On/Off por r1,r2,r3,r4,r5,r6 (r7 no listado) |
(La pestaña `face` "Controlador… ventana emergente" existe en código pero la 5ª pestaña no está en el HTML; cookie `monitorDriverEventDialog<accountId>` con paths `/`, `/808gps/`, `/808gps/LocationManagement/`: 18 claves `success_alert_NNN/fail_alert_NNN` para NNN=636,686,646,647,648,649,696,697,698.)
Botón Guardar `#setting-save-btn` (oculto en pestañas risk/face). Éxito: toast "Guardado Exitosamente!" (`saveok`), cierra modal, `refushSafetyAlarm=true`; fallo: "Guardar fallo!" (`saveFailure`). Ruta relativa en el código (`StandardPositionAction_...` sin `/808gps/`): resuelta por `$.myajax`/base de la página del shell; en la pestaña de procesar usan `ctxPath+"/808gps/..."`. Verificar al clonar.
Contenido de las pestañas 1-3: lista generada desde `alarmTreeManager.initObject(1,16)` + alarmas de **plataforma** (`initSafetyPlatformAlarm`, grupo -99 "Seguridad activa(Plataforma)": ids 900-975, 1315-1346 con sufijos Nivel uno/dos/tres/cuatro/cinco `alarm_name_11111..55555`) agrupadas por categoría (ADAS -1, etc.; los grupos -1,-2,-99 llevan selector rápido `alarmShieldCheck(obj,1..5)` = todos / ninguno / solo nivel 1 / 2 / 3). Para tipos de reconocimiento facial (`faceRecognitionClassifyAlarmTypes()`) se añaden variantes "Éxito" con ids `tipo+100000` / `tipo+200000`; el valor guardado de cada checkbox se traduce con `alarmTypeStartAndEndMap` (id -> "ini,fin"). Pestaña win añade switch "Habilitar" (`isEnable`) y selector "Tiempo de ventana emergente" (`alert_occasion`) con opciones "Adjunto recibido" (0, `receive_attachment`) / "Recibió una alarma" (1, `received_an_alarm`); pestaña sound añade switch "Habilitar".

### 2.6 Persistencia local
Cookies (365 d): `riskNumItemsOrder<acct>`, `riskNumItemsDisplay<acct>`, `monitorDriverEventDialog<acct>`. localStorage del shell: `alarmList-<userId>` (alarmas cacheadas, `alarmStorage`), `video-replay-url`. `SafetyMonitor.accountId=""` en el HTML (el cheque `checkSessionExpire` está comentado).

### 2.7 Procesar alarma (escritura)
- Un clic en item del timeline lo marca/desmarca (`active`, icono check); items procesados quedan bloqueados (`disabled`, candado). "Manejo de Lote" exige ≥1 marcado, si no toast "¡No seleccioné grabar información!" (`errSelectedRequired`).
- Manejo individual/lote abre diálogo `lhgdialog` 800x550 modal con `EvidenceManagement/alarmHandleNew.html?guid=...&alarmType=...&armStartTime=...&lang=...` (individual) o `?isBatch=1&handle=<n>` (lote). **Esa página no está espejada** (`safety-monitor/EvidenceManagement/alarmHandleNew.html` es 404 stub; la real parece `/808gps/EvidenceManagement/alarmHandleNew.html`, analizada por otro módulo). Su flujo llama de vuelta a `doAlarmHandleOprate(handleContent, handleWay)` y `ajaxSaveAlarmHandle(type)`:
  - `POST StandardPositionAction_saveAlarmHandle.action` body `{vehiIdnos:"<guids csv>", condiIdno:"<handleWay>&<contenido>", typeIdno:"<tipos csv>", sourceIdno:"<ahora-1d yyyy-MM-dd hh:mm:ss>", vehiColor:"<ahora>", devIdnos:"<dev csv>", handleStatus:<handleWay>}` (anti-doble-envío `isSend_`).
  - Informe de procesamiento: `POST /report/StandardReportAlarmAction_rocessingReport.action` body `{LIST:[{Guid,DevIDNO,InfoID(=status.tempSensor4||0),ArmType,ArmDesc,AccountID,Time(epoch s de inicio),Result}]}`; `result==0` ok; si `cmsserver==1` mensaje por `getServerErrorMessage(result)`; si no "¡Falló la solicitud de envío!".
- Modal alterno `#handle-modal` (`handleSubmit`, no enlazado al flujo actual pero presente): checkboxes `handleTypes` (valor binario interpretado con `parseInt(v,2)`): Notificación por teléfono (1), Estacionamiento sugerido (10 -> 2), Recordatorio de advertencia (100 -> 4), **Falso positivo** (1000 -> 8, key `stop_adjust`), Pausa de estacionamiento (10000 -> 16), Estacionamiento forzoso (100000 -> 32), Entrega de voz (1000000 -> 64), Otro (10000000 -> 128; por defecto si no se marca nada); textarea "Contenido" máx 240; "Guardar". Éxito: marca item `data-handlestatus=true`, `lock`, actualiza contador, `handleInfoAll[guid]="way&texto"`, quita la alarma de `alarmStorage`.
- Sincronización de procesamiento hecho en otras sesiones: cada **1 s**, con panel abierto, copia `rootElement.alarmHandleMap` -> items (`alarmHandleSuccess`). `false_positive_commonHandle(way, content, datas)` ajusta texto si es falso positivo.
- Permiso: botones de procesar se **eliminan** si `!(isAdmin || isMaster || !isPermit(680))` (`userRole.isAlarmHandle`). Atajo "Manejo de alarmas históricas": si `isAiAlarmHandleAlone()` (alarmParam bit 2) abre pestaña `safety` -> `#tab-subiaoAlarmHandle-title`/`#tab-safeAlarmHandle`; si no, pestaña `tongji` (reportes) misma ruta. Reportes: "Mango de seguridad activa" `StatisticalReports/swtichVehiNetInPage.html?objectType=7`.

### 2.8 Borrar / limpiar (solo local)
"Borrar Lote" (tabla) y botones del panel (`delete-batch`, `alarm-clear`) quitan alarmas de los mapas en memoria y de `rootElement.alarmStorage` (localStorage `alarmList-<userId>`) y reescriben. **No hay llamada al servidor.**

### 2.9 Enviar mensaje TTS (comando a dispositivo — NO ejecutar)
Tipos (`msgTypes`, valor binario con `parseInt(v,2)`): Urgencia(1), Pantalla de terminal(100->4), TTS(1000->8), Pantalla de visualización(10000->16). Requiere vehículo en línea y dispositivo con `isTTSSupport()`; texto ≤240 (textarea maxlength 175). `POST http://<userIp>:<userPort>/2/5` body `{DevIDNO,Text:encodeURIComponent(texto),vehiIdnos,Flag,jsession}`; `result==0` éxito; `cmsserver==1` mensajes de servidor; `timeout` -> `errTimeout`. Botón de apertura actualmente comentado en el HTML.

### 2.10 Orden de ejecución al cargar (`$(function)` -> `loadPage`)
`getGatewayServer()` · `new TtxMap` · `VehicleRiskScore`/`DriverRiskScore` · init handleType/msgType · riskNumItems (Sortable) · bindEvent · `initAlarmTypeStartAndEndMap` (usa `AlarmManager`/`alarmTreeManager` de `js/alarmManager.js`, `js/alarmTreeSelect.js`) · `loadSafetyMonitorInfoRefresh` · `initAlarmShieldStatus` (si no existe iframe `#all-weizhi` simula clic en `#tab-weizhi` y `#tab-safety_monitor` del shell para que la pestaña de ubicación esté activa y alimente alarmas) · sonido · cajas de ajustes · `replaceTag` (i18n por `.lll-i18n[data-i18n]`) · `setTagHeight` · `loadAlarmHandleInfos` · `resolutionGps`.

## 3. Rankings de riesgo (`vehicle_risk_score.js`, `driver_risk_score.js`)
- Clic en tarjeta -> modal (650 px, tabla 605 px alto) "Clasificación de riesgo actual del vehículo" (`current_vehicle_risk_ranking`) / "Vehículo de seguridad activa actual" (`current_safeVehicle`, nivel -1) / "Clasificación de riesgo actual del conductor" (`current_driver_risk_ranking`). Columnas: Rango (`subiao_ranked`) · Nivel de riesgo · Placa (o Controlador) · Valor de riesgo (`risk_value`) · Empresa. Switch "TODOS / En Línea" (`allOnlineEx_alert`, `allOnline_alert`; labels `all`/`online`) filtra a online.
- Endpoints: `POST /report/StandardZHScreenAction_loadVehicleRiskScoreInfo.action` (`{}`) -> `riskScoreList[]` (mismos campos que 2.1); `POST /report/StandardZHScreenAction_loadDriverRiskScoreInfo.action` -> `driverRiskList[]`.
- Refresco: vehículos cada **10 s** (modal normal; **10 min** para el modal "seguridad activa", que se reajusta con `reloadRiskScoreRefresh`) y solo recarga si el modal está visible; conductores cada 10 s con modal abierto. Además se actualiza en vivo con alarmas 113/70 y 113/71 (`setRiskDataChange`: p1 id, p2 nivel, p3 puntaje; incrementa `*RiskLevelCountCur`, actualiza `riskLevelMax`).
- Ranking normal: ordena por `riskScoreCur` desc, **top 10**, filtra `riskLevelCur == nivel del modal` y vehículos `use==0`, `isServicePeriod()`. Modal de seguridad activa: todos los vehículos `isSafeTyVehi()` (los sin dato se crean con nivel 0/puntaje 0, "Sin riesgo"), render por lotes de 20 filas / 300 ms (`timeChunk`), actualiza también contadores r7. Sin filas: "sin datos". Badge Alto (rojo) / Medio (amarillo) / Bajo (claro) / Sin riesgo (verde).
- Fecha/puntaje: `riskScoreCur` numérico sin formato.

## 4. Utilidades (inventario completo)
- `HashMap.js`: Map propio (`put,get,remove,removeArr,containsKey,containsValue,getValues,getFirstKey,getKeys,size,clear,each`).
- `CommUtil.js` (`commUtil`): toastr (esquina inf-izq, 5 s, barra de progreso) `msgInfo/Success/Warning/Error`; loading overlay `.ajax-full-bg` o spinner local; fechas `addDateDay`, `timestampToTime` ("yyyy-MM-dd hh:mm:ss"; reemplaza `-` por `/` para parseo).
- `GeoUtils.js` y `AddressUtil.js`: **no usados** por safety-monitor.js (código muerto heredado de Baidu: `isPointInRect/Circle/Polyline/Polygon`, `getDistance` (haversine por coseno, radio 6370996.81 m, requiere `BMap.Point`), `getPolylineDistance`, `getPolygonArea`; `addressUtil.getAddress` usa `BMap.Convertor/Geocoder` y `getDirection`/`toDirStr` con 8 rumbos N,NE,E,SE,S,SO,O,NO por rangos de grados 341-19 N, 20-70 NE, 71-109 E, 110-160 SE, 161-199 S, 200-250 SO, 251-289 O, 290-340 NO). No hace falta clonar; la geocodificación real va por el iframe TtxMap.
- Decodificación de estado de alarma (`parseAlarmStatusInfo`): si el protocolo del `desc` es subiao/yuebiao/heibiao -> "velocidad, altitud, tiempo de estacionamiento" (`getSpeedString`, `getGaoDuString`, `paseParkTime` de `js/parse/parkTimeParse.js`); si no, `vehi.gpsParseTrackStatus(1)` con el estado de la alarma (gpsAlarm + gpsStatus). Velocidad en 1/10 km/h (`speed/10`), si es 0 usa `driveRecorderspeed`.

## 5. Permisos
| Elemento | Condición |
|---|---|
| Entrada de menú | `privi=28` |
| Botones procesar (`.handle-alarm-btn`) | `isAdmin || isMaster || !isPermit(680)` |
| "Manejo de alarmas históricas" destino | `alarmParam bit2` (`isAiAlarmHandleAlone`) |
| Tarjetas de conductor visibles por defecto | ninguna (cookie del usuario) |
| Alarmas visibles | vehículo `use==0`, en periodo de servicio, tipo en `protocol_` del usuario y no en `aiAlarmShield` |

## 6. Notas para el clon
- Necesita un **almacén global equivalente** (vehículos, equipos/empresas, conductores, alarmas, rol) cargado por el shell; replicar el bus de alarmas (POST `/66/11` al user-server) en un servicio/worker propio. No hay websockets en esta pantalla; todo es polling (500 ms consume cola local, 10 s alarmas, 5 min config, 10 s rankings).
- Una alarma completa = inicio+fin con mismo `guid`; el fin llega después. Pareo por `guid` (se limpia a `[\w./]`).
- Adjuntos llegan asíncronos: ícono con progreso `n/total` hasta recibir `638/688` o contar `mediaNum`.
- Coordenadas del servidor en 1e-6 grados; `toMap` selecciona proveedor de mapa (parámetro `toMap`/`mapType`) para geocodificar y para las URL de evidencia.
- Respuestas pueden venir cifradas (AES-ECB clave `ttx123456Aes1234`) según endpoint; las vistas aquí consumen JSON plano vía `$.myajax` (no se vio descifrado en estos archivos).
- Sesión vencida: `result=111002` ("Sesión no existe") en `jsonPost`; el módulo no redirige solo (`checkSessionExpire` comentado) salvo que el shell lo haga.
- Texto de rango/umbrales de riesgo y niveles 1-3 los calcula el servidor (`riskLevelCur`); el cliente solo cuenta y ordena.
- Doble envío de procesamiento protegido por `isSend_`; los items procesados se retiran de la caché local para que no reaparezcan al recargar.
- Responsive: layout Bootstrap 4 (`col-sm`, `col-md-3`), el panel derecho es lateral fijo; alto de tabla/panel se recalcula en `onresize` (`setTagHeight`).

## 7. Huecos/riesgos
- No se llamó a ningún endpoint (son POST con sesión y/o consumen cola/estado): formas de respuesta inferidas del código, no verificadas contra producción. `.analysis/api/*` solo trae respuestas sin sesión.
- `EvidenceManagement/alarmHandleNew.html` (diálogo real de procesar, opciones de "falso positivo", campos) no está en este alcance/espejo (404 stub en la ruta relativa); su contenido y `false_positive_commonHandle`/`getHandleWayEx` están en otros archivos.
- Lista exacta de tipos de alarma (ids/nombres/niveles) viene de `js/alarmTreeSelect.js`/`alarmManager.js` (fuera de alcance); las claves `alarm_name_1315..1346` no existen en `lang_es.js` (se muestran con valor de `loadAlarmNameData` o EN/ZH).
- Resolución de rutas relativas `StandardPositionAction_save*.action` (¿`/808gps/` o base del shell?) no confirmada. `json.userServer/gatewayServer` y puertos HTTPS dependen del despliegue.
- Pestaña 5 (reconocimiento facial) y botón `monitor-driver-event-check`: código presente, UI comentada; no se sabe si hay variantes de build que la activan.
- Reproductor de vídeo `/808gps/open/player/...` (ruta truncada en el HTML) y `videoPlayAll/Stop` no tienen disparador visible; no analizado.
- Valor de `Gps.status` y bits de `gpsParseTrackStatus` dependen de `vehicleDevice.js`/`standardStatus.js` (fuera de alcance).
- Etiquetas `high` (badge "Alto") sin entrada en `lang_es.js`; se usa fallback.
