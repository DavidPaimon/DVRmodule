# 18 - Grabaciones de vídeo (VideoManagement) y Evidencias (EvidenceManagement)

Fuente: `.analysis/mirror/808gps/VideoManagement/{VideoReplay.html,downloadTaskInfo.html,js/{VideoReplay,videoplay,trackplay,timelineInfo,downloadTaskInfo}.js}`, `EvidenceManagement/{new.html,new-ie.html,alarmHandleNew.html,driver_identification.html,js/{new,alarmHandleNew,driver}.js}`, `808gps/js/{myajax,public,userRole,vehicleDevice}.js`, `js/ttxTimeInfo/timeInfo.js`, `SafeDashboardManagement/Playback.html`. Marca **[EN]** = clave sin traducción ES en `lang_es.js`.

Seguridad del análisis: los comandos a dispositivos/servidores C++ (reproducir, borrar, controlar descargas, TTS, tramitar alarma) están **solo documentados, no ejecutados**.

---
# PARTE A - VideoReplay (pestaña "Reproducir" de Playback.html)

## A.0 Acceso
| Item | Detalle |
|---|---|
| Entrada | Menú `playback` (privi=26) -> `SafeDashboardManagement/Playback.html` -> pestaña **Reproducir** (`video_query`) = `VideoManagement/VideoReplay.html` en iframe. Pestañas hermanas: Rastreo (doc 17), Pista de seguridad. |
| Layout | Izquierda: panel de filtros (`#video_pro_list`, plegable con `#ttxdrag`). Centro: reproductor `#framePreview` (`../ttxvideo/ttxvideo-h5.html?ttx=1&windowCurNum=1&hideTool=true&isPlayBack=true&showProgress=1&needSeek=1&showTime=true`) con overlay de foto `#dm_photo`. Derecha (300 px, arrastrable/ocultable): mapa `../ttxmap/ttxmap.html?rectSearch=1&hideHandOverToolbar=true&isTrack=1` solo si `myUserRole.IsRealMap()`. Abajo (`.map_action`, redimensionable arriba/abajo, minimizar/maximizar/ventana): pestañas Tiempo / Archivo / Carga FTP. |
| Reproductor | `ttxvideo-h5` (WebSocket/FLV H5, fuera de alcance) o Flash/`Cmsv6Player` si `LS("playerType")=='flash'` o IE. Multi-canal (`startVodM`) solo sin Flash/IE. |

## A.1 Elementos UI

### Panel de filtros
| Elemento | ID | Etiqueta ES | Notas |
|---|---|---|---|
| Radio "por" | `devOrCompany` (`#devOrCompany-device` =1 por defecto / `#devOrCompany-company` =2) | accorde_device **[EN]** "Device" / accorde_company **[EN]** "Company" | Por dispositivo o por empresa. Si `isVehicleLogin` se oculta la opción empresa. |
| Vehículo | combo `#search-vehicle` (`vehiIdnos`, hidden `#hidden-vehiIdnos`), `#vehiChn` hidden (canal, -1=todos), `…` | placeholder Seleccionar; título diálogo "Seleccionar terminal" | `…` abre `VideoManagement/selectVehicle.html?loadChn=true` (árbol con canales); policía: `LocationManagement/selectMember.html?single=true&loadChn=true` (comentado). Despachador (`isDispatcher`) usa lista de miembros. Al elegir: detecta si es 1078 / JT809 / JT808+fábrica 905 (`is1078Device()||isJT809Protocol()||(isJT808Protocol()&&is905FactoryType())`) y reconstruye el formulario (`loadVideoSearch(2)` vs `(1)`). |
| Empresa | combo `#search-company` (`companyId`, hidden `#hidden-companyId`/`#companyid`) + `…` | "Ingrese el nombre de una empresa"; diálogo "Sel Emp." `VideoManagement/selectCompanyTreeTip.html?type=hasVehiCompany` | Solo visible en modo empresa. Hasta N empresas con "más". |
| Calendario | `#track_date_pick` + `#yueli` ("Consultar calendario mensual") | | Igual que Track: laydate estático, `max: nowTime`. Días con grabación se marcan según ubicación/tipo (ver A.3). Al elegir día rellena `#dayTime`, `#begintime`=`DD 00:00:00`, `#endtime`=`DD 23:59:59` si "cross-day" (ver abajo). |
| Hora inicio / fin | `#begintime` (Inicio), `#endtime` (Finalizo) + icono `.timeSelect` | | Si la fuente es **dispositivo 808 clásico (ubicación 1, no 1078, modo vehículo)** solo se permite **un día** y el selector es `HH:mm:ss` (inicio < fin; si no: "¡La hora de inicio no es mayor que la hora de final"). En 1078, empresa o ubicación servidor: `yyyy-MM-dd HH:mm:ss` y puede cruzar días. Rápidos: Last 1 Hour/Last 3 Hour **[EN]**, Ahora, Ayer, Ultimos 2 dias, Ultimos 7 dias (solo en modo cross-day). `maxDate` = hoy 23:59:59. |
| Ubicación del archivo | `#fileLocation` (`#hidden-fileLocation`) | "Ubicación del archivo": **Dispositivo terminal** (1, no en modo empresa), **Servidor de almacenamiento** (2), **DownloadServer** [EN] (4) | Al cambiar: reajusta tipos, alarma, fecha y vuelve a pedir calendario. |
| Tipo de archivo | `#fileType` (`#hidden-fileType`), por defecto 2 | "Tipo de archivo": Video (2), Frecuencia de Audio (5), Fotos (1), Log (4; solo vehículo) | Cambia el título del siguiente bloque: Tipo de registro / Tipo de imagen / Audio Codec. Log oculta "tipo de grabación". Solo en modo no-1078 o ubicación != dispositivo. |
| Tipo de registro | `#videoType` radio `videoType` (por defecto -1) | "Todos"(-1) / Normal(0) / Alarma(1) | Con "Alarma" aparece `#select-alarm`. |
| Tipo de alarma (808) | `#select-alarm` (`#hidden-select-alarm`) | Toda alarma(17); en ubicación 1: Alarma de botón de emergencia(0), Alarma de exceso de velocidad(1), Alarma baja(2), Nivel G excedido(3), Alarma de temperatura(4), Alarma de detección de movimiento(5), Línea de corte de UPS(6), Alarma de vuelco de colisión(7), Conducir por fatiga(8); personas (policía): 0 Emergencia, 21 [EN] Face control alarm, 22 Alarma de placa de distribución. En servidor: lista `getStorageAllAlarm` (todas las alarmas registradas, id `all`). | |
| Tipo de medio (solo 1078 en dispositivo) | `#mediaType` (`#hidden-mediaType`, por defecto 0) | "Tipo de medio": Audio y video(0), Frecuencia de Audio(1), Video(2), Video o audio y video(3) | |
| Tipo de secuencia (1078) | radio `streamType` (-1) | Todos / Transmisión principal(0) / Sub-stream(1) | |
| Tipo de memoria (1078) | radio `storageType` (0) | Todos(0) / Memoria principal(1) / Recuperación ante desastres(2) | |
| Tipo de alarma 1078 (multi) | `#labelArmType` (`#hidden-labelArmType`) + `…` -> diálogo `VideoManagement/selectInfo.html?type=selArmType1&singleSelect=false&selectAll=true` | "Tipo de Alarma" ("Seleccionado: N") | Ids `1_<1<<bit>` (grupo 1, bits 0-30; el bit 20 = "Alarma fuera del área") y `2_<1<<bit>` (grupo 2, 0-6). "TODOS" arma la máscara completa (policía: solo `1_1` y `1_1048576`). |
| Etiqueta (remark) | `#remarkText` (máx 64, caracteres especiales filtrados) | "Etiquetas" | Solo en ubicaciones servidor/empresa (filtra `LABEL`). |
| Almacenamiento mes | `#monthStorage` | | Contenedor de la lista; sin uso visible. |
| Buscar | `#btn_serach` | Buscar | Re-pulsar durante la búsqueda la cancela (`abort`, "Dejar de buscar"). |

