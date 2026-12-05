# 17 - Recorridos (TrackManagement): consulta, filtros, paradas, reproducción, exportación

Fuente: `.analysis/mirror/808gps/TrackManagement/{Track.html,TrackSafety.html,js/Track.js,js/TrackSafety.js,js/trackplay.js,js/trackplaySafety.js}`, `808gps/js/{myajax,standardStatus,userRole,vehicleDevice}.js`, `StatisticalReports/js/search_option.js`, `SafeDashboardManagement/{Playback.html,js/Playback.js}`. Textos ES de `lang_es.js`; marcados **[EN]** los que no existen en ES (el UI real mostraría el valor por defecto del servidor; el clon debe traducirlos).

## 0. Cómo se llega y variantes

| Item | Detalle |
|---|---|
| Menú | `playback` -> `SafeDashboardManagement/Playback.html?roleType=1` (privi=26). Playback.html es un contenedor con 3 pestañas (iframe `#playBack`): **Reproducir** (`../VideoManagement/VideoReplay.html`, doc 18), **Rastreo** (`../TrackManagement/Track.html?type=1`), **Pista de seguridad** (`../TrackManagement/TrackSafety.html?type=2`). |
| Visibilidad pestaña "Pista de seguridad" | solo si `!isPolice() && isEnableSafetyTackPlayback()` (se reintenta en 50/500/2000 ms porque el rol carga tarde). |
| Persistencia de pestaña | cookie `DEF_PAGE_PLAYBACK` (1=track, 2=video, 3=safe), 365 días. Param `type` de Playback.html (1=video, 3=safe, otro=track). |
| `Track.html` (type=1) | recorrido normal (`trackType=1`, `requestType=2`). Script `Track.js` + `trackplay.js`. |
| `TrackSafety.html` (type=2) | recorrido de seguridad activa (`trackType=2`, `requestType=1`). Script `TrackSafety.js` + `trackplaySafety.js`. Oculta distancia, tiempo parada, calendario, checkboxes y tabla inferior (`toggleSearchPanel(2)`); muestra a la derecha la lista "Lista de alarmas de seguridad activa" (`#safetyAlarmList`). Es una versión antigua del layout de Track.html: mismos IDs de filtro pero tabla `trackFilter` unificada (snap, makeup, overspeed, fatigue, lost, interrupted, speed, parktime, untargeted, receivingtime, driversign) y `trackTrend` (velocidad/aceite/agua). |
| `TrackV9.html` | referenciado para rol policía con `isPoliceStyle`; **no existe en el mirror**. |
| Policía (`isPolice()`) | oculta panel de seguridad, tipo de pista, "mostrar puntos de parada" y "puntos erróneos en mapa"; etiquetas cambian (`stopTime` en lugar de `track_park`). |
| Mapa | iframe `../ttxmap/ttxmap.html?rectSearch=0&showMapDrawTool=true&hideHandOverToolbar=true&isTrack=1` (fuera de alcance; tipos de mapa 0-20, `mapTypeLoaction` raíz -> `mapTypeTrack`; geocodificación inversa `toMapTrack`). |

## 1. Panel de búsqueda (izquierda, `.track_slide`)

