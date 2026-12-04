# 19 - ttxvideo (panel de vídeo), reproductor H5 y Open API de CMSV6

Alcance: `808gps/ttxvideo/*`, `808gps/ttxline/*`, `808gps/open/*` (player, example, map, trackReplay, ptt, vehicleStatus, webApi/appApi/phoneApi/windowsApi) y el bundle del reproductor `cmsv6player.min.js` (V2.28 20240422, descargado del servidor, no está en el mirror).
Servidor analizado: CMSV6 7.33.0.7_20240508, `police=0` (modo no-policía). Referencia completa de la Open API (los 103 endpoints con todas sus tablas de parámetros, respuestas, ejemplos y los 9 exclusivos del modo policía) en `docs/analisis/19a-open-api-referencia-completa.md` (generada ejecutando el propio `apiPage.js`/`webApi.js` con los textos EN; no existe versión ES de la documentación open: `open/js/lang_fun.js` solo carga `lang.js`(zh) y `lang_en.js`).

Convenciones: `jsession` = id de sesión devuelto por login (cookie `JSESSIONID` en la web). Todas las respuestas JSON llevan `result` (0 = OK). Texto ES de la UI sale de `lang_es.js`.

---
## PARTE A - ttxvideo y reproductor

### A.0 Mapa de archivos
| Archivo | Rol |
|---|---|
| `ttxvideo/ttxvideo-h5.html` + `ttxvideo-h5.js` + `ttxplayer-h5.js` + `ttxvideoPage.js` | Panel de vídeo (iframe) con reproductor H5 `Cmsv6Player`. Es el que se usa. |
| `ttxvideo/ttxvideo.html` + `ttxvideo.js` + `ttxplayer.js` + `swfobject.js` | Versión Flash (solo IE o `LS playerType=flash`). Misma lógica; `ttxvideo-h5.js` redirige a ella si `LS.playerType=='flash'` o navegador IE. Si `LS.playerType=='h5'` y `ttx=1` redirige a `ttx=0`. |
| `ttxvideo/ttxvideoapi.js` | Clase `TtxVideo(frameId)`: fachada que la página padre usa sobre el iframe (ver A.5). |
| `ttxvideo/js/progress.js`, `open/player/js/progress.js` | Barra de progreso de reproducción (playback). |
| `/808gps/js/cmsv6player.min.js` (= `open/player/js/cmsv6player.min.js`) | Motor: clases `Cmsv6Player` y `Cmsv6Ptt` (WebSocket/FLV + decodificación WASM `libcmsv6decode.wasm` en workers `cmsv6.decode.worker.js`/`cmsv6.down.worker.js` + WebGL). |
| `ttxline/ttxlineapi.js`, `ttxlineoverview.js`, `ttxline.js`, `ttxline.html` | Iframe de monitoreo de líneas (no hace llamadas HTTP propias; ver A.9). |

### A.1 Panel de vídeo `ttxvideo-h5.html` (iframe del monitoreo)
**Propósito.** Rejilla de N ventanas de vídeo en vivo/reproducción dentro del monitoreo; el padre controla ventanas vía `TtxVideo`.

**Parámetros de URL** (`getUrlParameter`): `ttx` (1 = reproductor propio), `isVideoPlay`, `videoPoll` (muestra botón de ronda/polling), `isPlayBack` (modo reproducción: cookie de nº de ventanas distinta `WindowNum`+`WindowNum-playBack`), `windowCurNum` (ventanas iniciales, solo en vivo), `showProgress=1` (muestra barra de progreso `#cmsv6flashProgress`, `isVodMode=true`, `volume=0.5`, desactiva cierre automático), `cancelVideoClose=1`, `needSeek=1`, `reconnect=1`, `hideTool`, `showTitle`, `changeSize`, `showTime`, `portrait=1`.

**Elementos UI (toolbar `.tv_box`, etiquetas ES):**
| Elemento | Acción | Etiqueta ES |
|---|---|---|
| iconos `a-1,4,6,8,9,16,25,36,64,100,121` | `doSwitchWindow(n)` cambia nº de ventanas (cookie `WindowNum`, 365 d). Máx 16 si cookie `enableHighestScreenDisplay!='1'`; con `MaxPicture` 1=25, 2=36, 3=64, 4=100, 5=121 ventanas (`windowMaxNum`, 36 por defecto, se crean 36 y luego se fija el nº actual). | (tooltips comentados) |
| `#box_top`/`#box_bottom` | colapsar/expandir panel (padre `doClickHideMap`) | - |
| `#box_viewSize` | proporción de vídeo `viewSize` (cookie `ViewSize`): `#viewFull` Completo, `#view4X3` 4: 3, `#view16X9` 16: 9, `#view3X4` 3:4, `#view9X16` 9:16 → `swfobject.setVideoFrame(i, size)` | Completo / 4: 3 / 16: 9 / 3:4 / 9:16 |
| `#box_viewMode` (solo `ttx=1`) | búfer `doBufferTime` (cookie `BufferTime`): `#bufferShort` bufferTime 1/max 2 (tiempo real), `#bufferLong` 3/max 6 (fluidez); por defecto 0.8/1.5 | Muy bueno / Real General |
| `#box_capture` | captura de la ventana en foco (`snap`) | - |
| `#box_voice` | sonido de la ventana en foco | - |
| `.icon-ttx-yulansuoyoushipin` | `playAll()` reanudar vistas | Vista previa de todos los videos |
| `#box_stop` → `#stopAll`, `#clearAll` | `stopAll()` / `clearAll()` | Detener todos los videos / Borrar todos los videos |
| `#setting_params` | diálogo `ttxvideo/siteInfo.html` 600x380 (id `manageinfo`); al cerrar `userData.refresh()` y actualiza cookies de mapa/árbol (`EnableShowLinesOperation`, `EnableShowDriverInfo`, `EnableInitAllVehicle`, `bubbleSpeedV9`, `EnableOpenVehiSort`, `EnableShowVehiStatusInfo`, `EnableShowForwardReverseStatus`, `EnableShowParkStatus`); mensaje `saveok` | Configuración de parámetros |
| `.btn_tv_icon` (min/max) y `.tv_play_span` | minimiza/maximiza el vídeo en modo reproducción | Reproducir |
| `#ttxPlayer`/`#flashPlayer`/`#h5Player` | selector de tipo de reproductor (casi todo comentado; guarda `LS playerType`) | Reproductor CMSV6 / Flash player / Jugador H5 |
| `.playTime .playTimeVal` | texto “matrícula - canales - hora” en reproducción multicanal | - |

**Panel de ronda (polling) `.tv_poll`** (solo con `videoPoll`; `ttxvideoPage.js`; oculta `#box_stop,#box_viewSize,#box_viewMode` y botones play-all/settings):
- Selector multicanal `#selectChn` (xm-select, 16 canales `Canal1..16`, valores 0-15), `#video_poll_time` (default 60, `Hora de la encuesta`, segundos, **mínimo 10**), `#video_poll_noOpTime` (default 5, `AutoClose Time`, minutos sin mover el ratón, `Puntuación` es la unidad), checkboxes `Bucle` (`like[poll]`) y `ACC Encendido` (`accopen`, oculto si `isPolice`).
- Botones `#startPoll` (`Iniciar encuesta` ↔ `Detener encuesta`), `#pausePoll` (`Pausar encuesta` ↔ `Continuar encuesta`, deshabilitado hasta iniciar).
- Validaciones/avisos ES: `¡Seleccione el canal!`, `La duración no puede estar vacía o 0`, `La duración mínima no es inferior a 10 segundos`, `El vehículo seleccionado no tiene ACC encendido`, `report_selectVehiNullErr`, diálogo `acc_close_video_tips` si algún vehículo con ACC apagado y `LS EnableAccCloseVideoTip` ≠ 0.
- Algoritmo: toma vehículos marcados en el árbol (`parent.currentTree.selectCheckedVehicle()`), filtra los de ACC encendido si `accopen`, mete (vehículo, canal elegido) en cola `waitWindow`; abre mientras haya ventanas libres (`windowIsAllPlay()`); cada `time` s: `doClearAll()` → si Bucle re-encola los que se mostraron → abre siguientes; si cola vacía detiene. Mientras corre se superpone `#closeScreen` que bloquea la toolbar y deshabilita inputs. Se detiene sola tras `noOpTime` min sin `mousemove` (throttle 100 ms; chequeo cada 1 s).

**Panel multicanal de reproducción (`initMulPanel(fileInfo, videoFileList, cb)`)**: capa modal `#mulSetting` 600x465 con tabla layui `mulChnTable` (columnas canal / título horario, check), selector de rango horario `laymulTimeDate` (formato `HH:mm:ss - HH:mm:ss`, acotado al archivo). Caso síncrono (`fileInfo.mulPlay>0`): `startVodM(PlaybackUrl[Ws] con PLAYBEG/PLAYEND recalculados, "0,1,..")`; asíncrono: `startVodM([url por canal], '')`. `PLAYBEG/PLAYEND` = ms desde el inicio del archivo (`timeToSecond(hora)*1000 - inicioArchivo`). Canales marcados por máscara `mulChn` (bit i = canal i; si 0 se deduce de la lista de archivos). Avisos: `Por favor, elija la hora`, `Seleccione al menos un archivo`. Llama `parent.showVideoReplayMask()/hideVideoReplayMask()`.

**Endpoints.**
| Método | URL | Params | Respuesta usada | Notas |
|---|---|---|---|---|
| GET (`$.myajax.jsonGet`) | `StandardLoginAction_getLoginServer.action` | (cookie de sesión) | `result`, `loginServer` = **base64 de JSON** `[{lanip, clientIp, clientPort, clientIp2, clientIp3, devicePort}]` | Confirmado en vivo: `clientPort`=6605 (int), `devicePort`=null, `accountName`. El panel hace `JSON.parse(atob(loginServer))`; `ip = getComServerIp([clientIp, lanip, clientIp2, clientIp3])` (el que coincide con el host de la página, si no el primero). Reutiliza `parent.loginServer` si existe. |
Resto de datos (ventanas, nombres de canal, dispositivos) vienen del padre (`rootElement.vehicleManager`, `userData`); el panel no llama más acciones.