Alarmas 1078 grupo 1 (bit -> ES): 0 Emergencia · 1 Exceso de velocidad · 2 Conducir por fatiga · 3 Comportamiento de conducción peligroso · 4 Fallo del módulo CNSS · 5 Antena GNSS desconectada o cortada · 6 Cortocircuito de antena GNSS · 7 Subtensión de la fuente de alimentación principal del terminal · 8 Fallo de alimentación principal del terminal · 9 Terminal LCD o falla de pantalla · 10 Fallo del módulo TTS · 11 Fallo de la cámara · 12 Fallo del módulo de la tarjeta IC de permiso de transporte por carretera · 13 Advertencia por exceso de velocidad · 14 Advertencia de conducción por fatiga · 15 Conducir por infracción · 16 Advertencia de presión de los neumáticos · 17 Zona ciega de giro a la derecha anormal · 18 Horas extras de conducción acumuladas · 19 Estacionamiento en horas extras · 20 Área de entrada y salida · 21 Ruta de entrada y salida · 22 Alarma insuficiente / tiempo de conducción prolongado · 23 Desviación de ruta · 24 Fallo del VSS del vehículo · 25 Combustible del vehículo anormal · 26 Robo de vehículos (antirrobo) · 27 Ignición ilegal del vehículo · 28 Desplazamiento ilegal del vehículo · 29 Traspaso de colisión · 30 Advertencia de vuelco. Grupo 2: 0 Alarma de pérdida de video · 1 Alarma de cámara cubierta · 2 Alarma de falla de celda de memoria · 3 Fallo de otro equipo de video · 4 Alarma de sobrepoblación de bus · 5 Conducción anormal · 6 alarma especial, video a la alarma del umbral de almacenamiento. (Policía ve solo bits 0 y 20.)

Bits `arm` de archivos de **dispositivo 808 (loc=1)**: 0 Alarma de botón de emergencia · 1 Alarma de exceso de velocidad · 2 Alarma baja · 3 Nivel G excedido · 4 Alarma de temperatura · 5 Alarma de detección de movimiento · 6 Línea de corte de UPS · 7 Alarma de vuelco de colisión · 8 Conducir por fatiga · 9-16 IO_1..IO_8 (o nombres `ioInName` del dispositivo) · 21 [EN] Face control alarm · 22 Alarma de placa de distribución.

### Área inferior (pestañas `#video-time`, `#video-file`, `#video-upload`)
| Pestaña | Etiqueta | Contenido |
|---|---|---|
| `#video-time` | Tiempo (report_date) | **Línea de tiempo** (`TimeInfo` sobre Konva, `/js/ttxTimeInfo/timeInfo.js`; `timelineInfo.js` está comentado en el HTML). Eje 24 h; rueda del ratón hace zoom en pasos de 4 h entre 24 h y 1 h; una fila por canal más una fila "Todos"; bloques coloreados = archivos (rojo = alarma, `--color-red`); línea guía con la hora bajo el cursor; **doble clic** en un bloque de canal -> reproduce desde esa hora (`doClickVideoChnTd`, offset = clic - `relBeg`, recortado al rango del archivo); **doble clic en la fila "Todos"** -> reproducción multicanal (`videoFileMulReplay`; solo vídeo, no FTP, no Flash/IE). |
| `#video-file` | Archivo | Tabla flexigrid (`#videoFileTable`), 10/20/50/100/150/200 por página (paginación **en cliente** sobre el resultado completo), doble clic en fila = reproducir/ver. |
| `#video-upload` | Carga FTP (`ftpUpload`) | Pestaña oculta (`display:none`); usa `#videoFileDowloadTable` (tareas de subida FTP 1078). |
| Iconos derecha (`#video-export`) | `.icon_download_ftp` (fa-server) "Carga FTP" -> diálogo `VideoManagement/downloadTaskFtp.html` 900x500; `.icon_download` (fa-download) "Tarea de descarga de video" -> diálogo `VideoManagement/downloadTask.html` 900x500; `.icon_s_re` Minimizar/ventana; `.icon_big` Maximizar | Los HTML de los diálogos no están en el mirror. |

### Columnas de `#videoFileTable`
Operador (180) · Upload To Server **[EN]** (`uploadFtp`, solo 1078+dispositivo+video) · Progreso de carga (solo ídem) · Indice · Tiempo (`timeTitle`: `yyyy-MM-dd HH:mm:ss - HH:mm:ss`; fotos/logs solo hora inicial) · Tipo (Normal / Alarma + texto de las alarmas por bits) · Placa (policía: Nombre) · Canal · Ubicación del archivo · Tamaño (MB = `len/1048576`, 3 decimales) · Archivo (`file`) · Etiquetas (`label`) · Tipo de alarma 1 · Tipo de alarma 2 · Tipo de audio y video (`res`) · Tipo de secuencia de código (`streamType`) · Tipo de memoria (`store`). Las columnas de alarma/medio/secuencia/memoria se ocultan para policía.

Acciones de la columna Operador (según tipo):
| Acción | Clase/handler | Condición |
|---|---|---|
| Reproducción | `.videoback` -> `videoFileReplay` | ftp==2 (video) y la URL no es FTP |
| Reproducción multicanal | `.icon-ttx-duotongdaohuifang` -> `videoFileMulReplay` | idem y player != flash/IE |
| Descargar | `.downLoad` -> `downloadVideoFile` (o enlace directo si URL FTP) | `isDirect` (stream!=1) para vídeo; siempre para foto(1)/audio(5)/log(4) |
| Descarga por segmentos | `.segDownLoad` -> `downloadVideoFileSec` | vídeo en dispositivo (loc=1) |
| Etiquetar | `.remark` -> `mediaRemark` (input inline 64 car.) | loc != 1 |
| Borrar | `.delete` -> `delMediaEx` ("No es posible restaurar despues de borrar! Borrar de todos modos?") | `(isAdmin||isMaster) && enableMediaDel() && loc != 1` |
| Subir a FTP | `.icon-ttx-FTPshangchuan` -> diálogo `VideoManagement/selectVIdeoDownload.html?data=<json>` (360x530, "Subir tarea") | 1078 + loc=1 + vídeo |
| Multicanal | si `chnMask>1 bit` o `chn==98`: se muestra un menú `#vehicleChnTip` con los canales para elegir | |