| Elemento (ID) | Etiqueta ES | Comportamiento |
|---|---|---|
| `#search-vehicle` (combo `vehiIdnos`, hidden `#hidden-vehiIdnos`) + `…` (`.more_car`) | Buscar (lbVehicle). Placeholder: Seleccionar | Combo con las primeras 10 unidades (`id&selfNumbered`), filtrado por tipeo (cache local `inputEvent`); `…` abre diálogo `TrackManagement/selectVehicle.html?single=true` (policía: `LocationManagement/selectMember.html?single=true`), título "Seleccionar terminal". Si ya hay una búsqueda en curso: aviso "Por favor detenga la reproducción antes de modificar los parámetros de consulta" (track_param_change_tips **[EN]** "Please stop playing first before modifying the query parameters"). Vehículo por defecto: `rootElement.defaultTrackVehiIdno`. |
| `#singleDevice` / `#search-SingleVehicle` (hidden `#hidden-singleVehicle`) | Sel Dispositivos | Solo si el vehículo tiene >1 dispositivo (`devList.length>1`); por defecto el dispositivo GPS. Se envía como `devIdno`; vacío si hay 1 solo. Oculto para policía. |
| `#yueli` checkbox | Consultar calendario mensual | cookie `queryMonthTrack` (1/0). El bloque `#query_month` está oculto (`display:none` en `toggleSearchPanel`) pero la lógica existe. |
| `#track_date_pick` (laydate estático, `max: nowTime`) | calendario | Al elegir día: `begintime=YYYY-MM-DD 00:00:00`, `endtime=YYYY-MM-DD 23:59:59` (solo si no hay búsqueda activa). Días con datos se marcan (`specialDays`) y se muestra km del día (`specialDayRuns`, valor `mapDailyRun/1000` o "-" si futuro/null). Al cambiar de mes/vehículo se llama `listMonthValidMediaDays` (ver §3). |
| `#begintime` | Inicio | `Wdate` readonly, formato `yyyy-MM-dd HH:mm:ss`. |
| `#endtime` + icono `.timeSelect` | Finalizo | idem; icono abre menú rápido (`#timeRangeSelectUl`): Last 1 Hour **[EN]**, Last 3 Hour **[EN]**, Ahora(=Hoy), Ayer, Ultimos 2 dias, Ultimos 7 dias. Cálculos: 1h/3h atrás hasta ahora; hoy 00:00-ahora; ayer 00:00-23:59:59; 2 días = ayer-1…ayer; 7 días = ayer-6…ayer (`dateYarWeekDateBeginString`). Bloqueado mientras hay búsqueda. |
| `#search-distance` (hidden `#hidden-distance`) | label `trackPointDistance` **[EN]** "Track Point Distance" | Valores (km): 0 ("0M"), 0.01 ("10M"), 0.1 ("100M"), 0.5 ("500M"), 1, 3, 5, 10, 30 ("KM"). Se envía `distance` (km, sin conversión). Para terminales de personas se fuerza 0. |
| `#parktime` | track_park = "Estacionamiento (s)"; policía: "Duración estática (segundos)" | input numérico, `maxlength=4`, solo dígitos; >9999 -> `report_park_timeMax9999`. Se envía `parkTime` (0 si vacío). Oculto en personas. |
| `#liChengDiv` (`#totalLiCheng`, `#gps`) | Kilometraje / GPS | **Siempre oculto** (`$('#liChengDiv').hide()`); checkbox `#gps` -> cookie `gpsTotalMile`, controla `gps` en la consulta y `&gpsMile=1` en export. |
| `#auto_play` | Reproducción automática | cookie `queryAutoPlayTrack` (365d, `/808gps`). Si 0 la consulta carga pero no inicia reproducción. Al cambiarlo con búsqueda activa avisa track_param_change_tips. |
| `#showTrackInvalidGps` | Map Shows Drift Point **[EN]** (track_map_show_invalid_gps) | cookie `showTrackInvalidGps`. Oculto en policía. |
| `#showInvalidGps` (marcado por defecto) | Mostrar lista no válido | cookie `showInvalidGps` (1/2). Se envía `lbShowInvalid=true/false` en la query; en export `valid=`. |
| `#showTrackSummary` (solo TrackSafety) / `.trackSummary` icono | Overall Data **[EN]** | abre/oculta `#trackSummaryDetail` (resumen). |
| `#trackMoreParam` botón | More Settings **[EN]** (track_moreParam) | abre diálogo `TrackManagement/trackSetting/settingPlus.html?value=<lineStyle>` título "Track Playback Settings" **[EN]**, 550x550; guarda `TrackLineStyleSetting` y `trackBackStyle` (userSystemParam). Bloqueado durante búsqueda. **El HTML del diálogo no está en el mirror.** |
| (antiguo) `#lbSettingTrack` "Estilo de pista", `#lbParamTrack` "Opciones de seguimiento" (`TrackManagement/searchParam.html` 610x550), `#lbViolationTrack` | | bloque comentado en Track.html; en TrackSafety.html está activo. |
| `#lableTrackType`/`#search-trackType` | Tipo de pista (Ordinario/Seguridad) | comentado en Track.html; en TrackSafety visible (no policía). |
| Botón `#lbSearchTrack` (`.sear_btn`) | Buscar -> "Buscando..." (track_searching) -> Parar (`stop`) | Alterna iniciar/detener. Ver §4. |

Parámetros de búsqueda avanzados (`trackSearchParam`, de `userSystemParamSetting` clave `trackBackStyle` en servidor + cookie `TrackLineStyleSetting`): `filterParam` (bitmask de filtrado en servidor: bit0 velocidad 0, bit1 lng/lat 0, bit2 sin posicionar; enviado como `filterGps`), `showType` (bits: 0 parada en mapa, 1 flechas de dirección, 2 alarmas, 3 capturas), `parkTime` (umbral mínimo de parada a mostrar en mapa), `directionDistance` (m entre flechas), `alarmTypes` (lista ids), `lineStyle`, `showTrackSummary`. UI de edición no disponible en el mirror.

Validaciones cliente al buscar (`checkPlayParam`): vehículo seleccionado ("Seleccione terminal"), vehículo con permiso de pista (`vehicle.isSupportTrack()` -> "El vehículo no gana los derechos de reproducción de pistas"), `parktime<=9999`, fechas con formato válido (`errQueryTimeFormat`) y `inicio<=fin` (`errQueryTimeRange`). **No hay límite de rango máximo en cliente** (el limite de 7 días de `getQueryDataNew(true)` no se usa aquí: se llama con `false`); cualquier tope lo impondría el servidor (no verificado).

## 2. Elementos UI del área de mapa y reproducción

