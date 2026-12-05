# 14. Location (parte 3): video en vivo, PTZ, audio, captura, comandos y parámetros del dispositivo

Fuente: espejo `.analysis/mirror/808gps/LocationManagement/*` y `ttxvideo/*` (JS originales de CMSV6 7.33.0.7). Se completaron con GET estáticos (sin sesión) de páginas de diálogo que el espejo no traía: `vehicleControl.html/.js`, `gpsReportInterval.js`, `issuedInformation.js`, `ttxvideo/siteInfo.js`, `vehicleMediaFiles.js`, `videoReplay.js`, `alarmShield.js` y `js/cmsv6player.min.js` (solo lectura, guardados fuera del repo). **No se ejecutó ningún comando ni se llamó a ningún endpoint autenticado.** Todo lo de este archivo sale de leer código, salvo lo declarado en Huecos.

Convenciones: etiquetas ES reales de `.analysis/lang_es.js` (si la clave no existe en ES se marca `[en]` o `(sin traducción)`). `privi` = id de permiso en `userRole.isPermit(N)`.

---

## 0. Mapa de archivos

| Archivo | Qué es |
|---|---|
| `LocationManagement/Location.html` | Página única de monitoreo; aloja iframes `framePreview` (video), `framePreviewPoll` (encuesta), `frameMap`, panel `#tab_state` (Estado/PTZ/Color/Voz), tablas `#mediaFilesTable`, `#serverEventTable` |
| `LocationManagement/js/location_ztree.js` | Orquestación: `previewVideo`, `previewVideoPoll`, `sendPTZControl`, `onToolbarClick`, menú del reproductor, `getGatewayServer` |
| `LocationManagement/js/monitorpaneinfo.js` | Panel lateral: PTZ, color, intercom, escucha, difusión (`monitorPaneInfo`) |
| `LocationManagement/js/monitorMedia.js` | Tabla "Archivos Media", captura frontal, descargas, replay, tabla "Eventos del Sistema" (`monitorVehicleMedia`) |
| `LocationManagement/js/captureImage.js` + `captureImage.html` | Visor de imagen capturada/recibida (diálogo 600x470) |
| `LocationManagement/js/dispatchToolNew.js` | "Cluster intercom" (despacho PTT por grupos, `Cmsv6Ptt`), NO es el envío de comandos a dispositivo |
| `LocationManagement/js/monitorTreeMenu_ztree.js` | Menús contextuales (vehículo/canal/equipo) que disparan los comandos; `alarmClear`, `dovehicleRollCall` |
| `LocationManagement/js/deviceParamConfig.js` (+ `.html`) | Parámetros JT/T 808 (14 pestañas) |
| `LocationManagement/js/deviceParamConfig_905.js` (+ `_905.html`) | Parámetros JT/T 905 (8 pestañas) |
| `LocationManagement/js/monitorChemical.js` | Panel de Sustancias Peligrosas (verificación de empresas/vehículos/guías) |
| `ttxvideo/ttxvideo-h5.html/.js`, `ttxplayer-h5.js`, `ttxvideoapi.js`, `ttxvideoPage.js` | Reproductor dentro del iframe (envoltorio del motor `cmsv6player.min.js`) |
| `ttxvideo/siteInfo.js` | Diálogo "Configuración de parámetros" (pestaña 0 = parámetros de video) |
| `js/userRole.js`, `js/standardDevice.js`, `js/vehicleDevice.js`, `js/myajax.js`, `js/public.js` | Permisos, capacidades de dispositivo, capa de red, tabla de errores |

---

## 1. Capa de red común a todos los envíos (imprescindible para el clon)

### 1.1 Dos mundos de servidores

1. **Backend Java (`*.action`)**, mismo origen que la web, JSON con `{result:0,...}`; `result==0` = OK. Sesión por cookie `JSESSIONID` y cabeceras `csrfToken` / `jsessionId` (`$.myajax.init`, `ajaxSetup`).
2. **Servidores C++ (gateway, user, storage, login)** en IP:puerto distintos, accedidos **directo desde el navegador** con `XMLHttpRequest` (`$.myajax.getC/postC/requestC`):
   - URL: `{protocolo}//{ip}:{puerto}/{cparam}?{params}`; en `https:` el puerto se cambia a `'1'+puerto` (o al valor de `httpsMapHttpPortParamsMap[puerto]`).
   - `Content-type: application/x-www-form-urlencoded;charset=utf-8`; el cuerpo POST se manda como `JSON.stringify(data)` (no form). `timeout = 60000` ms.
   - La autenticación es `jsession=<JSESSIONID>` **en la query** (cookie `GetCookie('JSESSIONID')`).
   - Respuesta JSON con `result` (0 = OK) y opcionalmente `cmsserver:1` (el error viene del servidor C++; el texto sale de `getServerErrorMessage(result)`).
3. Alternativa "redirect" (existe en `httpHandler.js`/`myajax.js`; no se observó su uso en los archivos de este bloque): `$.myajax.sendHttpRedirect` -> `StandardTTSAction_sendVehiCtrlCmdEx.action?cmdCode=<n>` (el backend reenvía el HTTP al C++ para evitar CORS; mapeo cmdCode->url en `vehiCtrlIps.propoties`, no visible).

### 1.2 Obtención de direcciones (GET de lectura)

`GET StandardLoginAction_getGateStoServer.action` -> `json.gatewayServer[0]`, `json.storageServer[0]`, `json.userServer`, `json.loginServer`. Cada uno trae `clientIp, lanip, clientIp2, clientIp3, clientPort` (el gateway además `devicePort`). `getComServerIp(lista)`: si `location.host` coincide con alguna IP de la lista la usa, si es `localhost` -> `127.0.0.1`, si no -> la primera. `StandardLoginAction_getLoginServer.action` -> `json.loginServer` en **base64 de JSON** (`JSON.parse(atob(..))[0]`), usado por el reproductor.

| Servidor | Variable | Usado para |
|---|---|---|
| gateway | `gatewayServer{ip,port,devicePort}` | PTZ (`2/9`), color (`2/50`), subida de adjunto de alarma (`2/112`), descarga de media `loc==5` (`3/5`), PTT de despacho (`devicePort`) |
| user | `userServer{ip,port}` | control de vehículo (`2/7`), TTS (`2/5`), intervalo GPS (`2/15`), parámetros (`2/74`), tratamiento de alarma (`2/124`) |
| storage | `storageServer{ip,port}` | captura frontal (`3/5` Type=1), descarga/visor de imagen (`3/5` Type=3) |
| login | `loginServer{ip,port}` | arranque del reproductor de video en vivo |

### 1.3 Códigos `result` de servidor C++ (`getServerErrorMessage`)

Mensaje mostrado con `$.dialog.tipDanger` cuando `cmsserver==1`. Si `result==2` o `111002` y no es `cmsserver` -> sesión vencida: `toLoginPage()` (re-login automático con `rootElement.doReLogin()` si hay `loginInfo` en LS).

1=¡El sistema es anormal!; 2=¡El usuario no tiene permiso!; 3=¡Los parámetros de solicitud no son correctos!; 4=¡Ocurrió la excepción de conexión a la base de datos!; 5=¡La información no existe!; 6=¡Desconocido!; 7=¡Nombre ha sido usado!; 21=¡La información del dispositivo no existe!; 22=El dispositivo no recibe información de retroalimentación; 23=El dispositivo no está en línea; 24=Se está realizando el intercomunicador para otros clientes; 25=La información de asociación de reenvío de medios del dispositivo no existe; 26=Desconectar el dispositivo; 27=Ruta de almacenamiento no definida; 28=actualización; 29=El archivo de actualización es incorrecto; 30=La versión del archivo de actualización es demasiado baja; 31=Error en la verificación del archivo de actualización; 32=La información del canal no existe; 33=Falló la obtención de una imagen; 34=Espacio en disco insuficiente; 35=La versión del archivo de actualización es la misma que la del dispositivo; 36=El archivo de actualización no existe o está dañado; 37=Error en la comprobación crc del archivo de actualización; 38=No se puede actualizar de la versión actual a la de destino; 39=Error al actualizar; 40=Restricciones de sesión (solo 4 clientes descargan video a la vez); 41=Repetición de sesión; 42=Finalizar sesión; 43=El usuario del dispositivo no existe; 44=El usuario del dispositivo supera el límite; 45=El dispositivo no admite esta característica; 46=Fallo (respuesta del dispositivo); 47=Mensaje incorrecto (respuesta del dispositivo); 48=No compatible (respuesta del dispositivo); 61=Error de formato de archivo; 62=Este archivo no existe en el servidor; 63=El archivo se descarga completo; 64=Descarga de archivos; 65=Sin búsqueda de archivos de video; 66=Archivo está siendo utilizado; 81=El nombre de usuario no existe; 82=La contraseña es incorrecta; 83=El nombre de usuario es incorrecto; 84=Error de prioridad (prioridad de usuario 1078); 101=Ha fallado la conexión del servidor; 102=Falta de espacio en el servidor; 103=Servidor ocupado; 104=El servidor no pudo crear el archivo; 105=El servicio del módulo SMS no se inició; 106=La información del servidor no existe; 107=El servidor se está descargando; 108=Actualización; 109=El servidor está fuera de línea; 110=Desconectado del servidor; 111=The evaluation result was not found [en].

Nota: el handler de `StandardTTSAction`/`StandardVideoTrackAction` (Java) usa `showDialogErrorMessage(result, cmsserver)`; con `cmsserver!=1` delega en `showErrorMessage(result,resultTip)` (no analizado aquí).

---

## 2. Permisos y capacidades que gobiernan todo este bloque

### 2.1 `privi` del rol (`userRole.isPermit(N)`)

| privi | Función JS | Qué habilita |
|---|---|---|
| 621 | `isVideoSupport` | Video en vivo; pestaña "Modo de video" (`#show_page_vedio`); ítems "Vista previa de todos los videos / Detener todos / flujo principal / sub-stream" |
| 622 | `isVideoSoundSupport` | Sonido del reproductor (si no: `ttxVideo.hideAllVolumeMenu()`) |
| 623 | `isTalkbackSupport` | Intercomunicador |
| 624 | `isMonitorSupport` | Escucha (monitor) |
| 625 | `isCaptureSupport` | Captura frontal; muestra `#gps-mediaFiles` ("Archivos Media") |
| 626 | `isVideoPTZSupport` | Control PTZ |
| 628 | `isVideoLightsSupport` | Luces PTZ |
| 629 | `isVideoBroadcastSupport` | Difusión (broadcast) |
| 630 | `isVideoPollSupport` | Encuesta de video (`#show_page_videoPoll`) |
| 613 | `isMapPosition` | Pestaña "Modo de mapa" (`#show_page_gps`) |
| 651 | `isParamConfigSupport` | Configuración de parámetros (menú "Configuracion de Parametros" y familia 808/905) |
| 652 | `isDevInfoSupport` | "Info Dispositivo" |
| 653 | `isDevUpgradeSupport` | Actualización online/offline, archivo emitido |
| 654 | `is3GConfigSupport` | "Estadística de tráfico de red" |
| 656 | `isTTSSupport` | "Enviar Mensajes" (TTS); `isVehicleInfoIssued` = 656 y plataforma YunNan |
| 657 | `isWifiApplication/isWifiConfigSupport` | WiFi |
| 658 | `isOilConfigSupport` | Configuración de combustible/peso (con restricción de roles químicos) |
| 659 | `isVehicleControlSupport` / `isGPSReportIntervalSupport` / `isTpmsSupport` | Comando de control descendente, intervalo GPS, TPMS (mismo id 659 para las tres) |
| 224 | `isParamConfigVehicleMedia` | "Buscar imagen/audio" (taxi) |
| 2050 | `isPermit(2050)` | Control del taxímetro ("meter_control") |
| 700 / 701 / 702 / 703 | `isChangeGroup / isDispatchPush / isDispatchPop / isDispatchGroupCall` | Despacho: cambiar de grupo / forzar entrada ("Strong pull") / forzar salida ("Forced demolition") / llamada de grupo |

### 2.2 Roles (`isHaveRole`)

`isEnableWasmPlayVideo` = rol 31 (decodificación forzada por WASM: `options.disable264VideoComp=true`), `isEnablePreviewChannel` = rol 32. Otros: `isPolice()` (estilo V9: etiquetas "Nombre" en vez de "Placa", oculta remark/violación en el visor, orientación vertical por defecto), `isAdmin`, `isLogisticCompany`, `isProduceCompany`, `isChemicals`.

### 2.3 Capacidades del dispositivo (`device.module`, máscara de bits)

bit0 video · bit1 control de aceite (`isOilControlSupport`) · bit2 control eléctrico (`isElecControlSupport`) · bit3 TTS (`isTTSSupport`) · bit6 escucha (`isMonitorSupport`) · bit7 sensor de aceite · bit8 intercom (`isTalkbackSupport`) · bit10 persona · bit11 TPMS · bit13 cambio de cámara (`isVedio` en `startVideo`) · bit15 sensor de peso · bit16 nivel de agua · bit17 tanque auxiliar · bit18 profundidad de agua · bit19 cerradura electrónica. `isCan808ParamConfig` = protocolo JT808; `isFormattingHardDisk` = fabricante "TL" (tipo 16); `isESTFactoryType` = fabricante EST; `isCanFindInfo` = siempre true.

---

## 3. Video en vivo dentro de Location

### 3.1 Propósito
Reproducir en vivo uno o varios canales de dispositivos con cámara (3 modos conmutables arriba: "Modo de video", "Modo de mapa", "Encuesta de video"), con ventanas múltiples, elección de flujo principal/sub-stream, cierre automático, y acciones por ventana (menú contextual).

### 3.2 Elementos UI

**Selector de modo** (`Location.html:955-960`, etiquetas en `location_ztree.js:1182-1184`): `#show_page_vedio` = "Modo de video" (priv 621), `#show_page_gps` = "Modo de mapa" (priv 613), `#show_page_videoPoll` = "Encuesta de video" (priv 630). Estilo V9 (`isPoliceStyle`): el panel de video es flotante (`.dm_video`, 400x alto auto si vertical; 600x500 si horizontal) con cabecera `.dm-video-header` y 5 iconos: joystick PTZ (`#dm_video_joystick`), paleta de color (`#dm_video_palette`), horizontal (`#dm_video_horizontal`), vertical (`#dm_video_vertical`, activo por defecto), cerrar (`#dm_video_title_close` = `doCloseAll()`); barra lateral `.video-slider-bar` para plegar/desplegar. La orientación se guarda en localStorage `video-direction` (`horizontal`/`vertical`) y se reaplica al cargar (`ttxVideoLoadSuc`).

**Iframes**: `framePreview` = `../ttxvideo/ttxvideo-h5.html?ttx=1&isVideoPlay=1&reconnect=1&portrait=<1 si isPoliceStyle, si no 0>` (se asigna 2 s después de iniciar, `location-delay.js:54`); `framePreviewPoll` = `../ttxvideo/ttxvideo-h5.html?ttx=1&videoPoll=1&cancelVideoClose=1&reconnect=1` (10 s después). Si LS `playerType=='flash'` o IE -> redirige a `ttxvideo.html` (Flash, obsoleto). El clon debe ignorar Flash.

**Barra del reproductor** (`ttxvideo-h5.html`, clase `.tv_box`, derecha): selector de rejilla (iconos 1, 4, 6, 8, 9, 16; 25/36/64/100/121 según "Mostrar la imagen más alta"), relación de aspecto `#box_viewSize` (menú: "Completo" / "4: 3" / "16: 9" / "3:4" / "9:16"), modo de buffer `#box_viewMode` ("Muy bueno" = `fastBufferTime 1`, "Real General" = `smoothBufferTime 3`; solo con `ttx=1`), "Vista previa de todos los videos" (`doPlayAll`), menú parar `#box_stop` ("Detener todos los videos" = `doCloseAll`, "Borrar todos los videos" = `doClearAll`), "Configuración de parámetros" (`#setting_params` -> diálogo `ttxvideo/siteInfo.html`, 600x380), y en modo encuesta el icono "Configuración de la encuesta". Ocultos en encuesta: preview-all, ajustes, `#box_stop`, `#box_viewSize`, `#box_viewMode`. En reproducción (`isPlayBack`) se ocultan modo/parar/ajustes.
Cada ventana de video (dibujada por el motor `Cmsv6Player`, no visible en el espejo) tiene barra con título (`<vehículo> - <canal> [ - Transmisión principal] [ - avisos de flujo]`), cierre, sonido/silencio, ventana normal/pantalla completa, maximizar una ventana (`oneMax`/`cancelOneMax`), captura de pantalla (`PicSave`), cambio de flujo (`changeStream`: alterna `'0'`<->`'1'` en el estado local) y botón de herramienta (`onToolbarClick` -> `CtrlType 19`, ver 7.2).

**Menú contextual de ventana** (`ttxVideoRightBeforeMsg`): si hay preview: "Detener vista previa" (`stopVideo`) y "Stop All Chn Video" (`stopAllVideo`); siempre "Preview All Chn Video" (`startAllVideo` = `previewVideo(vehi,-1)`); "Monitor"/"Stop Monitor" si priv 624 + vehículo con dispositivo de escucha en línea; "Talkback"/"Stop Talkback" si priv 623 + dispositivo de intercom en línea; "Capturar Frente" (`catch`) si priv 625; "Pantalla compartida" (`sharingScreen`, diálogo `LocationManagement/shareScreen.html?wd=<json>` 350x200) solo con preview; "view_homework_ticket" solo rol XinjiangHuiAn.

**Menú del árbol, nodo de canal** (`loadChannelItems`): "Vista previa del flujo principal" / "Detener transmisión principal" / "Vista previa de la secuencia secundaria" / "Stop Sub Stream" / "Detener todos los videos" (priv 621); "Capturar Frente" (625); "Talkback"/"Stop Talkback" (623); "Monitor"/"Stop Monitor" (624). Se muestran/ocultan por estado (`channelMenuItemShow`): requiere `!isDisable && isOnline && isServicePeriod && !isDispactherTerminal`; los de stream solo si el canal es del dispositivo de video, el canal está habilitado y el dispositivo en línea; start/stop alternan según `ttxVideo.isPlaying(dev, chn, stream)`.

**Doble clic / selección de ventana** -> `ttxPlayerViewSelect(devIdno, channel)`: selecciona en el árbol el vehículo y el nodo de canal (si `enableFocusTree`), y `ttxPlayerReplayMsg` activa/desactiva los controles PTZ/color (`setButtonForPtzColor`: solo habilitados si la ventana enfocada `isPreview`).

### 3.3 Flujo `previewVideo(vehiIdno, channel, stream, viewCloseTime, armType)` (`location_ztree.js:4106`)

Parámetros: `channel=-1` = todos los canales; `stream` 0=principal (`STREAM_MAIN`), 1=sub (`STREAM_SUB`); `armType`={type,name,endType,alarmPackNumber} cuando lo abre una alarma.

1. Estilo V9: despliega la barra lateral. Si la página actual es `weizhi` o `shipin_poll` -> `showMonitorPage('shipin')`. Si `gpswebCurrentPage` no es `weizhi/shipin` -> no hace nada.
2. `vehiIdno` con `$` ("id$placa" de equipos colaborativos) -> toma la parte tras `$`.
3. Validaciones y mensajes (todos `$.dialog.tipWarning`):
   - sin vehículo: silencio; `!isServicePeriod()` -> "Vencimiento del servicio terminal" (`service_period`); `!isSupportVideo()` (cadena `privilege` debe contener "1") -> "Vehículo no recibió derechos de video"; `getIsDisable()` -> "El terminal está en condición anormal" (`unStatus`);
   - sin dispositivo de video -> "El dispositivo GPS no es compatible con la vista previa de video"; `!device.getUseStatus()` -> "El dispositivo está deshabilitado"; `!device.isOnline()` -> "Dispositivo de video no está en línea";
   - si LS `EnableAccCloseVideoTip` es null o 1 y `!device.isAccOpen()` -> diálogo modal "Prompt" con `acc_close_video_tips` ("The ACC of the device is off, and it may not be possible to view the video") y botón "confirmar" (no bloquea; sigue);
   - red 3G/4G/5G (`status.network` 0, 3 o 4) y `vehicle.isOverFlowLimit()` -> "los dispositivos han alcanzado el flujo máximo, no pueden ser operados!" y aborta.
4. Flujo por defecto: cookie `RequestVideo` (si existe) si no `STREAM_SUB`. Cierre automático: `viewCloseTime` si viene; si no `userData.param1.p1*60` (parámetro de usuario tipo 1); se combina con cookie `videoClose` (segundos, impuesta por servidor) tomando el menor no-cero.
5. Canales: `channel==-1` -> recorre `device.getChnCount()` (si 0 -> canal 0) y salta canales con `!isChannelStatus` o `!isChannelVideoAllow` (canal deshabilitado o `type==3`). `channel>=0` -> exige `isChannelVideoDevice(channel)`; avisos: "El dispositivo de canal actual está deshabilitado" (`channelDisabled`), "El tipo de dispositivo de canal actual no tiene la función de cámara" (`channelTypeDisabled`), "Channel does not exist, please refresh" (`chnnelNotExistsTip`) o "El dispositivo GPS no es compatible con la vista previa de video". Sin canales válidos: "Todos los canales en el dispositivo actual no están en uso".
6. Título por ventana: `<nombre|abreviatura> - <nombre de canal>[ - Transmisión principal][ - <avisos de flujo diario/mensual y red>]`.
7. Remapeo: si `vehicle.remark` empieza por `chnParse|`, formato `1=devIdno:chn;2=devIdno:chn;...` redirige cada canal a otro dispositivo/canal (previsualiza uno a uno).
8. `ttxVideo.previewVideo(devIdno, arrChn, stream, arrTitle, viewCloseTime, armType, isVedio)` -> `startVideo` del iframe -> `TtxPlayer.startVideo`.

### 3.4 Asignación de ventanas (`TtxPlayer.startVideo`)
- 1 canal y modo ventana única: usa ventana 0 (limpia si ya reproduce otro canal igual).
- 1 canal y multiventana: si ese canal/stream ya está abierto -> reutiliza la ventana, renueva `viewCloseTime`, enfoca y muestra "The video information of this channel has been previewed on the video window index!" (`play_video_chn_repeat`, `index`+1); si no, usa la ventana activa si está libre, si no busca ventana libre (`getIdleWindow`), si es de alarma reutiliza la última ventana de alarma del mismo equipo (`getOtherLastAlarmWindow`) o la última de ese equipo (`getOtherLastWindow`).
- N canales: cuenta ventanas libres dentro de `windowCurNum`; si faltan, reemplaza las más antiguas del mismo equipo.
- Cada ventana guarda `{devIdno, channel, stream, viewTime, viewCloseTime(ms), isManuallyOpen, isAlarm, armType, endArmType, alarmPackNumber, title}`.
- Rejillas válidas: 1,4,6,8,9,16 (siempre); 25, 36, 64 (100 y 121 existen en código pero la UI de ajustes solo ofrece hasta 64) cuando cookie `enableHighestScreenDisplay=='1'`. Vertical (V9): fuerza 4; horizontal V9 de Location: máximo 4. La cantidad se guarda en cookie `WindowNum` (365 días, con sufijos `-playBack` / `-location_video_horizontal` / `-location_video_vertical`); por defecto 9.

### 3.5 Cierre automático y límites (temporizadores del reproductor)
| Temporizador | Intervalo | Efecto |
|---|---|---|
| `closeVideoWindowTimer` | 1 s | Cierra ventana si `ahora - viewTime >= viewCloseTime` (o `closeVideoTime` global si la ventana no tiene el suyo). Ventanas de alarma abiertas a mano reinician parámetros en vez de cerrar. Se autodetiene sin previews |
| `closeTalkListenWidowTimer` | `setInterval` (valor en `Speak` cookie, min -> ms; defecto 5 min) | Cierra intercom/escucha por inactividad |
| `closeBroadcastTimer` | `setInterval` | Cierra difusión |
| `startFlowLimit` | 5 s | Cada ventana en preview: si `isOverFlowLimit()` y red móvil -> detiene y avisa "los dispositivos han alcanzado el flujo máximo..." |
| `checkFlowLimit` | antes de cada `beforePlay` | Bloquea la reproducción con el mismo aviso |
Parámetros de cierre en `setCloseTime`: `closevideo` = mínimo no-cero entre cookie `VideoSet` (minutos) y `videoClose` (segundos); 0 = sin cierre. Se anula con `showProgress=1` o `cancelVideoClose=1` (modo encuesta).

### 3.6 Transporte de la señal (extraído de `cmsv6player.min.js`)
- **Video en vivo**: `GET {proto}//{ip}:{puerto-streaming}/3/3?AVType=1&jsession=<jsession>&DevIDNO=<dev>&Channel=<chn>&Stream=<0|1>` (flujo continuo FLV/H.264/H.265 consumido por el motor; el motor decodifica con WASM si el rol 31 lo fuerza). `ip:puerto` = `loginServer` del servidor (puerto balanceado: entre los puertos candidatos elige el que tenga menos ventanas, `getVideoServer`). Doc pública (`open/js/apiPage.js`): también existen `http://<ip>:6604/3/3?...` (HTTP-FLV), `rtmp://<ip>:6604/3/3?...` y HLS `http://<ip>:6604/hls/1_<devIdno>_<chn>_<stream>.m3u8?jsession=`.
- **Escucha**: `.../3/3?AVType=2&jsession=<>&DevIDNO=<>&Channel=<chn|98>` (`-1` -> `98` = todos/mic).
- **Intercom**: audio del micrófono local capturado por la herramienta PCM `CMSV6PcmTool` (WebSocket local `ws://127.0.0.1:26608/3/1?jsession=...&channel=&sampleRate=8000&sampleBit=&fffSize=1280`; código de error 198 = no instalada) y enviado a `.../3/1?MediaType=1&Type=0&AVType=<s>&DevIDNO=<>&Channel=<>`.
- Parámetros de calidad no visibles al usuario: buffer `bufferTime=0.8 / bufferTimeMax=1.5` por defecto; "Muy bueno": `1 / 2`; "Real General": `3 / 6`; `Cmsv6Player` recibe `options{domId, width:'auto', height, lang, viewSize, portrait, reconnect, volume(0.5 en progreso), isVodMode, imgBase64Background, enableBigScreenPreviewMainStream, disable264VideoComp}`. Marca de agua: `setTagTitle(index,1,0,userData.allData.watermark)` si el rol activa `Watermark`/`WatermarkOverlay`.

### 3.7 Ajustes del reproductor (diálogo `ttxvideo/siteInfo.html`, pestaña 0 = "Video")
Campos (ES): "El video de solicitud predeterminado" (`requestVideo`: 1=Sub-stream, 0=Transmisión principal), "Automático de hablar y escuchar" (`speak`, minutos), "Apagar el video automáticamente" (`videoSet`, minutos), "Mostrar la imagen más alta" (`maxPicture`: 0=16, 1=25, 2=36, 3=64; solo si `enableHighestScreenDisplay=='1'`), "Large screen automatically previews the main stream" (`previewMainStream`), y si no es policial "If the ACC of the device is turned off, it may not be possible to view the video prompt" (`accCloseVideoCheckTips`). Guardado: cookies (365 días, ruta `/` y `/808gps/`) `RequestVideo`, `Speak`, `VideoSet`, `MaxPicture`, `EnableBigScreenPreviewMainStream`, `EnableAccCloseVideoTip`; además `POST StandardUserAction_setParamInfos.action` con `p1=<speak>` y `p3=<videoSet>` (nota: la variable `_userData.param1` = tipo 1 -> cierre de video; `param3` = tipo 3 -> escucha; el POST invierte los nombres, copiar el comportamiento observado: `data.p1 = speak; data.p3 = videoSet`). **Este POST escribe preferencias de usuario; no se ejecutó.**

### 3.8 Encuesta de video (`ttxvideoPage.js`, solo `videoPoll=1`)
Icono "Configuración de la encuesta" abre `#tv_poll_setting` (440x180): selector multi-canal CH1..CH16 (valores 0-15, etiqueta "Canal N"), "Hora de la encuesta" (`time`, segundos; defecto 60; mínimo 10 -> "La duración mínima no es inferior a 10 segundos"; vacío/0 -> "La duración no puede estar vacía o 0"), "AutoClose Time" (`noOpTime`, defecto 5, unidad "Puntuación"=min: detiene la encuesta tras N min sin movimiento de ratón), casillas "Bucle" (`like[poll]`, repite la lista) y "ACC Encendido" (`accopen`, solo no policial: solo vehículos con ACC encendido), botones "Iniciar encuesta"/"Detener encuesta" y "Pausar encuesta"/"Continuar encuesta".
Lógica: toma los vehículos marcados en el árbol (`currentTree.selectCheckedVehicle()`); errores: "¡Seleccione el canal!", "Porfavor seleccionar vehiculo!", "El vehículo seleccionado no tiene ACC encendido". Reproduce cada (vehículo,canal) vía `previewVideoPoll` (que usa `ttxPollVideo`, sin cierre automático) mientras haya ventana libre; resto a cola `waitWindow`; cada `time` s hace `doClearAll()` y relanza la cola; si la cola queda vacía -> `stopPoll()`. Chequeo de inactividad cada 1 s.

### 3.9 Endpoints/mensajes (video)
| Método | URL | Params | Respuesta usada | Errores |
|---|---|---|---|---|
| GET | `StandardLoginAction_getLoginServer.action` | — | `loginServer` base64 JSON -> `[0].{clientIp,lanip,clientIp2,clientIp3,clientPort}` | — |
| GET (stream) | `{loginServer}/3/3` | `AVType=1, jsession, DevIDNO, Channel, Stream` | flujo A/V continuo | el motor emite eventos `startVideo/stop/...`; errores de red -> reintento con `reconnect=1` |
| GET (stream) | `{loginServer}/3/3` | `AVType=2, jsession, DevIDNO, Channel(98=todos)` | audio de escucha | eventos `startListen, playListen, loadListen, listenNetError, listenStreamNotFound, listenStreamStop, stopListen` |
| WS local | `ws://127.0.0.1:26608/3/1` | `jsession, channel, sampleRate, sampleBit, fffSize` | PCM micrófono | 198/199 |

### 3.10 Tiempo real/polling
Sin WebSocket al servidor web: el motor mantiene sus propias conexiones de stream. Temporizadores en 3.5 y 3.8. `TtxVideo.checkLoad` sondea cada 100 ms si el iframe terminó de cargar (`isLoadVideoSuc`).

### 3.11 Notas para el clon
- Debe haber **un objeto reproductor por modo** (principal y encuesta) y una capa de dominio que mantenga la lista de ventanas `{dev,chn,stream}` y las reglas de 3.3/3.4; el decodificador puede sustituirse por un reproductor FLV/WS propio, pero la URL `/3/3?AVType=1...` y el `jsession` en query son contrato del servidor.
- Dispositivos con `vehicle.remark` `chnParse|...` requieren el remapeo de canales de 3.3.7.
- Cookies `WindowNum`, `ViewSize`, `BufferTime`, `RequestVideo`, `VideoSet`, `Speak`, `MaxPicture`, `videoClose` (impuesta por el servidor) son preferencias; en el clon pasarlas a perfil de usuario.
- Sesión vencida: cualquier respuesta `result==2` fuera de `cmsserver` fuerza re-login; los streams no revalidan: la ventana simplemente deja de recibir datos.

---

## 4. PTZ, color, luces, limpiaparabrisas y presets