Tabla de tareas FTP (`#videoFileDowloadTable`): Operador · Placa (`devIDNO`) · Estado de carga · Tamaño de archivo subido (MB) · Canal · Fecha de inicio del archivo · Hora de finalización del archivo · Tipo de alarma 1/2 · Tipo de audio y video · Tipo de secuencia · Tipo de memoria · DownLoad Addr · Secuencia · Velocidad de subida · Progreso de carga · Tamaño de archivo estimado. Estados: 0 Pausa, 1 Cargando, 2 Cancelar, 3 [EN] Fail, 4 Exito. Acciones: Ver (abre `ftp://<ftpUrl><ruta>`, solo estado 4), Continúa/Pausa, Cancelar (fa-reply), Borrar.

### Diálogo "Tarea de descarga" (`downloadTaskInfo.html`, se abre con "Descargar segmento")
Campos: Placa (solo lectura), Canal, Inicio (`#input-startTime`, WdatePicker `yyyy-MM-dd HH:mm:ss`, readonly), Finalizo (`#input-endTime`), Etiquetas (`#input-TaskTag`, máx 240; caracteres especiales filtrados); textos de ayuda: "Si el tiempo seleccionado dentro del rango de tiempo predeterminado…", "Descargar el archivo se guarda en el servidor de almacenamiento." y los límites `(>= inicio del archivo)` / `(<= fin del archivo)` en rojo. Botones Guardar / Cancelar. Validaciones: fechas no vacías ("La hora de inicio y la hora de finalización no pueden estar vacías"), `inicio<=fin`, dentro del rango del archivo ("¡El tiempo seleccionado excede el tiempo predeterminado!"), etiqueta <=240.

## A.2 Endpoints

Convenciones de `myajax.js`: cabeceras `csrfToken`, `jsessionId`; `jsonPost/jsonGet` envían el cuerpo como `json=<JSON>` (form-urlencoded; en `jsonGet` el JSON va `encodeURIComponent`); `result==0` éxito, `2`/`111002` sesión vencida -> login; resto de códigos con texto (ver doc 17 §3). Llamadas `$.myajax.getC/postC(ip,port,'<cmd>',params,body)` van **directo del navegador a servidores C++** (gateway / usuario / almacenamiento) en `http(s)://<ip>:<puerto>/<cmd>?k=v…` (en https el puerto es `1<puerto>` o `httpsMapHttpPortParamsMap[puerto]`), timeout 60 s, `Content-type: application/x-www-form-urlencoded`, cuerpo = `JSON.stringify(data)` (aunque diga form). Parámetros de URL se concatenan sin codificar (se codifica explícitamente `DevIDNO`). `jsession` (cookie `JSESSIONID`) viaja como parámetro. `ip` se elige con `getComServerIp([clientIp, lanip, clientIp2, clientIp3])`: la que coincida con el host de la página o la primera.

### A.2.1 Aplicación web (mismo origen)
| # | Método + URL | Params | Respuesta | Uso |
|---|---|---|---|---|
| 1 | `StandardLoginAction_getGateStoServer.action` (`jsonGet`, relativo a /808gps/) | — | `gatewayServer[0]{clientIp,lanip,clientIp2,clientIp3,clientPort}`, `userServer{…mismos}` | Al cargar: obtiene gateway (comandos a dispositivo) y servidor de usuario (borrado, tramitar alarma). |
| 2 | `StandardLoginAction_getLoginServer.action` (`jsonPost` sin body) | — | `loginServer`: **JSON en base64** (`JSON.parse(atob(...))`) | Al iniciar el módulo; se guarda `videoPlayer.loginServer` (sin otro uso visible en estos archivos). |
| 3 | `StandardPositionAction_getFtpAddress.action` (GET síncrono) | — | `ftpUrl` | Para armar `ftp://<ftpUrl><ruta>` en "Ver" de tareas FTP. |
| 4 | `POST /report/StandardVideoTrackAction_queryDeviceServer.action` (body `json=`) | `{did: <devIdno>, loc: <1/2/4>}` (empresa: `{loc, selType:2, did:<companyId>}`) | `server{clientIp,lanip,clientIp2,clientIp3,clientPort}` | Devuelve el servidor C++ que atiende al dispositivo/almacenamiento (`lgServer`). |
| 5 | `POST /report/StandardVideoTrackAction_listMonthValidMediaDays.action?vehiIdno=<idno>&month=YYYY-MM` (síncrono) | | `infos.{storagePicture,storageRecord,storageAudio,downPicture,downRecord,downAudio}` (bitmask por día, bit0=día 1) | Calendario para ubicación 2 (almacenamiento) y 4 (descarga). Cache en memoria por vehículo y tipo (1 foto, 2 vídeo, 5 audio). Perfil "HaiJu" ignora días futuros. |
| 6 | `POST /report/StandardVideoTrackAction_listMonthCompanyIdMediaDays.action?companyId=<id>&month=YYYY-MM` | | mismo formato | Calendario por empresa. |
| 7 | `POST /report/StandardVideoTrackAction_queryVideoFileFtpInfo.action` (`json=`) | `{minDate,maxDate,lstInfo:[{id,chn,beginDate,endDate,devIdno}]}` | `infos[]` (estado de subida FTP por archivo), `unTask[]` (ids sin tarea) | Se repite cada **3 s** (`setInterval`) para filas visibles de 1078/loc=1/vídeo. |
| 8 | `POST /report/StandardVideoTrackAction_queryDownLoadReplay.action` (`json=`) | `{lstIds:[...], devIdnos:[...]}` | `infos[]` (tareas de descarga: `taskStatus`, `fileSize`, `uploadSpeed`, `uploadProgress`, `estimateFileSize`, `upLoadPath`, `sequence`, `chnMask`, `fileBegTime`, `fileEndTime`, `arm1`, `arm2`, `resourceType`, `streamType`, `storeType`, `devIDNO`, `label`) | Polling cada **3 s** mientras haya tareas (`startFtpInterval`). |
| 9 | `POST /report/StandardVideoTrackAction_addDownloadTask.action` (`json=`) | `{lab (tag<=240), fbtm, fetm (rango elegido), sbtm, setm (rango del archivo), dtp (1 directa / 2 segmentada), did (devIdno), ftp:2, fph (ruta archivo), vtp (tipo), len (bytes), chn}` | `result` | **ESCRIBE** (crea tarea). Se llama desde `downloadTaskInfo`. `dtp=1` solo si `isDirect && !isSegment` y no se recorta el rango. |
| 10 | `POST /StandardReportMediaAction_updateMediaRemark.action` (`json=`) | `{vehiId, channel, fileLocation, fileType, fileSize, filePath, svrId, mediaType, fileTimeI (epoch s), sourceID, remark}` | `result`, `isOk` | **ESCRIBE** (etiqueta). Nótese URL absoluta sin `/report`. |
| 11 | `POST /report/StandardTrackAction_query.action?hasAllPark=1&pageRecords=500&currentPage=<n>&cacheKey=<k>` | idem doc 17 (`vehiIdno`, `begintime`, `endtime`, `parkTime`, `distance`, `toMap`, `devIdno`) | idem doc 17 | Trayecto del mapa derecho, sincronizado con el vídeo: `showTrackInMapByTime(playtime)` cada 1 s (`runVideoWindowTimer`) coloca el marcador en el punto correspondiente a `begindate + tiempo de reproducción`. |
| 12 | `StandardTTSAction_deleteDownLoad.action?devIdno=<id>&sequence=<n>` (`jsonPost`) | | `result` | **ESCRIBE/BORRA** tarea FTP terminada (botón Borrar, confirmación). |
| 13 | httpHandler redirect: `sendHttpRedirect` (cmdCode 1, `server=3`, `isGetStream=1`) con `{devIdno,fileLoc,fileSvr,fileChn,fileBeg,fileEnd,playIfrm:0,playChn,playFile,playBeg,playEnd:0,downType:5}` | | `info.data` (base64 -> URL de stream) | Ruta alternativa `doReplayVideoFileInfoEx` (no la usa el flujo principal). |