**Permisos / flags.** `rootElement.myUserRole.isEnableWasmPlayVideo()` → `options.disable264VideoComp=true`; `isEnableWatermarkOverlay()||isEnableWatermark()` → `setTagTitle(i,1,0,userData.allData.watermark)` sobre cada ventana; `isPolice()` (oculta ACC y fuerza `portrait=false` salvo estilo policía); cookie `EnableBigScreenPreviewMainStream>0` → `enableBigScreenPreviewMainStream`; `rootElement.playerBackgroundImgUrl` (fondo base64); `LS video-direction` horizontal/vertical.

**Tiempo real / timers.**
- Cierre automático de vídeo `closevideo` (ms): cookie usuario `VideoSet` (min) y cookie servidor `videoClose` (s): ambos → el menor; solo uno → ese; ninguno → 0 (sin cierre). `showProgress=1`/`cancelVideoClose=1` → 0. Timer `closeVideoWindowTimer`. Intercom/escucha: cookie `Speak` (min, default 5) → `closeTalkListenWidowTimer`; broadcast `closeBroadcastTimer`.
- Control de tráfico `startFlowLimit` cada 5000 ms: si `vehicle.isOverFlowLimit()` y red 3G/4G (`status.network` 0/3/4) detiene la ventana y avisa `los dispositivos han alcanzado el flujo máximo, no pueden ser operados!`. También `checkFlowLimit` en evento `beforePlay` (aborta reproducción).
- Polling de ronda (arriba). Chequeo de carga del iframe cada 100 ms (`TtxVideo.runCheckTimer`) y `initFlash` cada 50 ms hasta que `swfobject.setWindowNum` existe.

**Notas para el clon.**
- El clon no necesita iframes: basta un componente de rejilla con N tiles que reciba (jsession, devIdno, chn, stream) y haga lo descrito en A.2-A.4.
- Selección de puerto: `getVideoServer()` elige el puerto con menos ventanas activas (solo hay un puerto: `loginServer.port`). Con HTTPS usa el mapa de puertos (A.3).
- `changeStream` (evento) alterna `stream` '0'↔'1' de la ventana.
- Conservar estado en cookies/LS equivalentes: `WindowNum`, `ViewSize`, `BufferTime`, `VideoSet`, `Speak`, `MaxPicture`.

### A.2 Protocolo de streaming (extraído de `cmsv6player.min.js`)
Puertos del servidor (documentación open + demos): **6603** usuario/consulta (HTTPS 16603), **6604** streaming de clientes (vivo, HLS, RTSP/RTMP/FLV, playback `/3/5`, descarga), **6605** login-server/lookup de servidor (HTTPS 16605), **6608** PTT, **6611** descarga de archivos/imágenes del servidor de almacenamiento (`/3/5?Type=3`), **6607** ejemplo de URL de audio, **6601/6602** puertos de dispositivo, **26608** ws por defecto del PTT embebido, `6617;6618;...6622` `clientOtherPort`. En producción tras nginx: HTTPS = puerto+10000 (16605 confirmado respondiendo; HTTP plano a 16605 devuelve 400).
1. **Lookup de servidor** (lo hace el reproductor antes de cada reproducción en vivo): `GET {http|https}://{ip}:{loginPort}/3/1?MediaType=1&Type=0&AVType={1|2}&DevIDNO={dev}&Channel={chn}`; si `AVType==2` (escucha) y `chn==-1` → `Channel=98`. Con `https:` el puerto pasa por `l1(port, HttpsMapPort)`; con `singleHttpsPort` la URL es `https://{ip}/{port}` (sin `:puerto`, ruteo por path). Respuesta OK: `{result:0, server:{clientIp, lanip, clientIp2, clientIp3, clientPort}, IsHttps?, HttpsMapPort?}`; error real observado: `{"cmsserver":1,"message":"device no support","result":45}` (dispositivo inexistente/sin soporte, HTTP 200). Mientras llega la respuesta hay `abort` por `AbortController`.
2. **Host del stream:** de `[clientIp, lanip, clientIp2, clientIp3]` toma el que coincide con el host usado (`u1`), si no el primero (`localhost`→`127.0.0.1`); si no hay → `127.0.0.1`. Esquema/puerto: `https:` y `IsHttps` → `wss://{host}:{l1(clientPort, HttpsMapPort)}` (o `wss://{host}/{puerto}` si singleHttpsPort); si no `ws://{host}:{clientPort}`.
3. **Conexión de datos** `{ws|wss}://host:port` + path:
   | Uso | Path | Notas |
   |---|---|---|
   | Vídeo en vivo | `/3/3?AVType=1&jsession={js}&DevIDNO={dev}&Channel={chn}&Stream={0 principal\|1 sub}` | Flujo FLV sobre WebSocket (o `http(s)://...` por fetch-stream con la misma ruta). |
   | Escucha (monitor) | `/3/3?AVType=2&jsession=&DevIDNO=&Channel={chn}` (`-1`→`98`) | audio; sin `Stream`. |
   | Interfono (recibir) | `/3/3?AVType=3` (o `4` según modo) `&jsession=&DevIDNO=&Channel=` | audio del dispositivo; el envío del micrófono usa PCM por el mismo socket (`ttx_doSendAudio`). Inferido. |
   | Reproducción remota | URL completa entregada por el servidor: `{ws|http}://host:6604/3/5?DownType=5&jsession=&DevIDNO=&FILELOC=&FILESVR=&FILECHN=&FILEBEG=&FILEEND=&PLAYIFRM=0&PLAYFILE=&PLAYBEG=&PLAYEND=&PLAYCHN=` | `startVod(win, url)`/`startVodM`. `PLAYCHN` = máscara de canales (`1<<(16+chn)` acumulada al elegir varios, p.ej. `"0,1,2,3"`). `PlaybackUrlWs` preferida (no Flash). `PLAYBEG/PLAYEND` en **ms** desde inicio de archivo. |
   | Descarga directa | `http://host:6604/3/5?DownType=3&jsession=&DevIDNO=&FLENGTH=&FOFFSET=0&MTYPE=1&FPATH=&SAVENAME=` (6611 si es servidor de almacenamiento) | `DownUrl`; vacío en dispositivos JT1078 (solo descarga por tareas). |
   | Imagen del servidor | `//host:6611/3/5?Type=3&FLENGTH=&FOFFSET=&MTYPE=&FPATH=&SAVENAME=` | campo `fsl`/`fileUrl`. |
   | PTT HTTP | `http://{host}:{pttPort}/8/1?DevIDNO=` (entrar) y `/8/3?GroupIDS=` | ver A.8 |
   | PTT WS | `ws://{ip}:{port}/ptt?devIdno={id}` | ver A.8 |
   | HLS (móvil) | `http://host:6604/hls/{tipo}_{dev}_{chn}_{stream}.m3u8?jsession=` ej. `1_10000_0_1` (tipo 1 = vídeo) | `<video><source type="application/x-mpegURL">`. |
   | RTSP / FLV / RTMP | `rtsp://`, `http://`, `rtmp://` + `host:6604/3/3?AVType=1&jsession=&DevIDNO=&Channel=0&Stream=1` | mismos query params; `AVType`: 1 vivo, 2 escucha. |
   Literales extra del bundle: `&ttxplayer=1&ttxver=1`, `/rtmp/ttxplayer/` (variantes internas del servidor).
4. **Autenticación en stream:** solo el `jsession` en la query de la URL de datos; no hay cifrado propio del stream ni respuestas AES en el flujo del reproductor (el AES del bundle es la librería `crypto-browserify`, sin uso con `ttx123456Aes1234`; esa clave no figura en `ttxvideo/` ni `open/`). Si `jsession` caduca el servidor corta el stream.
5. Reconexión: `reconnect=true` en opciones; error `reconn ttx_conntime timeout`.