### 2.1 Barra de reproducción (`#moveDIV`, aparece tras la 1ª página de resultados)
| Control | ID | Tooltip | Comportamiento |
|---|---|---|---|
| Progreso | `#playProgress` (jQuery UI slider 0..N) | | Arrastrar mueve el punto en mapa/tabla (throttle 50 ms, `doTrackLineChange`); al soltar `continuePlayTrack` retoma tras 1 vez. Max = nº de puntos de la tabla de pista. |
| Play/Pausa | `#btnPlay` (iconos `icon-ttx-bofang`/`icon-ttx-zanting`) | Play [EN] / Pausa | Si `!queryFinished`: aviso esmap_play_tips **[EN]** "drawing of the route to be completed before it can be played!". |
| Reproducir hacia atrás | `#btnPlayBack` (`icon-ttx-daofang`) | Play backward [EN] | Reinicia el reproductor en sentido inverso. |
| Detener | `#btnPlayClose` | Parar | `stopPlay(true)` + `initPlay()`. |
| Modo de foco | `#btnPlayFocusType` -> `#focusTypeUl` | Playback Mode [EN] | Opciones: **Vehicle Movement [EN]** (1, el vehículo se mueve) / **Map Movement [EN]** (2, el mapa se centra). 3 = "Bird's-eye View" existe pero comentado. Persistido en `LS("TrackFocusTypeSetting")`. |
| Velocidad | `#btnPlaySpeed` -> slider vertical `.line` + `.speed-inc/.speed-dec` | Play Speed [EN] | Nivel 1..7 (`playTimerMin/Max/Step`); intervalo entre puntos = `10000 / 2^(nivel-1)` ms; valor por defecto nivel 4 (=1250 ms). |
| Contadores | `#current_step / #tatol_step` (índice), `#current_mile / #tatol_mile` (km dispositivo), `#current_mileGps / #tatol_mileGps` | | Unidad según preferencia de usuario (`getMileageUnit()`, `gpsGetLabelLiChengUnit()`: KM). |
| Otros | `.play_part` se desplaza a `right:3%` si `screen.height<800` | | |

### 2.2 Cabecera de pestañas inferiores (`ul.map_tab.exportHead`) y paneles
Cada pestaña tiene `data-id` = `tableType` usado en exportación.

| Pestaña (ID, data-id) | Etiqueta ES | Contenido |
|---|---|---|
| `#trackPoint` (1) | Punto (track_trackPoint) | Tabla de puntos (cheetahGrid) |
| `#parkPoint` (2) | Punto de estacionamiento | Tabla de paradas |
| `#trackAlarm` (trackAlarm) | Alarmas | Subpestañas 5/6/7/8 |
| `#trackSpeedTrend` (-1) | Curba de Velocidad | Gráfico ECharts; **sin exportación** |
| `#trackDriver` (15) | Driver Check-in **[EN]** (lbTrackDriverSign) | Tabla de fichaje de conductor |
| `#trackAbnormal` (trackAbnormal) | Exception Report **[EN]** | Subpestañas 4/9 |
| `#trackFilterData` (trackFilterData) | RPT de datos | Subpestañas 10-14 + filtro paramétrico |
| `#trackImage` (3) | Snap | Lista de capturas |
| `#trackPeripheralTrend` (-1) | Peripheral Data **[EN]** | Subpestañas Tanque (aceite) / Nivel del agua; **sin exportación** (aviso track_export_error **[EN]** "The current selection does not support export function") |
| `#peoplePoint` (0) | Punto | Solo terminales de personas (reemplaza trackPoint/parkPoint) |
| Iconos derecha `#gps-export` | `.icon_report_violation` Informar INFO de infracción; `.icon_track_analyze` Mileage Analysis **[EN]**; `.icon_pdf` EXP Pdf; `.icon_excel` EXP Excel; `.icon_s_re` Ventana/Minimizar; `.icon_big` Maximizar | |

Subpestañas (`.filter_left`, `data-id`):
- Alarmas: 5 `trackAlarmOverspeed` = "Alarma de exceso de velocidad" (alarma tipo **11**); 6 `trackWarningOverspeed` = "Advertencia de exceso de velocidad" (**428**); 7 `trackAlarmFatigue` = "Conducir por fatiga" (**49**); 8 `trackWarningFatigue` = "Advertencia de conducción por fatiga" (**429**). `trackAlarmFence` "Área de entrada y salida" (alarma **211**) existe en código/label pero no en el HTML de Track.html.
- Anomalías: 4 `trackMakeUp` = "Volver a publicar" (puntos con bit15 de `status1`=1, retransmitidos); 9 `trackLost` = "Discontinuo".
- Filtros de datos: 10 `trackCommunicationInterrupted` = "Interrupción"; 11 `trackSpeed` = "Velocidad"; 12 `trackParkTime` = "Aparcamiento"; 13 `trackUntargeted` = "Sin destino"; 14 `trackReceivingTime` = "Hora de recepción". Formulario `#trackfilterParam`: `#filterParamSelect` (`>=`=1, `<=`=2, `=`=3, "Rango"=4), `#filterParamValueMin`, `#filterParamValueMax` (solo rango), botón `#filterParamSubmit` ("Ingresar"). Etiqueta/unidad por tipo: Interrupción -> "Duración de la interrupción" (s); Aparcamiento -> "Tiempo de Parqueo" (s); Sin destino -> "Duración" (s); Velocidad -> "Velocidad" (unidad de velocidad del usuario); Hora de recepción -> "Diferencia de tiempo de recepción" (s). Solo dígitos.
- Capturas (3) `trackSnap`; fichaje conductor 15 `trackDriverSign`.