### A.2.2 Servidores C++ (directo)
| Cmd | Método | Params | Respuesta | Uso |
|---|---|---|---|---|
| `<gateway>/2/132` | POST | URL: `DevIDNO`, `jsession`; body `{YEAR (2 dígitos), MONTH, METY (0 vídeo/1 audio)}` | `result`, `Flag` (bitmask de días del mes con grabación en el **dispositivo**) | Calendario de ubicación 1. Usa el primer dispositivo con `devType` 7, 9 u 11. Solo tipos de archivo 2 (vídeo) y 5 (audio); fotos/log no consultan. Errores `cmsserver==1` se muestran como icono de aviso (`#cmsserverTips`) con tooltip. `result==2` -> login. |
| `<server de queryDeviceServer>/3/5` | GET | `DownType` (8 si 1078 / 2), `DevIDNO`, `LOC`, `CHN` (-1 todos), `YEAR` (2 dígitos), `MON`, `DAY`, `YEARE`,`MONE`,`DAYE` (fin, solo cross-day), `RECTYPE` (-1/0/1), `FILEATTR` (1 foto, 2 vídeo, 4 log, 5 audio), `BEG`,`END` (**segundos del día**; `END>=86400` = cruza al día siguiente), `ARM1`,`ARM2` (máscaras, suma de bits), `RES`, `STREAM`, `STORE`, `host`, `jsession`, `LABEL` (opcional), y en modo empresa `COMPANYID`,`USERID`,`DownType=2` (sin `DevIDNO`) | `result`, `files[]` | **Consulta de grabaciones** (lectura). Cada archivo: `devIdno, chn, chnMask, year, mon, day, beg, end, type (1 alarma), arm, arm1, arm2, loc, svr, file (ruta), len, off, res, streamType/stream, store, label, mediaType, sourceID, mulPlay, downUrl/DownUrl, playbackUrl/PlaybackUrl, playbackUrlWs/PlaybackUrlWs, clientIp/lanip/…` (las URLs incluyen tokens `PLAYCHN=0`, `PLAYBEG=0`, `PLAYEND`, que el cliente reemplaza). |
| `<server>/3/64` | GET | `DevIDNO, FILELOC, FILESVR, YEAR, MON, DAY, FILEBEG, FILEPATH, FOFFSET, FLENGTH, jsession` | `result` | **BORRA** un archivo del servidor (solo admin/master + `enableMediaDel`, loc != 1). |
| `<gateway>/2/85` | POST | `DevIDNO, SEQUENCE, TASKTYPE (1 reanudar/0 pausar; cancelar usa su propio `chanelDownLoad`), jsession` | `result` | **COMANDO a dispositivo** (control de tarea de subida FTP). |
| `<server de usuario>/2/124` | POST | URL `jsession`; body `{HandleFlag, TtsFlag, HandleWay, HandleInfo, Result, AccountID, LIST:[…], Types, HmHandle?, FalseArmReason?}` | `result` | Tramitar alarma (ver parte B). |
| `<server de usuario>/2/5` | POST | body `{DevIDNO, Text (urlencoded), vehiIdnos, Flag, jsession}` | `result` | **TTS a dispositivo** (parte B). |

Códigos de error de servidor C++ (`getServerErrorMessage`): 1 excepción, 2 sin permiso, 3 parámetro incorrecto, 4 error de BD, 5 no existe… (lista completa en `public.js`); `cmsserver==1` indica origen C++.

## A.3 Reglas de negocio importantes
- **Dos modos de fecha** según `crossDays = is1078 || modoEmpresa || ubicación != 1`. En modo dispositivo 808 el día se toma de `#dayTime` y la hora de `#begintime/#endtime` (`HH:mm:ss`).
- **Calendario por ubicación**: 1 -> `2/132` al gateway (bits en `Flag`); 2/4 -> `listMonthValidMediaDays` (campos según tipo de archivo y servidor); modo empresa -> `listMonthCompanyIdMediaDays`. Se reinicia al cambiar vehículo/ubicación/tipo (`inintWdatePicker` limpia `specialDays`).
- **Filtros de resultado en cliente** (después de `3/5`): se descartan archivos sin canal conocido (vídeo), y se filtra por tipo normal/alarma y por alarma elegida (bits `arm`, `arm1`, `arm2`; en servidor se compara `arm & 0xFFFF` contra la lista de ids de alarma + sus "fin").
- **Pre-validaciones al buscar**: vehículo elegido ("Seleccione terminal"), ubicación elegida (`ErrorFileLocation` **[EN]**), vehículo no deshabilitado ("El terminal está en condición anormal"), no vencido el servicio ("Vencimiento del servicio terminal"), `vehicle.isSupportVideoReplay()` ("No se obtuvieron derechos de reproducción de video del vehículo"), `myUserRole.isRecordPlaybackSupport()` ("¡El usuario no tiene permiso!"), vehículo con dispositivo de vídeo ("Vehículo sin dispositivo de video!"), tipo de archivo/tipo de vídeo elegidos, canal habilitado ("El dispositivo de canal actual está deshabilitado"). En modo empresa: empresa elegida ("Porfavor Elegir Empresa!").
- **ACC apagado**: si la ubicación es dispositivo, el equipo está en línea y ACC off, diálogo "Prompt" con texto `acc_close_video_tips` (**[EN]** "The ACC of the device is off, and it may not be possible…"); se puede desactivar con `LS("EnableAccCloseVideoTip")=0`.
- **Límite de tráfico**: para ubicación 1 se bloquea reproducir/descargar si el dispositivo superó su flujo ("los dispositivos han alcanzado el flujo máximo…").
- **Reproducción**: se usa `playbackUrl` (o `playbackUrlWs` si existe y el reproductor no es Flash/IE) reemplazando `PLAYCHN=0` -> canal elegido (cuando `chnMask>0` o `chn==98`) y `PLAYBEG=0` -> `segundos*1000`; la dirección se reescribe cambiando `clientIp` por la IP elegida (`analyFileInfoAddress`). Multicanal: se reemplazan `PLAYBEG`/`PLAYEND` (ms relativos al inicio del archivo) y se llama `startVodM(url, "ch1,ch2,…")` (o lista de URLs si `mulPlay==0`). Watermark si `isEnableWatermarkOverlay()||isEnableWatermark()`.
- **Fotos**: doble clic -> se oculta el player y `#dm_photo` muestra `downUrl?<random>`; título "placa - canal - tiempo".
- **Descarga**: `downUrl + <nombre de archivo> (.picfile -> .jpg) + &YEAR&MON&DAY&BEG&END&CHNMASK&FILEATTR`, se descarga con `downloadFile(encodeURI)`.
- **Sin paginación de servidor**: `3/5` devuelve todos los archivos del día/rango y el cliente pagina.
- **Sesión vencida** en `2/132` (`result==2`) y en las llamadas web: redirige a login.