### A.3 API JS del reproductor H5 (`new Cmsv6Player(options)`; en demos `swfobject`)
Constructor `options`: `domId` ('cmsv6flash'), `width` (px o 'auto'), `height`, `lang` ('zh-cn'|'en'|'zh-tw' o `lang_local`), `isVodMode` (true = barra de reproducción/arrastre; multicanal síncrono con `startVodM(url,"0,1,2,3")`), `viewSize`, `portrait`, `volume`, `reconnect`, `imgBase64Background`, `disable264VideoComp`, `enableBigScreenPreviewMainStream`, `logLevel` (0 debug,1 info,2 error), `singleHttpsPort`. `swfobject.getObjectById(id)` devuelve el mismo objeto (compat Flash). `embedSWF()` es no-op en H5.
| Método | Firma | Descripción |
|---|---|---|
| `setLanguage` | (path/lang) | idioma de la barra (`cn.xml` solo Flash) |
| `setWindowNum` | (n≤36; hasta 121 con `MaxPicture`) | nº de ventanas |
| `setPortrait` | (bool) | disposición vertical |
| `setServerInfo` | (ip, loginPort[, httpsMapPort "6604:16604;..."]) | servidor de login/lookup; `httpsMapPort` = `rootParent.httpsMapHttpPortParams` (viene de `Action_getMapHttpsPort.action` en `video.html`) |
| `startVideo` | (idx, jsession, devIdno, chn, stream, true[, ip, port, closeSec, alarmInfo{type,name,endType,alarmPackNumber}]) | vivo; stream 0 principal / 1 sub |
| `stopVideo` | (idx) | detener ventana |
| `startVod` / `startVodM` | (idx,url) / (url \| [urls], "chnList") | reproducción remota; `stopVodM()` |
| `seekVideo` | (idx, time) | posición (con `needSeek`) |
| `getVideoPlayTime` | (idx) | segundos reproducidos |
| `startListen`/`stopListen` | (jsession, dev, chn[, ip, port]) | escucha |
| `startTalkback`/`stopTalkback` | (jsession, dev, 0[, ip, port]) | interfono; `getTalkbackState()` |
| `startBroadcast`/`stopBroadcast` | (jsession, "dev1,dev2", 0, ip, port) | difusión a varios |
| `setListenParam`/`setTalkParam`/`setTalkMaxParam` | (params) | audio (`audioSampleRate`, `audioSampleBits`, `audioChannelNum`); demos usan `1` |
| `setVolume` / `setTalkbackVolume` | (idx, v) / (v) | volumen |
| `setVideoInfo` | (idx, titulo) | título de ventana |
| `setTagTitle` | (idx, tipo, pos, texto) | marca de agua |
| `setVideoTbarBgColor` | (idx, 'RRGGBB') | color barra (rojo `FF0000` alarma, `1c284e` policía) |
| `setToolBarVisible`, `setVideoFrame(idx,'full\|4:3\|16:9\|3:4\|9:16')`, `setBufferTime(idx,min[,max])`, `setBufferTimeMax`, `setVideoFocus`, `reSetVideo(idx)` | | UI de ventana |
| `addVideoMenu/delVideoMenu/clearVideoMenu`, `addMoreMenu/delMoreMenu/clearMoreMenu` | (idx, menuId, nombre, parte) | menú contextual |
| `addEventListener` | ("beforePlay"\|"onTtxVideoMsg"\|"onTtxVideoBeforePopMenu"\|"onTtxVideoRightMenu", fn) | `beforePlay(devIdno)` devuelve false para abortar |
| `clearAllPlay`, `getAllWindow`, `getIdleWindow(s)`, `getChannelWindow`, `isChannelExist/Preview`, `clearChannelPreview`, `setViewCloseTime`, `setAlarmParam`, `isAlarmPackAll`, `setWindowEndArmType`, `getVideoWindowTime`, `updateVideoOpt`, `destory`, `drawWatermarkImage`, `getWatermarkImageByUrl` | | utilidades internas |
**Eventos `onTtxVideoMsg(index, type)`:** `start`, `stop`, `finished`, `select`, `full`, `norm`, `oneMax`, `cancelOneMax`, `sound`, `silent`, `play`, `PicSave`, `WindowNorm`, `changeStream`; escucha: `startListen`,`stopListen`,`playListen`,`loadListen`,`listenNetError`,`listenStreamNotFound`,`listenStreamStop`; interfono: `startRecive`,`uploadRecive`,`playRecive`,`startTalk`,`loadRecive`,`reciveStreamStop`,`reciveNetError`,`reciveStreamNotFound`,`upload`,`uploadfull`,`uploadNetError`,`uploadNetClosed`,`stopTalk`,`showDownLoadDialog`,`plugMicrophone`,`connectInterrupt`,`isTalking`,`talkFinish`,`showDownLoadDialogByThirdPartDevelop`; difusión: `broadcasting`,`stopBroadcast`,`requireBroadcast`, `startBroadcast`. Constantes talk (`TTX_TALK_*`): 0 OK, 1 sin micrófono, 2 conexión fallida, 3 sin herramienta PCM, 4 ya hablando, 5 fin.
Requisitos: HTTPS o localhost para `getUserMedia` (micrófono; `unsupport getUserMedia`), WebGL (`[ER] WebGL not supported`), WebAssembly, WebSocket, Web Workers.
**Callbacks que el panel espera en la página padre** (`parent.*`): `ttxPlayerViewSelect(dev,chn)`, `ttxPlayerReplayMsg(type)`, `ttxVideoRightBeforeMsg(idx,dev,chn,isPreview)`, `ttxVideoRightMenuClickMsg(idx,menuId,dev,chn,win)`, `onToolbarClick(idx,dev)`, `ttxPlayerListenMsg`, `ttxPlayerTalkbackMsg`, `ttxPlayerBroadcastBackMsg`, `ttxPlayerDocumentMouseClick/Move`, `ttxPollVideo.{doClearAll,windowIsAllPlay}`, `previewVideoPoll(name,idx)`, `showVideoReplayMask`/`hideVideoReplayMask`, `setRefinterval`, `setAlarmRefinterval`, `switchToMultiScreenPage`, `doClickHideMap`, `paneInfo`, `currentTree.selectCheckedVehicle()`, `loginServer`.

### A.4 Fachada `TtxVideo` (padre → iframe) `ttxvideoapi.js`
`initialize(cb)`, `isLoadSuc()`, `previewVideo(devIdno, arrChn[], stream, arrTitle[], viewCloseTime, armType, isVideo)`, `windowIsAllPlay()`, `doClearAll()`, `stopAll()`, `playAll()`, `disableSysRight(id, disable, fn)`, `startTalkback(dev)` / `stopTalkback()`, `startBroadcast(devs)` / `stopBroadcast()`, `startListen(dev, chn)` / `stopListen()`, `isPlaying(dev,chn,stream)`, `stopChannelPreview(...)`, `clearChannelPreview(...)`, `getCurFocusWindow()`, `setTvplayTitle`, `isAlarmPackAll(n)`, `setWindowEndArmType(dev,endType)`, `getVideoWindowTime()`, `getVideoPlayTime()`, `isPreview()`, `stopIndexWindowPreview(i)`, `addVideoMenu/delVideoMenu/clearVideoMenu(i,...)`, `getTalkbackPlayTime()/setTalkbackPlayTime(offset)`, `initMulPanel(fileInfo, files, cb)`, `startVideoReplay(title, url, is1078)`, `seekVideo(t)`, `clearVideoReplay()`, `initProgress(...)`, `hideAllVolumeMenu()`, `getVideoPlayer()`. Constantes: `STREAM_MAIN=0`, `STREAM_SUB=1`. `startVideoReplay` resetea ventana 0, `setBufferTime(3,6)`, aplica marca de agua y llama `startVodM(url, window.index)`.
Reglas de ventana (`TtxPlayer`): reutiliza ventana si ya existe (dev,chn,stream); si no, primera libre; si no, la última de otro dispositivo (alarma: `getOtherLastAlarmWindow`); intercom/escucha cuentan como ventanas virtuales para el reparto de puertos.

### A.5 Demos de reproductor (`open/player/*`) - qué muestran
| Archivo | Propósito / flujo | Endpoints / params |
|---|---|---|
| `video.html`, `videoH5.html` | Vídeo en vivo de un dispositivo por URL: `?devIdno=|vehiIdno=&jsession=|account=&password=&channel=&close=&lang=&serverPort=` (serverPort default 6605). Sin `jsession` hace login. Muestra hasta 9 canales (1→1 ventana, ≤4→4, resto→9), `startVideo(i, jsession, devIdno, i, 1, true)` (**stream 1 = sub**), cierra cada canal tras `close` s (cuenta atrás `closeTip`). | `POST StandardApiAction_loginEx.action` (`account`,`passwd`) → `jsession`; `POST StandardApiAction_getVideoDevice.action` (`jsession`,`devIdno`,`vehiIdno`) → `isVideoDevice`, `devIdno`, `chnCount`, `abbr`; `video.html` además `Action_getMapHttpsPort.action`. Errores: `result 5`=sesión inválida (`jsessionError`), `8`=sin permiso (`vehicleNotOperate`), otro=`deviceNoExist`; `!isVideoDevice`=`errorVideoDevice`. |
| `videoExample.html` (Flash) / `videoExampleH5.html` | Consola de pruebas de la API (init, vivo, escucha, interfono, búsqueda, descarga, reproducción). `serverPort` 6605; plantilla de playback `ws://127.0.0.1:6604/3/5?DownType=5&jsession=&DevIDNO=&FILELOC=1&FILESVR=0&FILECHN=0&FILEBEG=..&FILEEND=..&PLAYIFRM=0&PLAYFILE=..&PLAYBEG=..&PLAYEND=..&PLAYCHN=0`. | `StandardApiAction_login.action`, `checkDevIfExist.action`, `getVideoFileInfo.action`. |
| `video-demo.html` | Demo con campos IP/puerto/jsession manuales (`serverPort` 6605). | `StandardApiAction_checkDevIfExist.action` (**responde `{"result":7,"message":"Param Error"}` sin params correctos; los params exactos no están en doc**). |
| `video-replay.html` | Reproducción por URL directa (puerto 6605). | - |
| `RealPlayVideo.html/.js` | Demo Flash en vivo con tabla de vehículos. Params: `PlateNum`/`vehno`, `color`, `channel`, `close`, `closeMins`, `jsession`/`sessid`, `account`,`passwd|password`, `id`,`pwd`, `md5`, `errorType`, `lang`. | `StandardLoginAction_sessionLogin.action?userSession=` (convierte sesión web→API, **no ejecutado: crea sesión**), `StandardApiAction_login.action`, `getVideoDevice`, `StandardLoginAction_getLoginServer.action`, `StandardLoginAction_getUserVehicleExForIndex.action`. |
| `PlayBackVideo.html/.js` | Demo de búsqueda + reproducción + descarga. Params: `PlateNum`,`beginTime`,`endTime`,`channel`,`crossDay`,`jsession`,`account`,`passwd`,`md5`,`lang`. | `getVideoFileInfo`, `getVideoHistoryFile` (cruce de día), `getVideoDevice`, `addDownloadTask.action` (alta de tarea de descarga: `jsession`,`did`,`fbtm`,`fetm`,`sbtm`,`setm`,`lab`,`fph`,`vtp`,`len`,`chn`,`dtp`), `StandardTTSAction_doDownloadVideoFileInfo.action` (descarga; código comentado), `TestAction_loadEmployees.action` (resto de pruebas). |
| `VideoSearchDemo.html` | Búsqueda de archivos y reproducción/descarga con tabla flexigrid. Columnas (ES de `lang`): operador, `fileIndex`, `fileTime`, `alarm_record_type` (`type`), `terminalDevice`, `alarm_channel`, `fileLocation` (`loc`), `fileSize`, `file`; ocultas `svr,devIdno,len,chnMask,beg,end`. Parámetros de búsqueda: `MediaType=2`, `DownType=2`, `DevIDNO`, `Location`(LOC), `CHN` (-1 todos), `YEAR`,`MON`,`DAY`,`RECTYPE`,`FILEATTR`,`BEG`,`END`. | `login.action` → `queryUserVehicle.action` (lista), `getVideoFileInfo.action` o `getVideoHistoryFile.action`. Postproceso: ordena `files`, `chnMask>0` → canales por máscara y `isSegment=true` (solo descarga por segmentos); `chn==98` = todos los canales; `type==1` (alarma) fila roja `#FF0000`; errores vía `showDialogErrorMessage(result, cmsserver)`. Reproducción: usa `PlaybackUrlWs` si no es IE ni `LS playerType=flash`; sustituye `PLAYCHN=0`→`PLAYCHN=<chn>`; `analyFileInfoAddress` reescribe host/puerto de las URLs. |
| `PlayBackVideo.js` `QueryServer(id,'down'|'replay')` | descarga/replay según archivo. | - |
| `jquery.query-2.1.7.js`, `swfobject*.js`, `videoPlayUtil.js` | utilidades (parseo de query, embed Flash, helpers). | - |