### 4.1 UI (panel `#tab_state`, pestañas "Estado", "PTZ", "Color", "Voz")
- 9 botones direccionales (`mousedown` = comando de movimiento, `mouseup` = **stop (19)**): arriba-izquierda ("Arriba a la izquierda"), arriba ("Superior"), arriba-derecha, izquierda, "Crucero automático" (solo `mousedown`, alterna 18/19), derecha, abajo-izquierda, abajo, abajo-derecha.
- Zoom/foco/apertura (pares, `mousedown`/`mouseup`): "Longitud focal más pequeña" / "La distancia focal se vuelve más grande"; "Apertura hacia abajo" / "Zoom de apertura"; "Después de ajustar el foco" / "Notas de enfoque principales".
- Luz ("Luz abierta"/"Cerrar luz") y limpiaparabrisas ("Abrir limpiadores"/"Cerrar limpiadores"): alternan comando y `title`/clase del icono tras `result==0`.
- Slider de velocidad `#yt_handle` (0..255, valor inicial 60) y spinner `#spinner` (0..255, valor 5) = parámetro del preset. Botones "transferencia" (llamar preset, 21), "Setting" (fijar preset, 22), "Borrar" (eliminar preset, 23); el último pulsado queda resaltado (`btn_state`).

### 4.2 Comandos PTZ (`Command` en `POST {gateway}/2/9`)
| Command | Acción (título ES) |
|---|---|
| 0 | Izquierda |
| 1 | Derecha |
| 2 | Superior (arriba) |
| 3 | Abajo |
| 4 | Arriba a la izquierda |
| 5 | Arriba a la derecha |
| 6 | Abajo a la izquierda |
| 7 | Abajo a la derecha |
| 8 | Longitud focal más pequeña (zoom-) |
| 9 | La distancia focal se vuelve más grande (zoom+) |
| 10 | Apertura hacia abajo |
| 11 | Zoom de apertura (apertura+) |
| 12 | Después de ajustar el foco (foco-) |
| 13 | Notas de enfoque principales (foco+) |
| 14 / 15 | Luz abierta / Cerrar luz |
| 16 / 17 | Abrir limpiadores / Cerrar limpiadores |
| 18 | Crucero automático (inicio) |
| 19 | **Parar** (se envía en `mouseup` y para detener crucero) |
| 21 / 22 / 23 | Llamar / Fijar / Eliminar punto preestablecido (`Param` = valor del spinner) |
(20 no se usa en la UI.) Mapeo obtenido cruzando `onmousedown` de `Location.html:309-345` con los títulos asignados en `initPaneLang`.

### 4.3 Endpoint
`POST {gateway}/2/9?DevIDNO=<dev>&Chn=<canal>&Command=<n>&Speed=<0-255>&Param=<0|spinner>&jsession=<jsession>` sin cuerpo; `Speed` = slider; `Param` solo para 21-23. `DevIDNO`/`Chn` salen de `ttxVideo.getCurFocusWindow()` (ventana enfocada). Si la ventana enfocada no está en preview: "Imagen de enfoque no reproduce video" (`focus_picture_play_video`), no se envía nada.
Respuesta `result==0` = OK (la UI solo actualiza el icono de luz/limpiaparabrisas/preset); `result!=0` lo muestra `requestC` con `showDialogErrorMessage` (no hay `customCallback`); timeout -> "La solicitud es tiempo de espera!" (`errTimeout`).
API pública equivalente: `StandardApiAction_sendPTZControl.action` con `DevIDNO, Chn, Command, Speed, Param`.

### 4.4 Color
Pestaña "Color": 5 sliders con caja numérica (validación por teclado: <0 -> 0, >255 -> 255; vacío -> 128): Brillo `Brightness` (0-255, def 128), Contraste `Constract` [sic] (-127..127, def 0), Matiz `Hue` (-127..127, def 0), Saturación `Saturate` (0-255, def 128), Exposición `Exposure` (0-255, def 128); botón "Predeterminado" restablece estos valores. Debounce 100 ms; envía `POST {gateway}/2/50?DevIDNO&Chn&Exposure&Brightness&Constract&Hue&Saturate&jsession`; error: "¡Falló la solicitud de envío!" (`errSendRequired`) salvo `cmsserver==1`. Mismo requisito de ventana enfocada en preview ("Imagen de enfoque no reproduce video").
Permisos: los botones PTZ/color se habilitan solo con ventana en preview (`setPTZcolorButtonStatus`); no se vio comprobación explícita de `isVideoPTZSupport`(626)/`isVideoLightsSupport`(628) dentro de estos archivos (la aplican otros módulos que ocultan el panel).

### 4.5 Botón de herramienta de la ventana de video
`onToolbarClick(index, devIdno)` -> `GET {user}/2/7?DevIDNO=<dev>&CtrlType=19&Usr=&Pwd=&jsession=`; éxito `result==0` -> "Enviado Exitosamente" (`monitor_sendSuccess`); si `cmsserver==1` mensaje de `getServerErrorMessage`; otro caso "Envio Fallo". La semántica de `CtrlType=19` no está documentada en el JS (hueco).

---

## 5. Audio: intercomunicador, escucha y difusión (panel "Voz")

### 5.1 UI
Pestaña "Voz" con 3 radios (bloquean cambio de modo mientras haya sesión activa): "Talkback", "Monitor", "Transmisión" (`chkBroadcast`, oculto en IE/ActiveX). Cada modo muestra icono, nombre del vehículo (`#talkbackVehicle`...), estado (`#talkbackTip`...) y botón Iniciar/Parar ("Iniciar"/"Parar"). Textos de estado: "Cargando" (`requiring`), "Hablando", "Escuchando", "Transmisión". En V9 el panel flotante se abre al iniciar y se cierra al parar.
Selección de objetivo: desde menú contextual del vehículo/canal o desde la ventana. Si se pulsa Iniciar sin objetivo: "Seleccione vehículo en línea, haga clic con el botón derecho en el menú para abrir el intercomunicador" (talkback) / "...la escucha" (listen) / "Seleccione el dispositivo" (broadcast). La difusión abre un selector de vehículos (`showBroadcastVehicleSelector`, multi-vehículo).

### 5.2 Reglas (`startTalkback / startListen / startBroadcast`)
- Exclusividad: iniciar intercom detiene difusión previa, intercom previo y escucha; iniciar escucha detiene escucha e intercom previos; iniciar difusión detiene intercom/difusión previos.
- Vehículo: `use != 0` -> "El terminal está en condición anormal"; sin dispositivo de intercom/escucha -> "El dispositivo no admite esta característica"; `useStatus==1` -> "El dispositivo está deshabilitado"; `!isOnline()` -> "El dispositivo no está en línea"; red móvil con `isOverFlowLimit()` -> "los dispositivos han alcanzado el flujo máximo, no pueden ser operados!"; escucha además: canal deshabilitado -> "El dispositivo de canal actual está deshabilitado". Dispositivos para difusión: se filtran los no válidos mostrando aviso por equipo (`<devIdno> + mensaje`).
- Dispositivo: intercom = `vehicle.getTalkbackDevice()` (bit8), escucha = `getMonitorDevice()` (bit6), difusión = `getTalkbackDevice()` de cada vehículo seleccionado.
- `ttxVideo.startTalkback(dev)` / `startListen(dev,chn)` / `startBroadcast(devices)` devuelven: `0` OK, `2` sin micrófono ("On your computer does not have a microphone..."), `3` -> diálogo `LocationManagement/talkbacktip.html` ("Por favor active el micrófono FLASH plug"), `4` iniciando asíncrono, `-1` reproductor no cargado ("El complemento de video no está abierto..."). Intercom y difusión devuelven 4 (asíncrono).
- Escucha de "todo el vehículo" usa canal `-1`; el nombre mostrado añade `(Mike)` o `(<nombre canal>|CH<n+1>)`.
- Mensajes del motor -> UI (`onTalkbackMsg`): `startRecive/uploadRecive/loadRecive/startTalk/reciveStreamStop/reciveNetError` = "Cargando"; `playRecive` = "Hablando"; `stopTalk` = parar; `talkFinish` = reset; `plugMicrophone` -> aviso sin micrófono y reset; `connectInterrupt` -> "Interrupción de conexión" y reset; `isTalking` -> parar + "La otra persona está en una llamada de intercomunicador ..."; `showDownLoadDialog` -> descarga de `/product/CMSV6PcmTool/CMSV6PcmTool.exe`; `showDownLoadDialogByThirdPartDevelop` -> diálogo confirmar/no. Escucha (`onListenMsg`): `startListen`, `stopListen`, `listenNetError`/`loadListen`/`listenStreamNotFound`/`listenStreamStop` = "Cargando", `playListen` = "Escuchando". Difusión: `broadcasting`, `stopBroadcast` (reset), `requireBroadcast`.
- Vigilancia cada 300 ms (`checkTalkback`): si no hay audio tras 5 s y 5 min desde el inicio reinicia el intercom; con audio, cada 1 s compara `getTalkbackPlayTime()`; si el buffer >= 1 s durante 1,5 s recorta `setTalkbackPlayTime(buffer - 0.5)`. Cierre automático por inactividad: cookie `Speak` (min, defecto 5).
- Condiciones de menú para intercom/escucha/difusión desde árbol (de `dispatchToolNew.js:2245-2290`, reutilizadas): visibilidad `vehicle.isOnline && paneInfo && roleCls.is{Talkback|Monitor|VideoBroadcast}Support && vehicle.is{Talkback|Monitor}Support && dispositivo.isOnline && dispositivo.getUseStatus && vehicle.channels.length>0` (+ `!isDispactherTerminal` para difusión).
- Requisito del navegador: `intercomChecker` hoy siempre devuelve true en http/https (el chequeo de Chrome está comentado).

### 5.3 Endpoints de audio
No hay `*.action`: todo es streaming (ver 3.6). Para la difusión el motor usa `startBroadcast(supportDevices)` (mismo canal `/3/1` hacia varios `DevIDNO`).

---

## 6. Captura frontal, tabla "Archivos Media" y visor

### 6.1 Tabla "Archivos Media" (`#mediaFilesTable`, pestaña inferior `#gps-mediaFiles`, visible si priv 625)
Pestaña con título "Archivos Media" (`monitor_mediaFiles`) que parpadea (`ttx-subtip`) cuando llegan archivos con la pestaña oculta. Toolbar: "Limpiar" (vacía la tabla), "Ver" (abre diálogo "Lista de información de medios", 880x650, `LocationManagement/vehicleMediaFiles.html`), "Alarm Linkage Snap Pop-up" (`alarm_linkage_image_dialog`, diálogo 360x500 `alarmShield.html?type=99`).
Columnas (flexigrid, sin paginación, 1 fila seleccionable, límite **100 filas** de capturas locales): Operador | Placa (o "Nombre" si policial; ordenable) | Tipo de archivo (1 "Fotos", 2 "Video", 5 "Frecuencia de Audio") | Canal | Tiempo de recepción | Hora del archivo | Estado ("Cargando ..." mientras `status==1`) | Tipo de Alarma (nombre de alarma o "Alarm"/"Normal") | Tamaño (MB, `len/1024/1024` 2 decimales) | Ubicación del archivo (1 "Dispositivo terminal", 2 "Servidor de almacenamiento", 4 "DownloadServer", 5 "Servidor de puerta de enlace") | Ruta del archivo.
Operador: mientras captura: iconos deshabilitados; luego "Descargar" (`downloadMediaFile(id)`), "Reproducción" (`videoFileReplay`, solo `isMedia` y URL no FTP) o "Ver" (`popImageIfrme`, solo si `srcType != 5`).

### 6.2 Captura frontal `beforeImageCapture(channelIndex, vehiIdno)`
Origen: menú de vehículo/canal "Capturar Frente" o menú de ventana de video ("Capturar Frente" = `ttxMapClickmenuitem(idno,'capture',chn)`). Reglas y avisos:
1. `requestCount` por `vehiIdno*canal` > 2 -> "¡El canal es para capturar, hacer más capturas más tarde!" (máx. 3 simultáneas).
2. `vehicle.use != 0` -> "El terminal está en condición anormal"; canal -1 = todo el equipo (usa canal 0 y dispositivo de video); si no, dispositivo del canal (video o GPS) y canal habilitado ("El dispositivo de canal actual está deshabilitado"); `device.useStatus==1` -> "El dispositivo está deshabilitado".
3. Solo si `device.isOnline()`: añade fila local `{id, time, vehiIdno, devIdno, channel, channelIndex, status:1, srcType:1, abbr}` y lanza la captura.
4. Captura: `GET {storage}/3/5?Type=1&DevIDNO=<dev>&Chn=<canal>&jsession=<>` (timeout 60 s). Éxito (`result==0`): respuesta `{result, FILESTIME(epoch s), FPATH, FOFFSET, FLENGTH}` -> fila "Correcto", ruta `FPATH`, tamaño `FLENGTH`, tiempo `FILESTIME`, ubicación "Servidor de almacenamiento"; si "autoPopImage" (defecto 1) abre visor. `result!=0` -> "Failure" (`capture_fail`). Timeout -> "Failure" y el par `vehi*canal` se marca fallido 90 s: nuevas capturas del mismo par fallan de inmediato sin llamar al servidor.
Cada petición pide antes `GET StandardLoginAction_getGateStoServer.action` (se reconsulta en cada captura).

### 6.3 Llegada de archivos por alarma/descarga (tiempo real)
Vienen del flujo de alarmas (`monitorAlarm_cheetah.js:4905-5040`), no de este módulo: `armType==130` (descarga de video/imagen completada; `monitorMedia.doAddMediaFile`), `armType==129` (imagen de alarma vinculada; `autoAlarmLinkageImageUpload`, respeta `alarmShield` tipo 99 y abre visor), `armType==113 && armIinfo==40` (imagen proactiva 808; código tras un `return` -> inactivo), `armType==113` con `armIinfo 19/62/64/65/67/53/59` y `armType==329` -> tabla "Eventos del Sistema". Campos usados por `doAddMediaFile`: `vehiIdno, idno, time, srcType(1 foto/2 video/3 audio), baseAlarm, chn, recType(1 alarma/2 normal), pk, size, loc, src, res(segundos), bgTime, svr, server("ip1|ip2|ip3|lan:puerto")`. Se agrupan en lotes de 10 filas cada 50 ms. Para video: `fileTime = bgTime - (bgTime+res)`; `beg/end` en segundos del día.

### 6.4 Descargas y reproducción
- Imagen capturada: `{storage}/3/5?Type=3&DevIDNO=&FLENGTH=<len>&FOFFSET=<offset>&FPATH=<ruta>&MTYPE=1&jsession=&SAVENAME=<placa>_<canal>_<aaaammddhhmmss>.jpg` (Firefox/Safari: nombre con `devIdno` en vez de placa).
- Archivo del gateway (`loc==5`): igual pero contra `{gateway}/3/5`.
- Archivo de video/imagen en otro servidor: si el registro trae `server` ("ip1|ip2|ip3|lan:puerto") se usa directo; si no `POST /report/StandardVideoTrackAction_queryDownloadServer.action` con `json={did,loc,ftp}` (`did` = devIdno si `loc==1`, si no placa) -> `json.server.{clientIp,lanip,clientIp2,clientIp3,clientPort}`; luego `http://<ip>:<puerto>/3/5?DownType=3&DevIDNO=<dev|placa>&FLENGTH=<len>&FOFFSET=<off>&MTYPE=1&FPATH=<ruta>&jsession=&SAVENAME=<placa>-<archivo>` (`.picfile` -> `.jpg`; se extrae `offset` del sufijo `-off-len`). Mientras busca: "¡Consultando la dirección de descarga!". `baseAlarm 146/147` tienen ruta propia (`/StandardReportMediaAction_reOffsetImg.action?filePath=<doble encodeURI>&fileOffset=0&fileSize=<len>`) y no se descargan por `/3/5`.
- Reproducir video descargado: diálogo `video_query` ("Reproducir") 640x520 `LocationManagement/videoReplay.html?index=<id>`; si la ruta empieza por `http` -> `open/hls/httpVideoPlayer.html?index=`. `videoReplay.js` pide `POST /report/StandardVideoTrackAction_queryReplayServer.action {did,loc,ftp}` y reproduce `http://<ip>:<puerto>/3/5?DownType=5&DevIDNO=&FILELOC=<loc>&FILESVR=<svr>&FILECHN=<chn>&FILEBEG=<beg>&FILEEND=<end>&PLAYIFRM=0&PLAYCHN=<n>&PLAYFILE=<ruta>&PLAYBEG=<ms>&PLAYEND=0&host=<host>&jsession=` con `ttxVideo.startVideoReplay(title,url)`.

### 6.5 Visor `captureImage.html` (diálogo "Imagen" 600x470)
Imagen (anima a 500x230) con título: Placa/Nombre, `Chn:`, `Hora:`, y en rojo "Tipo de Alarma:" si `recType==1 && pk`. Casilla "Después de la captura exitosa, aparece el cuadro de bomba automática" (`autoPopImage`, persiste en `monitorMedia.autoPopImage`). Botones "Imagen Previa"/"Imagen siguiente" (recorren filas de la tabla; mensajes "Has llegado a la 1ra Pagina!" / "Has a la Ultima Pagina!") y, si no es policial, "Guardar" con: combo "Notas" (`remark`, máx 30 car., historial de 15 en localStorage `remarks_<accountId>`) y combo "Opciones de alarma" (`violation`, por defecto "No modificar el tipo de alarma"). Para capturas de alarma vinculada se ocultan notas/guardar. Las imágenes de gateway (`GWMEDIA` en la ruta) se piden a `{gateway}/3/5`. Policial: sin notas ni columna de canal si el equipo es de persona.
Guardado: `POST /StandardReportMediaAction_updateMediaRemark.action` (JSON `{vehiId, mediaType:0, channel, fileType, fileLocation, fileTimeI(epoch s de bgTime), fileSize, remark, violation}`); exige remark o violation ("Seleccione el tipo de alarma o complete los comentarios"); éxito `result==0 && isOk` -> "Guardado Exitosamente!" y actualiza `recType/baseAlarm`; si no "Guardar fallo!". **Escritura; no ejecutada.**

### 6.6 Diálogo "Lista de información de medios" (`vehicleMediaFiles`)
Consulta paginada (8 por página) con filtros: Tipo de media (1 foto, 5 audio, 2 video), rango de fecha, vehículos (`*`=todos hasta 200), tipo de alarma (árbol), "atype" (1 solo alarma, 2 todo). Endpoints GET: `/StandardReportMediaAction_photoList.action?noPosition=1&begintime=&endtime=&filetype=<atype>&toMap=<2 si chino, 1 si no>`, `..._audioList.action?...`, `..._videoList.action?...` más `&selCompanyId=&vehicleType=`; cuerpo `{vehiIdnos, vehiIds, alarmType}`; paginación `currentPage/pageRecords`; respuesta `json.infos[]`. Sin resultados: "No hay mensaje" (`noMsg`).

### 6.7 Tabla "Eventos del Sistema" (`#serverEventTable`, pestaña `#gps-system`)
Columnas: Placa/Nombre (ordenable) | Tiempo | Tipo | Estado | Otra Info. Botón "Limpiar". Mantiene máx. **100** filas. Recibe: (a) comandos enviados desde la UI (estado "Enviando" -> "Enviado Exitosamente"/"Envio Fallo", `data={id: vid+timestamp, vehiIdno, status, statusInt, type, other, time}`), (b) eventos del servidor (tareas offline `armType==113/armIinfo==19`, progreso de actualización `armIinfo==53` con textos `alarm_name_113_53_status_1..11`, caras `62/64/65/67`, `59`, `329`). Los comandos con `statusInt==1` quedan en `mapServerEvent`; al cerrar el diálogo de control (`closeMediaWindow`) los pendientes se marcan "Envio Fallo" con hora actual.

### 6.8 Notas para el clon (captura/medios)
Tres rutas de archivo distintas: storage (`loc==2`), gateway (`loc==5`, ruta con `GWMEDIA`), servidor de descarga (`loc==4`), dispositivo (`loc==1`, requiere `queryDownloadServer`). Los ids de fila locales son `$('#mediaFilesTable tr').length` (frágiles: usar UUID). El tope de 3 capturas/canal y el bloqueo de 90 s tras timeout son reglas de UX que conviene conservar. `FILESTIME` es epoch en segundos; las horas mostradas son locales del navegador (`dateFormat2TimeString`).

---

## 7. Comandos al dispositivo (catálogo completo de lo observado)

### 7.1 Resumen de endpoints C++ usados desde Location
| Endpoint | Servidor | Método | Parámetros query | Cuerpo | Origen |
|---|---|---|---|---|---|
| `2/5` | user | POST | (ninguno en query; `jsession` va en el cuerpo) | `{DevIDNO, Text(encodeURIComponent), vehiIdnos, Param?, Flag, jsession}` | TTS (`issuedInformation.js`) |
| `2/7` | user | GET | `DevIDNO, CtrlType, Usr, Pwd, jsession` | — | control de vehículo, "Limpiar Alarma", botón de herramienta |
| `2/9` | gateway | POST | `DevIDNO, Chn, Command, Speed, Param, jsession` | — | PTZ |
| `2/15` | user | GET | `DevIDNO, Start=1, Type=1, Distance=0, Time, jsession` | — | intervalo de reporte GPS |
| `2/50` | gateway | POST | `DevIDNO, Chn, Exposure, Brightness, Constract, Hue, Saturate, jsession` | — | color de video |
| `2/74` | user | GET (roll call) / POST (parámetros) | `Command, DevIDNO, jsession[, toMap=1]` | parámetros (set) | ver 7.5-7.6 |
| `2/112` | gateway | POST | `DevIDNO, Guid, AlarmCode, jsession` | — | "subir adjunto" de alarma (`safety_upload_attachment`, `dialog_safety_upload_attachment`); éxito: "Enviar comando exitoso" |
| `2/124` | user | POST | `jsession` | `datas` del formulario de tratamiento (`LIST[], HandleFlag, TtsFlag, HandleInfo, HandleWay, Result, Types="<TtsFlag>|<HandleWay>|<Result>|<sign>|<falsePositiveReason>", AccountID, HmHandle`) | tratamiento/ack de alarma (otra sección) |
| `3/5` | storage / gateway / servidor de descarga | GET | ver sección 6 | — | media |
Respuesta común de comando: JSON `{result:<int>[,cmsserver:1]}`.

### 7.2 Control de vehículo (`vehicleControl.html`, `GET {user}/2/7`)
Diálogo `vehicle_remote_control` ("Comando de control descendente"), 450x420, modal. Se abre desde los menús `vehicle_control` y `vehicle_remote_control` (priv 659) con `vehicleControlType=1` (control) o `2` (comandos de grabación).
Campos: "Tipo de Dispositivo" (solo si el vehículo tiene 2 dispositivos: "Dispositivo GPS"/"Dispositivo de video"), "Tipo de Control" (combo "Sel tipo de Control"), "Otro" (canales CH1..CHn para 9/10, o "Disco 1/Disco 2" para 14), "Nombre de usuario" (40; se rellena con `parent.account` y se bloquea) y "Contraseña" (40; obligatoria: "Contraseña no puede estar vacia!"), nota: "Porfavor volver a ingresar Usuario & Contrasena antes de Emitir instruccion". Botones "Enviar" / "Cerrar".
Opciones por dispositivo (`getControlItems`):
| id (`CtrlType`) | Etiqueta ES | Condición |
|---|---|---|
| 1 | Combustible Desconectado | `isOilControlSupport` (bit1) |
| 2 | Combustible Conectado | idem |
| 3 | Apagar Poder | `isElecControlSupport` (bit2) |
| 4 | Encender Poder | idem |
| 5 | Reiniciar | fabricante EST, o no-808 con `vehicleControlType!=2` |
| 6 | Restaurar Config. de Fabrica | no-EST, no-808, tipo 1 |
| 7 | Dormir | EST |
| 8 | Despertar | EST |
| 9 | Abrir Grabacion (EST: "Grabación") | EST+video, o no-808 tipo 2 ("Grabación") |
| 10 | Detener Grabacion ("Detener la grabación de video") | idem |
| 14 | Formateando Disco | no-EST, no-808, tipo 1, video y `isFormattingHardDisk` (fabricante TL) |
| 15 | Limpiar Kilometraje | no-EST, no-808, tipo 1 |
| 18 | Limpiar Alarma | no-EST, no-808, tipo 1 |
| 20 | Begin Recording Sound | no-EST, no-808, tipo 2 |
| 21 | Detener el sonido de grabación | no-EST, no-808, tipo 2 |
Codificación de `CtrlType`: para 9/10 `CtrlType = (suma de índices de canal marcados << 16) + id` (la suma, no una máscara de bits: con CH1 y CH2 = 0+1=1; error de diseño a replicar solo si se quiere compatibilidad); para 14 `CtrlType = (disco(0|1) << 16) + 14`; el resto `CtrlType = id`.
Seguridad: `Usr` = cuenta; `Pwd = hex_md5(contraseña)`; no se almacena. Envío: `GET {user}/2/7?DevIDNO=<dev>&CtrlType=&Usr=&Pwd=<md5>&jsession=`. Resultado: `0` -> "Enviado Exitosamente"; `1` -> "El dispositivo no está en línea"; otros -> `showDialogErrorMessage` (si `vehicleControlType!=2`) o "Envio Fallo". Se registra una fila en "Eventos del Sistema" (tipo = nombre de la opción, "other" = canales/disco) y se cancela con `abort()` el envío anterior pendiente. Si no hay dispositivo en uso: "El dispositivo está deshabilitado".
`device.getIdno()`: dispositivo único; con 2 dispositivos el radio elige video o GPS (`getGpsDevice(true)`).
API pública equivalente: `StandardApiAction_vehicleControlOthers.action` (`DevIDNO, CtrlType, Usr, Pwd`).

### 7.3 "Limpiar Alarma" (`alarm_clear`, `monitorTreeMenu.alarmClear`)
Mismo `GET 2/7` con `CtrlType=18` (el `account` actual, `Pwd=''` vacío). Registra evento "Limpiar Alarma". Condición del ítem: aparece en la familia `isXinTianDi` (rol).

### 7.4 Intervalo de reporte GPS (`gpsReportInterval.html`, 450x150)
Menú `gps_report_interval` (priv 659). Campo "Intervalo de Informe" (4 dígitos, nota "(0-3600 segundos,0 Significa no GPS)"), botones "Guardar"/"Cerrar". Validación: vacío o fuera de 0..3600 -> "Rango de Intervalo debe ser entre 0-3600!". Envío: `GET {user}/2/15?DevIDNO=<GPS dev>&Start=1&Type=1&Distance=0&Time=<s>&jsession=` (dispositivo = `getGpsDevice(true)`). Evento: tipo "Config Interavlo de Informe GPS", other "Set Intervalo de GPS en {s} seconds"; estados "Configurado Exitosamente"/"Fallo en Configuracion!" (`setGpsReportIntervalSuccess`, result 0/1/otros como en 7.2).
API pública: `StandardApiAction_vehicleControlGPSReport.action` (`DevIDNO, Time`).

### 7.5 TTS / "Enviar Mensajes" (`issuedInformation.html`, 880x650)
Menú `issued_info` / `_video` / `_gps` (priv 656) y también "Entrega de mensaje de texto" (`textMessageDelivery`) y emergencias (`type=emergency`, texto fijo `W.sendContent`, sin guardado). Elementos: árbol de vehículos con búsqueda y multi-selección (solo vehículos que soportan TTS, `getSupportTTSVehicle`; en grupos "colaborativos" `vehiTeamId==-2` solo los del grupo), checkboxes "Tipo de mensaje:" con "Sel TODOS" ("Urgencia" valor `1`, "Pantalla de terminal" `100`, "TTS" `1000`, "Pantalla de visualización" `10000`), caja "Mensaje de Llenado" (máx. 1023 caracteres, caracteres especiales limpiados; nota de UI "(No mas de 240 caracteres...)" contradice el límite de 1023 del código), botón "Usar Mensaje Corregido" (lista de frases fijas), "Agregar Nuevo Mensaje Corregido", casilla "Guardar Mensajes Corregidos mientras envia", si `isManageLine`: "Enviar a Pasajeros" (`Param` 0/1), tabla "Lista de Enviados" (Placa | Tiempo | Estado | Contenido), nota "Nota: solo se pueden enviar dispositivos en línea!", botón "Enviar".
Cálculo de `Flag`: suma de `parseInt(valor,2)` de los marcados = 1 (urgencia) + 4 (pantalla) + 8 (TTS) + 16 (publicidad); **si es 0 -> `32768`**.
Validaciones: sin vehículos -> "Porfavor seleccionar vehiculo!"; vacío -> "Mensaje Vacio!"; >1023 -> "Mensaje no puede exceder 240 caracteres!".
Envío (uno por vehículo, en cola, 70 s de espera máxima por mensaje): dispositivo = el indicado o el primero en línea con TTS (bit3). `POST {user}/2/5` cuerpo JSON `{DevIDNO, Text: encodeURIComponent(texto con " escapadas y sin saltos de línea), vehiIdnos: <placa>, Param?, Flag, jsession}`. Resultado `0` -> "Enviado Exitosamente"; otro -> mensaje de `getServerErrorMessage` si `cmsserver==1`, si no "Envio Fallo"; dispositivo ausente/offline -> "Envio Fallo". 
Frases fijas: `GET StandardTTSAction_getLastMsg.action` (lista), `POST StandardTTSAction_addFixedTtsInfo.action` JSON `{content: encodeURIComponent(texto)}` (respuesta `infos`=id nuevo o vacío -> "commonWordsExists"), `GET StandardTTSAction_delFixedTtsInfo.action?ttsId=<id>`.
API pública: `StandardApiAction_vehicleTTS.action` (`DevIDNO, Text, Flag` def 4).
En el panel de alarma (otra sección) los mismos bits (`msg1/msg100/msg1000/msg10000`) forman `TtsFlag` y la acción "Enviar" (`sendMsg`) usa `sign = 1<<0`; Tratar = `1<<1`, Informe = `1<<2`, Reportar de nuevo = `1<<4`, Limpiar alarma = `1<<3`.

### 7.6 Parámetros por `POST {user}/2/74` y "Pasar lista" (roll call)
- `Command=33028` (leer parámetros del dispositivo; **envía comando al terminal**): `POST {user}/2/74?Command=33028&DevIDNO=<dev>&jsession=` (905 añade `toMap=1`). Respuesta `{result:0, ...parámetros}`; ver 9.
- `Command=33027` (escribir parámetros): `POST {user}/2/74?Command=33027&DevIDNO=<dev>&jsession=` con cuerpo `vehi_data` (ver 9). Tras éxito (808) `GET /receive_notice/8?changeType=<vid>&param=<velocidad máx. (clave 85)>&isWeb=1` (aviso interno). `result==45` -> "El dispositivo no admite esta característica".
- `Command=33281` (**"Lista de vehículos"** / `dovehicleRollCall`, menús `vehicle_Roll_call[_video|_gps]`, priv 651): `GET {user}/2/74?Command=33281&DevIDNO=<dev>&jsession=` (previo `getGateStoServer`); evento "Lista de vehículos"; mismos manejos de `result` 0/1/otros que 7.2. Después llama `addVehicleByTree(vehiIdno)`.
- Otros comandos que abren diálogos externos no mirrorados (ver 7.8).

### 7.7 Otros comandos de cola/espera y límites
Todos serializan: se aborta (`abort()`) el envío anterior de la misma ventana y se muestra `$.myajax.showLoading(true,"Enviando")` y `disableForm(true)`. Timeouts: 60 s por XHR; la cola de TTS/parámetros considera fallo a los 70 s.

### 7.8 Catálogo completo del menú contextual de vehículo (comandos y ajustes)
Fuente: `monitorTreeMenu.loadVehicleItems` + `vehicleMenuClick`. La columna "condición" es la guarda `if` más cercana (aproximada; el gating real también depende de `singleDeviceMenuItemShow/doubleDeviceMenuItemShow/vehicleMenuItemShow`). Los sufijos `_video`/`_gps` son la versión por dispositivo cuando el vehículo tiene dos. Los diálogos mencionados son páginas HTML del servidor no mirroreadas, salvo las listadas en 0.


### 7.9 Catálogo de ítems del menú contextual de vehículo

(Etiquetas ES reales; "(sin traducción)" = clave ausente en `lang_es.js` y `lang_en.js`.)