## A.4 Permisos
| Condición | Efecto |
|---|---|
| Menú playback privi=26 | Acceso al contenedor |
| `userRole.isRecordPlaybackSupport()` = `isPermit(641)` | Reproducción de vídeo permitida (también oculta el botón de vídeo en monitor) |
| `vehicle.isSupportVideoReplay()` = privilegio de vehículo contiene `"3"` | Por vehículo |
| `myUserRole.IsRealMap()` | Muestra/oculta el mapa derecho |
| `isAdmin() || isMaster()` y `enableMediaDel()` (= `isHaveRole(19)`; policía `isHaveRole(5)`) | Botón Borrar |
| `isPolice()` | Oculta columnas de arm/res/stream/store, reduce listas de alarmas, cambia etiquetas |
| `isDispatcher()` | Lista de vehículos distinta |
| `isEnableWatermark*` | Marca de agua en reproducción multicanal |
| ``LS("playerType")`` / IE | Habilita o no multicanal |
| 1078 / JT809 / JT808+fábrica 905 | Formularios y columnas específicas (FTP) |

## A.5 Tiempo real / polling
- Cada **3 s**: `queryVideoFileFtpInfo` (estado de subidas FTP por archivo visible) y `queryDownLoadReplay` (tareas de descarga), mientras existan filas/tareas.
- Cada **1 s** mientras se reproduce: `showTrackInMapByTime` (posición GPS sincronizada con la hora de reproducción; el reproductor expone `getVideoPlayTime()`; mensajes `start`/`stop` del reproductor vía `onReplayMsg`).
- Reintentos `setTimeout(200)` esperando `gatewayServer` para el calendario del dispositivo.
- Sin WebSocket propio en estos scripts (el stream va por el reproductor `ttxvideo-h5`).

## A.6 Notas para el clon
- Arquitectura en dos saltos: web app (`/report/…`) decide a qué servidor C++ ir (`queryDeviceServer`), y el **navegador** habla con ese servidor (`/3/5`, `/3/64`, `/2/132`, `/2/85`, `/2/124`, `/2/5`) con la cookie `JSESSIONID` como parámetro. El clon necesitará proxy de servidor o CORS/mixed-content resuelto (en https usan puerto `1<puerto>`).
- Tiempos en `BEG/END` son **segundos desde 00:00 del día**; `year` es 2 dígitos (año-2000). Un archivo con `END>=86400` cruza medianoche: `processFileDay` lo divide en `relBeg/relEnd` y mantiene `beginDate/endDate`.
- `chnMask` es máscara de canales (bit n = canal n); `chn==98` = todos; 63/64 = canales de módulos ADAS/DSM.
- Archivos FTP (`isFtpUrl(file)`) se abren/descargan directamente con `window.open`.
- Tamaños: `len` en bytes. Unidad de la etiqueta de tamaño: MB (3 decimales).
- Estados de nombres de canal (`getChnName`): del `vehicle.getVehicleChannel()` (solo `devType==1`), por defecto `CH<n+1>`.
- Al cambiar de pestaña (fila/línea de tiempo) se vuelve a forzar `click` en la pestaña activa para repintar.
- Caching: calendario por clave `YYYYMM_<vid>_<ubicación>`; no refrescar tras cada tecla.
- Textos ES faltantes marcados **[EN]**: el clon debe completarlos (p. ej. Last 1 Hour, Fail, Log, accorde_*).

---
# PARTE B - EvidenceManagement (centro de evidencias de alarmas)

Los HTML son diálogos lhgdialog abiertos desde informes/monitores de alarmas (otros módulos). `index.html` (referenciado en comentarios) y `binExport.html` **no existen en el mirror**.

## B.1 `new.html` / `new-ie.html` - Detalle de evidencia de una alarma
Apertura (desde `vehicleAlarm`/informes): `EvidenceManagement/new.html?guid=<guid>&alarmType=<n>&armStartTime=<yyyy-MM-dd HH:mm:ss>&lang=<c>&mapType=<n>` + opcionales `handle` (habilita botones de tramitación), `isBlackVehicle`, `hideReport`, `xzOrPage`, `showInfringementNotice`, y para evidencia de vídeo concreta: `isVideo=1&vehiIdno&mediaType&channel&fileType&fileLocation&sourceId`. `new-ie.html` es idéntico pero usa `swfobject` Flash (`/808gps/EvidenceManagement/js/flash/swfobject.js`); `new.html` redirige a `new-ie.html` si `isBrowseIE()`.

| Zona | Elementos (ID) y etiqueta ES |
|---|---|
| Cabecera izquierda "vehículo/alarma" (`#vehicle_info`) | Placa (`#span_carLicense`, fondo según color de placa, hoy forzado a negro `color=3`), Tipo de alarma (`#span_alarmType`), Velocidad (`#span_speed` = `sp/10` en unidad de usuario), Hora (`#span_date` = `dtStr`), Empresa/grupo (`#span_groupName` = `cn`), Posición coordenadas (`#span_position_str`, `gpsGetPositionEx(jd,wd,1)`), Dirección (`#span_position` = `lc`). Iconos `assets/ic_*.png`. |
| Cabecera derecha "conductor" (`#driver_info`) | Foto (`#img_driver` = `../../<ph>`), Nombre de Conductor (`dn`), Info de Contacto (`dp`), No. Licencia (`dc`); Certificado (`dm`, comentado). |
| Medios | Pestañas `#tabVideo` "Video" (reproductor `#cmsv6player`, rejilla de ventanas 1/4/9 según nº de vídeos) y `#tabPicture` "JPEG de alarma" (carrusel `slideBox` autoplay con numeración). Si no hay ninguno: "Esta alarma no abre la carga de archivos" y se ocultan pestañas; si solo hay fotos se muestra la pestaña de fotos. |
| Mapa (`#frameMap`) | iframe `/js/ttxmap/ttxmap2.0.html?hideAddress=1&hideHeader=1&clientType=4&mType=alarm&mapShowType=<mapType>&name=<tipo alarma>&jingDu=<mapJingDu>&weiDu=<mapWeiDu>&zoom=16&style=4|5` (estilo 5 si `isPoliceStyle` y `LS("bMapStyle")!=="0"`). |
| Barra de acciones (`ul.media_tab`, derecha) | **Exportar** (`#btnExport`, `export_detail`): envía el formulario `reportForm` -> `/report/StandardReportAlarmSuBiao_zipdownload.action?background_export=true&guid&begintime&alarmType&toMap&language` (descarga ZIP). **StatusData** (`#statusData`, solo si `bins[0].fl`): abre `EvidenceManagement/binExport.html?did=<dev>&path=<fl>&pathdown=<fsl doble-urlencoded>[&xzOrPage=1]` 800x580 (no mirroreado). Con `handle` y `isAlarmHandle()`: **Manejo de Alarma** (`#btnHandle`, abre `EvidenceManagement/alarmHandleNew.html?handle=<h>&hideReport=<h>` 800x550, título "Mango de seguridad activa") y, si `W.objectType==1 && vType!='v2' && !hideTicket && showInfringementNotice!=='hidden'`, **Generar ticket** (`#generateTicket`). |