### A.6 Búsqueda, descarga y reproducción (contrato de datos)
Detalle completo de parámetros y campos en `19a` (IDs 46, 419, 47, 48, 481, 49, 50, 400, 401, 405, 406, 408, 409, 414, 415). Puntos clave para el clon:
- `getVideoFileInfo` (un día) / `getVideoHistoryFile` (JT1078, rango `YEAR/MON/DAY` → `YEARE/MONE/DAYE`). `LOC`: 1 dispositivo, 2 servidor de almacenamiento, 4 servidor de descarga. `CHN` -1 = todos. `RECTYPE` 0 normal /1 alarma / -1 todos; `FILEATTR` 1 imagen / 2 vídeo; `BEG/END` segundos 0-86399. En dispositivos NO 1078 los demás (`ARM1,ARM2,RES,STREAM,STORE`) van a 0.
- Respuesta `files[]`: `devIdno, chn, chnMask, beg, end (puede >86400 = cruza día), year (+2000), mon, day, file, len, loc, svr, type, recing, mulPlay, mulChn, arm, arm1, arm2, res, streamtype, stream (1 = solo descarga por segmentos), store, mediaType, sourceId, label, DownTaskUrl, DownUrl (vacío en 1078), PlaybackUrl, PlaybackUrlWs`. Al usar las URL hay que rellenar `jsession` (y `SAVENAME` en descarga, `PLAYBEG/PLAYEND` en reproducción).
- Búsqueda por dispositivo (LOC=1) envía comando al equipo -> carga en campo; **no se ejecutó** en esta fase.
- Tareas de descarga por segmentos: `addDownloadTask` (alta), `downloadTasklist` (400), `delDownloadTasklist` (401).

### A.7 `open/map/vehicleMap.html` + `js/vehicleMap.js` (mapa embebible de un vehículo)
Params URL: `vehiIdno|devIdno`, `jsession` (o `account`+`password|passwd` → `loginEx`), `abbr`, (mapType comentado). Carga `ttxmap/ttxmap.html?rectSearch=0` en iframe, oculta toolbar, habilita cambio de mapa, bloquea clic derecho. Mapas soportados por `savePageMapType`: Google 0 (toMap=1), Baidu 3 (2), Gaode 4 (3), Bing 9, Baidu offline 7, Google offline 8, OSM 10, Google tiles 11, 4D 12.
Endpoints: `loginEx.action` (`account`,`passwd`), `getVehicleDevice.action` (`toMap`,`vehiIdno`,`devIdno`,`jsession`) → `vehicle`; `getDeviceStatus.action` (mismos params) → `status[]` (`id`, `ol`, `gt`, lat/lng geocodificados, `huangXiang`, `speed`, `image`...).
Timer: `flashStatusInterval = 5000` ms refresca estado y reubica el marcador. Errores: result 5/8/otro como arriba; en refresco `monitor_flashVehicleError`.
### A.8 `open/ptt/ptt.html` + `ptt.js` (PTT / radio por grupos)
Usa `Cmsv6Ptt` (bundle anterior): `startWork(devIdno, pwd, server, port)` (puerto 6608, demo `10000/000000`), `stopWork()`, `requireTalk(cb, 1|0)`, `switchGroup(cb, groupId, terId, enter)`, `readGroup(cb)`, `readMember(cb)`, `createTempGroup(cb,...)`, `addTempGroupMember`, `delTempGroupMember`, `deleteTempGroup`, `sendTts(cb, ...)`; eventos `login{ret,groupId,terId}`, `talk{groupId,terId,start}`, `switch`, `tts`, `group` (`updateInfo`). Botones UI: Login/SignOut, Enter/Leave, Force Enter/Leave, Create Temp Group, Add/Del Temp Group Member, Delete Temp Group, Talk/Stop Talk, Send Tts. Códigos PTT: 0 OK, 198 sin herramienta PCM, 199 sin MIC, 200 contraseña, 201 ya logueado, 202 red, 203 sin derecho a hablar, 204 otro hablando, 205 sin grupo, 206 grupo no existe, 207 no es miembro, 208 ya hay grupo temporal, 209 no es temporal, 210 sin permiso, 211 BD, 212 desconocido, 213 offline, 214 terminal no existe, 215 terminal offline, 216 terminal hablando, 217 en grupo temporal. Solo visible en docs si `police` (id 501001). **No se ejecutó (es control de dispositivos).**
### A.9 `open/trackReplay/*` y `open/vehicleStatus.html`
- `trackReplay/Track.html` + `js/Track.js`, `trackplay.js`, `vehicleMap.js`: reproductor de trayectoria embebible. Params: `vehiIdno`, `jsession|sessid`, `begintime`, `endtime`, `auto` (autoplay), `abbr`, `account`+`password|passwd`. Endpoints: `loginEx`, `getVehicleDevice`, `StandardApiAction_isPoliceSystem.action`, `POST /report/StandardTrackAction_query.action?pageRecords=500&currentPage=N` (paginación de 500; puntos con `gpsTime`,`speed`,`nliCheng`,`licheng`...), export `/report/StandardTrackAction_gpstrackExcel.action?begintime=&endtime=&parktime=&toMap=&exportType=&vehiIdnosEx_=`. Tabla de puntos (flexigrid): operador, índice, fecha (`gpsTime`), velocidad, kilometraje actual/total, posición, estado, alarma. Descarta puntos inválidos: (Δ`nliCheng`·1000)/Δt ≥ 500 m/s. Es una variante del módulo TrackManagement (ver archivo de ese módulo).
- `vehicleStatus.html`: tabla flexigrid de última posición (`StandardApiAction_vehicleStatus.action`, params `jsession`,`vehiIdno`,`toMap`(2),`gird=1`,`geoaddress=1` opcional; columnas: `Nº`, `Matrícula`(`vi`), `Fecha`(`tm`), `Posición`(`pos`); 15 filas/página). Auto-refresco seleccionable 30/60/90/120/180/240/300 s (default 30). Login por `loginEx` si no hay `jsession|userSession`.

### A.10 `ttxline` (monitor de líneas)
Iframe con panel de línea y overview: sin endpoints (datos del padre: `lineManager`, `vehicleManager`). API `TtxLine`: `initialize(cb)`, `loadAllLine()`, `initLine(lineId)`, `updateLineStatus()`, `deleteLine(lineId)`, `getCurLineId()`, `getMonitorLineList()`, `initLineOverview()`. Callbacks al padre: `selectLine(lineId, true, true)`, `ttxMapDocumentMouseClick/Move`. Funciones internas: estaciones, vehículos por tramo, `switchLineDirect()` (ida/vuelta), tip de vehículo (`displayVehicleTip/Info`, alarmas GPS/vídeo). Usa `jquery.sliderTabs.js` (pestañas deslizantes de líneas).


---
## PARTE B - Open API (`/808gps/open/*`)

### B.1 Páginas y navegación
| Página | Contenido real |
|---|---|
| `open/webApi.html` (+ `js/webApi.js`, `js/apiPage.js` 8.8k líneas) | Documentación “Web Api” autogenerada en JS. Navbar: Inicio (`../login.html`), Web Api, Phone Api (apunta a `appApi.html`; `phoneApi.html` y `windowsApi.html` están comentados en la navbar). Menú lateral por grupos (ver B.4). Antes de pintar llama `POST StandardLoginAction_information.action` (campo `police`=1 cambia el menú a modo policía; `ChineseMainTitle/EnglishMainTitle`, copyright). Idioma por `?lang=zh|en`. Las URLs de ejemplo usan `serverIp` = host de la página; puertos 6603/6605 (HTTPS 16603/16605). |
| `open/appApi.html` + `js/appApi.js` | Solo enlaces a demos: iOS `github.com/tongtianxing/ios_cmsv6demo` y Android `github.com/tongtianxing/android_cmsv6demo`. Sin endpoints propios. |
| `open/phoneApi.html` + `js/phoneApi.js` | Obsoleta/rota: grupos “android-operate” (id 61) e “ios-operate” (id 71) que reutilizan los ids de la web (muestran “Inquiry Linkage Alarm” y “Save Flow Configuration”). Sin contenido propio. |
| `open/windowsApi.html` + `js/windowsApi.js`, `windowsApiPage.js` | Esqueleto de “Windows SDK” (OCX/wsdk: login/logout, vehículo, vídeo, control, ocx, `getAccount`, `login`); casi todas las etiquetas de idioma no existen (aparece `undefined`). Sin endpoints HTTP; descripción de funciones nativas `nWindow`, `szDevIDNO`. Se puede ignorar. |
| `open/example/explain.html` | Tabla de **tipos de alarma** (`armType`): Nº, id, nombre, descripción de parámetros `p1..p4`/`info` (generada a 19a, sección D1). Enlazada desde API id 35. |
| `open/example/permissionExplain.html` | Tabla de **ids de permiso** (`perssionType`) (19a D2). |
| `open/example/VehicleStateExplain.html` + `langVehicleState.js` | Tabla de **bits de estado** `s1..s4/ss1/es1`, GPS/IO/discos/3G... (19a D3). |
| `open/example/codeExplain.html` | Explica codificación de parámetros (`encodeURI(encodeURI())` en URL o `encodeURI()` en ajax). |
| `open/map/vehicleMap.html`, `open/trackReplay/*`, `open/ptt/ptt.html`, `open/vehicleStatus.html`, `open/player/*` | Demos embebibles; ver Parte A (A.5 a A.9). |