| id de menú | Etiqueta ES | Condición de visibilidad (permiso/rol, aprox.) | Handler al hacer clic |
|---|---|---|---|
| `preview_all_start` | Vista previa de todos los videos | `isVideoSupport()` | — |
| `preview_all_stop` | Detener todos los videos | `isVideoSupport()` | — |
| `talkback_mic_start` | Talkback | `isTalkbackSupport()` | — |
| `talkback_mic_stop` | Stop Talkback | `isTalkbackSupport()` | — |
| `monitor_mic_start` | Monitor | `isMonitorSupport()` | — |
| `monitor_mic_stop` | Stop Monitor | `isMonitorSupport()` | — |
| `broadcast_mic_start` | Iniciar + Transmisión | `isVideoBroadcastSupport()` | — |
| `broadcast_mic_stop` | Parar + Transmisión | `isVideoBroadcastSupport()` | — |
| `issued_info` | Enviar Mensajes | `isTTSSupport()` | — |
| `issued_info_video` | Enviar Mensajes | `isTTSSupport()` | — |
| `issued_info_gps` | Enviar Mensajes | `isTTSSupport()` | — |
| `image_capture` | Capturar Frente | `isCaptureSupport()` | — |
| `vehicle_control` | Comando de control descendente | `isVehicleControlSupport()` | — |
| `3G_count` | Estadística de tráfico de red | `is3GConfigSupport()` | — |
| `status_info` | (sin traducción) status_info | `parent.isPoliceStyle` | — |
| `device_info` | Info Dispositivo | `isDevInfoSupport()` | — |
| `device_info_video` | Info Dispositivo | `isDevInfoSupport()` | — |
| `device_info_gps` | Info Dispositivo | `isDevInfoSupport()` | — |
| `online_upgrade` | Dispositivo UPG | `isDevUpgradeSupport()` | — |
| `offline_upgrade` | OFL UPG | `isDevUpgradeSupport()` | — |
| `offline_upgrade_video` | OFL UPG | `isDevUpgradeSupport()` | — |
| `online_upgrade_gps` | Dispositivo UPG | `isDevUpgradeSupport()` | — |
| `offline_upgrade_gps` | OFL UPG | `isDevUpgradeSupport()` | — |
| `issued_file` | Archivo emitido | `isDevUpgradeSupport()` | — |
| `issued_file_video` | Archivo emitido | `isDevUpgradeSupport()` | — |
| `issued_file_gps` | Archivo emitido | `isDevUpgradeSupport()` | — |
| `oil_config` | Configuración de aceite | `isOilConfigSupport()` | — |
| `muck_config` | Configuración del sensor de peso | `isOilConfigSupport()` | — |
| `param_config` | Configuracion de Parametros | `isParamConfigSupport()` | — |
| `param_config_video` | Configuracion de Parametros | `isParamConfigSupport()` | — |
| `param_config_gps` | Configuracion de Parametros | `isParamConfigSupport()` | — |
| `param_config_sb` | Configuración de seguridad activa | `isParamConfigSupport()` | — |
| `param_config_video_sb` | Configuración de seguridad activa | `isParamConfigSupport()` | — |
| `param_config_gps_sb` | Configuración de seguridad activa | `isParamConfigSupport()` | — |
| `param_config_code` | Configuracion de Parametros | `isParamConfigSupport()` | — |
| `param_config_code_video` | Configuracion de Parametros | `isParamConfigSupport()` | — |
| `param_config_code_gps` | Configuracion de Parametros | `isParamConfigSupport()` | — |
| `param_dataImport` | (sin traducción) import_trajectory_data | `isParamConfigSupport() && isZSYRoadList()` | — |
| `param_dataImport_video` | — | `isParamConfigSupport() && isZSYRoadList()` | — |
| `param_dataImport_gps` | — | `isParamConfigSupport() && isZSYRoadList()` | — |
| `tpms_info` | — | `isTpmsSupport()` | — |
| `tpms_info_video` | — | `isTpmsSupport()` | — |
| `tpms_info_gps` | — | `isTpmsSupport()` | — |
| `realtime_tracking` | Seguimiento de ubicación en tiempo real | `isVehicleInfoIssued()` | — |
| `set_video_resolution` | Establecer resolución de video en vivo | `isVehicleInfoIssued()` | — |
| `staff_info` | (sin traducción) Personnel_information | `isXinTianDi()` | — |
| `alarm_clear` | Limpiar Alarma | `isXinTianDi()` | — |
| `Snap_command` | Comando Snap | `isXinTianDi()` | — |
| `Recording_Command` | Comando de grabación | `isXinTianDi()` | — |
| `Store_multimedia_data_upload` | Almacenar carga de datos multimedia | `isXinTianDi()` | — |
| `Store_multimedia_data_index` | Almacenar índice de datos multimedia | `isXinTianDi()` | — |
| `Snap_command_video` | Comando Snap | `isXinTianDi()` | — |
| `Recording_Command_video` | Comando de grabación | `isXinTianDi()` | — |
| `Snap_command_gps` | Comando Snap | `isXinTianDi()` | — |
| `Recording_Command_gps` | Comando de grabación | `isXinTianDi()` | — |
| `Store_multimedia_data_index_gps` | Almacenar índice de datos multimedia | `isXinTianDi()` | — |
| `vehicle_alarm_confirm_normal` | (sin traducción) confirm_alarm | `!isPolice()` | — |
| `vehicle_Roll_call` | Lista de vehículos | `isParamConfigSupport()` | — |
| `vehicle_alarm_confirm` | (sin traducción) confirm_alarm | `isParamConfigSupport()` | — |
| `Information_Setting` | Configuración de información | `isParamConfigSupport()` | — |
| `phone_book` | Configurar la agenda telefónica | `isParamConfigSupport()` | — |
| `phone_callback` | Regresar Llamada | `isParamConfigSupport()` | — |
| `Location_tracking_settings` | Configuración de seguimiento de ubicación | `isParamConfigSupport()` | — |
| `data_downlink_transparent` | (sin traducción) data_downlink_transparent_transmission | `isParamConfigSupport()` | — |
| `Query_terminal_properties` | Propiedades de la terminal de consultas | `isParamConfigSupport()` | — |
| `Report_driver_identity_information` | Informar INFO de identidad del controlador | `isParamConfigSupport()` | — |
| `Query_terminal_audio_video_attributes` | Atributos de audio y video de la terminal de consultas | `isParamConfigSupport()` | — |
| `Download_of_driving_record_parameters` | Descarga de parámetros de registro de conducción | `isParamConfigSupport()` | — |
| `Multimedia_settings` | Configuración multimedia | `isParamConfigSupport()` | — |
| `Event_settings` | Configuración del evento | `isParamConfigSupport()` | — |
| `Questions_issued` | Preguntas emitidas | `isParamConfigSupport()` | — |
| `terminal_control` | Terminal de Control | `isVehicleControlSupport()` | — |
| `control_vehicle` | Control de Vehiculo | `isVehicleControlSupport()` | — |
| `textMessageDelivery` | Entrega de mensaje de texto | `isTTSSupport()` | — |
| `textMessageDelivery_video` | Entrega de mensaje de texto | `isTTSSupport()` | — |
| `textMessageDelivery_gps` | Entrega de mensaje de texto | `isTTSSupport()` | — |
| `vehicle_alarm_confirm_normal_video` | (sin traducción) confirm_alarm | `isTTSSupport()` | — |
| `vehicle_Roll_call_video` | Lista de vehículos | `isParamConfigSupport()` | — |
| `vehicle_alarm_confirm_video` | (sin traducción) confirm_alarm | `isParamConfigSupport()` | — |
| `Information_Setting_video` | Configuración de información | `isParamConfigSupport()` | — |
| `phone_book_video` | Configurar la agenda telefónica | `isParamConfigSupport()` | — |
| `phone_callback_video` | Regresar Llamada | `isParamConfigSupport()` | — |
| `Location_tracking_settings_video` | Configuración de seguimiento de ubicación | `isParamConfigSupport()` | — |
| `data_downlink_transparent_video` | (sin traducción) data_downlink_transparent_transmission | `isParamConfigSupport()` | — |
| `Query_terminal_properties_video` | Propiedades de la terminal de consultas | `isParamConfigSupport()` | — |
| `Report_driver_identity_information_video` | Informar INFO de identidad del controlador | `isParamConfigSupport()` | — |
| `Query_terminal_audio_video_attributes_video` | Atributos de audio y video de la terminal de consultas | `isParamConfigSupport()` | — |
| `Download_of_driving_record_parameters_video` | Descarga de parámetros de registro de conducción | `isParamConfigSupport()` | — |
| `Multimedia_settings_video` | Configuración multimedia | `isParamConfigSupport()` | — |
| `Event_settings_video` | Configuración del evento | `isParamConfigSupport()` | — |
| `Questions_issued_video` | Preguntas emitidas | `isParamConfigSupport()` | — |
| `terminal_control_video` | Terminal de Control | `isVehicleControlSupport()` | — |
| `control_vehicle_video` | Control de Vehiculo | `isVehicleControlSupport()` | — |
| `vehicle_alarm_confirm_normal_gps` | (sin traducción) confirm_alarm | `isVehicleControlSupport()` | — |
| `vehicle_Roll_call_gps` | Lista de vehículos | `isParamConfigSupport()` | — |
| `vehicle_alarm_confirm_gps` | (sin traducción) confirm_alarm | `isParamConfigSupport()` | — |
| `Information_Setting_gps` | Configuración de información | `isParamConfigSupport()` | — |
| `phone_book_gps` | Configurar la agenda telefónica | `isParamConfigSupport()` | — |
| `phone_callback_gps` | Regresar Llamada | `isParamConfigSupport()` | — |
| `Location_tracking_settings_gps` | Configuración de seguimiento de ubicación | `isParamConfigSupport()` | — |
| `data_downlink_transparent_gps` | (sin traducción) data_downlink_transparent_transmission | `isParamConfigSupport()` | — |
| `Query_terminal_properties_gps` | Propiedades de la terminal de consultas | `isParamConfigSupport()` | — |
| `Report_driver_identity_information_gps` | Informar INFO de identidad del controlador | `isParamConfigSupport()` | — |
| `Query_terminal_audio_video_attributes_gps` | Atributos de audio y video de la terminal de consultas | `isParamConfigSupport()` | — |
| `Download_of_driving_record_parameters_gps` | Descarga de parámetros de registro de conducción | `isParamConfigSupport()` | — |
| `Multimedia_settings_gps` | Configuración multimedia | `isParamConfigSupport()` | — |
| `Event_settings_gps` | Configuración del evento | `isParamConfigSupport()` | — |
| `Questions_issued_gps` | Preguntas emitidas | `isParamConfigSupport()` | — |
| `terminal_control_gps` | Terminal de Control | `isVehicleControlSupport()` | — |
| `control_vehicle_gps` | Control de Vehiculo | `isVehicleControlSupport()` | — |
| `Function_808` | Función 808 | `Function_808.length > 0 && gpsFunction_808.length > 0 && videoFunction_808.length > 0` | — |
| `Function_808_gps` | Función 808 | `Function_808.length > 0 && gpsFunction_808.length > 0 && videoFunction_808.length > 0` | — |
| `Function_808_video` | Función 808 | `Function_808.length > 0 && gpsFunction_808.length > 0 && videoFunction_808.length > 0` | — |
| `fence_area_settings` | Configuración regional | `Function_808.length > 0 && gpsFunction_808.length > 0 && videoFunction_808.length > 0` | — |
| `fence_line_settings` | Configuración de línea | `Function_808.length > 0 && gpsFunction_808.length > 0 && videoFunction_808.length > 0` | — |
| `fence_area_settings_gps` | Configuración regional | `Function_808.length > 0 && gpsFunction_808.length > 0 && videoFunction_808.length > 0` | — |
| `fence_line_settings_gps` | Configuración de línea | `Function_808.length > 0 && gpsFunction_808.length > 0 && videoFunction_808.length > 0` | — |
| `vehicle_Roll_call` | Lista de vehículos | `isParamConfigSupport()` | — |
| `Equipment_inspection` | Inspección del equipo | `isParamConfigSupport()` | — |
| `taxi_upward_config` | Paso de enlace ascendente | `isParamConfigSupport()` | — |
| `taxi_snap_command` | Comando Snap | `isParamConfigSupport()` | — |
| `taxi_center_fee` | (sin traducción) taxi_center_fee | `isParamConfigSupport()` | — |
| `taxi_edit_driver` | (sin traducción) taxi_edit_driver | `isParamConfigSupport()` | — |
| `taxi_check_face` | (sin traducción) taxi_check_face | `isParamConfigSupport()` | — |
| `taxi_blacklist_distribution` | (sin traducción) IC_card_blacklist_distribution | `isParamConfigSupport()` | — |
| `Central_alarm` | Centro de reconocimiento / descarte de alarma | `isAlarmHandle()` | — |
| `taxi_image_config` | Buscar imagen | `isParamConfigVehicleMedia()` | — |
| `taxi_audio_config` | Buscar audio | `isParamConfigVehicleMedia()` | — |
| `taxi_valuation` | (sin traducción) meter_control | `parent.myUserRole && isPermit(2050)` | — |
| `taxi_param_setting` | Configuración de parámetros | `isParamConfigSupport()` | — |
| `vehicle_Roll_call_video` | Lista de vehículos | `isParamConfigSupport()` | — |
| `Equipment_inspection_video` | Inspección del equipo | `isParamConfigSupport()` | — |
| `taxi_upward_config_video` | Paso de enlace ascendente | `isParamConfigSupport()` | — |
| `taxi_snap_command_video` | Comando Snap | `isParamConfigSupport()` | — |
| `taxi_center_fee_video` | (sin traducción) taxi_center_fee | `isParamConfigSupport()` | — |
| `taxi_edit_driver_video` | (sin traducción) taxi_edit_driver | `isParamConfigSupport()` | — |
| `taxi_check_face_video` | (sin traducción) taxi_check_face | `isParamConfigSupport()` | — |
| `taxi_blacklist_distribution_video` | (sin traducción) IC_card_blacklist_distribution | `isParamConfigSupport()` | — |
| `Central_alarm_video` | Centro de reconocimiento / descarte de alarma | `isAlarmHandle()` | — |
| `taxi_image_config_video` | Buscar imagen | `isParamConfigVehicleMedia()` | — |
| `taxi_audio_config_video` | Buscar audio | `isParamConfigVehicleMedia()` | — |
| `taxi_valuation_video` | (sin traducción) meter_control | `parent.myUserRole && isPermit(2050)` | — |
| `taxi_param_setting_video` | Configuración de parámetros | `isParamConfigSupport()` | — |
| `vehicle_Roll_call_gps` | Lista de vehículos | `isParamConfigSupport()` | — |
| `Equipment_inspection_gps` | Inspección del equipo | `isParamConfigSupport()` | — |
| `taxi_upward_config_gps` | Paso de enlace ascendente | `isParamConfigSupport()` | — |
| `taxi_snap_command_gps` | Comando Snap | `isParamConfigSupport()` | — |
| `taxi_center_fee_gps` | (sin traducción) taxi_center_fee | `isParamConfigSupport()` | — |
| `taxi_edit_driver_gps` | (sin traducción) taxi_edit_driver | `isParamConfigSupport()` | — |
| `taxi_check_face_gps` | (sin traducción) taxi_check_face | `isParamConfigSupport()` | — |
| `taxi_blacklist_distribution_gps` | (sin traducción) IC_card_blacklist_distribution | `isParamConfigSupport()` | — |
| `Central_alarm_gps` | Centro de reconocimiento / descarte de alarma | `isAlarmHandle()` | — |
| `taxi_image_config_gps` | Buscar imagen | `isParamConfigVehicleMedia()` | — |
| `taxi_audio_config_gps` | Buscar audio | `isParamConfigVehicleMedia()` | — |
| `taxi_valuation_gps` | (sin traducción) meter_control | `parent.myUserRole && isPermit(2050)` | — |
| `taxi_param_setting_gps` | Configuración de parámetros | `isParamConfigSupport()` | — |
| `Function_905` | función 905 | `Function_905.length > 0 && gpsFunction_905.length > 0 && videoFunction_905.length > 0` | — |
| `Function_905_gps` | función 905 | `Function_905.length > 0 && gpsFunction_905.length > 0 && videoFunction_905.length > 0` | — |
| `Function_905_video` | función 905 | `Function_905.length > 0 && gpsFunction_905.length > 0 && videoFunction_905.length > 0` | — |
| `muckTruck_control` | Terminal de Control | `Function_905.length > 0 && gpsFunction_905.length > 0 && videoFunction_905.length > 0` | — |
| `muckTruck_control_gps` | Terminal de Control | `Function_905.length > 0 && gpsFunction_905.length > 0 && videoFunction_905.length > 0` | — |
| `muckTruck_control_video` | Terminal de Control | `Function_905.length > 0 && gpsFunction_905.length > 0 && videoFunction_905.length > 0` | — |
| `muckTruck_management_certificate` | Configuración de certificado | `Function_905.length > 0 && gpsFunction_905.length > 0 && videoFunction_905.length > 0` | — |
| `muckTruck_setting` | Función Muck | `Function_905.length > 0 && gpsFunction_905.length > 0 && videoFunction_905.length > 0` | — |
| `videoDevice` | Dispositivo de video | `Function_905.length > 0 && gpsFunction_905.length > 0 && videoFunction_905.length > 0` | — |
| `GPSDevice` | Dispositivo GPS | `Function_905.length > 0 && gpsFunction_905.length > 0 && videoFunction_905.length > 0` | — |
| `run_stop` | Informe de interrupción | `isOpenRunStop() && !isPolice()` | — |
| `service_expiration` | Servicio caducado | `isOpenRunStop() && !isPolice()` | — |
| `vehi_registration_info` | (sin traducción) vehi_registration_info | `parent.lang.langType == 'zh' && isEnable809() && !isPolice()` | — |
| `reissue_vehi_info` | (sin traducción) reissue_vehi_info | `parent.lang.langType == 'zh' && isEnable809() && !isPolice()` | — |
| `reissue_vehi_alarm_info` | (sin traducción) reissue_vehi_alarm_info | `parent.lang.langType == 'zh' && isEnable809() && !isPolice()` | — |
| `report_vehi_position_info` | (sin traducción) report_vehi_position_info | `parent.lang.langType == 'zh' && isEnable809PositionData() && !isPolice()` | — |
| `business_menu_809` | (sin traducción) business_menu_809 | `business_menu_809.length > 0` | — |
| `vehi_status_0` | Normal | `business_menu_809.length > 0` | — |
| `vehi_status_1` | Reparar | `!isPolice()` | — |
| `vehi_status_2` | Inhabilitar | `!isPolice()` | — |
| `vehi_status_3` | Atrasos | `!isPolice()` | — |
| `set_usage_status` | (sin traducción) Set_usage_status | `!isPolice()` | — |
| `custom_menu1` | MENÚ PERSONALIZADO | `!isPolice()` | — |
| `custom_menu2` | MENÚ PERSONALIZADO | `!isPolice()` | — |
| `custom_menu3` | MENÚ PERSONALIZADO | `!isPolice()` | — |
| `custom_menu4` | MENÚ PERSONALIZADO | `!isPolice()` | — |
| `custom_menu5` | MENÚ PERSONALIZADO | `!isPolice()` | — |
| `custom_menu6` | MENÚ PERSONALIZADO | `!isPolice()` | — |
| `custom_menu7` | MENÚ PERSONALIZADO | `!isPolice()` | — |
| `custom_menu8` | MENÚ PERSONALIZADO | `!isPolice()` | — |
| `custom_menu9` | MENÚ PERSONALIZADO | `!isPolice()` | — |
| `custom_menu10` | MENÚ PERSONALIZADO | `!isPolice()` | — |
| `add_group` | (sin traducción) Add_temporary_group | `!isPolice()` | — |
| `remove_group` | (sin traducción) remove_temporary_grouping | `!isPolice()` | — |

### 7.10 Diálogos que abren esos ítems (catálogo; contenido interno NO analizado salvo lo indicado)

Todos son `$.dialog` lhgdialog (iframe) con el vehículo/dispositivo por query. Se listan para que el clon sepa qué pantallas existen; los campos y endpoints de cada una requieren pasada propia (ver Huecos).

| Handler | Diálogo (HTML en servidor) | Tamaño | Query |
|---|---|---|---|
| `vehicleMenuClick` | `LocationManagement/textMessageDelivery.html` | 900x646 | `?vehiIdno=` |
| `vehicleMenuClick` | `LocationManagement/UploadVehiRegisterInfoTip809.html` | 900x646 | `?vehiTeamId=` |
| `vehicleMenuClick` | `LocationManagement/ReissueVehiInfoTip809.html` | 900x646 | `?vehiTeamId=` |
| `vehicleMenuClick` | `LocationManagement/ReissueVehiAlarmInfoTip809.html` | 900x646 | `?vehiTeamId=` |
| `vehicleMenuClick` | `LocationManagement/ReportVehiPositionInfoTip809.html` | 900x646 | `?vehiTeamId=` |
| `doHeBeiVideoNeedleConfig` | `deviceSetting/heBei/videoNeedle.html` | 630x500 | `?jsession=` |
| `do808DataDownlinkTransparentSettings` | `LocationManagement/DataDownlinkTransparentSettings.html` | 500x450 | `?vehiIdno=` |
| `doChuanBiaoParamFace` | `deviceSetting/chuanBiao/identityDatabase.html` | 850x700 | `?jsession=` |
| `doChuanBiaoInspectionConfig` | `deviceSetting/chuanBiao/platform_inspection.html` | 630x300 | `?jsession=` |
| `taxiParamConfig` | `LocationManagement/deviceParamConfig_905_beijing.html` | 900x670 | `?vehiIdno=` |
| `taxiCenterFee` | `deviceSetting/taxi/taxi_center_fee.html` | 820x450 | `?devIdno=` |
| `taxiEditDriver` | `deviceSetting/taxi/taxi_edit_driver.html` | 820x600 | `?devIdno=` |
| `taxiCheckFace` | `deviceSetting/taxi/taxi_check_face.html` | 900x450 | `?devIdno=` |
| `muckTruckTerminalManagementCertificate` | `deviceSetting/muckTruck/management_certificate_muckTruck.html` | 900x646 | `?jsession=` |
| `doHeiLongJiangInspectionConfig` | `deviceSetting/subiao/platform_inspection_heiLongJiang.html` | 900x646 | `?jsession=` |
| `muckTruckTerminalManagementControl` | `deviceSetting/muckTruck/managementControl_muckTruck.html` | 900x686 | `?jsession=` |
| `muckTruckTerminalControlRuiMing` | `deviceSetting/muckTruck/terminalControl_muckTruck_ruiming.html` | 900x680 | `?jsession=` |
| `muckTruckTerminalControl` | `deviceSetting/muckTruck/terminalControl_muckTruck.html` | 900x680 | `?jsession=` |
| `doSelectLine` | `deviceSetting/areaOrLineSetting/setting.html` | 850x600 | `?jsession=` |
| `doSelectArea` | `deviceSetting/areaOrLineSetting/setting.html` | 850x600 | `?jsession=` |
| `runStop` | `OperationManagement/runStop/RunStopInfo.html` | 975x300 | `?type=add&vehiIdno=` |
| `issuedTeamInformation` | `LocationManagement/issuedTeamInformation.html` | 880x630 | `?teamId=` |
| `EquipmentInspection` | `LocationManagement/equipmentInspection.html` | 1000x600 | `?vehiTeamId=` |
| `do808StoreMultimediaDataIndex` | `LocationManagement/StoreMultimediaDataIndex.html` | 1080x670 | `?vehiTeamId=` |
| `taxiImageInformation` | `deviceSetting/driver/searchImage.html` | 870x830 | `?jsession=` |
| `taxiAudioInformation` | `deviceSetting/driver/searchAudio.html` | 850x730 | `?jsession=` |
| `taxiUpwardInformation` | `deviceSetting/driver/penetrate.html` | 850x600 | `?jsession=` |
| `taxiValuationInformation` | `LocationManagement/deviceParamConfigValuation/deviceParamConfig_905_Valuation.html` | 850x530 | `?jsession=` |
| `issuedInformation` | `LocationManagement/issuedInformation.html` | 880x650 | `?vehiTeamId=` |
| `offlineUpgrade` | `LocationManagement/upgrademation.html` | 720x350 | `?vehiIdno=` |
| `findTpmsInfo` | `LocationManagement/tpmsInfoFindNew2.html` | 680x540 | `?vehiIdno=` |
| `findTpmsInfo` | `LocationManagement/tpmsInfoFindNew.html` | 680x540 | `?vehiIdno=` |
| `wifiApplication` | `LocationManagement/wifiApplication.html` | 640x520 | `?vehiIdno=` |
| `oilConfig` | `LocationManagement/oilConfig.html` | — | `?jsession=` |
| `muckConfig` | `deviceSetting/weight/setting.html` | 650x600 | `?jsession=` |
| `waterConfig` | `deviceSetting/weight/waterConfig.html` | 650x400 | `?jsession=` |
| `deviceFlowConfig` | `LocationManagement/deviceFlowConfig.html` | 820x660 | `?vehiIdno=` |
| `findDeviceInfo` | `LocationManagement/deviceInfoFind.html` | 655x685 | `?vehiIdno=` |
| `doWifiDownloadTask` | `LocationManagement/wifiDownloadTask.html` | 800x520 | `?vehiIdno=` |
| `do808ParamConfig` | `LocationManagement/deviceParamConfig_905.html` | 900x670 | `?vehiIdno=` |
| `do808ParamConfig` | `LocationManagement/deviceParamConfig.html` | 900x670 | `?vehiIdno=` |
| `do808ParamConfigOften` | `LocationManagement/deviceParamConfigOften.html` | 800x800 | `?vehiIdno=` |
| `do808SetStatusAmount` | `LocationManagement/SetStatusAmount.html` | 700x570 | `?vehiIdno=` |
| `do808TerminalAudioVideoProperties` | `LocationManagement/TerminaAudioVideoProperties.html` | 650x730 | `?vehiIdno=` |
| `do808QueryTerminalProperties` | `LocationManagement/QueryTerminaProperties.html` | 650x730 | `?vehiIdno=` |
| `doSettingInformation2003` | `LocationManagement/SettingInformation2003.html` | 700x620 | `?vehiIdno=` |
| `doSettingInformation2012` | `LocationManagement/SettingInformation2012.html` | 700x660 | `?vehiIdno=` |
| `doReportDriverInformation` | `LocationManagement/ReportDriverInformation.html` | 485x320 | `?vehiIdno=` |
| `do808ControlVehicle` | `LocationManagement/ControlVehicle.html` | 585x280 | `?vehiIdno=` |
| `do905EventSettings` | `LocationManagement/EventSettings.html` | 700x545 | `?vehiIdno=` |
| `doPhoneBookSettings` | `LocationManagement/PhoneBookSettings.html` | 900x550 | `?vehiIdno=` |
| `do808LocationTrackingSettings` | `LocationManagement/LocationTrackingSetting.html` | 600x450 | `?vehiIdno=` |
| `do905QuestionsIssued` | `LocationManagement/QuestionsIssued.html` | 700x620 | `?vehiIdno=` |
| `do808SnapCommand` | `LocationManagement/SnapCommand.html` | 760x610 | `?vehiIdno=` |
| `do808RecordingCommand` | `LocationManagement/RecordingCommand.html` | 600x510 | `?vehiIdno=` |
| `do808StoreMultimediaDataUpload` | `LocationManagement/StoreMultimediaDataUpload.html` | 600x535 | `?vehiIdno=` |
| `do808SingleStorageMultimediaDataUpload` | `LocationManagement/SingleStorageMultimediaDataUpload.html` | 520x430 | `?vehiIdno=` |
| `do905CentralAlarm` | `LocationManagement/CentralAlarm.html` | 450x100 | `?vehiIdno=` |
| `do808TerminalControl` | `LocationManagement/terminalControl_905.html` | 900x646 | `?vehiIdno=` |
| `do808TerminalControl` | `LocationManagement/terminalControl.html` | 900x646 | `?vehiIdno=` |
| `do808InformationSetting` | `LocationManagement/InformationSetting.html` | 800x591 | `?vehiIdno=` |
| `doSuBiaoParamConfig` | `deviceSetting/subiao/setting.html` | 900x630 | `?jsession=` |
| `doSuBiaoParamConfig` | `deviceSetting/subiao/setting_guobiao.html` | 900x630 | `?jsession=` |
| `doIssuedAlarm` | `deviceSetting/beijing/alarmIssued.html` | 600x600 | `?jsession=` |
| `doSuBiaoParamFace` | `deviceSetting/driver/identityDatabase.html` | 850x700 | `?jsession=` |
| `doSuBiaoParamStatus` | `deviceSetting/subiao/deviceInfo_shubiao.html` | 530x370 | `?jsession=` |
| `doTtxParamConfig` | `LocationManagement/deviceParamConfigTtx.html` | 700x615 | `?vehiIdno=` |
| `is34FactoryTypeParamConfig` | `deviceSetting/34/setting.html` | 490x405 | `?DevIDNO=` |
| `is41FactoryTypeParamConfig` | `deviceSetting/41/setting.html` | 900x450 | `?devIdno=` |
| `is44FactoryTypeParamConfig` | `deviceSetting/44/setting.html` | 628x315 | `?devIdno=` |
| `is66FactoryTypeParamConfig` | `deviceSetting/66/setting.html` | 628x315 | `?DevIDNO=` |
| `doDataImportConfig` | `LocationManagement/dataImport.html` | 600x245 | `?devIdno=` |
| `doTtxParamConfigNew` | `deviceSetting/35/setting.html` | 500x327 | `?DevIDNO=` |
| `doRearviewMirrorParamConfig` | `deviceSetting/43/setting.html` | 490x200 | `?devIdno=` |
| `do808PhoneCallback` | `LocationManagement/phoneCallback.html` | 600x350 | `?vehiIdno=` |
| `icCardBlacklistDistribution` | `LocationManagement/blacklistDistribution.html` | 600x600 | `?vehiIdno=` |
| `dovehicleAlarmConfirm` | `LocationManagement/alarmConfirmSetting.html` | 600x500 | `?vehiIdno=` |
| `findVehicleStaffInfo` | `xtdManagement/VehicleStaffInfo.html` | 800x370 | `?vehiId=` |
| `issuedVehicleInfo` | `LocationManagement/vehicleInfoApplication.html` | 510x405 | `?vehiIdno=` |

Analizados a fondo en este archivo: `vehicleControl` (7.2), `gpsReportInterval` (7.4), `issuedInformation` (7.5), `deviceParamConfig` y `deviceParamConfig_905` (sección 9), `captureImage` (6.5), `vehicleMediaFiles` (6.6), `videoReplay` (6.4), `alarmShield` (6.1/6.6), `siteInfo` (3.7).

Alarma: `alarmShield.html?type=99` (diálogo "Alarm Linkage Snap Pop-up", 360x500): árbol de tipos de alarma (checkbox multinivel, `AlarmMaskLinkage`) y `POST StandardPositionAction_saveAlarmShield.action?type=99` con `{armString: "<ids,separados>"}` (tipo 1 = bloqueo de alarmas IA, 2 = apertura de popup de alarma, 99 = captura por vinculación de alarma, otro = blindaje general); tras guardar `alarmClassNew.initAlarmShield()`. Los ids marcados se expanden con `+1`, `+40` y `+50` (inicio/fin/variantes) al precargar. **Escritura; no ejecutada.**

---

## 8. Intercomunicador de despacho por grupos (`dispatchToolNew.js`, "Cluster intercom")

### 8.1 Propósito
Consola PTT para el usuario **despachador** (`rootElement.myUserRole.isDispatcher()` = `isDispatcher_ && isPolice_`, y no IE). Gestiona grupos de intercom (PTT) de terminales: entrar/salir de grupos, llamada de grupo, chat de texto, grupos temporales, forzar entrada/salida de miembros y atajos a video/escucha del miembro. **No es el envío de comandos de parámetros**; los "comandos de despacho" de verdad (`RequestTts`, `requestTalk`, `switchGroup`, ...) viajan por el protocolo propietario de `Cmsv6Ptt` (en `cmsv6player.min.js`).