**Todos estos filtros son del lado cliente** sobre los puntos ya cargados (`trackAllList`); no hay llamada al servidor para filtrar. Reglas relevantes para el clon:
- Alarma: puntos consecutivos con el mismo tipo de alarma se fusionan en un registro (inicio, fin, duración).
- Reenviados (makeup): puntos consecutivos (índices adyacentes) se fusionan.
- Discontinuo (`trackLost`): sobre puntos válidos con `gpsDistance` (distancia al punto válido anterior, m): >6000 m => corte; o 3 saltos consecutivos entre 2000 y 6000 m => corte.
- Interrupción/Sin destino/Aparcamiento: aplican el operador y el umbral (segundos) sobre duración acumulada de tramos; aparcamiento además suma `parkTimeTotal`.
- Velocidad: compara `speed` numérico de cada punto; Hora de recepción: `|gpsTime - recvTime|` en s (`recvTime` = `rt` del servidor, requiere `lg==2` en el registro).
- Fichaje conductor: agrupa puntos consecutivos con mismo `driverId`+`driver`; columnas inicio/fin (sign_time/sign_out_time), duración, km dispositivo y GPS, posiciones.

### 2.3 Columnas de tablas
- **Puntos (`trackPointTable`)**: Operador (botón dibujar línea) · Indice · Tiempo (gpsTime) · Tipo de carretera actual **[EN]** (`limitRoadType`) · Velocidad(unidad) · Velocidad de la grabadora de unidades · Valor límite de velocidad actual del vehículo · Límite de velocidad actual en la carretera (`limitRoadSpeed`) · Kilometraje (dispositivo) · Kilometraje(GPS) · Kilometraje total del vehículo (`lichengTotal`) · Longitude/Latitude (`positionRaw`) · Position (dirección, parseada) · Estado · Alarma (`Alarm` **[EN]**) · Aceite (`youLiang`) · Profundidad / nivel del agua · DriverInfo · Estado inverso hacia adelante (`forwardOrReverse`) · Estado pesado vacío (`emptyOrHeavy`) · Estado de recarga vacío (`emptyOrHeavyLoad`) · Suplemento (`supplementStr` Sí/No) · Tiempo de recepción (`acceptTime`). Algunas columnas se ocultan si el vehículo no soporta el dato (no se pudo mapear la condición exacta sin leer `initTrackTable` completo, ver Huecos).
- **Paradas (`parkPointTable`)**: Operador · Indice · Hora de inicio (`beginTime`) · Hora de finalización (`endTime`) · Kilometraje (`licheng`) · Tiempo de Parqueo (`parkTime`) · Accumulated Parking Time **[EN]** (`parkTimeTotal`) · Position. Paginación flexigrid; doble clic en fila enfoca el punto en el mapa.
- **Alarmas (5-8)**: Indice · Tipo de Alarma · Starting time **[EN]** · Finalizo · Duración · (solo exceso de velocidad: Velocidad de la grabadora, Velocidad actual, Valor límite de velocidad) · Kilometraje · Kilometraje(GPS) · Posicion Inicial · Posición final.
- **Reenviados/Discontinuo/Interrupción**: Indice · inicio · fin · duración · (Kilometraje excepto discontinuo) · Kilometraje(GPS) · Posicion Inicial · Posición final.
- **Aparcamiento/Sin destino**: Indice · Device No **[EN]** · inicio · fin · duración · (aparcamiento: acumulado) · posiciones.
- **Velocidad/Hora de recepción**: Indice · "Hora / Hora de recepción" (`gpsTime/recvTime`) · Position · Velocidad · Suplemento · Kilometraje · Kilometraje(GPS) · Kilometraje total · DriverInfo · Estado · Alarma.
- **Fichaje conductor**: Indice · DriverInfo · Sign in time **[EN]** · Sign Out Time **[EN]** · Duración · Kilometraje · Kilometraje(GPS) · Posicion Inicial · Posición final.
- **Capturas (snap)**: Indice · Hora del archivo · Tipo (Alarma/Normal; si `ft==1` tipo de alarma `at`) · Device No · Canal · Etiquetas · Ubicación del archivo (1 Dispositivo terminal, 2 Servidor de almacenamiento, 4 DownloadServer) · Tamaño de archivo (MB = `fz/1048576`) · Ruta del archivo (`fp`). Doble clic abre `TrackManagement/showPicture.html?index=<n>&vehiIdno=<id>` (no mirroreado), título "Detalles de la instantánea", 600x380.
- **Gráficos**: Velocidad (ECharts línea `speedValue` en unidad del usuario); Tanque principal (aceite `mainOil`), Tanque auxiliar (`subOil`), Aceite (`simulationOil`), Cantidad analógica; Nivel del agua (`waterLevel`, `waterLevelUnit`). Clic en el gráfico enfoca el punto.