### B.2 Autenticación y convenciones (aplica a todos los endpoints de `StandardApiAction_*`, `AccountAction_*`, `DriverAction_*`, `MapMarkerAction_*`, `PeopleAction_*`)
- Login: `GET|POST /StandardApiAction_login.action?account=&password=` → `{"result":0,"jsession":"<uuid>","account_name":"admin","JSESSIONID":"<uuid>"}` (confirmado en vivo con las credenciales del proyecto). Variante usada por todas las demos: `POST /StandardApiAction_loginEx.action` con `account` y `passwd` (no documentada en el índice; devuelve también `jsession`). `encryptPwd` (alta de usuario/organización, doc B.5) indica que la contraseña va en MD5 (`account_password_md5`); `md5.js` (`hex_md5`) se carga en la página.
- Todos los demás: `jsession` obligatorio como parámetro (GET o POST form), nunca cabecera. Logout: `/StandardApiAction_logout.action` (`jsession`; el ejemplo de la doc usa `sessid`, error de doc; los demos aceptan `jsession` o `sessid`).
- Entrar a la web con la sesión API: `/808gps/index.html?userSession=<jsession>&clientLogin=1|2` (1 = solo backend sin vídeo; 2 = con posición/vídeo/trayectoria; mayor prioridad que `menuIds`), `&menuIds=25,26` (25 vídeo en vivo, 26 reproducción), `&menuKey=<clave de grupo>` (menú personalizado en “gestión de operaciones > menú personalizado”, prioridad máxima). Internamente `StandardLoginAction_sessionLogin.action?userSession=`.
- JSONP: añadir `callback=<alfanumérico_>` → respuesta `text/javascript` (JSONP); la respuesta incluye `callback`. JSON normal: `application/json;charset=utf-8`.
- Codificación: todo UTF-8; valores con URLEncode (RFC 1738). Para chino usar `encodeURI(encodeURI(x))` en URL directa o `encodeURI(x)` en `$.ajax data` (recomendado).
- Respuesta universal: `result` (0 OK) (la doc lo escribe `retult`, errata). Respuestas del servidor intermedio añaden `"cmsserver":1` y `message` (códigos de B.3b).
- Credenciales en query string (GET) quedan en logs/proxy: el clon debe usar POST y **nunca** repetir `password` en claro en la UI.
- Flags de servidor observados (`information`): `showApi:0` (la web podría ocultar el enlace de API), `enableAPILoginProhibited:0`, `enableAESLogin:0`, `police:0`.

### B.3 Códigos de resultado globales
**a) `result` web (error code)**
| Código | Significado (EN doc) | Texto ES sugerido |
|---|---|---|
| 0 | OK | - |
| 1 / 2 | Usuario o contraseña incorrectos | Usuario o contraseña incorrectos |
| 3 | Usuario deshabilitado | ¡El usuario ha desactivado! |
| 4 | Usuario caducado | Usuario caducado |
| 5 | Sesión no existe | Sesión inválida/vencida (volver a login) |
| 6 | Excepción del sistema | ¡El sistema es anormal! |
| 7 | Parámetro de petición incorrecto (también `message:"Param Error"`) | ¡Los parámetros de solicitud no son correctos! |
| 8 | Sin permiso sobre el vehículo o dispositivo | Sin permiso para operar el vehículo |
| 9 | Fecha inicio > fecha fin | ¡El tiempo de inicio no será mayor que el tiempo de finalización! |
| 10 | Rango de tiempo demasiado largo | - |
| 11 | Ya existe tarea de descarga de vídeo | - |
| 12 | La cuenta ya existe | - |
| 13 | Sin permiso de operación | - |
| 14 | Límite de dispositivos alcanzado | - |
| 15 | Dispositivo ya existe | - |
| 16 | Vehículo ya existe | - |
| 17 | Dispositivo ya en uso | Dispositivo ya en uso |
| 18 | Vehículo no existe | - |
| 19 | Dispositivo no existe | - |
| 20 | Equipo no pertenece a la empresa actual | - |
| 21 | Nº de registro de dispositivos no coincide / excede | El número de registro del dispositivo no coincide... |
| 24 | Excepción de conexión de red | - |
| 25 | Nombre de regla ya existe | - |
| 26 | Regla no existe | - |
| 27 | Información no existe | - |
| 28 | `userSession` ya existe | - |
| 29 | Organización/empresa no existe | - |
| 32 | Equipo no en línea | - |
| 34 | Usuario SSO ya conectado | - |
**b) `result` con `cmsserver:1` (servidor de medios/dispositivos)**: 2 sin permiso de usuario; 3 parámetro incorrecto; 4 error de BD; 5 información no existe; 6 error desconocido; 7 nombre ya usado; 21 dispositivo no existe; 22 sin respuesta del dispositivo; 23 equipo no en línea; 26 conexión con dispositivo interrumpida; 27 ruta de almacenamiento no definida. Observado en `/3/1`: **45 "device no support"**.
c) Los textos ES existen en `lang_es.js` (`errorVideoDevice`, `jsessionError`, `vehicleNotOperate`, `deviceNoExist`, `loginError`, `monitor_flashVehicleError`, ...), mapear por código.

### B.4 Índice de los 103 endpoints (modo no policía; detalle completo en 19a)
Notas: `*` = obligatorio. El campo `jsession*` es implícito en todos salvo login. “-” en respuesta = ver 19a (varias tablas o respuesta genérica `result`). Los ids 41-45, 48, 410-411, 417, 481, 500009 son páginas “de cliente” (reproductor/JS), no URL de API.