### 8.2 Elementos UI (Location.html:1438, panel `.intercom-div`)
- Disparo: botón `group-intercom` (V9) -> `dispatchTool.showPanel()` (hace `readGroup()` y muestra el panel). Instancia única `new DispatchTool()` al cargar la página si es despachador.
- Panel principal: ventana de chat `.talk-panel > .dialog-box`; barra `.intercom-tool` con iconos "Limpiar" (`clearScreen`, vacía el chat y la caché del grupo), "Mensaje" (`dispatch_op_message`, abre `textarea` máx. 300 + botón "Enviar" con atajo **Alt+S**), "Agregar grupo temporal" (`temporary_group_add`), "Ocultar/mostrar lista de grupos" (`changeGroup`); icono micrófono (`group-call-icon`); caja "Actualmente hablando" (`currTalkingEx`) con nombre y contador de segundos; gran botón **"Llamada de grupo"** (`dispatcher_group`, `.group-all-button`) que hace `requireTalk(1|0)` (hablar/soltar).
- Lista de grupos `#group-select`: grupos con miembros (avatar, estado "En Linea"/"Fuera de Linea", nivel, tipo de dispositivo). El grupo temporal se llama "Grupo Temporal" (`item.Name=='Temporary' && item.Type==2`).
- Menú contextual `#intercom-group-menu` (sobre grupo o miembro), ver 8.3.
- Ficha "Detalle" `#member-status-info`: Grupo colaborativo, Pertenece al grupo, ID del dispositivo, Nombre de miembro, Nivel de usuario, Tipo de terminal, Empresa, Estado, Hora GPS, Posición (geocodificada o `lat,lng`; "No válido" si el GPS no es válido).
- Panel "Agregar grupo temporal" (`.temporary-select`): alterna entre árbol de vehículos y lista con "Seleccionar todo"; botón de confirmar -> `createTempGroup(vehiIdnos)`.

### 8.3 Menú contextual (reglas, `filterRightMenu`)
Sobre **grupo** (solo si el grupo existe): "Eliminar grupo temporal" (`temporary_group_del`; solo grupo temporal y no hablando), "Entrar" (`in_group`; no temporal, no hablando, priv 700, y no es el grupo actual), "Salir" (`out_group`; no temporal, no hablando, priv 700, es el grupo actual).
Sobre **miembro**: "Detalle" siempre; "Eliminar grupo temporal" (si hablando=false, grupo temporal y miembro = yo); "Agregar a grupo temporal" (hay grupo temporal, no soy yo, no está en él); "Quitar del grupo temporal" (hay grupo temporal, no soy yo, está en él); "Entrar"/"Salir" (priv 700, no temporal); "Strong pull" `dispatcher_push` (priv 701, no temporal, no soy yo, el miembro no está en este grupo); "Forced demolition" `dispatcher_pop` (priv 702, no temporal, no soy yo, el miembro sí está en el grupo).
Atajos adicionales sobre miembro (si el vehículo no es terminal de despacho ni está deshabilitado/vencido): "Vista previa de todos los videos"/"Detener todos los videos" (priv 621 + vehículo con video en línea y canales), "Talkback"/"Stop Talkback" (623), "Monitor"/"Stop Monitor" (624), "Iniciar/Parar Transmisión" (629), "Enviar Mensajes" (656, abre `issuedInformation` con el vehículo) y "Info Dispositivo" (652). Se delegan en `previewVideo`, `paneInfo.doTalkback/doListen/openBroadcastVehicleSelector`, `monitorMenu.issuedInformation/findDeviceInfo`.
Mientras hay llamada de grupo activa se bloquean los cambios de grupo, y crear/añadir a grupo temporal con llamada en curso avisa "The terminal is talking, and the forced pull or demolish will fail" (216).

### 8.4 Operaciones PTT (objeto `Cmsv6Ptt`, `this.cmsPtt`)
| Constante `Request` | Método SDK | Parámetros | Efecto |
|---|---|---|---|
| `Talk` (`requestTalk`) | `requireTalk(cb, 1\|0)` | 1 hablar / 0 soltar | Alterna `isTalking`; inicia/cierra el contador de segundos (1 s) |
| `MSG` (`RequestTts`) | `sendTts(cb, groupId, devId=0, 0, text)` | texto ≤ 300 | Mensaje de texto al grupo (devId 0) |
| `Enter` / `Leave` | `switchGroup(cb, groupId, 0, 1\|0)` | `terId=0` = yo | Entrar/salir del grupo |
| `PULL` / `DISMANTLE` | `switchGroup(cb, groupId, devId, 1\|0)` | `devId` = terminal | Forzar entrada/salida de otro miembro |
| `CreateTempGroup` | `createTempGroup(cb, "id1\|id2...")` | ids de dispositivo separados por `|` | Crea grupo temporal; luego `readGroup()` |
| `TempAddMember` | `addTempGroupMember(cb, groupId, ids)` | | Añade miembros |
| `TempRemoveMember` | `delTempGroupMember(cb, groupId, ids)` | | Quita miembros |
| `DeleteTempGroup` | `deleteTempGroup(cb, groupId)` | | Elimina grupo temporal |
Lectura: `readGroup(cb)` -> `data.groups[]` ({ID, Name, Type}) y `readMember(cb, "id1|id2...")` -> `data.members[]` ({DispID(grupo), Name(cuenta/placa), ...}).
Conexión: `startWork(rootElement.loginAccount, '', gatewayServer.ip, gatewayServer.devicePort)` (espera a `isLoadServer`, reintenta cada 200 ms). Eventos: `login` (`groupId`, `terId`; guarda grupo actual y terminal propio; lanza `initGroup` que espera `rootElement.isLoadAllVehiList`), `talk` ({start, terId, groupId}), `switch` ({enter, terId, groupId, force}), `tts` ({text, terId, sendId, groupId}), `group` ({type: remove|append|updateMember, groupId, temp}; refresca grupos con retardo de 1 s anti-ráfaga; `updateMember` recarga `getUserAllVehicles`), `file` (sin uso). Todos los `cb` reciben `{ret}`; `ret==0` (`PTT_SUC`) = OK.
HTTP auxiliar del SDK (JSON GET): `http://<ip>:<puerto-ptt>/8/1?DevIDNO=<dev>` y `/8/3?GroupIDS=<ids>`.
El protocolo de socket (cabecera, secciones separadas por comas, ACK a 5 s -> `PTT_ERR_NETWORK`) es propietario y **no está documentado**; el clon debe reimplementarlo contra el servidor o usar el SDK original.

### 8.5 Códigos de error PTT (`rootElement.lang['cmsv6Play'+ret+'Tip']`; solo en inglés en `lang_en.js`, ES no traducido)
198 "No PCM tool installed" (además abre diálogo `ttxvideo/downLoader.html`, 465x280, título `downLoaderTitle`) · 199 "No MIC" · 200 "Wrong password" · 201 "Already logged in" · 202 "Network Error" · 203 "No right to speak" · 204 "Other users are talking" · 205 "Not in a group (idle state)" · 206 "Group does not exist" · 207 "Not a member of the group" · 208 "Temporary team already exists" · 209 "Non-temporary group" · 210 "No permission" · 211 "Operational database" · 213 "Offline status" · 214 "Terminal does not exist" · 215 "The terminal is not online" · 216 "The terminal is talking, and the forced pull or demolish will fail" · 217 "The terminal is in a temporary group" · 30000 "Speak up to 30 seconds at a time" (límite de 30 s por turno, definido en el SDK; `PTT_TALK_MAX_MIN_SECOND=99999e3`). Falta traducción de 212 (`PTT_ERR_UNKOWN`).

### 8.6 Notas para el clon
Un único usuario despachador conectado por navegador; si se cae el socket el contador `refreshCount` está comentado (no hay reconexión automática salvo al volver a abrir el panel). Los miembros son vehículos del árbol (`getDispatchMemByDevIdno`); policías presentes en un grupo pero no en el árbol de vehículos se manejan con `checkedVehis` (mapa de ids marcados). Mensajes de aviso del chat: "Start talking", "End the speech", "Entered the current group", "Left the current group" (en inglés; `lang.group_call_enabled/finish/enterCurrGroup/leaveCurrGroup`).

---

## 9. Parámetros del dispositivo (`deviceParamConfig.js` 808 y `deviceParamConfig_905.js` 905)

### 9.1 Propósito y apertura
Diálogo modal 900x670 (905) / 900x810 (808; título `<vehículo>(<devIdno>) - Configuracion de Parametros`) para **leer** (`Command 33028`) y **escribir** (`Command 33027`) los parámetros del terminal. Se abre desde los menús `param_config`/`_video`/`_gps` y `param_config_code*` (priv 651; `do808ParamConfig`): si el dispositivo es de fábrica 905 -> `deviceParamConfig_905.html?vehiIdno&devIdno&paramConfigType&jsession&FactoryType=2019|2014`; si no -> `deviceParamConfig.html?vehiIdno&devIdno&paramConfigType[&FactoryType=259 si JT808-2019][&ExtendedProtocol=7|21 si Chuanbiao]`. Existen variantes por fabricante (34, 35, 41, 43, 44, 66, Ttx, Often, Beijing, etc.; ver 7.10).
Modo "plantilla de comando" (`commandSet=1 nuevo | 2 ver | 3 modificar`, `commandId`): reutiliza el mismo formulario para guardar una plantilla (campos "Command Name" y "Notas", `commandName` ≤ 64, `remark` ≤ 256) en lugar de enviar; el tipo de comando depende de la pestaña activa.

### 9.2 Elementos UI comunes
Barra lateral de pestañas (`#search-list`, 150 px) + contenido (`#search-table`); cada campo tiene una casilla `-yes` ("enviar este campo": solo se envían los marcados) y valida en cliente. Toolbar: "Guardar" (`clickSetParamConfig`), "Refrescar" (`ajaxRefreshParamConfig`), "Guardar en otro vehículo" (`ajaxSaveParamConfigToOther`, abre `deviceParamConfigToOther.html?type=8082019|8082011[&ExtendedProtocol]` 400x630 en 808 o `deviceSetting/subiao/deviceParamConfigToOtherApi.html?type=9052019|9052014&jsession` 380x560 en 905: elige vehículos destino; `preSetParamConfigInfo(vehiIdnoList)` envía a cada uno en cola), "Cerrar". Tabla inferior "Lista de Configuracion" (`#configListTable`): por vehículo, hora y estado del envío.

### 9.3 Flujo de lectura/escritura
**Leer**: `POST {user}/2/74?Command=33028&DevIDNO=<devIdno>&jsession=` (905 añade `&toMap=1`; el `jsession` en 905 sale de la query del iframe y permite abrirlo sin Location). `result==0` -> `fillPageParam(json)` y "Configuración de la consulta exitosa"; si no, "Load failed [en]" o mensaje de `getServerErrorMessage` si `cmsserver==1`. Es un comando al terminal con espera (hasta 60 s de timeout XHR).
**Escribir**: valida cada campo marcado, construye `vehi_data` (claves de 9.5) y por vehículo `POST {user}/2/74?Command=33027&DevIDNO=<dev>&jsession=` con `vehi_data` como cuerpo JSON (808: `DevIDNO=<dev>` del dispositivo; **905: `DevIDNO=<vid>`**, id numérico del vehículo). Cola secuencial, 70 s de fallo; resultados por fila: "Configurado Exitosamente" / "Fallo en Configuracion!" / "El dispositivo no admite esta característica" (`result==45`). Solo se envía a vehículos en línea con dispositivo JT808 con parámetros configurables (`isCan808ParamConfig`); si no, fila "Fallo en Configuracion!".
Tras éxito en 808: `GET /receive_notice/8?changeType=<vid>&param=<velocidad máx. (clave 85)>&isWeb=1`.

### 9.4 Reglas de codificación observadas
- `vehi_data[<n>]` con `n` numérico = **id de parámetro** del terminal (decimal; ver tabla). Estructuras compuestas se envían como `vehi_data['P<n>'] = {P1:..,P2:..}` (campos numerados) y se reciben igual en la respuesta.
- Color de placa (`132`): UI `0..11` -> `valor = índice+1`, salvo `índice+1 == 7 -> 8`, `8 -> 91`, `9 -> 92`, `10 -> 93`, `11 -> 94`, `12 -> 9` (otro). Catálogo del selector abajo.
- MAC y fabricante extendido (`P65280`, `P65281`): MAC = 6 bytes en hexadecimal por campo (`decTohexStr`); `P65281.P1..P7` = códigos ASCII de hasta 7 caracteres (rellenado con 0).
- Ventana horaria de despertar (`P124`): `HHmm` convertido con `parseInt(..., 16)`.
- Horario de conducción ilegal (`P50`): inicio/fin en horas y minutos.
- Campos de texto largo `65283` (mapa de red vial) y `65284` (carga básica), 255 car.
- Velocidad máxima (`85`): solo si el rol 30 (`isEnableMaxSpeedAndTime`) está activo se valida `0 <= v <= max` donde `max` = el mayor `getMaxSpeedForVehicleType(vehicle.vehicleType)` de los vehículos destino (tipo 1 -> 80; tipos 2, 3, 12, 13, 14 -> 100; otros -> 120; piso 80); mensaje "The maximum speed cannot be greater than [en] <max>".
- Validaciones cliente típicas: provincia/ciudad ≤ 65535; brillo ≤ 255; contraste/saturación ≤ 127; diferencia de advertencia de exceso de velocidad ≤ 51711; de fatiga ≤ 6883; IP con `isIp/isIpEx`. Mensaje genérico: "<campo> ¡Los parámetros de solicitud no son correctos!".
- Al leer, `fillPageParam` rellena valores y, en modo plantilla (`commandId`), marca los `-yes`.

### 9.5 Parámetros JT/T 808 (`deviceParamConfig.html`, 14 pestañas, 580 campos declarados)

**Mapeo tipo de comando <-> pestaña (plantillas)**: pestañas 0..12 -> `commandType` 1, 2, 3, 4, 11, 5, 12, 6, 13, 7, 8, 9, 10 (la pestaña 13 "seguridad activa" no tiene tipo de plantilla).

#### Catálogos de selects (init* en `deviceParamConfig.js`)
- `initPlate`: 0=Tarjeta Azul [1]; 1=Tarjeta Amarilla [2]; 2=Tarjeta Negra [3]; 3=Tarjeta Blanca [4]; 4=Verde [5]; 5=Amarillo verde [6]; 6=Amarillo agrícola [8]; 7=Amarillo agrícola [91]; 8=Tarjeta Verde Agro [92]; 9=Amarillo verde [93]; 10=Tarjeta verde gradual [94]; 11=Otro [9]
- `initConfig`: 0=Respuesta automática; 1=(ACC) -ON: Respuesta automática / OFF: Respuesta manual
- `initImage`: 0=1; 1=2; 2=3; 3=4; 4=5; 5=6; 6=7; 7=8; 8=9; 9=10
- `initFrequency`: 0=500ms; 1=1000ms; 2=2000ms; 3=3000ms; 4=4000ms
- `initMethod`: 0=Almacenamiento local, no cargado (predeterminado); 1=Subir por intervalo de tiempo; 2=Subir por distancia; 3=Cargar por tiempo acumulado, detener automáticamente la carga después de que se alcanza el tiempo de transferencia; 4=Subir por distancia acumulada, dejar de subir automáticamente después de alcanzar la distancia; 5=Subir por número acumulativo, dejar de subir automáticamente después de alcanzar el número de subidas
- `initBite`: 0=4800; 1=9600; 2=19200; 3=38400; 4=57600; 5=115200
- `initCoding`: 0=0:CBR Tasa de bits fija; 1=1:VBR Tasa de bits variable; 2=2:ABR Tasa de bits promedio; 3=Personalizar
- `initResolution`: 0=QCIF; 1=CIF; 2=WCIF; 3=D1; 4=WD1; 5=720P; 6=1080P; 7=Personalizar
- `initPositioning`: 0=Habilitar la orientación por GPS; 1=Habilitar el posicionamiento de Beidou; 2=Habilitar posicionamiento GLONASS; 3=Habilitar posicionamiento Galileo
- `initStrategy`: 0=RPT temporizado; 1=Distancia RPT; 2=RPT cronometrado y de distancia
- `initSolution`: 0=Según el estado de ACC; 1=Según el estado de inicio de sesión y el estado de ACC
- `initUseOrNot`: 0=No habilitar; 1=Habilitar
- `initChannelsNum`: i=i
- `initTimeUnitNum`: 0=Segundos (s); 1=Puntuación (min)
- `initDistanceUnitNum`: 0=m (m); 1=Kilómetro (Km)
- `initCANChannelUnitNum`: 0=CAN1; 1=CAN2
- `initFrameTypeNum`: 0=Marco estándar; 1=Marco extendido
- `initCollectionMethodNum`: 0=Datos brutos; 1=Valor calculado del intervalo de adquisición
- `initFrameRate`: i=i 1

#### Catálogos de selector múltiple (`getAlarmItems`, id = posición de bit + 1)


- tipo 1 (31 ítems): 1=Emergencia; 2=Alarma de exceso de velocidad; 3=Conducir por fatiga; 4=Alerta temprana; 5=Fallo del módulo GNSS; 6=Antena GNSS perdida o cortada; 7=Cortocircuito de antena GNSS; 8=Subtensión de alimentación principal; 9=Fallo del suministro principal; 10=LCD o falla de pantalla; 11=Fallo del módulo TTS Alarm (en); 12=Mal funcionamiento de la cámara Alarm (en); 13=Fallo del módulo de la tarjeta IC de permiso de transporte por carretera; 14=Advertencia de exceso de velocidad; 15=Advertencia de conducción por fatiga; 16=Conducción irregular; 17=Advertencia de presión de los neumáticos; 18=Alarma anormal de zona ciega de giro a la derecha; 19=Se agotó el tiempo de conducción acumulativo del día; 20=Alarma de estacionamiento de horas extras; 21=Alarma fuera del área; 22=Fuera de línea; 23=Carreteras y falta de tiempo o demasiado largo; 24=Desviación de ruta; 25=Fallo de VSS; 26=Excepción de combustible; 27=Vehículos robados (A través de disuasión de robo de vehículos); 28=Alarma de incendio ilegal; 29=Alarma de desplazamiento ilegal; 30=Alarma de vuelco de colisión; 31=Advertencia de vuelco
- tipo 2 (7 ítems): 1=Alarma de pérdida de video; 2=Alarma de cámara cubierta; 3=Alarma de falla de celda de memoria; 4=Fallo de otro equipo de video; 5=Alarma de sobrepoblación de bus; 6=Conducción anormal; 7=Umbral de grabación
- tipo 3 (4 ítems): 1=Habilitar la orientación por GPS; 2=Habilitar el posicionamiento de Beidou; 3=Habilitar posicionamiento GLONASS; 4=Habilitar posicionamiento Galileo
- tipo 4 (7 ítems): 1=Date (en)   Tiempo; 2=Placa; 3=Número de canal lógico; 4=Longitude/Latitude; 5=Velocidad récord de viaje; 6=Posicionamiento por satélite Velocidad; 7=Tiempo continuo de Conduccion
- tipo 5 (3 ítems): 1=Emergencia; 2=Alarma de vuelco de colisión; 3=Apertura del vehículo
- tipo 6 (7 ítems): 1=Lunes; 2=Martes; 3=Miércoles; 4=Jueves; 5=Viernes; 6=Sábado; 7=Domingo
- tipo 7 (5 ítems): 1=CH1; 2=CH2; 3=CH3; 4=CH4; 5=CH5
- tipo 8 (3 ítems): 1=Despertar condicional; 2=Despertar programado; 3=Activación manual
- tipo 9 (4 ítems): 1=Personalizar Tiempo  Despertar 1; 2=Personalizar Tiempo  Despertar 2; 3=Personalizar Tiempo  Despertar 3; 4=Personalizar Tiempo  Despertar 4



Versión 905 (`getAlarmItems` en `deviceParamConfig_905.js`; los tipos 2-9 coinciden con el 808; solo difiere el tipo 1 y se añade el tipo 10):
- tipo 1 (31 ítems): 1=Emergencia; 2=Alerta temprana; 3=Fallo del módulo de posicionamiento del satélite; 4=Antena de posicionamiento satelital faltante o cortada; 5=Cortocircuito de la antena de posicionamiento del satélite; 6=Subtensión de alimentación principal de ISU; 7=Apagado principal de ISU; 8=El cristal líquido (LCD) muestra una falla en la ISU; 9=Fallo del módulo de síntesis de voz; 10=Mal funcionamiento de la cámara; 11=Fallo del dispositivo de cálculo de impuestos; 12=Fallo del evaluador de servicios (fila delantera y trasera); 13=Fallo en la pantalla de publicidad LED; 14=Fallo en la pantalla de cristal líquido (LCD); 15=Fallo del módulo de acceso de seguridad; 16=Fallo de la luz del techo del vehículo de crucero; 17=Alarma de exceso de velocidad; 18=Tiempo de espera de conducción continuo; 19=Se agotó el tiempo de conducción acumulativo del día; 20=Alarma de estacionamiento de horas extras; 21=Área / Ruta de acceso; 22=Tiempo de conducción insuficiente / demasiado largo; 23=Camino prohibido; 24=Mal funcionamiento del sensor de velocidad del vehículo; 25=Alarma de incendio ilegal; 26=Alarma de desplazamiento ilegal; 27=Excepción de almacenamiento de ISU; 28=Fallo del dispositivo de grabación; 29=El reloj en tiempo real del dispositivo de medición excede el rango de error especificado; 30=Fallo del botón de alarma de emergencia; 31=El automóvil de crucero no funciona en la mesa / Recorrido en automóvil de red con pasajeros
- tipo 2 (7 ítems): 1=Alarma de pérdida de video; 2=Alarma de cámara cubierta; 3=Alarma de falla de celda de memoria; 4=Fallo de otro equipo de video; 5=Alarma de sobrepoblación de bus; 6=Conducción anormal; 7=Umbral de grabación
- tipo 3 (4 ítems): 1=Habilitar la orientación por GPS; 2=Habilitar el posicionamiento de Beidou; 3=Habilitar posicionamiento GLONASS; 4=Habilitar posicionamiento Galileo
- tipo 4 (7 ítems): 1=Date (en)   Tiempo; 2=Placa; 3=Número de canal lógico; 4=Longitude/Latitude; 5=Velocidad récord de viaje; 6=Posicionamiento por satélite Velocidad; 7=Tiempo continuo de Conduccion
- tipo 5 (3 ítems): 1=Emergencia; 2=Alarma de vuelco de colisión; 3=Apertura del vehículo
- tipo 6 (7 ítems): 1=Lunes; 2=Martes; 3=Miércoles; 4=Jueves; 5=Viernes; 6=Sábado; 7=Domingo
- tipo 7 (5 ítems): 1=CH1; 2=CH2; 3=CH3; 4=CH4; 5=CH5
- tipo 8 (3 ítems): 1=Despertar condicional; 2=Despertar programado; 3=Activación manual
- tipo 9 (4 ítems): 1=Personalizar Tiempo  Despertar 1; 2=Personalizar Tiempo  Despertar 2; 3=Personalizar Tiempo  Despertar 3; 4=Personalizar Tiempo  Despertar 4
- tipo 10 (11 ítems): 0=Tomar fotos cuando cambie el estado de ACC; 1=Tomar fotos cuando el conductor inicie sesión y realice el check out; 2=Tome fotos cuando esté en el camión pesado; 3=Tomar fotos en el auto vacío; 4=Imágenes de sincronización; 13=Identificar fotos de conductores exitosos; 14=Tomar fotos de la conducción por fatiga; 15=Tomando fotografías conduciendo distraído; 16=Tomar fotos fumando mientras conduce; 17=Tomar fotos llamando mientras conduce; 18=Foto de alarma de exceso de velocidad
- tipo 11 (7 ítems): 0=El coche de crucero no funciona en la mesa / Tour en coche de red con pasajeros; 1=El reconocimiento facial del conductor no coincide con la alarma; 2=Alarma de fatiga fisiológica; 3=Alarma de conducción distraída; 4=Alarma de fumar de conducción; 5=Alarma de llamada de conducción; 6=Alarma de exceso de velocidad
- tipo 12 (4 ítems): 1=Canal lógico 1; 2=Canal lógico 2; 3=Canal lógico 3; 4=Canal lógico 4
- tipo 13 (7 ítems): 0=Fecha y hora; 1=Placa; 2=Número de canal lógico; 3=Longitude/Latitude; 4=Velocidad récord de viaje; 5=Satellite Positioning Speed (en); 6=INFORMACIÓN del estado de conducción

#### Pestañas, grupos y campos
(Columna "Clave envío" = índice en `vehi_data` cuando el control se mapea 1:1; vacía = el valor se calcula con varias casillas o es compuesto, ver tabla de claves.)


#### Pestaña 0: Configuración de dispositivos (`loadDevicesConfigPage`)