### Endpoints
| Método + URL | Params | Respuesta | Notas |
|---|---|---|---|
| `POST /report/StandardReportAlarmSuBiao_alarmEvidence.action?guid&begintime&alarmType&toMap&language&isBlackVehicle[&vehiIdno(doble encode)&mediaType&channel&fileType&fileLocation&sourceId&isVideo=1]` (`jsonPost` sin body) | | `currTime`, `infos{did,vn,pl,cn,tp,dtStr,sp,jd,wd,lc,dn,dp,dc,dm,ph}`, `gpsValue{mapJingDu,mapWeiDu,…}`, `vedios[{fsl (url), wfsl (url ws/H5)}]`, `images[{fsl}]`, `bins[{fl,fsl}]` | Si ninguno de `infos/vedios/images/gpsValue/bins` -> "¡La información no existe!" y cierra el diálogo (`W.doExitEvidenceManagement`). `wfsl` se prefiere al `fsl` si no es IE. |
| `POST /report/StandardReportAlarmSuBiao_zipdownload.action?background_export=true&…` | `guid, begintime, alarmType, toMap, language` | ZIP | Lectura/descarga. |
| `POST /report/StandardReportTicketHandleAction_judgmentTicketExist.action` (`json=`) | `{guids:[guid]}` | `result`, `message` (si ya existe: se muestra como aviso, no se abre el diálogo) | Previo a "Generar ticket": si no hay `message` abre `StatisticalReports/generateTicket/generateTicket.html` 900x600 (`doGenerateTicketSuc` -> "Guardado Exitosamente!" y recarga `#alarmDetailTable` del padre). Filas de la alarma salen de `W.allRows` (guid, vehiIdno, companyName, armTypeStr, bTimeStr, eTimeStr, startSpeed, startPosition, startJingDu/WeiDu, endJingDu/WeiDu, vehiId, armType, driverInfo). |
| Vídeo | URLs de `vedios[].fsl/wfsl` reproducidas con `Cmsv6Player.startVod(i,url,1)` buffer 3 s; imágenes `<img src=images[i].fsl>` | | Marca de agua si `isEnableWatermarkOverlay()` (`drawWatermarkImage(dom,500,360,' ')`). |

Permisos: `handle` + `myUserRole.isAlarmHandle()` (= `isAdmin()||isMaster()||!isPermit(680)`), Generar ticket además de `objectType==1`. Alturas se reducen si `screen.height<800` (361 px).

## B.2 `alarmHandleNew.html` - Tramitar / notificar / reportar alarma(s)
Diálogo (800x550) para una o varias alarmas (`W.safeAlarmHandle.oneHandle` = lista de `{Guid, DevIDNO, InfoID, ArmType, ArmDesc, AccountID, Time (epoch s)}`; params URL `handle`, `alarmId`, `isBatch`, `accountId`, `hideReport`, `lang`). Formulario layui (`#ttsColla`).