| ID | Grupo | Título | Método | URL | Params (* obligatorio) | Campos de respuesta |
|---|---|---|---|---|---|---|
| 21 | Login And Logout | Login | GET/POST | `/StandardApiAction_login.action?` | account*, password* | jsession |
| 22 | Login And Logout | Logout | GET/POST | `/StandardApiAction_logout.action?` | jsession* |  |
| 36 | Query Vehicle | Get User Vehicle | GET/POST | `/StandardApiAction_queryUserVehicle.action?` | jsession* |  |
| 31 | Query Vehicle | Get DevIdno | GET/POST | `/StandardApiAction_getDeviceByVehicle.action?` | vehiIdno | did, vid, type |
| 32 | Query Vehicle | Get Device Online | GET/POST | `/StandardApiAction_getDeviceOlStatus.action?` | devIdno, vehiIdno, status | did, vid, online |
| 33 | Query Vehicle | Get Device Status(GPS) | GET/POST | `/StandardApiAction_getDeviceStatus.action?` | jsession*, devIdno, vehiIdno, geoaddress, driver, toMap, language | id, vid, lng, lat, ft, sp, ol, gt, pt, dt, ac, fdt, net, gw, s1, s2, s3, s4, t1, t2, t3, t4, hx, mlng, mlat, pk, lc, yl, viceYl, ps, tsp, dn, jn, lt, ust, sn, lg, rt, ls, ct, ios, es, aq, adas1, adas2… |
| 34 | Query Vehicle | Get Device Track | GET/POST | `/StandardApiAction_queryTrackDetail.action?` | devIdno*, begintime*, endtime*, distance, parkTime, geoaddress, currentPage, pageRecords, toMap | tracks, totalPages, currentPage, pageRecords, totalRecords |
| 35 | Query Vehicle | Get Device Alarm(Page) | GET/POST | `/StandardApiAction_queryAlarmDetail.action?` | devIdno, vehiIdno, begintime*, endtime*, armType*, handle, currentPage, pageRecords, geoaddress, toMap | info, desc, atp, did, vid, cid, etm, stm, guid, p1, p2, p3, p4, img, hd, hdu, hdc, hdt, ss1, ss2, es1, es2, slng, slat, elng, elat, ssp, esp, slc, elc, smlng, smlat, emlng, emlat, sps, eps, createtime… |
| 37 | Query Vehicle | Acquiring device real time alarm | GET/POST | `/StandardApiAction_vehicleAlarm.action?` | jsession*, DevIDNO, toMap | info, guid, desc, type, DevIDNO, hd, img, p1, p2, p3, p4, lng, lat, sp, pk, net, mlng, mlat, s1, s2, s3, s4, t1, t2, t3, t4, lc, hx, gt, yl, srcAt, srcTm, stType, time, dct, lid, sfg, snm, tsp, sst |
| 38 | Query Vehicle | Vehicle Mileage | GET/POST | `/StandardApiAction_runMileage.action?` | jsession*, vehiIdno, begintime*, endtime*, currentPage, pageRecords | mile, vehIdno |
| 39 | Query Vehicle | Vehicle Parked | GET/POST | `/StandardApiAction_parkDetail.action?` | jsession*, vehiIdno, begintime*, endtime*, parkTime*, toMap*, geoaddress, currentPage, pageRecords | vehiIdno, companyName, alarmTotalTime, startPosition, armTimeStart, armTimeEnd |
| 40 | Query Vehicle | Vehicle Latest Location | GET/POST | `/StandardApiAction_vehicleStatus.action?` | jsession*, vehiIdno, toMap, geoaddress, currentPage, pageRecords | vi, tm, jd, wd, pos |
| 30 | Query Vehicle | Mileage Details Report | GET/POST | `/StandardApiAction_getOilTrackDetail.action?` | jsession*, begintime*, endtime*, vehiIdno, toMap, byOil, currentPage, pageRecords | vehiIdno, companyName, plateType, bTimeStr, eTimeStr, liCheng, youLiang, startPosition, endPosition, totalPages, currentPage, pageRecords, totalRecords |
| 1135 | Query Vehicle | Detailed information of access area | GET/POST | `/StandardApiAction_queryAccessAreaInfo.action?` | jsession*, vehiIdno*, begintime*, endtime*, toMap*, currentPage, pageRecords | vehicle, gpsTime, lat, lon, customArea, passType |
| 417 | Video Business | Init Video Plug(H5, not IE) | - | `-` |  |  |
| 41 | Video Business | Init Video Plug(H5 and Flash) | - | `-` |  |  |
| 42 | Video Business | Live Video(PC/mobile URL) | - | `-` |  |  |
| 43 | Video Business | Live Video(PC/mobile JS) | - | `-` |  |  |
| 410 | Video Business | Real Time Video (Mobile WEB HLS live address) | - | `-` |  |  |
| 411 | Video Business | Real Time Video (Mobile WEB HLS page) | - | `-` |  |  |
| 44 | Video Business | Monitor（PC/mobile JS） | - | `-` |  |  |
| 45 | Video Business | Talkback（PC/mobile JS） | - | `-` |  |  |
| 412 | Video Business | RealTime Video RTSP | - | `-` |  |  |
| 413 | Video Business | RealTime Video RTMP(FLV) | - | `-` |  |  |
| 418 | Video Business | RealTime Video RTMP | - | `-` |  |  |
| 405 | File related business | RealTime Video | GET/POST | `/StandardApiAction_realTimeVedio.action?` | DevIDNO*, Chn*, Sec*, Label* | result |
| 46 | File related business | Query Video | GET/POST | `/StandardApiAction_getVideoFileInfo.action?` |  |  |
| 419 | File related business | Query Video（Cross Day） | GET/POST | `/StandardApiAction_getVideoHistoryFile.action?` |  |  |
| 47 | File related business | Download Video | GET/POST | `Segment Download/StandardApiAction_addDownloadTask.action?` |  |  |
| 48 | File related business | Remote Playback（PC/mobile） | - | `-` |  |  |
| 481 | File related business | Remote Playback HTML5（PC/mobile） | - | `-` |  |  |
| 49 | File related business | Img Capture | GET/POST | `/StandardApiAction_capturePicture.action?` | jsession*, DevIDNO*, Chn*, Type*, Resolution | FPATH, FOFFSET, FLENGTH, DownUrl |
| 50 | File related business | Get snap photos | GET/POST | `//127.0.0.1:6611/3/5?Type=3` | Type*, FLENGTH*, FOFFSET, MTYPE*, FPATH*, SAVENAME |  |
| 400 | File related business | Subsection Download Task | GET/POST | `/StandardApiAction_downloadTasklist.action?` | devIdno, begintime*, endtime*, taskTag, status, currentPage, pageRecords | did, err, uid, chn, dbtm, detm, dph, svr, dtp, lab, sbtm, setm, nfbtm, nfetm, stu, vtp, fph, len, ftp, ctm, fbtm, fetm, totalPages, currentPage, pageRecords, totalRecords |
| 401 | File related business | Delete Device Download the subsection task | GET/POST | `/StandardApiAction_delDownloadTasklist.action?` | devIdno*, taskTag | result |
| 406 | File related business | Insert\Video\Audio\Picture Record | GET/POST | `/StandardApiAction_addMediaInformation.action?` | devIdno*, channel*, mediaType*, fileType*, filePath*, fileOffset*, fileSize*, fileSTime*, fileETime*, Label*, svrIDNO* | result |
| 408 | File related business | FTP File Upload | GET/POST | `/StandardApiAction_ftpUpload.action?` | DevIDNO*, CHN*, BEGYEAR*, BEGMON*, BEGDAY*, BEGSEC*, ENDYEAR*, ENDMON*, ENDDAY*, ENDSEC*, ARM1*, ARM2*, RES*, STREAM*, STORE*, NETMASK*, jsession* | result, SEQUENCE |
| 409 | File related business | FTP Task Status Query | GET/POST | `/StandardApiAction_queryFtpStatus.action?` | seq*, devIdno*, jsession* | result, status, downloadUrl, playUrl |
| 414 | File related business | FTP Task List Query | GET/POST | `/StandardApiAction_queryDownLoadReplayEx.action?` | devIdno*, begintime*, endtime*, status, currentPage, pageRecords, jsession* | result, vehiID, devIDNO, sequence, chnMask, upLoadPath, filePath, fileBegTime, fileEndTime, arm1, arm2, alarmParam, resourceType, streamType, storeType, networkMask, taskStatus, uploadSpeed, uploadPro… |
| 415 | File related business | FTP Upload Control | GET/POST | `/StandardApiAction_controllDownLoad.action?` | seq*, devIdno*, taskType*, jsession* | result, SEQUENCE |
| 1101 | Active Safety Business | Security Alarm Inquiry | GET/POST | `` |  |  |
| 1102 | Active Safety Business | Security Evidence Inquiry | GET/POST | `/StandardApiAction_performanceReportPhotoListSafe.action?` | jsession*, vehiIdno*, begintime*, endtime*, alarmType*, mediaType, toMap, currentPage, pageRecords | mediaType, status, fileETime, fileSTime, channel, position, devIdno, vehiIdno, jingDu, weiDu, fileSize, alarmType, fileUrl, videoFile, fileTime, fileOffset, alarmParam, label, totalPages, currentPage,… |
| 102 | Active Safety Business | Evidence Query | GET/POST | `/StandardApiAction_alarmEvidence.action?` | jsession*, devIdno*, begintime*, alarmType*, guid*, toMap, md5 |  |
| 402 | Video 1078 Business | User media traffic query | GET/POST | `/StandardApiAction_userMediaRateOfFlow.action?` | jsession*, begintime*, endtime*, userIds*, type, currentPage, pageRecords | name, devIdno, subType, totalTime, startTime, endTime, flowUsed, totalPages, currentPage, pageRecords, totalRecords |
| 403 | Video 1078 Business | Resource Catalog Summary | GET/POST | `/StandardApiAction_catalogSummaryApi.action?` | devIdno*, begintime*, endtime*, alarmSourceType, currentPage, pageRecords | vn, sr, fs, ft, sum, totalPages, currentPage, pageRecords, totalRecords |
| 404 | Video 1078 Business | Resource Catalog Detail | GET/POST | `/StandardApiAction_catalogDetailApi.action?` | devIdno*, begintime*, endtime*, alarmSourceType, mediatype, storetype, bittype, arlamtype, arlamtype2, currentPage, pageRecords | vn, cn, sr, st, et, pl, a1, a2, bt, tp, ft, fs, sjd, swd, ejd, ewd, totalPages, currentPage, pageRecords, totalRecords |
| 100 | Video 1078 Business | Picture Query | GET/POST | `/StandardApiAction_queryPhoto.action?` | devIdno, begintime*, endtime*, filetype, alarmType, currentPage, pageRecords | devIdno, channel, fileType, filePath, fileSize, svrId, alarmType, alarmParam, updateTime, encode, fileOffset, fileTime, gpsstatus, totalPages, currentPage, pageRecords, totalRecords, reservChar1, rese… |
| 101 | Video 1078 Business | Audio And Aideo Auery | GET/POST | `/StandardApiAction_queryAudioOrVideo.action?` | devIdno*, begintime*, endtime*, alarmType, type*, filetype, currentPage, pageRecords | devIdno, channel, fileType, filePath, fileSize, svrId, alarmType, alarmParam, updateTime, mediaType, fileSTime, fileETime, status, totalPages, currentPage, pageRecords, totalRecords |
| 60 | Rule related business | New Linkage Alarm | GET/POST | `/StandardApiAction_mergeRule.action?` | jsession*, name*, begintime*, endtime*, alarmType*, type*, param*, text | rule_id |
| 61 | Rule related business | Inquiry Linkage Alarm | GET/POST | `/StandardApiAction_loadRules.action?` | jsession*, name, armType, ruleType*, currentPage, pageRecords | id, name, type, beginTime, endTime, armType, text, param, totalPages, currentPage, pageRecords, totalRecords |
| 62 | Rule related business | Edit Linkage Alarm | GET/POST | `/StandardApiAction_editRule.action?` | jsession*, id*, name*, begintime*, endtime*, param*, text |  |
| 63 | Rule related business | Delete Linkage Alarm | GET/POST | `/StandardApiAction_delRule.action?` | jsession*, id* |  |
| 64 | Rule related business | Device Rule Equipment Association | GET/POST | `/StandardApiAction_devRulePermit.action?` | jsession*, ruleId*, devIdno* |  |
| 65 | Rule related business | Query Rule Device Association | GET/POST | `/StandardApiAction_loadDevRuleByRuleId.action?` | jsession*, ruleId*, currentPage, pageRecords | id, devIdno, ruleId, totalPages, currentPage, pageRecords, totalRecords |
| 66 | Rule related business | Delete Regular Device Association | GET/POST | `/StandardApiAction_delDevRule.action?` | jsession*, id, devIdno*, ruleId |  |
| 67 | Rule related business | Query Rules Based On Rule Type | GET/POST | `/StandardApiAction_queryRuleList.action?` | jsession*, ruleType*, currentPage, pageRecords | name, id, type, utm, expand, cName |
| 52 | Control Business | Vehicle Control | GET/POST | `(1)GPS Reporting Interval/StandardApiAction_vehicleControlGPSReport.action? ; (2)Other Vehicle Control/StandardApiAction_vehicleControlOthers.action?` |  |  |
| 53 | Control Business | TTS | GET/POST | `/StandardApiAction_vehicleTTS.action?` | DevIDNO*, Text*, Flag | result |
| 54 | Control Business | PTZ control | GET/POST | `/StandardApiAction_sendPTZControl.action?` | DevIDNO*, Chn*, Command*, Speed*, Param* | result |
| 55 | Device Management | Get Device Info | GET/POST | `/StandardApiAction_getLoadDeviceInfo.action?` | devIdno*, jsession* | Version, WLanActive, WLanType, WLanAddr, WifiActive, WifiAddr, WifiAP, ChanNum, Record, VideoLost, DiskNum, DiskInfo, AllVolume, LeftVolume |
| 81 | Device Management | Add Device | GET/POST | `/StandardApiAction_addDevice.action?` | jsession*, devIdno*, protocol*, devType*, companyName*, account, factoryType*, channelNum |  |
| 86 | Device Management | Modification of Equipment | GET/POST | `/StandardApiAction_editDevice.action?` | jsession*, devIdno*, devType*, protocol, audioCodec, factoryType, channelNum, model, factory |  |
| 82 | Device Management | Add Vehicle | GET/POST | `/StandardApiAction_addVehicle.action?` | jsession*, vehiIdno*, devIdno*, devType*, companyName*, account, plateType, factoryType*, name, area, fleetName, simCard, serialId |  |
| 83 | Device Management | Delete Device | GET/POST | `/StandardApiAction_deleteDevice.action?` | jsession*, devIdno* |  |
| 84 | Device Management | Delete Vehicle | GET/POST | `/StandardApiAction_deleteVehicle.action?` | jsession*, vehiIdno*, delDevice |  |
| 85 | Device Management | Installation equipment | GET/POST | `/StandardApiAction_installVehicle.action?` | jsession*, vehiIdno*, devIdno*, devType |  |
| 87 | Device Management | Uninstall device | GET/POST | `/StandardApiAction_uninstallDevice.action?` | jsession*, vehiIdno*, devIdno* |  |
| 70 | Traffic Card Management | Get Flow Information | GET/POST | `/StandardApiAction_getFlowInfo.action?` | jsession*, devIdno* |  |
| 71 | Traffic Card Management | Save Flow Configuration | GET/POST | `/StandardApiAction_saveFlowConfig.action?` | jsession*, devIdno*, monitorOpen*, settlementDay*, monthLimit*, monthRemindOpen*, monthRemind*, dayLimit*, dayRemindOpen*, dayRemind*, overLimitOpen* |  |
| 91 | Area Information | User Area Information | GET/POST | `/StandardApiAction_getUserMarkers.action?` | jsession* | i, n, cl, m, r, s, c, u, mt, tp, j, w |
| 92 | Area Information | Add Area | GET/POST | `/MapMarkerAction_addMark.action?` | jsession*, name*, mapType, markerType*, radius, share, type, jingDu*, weiDu*, color, remark | markId |
| 93 | Area Information | Modify Area | GET/POST | `/MapMarkerAction_editMark.action?` | jsession*, id*, name*, mapType, markerType*, radius, share, type, jingDu*, weiDu*, color, remark |  |
| 94 | Area Information | View Area | GET/POST | `/MapMarkerAction_findMark.action?` | jsession*, id* | i, n, cl, m, r, s, c, u, mt, tp, j, w |
| 95 | Area Information | Delete Area | GET/POST | `/MapMarkerAction_deleteMark.action?` | jsession*, id* |  |
| 100001 | Organization Management | New Organization | GET/POST | `/StandardApiAction_mergeCompany.action?` | jsession*, name*, account, parentId, encryptPwd, password, id, isEabnleValidity, validity, organizationCode | result, id |
| 100002 | Organization Management | Find Organization | GET/POST | `/StandardApiAction_findCompany.action?` | jsession*, id, name | name, id, level, accountID, parentId |
| 100003 | Organization Management | Delete Organization | GET/POST | `/StandardApiAction_deleteCompany.action?` | jsession*, id*, name | result |
| 200001 | Role Management | New Role | GET/POST | `/StandardApiAction_mergeUserRole.action?` | jsession*, name*, privilege*, cid*, id | result, id |
| 200002 | Role Management | Find Role | GET/POST | `/StandardApiAction_findUserRole.action?` | jsession*, name, id | name, id, privilege, company |
| 200003 | Role Management | Delete Role | GET/POST | `/StandardApiAction_deleteUserRole.action?` | jsession*, id* | result |
| 300001 | User Management | New User | GET/POST | `/StandardApiAction_mergeUserAccount.action?` | jsession*, account*, roleId*, cid*, encryptPwd, password, name, status, modifyPassword, singleLogin, level, validity, id | result, id |
| 300002 | User Management | Find User | GET/POST | `/StandardApiAction_findUserAccount.action?` | jsession*, name, id | user, user.id, user.act, user.nm, user.isSingleLogin, user.stu, user.vld, user.at, user.cps, user.lv, user.dis, user.rid, user.rnm, user.pid, user.pnm, company |
| 300003 | User Management | Delete User | GET/POST | `/StandardApiAction_deleteUserAccount.action?` | jsession*, id* | result |
| 300004 | User Management | Obtain user device authorization | GET/POST | `/AccountAction_getUserDeviceAuthorization.action?` | jsession* | infos, infos.id, infos.name, infos.companyName |
| 300005 | User Management | Increase user device authorization | GET/POST | `/AccountAction_addUserDeviceAuthorization.action?` | jsession*, account*, id* | result |
| 300006 | User Management | Delete user device authorization | GET/POST | `/AccountAction_delUserDeviceAuthorization.action?` | jsession*, account*, id* | result |
| 500001 | Driver Management | Inquire whether the driver of the vehicle has changed according to the equipment number | GET/POST | `/StandardApiAction_findDriverInfoByDeviceId.action?` | jsession*, devIdno*, lastUpdateTime* | needUpdate |
| 500002 | Driver Management | Query the driver of the vehicle according to the equipment number | GET/POST | `/StandardApiAction_findVehicleInfoByDeviceId.action?` | jsession*, devIdno* | id, jn, dn, sx, dt, cn, bt, ln, pid, rd, vd, pst, crd, rmk, updateTime, licenseSrc, qltSrc, transportStatus, qltNum, startTime, reminderDays, licenseType, companyId, companyStr, birthplace, area, nucl… |
| 500010 | Driver Management | Query driver information based on qualification certificate code/driver's license number | GET/POST | `/StandardApiAction_findVehicleInfoByDeviceJn.action?` | jsession*, type*, content* | id, jn, dn, sx, dt, cn, bt, ln, pid, rd, vd, pst, crd, rmk, updateTime, licenseSrc, qltSrc, transportStatus, qltNum, startTime, reminderDays, licenseType, companyId, companyStr, birthplace, area, nucl… |
| 500003 | Driver Management | Query Details Of Driver's Punch Card Record | GET/POST | `/StandardApiAction_queryPunchCardRecode.action?` | jsession*, vehiIdno, dids, begintime*, endtime*, toMap, geoaddress, currentPage, pageRecords | guid, vid, vehi, cnm, dev, stm, etm, atp, info, p1, p2, p3, p4, desc, ddinfo, issu, idCard, cert, ss1, ss2, es1, es2, slng, slat, elng, elat, smlat, emlat, sps, eps, totalPages, currentPage, pageRecor… |
| 500004 | Driver Management | Query Identify Alarm | GET/POST | `/StandardApiAction_queryIdentifyAlarm.action?` | jsession*, vehiIdno, dids, begintime*, endtime*, toMap, geoaddress, currentPage, pageRecords | guid, vid, vehi, cnm, dev, stm, etm, atp, info, p1, p2, p3, p4, desc, ss1, ss2, es1, es2, slng, slat, elng, elat, smlat, emlat, sps, eps, totalPages, currentPage, pageRecords, totalRecords |
| 500005 | Driver Management | Query Driver List | GET/POST | `/StandardApiAction_queryDriverList.action?` | jsession*, dName | id, jn, dn, sx, dt, cn, bt, ln, pid, rd, vd, reminderDays, licenseType, birthplace, area, nuclearAuthority, address |
| 500006 | Driver Management | Add / modify driver | GET/POST | `/DriverAction_mergeDriver.action?` | jsession*, id, jobNum*, name*, contact*, cardNumber*, sex*, licenseNum*, licenseType*, birth*, rushDate*, startTime*, validity*, reminderDays*, companyName*, postId, remark, enable, licenseSrc, qltSrc, transportStatus, p… | result, id |
| 500007 | Driver Management | find Driver | GET/POST | `/DriverAction_loadDriver.action?` | jsession*, id* | id, jobNum, name, sex, contact, cardNumber, birth, licenseNum, companyId, companyName, rushDate, validity, postId, cardId, remark, enable, licenseSrc, qltSrc, transportStatus, perfectStatus, etQltSrc,… |
| 500008 | Driver Management | Delete driver | GET/POST | `/DriverAction_deleteDriver.action?` | jsession*, id* | result |
| 500009 | Driver Management | upload image | - | `-` |  |  |
| 600001 | SIM Management | Add SIM | GET/POST | `/StandardApiAction_mergeSIMInfo.action?` | jsession*, id, cardNum*, companyName*, registrationTime, status, remark, city, operator, devIdno | result |
| 600002 | SIM Management | Find SIM | GET/POST | `/StandardApiAction_findSIMInfo.action?` | jsession*, id* | id, vehiIDNO, remark, status, registrationTime, companyName, install, devId, companyID, cardNum, devIDNO, operator, city |
| 600003 | SIM Management | Delete SIM | GET/POST | `/StandardApiAction_deleteSIMInfo.action?` | jsession*, id* | result |
| 600004 | SIM Management | Query SIM (paged) | GET/POST | `/StandardApiAction_loadSIMInfos.action?` | jsession*, currentPage, pageRecords | id, vehiIDNO, remark, status, registrationTime, companyName, install, devId, companyID, cardNum, devIDNO, operator, city, totalPages, currentPage, pageRecords, totalRecords |
| 600005 | SIM Management | Unbind sim | GET/POST | `/StandardApiAction_unbindingSIM.action?` | jsession*, flag, id* | result |
| 700001 | Reports | Passenger Summary | GET/POST | `/PeopleAction_peopleSummary.action?` | jsession*, begintime*, endtime*, vehiIdnos, currentPage, pageRecords | vehiIdno, plateType, companyName, startTimeStr, endTimeStr, downPeople, incrPeople, upPeople |
| 700002 | Reports | Passenger Detail | GET/POST | `/PeopleAction_peopleDetail.action?` | jsession*, begintime*, endtime*, vehiIdnos, currentPage, pageRecords | vehiIdno, devIdno, bTimeStr, companyName, plateType, weidu, jindu, curPeople, downPeople1, downPeople2, downPeople3, upPeople1, upPeople2, upPeople3 |