**Grupo: Configuración de parámetros de registro** (`paramRegistration`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| ID provincial | `provincialId` | input | 5 | (0 ~ 65535) | 129 |
| ID de ciudad | `cityId` | input | 5 | (0 ~ 65535) | 130 |
| Placa | `schCarnum` | input | 9 | Nº de placa (clave `param_plate_number` sin traducir) | 131 |
| Color de Placa | `licensePlateType` | select | — | — | 132 |

**Grupo: Configuración de parámetros de enlace de terminal** (`paramTerminalLinkSettings`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Intervalo de transmisión de latido del terminal | `heartbeatTransmissionInterval` | input | 6 | (0~999999) (segundo) | 1 |
| TCP Tiempo de espera de respuesta de mensaje | `TCPMessageResponseTimeout` | input | 6 | (0~999999) (segundo) | 2 |
| TCP Nº de retransmisiones de mensajes | `TCPNumberRetransmissions` | input | 6 | (0~999999) | 3 |
| UDP Tiempo de espera de respuesta de mensaje | `UDPMessageResponseTimeout` | input | 6 | (0~999999) (segundo) | 4 |
| UDP Nº de retransmisiones de mensajes | `UDPNumberRetransmissions` | input | 6 | (0~999999) | 5 |
| SMS Tiempo de espera de respuesta de mensaje | `SMSMessageResponseTimeout` | input | 6 | (0~999999) (segundo) | 6 |
| SMS Nº de retransmisiones de mensajes | `SMSNumberRetransmissions` | input | 6 | (0~999999) | 7 |

#### Pestaña 1: Configuración de llamada / monitorización (`loadMonitorConfigPage`)


**Grupo: Configuración de parámetros de límite de llamadas** (`paramRestrictionSettings`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Método de respuesta | `enableEettings` | select | — | — | 69 |
| Tiempo máximo de llamada por llamada | `MaximumCallTime` | input | 10 | (seg.) (0 no puede llamar, 4294967295 no está limitado) | 70 |
| Tiempo máximo de llamada mensual | `MaximumMonthlyCallTime` | input | 10 | (seg.) (0 no puede llamar, 4294967295 no está limitado) | 71 |
| N.º de SMS privilegiado de la plataforma de supervisión | `SMSNumber` | input | 32 | (Entero menor que 32 bits) | 73 |
| Supervisar el número de teléfono | `MonitorPhoneNumbers` | input | 31 | (Entero menor que 32 bits) | 72 |

**Grupo: Configuración de parámetros de imagen** (`ImageParameterSetting`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Calidad de imagen / video | `ImageVideoQuality` | select | — | (1 mejor) | 112 |
| Brillo | `brightness` | input | 3 | (0~255) | 113 |
| Relación de contraste | `contrastRatio` | input | 3 | (0~127) | 114 |
| Saturación | `saturation` | input | 3 | (0~127) | 115 |
| Chroma | `chroma` | input | 3 | (0~255) | 116 |

**Grupo: Ajustes de parámetros de número de teléfono relevante** (`telNumberSetting`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| TEL Nº. de la plataforma de monitoreo | `phoneMonitoringPlatform` | input | 32 | (Entero menor que 32 bits) | 64 |
| Restaurar la configuración de fábrica TEL Nº. | `phoneFactorySetting` | input | 32 | (Entero menor que 32 bits) | 66 |
| No de alarma de texto SMS de terminal de aceptación | `TextAlarmNumber` | input | 32 | (Entero menor que 32 bits) | 68 |
| SMS TEL Nº. de la plataforma de monitoreo | `phoneMonitoringPlatformSMS` | input | 32 | (Entero menor que 32 bits) | 67 |
| Restablecer el número de teléfono | `ResetPhoneNumber` | input | 32 | (Entero menor que 32 bits) | 65 |

#### Pestaña 2: Vehiculo (`loadVehicleConfigPage`)


**Grupo: Longitud Set mientras conduce** (`driveTimeSettings`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Velocidad máxima | `maxSpeed` | input | 3 | (0-255 KM / H) | 85 |
| Duracion de Velocidad | `overSpeedTime` | input | 3 | (seg.) | 86 |
| Lectura de Odometro | `liChengNum` | input | 9 | (1/10 KM) | 128 |
| Tiempo total de Conduccion | `totalDriveTime` | input | 9 | (seg.) | 88 |
| Tiempo continuo de Conduccion | `continueDriveTime` | input | 9 | (seg.) | 87 |
| Tiempo Maximo de Parqueo | `maxParkTime` | input | 9 | (seg.) | 90 |
| Tiempo minimo de Descanso | `minRestTime` | input | 9 | (seg.) | 89 |
| Diferencia de advertencia de exceso de velocidad | `OverspeedWarningDifference` | input | 3 | (0.1Km) | 91 |
| Diferencia de advertencia de conducción por fatiga | `FatigueDrivingWarningDifference` | input | 9 | (segundo) | 92 |

**Grupo: Configuración de informes de ubicación** (`LocationReportingSettings`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Estrategia de informes de ubicación | `LocationReportingStrategy` | select | — | — | 32 |
| Solución de informes de ubicación | `LocationReportingSolution` | select | — | — | 33 |

**Grupo: Parametros Intervalo de reportaje** (`intervalSettings`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Intervalo de Sueño | `sleepInterval` | input | 9 | (seg.) | 39 |
| Intervalo Alarma de Emergencia | `urgentAlarmInterval` | input | 9 | (seg.) | 40 |
| Intervalo Predeterminado | `defaultInterval` | input | 9 | (seg.) | 41 |
| Intervalo Conductor no Ingresado | `notLoggedInterval` | input | 9 | (seg.) | 34 |

**Grupo: Configura Intervalo de reportaje por distancia** (`distanceSettings`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Intervalo de dormir x distancia | `sleepDistance` | input | 9 | (meter) | 46 |
| Intervalo de Alarma Emergencia x Distancia | `urgentAlarmDistance` | input | 9 | (meter) | 47 |
| Intervalo de Distancia Predeterminado | `defaultDistance` | input | 9 | (meter) | 44 |
| Intervalo de distancia del controlador no registrado | `notLoggedDistance` | input | 9 | (meter) | 45 |
| Relleno de inflexión de ángulo de biografía | `inflectionAngle` | input | 3 | (0-179 grados) | 48 |

#### Pestaña 3: Configuración del servidor (`loadServerConfigPage`)


**Grupo: Configuración de los parámetros del servidor** (`ServerParameterSettings`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| APN del servidor primario, punto de acceso telefónico de comunicación inalámbrica | `ServerAPN` | input | 30 | — | 16 |
| Nombre de usuario de acceso telefónico a comunicación inalámbrica del servidor primario | `WirelessCallUsername` | input | 30 | — | 17 |
| Contraseña de marcado de comunicación inalámbrica del servidor primario | `WirelessCallPsw` | input | 255 | — | 18 |
| Dirección del servidor primario (ip o nombre de dominio) | `PrimaryServerAddress` | input | 255 | — | 19 |
| APN del servidor de respaldo, punto de acceso telefónico de comunicación inalámbrica | `BackupServerAPN` | input | 255 | — | 20 |
| Nombre de usuario de acceso telefónico de comunicación inalámbrica del servidor de respaldo | `BackupWirelessCallUsername` | input | 255 | — | 21 |
| Contraseña de marcado de comunicación inalámbrica del servidor de respaldo | `BackupWirelessCallPsw` | input | 255 | — | 22 |
| Dirección del servidor de respaldo (ip o nombre de dominio) | `BackupPrimaryServerAddress` | input | 255 | — | 23 |
| Puerto TCP del servidor | `ServerTCPPort` | input | 5 | (0 ~ 65535) | 24 |
| Puerto UDP del servidor | `ServerUDPPort` | input | 5 | (0 ~ 65535) | 25 |

**Grupo: Certificación de tarjeta IC** (`ICCertification`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Tarjeta de transporte por carretera Autenticación de tarjeta IC Dirección IP o nombre de dominio del servidor maestro | `ICCertificationServerIP` | input | 255 | — | 26 |
| Puerto TCP del servidor principal de autenticación de la tarjeta IC de la tarjeta de transporte por carretera | `ICCertificationTCPPort` | input | 5 | (0 ~ 65535) | 27 |
| Puerto UDP del servidor principal de autenticación de la tarjeta IC de la tarjeta de transporte por carretera | `ICCertificationUDPPort` | input | 5 | (0 ~ 65535) | 28 |
| Dirección IP o nombre de dominio del servidor de respaldo de autenticación de tarjeta IC de permiso de transporte por carretera | `ICCertificationBackupServerIP` | input | 255 | — | 29 |

#### Pestaña 4: Configuración del servidor secundario (`loadsecondaryServerConfigPage`)


**Grupo: Configuración de los parámetros del servidor** (`secondaryServerParameterSettings`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| APN del servidor secundario, punto de acceso telefónico de comunicación inalámbrica | `secondaryServerAPN` | input | — | — | 35 |
| Nombre de usuario de acceso telefónico a la comunicación inalámbrica del servidor secundario | `secondaryWirelessCallUsername` | input | — | — | 36 |
| Contraseña de marcado de comunicación inalámbrica del servidor secundario | `secondaryWirelessCallPsw` | input | — | — | 37 |
| Dirección del servidor secundario (ip o nombre de dominio) | `secondaryPrimaryServerAddress` | input | — | — | 38 |

#### Pestaña 5: Sistema de alarma (`loadAlarmConfigPage`)


**Grupo: Configuración de parámetro de palabra de máscara de alarma** (`Alarm_MaskWordParamSetting`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Palabra de máscara de alarma | `AlarmMaskWord` | text | — | — | — |
| Interruptor de SMS de documento de envío de alarma | `documentSMSSwitch` | — | — | — | — |
| Interruptor de disparo de alarma | `AlarmShootingSwitch` | — | — | — | — |
| Marca de almacenamiento de disparo de alarma | `AlarmShootingStorageMark` | — | — | — | — |
| Signo clave | `KeySign` | — | — | — | — |

**Grupo: Configuración del rango de conducción irregular** (`IrregularDrivingTime`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Rango de tiempo | `TimeRange` | div | 15 | — | — |

**Grupo: Configuración de valla electrónica** (`ElectronicFenceSetting`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Radio de valla electrónica | `ElectronicFenceRadius` | input | 5 | (0 ~ 65535) (meter) | 49 |

**Grupo: Configuración de parámetros de alarma de colisión** (`CollisionAlarmParameterSetting`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Tiempo de colisión | `CollisionTime` | input | 3 | (0~255)(ms) | — |
| Aceleración de colisión | `CollisionAcceleration` | input | 2 | (0~79)(0.1g) | — |
| Ángulo de vuelco | `RolloverAngle` | input | 3 | (0~255) Grados | 94 |

#### Pestaña 6: Configuración de fotos (`loadPhotoConfigPage`)


**Grupo: Imágenes de sincronización** (`ruleTimingPictureSpan`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Activar configuración | `ruleTimingPictureSpan_yes` | input | — | — | — |
| Bandera de cambio de foto temporizada (0: Apagado 1: Encendido) | `TimedPhotoSwitch` | — | — | — | — |
| Bandera de almacenamiento cronometrado de fotografías (0: almacenamiento 1: carga) | `TimedPhotoStorage` | — | — | — | — |
| Unidad de tiempo de temporización | `TimingTimeUnit` | select | — | — | — |
| Intervalo de tiempo de temporización | `TimingTimeInterval` | input | 5 | (5~32767) | — |

**Grupo: Foto de distancia fija** (`FixedDistancePhoto`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Activar configuración | `FixedDistancePhoto_yes` | input | — | — | — |
| Bandera de interruptor de cámara de distancia fija (0: apagado 1: abierto) | `distancePhotoSwitch` | — | — | — | — |
| Bandera de almacenamiento de fotos a distancia fija (0: almacenamiento 1: carga) | `distancePhotoStorage` | — | — | — | — |
| Distancia Unidad de distancia | `FixedDistanceUnit` | select | — | — | — |
| Separación de distancia | `FixedDistanceInterval` | input | 5 | (5~32767) | — |

#### Pestaña 7: Configuración GNSS (`loadGNSSConfigPage`)


**Grupo: Carga de datos** (`dataUpload`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Método de carga de datos | `dataUploadMethod` | select | — | — | — |
| Configuración de carga de datos | `dataUploadSettings` | input | 9 | (segundo) | 149 |
| Velocidad en baudios | `paramPTZBaud` | select | — | — | 145 |
| Frecuencia de salida de datos | `dataOutputFrequency` | select | — | — | 146 |
| Frecuencia de adquisición de datos | `dataAcquisitionFrequency` | input | 9 | La unidad son segundos, el valor predeterminado es 1 | 147 |

**Grupo: GNSS Setting (en)** (`GNSSset_up`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Modo de posicionamiento GNSS | `GNSSPositioningMode` | — | — | — | — |

#### Pestaña 8: Configuración bus CAN (`loadCANConfigPage`)


**Grupo: Intervalo de tiempo Setting (en)** (`timeIntervalSetting`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| CAN CAN CAN Bus Canal 1 Intervalo de adquisición | `CAN1AcquisitionInterval` | input | — | (0~2147483647) (Milisegundo) (ms) | 256 |
| CAN CAN CAN Bus Canal 1 Intervalo de carga | `CAN1UploadInterval` | input | — | 0 significa que no hay colección | 257 |
| CAN CAN Bus Canal 2 Intervalo de adquisición | `CAN2AcquisitionInterval` | input | — | (0~65535) Segundos (s) | 258 |
| CAN CAN Bus Canal 2 Intervalo de carga | `CAN2UploadInterval` | input | — | 0 significa que no se carga | 259 |

**Grupo: Configuración de colección separada** (`SeparateCollectionSettings`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Activar configuración | `SeparateCollectionSettings_yes` | input | — | — | — |
| Intervalo de adquisición | `AcquisitionInterval` | input | — | (0~4294967224) (Milisegundo) (ms) | — |
| CAN Canal Nº. | `CANChannelNumber` | select | — | 0 significa que no hay colección | — |
| Tipo de marco | `FrameType` | select | — | — | — |
| Método de recopilación de datos | `DataCollectionMethod` | select | — | — | — |
| CAN ID de bus | `CANbusId` | input | 7 | — | — |

#### Pestaña 9: Video Param (`loadVideoConfigPage`)


**Grupo: Configuración de parámetros de flujo en tiempo real** (`realTimeStream`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Modo de codificación de flujo en tiempo real | `streamCodingMode` | select | — | — | P117.P1 |
| Personalizar Modo de codificación de flujo en tiempo real | `customizeStreamCodingMode` | input | 3 | (100~127) | P117.P1 |
| Resolución de flujo en tiempo real | `streamResolution` | select | 9 | — | P117.P2 |
| Personalizar Resolución de flujo en tiempo real | `customizeStreamResolution` | input | 3 | (100~127) | P117.P2 |
| Intervalo de fotogramas clave de transmisión en tiempo real | `streamKeyframeInterval` | input | 4 | (1~1000) | P117.P3 |
| Velocidad de fotogramas objetivo de transmisión en tiempo real | `streamingTargetFrameRate` | select | — | — | P117.P4 |
| Tasa de bits objetivo de transmisión en tiempo real | `streamTargetBitRate` | input | 9 | (kbps） | P117.P5 |

**Grupo: Configuración de parámetros de flujo de almacenamiento** (`StorageStream`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Modo de codificación de secuencia de almacenamiento | `storeStreamEncodingMode` | select | — | — | P117.P6 |
| Personalizar Modo de codificación de secuencia de almacenamiento | `customizeStoreStreamEncodingMode` | input | 3 | (100~127) | P117.P6 |
| Resolución de flujo de almacenamiento | `storageStreamResolution` | select | — | — | P117.P7 |
| Personalizar Resolución de flujo de almacenamiento | `customizeStorageStreamResolution` | input | 3 | (100~127) | P117.P7 |
| Intervalo de fotogramas clave de secuencia de almacenamiento | `storageStreamKeyframeInterval` | input | 4 | (1~1000) | P117.P8 |
| Velocidad de cuadros de destino de la secuencia de almacenamiento | `storageStreamTargetFrameRate` | select | — | — | P117.P9 |
| Velocidad de bits de destino de la secuencia de almacenamiento | `storageStreamTargetBitRate` | input | 9 | (kbps) | P117.P10 |

**Grupo: Otro Video Param** (`otherVideoParameters`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Configuración de superposición de subtítulos OSD | `OSDSubtitleOverlaySettings` | — | — | — | — |
| Salida de audio | `audioOutput` | input | — | — | — |

#### Pestaña 10: Lista de canales de audio y video (`loadAudioVideoChannelPage`)


**Grupo: Configuración de parámetros de canal de audio y video** (`AudioVideoChannelParameterConfig`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Nº total de canales de audio y video | `audioVideoChannelsNumber` | select | — | — | P118.P1 |
| Número de canal físico | `physical_chn_num_1_1` | input | — | — | — |
| Número de canal lógico | `chnMask_1_1` | input | — | Número de canal lógico | — |
| Conectar al cardán | `ConnectGimbal_1_1` | input | — | — | — |
| Número de canal físico | `physical_chn_num_1_2` | input | — | Número de canal lógico | — |
| Número de canal lógico | `chnMask_1_2` | input | — | — | — |
| Conectar al cardán | `ConnectGimbal_1_2` | input | — | Número de canal lógico | — |
| Número de canal físico | `physical_chn_num_1_3` | input | — | — | — |
| Número de canal lógico | `chnMask_1_3` | input | — | Número de canal lógico | — |
| Conectar al cardán | `ConnectGimbal_1_3` | input | — | — | — |
| Número de canal físico | `physical_chn_num_1_4` | input | — | Número de canal lógico | — |
| Número de canal lógico | `chnMask_1_4` | input | — | — | — |
| Conectar al cardán | `ConnectGimbal_1_4` | input | — | Número de canal lógico | — |
| Número de canal físico | `physical_chn_num_1_5` | input | — | — | — |
| Número de canal lógico | `chnMask_1_5` | input | — | Número de canal lógico | — |
| Conectar al cardán | `ConnectGimbal_1_5` | input | — | — | — |
| Número de canal físico | `physical_chn_num_1_6` | input | — | Número de canal lógico | — |
| Número de canal lógico | `chnMask_1_6` | input | — | — | — |
| Conectar al cardán | `ConnectGimbal_1_6` | input | — | Número de canal lógico | — |
| Número de canal físico | `physical_chn_num_1_7` | input | — | — | — |
| Número de canal lógico | `chnMask_1_7` | input | — | Número de canal lógico | — |
| Conectar al cardán | `ConnectGimbal_1_7` | input | — | — | — |
| Número de canal físico | `physical_chn_num_1_8` | input | — | Número de canal lógico | — |
| Número de canal lógico | `chnMask_1_8` | input | — | — | — |
| Conectar al cardán | `ConnectGimbal_1_8` | input | — | Número de canal lógico | — |
| Número de canal físico | `physical_chn_num_1_9` | input | — | — | — |
| Número de canal lógico | `chnMask_1_9` | input | — | Número de canal lógico | — |
| Conectar al cardán | `ConnectGimbal_1_9` | input | — | — | — |
| Número de canal físico | `physical_chn_num_1_10` | input | — | Número de canal lógico | — |
| Número de canal lógico | `chnMask_1_10` | input | — | — | — |
| Conectar al cardán | `ConnectGimbal_1_10` | input | — | Número de canal lógico | — |
| Número de canal físico | `physical_chn_num_1_11` | input | — | — | — |
| Número de canal lógico | `chnMask_1_11` | input | — | — | — |
| Conectar al cardán | `ConnectGimbal_1_11` | input | — | — | — |
| Número de canal físico | `physical_chn_num_1_12` | input | — | — | — |
| Número de canal lógico | `chnMask_1_12` | input | — | — | — |
| Conectar al cardán | `ConnectGimbal_1_12` | input | — | — | — |
| Número de canal físico | `physical_chn_num_1_13` | input | — | — | — |
| Número de canal lógico | `chnMask_1_13` | input | — | — | — |
| Conectar al cardán | `ConnectGimbal_1_13` | input | — | — | — |
| Número de canal físico | `physical_chn_num_1_14` | input | — | — | — |
| Número de canal lógico | `chnMask_1_14` | input | — | — | — |
| Conectar al cardán | `ConnectGimbal_1_14` | input | — | — | — |
| Número de canal físico | `physical_chn_num_1_15` | input | — | — | — |
| Número de canal lógico | `chnMask_1_15` | input | — | — | — |
| Conectar al cardán | `ConnectGimbal_1_15` | input | — | — | — |
| Número de canal físico | `physical_chn_num_1_16` | input | — | — | — |
| Número de canal lógico | `chnMask_1_16` | input | — | — | — |
| Conectar al cardán | `ConnectGimbal_1_16` | input | — | — | — |

**Grupo: Configuración de parámetros del canal de audio** (`AudioChannelParameterConfig`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Nº total de canales de audio | `audioChannelsNumber` | select | — | — | P118.P2 |
| Número de canal físico | `physical_chn_num_3_1` | input | — | Número de canal lógico | — |
| Número de canal lógico | `chnMask_2_1` | input | — | Número de canal lógico | — |
| Número de canal físico | `physical_chn_num_3_2` | input | — | Número de canal lógico | — |
| Número de canal lógico | `chnMask_2_2` | input | — | Número de canal lógico | — |
| Número de canal físico | `physical_chn_num_3_3` | input | — | Número de canal lógico | — |
| Número de canal lógico | `chnMask_2_3` | input | — | Número de canal lógico | — |
| Número de canal físico | `physical_chn_num_3_4` | input | — | Número de canal lógico | — |
| Número de canal lógico | `chnMask_2_4` | input | — | Número de canal lógico | — |
| Número de canal físico | `physical_chn_num_3_5` | input | — | Número de canal lógico | — |
| Número de canal lógico | `chnMask_2_5` | input | — | Número de canal lógico | — |
| Número de canal físico | `physical_chn_num_3_6` | input | — | Número de canal lógico | — |
| Número de canal lógico | `chnMask_2_6` | input | — | Número de canal lógico | — |
| Número de canal físico | `physical_chn_num_3_7` | input | — | Número de canal lógico | — |
| Número de canal lógico | `chnMask_2_7` | input | — | Número de canal lógico | — |
| Número de canal físico | `physical_chn_num_3_8` | input | — | Número de canal lógico | — |
| Número de canal lógico | `chnMask_2_8` | input | — | Número de canal lógico | — |
| Número de canal físico | `physical_chn_num_3_9` | input | — | — | — |
| Número de canal lógico | `chnMask_2_9` | input | — | — | — |
| Número de canal físico | `physical_chn_num_3_10` | input | — | — | — |
| Número de canal lógico | `chnMask_2_10` | input | — | — | — |
| Número de canal físico | `physical_chn_num_3_11` | input | — | — | — |
| Número de canal lógico | `chnMask_2_11` | input | — | — | — |
| Número de canal físico | `physical_chn_num_3_12` | input | — | — | — |
| Número de canal lógico | `chnMask_2_12` | input | — | — | — |
| Número de canal físico | `physical_chn_num_3_13` | input | — | — | — |
| Número de canal lógico | `chnMask_2_13` | input | — | — | — |
| Número de canal físico | `physical_chn_num_3_14` | input | — | — | — |
| Número de canal lógico | `chnMask_2_14` | input | — | — | — |
| Número de canal físico | `physical_chn_num_3_15` | input | — | — | — |
| Número de canal lógico | `chnMask_2_15` | input | — | — | — |
| Número de canal físico | `physical_chn_num_3_16` | input | — | — | — |
| Número de canal lógico | `chnMask_2_16` | input | — | — | — |

**Grupo: Configuración de parámetros del canal de video** (`videoChannelParameterConfig`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Nº total de canales de video | `videoChannelsNumber_1` | select | — | — | P118.P3 |
| Número de canal físico | `physical_chn_num_2_1` | input | — | — | — |
| Número de canal lógico | `chnMask_3_1` | input | — | — | — |
| Conectar al cardán | `ConnectGimbal_2_1` | input | — | Número de canal lógico | — |
| Número de canal físico | `physical_chn_num_2_2` | input | — | — | — |
| Número de canal lógico | `chnMask_3_2` | input | — | Número de canal lógico | — |
| Conectar al cardán | `ConnectGimbal_2_2` | input | — | — | — |
| Número de canal físico | `physical_chn_num_2_3` | input | — | Número de canal lógico | — |
| Número de canal lógico | `chnMask_3_3` | input | — | — | — |
| Conectar al cardán | `ConnectGimbal_2_3` | input | — | Número de canal lógico | — |
| Número de canal físico | `physical_chn_num_2_4` | input | — | — | — |
| Número de canal lógico | `chnMask_3_4` | input | — | Número de canal lógico | — |
| Conectar al cardán | `ConnectGimbal_2_4` | input | — | — | — |
| Número de canal físico | `physical_chn_num_2_5` | input | — | Número de canal lógico | — |
| Número de canal lógico | `chnMask_3_5` | input | — | — | — |
| Conectar al cardán | `ConnectGimbal_2_5` | input | — | Número de canal lógico | — |
| Número de canal físico | `physical_chn_num_2_6` | input | — | — | — |
| Número de canal lógico | `chnMask_3_6` | input | — | Número de canal lógico | — |
| Conectar al cardán | `ConnectGimbal_2_6` | input | — | — | — |
| Número de canal físico | `physical_chn_num_2_7` | input | — | Número de canal lógico | — |
| Número de canal lógico | `chnMask_3_7` | input | — | — | — |
| Conectar al cardán | `ConnectGimbal_2_7` | input | — | Número de canal lógico | — |
| Número de canal físico | `physical_chn_num_2_8` | input | — | — | — |
| Número de canal lógico | `chnMask_3_8` | input | — | Número de canal lógico | — |
| Conectar al cardán | `ConnectGimbal_2_8` | input | — | — | — |
| Número de canal físico | `physical_chn_num_2_9` | input | — | Número de canal lógico | — |
| Número de canal lógico | `chnMask_3_9` | input | — | — | — |
| Conectar al cardán | `ConnectGimbal_2_9` | input | — | Número de canal lógico | — |
| Número de canal físico | `physical_chn_num_2_10` | input | — | — | — |
| Número de canal lógico | `chnMask_3_10` | input | — | Número de canal lógico | — |
| Conectar al cardán | `ConnectGimbal_2_10` | input | — | — | — |
| Número de canal físico | `physical_chn_num_2_11` | input | — | Número de canal lógico | — |
| Número de canal lógico | `chnMask_3_11` | input | — | — | — |
| Conectar al cardán | `ConnectGimbal_2_11` | input | — | — | — |
| Número de canal físico | `physical_chn_num_2_12` | input | — | — | — |
| Número de canal lógico | `chnMask_3_12` | input | — | — | — |
| Conectar al cardán | `ConnectGimbal_2_12` | input | — | — | — |
| Número de canal físico | `physical_chn_num_2_13` | input | — | — | — |
| Número de canal lógico | `chnMask_3_13` | input | — | — | — |
| Conectar al cardán | `ConnectGimbal_2_13` | input | — | — | — |
| Número de canal físico | `physical_chn_num_2_14` | input | — | — | — |
| Número de canal lógico | `chnMask_3_14` | input | — | — | — |
| Conectar al cardán | `ConnectGimbal_2_14` | input | — | — | — |
| Número de canal físico | `physical_chn_num_2_15` | input | — | — | — |
| Número de canal lógico | `chnMask_3_15` | input | — | — | — |
| Conectar al cardán | `ConnectGimbal_2_15` | input | — | — | — |
| Número de canal físico | `physical_chn_num_2_16` | input | — | — | — |
| Número de canal lógico | `chnMask_3_16` | input | — | — | — |
| Conectar al cardán | `ConnectGimbal_2_16` | input | — | — | — |

#### Pestaña 11: Otros parámetros (`loadAudioOtherConfigPage`)


**Grupo: La grabación de alarma especial ocupa el porcentaje de umbral de almacenamiento de la memoria principal** (`SpecialAlarmPercentage`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Activar configuración | `SpecialAlarmPercentage_yes` | input | — | — | — |
| Umbral de almacenamiento | `StorageThreshold` | input | 2 | La grabación de alarma especial ocupa el porcentaje de umbral de almacenamiento de la memoria principal | P121.P1 |
| Duration (en) | `alarmSpeedTime` | input | 3 | Valor 1 ~ 99, valor predeterminado 20 | P121.P2 |
| Hora de inicio | `StartTime` | input | 3 | 0~255 | P121.P3 |

**Grupo: Configuración de parámetros de canal de video individual** (`IndividualVideoChannelConfig`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Nº total de canales de video | `videoChannelsNumber_2` | select | — | — | P119.P1 |
| Número de canal lógico 1 | `chnMask_4_1` | input | — | — | — |
| Video Param | `videoParameters_1` | button | — | — | — |
| Número de canal lógico 2 | `chnMask_4_2` | input | — | — | — |
| Video Param | `videoParameters_2` | button | — | — | — |
| Número de canal lógico 3 | `chnMask_4_3` | input | — | — | — |
| Video Param | `videoParameters_3` | button | — | — | — |
| Número de canal lógico 4 | `chnMask_4_4` | input | — | — | — |
| Video Param | `videoParameters_4` | button | — | — | — |
| Número de canal lógico 5 | `chnMask_4_5` | input | — | — | — |
| Video Param | `videoParameters_5` | button | — | — | — |
| Número de canal lógico 6 | `chnMask_4_6` | input | — | — | — |
| Video Param | `videoParameters_6` | button | — | — | — |
| Número de canal lógico 7 | `chnMask_4_7` | input | — | — | — |
| Video Param | `videoParameters_7` | button | — | — | — |
| Número de canal lógico 8 | `chnMask_4_8` | input | — | — | — |
| Video Param | `videoParameters_8` | button | — | — | — |
| Número de canal lógico 9 | `chnMask_4_9` | input | — | — | — |
| Video Param | `videoParameters_9` | button | — | — | — |
| Número de canal lógico 10 | `chnMask_4_10` | input | — | — | — |
| Video Param | `videoParameters_10` | button | — | — | — |
| Número de canal lógico 11 | `chnMask_4_11` | input | — | — | — |
| Video Param | `videoParameters_11` | button | — | — | — |
| Número de canal lógico 12 | `chnMask_4_12` | input | — | — | — |
| Video Param | `videoParameters_12` | button | — | — | — |
| Número de canal lógico 13 | `chnMask_4_13` | input | — | — | — |
| Video Param | `videoParameters_13` | button | — | — | — |
| Número de canal lógico 14 | `chnMask_4_14` | input | — | — | — |
| Video Param | `videoParameters_14` | button | — | — | — |
| Número de canal lógico 15 | `chnMask_4_15` | input | — | — | — |
| Video Param | `videoParameters_15` | button | — | — | — |
| Número de canal lógico 16 | `chnMask_4_16` | input | — | — | — |
| Video Param | `videoParameters_16` | button | — | — | — |

**Grupo: Canal 1 Video Param** (`customizeVideoStream1`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Modo de codificación de flujo en tiempo real | `streamCodingMode_1` | select | — | — | — |
| Personalizar Modo de codificación de flujo en tiempo real | `customizeStreamCodingMode_1` | input | 3 | (100~127) | — |
| Resolución de flujo en tiempo real | `streamResolution_1` | select | 9 | — | — |
| Personalizar Resolución de flujo en tiempo real | `customizeStreamResolution_1` | input | 3 | (100~127) | — |
| Intervalo de fotogramas clave de transmisión en tiempo real | `streamKeyframeInterval_1` | input | 4 | (1~1000) | — |
| Velocidad de fotogramas objetivo de transmisión en tiempo real | `streamingTargetFrameRate_1` | select | — | — | — |
| Tasa de bits objetivo de transmisión en tiempo real | `streamTargetBitRate_1` | input | 9 | (kbps）, , , (100~127), , (100~127), (1~1000),  , (kbps), , | — |
| Modo de codificación de secuencia de almacenamiento | `storeStreamEncodingMode_1` | select | — | — | — |
| Personalizar Modo de codificación de secuencia de almacenamiento | `customizeStoreStreamEncodingMode_1` | input | 3 | — | — |
| Resolución de flujo de almacenamiento | `storageStreamResolution_1` | select | — | — | — |
| Personalizar Resolución de flujo de almacenamiento | `customizeStorageStreamResolution_1` | input | 3 | — | — |
| Intervalo de fotogramas clave de secuencia de almacenamiento | `storageStreamKeyframeInterval_1` | input | 4 | — | — |
| Velocidad de cuadros de destino de la secuencia de almacenamiento | `storageStreamTargetFrameRate_1` | select | — | — | — |
| Velocidad de bits de destino de la secuencia de almacenamiento | `storageStreamTargetBitRate_1` | input | 9 | — | — |
| Configuración de superposición de subtítulos OSD | `OSDSubtitleOverlaySettings_1` | — | — | — | — |

**Grupo: Canal 2 Video Param** (`customizeVideoStream2`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Modo de codificación de flujo en tiempo real | `streamCodingMode_2` | select | — | — | — |
| Personalizar Modo de codificación de flujo en tiempo real | `customizeStreamCodingMode_2` | input | 3 | (100~127) | — |
| Resolución de flujo en tiempo real | `streamResolution_2` | select | 9 | — | — |
| Personalizar Resolución de flujo en tiempo real | `customizeStreamResolution_2` | input | 3 | (100~127) | — |
| Intervalo de fotogramas clave de transmisión en tiempo real | `streamKeyframeInterval_2` | input | 4 | (1~1000) | — |
| Velocidad de fotogramas objetivo de transmisión en tiempo real | `streamingTargetFrameRate_2` | select | — | — | — |
| Tasa de bits objetivo de transmisión en tiempo real | `streamTargetBitRate_2` | input | 9 | (kbps）, , , (100~127), , (100~127), (1~1000),  , (kbps), , | — |
| Modo de codificación de secuencia de almacenamiento | `storeStreamEncodingMode_2` | select | — | — | — |
| Personalizar Modo de codificación de secuencia de almacenamiento | `customizeStoreStreamEncodingMode_2` | input | 3 | — | — |
| Resolución de flujo de almacenamiento | `storageStreamResolution_2` | select | — | — | — |
| Personalizar Resolución de flujo de almacenamiento | `customizeStorageStreamResolution_2` | input | 3 | — | — |
| Intervalo de fotogramas clave de secuencia de almacenamiento | `storageStreamKeyframeInterval_2` | input | 4 | — | — |
| Velocidad de cuadros de destino de la secuencia de almacenamiento | `storageStreamTargetFrameRate_2` | select | — | — | — |
| Velocidad de bits de destino de la secuencia de almacenamiento | `storageStreamTargetBitRate_2` | input | 9 | — | — |
| Configuración de superposición de subtítulos OSD | `OSDSubtitleOverlaySettings_2` | — | — | — | — |

**Grupo: Canal 3 Video Param** (`customizeVideoStream3`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Modo de codificación de flujo en tiempo real | `streamCodingMode_3` | select | — | — | — |
| Personalizar Modo de codificación de flujo en tiempo real | `customizeStreamCodingMode_3` | input | 3 | (100~127) | — |
| Resolución de flujo en tiempo real | `streamResolution_3` | select | 9 | — | — |
| Personalizar Resolución de flujo en tiempo real | `customizeStreamResolution_3` | input | 3 | (100~127) | — |
| Intervalo de fotogramas clave de transmisión en tiempo real | `streamKeyframeInterval_3` | input | 4 | (1~1000) | — |
| Velocidad de fotogramas objetivo de transmisión en tiempo real | `streamingTargetFrameRate_3` | select | — | — | — |
| Tasa de bits objetivo de transmisión en tiempo real | `streamTargetBitRate_3` | input | 9 | (kbps）, , , (100~127), , (100~127), (1~1000),  , (kbps), , | — |
| Modo de codificación de secuencia de almacenamiento | `storeStreamEncodingMode_3` | select | — | — | — |
| Personalizar Modo de codificación de secuencia de almacenamiento | `customizeStoreStreamEncodingMode_3` | input | 3 | — | — |
| Resolución de flujo de almacenamiento | `storageStreamResolution_3` | select | — | — | — |
| Personalizar Resolución de flujo de almacenamiento | `customizeStorageStreamResolution_3` | input | 3 | — | — |
| Intervalo de fotogramas clave de secuencia de almacenamiento | `storageStreamKeyframeInterval_3` | input | 4 | — | — |
| Velocidad de cuadros de destino de la secuencia de almacenamiento | `storageStreamTargetFrameRate_3` | select | — | — | — |
| Velocidad de bits de destino de la secuencia de almacenamiento | `storageStreamTargetBitRate_3` | input | 9 | — | — |
| Configuración de superposición de subtítulos OSD | `OSDSubtitleOverlaySettings_3` | — | — | — | — |

**Grupo: Canal 4 Video Param** (`customizeVideoStream4`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Modo de codificación de flujo en tiempo real | `streamCodingMode_4` | select | — | — | — |
| Personalizar Modo de codificación de flujo en tiempo real | `customizeStreamCodingMode_4` | input | 3 | (100~127) | — |
| Resolución de flujo en tiempo real | `streamResolution_4` | select | 9 | — | — |
| Personalizar Resolución de flujo en tiempo real | `customizeStreamResolution_4` | input | 3 | (100~127) | — |
| Intervalo de fotogramas clave de transmisión en tiempo real | `streamKeyframeInterval_4` | input | 4 | (1~1000) | — |
| Velocidad de fotogramas objetivo de transmisión en tiempo real | `streamingTargetFrameRate_4` | select | — | — | — |
| Tasa de bits objetivo de transmisión en tiempo real | `streamTargetBitRate_4` | input | 9 | (kbps）, , , (100~127), , (100~127), (1~1000),  , (kbps), , | — |
| Modo de codificación de secuencia de almacenamiento | `storeStreamEncodingMode_4` | select | — | — | — |
| Personalizar Modo de codificación de secuencia de almacenamiento | `customizeStoreStreamEncodingMode_4` | input | 3 | — | — |
| Resolución de flujo de almacenamiento | `storageStreamResolution_4` | select | — | — | — |
| Personalizar Resolución de flujo de almacenamiento | `customizeStorageStreamResolution_4` | input | 3 | — | — |
| Intervalo de fotogramas clave de secuencia de almacenamiento | `storageStreamKeyframeInterval_4` | input | 4 | — | — |
| Velocidad de cuadros de destino de la secuencia de almacenamiento | `storageStreamTargetFrameRate_4` | select | — | — | — |
| Velocidad de bits de destino de la secuencia de almacenamiento | `storageStreamTargetBitRate_4` | input | 9 | — | — |
| Configuración de superposición de subtítulos OSD | `OSDSubtitleOverlaySettings_4` | — | — | — | — |

**Grupo: Canal 5 Video Param** (`customizeVideoStream5`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Modo de codificación de flujo en tiempo real | `streamCodingMode_5` | select | — | — | — |
| Personalizar Modo de codificación de flujo en tiempo real | `customizeStreamCodingMode_5` | input | 3 | (100~127) | — |
| Resolución de flujo en tiempo real | `streamResolution_5` | select | 9 | — | — |
| Personalizar Resolución de flujo en tiempo real | `customizeStreamResolution_5` | input | 3 | (100~127) | — |
| Intervalo de fotogramas clave de transmisión en tiempo real | `streamKeyframeInterval_5` | input | 4 | (1~1000) | — |
| Velocidad de fotogramas objetivo de transmisión en tiempo real | `streamingTargetFrameRate_5` | select | — | — | — |
| Tasa de bits objetivo de transmisión en tiempo real | `streamTargetBitRate_5` | input | 9 | (kbps）, , , (100~127), , (100~127), (1~1000),  , (kbps), , | — |
| Modo de codificación de secuencia de almacenamiento | `storeStreamEncodingMode_5` | select | — | — | — |
| Personalizar Modo de codificación de secuencia de almacenamiento | `customizeStoreStreamEncodingMode_5` | input | 3 | — | — |
| Resolución de flujo de almacenamiento | `storageStreamResolution_5` | select | — | — | — |
| Personalizar Resolución de flujo de almacenamiento | `customizeStorageStreamResolution_5` | input | 3 | — | — |
| Intervalo de fotogramas clave de secuencia de almacenamiento | `storageStreamKeyframeInterval_5` | input | 4 | — | — |
| Velocidad de cuadros de destino de la secuencia de almacenamiento | `storageStreamTargetFrameRate_5` | select | — | — | — |
| Velocidad de bits de destino de la secuencia de almacenamiento | `storageStreamTargetBitRate_5` | input | 9 | — | — |
| Configuración de superposición de subtítulos OSD | `OSDSubtitleOverlaySettings_5` | — | — | — | — |

**Grupo: Canal 6 Video Param** (`customizeVideoStream6`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Modo de codificación de flujo en tiempo real | `streamCodingMode_6` | select | — | — | — |
| Personalizar Modo de codificación de flujo en tiempo real | `customizeStreamCodingMode_6` | input | 3 | (100~127) | — |
| Resolución de flujo en tiempo real | `streamResolution_6` | select | 9 | — | — |
| Personalizar Resolución de flujo en tiempo real | `customizeStreamResolution_6` | input | 3 | (100~127) | — |
| Intervalo de fotogramas clave de transmisión en tiempo real | `streamKeyframeInterval_6` | input | 4 | (1~1000) | — |
| Velocidad de fotogramas objetivo de transmisión en tiempo real | `streamingTargetFrameRate_6` | select | — | — | — |
| Tasa de bits objetivo de transmisión en tiempo real | `streamTargetBitRate_6` | input | 9 | (kbps）, , , (100~127), , (100~127), (1~1000),  , (kbps), , | — |
| Modo de codificación de secuencia de almacenamiento | `storeStreamEncodingMode_6` | select | — | — | — |
| Personalizar Modo de codificación de secuencia de almacenamiento | `customizeStoreStreamEncodingMode_6` | input | 3 | — | — |
| Resolución de flujo de almacenamiento | `storageStreamResolution_6` | select | — | — | — |
| Personalizar Resolución de flujo de almacenamiento | `customizeStorageStreamResolution_6` | input | 3 | — | — |
| Intervalo de fotogramas clave de secuencia de almacenamiento | `storageStreamKeyframeInterval_6` | input | 4 | — | — |
| Velocidad de cuadros de destino de la secuencia de almacenamiento | `storageStreamTargetFrameRate_6` | select | — | — | — |
| Velocidad de bits de destino de la secuencia de almacenamiento | `storageStreamTargetBitRate_6` | input | 9 | — | — |
| Configuración de superposición de subtítulos OSD | `OSDSubtitleOverlaySettings_6` | — | — | — | — |

**Grupo: Canal 7 Video Param** (`customizeVideoStream7`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Modo de codificación de flujo en tiempo real | `streamCodingMode_7` | select | — | — | — |
| Personalizar Modo de codificación de flujo en tiempo real | `customizeStreamCodingMode_7` | input | 3 | (100~127) | — |
| Resolución de flujo en tiempo real | `streamResolution_7` | select | 9 | — | — |
| Personalizar Resolución de flujo en tiempo real | `customizeStreamResolution_7` | input | 3 | (100~127) | — |
| Intervalo de fotogramas clave de transmisión en tiempo real | `streamKeyframeInterval_7` | input | 4 | (1~1000) | — |
| Velocidad de fotogramas objetivo de transmisión en tiempo real | `streamingTargetFrameRate_7` | select | — | — | — |
| Tasa de bits objetivo de transmisión en tiempo real | `streamTargetBitRate_7` | input | 9 | (kbps）, , , (100~127), , (100~127), (1~1000),  , (kbps), , | — |
| Modo de codificación de secuencia de almacenamiento | `storeStreamEncodingMode_7` | select | — | — | — |
| Personalizar Modo de codificación de secuencia de almacenamiento | `customizeStoreStreamEncodingMode_7` | input | 3 | — | — |
| Resolución de flujo de almacenamiento | `storageStreamResolution_7` | select | — | — | — |
| Personalizar Resolución de flujo de almacenamiento | `customizeStorageStreamResolution_7` | input | 3 | — | — |
| Intervalo de fotogramas clave de secuencia de almacenamiento | `storageStreamKeyframeInterval_7` | input | 4 | — | — |
| Velocidad de cuadros de destino de la secuencia de almacenamiento | `storageStreamTargetFrameRate_7` | select | — | — | — |
| Velocidad de bits de destino de la secuencia de almacenamiento | `storageStreamTargetBitRate_7` | input | 9 | — | — |
| Configuración de superposición de subtítulos OSD | `OSDSubtitleOverlaySettings_7` | — | — | — | — |

**Grupo: Canal 8 Video Param** (`customizeVideoStream8`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Modo de codificación de flujo en tiempo real | `streamCodingMode_8` | select | — | — | — |
| Personalizar Modo de codificación de flujo en tiempo real | `customizeStreamCodingMode_8` | input | 3 | (100~127) | — |
| Resolución de flujo en tiempo real | `streamResolution_8` | select | 9 | — | — |
| Personalizar Resolución de flujo en tiempo real | `customizeStreamResolution_8` | input | 3 | (100~127) | — |
| Intervalo de fotogramas clave de transmisión en tiempo real | `streamKeyframeInterval_8` | input | 4 | (1~1000) | — |
| Velocidad de fotogramas objetivo de transmisión en tiempo real | `streamingTargetFrameRate_8` | select | — | — | — |
| Tasa de bits objetivo de transmisión en tiempo real | `streamTargetBitRate_8` | input | 9 | (kbps）, , , (100~127), , (100~127), (1~1000),  , (kbps), , | — |
| Modo de codificación de secuencia de almacenamiento | `storeStreamEncodingMode_8` | select | — | — | — |
| Personalizar Modo de codificación de secuencia de almacenamiento | `customizeStoreStreamEncodingMode_8` | input | 3 | — | — |
| Resolución de flujo de almacenamiento | `storageStreamResolution_8` | select | — | — | — |
| Personalizar Resolución de flujo de almacenamiento | `customizeStorageStreamResolution_8` | input | 3 | — | — |
| Intervalo de fotogramas clave de secuencia de almacenamiento | `storageStreamKeyframeInterval_8` | input | 4 | — | — |
| Velocidad de cuadros de destino de la secuencia de almacenamiento | `storageStreamTargetFrameRate_8` | select | — | — | — |
| Velocidad de bits de destino de la secuencia de almacenamiento | `storageStreamTargetBitRate_8` | input | 9 | — | — |
| Configuración de superposición de subtítulos OSD | `OSDSubtitleOverlaySettings_8` | — | — | — | — |

**Grupo: Canal 9 Video Param** (`customizeVideoStream9`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Modo de codificación de flujo en tiempo real | `streamCodingMode_9` | select | — | — | — |
| Personalizar Modo de codificación de flujo en tiempo real | `customizeStreamCodingMode_9` | input | 3 | (100~127) | — |
| Resolución de flujo en tiempo real | `streamResolution_9` | select | 9 | — | — |
| Personalizar Resolución de flujo en tiempo real | `customizeStreamResolution_9` | input | 3 | (100~127) | — |
| Intervalo de fotogramas clave de transmisión en tiempo real | `streamKeyframeInterval_9` | input | 4 | (1~1000) | — |
| Velocidad de fotogramas objetivo de transmisión en tiempo real | `streamingTargetFrameRate_9` | select | — | — | — |
| Tasa de bits objetivo de transmisión en tiempo real | `streamTargetBitRate_9` | input | 9 | (kbps）, , , (100~127), , (100~127), (1~1000),  , (kbps), , | — |
| Modo de codificación de secuencia de almacenamiento | `storeStreamEncodingMode_9` | select | — | — | — |
| Personalizar Modo de codificación de secuencia de almacenamiento | `customizeStoreStreamEncodingMode_9` | input | 3 | — | — |
| Resolución de flujo de almacenamiento | `storageStreamResolution_9` | select | — | — | — |
| Personalizar Resolución de flujo de almacenamiento | `customizeStorageStreamResolution_9` | input | 3 | — | — |
| Intervalo de fotogramas clave de secuencia de almacenamiento | `storageStreamKeyframeInterval_9` | input | 4 | — | — |
| Velocidad de cuadros de destino de la secuencia de almacenamiento | `storageStreamTargetFrameRate_9` | select | — | — | — |
| Velocidad de bits de destino de la secuencia de almacenamiento | `storageStreamTargetBitRate_9` | input | 9 | — | — |
| Configuración de superposición de subtítulos OSD | `OSDSubtitleOverlaySettings_9` | — | — | — | — |

**Grupo: Canal 10 Video Param** (`customizeVideoStream10`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Modo de codificación de flujo en tiempo real | `streamCodingMode_10` | select | — | — | — |
| Personalizar Modo de codificación de flujo en tiempo real | `customizeStreamCodingMode_10` | input | 3 | (100~127) | — |
| Resolución de flujo en tiempo real | `streamResolution_10` | select | 9 | — | — |
| Personalizar Resolución de flujo en tiempo real | `customizeStreamResolution_10` | input | 3 | (100~127) | — |
| Intervalo de fotogramas clave de transmisión en tiempo real | `streamKeyframeInterval_10` | input | 4 | (1~1000) | — |
| Velocidad de fotogramas objetivo de transmisión en tiempo real | `streamingTargetFrameRate_10` | select | — | — | — |
| Tasa de bits objetivo de transmisión en tiempo real | `streamTargetBitRate_10` | input | 9 | (kbps）, , , (100~127), , (100~127), (1~1000),  , (kbps), , | — |
| Modo de codificación de secuencia de almacenamiento | `storeStreamEncodingMode_10` | select | — | — | — |
| Personalizar Modo de codificación de secuencia de almacenamiento | `customizeStoreStreamEncodingMode_10` | input | 3 | — | — |
| Resolución de flujo de almacenamiento | `storageStreamResolution_10` | select | — | — | — |
| Personalizar Resolución de flujo de almacenamiento | `customizeStorageStreamResolution_10` | input | 3 | — | — |
| Intervalo de fotogramas clave de secuencia de almacenamiento | `storageStreamKeyframeInterval_10` | input | 4 | — | — |
| Velocidad de cuadros de destino de la secuencia de almacenamiento | `storageStreamTargetFrameRate_10` | select | — | — | — |
| Velocidad de bits de destino de la secuencia de almacenamiento | `storageStreamTargetBitRate_10` | input | 9 | — | — |
| Configuración de superposición de subtítulos OSD | `OSDSubtitleOverlaySettings_10` | — | — | — | — |

**Grupo: Canal 11 Video Param** (`customizeVideoStream11`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Modo de codificación de flujo en tiempo real | `streamCodingMode_11` | select | — | — | — |
| Personalizar Modo de codificación de flujo en tiempo real | `customizeStreamCodingMode_11` | input | 3 | (100~127) | — |
| Resolución de flujo en tiempo real | `streamResolution_11` | select | 9 | — | — |
| Personalizar Resolución de flujo en tiempo real | `customizeStreamResolution_11` | input | 3 | (100~127) | — |
| Intervalo de fotogramas clave de transmisión en tiempo real | `streamKeyframeInterval_11` | input | 4 | (1~1000) | — |
| Velocidad de fotogramas objetivo de transmisión en tiempo real | `streamingTargetFrameRate_11` | select | — | — | — |
| Tasa de bits objetivo de transmisión en tiempo real | `streamTargetBitRate_11` | input | 9 | (kbps）, , , (100~127), , (100~127), (1~1000),  , (kbps), , | — |
| Modo de codificación de secuencia de almacenamiento | `storeStreamEncodingMode_11` | select | — | — | — |
| Personalizar Modo de codificación de secuencia de almacenamiento | `customizeStoreStreamEncodingMode_11` | input | 3 | — | — |
| Resolución de flujo de almacenamiento | `storageStreamResolution_11` | select | — | — | — |
| Personalizar Resolución de flujo de almacenamiento | `customizeStorageStreamResolution_11` | input | 3 | — | — |
| Intervalo de fotogramas clave de secuencia de almacenamiento | `storageStreamKeyframeInterval_11` | input | 4 | — | — |
| Velocidad de cuadros de destino de la secuencia de almacenamiento | `storageStreamTargetFrameRate_11` | select | — | — | — |
| Velocidad de bits de destino de la secuencia de almacenamiento | `storageStreamTargetBitRate_11` | input | 9 | — | — |
| Configuración de superposición de subtítulos OSD | `OSDSubtitleOverlaySettings_11` | — | — | — | — |

**Grupo: Canal 12 Video Param** (`customizeVideoStream12`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Modo de codificación de flujo en tiempo real | `streamCodingMode_12` | select | — | — | — |
| Personalizar Modo de codificación de flujo en tiempo real | `customizeStreamCodingMode_12` | input | 3 | (100~127) | — |
| Resolución de flujo en tiempo real | `streamResolution_12` | select | 9 | — | — |
| Personalizar Resolución de flujo en tiempo real | `customizeStreamResolution_12` | input | 3 | (100~127) | — |
| Intervalo de fotogramas clave de transmisión en tiempo real | `streamKeyframeInterval_12` | input | 4 | (1~1000) | — |
| Velocidad de fotogramas objetivo de transmisión en tiempo real | `streamingTargetFrameRate_12` | select | — | — | — |
| Tasa de bits objetivo de transmisión en tiempo real | `streamTargetBitRate_12` | input | 9 | (kbps）, , , (100~127), , (100~127), (1~1000),  , (kbps), , | — |
| Modo de codificación de secuencia de almacenamiento | `storeStreamEncodingMode_12` | select | — | — | — |
| Personalizar Modo de codificación de secuencia de almacenamiento | `customizeStoreStreamEncodingMode_12` | input | 3 | — | — |
| Resolución de flujo de almacenamiento | `storageStreamResolution_12` | select | — | — | — |
| Personalizar Resolución de flujo de almacenamiento | `customizeStorageStreamResolution_12` | input | 3 | — | — |
| Intervalo de fotogramas clave de secuencia de almacenamiento | `storageStreamKeyframeInterval_12` | input | 4 | — | — |
| Velocidad de cuadros de destino de la secuencia de almacenamiento | `storageStreamTargetFrameRate_12` | select | — | — | — |
| Velocidad de bits de destino de la secuencia de almacenamiento | `storageStreamTargetBitRate_12` | input | 9 | — | — |
| Configuración de superposición de subtítulos OSD | `OSDSubtitleOverlaySettings_12` | — | — | — | — |

**Grupo: Canal 13 Video Param** (`customizeVideoStream13`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Modo de codificación de flujo en tiempo real | `streamCodingMode_13` | select | — | — | — |
| Personalizar Modo de codificación de flujo en tiempo real | `customizeStreamCodingMode_13` | input | 3 | (100~127) | — |
| Resolución de flujo en tiempo real | `streamResolution_13` | select | 9 | — | — |
| Personalizar Resolución de flujo en tiempo real | `customizeStreamResolution_13` | input | 3 | (100~127) | — |
| Intervalo de fotogramas clave de transmisión en tiempo real | `streamKeyframeInterval_13` | input | 4 | (1~1000) | — |
| Velocidad de fotogramas objetivo de transmisión en tiempo real | `streamingTargetFrameRate_13` | select | — | — | — |
| Tasa de bits objetivo de transmisión en tiempo real | `streamTargetBitRate_13` | input | 9 | (kbps）, , , (100~127), , (100~127), (1~1000),  , (kbps), , | — |
| Modo de codificación de secuencia de almacenamiento | `storeStreamEncodingMode_13` | select | — | — | — |
| Personalizar Modo de codificación de secuencia de almacenamiento | `customizeStoreStreamEncodingMode_13` | input | 3 | — | — |
| Resolución de flujo de almacenamiento | `storageStreamResolution_13` | select | — | — | — |
| Personalizar Resolución de flujo de almacenamiento | `customizeStorageStreamResolution_13` | input | 3 | — | — |
| Intervalo de fotogramas clave de secuencia de almacenamiento | `storageStreamKeyframeInterval_13` | input | 4 | — | — |
| Velocidad de cuadros de destino de la secuencia de almacenamiento | `storageStreamTargetFrameRate_13` | select | — | — | — |
| Velocidad de bits de destino de la secuencia de almacenamiento | `storageStreamTargetBitRate_13` | input | 9 | — | — |
| Configuración de superposición de subtítulos OSD | `OSDSubtitleOverlaySettings_13` | — | — | — | — |

**Grupo: Canal 14 Video Param** (`customizeVideoStream14`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Modo de codificación de flujo en tiempo real | `streamCodingMode_14` | select | — | — | — |
| Personalizar Modo de codificación de flujo en tiempo real | `customizeStreamCodingMode_14` | input | 3 | (100~127) | — |
| Resolución de flujo en tiempo real | `streamResolution_14` | select | 9 | — | — |
| Personalizar Resolución de flujo en tiempo real | `customizeStreamResolution_14` | input | 3 | (100~127) | — |
| Intervalo de fotogramas clave de transmisión en tiempo real | `streamKeyframeInterval_14` | input | 4 | (1~1000) | — |
| Velocidad de fotogramas objetivo de transmisión en tiempo real | `streamingTargetFrameRate_14` | select | — | — | — |
| Tasa de bits objetivo de transmisión en tiempo real | `streamTargetBitRate_14` | input | 9 | (kbps）, , , (100~127), , (100~127), (1~1000),  , (kbps), , | — |
| Modo de codificación de secuencia de almacenamiento | `storeStreamEncodingMode_14` | select | — | — | — |
| Personalizar Modo de codificación de secuencia de almacenamiento | `customizeStoreStreamEncodingMode_14` | input | 3 | — | — |
| Resolución de flujo de almacenamiento | `storageStreamResolution_14` | select | — | — | — |
| Personalizar Resolución de flujo de almacenamiento | `customizeStorageStreamResolution_14` | input | 3 | — | — |
| Intervalo de fotogramas clave de secuencia de almacenamiento | `storageStreamKeyframeInterval_14` | input | 4 | — | — |
| Velocidad de cuadros de destino de la secuencia de almacenamiento | `storageStreamTargetFrameRate_14` | select | — | — | — |
| Velocidad de bits de destino de la secuencia de almacenamiento | `storageStreamTargetBitRate_14` | input | 9 | — | — |
| Configuración de superposición de subtítulos OSD | `OSDSubtitleOverlaySettings_14` | — | — | — | — |

**Grupo: Canal 15 Video Param** (`customizeVideoStream15`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Modo de codificación de flujo en tiempo real | `streamCodingMode_15` | select | — | — | — |
| Personalizar Modo de codificación de flujo en tiempo real | `customizeStreamCodingMode_15` | input | 3 | (100~127) | — |
| Resolución de flujo en tiempo real | `streamResolution_15` | select | 9 | — | — |
| Personalizar Resolución de flujo en tiempo real | `customizeStreamResolution_15` | input | 3 | (100~127) | — |
| Intervalo de fotogramas clave de transmisión en tiempo real | `streamKeyframeInterval_15` | input | 4 | (1~1000) | — |
| Velocidad de fotogramas objetivo de transmisión en tiempo real | `streamingTargetFrameRate_15` | select | — | — | — |
| Tasa de bits objetivo de transmisión en tiempo real | `streamTargetBitRate_15` | input | 9 | (kbps）, , , (100~127), , (100~127), (1~1000),  , (kbps), , | — |
| Modo de codificación de secuencia de almacenamiento | `storeStreamEncodingMode_15` | select | — | — | — |
| Personalizar Modo de codificación de secuencia de almacenamiento | `customizeStoreStreamEncodingMode_15` | input | 3 | — | — |
| Resolución de flujo de almacenamiento | `storageStreamResolution_15` | select | — | — | — |
| Personalizar Resolución de flujo de almacenamiento | `customizeStorageStreamResolution_15` | input | 3 | — | — |
| Intervalo de fotogramas clave de secuencia de almacenamiento | `storageStreamKeyframeInterval_15` | input | 4 | — | — |
| Velocidad de cuadros de destino de la secuencia de almacenamiento | `storageStreamTargetFrameRate_15` | select | — | — | — |
| Velocidad de bits de destino de la secuencia de almacenamiento | `storageStreamTargetBitRate_15` | input | 9 | — | — |
| Configuración de superposición de subtítulos OSD | `OSDSubtitleOverlaySettings_15` | — | — | — | — |

**Grupo: Canal 16 Video Param** (`customizeVideoStream16`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Modo de codificación de flujo en tiempo real | `streamCodingMode_16` | select | — | — | — |
| Personalizar Modo de codificación de flujo en tiempo real | `customizeStreamCodingMode_16` | input | 3 | (100~127) | — |
| Resolución de flujo en tiempo real | `streamResolution_16` | select | 9 | — | — |
| Personalizar Resolución de flujo en tiempo real | `customizeStreamResolution_16` | input | 3 | (100~127) | — |
| Intervalo de fotogramas clave de transmisión en tiempo real | `streamKeyframeInterval_16` | input | 4 | (1~1000) | — |
| Velocidad de fotogramas objetivo de transmisión en tiempo real | `streamingTargetFrameRate_16` | select | — | — | — |
| Tasa de bits objetivo de transmisión en tiempo real | `streamTargetBitRate_16` | input | 9 | (kbps）, , , (100~127), , (100~127), (1~1000),  , (kbps), , | — |
| Modo de codificación de secuencia de almacenamiento | `storeStreamEncodingMode_16` | select | — | — | — |
| Personalizar Modo de codificación de secuencia de almacenamiento | `customizeStoreStreamEncodingMode_16` | input | 3 | — | — |
| Resolución de flujo de almacenamiento | `storageStreamResolution_16` | select | — | — | — |
| Personalizar Resolución de flujo de almacenamiento | `customizeStorageStreamResolution_16` | input | 3 | — | — |
| Intervalo de fotogramas clave de secuencia de almacenamiento | `storageStreamKeyframeInterval_16` | input | 4 | — | — |
| Velocidad de cuadros de destino de la secuencia de almacenamiento | `storageStreamTargetFrameRate_16` | select | — | — | — |
| Velocidad de bits de destino de la secuencia de almacenamiento | `storageStreamTargetBitRate_16` | input | 9 | — | — |
| Configuración de superposición de subtítulos OSD | `OSDSubtitleOverlaySettings_16` | — | — | — | — |

#### Pestaña 12: Despertar (Configuración de despertar) (`loadWakeUpConfigPage`)


**Grupo: Palabra de máscara de alarma relacionada con el vídeo** (`VideoEelatedAlarmMaskWord`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Bandera de palabra de máscara | `MaskWordFlag` | — | — | — | — |

**Grupo: Configuración de parámetros de alarma de análisis de imagen** (`ImageAnalysisAlarmParameterSetting`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Capacidad de carga del vehículo | `VehicleLoadCapacity` | input | 15 | (0~255) Los pasajeros transportan a los pasajeros para determinar el número de pasajeros, y cuando los resultados del análisis de video exceden, se genera una alarma. | P123.P1 |
| Umbral de fatiga | `FatigueThreshold` | input | 15 | (0~255) Umbral de alarma de conducción de fatiga de análisis de video, cuando ocurre una alarma | P123.P2 |

**Grupo: Configuración del modo de activación y desactivación del terminal** (`TerminalSleepWakeModeSetting`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Activar configuración | `TerminalSleepWakeModeSetting_yes` | input | — | — | — |
| Modo de activación | `Wake_mode` | — | — | — | — |
| Despertar condicional | `ConditionalWakeUp` | — | — | — | — |
| Personalizar Tiempo  Despertar | `customizeTimeWake` | — | — | — | — |
| Despertar programado | `TimedWakeUp` | — | — | — | — |
| Personalizar Tiempo  Despertar 1 | `customizeTimeWake1` | div | — | — | — |
| Personalizar Tiempo  Despertar 2 | `customizeTimeWake2` | div | — | — | — |
| Personalizar Tiempo  Despertar 3 | `customizeTimeWake3` | div | — | — | — |
| Personalizar Tiempo  Despertar 4 | `customizeTimeWake4` | div | — | — | — |

#### Pestaña 13: Active Safety Parameters (en) (`loadSafetyConfigPage`)


**Grupo: Active Safety Parameters (en)** (`safetyModeSetting`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Dirección MAC | `macLocation` | — | — | — | — |
| Extended Manufacturer ID (en) | `extendedManufacturerId` | input | 7 | — | — |
| Extension Terminal Model (en) | `extendedTerminalModel` | input | 30 | — | — |
| Road Network Diagram Basic Info (en) | `roadNetworkDiagram` | textArea | 255 | — | 65283 |
| Load Basic Info (en) | `loadBasicInformation` | textArea | 255 | — | 65284 |

#### Tabla de claves enviadas por `preSetParamConfigInfo` (808)
| Pestaña | Clave (`vehi_data[..]`) | Concepto (comentario del código) | Control(es) | Validación cliente |
|---|---|---|---|---|
| 0 Configuración de dispositivos | `129` | Provincial ID | `input-provincialId` | >65535 |
| 0 Configuración de dispositivos | `130` | Municipal ID | `input-cityId` | >65535 |
| 0 Configuración de dispositivos | `131` | number plate | `input-schCarnum` | — |
| 0 Configuración de dispositivos | `132` | license plate color | `select-licensePlateType` | — |
| 0 Configuración de dispositivos | `1` | Terminal heartbeat sending interval | `input-heartbeatTransmissionInterval` | — |
| 0 Configuración de dispositivos | `2` | TCP message response timeout | `input-TCPMessageResponseTimeout` | — |
| 0 Configuración de dispositivos | `3` | Number of TCP message retransmissions | `input-TCPNumberRetransmissions` | — |
| 0 Configuración de dispositivos | `4` | UDP message response timeout | `input-UDPMessageResponseTimeout` | — |
| 0 Configuración de dispositivos | `5` | UDP message retransmission times | `input-UDPNumberRetransmissions` | — |
| 0 Configuración de dispositivos | `6` | SMS message response timeout | `input-SMSMessageResponseTimeout` | — |
| 0 Configuración de dispositivos | `7` | SMS message retransmission times | `input-SMSNumberRetransmissions` | — |
| 1 Configuración de llamada / monitorización | `69` | Answering method | `select-enableEettings` | — |
| 1 Configuración de llamada / monitorización | `70` | Maximum call time per call | `input-MaximumCallTime` | — |
| 1 Configuración de llamada / monitorización | `71` | Maximum call time per month | `input-MaximumMonthlyCallTime` | — |
| 1 Configuración de llamada / monitorización | `72` | Monitor phone number | `input-MonitorPhoneNumbers` | — |
| 1 Configuración de llamada / monitorización | `73` | Supervision platform privileged SMS number | `input-SMSNumber` | — |
| 1 Configuración de llamada / monitorización | `112` | Image/video quality | `select-ImageVideoQuality` | — |
| 1 Configuración de llamada / monitorización | `113` | brightness | `input-brightness` | >255 |
| 1 Configuración de llamada / monitorización | `114` | Contrast | `input-contrastRatio` | >127 |
| 1 Configuración de llamada / monitorización | `115` | saturation | `input-saturation` | >127 |
| 1 Configuración de llamada / monitorización | `116` | Chroma | `input-chroma` | >255 |
| 1 Configuración de llamada / monitorización | `64` | Monitoring platform phone number | `input-phoneMonitoringPlatform` | — |
| 1 Configuración de llamada / monitorización | `65` | Reset phone number | `input-ResetPhoneNumber` | — |
| 1 Configuración de llamada / monitorización | `66` | Factory reset phone number | `input-phoneFactorySetting` | — |
| 1 Configuración de llamada / monitorización | `67` | Monitoring platform SMS phone number | `input-phoneMonitoringPlatformSMS` | — |
| 1 Configuración de llamada / monitorización | `68` | Accept terminal SMS text alarm number | `input-TextAlarmNumber` | — |
| 2 Vehiculo | `39` | Reporting interval during sleep | `input-sleepInterval` | — |
| 2 Vehiculo | `40` | Reporting interval during emergency alarm | `input-urgentAlarmInterval` | ==0 |
| 2 Vehiculo | `41` | Default interval | `input-defaultInterval` | ==0 |
| 2 Vehiculo | `34` | Driver not logged in reporting time interval | `input-notLoggedInterval` | ==0 |
| 2 Vehiculo | `46` | Report distance interval while sleeping | `input-sleepDistance` | ==0 |
| 2 Vehiculo | `47` | Reporting distance interval during emergency alarm | `input-urgentAlarmDistance` | ==0 |
| 2 Vehiculo | `44` | Default distance interval | `input-defaultDistance` | ==0 |
| 2 Vehiculo | `45` | Driver not logged in reporting distance interval | `input-notLoggedDistance` | ==0 |
| 2 Vehiculo | `48` | Inflection point compensation angle | `input-inflectionAngle` | >179 |
| 2 Vehiculo | `85` | top speed | `input-maxSpeed` | — |
| 2 Vehiculo | `86` | Speeding duration | `input-overSpeedTime` | — |
| 2 Vehiculo | `128` | vehicle odometer reading | `input-liChengNum` | — |
| 2 Vehiculo | `88` | Current accumulated driving time | `input-totalDriveTime` | — |
| 2 Vehiculo | `87` | continuous driving time | `input-continueDriveTime` | >14400 |
| 2 Vehiculo | `90` | Maximum parking time | `input-maxParkTime` | — |
| 2 Vehiculo | `89` | minimum rest time | `input-minRestTime` | <1200 |
| 2 Vehiculo | `91` | Speed ​​warning difference | `input-OverspeedWarningDifference` | >51711 |
| 2 Vehiculo | `92` | Fatigue driving warning difference | `input-FatigueDrivingWarningDifference` | >6883 |
| 2 Vehiculo | `32` | Location reporting strategy | `select-LocationReportingStrategy` | — |
| 2 Vehiculo | `33` | location reporting solution | `select-LocationReportingSolution` | — |
| 3 Configuración del servidor | `16` | Main server APN | `input-ServerAPN` | — |
| 3 Configuración del servidor | `17` | Main server wireless communication dial-up user name | `input-WirelessCallUsername` | — |
| 3 Configuración del servidor | `18` | Primary server wireless communication dial-up password | `input-WirelessCallPsw` | — |
| 3 Configuración del servidor | `19` | Main server address | `input-PrimaryServerAddress` | — |
| 3 Configuración del servidor | `20` | Backup Server APN | `input-BackupServerAPN` | — |
| 3 Configuración del servidor | `21` | Backup server wireless communication dial-up user name | `input-BackupWirelessCallUsername` | — |
| 3 Configuración del servidor | `22` | Backup server wireless communication dial-up password | `input-BackupWirelessCallPsw` | — |
| 3 Configuración del servidor | `23` | Backup server address | `input-BackupPrimaryServerAddress` | — |
| 3 Configuración del servidor | `24` | Server TCP port | `input-ServerTCPPort` | >65535 |
| 3 Configuración del servidor | `25` | Server UDP port | `input-ServerUDPPort` | >65535 |
| 3 Configuración del servidor | `26` | Road transport certificate IC card authentication main server IP address or domain name | `input-ICCertificationServerIP` | — |
| 3 Configuración del servidor | `27` | Road Transport Certificate IC Card Authentication Main Server TCP Port | `input-ICCertificationTCPPort` | >65535 |
| 3 Configuración del servidor | `28` | Road transport certificate IC card authentication main server UDP port | `input-ICCertificationUDPPort` | >65535 |
| 3 Configuración del servidor | `29` | Road Transport Certificate IC Card Authentication Backup Server IP Address or Domain Name | `input-ICCertificationBackupServerIP` | — |
| 4 Configuración del servidor secundario | `35` | Slave server APN, wireless communication dial-up access point | `input-secondaryServerAPN` | — |
| 4 Configuración del servidor secundario | `36` | Dial username from server wireless communication | `input-secondaryWirelessCallUsername` | — |
| 4 Configuración del servidor secundario | `37` | Dial password from server wireless communication | `input-secondaryWirelessCallPsw` | — |
| 4 Configuración del servidor secundario | `38` | Slave server address (ip or domain name) | `input-secondaryPrimaryServerAddress` | — |
| 5 Sistema de alarma | `80` | Alarm mask word | — | — |
| 5 Sistema de alarma | `81` | Alarm sending document SMS switch | — | — |
| 5 Sistema de alarma | `82` | Alarm shooting switch | — | — |
| 5 Sistema de alarma | `83` | alarm shooting storage sign | — | — |
| 5 Sistema de alarma | `84` | key sign | — | — |
| 5 Sistema de alarma | `49` | Electronic fence radius | `input-ElectronicFenceRadius` | >65535 |
| 5 Sistema de alarma | `P50` | Illegal driving time period | — | — |
| 5 Sistema de alarma | `P50.P1` | Illegal driving time period | — | — |
| 5 Sistema de alarma | `P50.P2` | Illegal driving time period | — | — |
| 5 Sistema de alarma | `P50.P3` | Illegal driving time period | — | — |
| 5 Sistema de alarma | `P50.P4` | Illegal driving time period | — | — |
| 5 Sistema de alarma | `93` | Collision time Collision acceleration | — | — |
| 5 Sistema de alarma | `94` | Rollover angle | `input-RolloverAngle` | — |
| 6 Configuración de fotos | `100` | Scheduled photo settings | — | — |
| 6 Configuración de fotos | `101` | Fixed distance photo settings | — | — |
| 7 Configuración GNSS | `145` | baud rate | `select-paramPTZBaud` | — |
| 7 Configuración GNSS | `146` | Data output frequency | `select-dataOutputFrequency` | — |
| 7 Configuración GNSS | `147` | Data collection frequency | `input-dataAcquisitionFrequency` | — |
| 7 Configuración GNSS | `148` | Data upload method | — | — |
| 7 Configuración GNSS | `149` | Data upload settings | `input-dataUploadSettings` | — |
| 7 Configuración GNSS | `144` | GNSS positioning mode | — | — |
| 8 Configuración bus CAN | `256` | CAN bus channel 1 acquisition time interval | `input-CAN1AcquisitionInterval` | >2147483647 |
| 8 Configuración bus CAN | `257` | CAN bus channel 1 upload time interval | `input-CAN1UploadInterval` | >65535 |
| 8 Configuración bus CAN | `258` | CAN bus channel 2 acquisition time interval | `input-CAN2AcquisitionInterval` | >2147483647 |
| 8 Configuración bus CAN | `259` | CAN bus channel 2 upload time interval | `input-CAN2UploadInterval` | >65535 |
| 8 Configuración bus CAN | `P272` | CAN bus ID separate collection settings | — | — |
| 8 Configuración bus CAN | `P272.P8` | CAN bus ID separate collection settings | — | — |
| 8 Configuración bus CAN | `P272.P7` | CAN bus ID separate collection settings | — | — |
| 8 Configuración bus CAN | `P272.P6` | CAN bus ID separate collection settings | — | — |
| 8 Configuración bus CAN | `P272.P5` | CAN bus ID separate collection settings | — | — |
| 8 Configuración bus CAN | `P272.P4` | CAN bus ID separate collection settings | — | — |
| 8 Configuración bus CAN | `P272.P3` | CAN bus ID separate collection settings | — | — |
| 8 Configuración bus CAN | `P272.P2` | CAN bus ID separate collection settings | — | — |
| 8 Configuración bus CAN | `P272.P1` | CAN bus ID separate collection settings | — | — |
| 9 Video Param | `P117` | Video parameter module | — | — |
| 9 Video Param | `P117.P1` | Video parameter module | `select-streamCodingMode`, `input-customizeStreamCodingMode` | — |
| 9 Video Param | `P117.P2` | Video parameter module | `select-streamResolution`, `input-customizeStreamResolution` | — |
| 9 Video Param | `P117.P3` | Video parameter module | `input-streamKeyframeInterval` | — |
| 9 Video Param | `P117.P4` | Video parameter module | `select-streamingTargetFrameRate` | — |
| 9 Video Param | `P117.P5` | Video parameter module | `input-streamTargetBitRate` | — |
| 9 Video Param | `P117.P6` | Video parameter module | `select-storeStreamEncodingMode`, `input-customizeStoreStreamEncodingMode` | — |
| 9 Video Param | `P117.P7` | Video parameter module | `select-storageStreamResolution`, `input-customizeStorageStreamResolution` | — |
| 9 Video Param | `P117.P8` | Video parameter module | `input-storageStreamKeyframeInterval` | — |
| 9 Video Param | `P117.P9` | Video parameter module | `select-storageStreamTargetFrameRate` | — |
| 9 Video Param | `P117.P10` | Video parameter module | `input-storageStreamTargetBitRate` | — |
| 9 Video Param | `P117.P11` | Video parameter module | — | — |
| 9 Video Param | `P117.P12` | Video parameter module | — | — |
| 10 Lista de canales de audio y video | `P118` | Audio and video channel list | — | — |
| 10 Lista de canales de audio y video | `P118.P1` | Audio and video channel list | `select-audioVideoChannelsNumber` | — |
| 10 Lista de canales de audio y video | `P118.P2` | Audio and video channel list | `select-audioChannelsNumber` | — |
| 10 Lista de canales de audio y video | `P118.P3` | Audio and video channel list | `select-videoChannelsNumber_1` | — |
| 11 Otros parámetros | `P121` | Special alarm recording occupies the main memory storage threshold percentage | — | — |
| 11 Otros parámetros | `P121.P1` | Special alarm recording occupies the main memory storage threshold percentage | `input-StorageThreshold` | — |
| 11 Otros parámetros | `P121.P2` | Special alarm recording occupies the main memory storage threshold percentage | `input-alarmSpeedTime` | — |
| 11 Otros parámetros | `P121.P3` | Special alarm recording occupies the main memory storage threshold percentage | `input-StartTime` | — |
| 11 Otros parámetros | `P119` | Individual video channel parameter configuration | — | — |
| 11 Otros parámetros | `P119.P1` | Individual video channel parameter configuration | `select-videoChannelsNumber_2` | — |
| 12 Despertar (Configuración de despertar) | `122` | Masked word flag | — | — |
| 12 Despertar (Configuración de despertar) | `P123` | Image analysis alarm parameter settings | — | >255 |
| 12 Despertar (Configuración de despertar) | `P123.P1` | Image analysis alarm parameter settings | `input-VehicleLoadCapacity` | >255 |
| 12 Despertar (Configuración de despertar) | `P123.P2` | Image analysis alarm parameter settings | `input-FatigueThreshold` | >255 |
| 12 Despertar (Configuración de despertar) | `P124` | Terminal sleep wakeup mode setting | — | — |
| 12 Despertar (Configuración de despertar) | `P124.P1` | Terminal sleep wakeup mode setting | — | — |
| 12 Despertar (Configuración de despertar) | `P124.P2` | Terminal sleep wakeup mode setting | — | — |
| 12 Despertar (Configuración de despertar) | `P124.P3` | Terminal sleep wakeup mode setting | — | — |
| 12 Despertar (Configuración de despertar) | `P124.P4` | Terminal sleep wakeup mode setting | — | — |
| 12 Despertar (Configuración de despertar) | `P124.P5` | Determine whether it is disabled | — | — |
| 12 Despertar (Configuración de despertar) | `P124.P6` | Determine whether it is disabled | — | — |
| 12 Despertar (Configuración de despertar) | `P124.P7` | Determine whether it is disabled | — | — |
| 12 Despertar (Configuración de despertar) | `P124.P8` | Determine whether it is disabled | — | — |
| 12 Despertar (Configuración de despertar) | `P124.P9` | Determine whether it is disabled | — | — |
| 12 Despertar (Configuración de despertar) | `P124.P10` | Determine whether it is disabled | — | — |
| 12 Despertar (Configuración de despertar) | `P124.P11` | Determine whether it is disabled | — | — |
| 12 Despertar (Configuración de despertar) | `P124.P12` | Determine whether it is disabled | — | — |
| 13 Active Safety Parameters (en) | `P65280` | Active safety parameters | — | — |
| 13 Active Safety Parameters (en) | `P65280.ExtendedProtocol` | write to death 7 | — | — |
| 13 Active Safety Parameters (en) | `P65282` | Extended terminal model | — | — |
| 13 Active Safety Parameters (en) | `P65282.P1` | Extended terminal model | — | — |
| 13 Active Safety Parameters (en) | `P65281` | extended id | — | — |
| 13 Active Safety Parameters (en) | `65283` | Road Network | `textArea-roadNetworkDiagram` | — |
| 13 Active Safety Parameters (en) | `65284` | load | `textArea-loadBasicInformation` | — |

### 9.6 Parámetros JT/T 905 (`deviceParamConfig_905.html`, 8 pestañas, 239 campos declarados)
Pestañas (orden de `#search-list`): 0 Configuración de dispositivos, 1 llamada/monitorización, 2 vehículo, 3 servidor, 4 servidor secundario, 5 alarma ("Sistema de alarma"), 6 fotos, 7 lista de canales A/V. Misma mecánica (`-yes`, `Command 33027/33028`, `2/74`); sin estructuras `P*`: todo con claves numéricas.

#### Catálogos de selects (init* en `deviceParamConfig_905.js`)
- `initStrategy`: 0=RPT temporizado; 1=Distancia RPT; 2=RPT cronometrado y de distancia
- `initSolution`: 0=Según el estado de ACC; 1=Según el estado del camión pesado y vacío; 2=Según el estado de inicio de sesión y el estado de ACC; 3=Según el estado de inicio de sesión y el estado de vehículos pesados ​​y vacíos
- `initConfig`: 0=Respuesta automática; 1=(ACC) -ON: Respuesta automática / OFF: Respuesta manual
- `initFrameRate`: i=i 1
- `initCoding`: 0=0:CBR Tasa de bits fija; 1=1:VBR Tasa de bits variable; 2=2:ABR Tasa de bits promedio
- `initvideoResolution`: 1=CIF; 2=WCIF; 3=D1; 4=WD1; 5=720P; 6=1080P
- `initRecordingMode`: 1=Grabación completa; 2=Grabación en el flop
- `initStoreType`: 1=Transmisión de video; 2=Flujo compuesto de audio y video
- `initVideoMode`: 0=Sin instalación; 1=Desactivar grabación; 2=Grabación de video del curso completo; 3=Video de camiones pesados
- `initSensitivity`: 0=1( Más sensible ); 1=2; 2=3; 3=4; 4=5
- `initProtocolMode`: 0=TCP; 1=UDP
- `initPhotoMode`: 0=No habilitar; 1=Viaje completo; 2=Bajo carga pesada
- `initResolution`: 0=320*240; 1=640*480; 2=800*600; 3=1024*768; 4=1280*960; 5=1920*1080
- `initVolume`: 0=0; 1=1; 2=2; 3=3; 4=4; 5=5; 6=6; 7=7; 8=8; 9=9
- `initImage`: 0=1; 1=2; 2=3; 3=4; 4=5; 5=6; 6=7; 7=8; 8=9; 9=10
- `initPlate`: 0=Tarjeta Azul; 1=Tarjeta Amarilla; 2=Tarjeta Negra; 3=Tarjeta Blanca; 4=Verde; 5=Otro

#### Pestañas, grupos y campos

#### Pestaña 0: Configuración de dispositivos (`loadDevicesConfigPage`)


**Grupo: Configuración de parámetros de registro** (`paramRegistration`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| ID provincial | `provincialId` | input | 3 | (1~255) | 129 |
| ID de ciudad | `cityId` | input | 3 | (1~255) | 130 |
| Placa | `schCarnum` | input | 9 | (Menos de 10 bits) Eliminar abreviaturas de provincia | 148 |

**Grupo: Configuración de parámetros de enlace de terminal** (`paramTerminalLinkSettings`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Intervalo de envío de latido de ISU | `ISUheartbeatTransmissionInterval` | input | 6 | (0~999999) (segundo) | 1 |
| TCP Tiempo de espera de respuesta de mensaje | `TCPMessageResponseTimeout` | input | 6 | (0~999999) (segundo) | 2 |
| TCP Nº de retransmisiones de mensajes | `TCPNumberRetransmissions` | input | 6 | (0~999999) | 3 |
| SMS Tiempo de espera de respuesta de mensaje | `SMSMessageResponseTimeout` | input | 6 | (0~999999) (segundo) | 4 |
| SMS Nº de retransmisiones de mensajes | `SMSNumberRetransmissions` | input | 6 | (0~999999) | 5 |
| Modo de grabación ISU | `ISU_RecordingMode` | select | — | — | 160 |
| Longitud máxima del archivo de grabación ISU | `MaximumRecordingFile` | input | 3 | (1~255 Minuto ) | 161 |
| Intervalo de latidos de LCD | `LCD_heartbeatInterval` | input | 2 | (1~60 Segundos ) | 162 |
| Intervalo de latidos del LED | `LED_heartbeatInterval` | input | 3 | (0~255 Segundos ) | 163 |

**Grupo: Taxi** (`vehicleTaxi`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Límites en el número de veces que funciona el dispositivo de medición | `LimitsNumberTimesMeteringDevice` | input | 4 | (0~9999);0 No significa restricciones | 144 |
| Límite de tiempo del dispositivo de medición | `TimeLimitOfMeteringDevice` | input | 10 | (YYYYMMDDhh);0000000000 No significa restricciones | 145 |
| Número de licencia de operación comercial de taxis | `TaxiBusinessOperationLicenseNumber` | input | 32 | — | 146 |
| Abreviatura del negocio de taxis | `TaxiBusinessAbbreviation` | input | 32 | — | 147 |
| Cambiar lista de dirección de turnos | `changeShiftsDirectionList` | input | 32 | Separado por un punto y coma, hasta 20 bytes en la dirección de cada ubicación | 149 |
| Frame No. | `FrameNumber` | input | 32 | — | 150 |
| Color de Vehiculo | `licensePlateType` | input | 32 | — | 151 |
| Número único de dispositivo de medición | `UniqueNumberOfMeteringDevice` | input | 10 | — | 152 |

#### Pestaña 1: Configuración de llamada / monitorización (`loadMonitorConfigPage`)


**Grupo: Configuración de parámetros de límite de llamadas** (`paramRestrictionSettings`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Estrategia de respuesta de llamadas de ISU | `ISU_callAnsweringStrategy` | select | — | — | 69 |
| Tiempo máximo de llamada por llamada | `MaximumCallTime` | input | 5 | (seg.) | 70 |
| Tiempo máximo de llamada mensual | `MaximumMonthlyCallTime` | input | 5 | (seg.) | 71 |
| Longitud de la corneta del teléfono | `PhoneCornetLength` | input | 5 | — | 72 |
| Supervisar el número de teléfono | `MonitorPhoneNumbers` | input | 31 | (Entero menor que 32 bits) | 73 |
| Contraseña de mantenimiento del dispositivo ISU | `ISU_deviceMaintenancePassword` | input | — | (Entero menor que 32 bits) | 74 |
| Control de volumen de anuncio de voz de ISU | `ISU_voiceAnnounceVolumeControl` | select | — | — | 75 |
| Telecall Service Center Customer Service Phone | `TelecallServiceCenterCustomerServicePhone` | input | — | (Entero menor que 32 bits) | 76 |

**Grupo: Configuración de parámetros de imagen** (`ImageParameterSetting`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Calidad de imagen / video | `ImageVideoQuality` | select | — | (1 mejor) | 112 |
| Brillo | `brightness` | input | 3 | (0~255) | 113 |
| Relación de contraste | `contrastRatio` | input | 3 | (0~127) | 114 |
| Saturación | `saturation` | input | 3 | (0~127) | 115 |
| Chroma | `chroma` | input | 3 | (0~255) | 116 |

**Grupo: Ajustes de parámetros de número de teléfono relevante** (`telNumberSetting`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| TEL Nº. de la plataforma de monitoreo | `phoneMonitoringPlatform` | input | 32 | (Entero menor que 32 bits) | 64 |
| Restaurar la configuración de fábrica TEL Nº. | `phoneFactorySetting` | input | 32 | (Entero menor que 32 bits) | 66 |
| Recibir número de alarma de texto SMS de ISU | `TextAlarmNumber` | input | 32 | (Entero menor que 32 bits) | 68 |
| SMS TEL Nº. de la plataforma de monitoreo | `phoneMonitoringPlatformSMS` | input | 32 | (Entero menor que 32 bits) | 67 |
| Restablecer el número de teléfono | `ResetPhoneNumber` | input | 32 | (Entero menor que 32 bits) | 65 |

#### Pestaña 2: Vehiculo (`loadVehicleConfigPage`)


**Grupo: Longitud Set mientras conduce** (`driveTimeSettings`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Velocidad máxima | `maxSpeed` | input | 3 | (0-255 KM / H) | 85 |
| Duracion de Velocidad | `overSpeedTime` | input | 3 | (0-255 seg.) | 86 |
| Umbral de tiempo de conducción continuo | `continueDriveTime` | input | 5 | (seg.) | 87 |
| Tiempo minimo de Descanso | `minRestTime` | input | 5 | (seg.) | 88 |
| Tiempo Maximo de Parqueo | `maxParkTime` | input | 5 | (seg.) | 89 |
| Umbral de tiempo de conducción acumulado para el día | `totalDriveTime` | input | 5 | (seg.) | 90 |
| Lectura de Odometro | `liChengNum` | input | 9 | (1/10 KM) | 128 |
| Diferencia de advertencia de exceso de velocidad | `OverspeedWarningDifference` | input | 5 | (0~65535) (seg.) | 91 |
| Intervalo de verificación dinámica | `DynamicCheckInterval` | input | 3 | 30-255 (minutos); 0: no habilitar | 92 |

**Grupo: Configuración de informes de ubicación** (`LocationReportingSettings`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Estrategia de informes de ubicación | `LocationReportingStrategy` | select | — | — | 32 |
| Solución de informes de ubicación | `LocationReportingSolution` | select | — | — | 33 |

**Grupo: Parametros Intervalo de reportaje** (`intervalSettings`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Intervalo de informes no registrados | `notLoggedInterval` | input | 5 | (seg.) | 34 |
| ACC OFF Intervalo de informe | `ACC_OFF_ReportingInterval` | input | 5 | (seg.) | 35 |
| ACC ON Intervalo de informes | `ACC_ON_ReportingInterval` | input | 5 | (seg.) | 36 |
| Intervalo de informes de vehículos vacíos | `EmptyCarReportingInterval` | input | 5 | (seg.) | 37 |
| Intervalo de notificación de camiones pesados | `HeavyTruckReportingInterval` | input | 5 | (seg.) | 38 |
| Intervalo de Sueño | `paramSleepInterval` | input | 5 | (seg.) | 39 |
| Intervalo Alarma de Emergencia | `paramUrgentAlarmInterval` | input | 5 | (seg.) | 40 |
| Tiempo para ingresar al modo de suspensión después de ACC OFF | `TimeSleepModeAfterOFF` | input | 5 | (seg.) | 175 |
| Tiempo para dormir después de ACC OFF | `sleepAfter_ACC_OFF` | input | 5 | (seg.) | 49 |
| Tiempo para entrar en apagado después de ACC OFF | `shutdownAfter_ACC_OFF` | input | 5 | (seg.) | 50 |

**Grupo: Configura Intervalo de reportaje por distancia** (`distanceSettings`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Intervalo de distancia de notificación no registrado | `notLoggedDistance` | input | 5 | (meter) | 41 |
| ACC OFF Informe Intervalo de distancia | `ACC_OFF_ReportFistanceInterval` | input | 5 | (meter) | 42 |
| ACC ON Informe Intervalo de distancia | `ACC_ON_ReportFistanceInterval` | input | 5 | (meter) | 43 |
| Intervalo de distancia de notificación de vehículo vacío | `EmptyCarReportingFistanceInterval` | input | 5 | (meter) | 44 |
| Intervalo de distancia de notificación de vehículos pesados | `HeavyCarReportingFistanceInterval` | input | 5 | (meter) | 45 |
| Intervalo de dormir x distancia | `paramSleepDistance` | input | 5 | (meter) | 46 |
| Intervalo de Alarma Emergencia x Distancia | `paramUrgentAlarmDistance` | input | 5 | (meter) | 47 |
| Relleno de inflexión de ángulo de biografía | `paramInflectionAngle` | input | 3 | (0-179 grados) | 48 |

#### Pestaña 3: Configuración del servidor (`loadServerConfigPage`)


**Grupo: Configuración de los parámetros del servidor** (`ServerParameterSettings`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Plataforma de monitoreo APN del servidor primario, punto de acceso telefónico de comunicación inalámbrica | `MPServerAPN` | input | 32 | — | 16 |
| Plataforma de monitoreo Nombre de usuario de acceso telefónico a comunicación inalámbrica del servidor primario | `MPWirelessCallUsername` | input | 32 | — | 17 |
| Plataforma de monitoreo Contraseña de marcado de comunicación inalámbrica del servidor primario | `MPWirelessCallPsw` | input | 32 | — | 18 |
| Plataforma de monitoreo Dirección del servidor primario (ip o nombre de dominio) | `MPPrimaryServerAddress` | input | — | — | 19 |
| Plataforma de monitoreo APN del servidor de respaldo, punto de acceso telefónico de comunicación inalámbrica | `MPBackupServerAPN` | input | 32 | — | 20 |
| Plataforma de monitoreo Nombre de usuario de acceso telefónico de comunicación inalámbrica del servidor de respaldo | `MPBackupWirelessCallUsername` | input | 32 | — | 21 |
| Plataforma de monitoreo Contraseña de marcado de comunicación inalámbrica del servidor de respaldo | `MPBackupWirelessCallPsw` | input | 32 | — | 22 |
| Plataforma de monitoreo Dirección del servidor de respaldo (ip o nombre de dominio) | `MPBackupPrimaryServerAddress` | input | — | — | 23 |
| Plataforma de monitoreo Puerto TCP del servidor maestro | `MPMasterServerTCPPort` | input | 5 | (0 ~ 65535) | 24 |
| Plataforma de monitoreo Puerto TCP del servidor de respaldo | `MPBackUpServerTCPPort` | input | 5 | (0 ~ 65535) | 25 |
| Pase de una tarjeta Dirección del servidor primario (ip o nombre de dominio) | `CardPrimaryServerAddress` | input | — | — | 26 |
| Pase de una tarjeta Puerto TCP del servidor maestro | `CardMasterServerTCPPort` | input | 5 | (0 ~ 65535) | 27 |
| Pase de una tarjeta Dirección del servidor de respaldo (ip o nombre de dominio) | `CardBackupPrimaryServerAddress` | input | — | — | 28 |
| Pase de una tarjeta Puerto TCP del servidor de respaldo | `CardBackUpServerTCPPort` | input | 5 | (0 ~ 65535) | 29 |

**Grupo: Configuración de los parámetros del servidor de vídeo** (`VideoServerParameterSettings`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Modo de protocolo del servidor de vídeo | `VideoServerProtocolMode` | select | — | — | 176 |
| Servidor de video APN, punto de acceso telefónico de comunicación inalámbrica | `VideoServerAPN` | input | 32 | — | 177 |
| Nombre de usuario de acceso telefónico de comunicación inalámbrica del servidor de vídeo | `VideoServerWirelessVommunicationUsername` | input | 32 | — | 178 |
| Contraseña de marcado de comunicación inalámbrica del servidor de vídeo | `VideoServerWirelessCommunicationPassword` | input | 32 | — | 179 |
| Dirección del servidor de vídeo, IP o nombre de dominio | `VideoServerAddress` | input | — | — | 180 |
| Puerto del servidor de vídeo | `VideoServerPort` | input | 5 | (0 ~ 65535) | 181 |

#### Pestaña 4: Configuración del servidor secundario (`loadsecondaryServerConfigPage`)


**Grupo: Configuración de parámetros de llamada** (`CallParametersSetting`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Recargo por combustible | `FuelSurcharge` | input | 4 | Formato: xxx.x yuan, 0 no está habilitado | 240 |
| Fecha de vigencia del recargo por combustible | `FuelSurchargeData` | input | 8 | El formato es AAAAMMDD (las banderas 0 no están habilitadas) | 241 |
| Tarifa de llamada fija | `FixedCallFee` | input | 4 | Formato: xxx.x yuan, 0 no está habilitado | 242 |
| Fecha efectiva de la llamada fija | `EffectiveDateOfFixedCall` | input | 8 | El formato es AAAAMMDD (las banderas 0 no están habilitadas) | 243 |

**Grupo: INFO adicional. Configuración** (`extraInformationSetting`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Información adicional sobre el mensaje de voz vacío para convertir en pesado | `EmptyTurnIntoHeavy` | textArea | 100 | — | 256 |
| Información adicional de aviso de voz vacío para convertir pesado | `HeavyTurnIntoEmpty` | textArea | 100 | — | 257 |
| Recordatorio de voz después de la evaluación del servicio | `VoiceReminderAfterServiceEvaluation` | textArea | 100 | — | 258 |

#### Pestaña 5: Sistema de alarma (`loadAlarmConfigPage`)


**Grupo: Configuración de parámetro de palabra de máscara de alarma** (`Alarm_MaskWordParamSetting`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Palabra de máscara de alarma | `AlarmMaskWord` | — | — | — | — |
| Interruptor de SMS de documento de envío de alarma | `documentSMSSwitch` | — | — | — | — |
| Interruptor de disparo de alarma | `AlarmShootingSwitch` | — | — | — | — |
| Marca de almacenamiento de disparo de alarma | `AlarmShootingStorageMark` | — | — | — | — |
| Palabra de control de bloqueo de video de alarma especial | `SpecialAlarmVideoLockControlWord` | — | — | — | — |

**Grupo: Parámetro de alarma** (`alermParameters`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Tiempo de bloqueo del video antes de la alarma de evento clave | `VideoLatchTimeBeforeKeyEventAlarm` | input | 6 | (0~65535) (seg.) | 196 |
| Duración del bloqueo del video después de la alarma de evento crítico | `VideoLatchAfterAlarm` | input | 6 | (0~65535) (seg.) | 197 |
| Tiempo de retención del video del evento clave | `KeyEventVideoRetentionTime` | input | 6 | (0~65535 Hora ) | 198 |
| Umbral de reconocimiento facial | `FaceRecognitionThreshold` | input | 3 | (1~100) | 199 |
| Sensibilidad de detección de video | `VideoDetectionSensitivity` | select | — | — | 200 |

#### Pestaña 6: Configuración de fotos (`loadPhotoConfigPage`)


**Grupo: Estrategia fotográfica** (`PhotoStrategy`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Estrategia de almacenamiento de fotografías | `PhotoStorageStrategy` | — | — | — | — |
| Estrategia para subir fotos | `PhotoUploadStrategy` | — | — | — | — |

**Grupo: Imágenes de sincronización** (`ruleTimingPictureSpan`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Modo de foto temporizada | `TimedPhotoMode` | select | — | — | 119 |
| Intervalo de fotos de lapso de tiempo | `TimeLapsePhotoInterval` | input | 6 | (segundo) | 120 |
| Resolución de la foto del temporizador | `TimerPhotoResolution` | select | — | — | 121 |

**Grupo: Configuración de la foto cuando cambia el estado de ACC** (`CameraConfiguration1`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Activar configuración | `CameraConfiguration1_yes` | input | — | — | — |
| Número de fotos | `photosNumber1` | select | — | — | — |
| Calidad de la foto | `PhotoQuality1` | select | — | (1 mejor) | — |
| Resolución de la foto | `PhotoResolution1` | select | — | — | — |
| Photo Interval (en) | `PhotoInterval1` | select | — | (segundo) | — |
| Nº de canal de cámara | `Camera_channel_number1` | — | — | — | — |

**Grupo: Configuración de la cámara de registro de salida del controlador** (`CameraConfiguration2`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Activar configuración | `CameraConfiguration2_yes` | input | — | — | — |
| Número de fotos | `photosNumber2` | select | — | — | — |
| Calidad de la foto | `PhotoQuality2` | select | — | (1 mejor) | — |
| Resolución de la foto | `PhotoResolution2` | select | — | — | — |
| Photo Interval (en) | `PhotoInterval2` | select | — | (segundo) | — |
| Nº de canal de cámara | `Camera_channel_number2` | — | — | — | — |

**Grupo: Pasajeros tomando fotografías a bordo** (`CameraConfiguration3`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Activar configuración | `CameraConfiguration3_yes` | input | — | — | — |
| Número de fotos | `photosNumber3` | select | — | — | — |
| Calidad de la foto | `PhotoQuality3` | select | — | (1 mejor) | — |
| Resolución de la foto | `PhotoResolution3` | select | — | — | — |
| Photo Interval (en) | `PhotoInterval3` | select | — | (segundo) | — |
| Nº de canal de cámara | `Camera_channel_number3` | — | — | — | — |

**Grupo: Los pasajeros bajan de la cámara para tomar fotografías** (`CameraConfiguration4`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Activar configuración | `CameraConfiguration4_yes` | input | — | — | — |
| Número de fotos | `photosNumber4` | select | — | — | — |
| Calidad de la foto | `PhotoQuality4` | select | — | (1 mejor) | — |
| Resolución de la foto | `PhotoResolution4` | select | — | — | — |
| Photo Interval (en) | `PhotoInterval4` | select | — | (segundo) | — |
| Nº de canal de cámara | `Camera_channel_number4` | — | — | — | — |

**Grupo: Configuración de la foto del temporizador** (`CameraConfiguration5`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Activar configuración | `CameraConfiguration5_yes` | input | — | — | — |
| Número de fotos | `photosNumber5` | select | — | — | — |
| Calidad de la foto | `PhotoQuality5` | select | — | (1 mejor) | — |
| Resolución de la foto | `PhotoResolution5` | select | — | — | — |
| Photo Interval (en) | `PhotoInterval5` | select | — | (segundo) | — |
| Nº de canal de cámara | `Camera_channel_number5` | — | — | — | — |

**Grupo: Configuración de la cámara de alarma de fatiga fisiológica** (`CameraConfiguration6`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Activar configuración | `CameraConfiguration6_yes` | input | — | — | — |
| Número de fotos | `photosNumber6` | select | — | — | — |
| Calidad de la foto | `PhotoQuality6` | select | — | (1 mejor) | — |
| Resolución de la foto | `PhotoResolution6` | select | — | — | — |
| Photo Interval (en) | `PhotoInterval6` | select | — | (segundo) | — |
| Nº de canal de cámara | `Camera_channel_number6` | — | — | — | — |

**Grupo: Configuración de la cámara de alarma de conducción distraída** (`CameraConfiguration7`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Activar configuración | `CameraConfiguration7_yes` | input | — | — | — |
| Número de fotos | `photosNumber7` | select | — | — | — |
| Calidad de la foto | `PhotoQuality7` | select | — | (1 mejor) | — |
| Resolución de la foto | `PhotoResolution7` | select | — | — | — |
| Photo Interval (en) | `PhotoInterval7` | select | — | (segundo) | — |
| Nº de canal de cámara | `Camera_channel_number7` | — | — | — | — |

**Grupo: Configuración de la cámara de alarma de humo de conducción** (`CameraConfiguration8`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Activar configuración | `CameraConfiguration8_yes` | input | — | — | — |
| Número de fotos | `photosNumber8` | select | — | — | — |
| Calidad de la foto | `PhotoQuality8` | select | — | (1 mejor) | — |
| Resolución de la foto | `PhotoResolution8` | select | — | — | — |
| Photo Interval (en) | `PhotoInterval8` | select | — | (segundo) | — |
| Nº de canal de cámara | `Camera_channel_number8` | — | — | — | — |

**Grupo: Configuración de la cámara de alarma de conducción y llamada** (`CameraConfiguration9`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Activar configuración | `CameraConfiguration9_yes` | input | — | — | — |
| Número de fotos | `photosNumber9` | select | — | — | — |
| Calidad de la foto | `PhotoQuality9` | select | — | (1 mejor) | — |
| Resolución de la foto | `PhotoResolution9` | select | — | — | — |
| Photo Interval (en) | `PhotoInterval9` | select | — | (segundo) | — |
| Nº de canal de cámara | `Camera_channel_number9` | — | — | — | — |

**Grupo: Configuración de la cámara de alarma por exceso de velocidad** (`CameraConfiguration10`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Activar configuración | `CameraConfiguration10_yes` | input | — | — | — |
| Número de fotos | `photosNumber10` | select | — | — | — |
| Calidad de la foto | `PhotoQuality10` | select | — | (1 mejor) | — |
| Resolución de la foto | `PhotoResolution10` | select | — | — | — |
| Photo Interval (en) | `PhotoInterval10` | select | — | (segundo) | — |
| Nº de canal de cámara | `Camera_channel_number10` | — | — | — | — |

#### Pestaña 7: Lista de canales de audio y video (`loadAudioVideoChannelPage`)


**Grupo: Parámetros de audio y video del canal lógico 1** (`intervalSettings1`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Activar configuración | `intervalSettings1_yes` | input | — | — | — |
| Modo de video | `VideoMode1` | select | — | — | — |
| Tipo de datos de flujo de almacenamiento | `StoreStreamDataType1` | select | — | — | — |
| Resolución de video de almacenamiento | `StorageVideoEesolution1` | select | — | — | — |
| Velocidad de fotogramas de vídeo de almacenamiento | `StorageVideoFrameRate1` | select | — | Fotogramas / segundo | — |
| Modo de codificación de secuencia de almacenamiento | `storeStreamEncodingMode1` | select | — | — | — |
| Límite superior de velocidad de código de flujo de almacenamiento | `UpperLimitStorageStreamCodeRate1` | input | 16 | kbps | — |
| Resolución de transmisión de video en tiempo real | `RealTimeStreamingVideoResolution1` | select | 9 | — | — |
| Velocidad de fotogramas de transmisión en tiempo real | `RealTimeStreamingFrameRate1` | select | 9 | — | — |
| Modo de codificación de flujo en tiempo real | `streamCodingMode1` | select | 9 | — | — |
| Límite de velocidad de bits de transmisión en tiempo real | `RealTimeStreamingBitRateLimit1` | input | 16 | kbps | — |
| Duración de almacenamiento de video del canal | `ChannelVideoStorageDuration1` | input | — | Hora | — |
| Configuración de superposición de subtítulos OSD | `subtitleOverlaySettings1` | — | — | — | — |

**Grupo: Parámetros de audio y video del canal lógico 2** (`intervalSettings2`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Activar configuración | `intervalSettings2_yes` | input | — | — | — |
| Modo de video | `VideoMode2` | select | — | — | — |
| Tipo de datos de flujo de almacenamiento | `StoreStreamDataType2` | select | — | — | — |
| Resolución de video de almacenamiento | `StorageVideoEesolution2` | select | — | — | — |
| Velocidad de fotogramas de vídeo de almacenamiento | `StorageVideoFrameRate2` | select | — | Fotogramas / segundo | — |
| Modo de codificación de secuencia de almacenamiento | `storeStreamEncodingMode2` | select | — | — | — |
| Límite superior de velocidad de código de flujo de almacenamiento | `UpperLimitStorageStreamCodeRate2` | input | 16 | kbps | — |
| Resolución de transmisión de video en tiempo real | `RealTimeStreamingVideoResolution2` | select | 9 | — | — |
| Velocidad de fotogramas de transmisión en tiempo real | `RealTimeStreamingFrameRate2` | select | 9 | — | — |
| Modo de codificación de flujo en tiempo real | `streamCodingMode2` | select | 9 | — | — |
| Límite de velocidad de bits de transmisión en tiempo real | `RealTimeStreamingBitRateLimit2` | input | 16 | kbps | — |
| Duración de almacenamiento de video del canal | `ChannelVideoStorageDuration2` | input | — | Hora | — |
| Configuración de superposición de subtítulos OSD | `subtitleOverlaySettings2` | — | — | — | — |

**Grupo: Parámetros de audio y video del canal lógico 3** (`intervalSettings3`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Activar configuración | `intervalSettings3_yes` | input | — | — | — |
| Modo de video | `VideoMode3` | select | — | — | — |
| Tipo de datos de flujo de almacenamiento | `StoreStreamDataType3` | select | — | — | — |
| Resolución de video de almacenamiento | `StorageVideoEesolution3` | select | — | — | — |
| Velocidad de fotogramas de vídeo de almacenamiento | `StorageVideoFrameRate3` | select | — | Fotogramas / segundo | — |
| Modo de codificación de secuencia de almacenamiento | `storeStreamEncodingMode3` | select | — | — | — |
| Límite superior de velocidad de código de flujo de almacenamiento | `UpperLimitStorageStreamCodeRate3` | input | 16 | kbps | — |
| Resolución de transmisión de video en tiempo real | `RealTimeStreamingVideoResolution3` | select | 9 | — | — |
| Velocidad de fotogramas de transmisión en tiempo real | `RealTimeStreamingFrameRate3` | select | 9 | — | — |
| Modo de codificación de flujo en tiempo real | `streamCodingMode3` | select | 9 | — | — |
| Límite de velocidad de bits de transmisión en tiempo real | `RealTimeStreamingBitRateLimit3` | input | 16 | kbps | — |
| Duración de almacenamiento de video del canal | `ChannelVideoStorageDuration3` | input | — | Hora | — |
| Configuración de superposición de subtítulos OSD | `subtitleOverlaySettings3` | — | — | — | — |

**Grupo: Parámetros de audio y video del canal lógico 4** (`intervalSettings4`)

| Campo (ES) | Nombre/id | Tipo | Máx. long. | Nota/rango | Clave envío |
|---|---|---|---|---|---|
| Activar configuración | `intervalSettings4_yes` | input | — | — | — |
| Modo de video | `VideoMode4` | select | — | — | — |
| Tipo de datos de flujo de almacenamiento | `StoreStreamDataType4` | select | — | — | — |
| Resolución de video de almacenamiento | `StorageVideoEesolution4` | select | — | — | — |
| Velocidad de fotogramas de vídeo de almacenamiento | `StorageVideoFrameRate4` | select | — | Fotogramas / segundo | — |
| Modo de codificación de secuencia de almacenamiento | `storeStreamEncodingMode4` | select | — | — | — |
| Límite superior de velocidad de código de flujo de almacenamiento | `UpperLimitStorageStreamCodeRate4` | input | 16 | kbps | — |
| Resolución de transmisión de video en tiempo real | `RealTimeStreamingVideoResolution4` | select | 9 | — | — |
| Velocidad de fotogramas de transmisión en tiempo real | `RealTimeStreamingFrameRate4` | select | 9 | — | — |
| Modo de codificación de flujo en tiempo real | `streamCodingMode4` | select | 9 | — | — |
| Límite de velocidad de bits de transmisión en tiempo real | `RealTimeStreamingBitRateLimit4` | input | 16 | kbps | — |
| Duración de almacenamiento de video del canal | `ChannelVideoStorageDuration4` | input | — | Hora | — |
| Configuración de superposición de subtítulos OSD | `subtitleOverlaySettings4` | — | — | — | — |

#### Tabla de claves enviadas por `preSetParamConfigInfo` (905)
| Pestaña | Clave (`vehi_data[..]`) | Concepto (comentario del código) | Control(es) | Validación cliente |
|---|---|---|---|---|
| 0 Configuración de dispositivos | `1` | ISU heartbeat sending interval | `input-ISUheartbeatTransmissionInterval` | — |
| 0 Configuración de dispositivos | `2` | TCP message response timeout | `input-TCPMessageResponseTimeout` | — |
| 0 Configuración de dispositivos | `3` | Number of TCP message retransmissions | `input-TCPNumberRetransmissions` | — |
| 0 Configuración de dispositivos | `4` | SMS message response timeout | `input-SMSMessageResponseTimeout` | — |
| 0 Configuración de dispositivos | `5` | SMS message retransmission times | `input-SMSNumberRetransmissions` | — |
| 0 Configuración de dispositivos | `129` | Provincial ID | `input-provincialId` | >255 |
| 0 Configuración de dispositivos | `130` | Municipal ID | `input-cityId` | >255 |
| 0 Configuración de dispositivos | `144` | Limitation on the number of operations of metering and pricing devices | `input-LimitsNumberTimesMeteringDevice` | <4 |
| 0 Configuración de dispositivos | `145` | Restrictions on operating hours of metering and pricing devices | `input-TimeLimitOfMeteringDevice` | <10 |
| 0 Configuración de dispositivos | `146` | Taxi business operating license number | `input-TaxiBusinessOperationLicenseNumber` | — |
| 0 Configuración de dispositivos | `147` | Taxi company abbreviation | `input-TaxiBusinessAbbreviation` | — |
| 0 Configuración de dispositivos | `148` | Taxi license plate number | `input-schCarnum` | — |
| 0 Configuración de dispositivos | `149` | Shift handover direction list | `input-changeShiftsDirectionList` | — |
| 0 Configuración de dispositivos | `150` | Frame number | `input-FrameNumber` | — |
| 0 Configuración de dispositivos | `151` | vehicle color | `input-licensePlateType` | — |
| 0 Configuración de dispositivos | `152` | Unique number of meter and meter device | `input-UniqueNumberOfMeteringDevice` | <10 |
| 0 Configuración de dispositivos | `160` | ISU recording mode | `select-ISU_RecordingMode` | — |
| 0 Configuración de dispositivos | `161` | Maximum duration of ISU recording files | `input-MaximumRecordingFile` | >255 |
| 0 Configuración de dispositivos | `162` | LCD heartbeat time interval | `input-LCD_heartbeatInterval` | >60 |
| 0 Configuración de dispositivos | `163` | LED heartbeat time interval | `input-LED_heartbeatInterval` | >255 |
| 1 Configuración de llamada / monitorización | `64` | Monitoring platform phone number | `input-phoneMonitoringPlatform` | — |
| 1 Configuración de llamada / monitorización | `65` | Reset phone number | `input-ResetPhoneNumber` | — |
| 1 Configuración de llamada / monitorización | `66` | Factory reset phone number | `input-phoneFactorySetting` | — |
| 1 Configuración de llamada / monitorización | `67` | Monitoring platform SMS phone number | `input-phoneMonitoringPlatformSMS` | — |
| 1 Configuración de llamada / monitorización | `68` | Accept ISUSMS text alarm number | `input-TextAlarmNumber` | — |
| 1 Configuración de llamada / monitorización | `69` | ISU Call Answering Policy | `select-ISU_callAnsweringStrategy` | — |
| 1 Configuración de llamada / monitorización | `70` | Maximum call time per call | `input-MaximumCallTime` | — |
| 1 Configuración de llamada / monitorización | `71` | Maximum call time per month | `input-MaximumMonthlyCallTime` | — |
| 1 Configuración de llamada / monitorización | `72` | Telephone short number length | `input-PhoneCornetLength` | — |
| 1 Configuración de llamada / monitorización | `73` | Monitor phone number | `input-MonitorPhoneNumbers` | — |
| 1 Configuración de llamada / monitorización | `74` | ISU device maintenance password | `input-ISU_deviceMaintenancePassword` | — |
| 1 Configuración de llamada / monitorización | `75` | ISU voice announcement volume control | `select-ISU_voiceAnnounceVolumeControl` | — |
| 1 Configuración de llamada / monitorización | `76` | Telephone service center customer service phone number | `input-TelecallServiceCenterCustomerServicePhone` | — |
| 1 Configuración de llamada / monitorización | `112` | Image/video quality | `select-ImageVideoQuality` | — |
| 1 Configuración de llamada / monitorización | `113` | brightness | `input-brightness` | >255 |
| 1 Configuración de llamada / monitorización | `114` | Contrast | `input-contrastRatio` | >127 |
| 1 Configuración de llamada / monitorización | `115` | saturation | `input-saturation` | >127 |
| 1 Configuración de llamada / monitorización | `116` | Chroma | `input-chroma` | >255 |
| 2 Vehiculo | `32` | Location reporting strategy | `select-LocationReportingStrategy` | — |
| 2 Vehiculo | `33` | location reporting solution | `select-LocationReportingSolution` | — |
| 2 Vehiculo | `34` | Not logged in reporting interval | `input-notLoggedInterval` | — |
| 2 Vehiculo | `35` | ACC OFF reporting interval | `input-ACC_OFF_ReportingInterval` | — |
| 2 Vehiculo | `36` | ACC ON reporting interval | `input-ACC_ON_ReportingInterval` | — |
| 2 Vehiculo | `37` | Empty truck reporting time interval | `input-EmptyCarReportingInterval` | — |
| 2 Vehiculo | `38` | Heavy vehicle reporting time interval | `input-HeavyTruckReportingInterval` | — |
| 2 Vehiculo | `39` | Reporting interval during sleep | `input-paramSleepInterval` | — |
| 2 Vehiculo | `40` | Reporting interval during emergency alarm | `input-paramUrgentAlarmInterval` | — |
| 2 Vehiculo | `41` | Not logged in reporting distance interval | `input-notLoggedDistance` | — |
| 2 Vehiculo | `42` | ACC OFF reporting distance interval | `input-ACC_OFF_ReportFistanceInterval` | — |
| 2 Vehiculo | `43` | ACC ON reporting distance interval | `input-ACC_ON_ReportFistanceInterval` | — |
| 2 Vehiculo | `44` | Empty vehicle reporting distance interval | `input-EmptyCarReportingFistanceInterval` | — |
| 2 Vehiculo | `45` | Heavy vehicle reporting distance interval | `input-HeavyCarReportingFistanceInterval` | — |
| 2 Vehiculo | `46` | Report distance interval while sleeping | `input-paramSleepDistance` | — |
| 2 Vehiculo | `47` | Reporting distance interval during emergency alarm | `input-paramUrgentAlarmDistance` | — |
| 2 Vehiculo | `48` | Inflection point compensation angle | `input-paramInflectionAngle` | >179 |
| 2 Vehiculo | `49` | Time to enter sleep after ACC OFF | `input-sleepAfter_ACC_OFF` | — |
| 2 Vehiculo | `50` | Enter the shutdown time after ACC OFF | `input-shutdownAfter_ACC_OFF` | — |
| 2 Vehiculo | `85` | top speed | `input-maxSpeed` | >255 |
| 2 Vehiculo | `86` | Speeding duration | `input-overSpeedTime` | >255 |
| 2 Vehiculo | `87` | Continuous driving time threshold | `input-continueDriveTime` | — |
| 2 Vehiculo | `88` | minimum rest time | `input-minRestTime` | — |
| 2 Vehiculo | `89` | Maximum parking time | `input-maxParkTime` | — |
| 2 Vehiculo | `90` | Cumulative driving time threshold for the day | `input-totalDriveTime` | — |
| 2 Vehiculo | `91` | Overspeed warning difference | `input-OverspeedWarningDifference` | !=0 |
| 2 Vehiculo | `92` | Dynamic check interval | `input-DynamicCheckInterval` | !=0 |
| 2 Vehiculo | `128` | Vehicle odometer readings | `input-liChengNum` | — |
| 2 Vehiculo | `175` | The time to enter sleep mode after ACC OFF | `input-TimeSleepModeAfterOFF` | — |
| 3 Configuración del servidor | `16` | Oversee the platform master server APN | `input-MPServerAPN` | — |
| 3 Configuración del servidor | `17` | Supervision platform main server wireless communication dial-up user name | `input-MPWirelessCallUsername` | — |
| 3 Configuración del servidor | `18` | Supervision platform main server wireless communication dial-up password | `input-MPWirelessCallPsw` | — |
| 3 Configuración del servidor | `19` | Supervision platform main server address | `input-MPPrimaryServerAddress` | — |
| 3 Configuración del servidor | `20` | Supervision Platform Backup Server APN | `input-MPBackupServerAPN` | — |
| 3 Configuración del servidor | `21` | Supervision platform backup server wireless communication dial-up user name | `input-MPBackupWirelessCallUsername` | — |
| 3 Configuración del servidor | `22` | Supervision platform backup server wireless communication dial-up password | `input-MPBackupWirelessCallPsw` | — |
| 3 Configuración del servidor | `23` | Supervision platform backup server address | `input-MPBackupPrimaryServerAddress` | — |
| 3 Configuración del servidor | `24` | Supervision platform main server TCP port | `input-MPMasterServerTCPPort` | >65535 |
| 3 Configuración del servidor | `25` | Supervision platform backup server TCP port | `input-MPBackUpServerTCPPort` | >65535 |
| 3 Configuración del servidor | `26` | All-in-one card main server address (ip or domain name) | `input-CardPrimaryServerAddress` | — |
| 3 Configuración del servidor | `28` | All-in-one card backup server address (ip or domain name) | `input-CardBackupPrimaryServerAddress` | — |
| 3 Configuración del servidor | `27` | All-in-one card main server TCP port | `input-CardMasterServerTCPPort` | >65535 |
| 3 Configuración del servidor | `29` | All-in-one card backup server TCP port | `input-CardBackUpServerTCPPort` | >65535 |
| 3 Configuración del servidor | `176` | Video server protocol mode | `select-VideoServerProtocolMode` | — |
| 3 Configuración del servidor | `177` | Video server APN, wireless communication dial-up access point | `input-VideoServerAPN` | — |
| 3 Configuración del servidor | `178` | Video server wireless communication dial-up user name | `input-VideoServerWirelessVommunicationUsername` | — |
| 3 Configuración del servidor | `179` | Video server wireless communication dial-up password | `input-VideoServerWirelessCommunicationPassword` | — |
| 3 Configuración del servidor | `180` | Video server address, IP or domain name | `input-VideoServerAddress` | — |
| 3 Configuración del servidor | `181` | Video server port | `input-VideoServerPort` | >65535 |
| 4 Configuración del servidor secundario | `240` | Fuel Surcharge | `input-FuelSurcharge` | <4 |
| 4 Configuración del servidor secundario | `241` | Fuel surcharge effective date | `input-FuelSurchargeData` | <8 |
| 4 Configuración del servidor secundario | `242` | Fixed call fee | `input-FixedCallFee` | <4 |
| 4 Configuración del servidor secundario | `243` | Effective date of fixed call fee | `input-EffectiveDateOfFixedCall` | <8 |
| 4 Configuración del servidor secundario | `256` | Additional information about voice prompts after idling restart | `textArea-EmptyTurnIntoHeavy` | — |
| 4 Configuración del servidor secundario | `257` | Additional information about voice prompts after empty retransfer | `textArea-HeavyTurnIntoEmpty` | — |
| 4 Configuración del servidor secundario | `258` | Voice reminder after service evaluation | `textArea-VoiceReminderAfterServiceEvaluation` | — |
| 5 Sistema de alarma | `80` | Alarm mask word | — | — |
| 5 Sistema de alarma | `81` | Alarm sending document SMS switch | — | — |
| 5 Sistema de alarma | `82` | Alarm shooting switch | — | — |
| 5 Sistema de alarma | `83` | alarm shooting storage sign | — | — |
| 5 Sistema de alarma | `196` | Video latch time before alarm for key events | `input-VideoLatchTimeBeforeKeyEventAlarm` | >65535 |
| 5 Sistema de alarma | `197` | Video latch duration after critical event alarm | `input-VideoLatchAfterAlarm` | >65535 |
| 5 Sistema de alarma | `198` | Key event video retention time | `input-KeyEventVideoRetentionTime` | >65535 |
| 5 Sistema de alarma | `199` | Face recognition familiarity threshold | `input-FaceRecognitionThreshold` | ==0 |
| 5 Sistema de alarma | `200` | Video detection sensitivity | `select-VideoDetectionSensitivity` | — |
| 5 Sistema de alarma | `201` | Special alarm video lock control word | — | — |
| 6 Configuración de fotos | `117` | Photo storage strategy | — | — |
| 6 Configuración de fotos | `118` | Photo uploading strategy | — | — |
| 6 Configuración de fotos | `119` | Timed photo taking method | `select-TimedPhotoMode` | — |
| 6 Configuración de fotos | `120` | Scheduled photo time interval | `input-TimeLapsePhotoInterval` | — |
| 6 Configuración de fotos | `121` | Timed photo resolution | `select-TimerPhotoResolution` | — |

---

## 10. Panel de sustancias peligrosas (`monitorChemical.js`)

### 10.1 Propósito
Barra de estado `#gps-chemicalVerify` (en `#gps-storage`, pie de Location) solo para el sistema de **materiales peligrosos (WH)**: administrador audita empresas, empresas logísticas aprueban permisos de vehículos y atienden guías de embarque; empresas productoras ven su árbol de vehículos refrescarse al aprobar.

### 10.2 Elementos UI y permisos
- El panel se instancia solo si `isChemicals()` (rol de materiales peligrosos, `location_ztree.js:6890`) y muestra la barra solo si `roleCls.isAdmin()` o `isLogisticCompany()`. Administrador: etiqueta "Número de empresas a auditar" (`status_pending_company`) + contador; clic -> diálogo "Review enterprise" (`whManagement/VerifyList.html`, 800x400, redimensionable). Logística: "Esperando la aprobación de vehículos" (`status_pending_vehicle`) + contador -> diálogo "Vehicle permission review" (`whManagement/AllVehiclePrivilege_approval.html`, 1050x500) y "Para agregar una guía de embarque" (`status_pending_waybill`) + contador -> `whManagement/WaitWaybillList.html` (1050x500).
- Guía de un vehículo (`showWaybillInfo(vehiIdno)`): `GET WHLocationAction_getVehicleWayBillNumber.action?vehiId=<id>&vehiIdno=<placa>` -> `json.waybillNum`; si existe abre "Waybill information" (`whManagement/WHVehicleWaybillInfo.html?waybillNum=`, 800x400) y si no alerta "The vehicle does not have waybill information!". 

### 10.3 Endpoints y polling
| Método | URL | Respuesta | Frecuencia |
|---|---|---|---|
| GET | `WHLocationAction_getWaitVerifyCompanyCount.action` (admin) | `count` | 1.ª vez a 50 ms, luego cada **120000 ms** |
| GET | `WHLocationAction_getWaitVerifyPrivilegeCount.action` (logística) | `count`, `waybillCount` | idem |
| GET | `WHLocationAction_getVerifyVehicleStatus.action` | `status` ('1'|'2' aprobación de permisos de vehículo), `waybill` ('1' nueva guía), `companyVerify` (1/2/3) | cada **120000 ms** (comentario: antes 300000) |
| GET | `WHLocationAction_getAllCompanyStatusList.action` | `status[] {id, status}` (empresa en línea) -> pinta el texto del nodo del árbol en `#008000` si en línea, `#000000` si no | cada **60000 ms** (`flashCompanyStatusInterval`; ver Huecos: no hay arranque visible de `runCompanyStatusTimer`) |
Reacciones: `companyVerify` 2 -> `alert("Approved, please refresh the page!")`; 3 -> `alert("Audit failed！")` y `parent.updateCompanyVerify`; permisos aprobados (producción) -> alert + reconstruye `vehicleManager`, `getUserVehicles()` y refresca árbol (`flashVehiTree`: elimina vehículos ya no permitidos, añade nuevos con `parentId=0`); logística/administrador -> alert "There is a new vehicle permission application that needs to be processed!" / "There is a new company that needs to be reviewed!" y refresca el contador. Las alertas son bloqueantes (`alert`); el clon puede usar notificaciones.
`loadAreaAlarmVehicle(alarmInfo)`: al llegar una alarma de área de un vehículo que no está en el árbol lo crea virtualmente (`standardVehicle` con `setInSystem(false)`, dispositivo en línea) y lo marca en el mapa.

### 10.4 Notas para el clon
Todo es sondeo, sin WebSocket. Permisos mutuamente excluyentes por rol; los textos "Review enterprise", "Vehicle permission review" y los alerts no tienen traducción ES.

---

## 11. Huecos/riesgos

1. **Sin pruebas contra el servidor.** Por regla del encargo no se llamó a ningún endpoint autenticado ni a comandos; las formas de respuesta de `getGateStoServer`, `2/7`, `2/74` (33028), `3/5` (captura) y `queryDownloadServer` salen solo de leer el código cliente. Campos no usados por el cliente son desconocidos.
2. **Motor de video (`cmsv6player.min.js`, 1 MB minificado/WASM).** Se extrajeron únicamente las URLs de stream (`/3/3?AVType=1|2`, `/3/1?...`, WS local `26608`) y los códigos PTT; no se revisó el formato de los fotogramas, la negociación de HTTPS/puerto único (`singleHttpsPort`), ni cómo elige HTTP-FLV vs WS. No está en el espejo (`.min.js` excluido); se leyó por GET estático.
3. **Protocolo PTT/despacho** (socket binario de `Cmsv6Ptt`) sin documentar: cabeceras, longitudes, ACK a 5 s, formato de `readGroup/readMember` más allá de los campos consumidos.
4. **Semántica de `CtrlType=19`** (botón de herramienta de la ventana de video) y de `CtrlType` 16-17: no aparece en el JS. Solo 1-10, 14, 15, 18, 20, 21 están confirmados por `vehicleControl.js`.
5. **Permisos 626/628 (PTZ/luces)** no se comprobaron en el JS de panel analizado; se asume que otro módulo oculta el panel. Confirmar en `Location.html`/`location_ztree.js` (parte 1/2) o en `index/pages/*.js`.
6. **Diálogos del menú contextual** (7.10, ~65 pantallas: `SnapCommand`, `RecordingCommand`, `StoreMultimediaData*`, `ControlVehicle`, `terminalControl*`, `PhoneBookSettings`, `EventSettings`, `QuestionsIssued`, `phoneCallback`, `alarmConfirmSetting*`, `upgrademation`, `deviceInfoFind`, `wifi*`, `tpms*`, `oilConfig`, `deviceFlowConfig`, y las variantes de fabricante `deviceSetting/{34,35,41,43,44,66,heBei,chuanBiao,subiao,taxi,muckTruck,driver,weight,beijing}`) no se analizaron: son páginas distintas con sus propios endpoints/campos. Mismo patrón de descarga estática sin sesión funciona.
7. **Parámetros 808/905**: de los 580 campos declarados del 808 solo 99 y de los 239 del 905 solo 102 tienen clave de envío 1:1 detectable por regex (el resto incluye casillas `-yes`, separadores `Placeholder` y campos calculados con máscaras de bits, bucles por canal `physical_chn_num_*`, `chnMask_*`, `ConnectGimbal_*`, etc.). Para el clon hace falta una pasada manual de `preSetParamConfigInfo` (808 líneas 4208-5686; 905 líneas 1300-2127) y de `fillPageParam` (808 6131-7562; 905 2592-3409) para esos campos. Los rangos de los campos sin validación explícita no existen en el cliente (los valida el terminal).
8. **Etiquetas**: varias claves faltan en ES y solo existen en inglés (marcadas `[en]`); `cmsv6PlayXXXTip`, `open_*` (descripciones de la API pública) y `safety_config`/`extended_*` no tienen ES. Las descripciones de `CtrlType`/`Flag`/`Command` de la API abierta (`open_*_desc`) no están en los ficheros de idioma disponibles.
9. **Estado de `receive_notice/8`** y `StandardUserAction_setParamInfos.action` (preferencias): solo se vio la llamada, no su efecto.
10. **Riesgos de diseño detectados** (para no copiarlos): ids de fila basados en `tr.length`; `CtrlType` de grabación por canal usa suma en vez de máscara; TTS: nota de UI "240" vs límite real 1023; `monitorChemical.addAllProduceMarker` se invoca desde `location_ztree.js:3614` pero no existe en `monitorChemical.js` (versión distinta o código muerto) y `runCompanyStatusTimer` no tiene quien lo arranque en los archivos revisados; `StandardTTSAction_sendVehiCtrlCmdEx` (reenvío HTTP) existe pero no se usa en estos archivos; cookies de preferencia con doble ruta (`/` y `/808gps/`).
11. **Sesión vencida**: solo `result==2`/`111002` fuera de `cmsserver` fuerza re-login; los streams y los comandos C++ no reintentan.

## Correcciones con espejo autenticado
Fuente: `.analysis/mirror_auth` y doc 41. Qué estaba supuesto y qué es real (ya implementado en `features/monitoreo/video`):
| Tema | Supuesto | Real |
|---|---|---|
| Frases fijas TTS (§7.5) | `GET getLastMsg` / `GET delFixedTtsInfo` | `POST StandardTTSAction_getFixedTtsInfoList` → `infos[{id,content}]`; `POST addFixedTtsInfo` (`content=encodeURIComponent`); `POST delFixedTtsInfo?ttsId`. `getLastMsg` solo existe en el panel de alarma |
| Límite del mensaje | 240 caracteres | 1023 (tras escapar `"` y quitar saltos de línea, que se eliminan, no se cambian por espacio). Sin tipo marcado, `Flag=32768`. Envío de a uno, solo a vehículos en línea |
| Códigos `result` | 1 = fuera de línea | Tabla de `getServerErrorMessage` (23 = fuera de línea, 45 = no admite, 1 = error interno). Solo `2/7` trata 1 como fuera de línea |
| Grabación multicanal (`CtrlType` 9/10) | canal único | suma de índices `<< 16` + id, casillas por canal; control 14 usa disco 0/1; 19 (cambiar cámara) está comentado, no se ofrece; 16/17 no existen |
| Intervalo GPS | primer equipo | equipo GPS (`getGpsDevice`); con dos equipos se elige GPS o video |
| Comandos `2/74` | solo 33027/33028/33281 | ~35 `Command` (doc 41, 0.1); implementados 33792, 33282, 34048, 33029, 35072, 34562, 33031, 36867, 35594/35595, 33281 |
| Parámetros: selects | sin opciones | opciones reales de `init*`; frecuencia de cuadro e `ImageVideoQuality` envían id+1; «Personalizar…» = valor 100-127; campos de varias casillas = máscara de bits (casilla 1 = bit 0). Generado por `video/params/gen-real.mjs` |
| Guardar en otros vehículos | no existía | mismo `vehi_data` por `2/74 Command=33027` a cada vehículo, en cola |
| Medios por fechas | solo búsqueda en equipo | `StandardReportMediaAction_photoList/audioList/videoList` (`filetype` 2/0/1, `vehiIdnos`, `vehiIds`, 8 por página; `infos[]` con `fileUrl, channel, fileType, fileTimeStr, alarmType`) |
| Encuesta de video | solo descrita | mínimo 10 s, inactividad 5 min, bucle, solo ACC encendido (`poll.ts`) |
| Remapeo de canales | no existía | `chnParse|<lógico>=<dev>:<canal>;…` en la nota del vehículo (`chnParse.ts`; falta que la flota normalizada reenvíe `remark`) |
| Parámetros de video (siteInfo) | no existía | cookies del navegador; al servidor solo `setParamInfos` con `p1`=escucha, `p3`=video |