| Módulo (clase) | Elementos | Etiqueta ES | Visible si |
|---|---|---|---|
| TTS (`.ttsModule`) | `msgType` checkboxes `msg1`=1 "Urgencia", `msg100`=100 "Pantalla de terminal", `msg1000`=1000 "TTS", `msg10000`=10000 "Pantalla de visualización"; label "Tipo de mensaje:" ; botón `#sendBtn` "Enviar mensaje" | | `isTTSSupport()` (=`isPermit(656)`) |
| Contenido | `#textArea-handleContent` (máx 240; no permite `@#,|?<>"':*\`), botones `#selectHandleMsg` (frases comunes, oculto) y `#settingHandleMsg` (frases comunes: añadir/borrar/doble clic para usar) | "Msg / Procesando contenido" | `isAlarmHandle() || isTTSSupport()` |
| Datos de tramitación (`#handleDataUploadInput`) | upload de adjunto (campo `uploadFile`, 1 archivo, <=10 MB, extensiones jpg/jpeg/png/txt/doc/docx/pdf), con icono para quitar | "handle_data_upload" **[EN]** | siempre |
| Método de procesamiento (`.alarmHandleMoule`, `select way`) | 2 Entrega de voz · 3 Notificación por teléfono · 4 Recordatorio de advertencia · 5 Falso positivo (`stop_adjust`) · 6 Otro · 8 confirmar · 9 "El controlador corrige a tiempo" · 10-12 textos de recordatorio · 13 Personalizar · 14 WeChat Notify [EN] | "Método de procesamiento" | `isAlarmHandle()`. Policía: solo opciones hasta 6 |
| Motivo de falso positivo | 7 Verified false positives [EN], 2 Alarma de falla de equipo (alarm_name_405), 3 The weather is bad [EN], 5 Sensitivity Too High [EN], 4 Otro | | solo si `way==5` (se envía `FalseArmReason`: `verified|equipmentfailure|badweather|sensitivityHigh|other`) |
| Informe de procesamiento (`.alarmReportMoule`, `select report`) | 2 "Procesamiento completado", 3 "No procesado", 4 "Procesamiento futuro", [210-216 solo `isEnableFuJian809()`: System False Alarm, Terminal Failure, Driver Education Training, Driver Economic Punishment, Interview With Person In Charge…, Punish Transportation Enterprises, Shutdown For Rectification] (en `isEnableShangHai809()` cambia la lista) | "Procesando RPT"; tip "Consejo: Informe el procesamiento de la alarma a la plataforma superior…" | no policía, no `lang=='en'`, no `hideReport` |
| Un clic (`#sendOneMoule`) | checkboxes `m1` Enviar mensaje, `m2` Manejo de Alarma, `m3` Procesando RPT, `m4` Limpiar Alarma, `m5` Re-informe de alarma, `all` Sel TODOS; botones "Un procesamiento" (`#sendOne`), "Manejo de Alarma" (`#handleBtn`), "Procesando RPT" (`#handleReport`), "Limpiar Alarma" (`#clearAlarm`, oculto por `hideClearAlarm()`), "Re-informe de alarma" (`#reReportAlarm`, oculto en policía) | | |

`HandleFlag` (bitmask): bit0 enviar mensaje, bit1 tramitar, bit2 reportar, bit3 limpiar alarma, bit4 re-informar. Validaciones: contenido no vacío si tramita o envía ("El contenido no puede estar en blanco"), <=240, método elegido, informe elegido, módulo elegido ("Seleccione un módulo de procesamiento"). `Types = TtsFlag|HandleWay|Result|HandleFlag|falsePositiveReason`. Con `isEnableAlarmRepeatProcessing()` se añade `HmHandle=1`.

### Endpoints
| Método + URL | Params | Respuesta | Efecto |
|---|---|---|---|
| `POST /report/alarm_appeal/getAlarmAppealByGuidStr` (`$.myajax.post`) | `{guidStr: "g1,g2"}` | `data[{guid, approvalStatus}]` | Lectura previa: se excluyen alarmas con apelación pendiente/aprobada (`approvalStatus != 3`); si todas excluidas: "The alarm has been appealed and cannot be processed" **[EN]**. |
| `POST StandardReportAlarmAction_uploadAlarmHandlingFileuq.action` (multipart, campo `uploadFile`) | archivo | `result` (0 ok -> "Subir con éxito"; otros -> `getServerErrorMessage`; "Error al cargar") | **ESCRIBE** (adjunta fichero). |
| `POST <userServer>/2/124?jsession=<JSESSIONID>` | body `{HandleFlag, TtsFlag, HandleWay, HandleInfo, Result, AccountID, LIST[], Types, FalseArmReason?, HmHandle?}` | `result` | **ESCRIBE**: tramita/reporta/limpia alarmas. Tras éxito: toast "Guardado Exitosamente!", notifica al padre (`W.alarmHandleSuccess`, `updateTableOnly`, `refreshAlarmTable`), `GET /base/clearQueryCache` y cierra a los 600 ms. |
| `POST <userServer>/2/5` | `{DevIDNO, Text (urlencoded, <=240), vehiIdnos, Flag (=TtsFlag), jsession}` | `result` | **COMANDO TTS al dispositivo** (solo si está en línea y soporta TTS: "El dispositivo no está en línea"); antibloqueo 70 s; mensaje en curso: "La solicitud se está enviando ...". |
| `GET StandardTTSAction_getLastMsg.action` (`jsonGet`) | | `infos[{type==1 -> content, types ("TtsFlag|Way|Result|Flags|reason"), …}]`, `listTTs[{id,content}]` | Precarga último mensaje, tipos y frases comunes. |
| `POST StandardTTSAction_addFixedTtsInfo.action` (`json=`) | `{…contenido de la frase…}` | `infos` (id), `result` (error si existe: "Las frases ya existen") | **ESCRIBE** frase común. |
| `GET StandardTTSAction_delFixedTtsInfo.action?ttsId=<id>` | | `result` | **BORRA** frase común. |
| `StandardLoginAction_getGateStoServer.action` | | gateway/usuario | Igual que parte A. |

Idioma del diálogo: param `lang` o `parent.lang.langType`.

## B.3 `driver_identification.html` - Evidencia de identificación de conductor
Diálogo (id `driverFaceAlarm`) con: dos imágenes lado a lado (`#arry_images`: "Foto de referencia" `driver_image` y "Captura" `snap_image`; pies en `#arry_images_tip`), tabla clave/valor (`#table_body`) y, si `type==1`, panel de **identificación manual** (`#handle_panel`): textarea `#text_container` (máx 60, placeholder "Description"), select `#select_container` (1 "Successful"/0 "Failure") y botón "Modify". Botón "Close" (`#close_btn`).

**Los textos del diálogo viven dentro de `driver.js` en tres idiomas (zh/tw/en); no hay español**, y el código intenta `new langArabic()` cuando `lang=='"es"'` (bug: `langArabic` no existe y la comparación incluye comillas), por lo que con `lang=es` la página falla; el clon debe aportar su propio ES. Textos EN: "Driver information does not exist!", "Identification Process", "Successful/Failure", vehicle "Plate"/company/driver/time, "Identification result", "Identification detail", "Similarity:", "Preset failure match:", "Preset success match:", estados "processed/Handle Status/Handle User/Handle Time/Handle Content", "The alarm has been appealed and cannot be modified" (code 112).

Parámetros URL: `files` (ruta(s) de imagen separadas por `;`: captura;referencia), `alarmType`, `alarmInfo` (resultado: -2 comparación fallida, -1 no identificado, 0 fallo, 1 éxito), `armStartTime`, `param1` (similitud x100), `param2` (umbrales; los 16 bits bajos = umbral fallo, altos = éxito), `param3` (código de motivo de fallo), `devIdno`, `vehiIdno`, `companyName`, `driverId` (0/-1 = desconocido), `type` (1 = permitir tramitar), `lang`, `status` (0 sin tramitar / otro tramitado), `time`, `user`, `content`, `guid`, `jsession`.

Códigos `param3` -> texto: 0 Invalid · 2 Unrecognized · 3 Comparison Failure · 10 Match Success · 11 Match Failed · 12 Time Out · 13 This Feature Is Not Enabled · 14 Connection Abnormality · 15 No Specified Face Image · 16 Unmanned Face Library · 21 Personal Identification (persona-carnet no coinciden) · 22 Match Timeout · 23 No Face Information. Si `alarmInfo != -2/-3`: "Similarity: <param1/100>%".

### Endpoints
| Método + URL | Params | Respuesta | Notas |
|---|---|---|---|
| `POST /report/StandardDriverAction_findDriverEx.action?id=<driverId>[&devIdno=]` | | `result` (30 = conductor no existe: se muestra "Driver information does not exist!" pero se continúa), `driver{name,contact,licenseSrc,…}`, `company`, `vehiIDNO` | Datos del conductor; `licenseSrc` = foto de referencia, relativa a la raíz (`getRootPath()+src`). |
| `POST StandardApiAction_alarmEvidence.action?noSession=1&guid&begintime&alarmType&devIdno` | | `images[0].fsl` | Solo para `alarmType` en `[510,511,699,643]`; usa `noSession=1` (sin sesión). Foto de captura. |
| Imagen de captura | `MobileAction_imageName.action?FLENGTH=<n>&FOFFSET=<n>&FPATH=<doble urlencode>&MTYPE=1&SAVENAME=<..>[&jsession=<..>]` (ruta `.picfile-<off>-<len>`); si la ruta contiene `GWMEDIA_FACE`: `/StandardReportMediaAction_reOffsetImg.action?fileSize&fileOffset&filePath&MTYPE=1&SAVENAME` | binario JPEG | Lectura. |
| `POST StandardPositionAction_saveAlarmHandle.action` (`json=`) | `{vehiIdnos:<guid>, condiIdno:<texto>, typeIdno:636, sourceIdno:<hora>, vehiColor:<hora>, alarmInfo:<1 éxito/0 fallo>}` (campos reutilizados con nombres engañosos) | `result` (112 = alarma apelada, no editable) | **ESCRIBE** (corrige resultado de la identificación). Tras éxito: deshabilita controles, muestra Estado "processed", usuario, hora, contenido y llama `W.refreshAlarmTable()`. |

Códigos de error del diálogo: 1 sistema; 8 parámetro; 30 conductor no existe; 112 apelación; otro -> "Unknown error"; error de red: "Network error or other".

## B.4 Permisos / tiempo real
Permisos: `isAlarmHandle()` (admin/master o sin privilegio 680), `isTTSSupport()` (656), `isEnableAlarmRepeatProcessing()`, `isEnableFuJian809()`, `isEnableShangHai809()`, `isPolice()`, `isCustomNake()`, `isEnableWatermarkOverlay()`. Sin polling ni WebSocket en estos diálogos (solo carrusel de fotos con autoplay y esperas de 50/200 ms para que cargue el reproductor).

## B.5 Notas para el clon
- Evidencia = 1 llamada `alarmEvidence` identificada por `guid + begintime + alarmType`; no hay paginación. `fsl` = URL de servidor de archivos, `wfsl` = URL H5/WS.
- La tramitación de alarma habla con el **servidor de usuario C++** (`/2/124`), no con la web app; guarda `HandleFlag` como bits y `Types` como string pipe-separado; las pantallas llamadoras mantienen la lista `oneHandle` (formato arriba) y deben ofrecer `alarmHandleSuccess`, `updateTableOnly`, `refreshAlarmTable`, `closeWindow`, `doExitEvidenceManagement`.
- En el clon conviene reemplazar el modelo de iframe/`W.` (ventana padre) por estado compartido/eventos, y unificar en un solo servicio las llamadas a C++.
- Respuestas cifradas AES-ECB (`ttx123456Aes1234`): no se observaron en estos módulos; `getLoginServer` devuelve base64 plano.
- Textos: varios sin ES ([EN] arriba); las etiquetas del diálogo de identificación solo existen en zh/tw/en.

## Huecos/riesgos (partes A y B)
- Sin llamadas reales (producción): formas de `files[]`, `infos`, `Flag`, `bins`, `images`, etc. inferidas del código; nombres exactos de algunos campos (`mulPlay`, `streamType` vs `stream`, `svr`) podrían diferir según protocolo.
- No están en el mirror: `downloadTask.html`, `downloadTaskFtp.html`, `selectVehicle.html`, `selectInfo.html`, `selectCompanyTreeTip.html`, `selectVIdeoDownload.html`, `setTaskTag.html`, `EvidenceManagement/index.html`, `binExport.html`, `generateTicket.html`, CSS. Se desconoce su UI (selección de vehículos/canales, formulario de subida FTP, formulario de ticket).
- `ttxvideo-h5.html` / `ttxvideoapi.js` / `cmsv6player` (protocolo del stream, WebSocket) y `ttxmap` fuera de alcance; no se pudo documentar el formato de `playbackUrl(Ws)` más allá de los tokens reemplazados.
- Semántica de varios bits de `userRole` (`isPermit(641/656/680)`) vs `privi=` del menú no verificada contra datos reales; el permiso 641 se confirma como "reproducción de vídeo", 656 TTS, 680 inverso de tramitar alarma.
- `getServerErrorMessage` completo no listado (solo 1-5 verificados en esta sesión).
- `new.js` usa `formatCarlicense` con `color = 3` fijo (el color de placa real se ignora); no se sabe si es intencional.
- `driver.js`: bug de idioma ES descrito; comportamiento real en producción con `lang=es` no verificado.
- Reproducción multicanal depende de la API del reproductor (`startVodM`, `setVideoInfo`, `setTagTitle`) no documentada aquí.
- No se verificó límite de rango de fechas ni de nº de archivos que acepta `3/5`.

## Correcciones con espejo autenticado
- **Tareas guardadas** (`downloadTask.js`): `StandardVideoTrackAction_downloadTasklist` (`begintime, endtime, status 1-4, devIdno, taskTag`, 15 por página); fila: `id, did, stu, lab, vtp, dtp, chn, len, dph, ctm, fbtm/fetm(+Str), dbtmStr, detmStr`. Descargar usa `loc=4`, reproducir `loc=2`. Clon: `video/SavedTasks.tsx`.
- **Etiqueta**: `getVideoTag?id` -> `{label}`; `setVideoTag {lab (obligatoria, <=240), svr, id}`.
- **Tareas FTP `2/85`**: `TASKTYPE` 0 pausar, 1 reanudar (estado 0 o 2), 2 cancelar, **3 crear** (`selectVideoDownload.js`: `DevIDNO, CHN, BEG*/END*, ARM1, ARM2, RES, STREAM, STORE, NETMASK (1 WiFi, 2 cable, 4 móvil), WMFLAG, WMACCOUNT`; respuesta `SEQUENCE`). Clon: `FtpTaskDialog.tsx` con confirmación (reemplaza el «tramo» por `addDownloadTask` para archivos del equipo). `WMFLAG` va en 0 y `WMACCOUNT` se omite (no hay dato del rol).
- **`deleteDownLoad`**: `?id=<id de fila>` (sin devIdno/sequence); el clon ya lo enviaba así.
- **ACC apagado / flujo máximo / JT1078** (`videoplay.js`, `standardStatus.js`): aviso (no bloqueo) si el equipo está en línea con ACC apagado (una vez por vehículo); archivos del equipo bloqueados si hay límite (`flowLimitType=1`), `s2` bit 9 u 11 y red 3G/4G/5G; JT1078 = protocolo 6 y `factoryDevType & 0xFF == 3`, con 5 s entre canales. El modelo de Monitoreo no expone `protocol/factoryDevType/flowLimitType`: sin dato no se bloquea.
- **Multicanal**: archivo con varios bits en `chnMask` -> diálogo con hasta 4 canales (`MultiChannel.tsx`).
- **Evidencias**: la lista real es `StandardReportAlarmSuBiao_detail` (`objectType=1`, `type` = armTypes de la página: conductor 510,511,699,643,697,698,636,686,646-649,696,664; operación 512-515,523,524; equipos 516-522); fila: `guid, armType, armInfo, param1 (similitud = /100), param3, imgInfo ("captura;referencia", sin extensión -> `_face.jpg`), handleStatus/handleuser/handleTime/handleContent`. `findDriverEx` devuelve `driver.licenseSrc`. `saveAlarmHandle` va como `json=`.
- **Reintento**: `alarmEvidence` repite cada 8 s durante 60 s mientras `infos.im` > medios recibidos.
- **Tramitar** (`alarmHandleNew.js`): `2/124` (servidor de usuario): `HandleFlag` bits (1 mensaje, 2 tramitar, 4 informe, 8 cerrar, 16 reintento), `TtsFlag` (suma 1/4/8/16), `HandleInfo <=240`, `HandleWay` (2 voz, 3 teléfono, 4 aviso, 5 falso positivo, 6 otro, 8 confirmada), `FalseArmReason`, `Result` (2/3/4), `LIST[{Guid,DevIDNO,InfoID,ArmType,ArmDesc,Time}]`, `Types`. Permiso: `!isPermit(680)`. Clon: `AlarmHandle.tsx` (confirmación; solo mocks).
- **Ticket**: `judgmentTicketExist {guids}` (si trae `message` ya existe) y `generateTicket {ticketRelation[{guid,armType,armTypeStr,armTimeStart,handleType 1-6,hangleContent}]}`. Clon: `Ticket.tsx`.
- **Datos de estado** (`binExport.js`): `parsingBinFile?did&path&pathdown` y `binFileExcel`. Clon: `StatusData.tsx`.
- Sigue sin cubrir: formas reales de respuesta (sin llamadas en vivo), frases fijas TTS de tramitar (`addFixedTtsInfo`) y subida de archivos de tramitación (`uploadAlarmHandlingFileuq`), `generateTicketFile/printTicket`, retraso de 5 s real entre canales con el reproductor.