### 2.4 Paneles flotantes
- **Resumen global (`#trackSummaryDetail`, icono `.trackSummary`)** "Overall Data" **[EN]**: Posicion Inicial, Posición final, Kilometraje, Kilometraje(GPS), Inicio, Finalizo, Duración, Driving Time **[EN]**, Tiempo de Parqueo (`report_park_time`), Velocidad máxima, Velocidad de conducción (y (GPS)), Avg. **[EN]** (y (GPS)), Total GPS **[EN]**, Invalid GPS **[EN]**, Supplementary GPS **[EN]**, All Alarms **[EN]**. Botón expandir (`#trackSummaryDetailBottomBtn`).
- **Análisis de kilometraje (`#trackAnalyze`, icono `.icon_track_analyze`)**: "Analysis Trajectory Point Mileage" **[EN]**, inputs `#startIndex` ("Start Point") / `#endIndex` ("End Point") (índices 1-based; deben cumplir `start>0 && end<=total && start<end` si no -> `trackAnalyzeTips`), botón "Analysis"; calcula localmente km dispositivo/GPS ignorando inválidos y deriva GPS entre el primer y último punto válido del rango.
- **Línea inicio/fin (`#lineManage`)**: menú contextual del mapa "Establecer punto de inicio"/"Establecer punto final" (radio) + Guardar/Cancelar; dibuja un tramo (`doMapDrawMarker(9,…)`); si inicio>=fin: "¡El final debe ser mayor que el punto inicial!". Marcadores "Iniciar"/"Fin".
- **Menú contextual del mapa en punto**: `drawLine` ("dibujar línea" desde el punto) y `captureImages` (ver snap).
- **Informar INFO de infracción** (`.icon_report_violation`): requiere haber consultado antes (si no: "¡Realice una búsqueda de trayectoria antes de informar sobre violaciones!"); si no hay datos muestra track_null/track_null_gps_days; abre `StatisticalReports/HuanQiIllegalReport.html?type=1&vehiId=<idno>` (520x320).
- **Panel de seguridad (solo type=2, `#safetyAlarmList`)**: cabecera con `vehiIdno` y rango de fechas; "Incidente de seguridad"; botón "Exportar"; contador "Alarma"; ítems por alarma con nombre(s) de alarma, iconos foto/video (según `capture[].mt` 0=foto,1=video), "Velocidad actual ：<v>" y hora. Solo se agregan puntos cuyo `alarmType` contenga alguna alarma fuera de `["11","428","49","429","211"]`. Botón lateral `#flow-side-open-btn` ("Seguridad activa") muestra/oculta.
- **Mini-calendario y quick range**: ver §1.

## 3. Endpoints

Convenciones comunes (myajax.js): se envían cabeceras `csrfToken` y `jsessionId` (de `rootElement`); la respuesta renueva `csrfToken` desde la cabecera de respuesta `csrfToken`. `json.result==0` = éxito; `2` o `111002` = sesión vencida -> `toLoginPage()` (reintento de login automático si hay `loginInfo`); otros códigos -> `showErrorMessage` (1 excepción, 3 timeout, 6 formato de hora, 7 rango de hora inválido, 8 parámetro requerido, 24 sin privilegio, 25 vehículo no existe, 28 error de BD…); si `resultTip`/`message` viene, se muestra tal cual. `cmsserver==1` marca que el código viene de un servidor C++. Las URLs relativas (sin `/`) cuelgan de `/808gps/`; las `/report/` son absolutas.