### B.5 Clasificación de efecto (para el clon; **no probados en producción**)
| Efecto | IDs |
|---|---|
| Solo lectura (BD/servidor) | 21 login, 22 logout, 36, 31, 32, 33, 34, 35, 37, 38, 39, 40, 30, 1135, 55, 61, 65, 67, 70, 91, 94, 100, 101, 102, 402, 403, 404, 1101, 1102, 100002, 200002, 300002, 300004, 500001-500005, 500007, 500010, 600002, 600004, 700001, 700002, 400, 409, 414, 419 |
| Consulta que despierta al dispositivo/servidor de medios | 46 (con `LOC=1` consulta el equipo), 419, 405 (inicia vídeo en tiempo real), 50 (descarga de imagen por 6611) |
| Comandos a dispositivos (PROHIBIDO en pruebas) | 49 captura, 52 control de vehículo (`vehicleControlGPSReport`, `vehicleControlOthers`), 53 TTS, 54 PTZ, 408 FTP upload, 415 control de descarga FTP, 71 guardar configuración de tráfico, 41-45/417 (reproductor: interfono/escucha), 501001 PTT |
| Escritura/alta/baja | 60, 62, 63, 64, 66 (reglas de alarma), 81, 86, 82, 83, 84, 85, 87 (+88 policía) (dispositivos/vehículos), 92, 93, 95 (áreas), 100001, 100003, 200001, 200003, 300001, 300003, 300005, 300006, 500006, 500008, 600001, 600003, 600005, 401, 406, 47 (alta de tarea de descarga) |

### B.6 Notas de detalle relevantes por grupo (tomadas de las tablas de 19a)
- **Login 21**: parámetros `account*`, `password*`; respuesta `jsession` (+ `account_name`, `JSESSIONID`).
- **Vehículos 36** `queryUserVehicle`: devuelve `companys[]` (`id,nm,pId`) y `vehicles[]` con `id,nm,ic,pid,pnm,abbr,dl[]` (dispositivos: `id,pid,cc (nº canales),cn (nombres),ic,io,tc,tn,sim,md,us,did,srl,gps,fp,tkc,ist`) más ~100 campos de ficha (verificado con `.analysis/api/queryUserVehicle.json`: `vehiColor,vehiBand,vehiType,chnCount,chnName,ioInCount,...,mileCoefficient,remark`).
- **Estado 32/33/40**: `getDeviceOlStatus` confirmado en vivo → `{"result":0,"onlines":[{"vid","online","abbr","did"}]}`; `getDeviceStatus` devuelve `status[]` con `id,ol,gt,...` (campos completos y bits `s1..s4` en 19a/D3); parámetro `toMap` (1 Google, 2 Baidu, 3 Gaode...) convierte coordenadas, `geoaddress=1` añade dirección, `gird=1` en `vehicleStatus`.
- **`getVideoDevice`** (usado por demos; confirmado en vivo): `{"devType":1,"result":0,"is1078":1,"isVideoDevice":1,"chnCount":2,"isOnline":1,"devIdno":"…","abbr":"","useStatus":0}`.
- **Alarmas 35** `queryAlarmDetail` (paginación + filtro `armType`); tabla de tipos en D1. **37** `vehicleAlarm` tiempo real; **38** `runMileage`; **39** `parkDetail`; **40** `vehicleStatus` paginado.
- **Tarea de descarga 47**: `addDownloadTask` con `did, fbtm, fetm, sbtm, setm, lab, fph, vtp, len, chn, dtp` (la URL viene ya armada en `DownTaskUrl`); 400 lista, 401 borra; error 11 = tarea ya existe.
- **Paginación** (`currentPage`, `pageRecords`) en: 35, 61, 600004, 500005, 300002, otros; respuesta incluye objeto `pagination {totalPages, currentPage, pageRecords, totalRecords, hasNextPage, hasPreviousPage, nextPage, previousPage, startRecord, endRecord, directQuery, sortParams}` (ejemplo en 61).
- **Tiempos**: epoch ms en rutas JT1078 (`gpsTime`, `fileETime`, `statisticsTime`), segundos del día en `BEG/END/beg/end`, cadenas `yyyy-MM-dd HH:mm:ss` en `fbtm/fetm/ist`; coordenadas: enteros ×1e6 (`jindu: 113916914`) o string `"lat,lng"`.
- Los ejemplos de URL de la doc usan `jsession=649b7687-...` y `cf6b70a3-...`: son placeholders.

### B.7 Pruebas de forma realizadas (solo lectura, 6 llamadas)
`StandardLoginAction_getLoginServer` (A.1), `StandardApiAction_login` (B.2), `getVideoDevice`, `getDeviceOlStatus`, `checkDevIfExist` (sin params: `result 7`), y lookup `GET :16605/3/1?...DevIDNO=000000` (`result 45`). Sin escrituras ni comandos.

---
## D. Tablas auxiliares (id de alarma, permisos, bits de estado)
Generadas ejecutando los scripts de `open/example/*.html` con `lang.js`/`langVehicleState.js` en inglés; completas en `19a` secciones D1-D3 (alarmas: 861 filas; permisos: 80; bits de estado: 99). Resumen: `armType` 1.. (custom start), 2 botón de emergencia (`p1` 1 o 5 s), 3 vibración (`info` bits 0-11), 4 pérdida de vídeo (`info` máscara de canal), 9 temperatura (`P1` 1 baja/0 alta, `P2`/100 °C), 10 error de disco (`P1` máscara de memorias), 11 exceso de velocidad (`info` %, `P2`/10 km/h), 12 fuera de cerca (`info` 0 entrada, `P1` nº cerca) etc.; permisos 2 reportes, 4 interna, 5 reglas, 6 trayectoria, 7 vídeo, 8 línea, 13 policía, 14 menú superior de monitoreo, 15 seguridad, 21-29 reportes, 31-39 empresa/rol/usuario/SIM/dispositivo/vehículo/conductor/flota/seguros, 151-153 y 270-273 seguridad activa, 211-276 reportes específicos, 310-318 gestión.

---
## Huecos / riesgos
1. **Documentación open solo en EN/ZH**: `open/js/lang_fun.js` y `open/example/lang.js` no tienen ES; los textos de la tabla de códigos y de parámetros son EN. Los textos ES se tomaron de `lang_es.js` solo para la UI del panel.
2. `open/js/lang_fun.js`, `lang_en.js`, `example/lang.js` y `cmsv6player.min.js` no estaban en el mirror: se descargaron por GET estático (copias en scratchpad, no en el repo). El reproductor está minificado: los nombres de los métodos públicos son fiables (los demos los usan), los privados (`AVType` 3/4 interfono, `ttxplayer=1`, `/rtmp/ttxplayer/`) son **inferidos** de código minificado.
3. **Forma de respuesta de endpoints de la Open API no verificada en vivo**, salvo login, getLoginServer, getVideoDevice, getDeviceOlStatus, queryUserVehicle (JSON del mirror) y `/3/1` (error). Los demás campos salen de los ejemplos de la doc oficial, que pueden estar desfasados (p.ej. `result` escrito `retult`, `sessid` vs `jsession`, `PlaybackUrl` con `jsession=` mal formado en los ejemplos).
4. No se pudo confirmar la respuesta exitosa del lookup `/3/1` (requiere dispositivo en línea y es el paso previo a abrir stream; no se arriesgó). `clientPort` real = 6605 (el doc dice 6604 para streaming): el `clientPort` devuelto por `/3/1` es el que se usa; no se verificó si en producción es 6604/16604 o cualquier otro (`HttpsMapPort`).
5. `siteInfo.html` (diálogo de parámetros del panel), `open/hls/index.html` y `open/player/cmsv6player.min.js` bajo `/808gps/open/player/js` devuelven 403 a HEAD (nginx) y no están en el mirror: contenido del diálogo de configuración no analizado (solo las cookies que actualiza).
6. `checkDevIfExist`, `loginEx` y `isPoliceSystem` no tienen documentación; parámetros inferidos solo por uso en demos (loginEx: `account`,`passwd`).
7. Clave AES `ttx123456Aes1234`: no aparece en `ttxvideo/` ni `open/`; no hay respuestas cifradas en estos endpoints (login web con `enableAESLogin=0` en este servidor).
8. Eventos/UI del padre (monitoreo) que consumen los callbacks `parent.*` pertenecen a otros módulos (monitoreo en vivo); aquí solo se listan los contratos.
9. Comportamiento de límites del servidor (nº máximo de streams por usuario, timeouts de sesión) no determinable sin pruebas de carga; el reproductor solo limita por `closevideo`/`Speak`/flujo 3G-4G y 16 ventanas (36-121 con `MaxPicture`).
10. Variante modo policía (`police=1`): 9 endpoints extra (88, 991-995, 400001, 400002, 501001) documentados en 19a, no aplicables a este servidor.