| # | Método + URL | Params | Respuesta usada | Notas |
|---|---|---|---|---|
| 1 | `POST /report/StandardTrackAction_query.action?pageRecords=500&currentPage=<n>&lbShowInvalid=<bool>&cacheKey=<k>[&closeParse=1]` (form-urlencoded) | `vehiIdno` (= **id numérico** `vehicle.vid`, no la placa), `devIdno` (""/dev), `begintime`, `endtime` (`yyyy-MM-dd HH:mm:ss`), `parkTime`, `distance` (km), `trackType` (1/2), `gps` (bool), `toMap` (tipo de mapa geocodificador), `requestType` (2 normal / 1 seguridad), `filterGps` (opcional, bitmask) | `result`, `cacheKey`, `pagination{currentPage,totalPages,…}`, `infos[]` | Paginación secuencial de 500: se repite con `currentPage+1` y el `cacheKey` devuelto hasta `currentPage>=totalPages` (el servidor cachea el resultado entre páginas). `closeParse=1` si la URL del root contiene `closeParse`: omite geocodificación servidor. Si la lista llega vacía: "No hay datos de seguimiento, vuelve a consultar!" (o con días GPS válidos del vehículo). En VideoManagement se llama con `&hasAllPark=1` (devuelve todas las paradas). |
| 1a | Campos de `infos[i]` | `id` (devIdno del punto; si falta se descarta), `lng/lat` (posición real), `mlng/mlat` (posición para mostrar en el mapa del tipo elegido), `glng/glat`, `ps` (dirección ya resuelta en servidor), `sp` (velocidad en 0.1 km/h -> `/10`), `s1..s4` (bits de estado/alarma; `s1` bit15=retransmitido), `rt` (hora de recepción), `lc` (km total acumulado, m), `lcVal` (km del dispositivo en el rango, m), `lcValGps` (km GPS, m), `capture[]` (capturas: `ft` 0 normal/1 alarma, `at` tipo alarma, `mt` 0 foto/1 video, `loc` 1/2/4, `chn`, `did`, `time`, `fz` bytes, `fp` ruta, `src` url, `label`), `dinfo` (conductor), `lg` (formato largo; `lg==2` añade `ls`,`ct`,`ios`,`es`,`aq`,`adas1/2`,`dsm1/2`,`bsd1/2`,…), `driftGps`, `isDrowing`, `pt/dt/ft/fdt`, `water`, `viceYl`, `simulationYL`, `driSw/driSwStr/driJn`, `clockd`, `ol` | Mismo registro que usa el monitoreo en vivo (`standardStatus.setStatus`); ver doc de tiempo real. Faltan por documentar aquí los significados completos de los bits `s1..s4` (viven en `standardStatus.js`, ~10k líneas). |
| 2 | `POST /report/StandardVideoTrackAction_listMonthValidMediaDays.action?vehiIdno=<placa/idno>&month=YYYY-MM` (cuerpo vacío, síncrono) | `vehiIdno` aquí es el **idno** (`#hidden-vehiIdnos`), `month` `YYYY-MM` | `result`, `infos.trackGps` (bitmask de días del mes con GPS; bit0=día 1), `mapDailyRun{ 'YYYY-MM-DD': metros|null }` | Marca días con datos en el calendario y km/día. En el mes actual ignora días futuros. Se cachea por mes+vehículo en memoria; para el mes en curso se reconsulta si hoy aún no estaba marcado. (Hay una variante comentada `StandardTrackAction_listMonthValidTrackDays.action`.) |
| 3 | `GET StandardPositionAction_saveMapCenter.action?mapType=<n>&jingDu=<lng*1e6>&weiDu=<lat*1e6>&level=<z>` (vía `jsonGet`, POST con `json=`) | | `result` | **ESCRIBE** preferencia del usuario (centro de mapa). Disparado desde el mapa. Toast "Configurado Exitosamente". No ejecutar en pruebas. |
| 4 | `POST /report/StandardTrackAction_gpstrackExcel.action?<qs>` (submit de `<form name=reportForm>`, descarga) | qs: `begintime,endtime,parktime,toMap,exportType (1 Excel/CSV, 3 PDF),distance,vehiIdnosEx_ (vid),vehiIdnos (selfNumbered, urlencoded),requestType=1 (solo seguridad),headMore=1,devIdno,gpsMile=1,gps=<bool>,filterGps,tableType,fType,fMax,fMin,valid,mapPopShowItems,cacheKey` | archivo (xls/pdf) | `tableType` = `data-id` de la pestaña activa (o subpestaña activa): 1 puntos, 2 paradas, 3 snap, 4 reenviados, 5-8 alarmas, 9 discontinuo, 10-14 filtros (requiere `fType` 1-4, `fMin`, `fMax`), 15 fichaje, 0 personas; `-1` no exportable. Reusa `cacheKey` de la búsqueda (requiere haber buscado). Anti duplicado cliente: no deja exportar dos veces la misma combinación (`track_export_no_duplication` **[EN]** "Do not export repeatedly"). Exigido: haber consultado ("Primero realice una búsqueda de pistas"). |
| 5 | `POST /after_login/insertSingleCheckLog?vehiIdno=<idno>` | | | Solo si cookie `enableChuanBiao==='1'` y al iniciar una búsqueda; registro de auditoría. Escribe. |
| 6 | Diálogos auxiliares (HTML no mirroreado): `TrackManagement/selectVehicle.html`, `trackSetting/setting.html`, `trackSetting/settingPlus.html`, `searchParam.html`, `showPicture.html`, `StatisticalReports/HuanQiIllegalReport.html`, `LocationManagement/selectMember.html`, `OperationManagement/SelectInfo.html?type=cooperateVehicle&singleSelect=true` | | | Ver Huecos. |
| 7 | Tiles/geocodificación | `ttxMap.geocoderAddress`, `batchParseAddress` (solo 1ª página, cola máx 20 simultáneas `lnglatsing`) | dirección | Resolución en cliente vía API del mapa seleccionado (Baidu/Google/AMap/etc.). Si el servidor ya trae `ps` se usa. |

El resto del módulo no hace llamadas de red propias: filtros, resumen, análisis, gráficos y paginación son locales.

## 4. Flujo de búsqueda / reproducción (para el clon)
1. Validar parámetros (§1). `Buscar` cambia a "Buscando…", se deshabilita el formulario y el mapa (`disableForm`, `disableHtmlContainer`).
2. Cargar páginas de 500 puntos (§3.1). Tras la **primera** página: botón pasa a "Parar", aparece la barra de reproducción, el panel izquierdo se contrae (`hidePlayPanel`, muestra el nombre del vehículo).
3. Puntos inválidos: `isGpsValid` solo se basa en lng/lat distintos de 0; los puntos con `driftGps==1` (deriva) o con velocidad implícita >= 1600 km/h entre puntos ya no suman kilometraje; se listan según `lbShowInvalid`. Kilometraje por punto: acumulado sobre el último válido con `mileCoefficient` del vehículo; los valores finales prefieren `lcVal/lcValGps/lc` del servidor (`/1000` = km).
4. Dibujo de línea por rampa (`runDrawLineTimer`) con colores por rango de velocidad (`getSpeedRangeType`); paradas = puntos con `isParked` (parqueo o ralentí) y duración >= `parkTime`; marcadores de dirección/alarma/captura/parada según `trackSearchParam.showType`.
5. Reproducción: temporizador por punto (`playInterval`), seguimiento fluido para mapas "MapTalks"; velocidad dinámica por zoom (tabla `trackPlayLeaveMater/Speed`). Al llegar al final se detiene (`checkPlayFinish`).
6. `Parar` aborta la petición en vuelo (`ajaxQueryTrackObj.abort`), limpia `cacheKey`, direcciones y estado de exportación.

## 5. Permisos
| Condición | Efecto |
|---|---|
| Menú `playback` privi=26 | acceso al contenedor |
| `userRole.isTrackPlaybackSupport()` = `isPermit(6)` (lista de privilegios del rol) | permiso de reproducción de pista (el menú real usa privi=26; verificar equivalencia) |
| `vehicle.isSupportTrack()` = el campo `privilege` del vehículo contiene el dígito `"2"` | por vehículo; si no: "vehicle_no_premit" |
| `isPolice()` / `isPoliceOperation()` | cambia etiquetas ("Seleccionar terminal"), oculta paneles de seguridad, tipo de pista, y elementos de mapa; selector abre `selectMember` |
| `isEnableSafetyTackPlayback()` | pestaña "Pista de seguridad" (solo no policía) |
| `isHaveRole(...)`/flags (no usados aquí) | — |

## 6. Tiempo real / polling
No hay WebSocket ni polling de red. Solo temporizadores locales: espera de carga `setTimeout 50 ms` (hasta que existan `_getRootFrameElement`, `myUserRole`, listado de vehículos), reproducción por `setTimeout(playInterval)`, actualización de dirección en tabla de puntos (`setInterval` en `addTrackTableData`, `updateTrackTableVehiclePositionTimer`), `continuePlayTrackTimer`.

## 7. Notas para el clon
- Identificadores: la búsqueda de pista usa el **id numérico** del vehículo (`vid`) en `vehiIdno` y el **idno/placa** para el calendario mensual y el log; no mezclar.
- Fechas `yyyy-MM-dd HH:mm:ss` sin zona (hora local del usuario/servidor; no verificado el huso). Velocidad: `sp/10` km/h; distancias m -> km `/1000`; unidades se convierten con las preferencias del usuario (`valueConversion`, `speedConversion`, `getMileageUnit`).
- Coordenadas: usar `mlng/mlat` para dibujar (ya convertidas al mapa elegido) y `lng/lat`/`glng/glat` para mostrar y geocodificar; `toMap` indica el sistema del geocodificador (2 Baidu, 3 AutoNavi, 9 Bing, 7/8 offline, 10 OSM, 11 Google tile, 12 4D, 18 TDT, 19 esmap).
- Es necesario gestionar sesión vencida (result 2/111002) en cada página de la carga; reintento al iniciar sesión.
- La paginación por `cacheKey` implica que una segunda consulta debe resetear `cacheKey`; cancelar la anterior al pulsar Parar o cambiar parámetros (el cliente lo bloquea con aviso).
- Volumen: 500 puntos/página; un día completo con muestreo de 10 s ~ 8.640 puntos (18 peticiones secuenciales); rangos multi-día pueden ser pesados. Diseñar virtualización de tabla y reproducción en un worker.
- Exportar depende de `cacheKey` vigente: no se puede exportar tras `Parar`/nueva búsqueda sin repetir la consulta.
- Respuestas cifradas AES-ECB (`ttx123456Aes1234`): **no** se observó cifrado en estos endpoints del cliente de Track (JSON plano); `loginServer` de `StandardLoginAction_getLoginServer` sí viaja en base64 (ver doc 18).
- Dependencias entre pantallas: VideoReplay (doc 18) reutiliza `StandardTrackAction_query.action` con `hasAllPark=1` para sincronizar posición con el vídeo; Evidence (doc 18) abre mapa con `ttxmap2.0.html`.

## Huecos/riesgos
- No se hicieron llamadas reales al servidor (producción): formas de respuesta inferidas del código del cliente. Sin confirmar `pagination` completa (nombres exactos de `totalRecords`), unidad real de `lng/lat` (¿grados o x1e6?) ni la zona horaria.
- Faltan en el mirror los diálogos: `selectVehicle.html`, `trackSetting/setting.html`, `trackSetting/settingPlus.html`, `searchParam.html`, `showPicture.html`, `HuanQiIllegalReport.html`, `TrackV9.html`, `selectMember.html`, `SelectInfo.html`, CSS `Track*.css`; por tanto el diseño de "More Settings"/"Track options" (campos de `trackSearchParam`) se infiere solo de comentarios y uso.
- `userSystemParamSetting.getUserSystemParam("trackBackStyle")` carga/guarda ajustes del usuario en servidor; el endpoint concreto no está en estos archivos (vive en el shell `index`).
- Significado completo de bits `s1..s4`, `alarmType`, estados y columna "Estado/Alarma" depende de `standardStatus.parseStatusInfo` (compartido con tiempo real); no recorrido línea a línea.
- Condiciones exactas de visibilidad de algunas columnas de la tabla de puntos (oil, agua, forwardReverse, emptyOrHeavy, driver) no determinadas.
- `TrackSafety.html`/`trackplaySafety.js` es variante antigua; solo se contrastaron IDs y la URL de la query. Verificar si la versión activa en producción usa Track.html para ambos tipos (Playback.js usa `TrackSafety.html?type=2`).
- Existe una copia `SafeDashboardManagement/TrackManagement/TrackSafety.html` fuera de alcance; no comparada.
- Límite máximo del rango temporal y de puntos aceptado por el servidor: desconocido.
- Mapa `ttxmap` (iframe) y su API de postMessage/ttxMap.* no analizados (fuera de alcance).

## Correcciones con espejo autenticado
Fuente: `.analysis/mirror_auth` (JS idéntico al espejo anterior; se añadieron los HTML de diálogos y `settingPlus.js`, `searchParam.js`, `HuanQiIllegalReport.js`).
- **Coordenadas**: `lng/lat` crudos van en millonésimas (`standardStatus.js`: `jingDu / 1000000`); `mlng/mlat` ya vienen en grados (mapa elegido). Antes se adivinaba por magnitud; ahora `lng/lat` se dividen siempre y `mlng/mlat` se usan tal cual.
- **Paginación**: `pagination.currentPage` y `pagination.totalPages` confirmados (`trackplay.js`); se pide con `lbShowInvalid` + `cacheKey` y 500 por página. `filterGps` = `filterParam` del usuario (solo recorrido normal).
- **Más ajustes (`settingPlus`)**: se guardan como `trackBackStyle` por `/user/system/param/list|merge` (REST, no `.action`): `filterParam` (bit0 vel. 0, bit1 lat/lng 0, bit2 sin posición, bit3 fotos), `showType` (bit0 paradas, 1 dirección, 2 alarmas, 3 fotos, 4 vel. y dirección), `parkTime`, `showTrackSummary`, `alarmTypes` (49, 429, 11, 428, 211; obligatorio si se marcan alarmas) y `lineStyle` (`1_hex-ancho$3_hex[-ancho]$4_…$5_…`). Clon: `track/trackSettings.ts`, `SettingsDialog.tsx`; copia local si el servidor no responde.
- **Informe de infracción** (`HuanQiIllegalReport.js`): `StandardHuanQiViolationRecordAction_saveViolationRecord` con `json={type 1 enviar/2 guardar, vehiId, time, violations (1 sin posición, 2 recorrido sospechoso, 3 sin conexión, 5 exceso de velocidad), overSpeedTimes}`. Clon: `ViolationDialog.tsx` con confirmación.
- **Línea inicio/fin por menú contextual** (`trackplay.js` `startLinePoint/endLinePoint`): primer punto solo inicio, último solo fin, el mismo punto libera el otro extremo, inicio >= fin es error. Clon: barra «Tramo desde/hasta aquí» (`lineRange.ts`) que resalta el tramo en el mapa.
- **Permisos por vehículo**: `isSupportTrack` = `privilege` contiene «2»; `isSupportVideoReplay` = contiene «3» (`lib/vehicleRules.ts`). El modelo de Monitoreo aún no expone `privilege/pvg`: si falta, no se bloquea.
- **AlarmTrack**: consulta el recorrido 30 s antes y después de la alarma (`public.js showAlarmLine`), `parkTime=0`, `distance=0`, `trackType=1`, `requestType=2`, `devIdno`. Clon: `track/AlarmTrack.tsx`, botón en el detalle de la evidencia.
- **Rutas**: `StandardTrackAction_query|gpstrackExcel` van por `/api/rest/report/<acción>.action` (`actionPath`).
- Sigue sin cubrir: significado fino de bits de estado/columnas condicionales, límites de rango del servidor, coordenadas de Baidu/otros mapas (el clon usa `toMap=10`).
