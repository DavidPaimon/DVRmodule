# 11 - Monitoreo de grupo, Trayectoria multi-vehiculo, Distribucion en tiempo real, loader de paginas inline

Alcance: `index/pages/group-monitor/group-monitor.js`, `index/pages/multi-vehicle-track/multi-vehicle-track.js`, `index/pages/vehicle_RealTime_Distribution/vehicle_RealTime_Distribution.js`, `index/pages/index-pages.js`, `index/common/moduleJs.js` (+ soporte: `index-global-data.js`, `sub-pages-call-event.js`, `location-delay.js`, `company-vehicle-tree`).
Fuentes: espejo, captura real `StandardLoginAction_loadIndexCommData.json` (`groupMonitorData`, `user.lup`), `getNavPage.json` (privilegios), `lang_es.js`/`lang_en.js`.
Los tres modulos NO son paginas HTML: `IndexPage.navKeys = {group_monitor, multi_track, vehicle_RealTime_Distribution}`; el shell crea `<div id="all-<name>">` y monta la clase JS dentro (mismo documento, sin iframe), por lo que acceden a `rootElement.vehicleManager`, `myUserRole`, `toMap`, etc.

## 0. Cargador de paginas inline (`index-pages.js` + `moduleJs.js`)
| Aspecto | Detalle |
|---|---|
| Disparo | `getMainPane(name)` -> `IndexPage.init(name, 'all-<name>')`. Reintenta cada 50 ms hasta que existan el contenedor, `isAddVehi` (vehicleManager con vehiculos cargados) y `loadIndexCommDataSuc` (datos comunes). |
| Carga perezosa (`ModuleJs.loadScripts`, espera a jQuery cada 100 ms, scripts en cadena secuencial por `<script>` en `<head>`) | `group_monitor` -> `/808gps/index/pages/group-monitor/group-monitor.js` => `new GroupMonitor(elementId)`. `multi_track` -> `/808gps/index/pages/multi-vehicle-track/multi-vehicle-track.js` => `new MultiTrack(elementId)`. `vehicle_RealTime_Distribution` -> `/808gps/CountryPage/country.js`, `/js/echarts/echarts532-resource.js`, `/js/echarts/echarts-gl.min.js`, `/808gps/zh-screen/js/echarts-auto-tooltip.js`, `/js/parseProvince/parseArea.js`, luego el modulo => `new RealTimeDistribution(elementId)`. Otros paths declarados: `forwardService` (entrega de turno), `monitorHWCLine`, `monitorChemical`, `monitorLine`. |
| Datos de usuario | `IndexPage.setIndexPageData(loadIndexCommData)`: `groupMonitorData.sp` (string JSON) -> `IndexPage.data.groupMonitorData`; si el modulo ya existe llama `initWinByUserData`. |
| Reproduccion bajo index | `IndexPage.initPlayBack()` crea iframe `/808gps/TrackManagement/Track.html?type=1` en `#index_play_back_container` (capa con titulo y X; X llama `stopTrackSearch` y oculta). `openInitPlayBack({vehicleId, vehicleIdno, title, startTime, endTime})` muestra la capa y tras 500 ms llama `iframe.searchTrackByParams(params)` (reintenta cada 100 ms hasta que exista). |
| Puente de eventos (`IndexCallEvent`) | `flashVehicleStatusEnd()` (lo dispara `VehicleStatusRefresh` tras cada refresco de estado) -> `groupMonitor.refreshMapVehicleStatus()`; `getGeoAddressEnd(key, address)` -> guarda en `IndexGlobalData.gpsToAddress` (clave `lat,lng`) y `groupMonitor.setMapAddress(...)`. |
| Navegacion | Nombres de menu `group_monitor` (privi 31), `multi_track` (privi 32), `vehicle_RealTime_Distribution` (privi 34). Con skin 4/5 se anidan: group_monitor y distribucion bajo "Monitoreo en tiempo real" (`weizhi`), multi_track bajo "Reproduccion historica" (`playback`) (ver doc 10, 5.2). Captura real: el usuario tiene privilegios 31, 32 y 34, pero `pages` solo trae `group_monitor` y `multi_track`; `shieldMenu="1,1,vehicle_RealTime_Distribution"` oculta la distribucion. |
| Otros ficheros | `index-compatible-empty-fun.js` stubs `hidePlayPanel/showPlayPanel`; `index/pages/fastAlarmHandle.html` y `index/fastAlarmHandle.html` son plantillas 404 en esta instalacion (la de `location-delay` se carga a los 3 s en un iframe `#alarmHandlePanel`). |

Etiquetas de menu (ES/EN reales): `groupMonitor` = "Group monitoring" (sin traducir en `lang_es`), `multiTrack` = "Multi-Vehicle Track", `vehicleRealTimeDistribution` = "Real-time distribution of vehicles".

---
## 1. Monitoreo de grupo (`GroupMonitor`)

**Propósito**: mosaico de 1, 4 o 9 ventanas de mapa independientes; cada ventana muestra un conjunto elegido de vehiculos (hasta 500) con posicion en vivo, opcionalmente con rastro de seguimiento. La configuracion (ventanas, titulos, vehiculos) se guarda por usuario.

### 1.1 Elementos UI
Barra superior (`#group_monitor_toolbar`):
| Control | Etiqueta ES/EN | Accion |
|---|---|---|
| 3 iconos de rejilla (`icon-ttx-a-1/-4/-9`) | tooltips "One windows" / "Four windows" / "Nine windows" | `winNum = sqrt(n)` (1,2,3); clase `group-monitor-win-item<winNum>` define el tamano; el icono activo recibe `.active`. |
| Pantalla completa (`icon-full`) | "Pantalla completa" / "Salida de pantalla completa" | alterna `full-screen` del contenedor y oculta el logo de cabecera. |
| Guardar (`icon-save`) | "Guardar" | guarda la configuracion (1.2). |
| Seguimiento de trayectoria (radio) | "Trajectory tracking" (en ingles) con "Abrir" (value 0) / "Cerrar" (value 1, por defecto) | con "Abrir" cada ventana dibuja el rastro acumulado de cada vehiculo. |
Ventanas: se crean 17 contenedores (`group_monitor_win_item_0..16`, solo se usan los 9 primeros por layout). Estado vacio: icono grande "+" (`win-item-plus`) -> abre `CompanyVehicleTree` (500 max).
Cabecera de cada ventana con mapa:
| Icono | Tooltip (ES) | Accion |
|---|---|---|
| lapiz / check | "Editar" / "Guardar" | edita el titulo (input max 20 car., limpia caracteres especiales con `cleanSpelChar2`). Titulo por defecto `window + (indice+1)` ("Window 1"). |
| pin (`bi-pin-angle`/`bi-pin`) | "Top" / "Unpin" | fija la ventana como flotante: 350x350 abajo-derecha, arrastrable (`Tdrag`, por la cabecera), redimensionable (min 350, max 1000x700, 8 bordes), `z-index 1000000`. Solo una ventana flotante; al desfijar vuelve a la rejilla. |
| ojo (`bi-eye`) | "Mejor vista" | `fitExtent`: ajusta el mapa al rectangulo de todos los marcadores. |
| lupa (`bi-search`) | "Vehiculo" (`track_search_vehicle`) | `CompanyVehicleTree` de seleccion unica limitada a los vehiculos de la ventana; centra y selecciona el marcador (`selectMarkerToCenter`). Si el nodo no es vehiculo: aviso "Seleccione terminal" (`selectPoliceFirst`). |
| mas (`bi-plus-square`) | "Sel Vehiculo" | `CompanyVehicleTree` (500) con los vehiculos actuales premarcados; al confirmar reemplaza el conjunto (los quitados se eliminan del mapa y de su rastro). |
| pantalla completa (`bi-fullscreen`) | "Pantalla completa" | alterna `full-screen-win` solo para esa ventana. |
| X (`bi-x-lg`) | "Cerrar" | vacia la ventana: borra rastros, marcadores, `monitorWinVehicleIdnos/Extents`, vuelve al estado "+". |
Mapa (`TtxMapGL`): `isWeb:true, hideToolbar, hideSearch, enableCluster:true, showClusterBtn:true, maxZoom:18, mapType = getMapType()` (los marcadores se agrupan en cluster; boton de cluster propio del mapa). Evento `OnClickMap` sobre un marcador: resuelve direccion (`GpsToAddress.getAddress`) y centra.
Marcador: nombre = placa (`vehicle.getName()`), o `selfNumbered` si existe, o `getNameLinesOperation()` (placa + linea de operacion); en policia, abreviatura. `monitorVehicle = {id: idno, name, point:[mapJingDu,mapWeiDu], content: statusString (HTML del globo), icon: getVehicleImage(huangXiang, image, vehicle.icon), color: getStatusColor(image), plate}`. Se ignoran vehiculos sin GPS valido (`status.isGpsValid`). La direccion del globo (`status.position`) se sustituye por la geocodificada si ya esta en cache.

### 1.2 Endpoints
| Metodo | URL | Parametros | Respuesta/uso |
|---|---|---|---|
| POST | `/808gps/StandardUserAction_saveParamInfos.action` (via `$.myajax.post`, form-urlencoded) | `strParam=<JSON string>` con `{winNum, winVehicleData:{"0":[vid,...],"1":[...]}, winTitles:{"0":"...","1":"..."}}` | `result==0` => toast `saveOk` ("Save Ok"); si no `saveFailure` ("Guardar fallo!"; el codigo usa `tipSuccess` tambien para el fallo, bug). **ESCRITURA**: no probado. Se guarda como parametro de usuario tipo 7. |
| (carga) | datos en `StandardLoginAction_loadIndexCommData.action` -> `groupMonitorData: {id, uId, puId, tp:7, p1..p4:0, sp:"<json>"}` | - | **Captura real**: `sp = {"winNum":2,"winVehicleData":{"0":[507],"1":[507,273]},"winTitles":{"0":"Window1","1":"Window2"}}`. `winNum` guardado = lado de la rejilla (2 => 2x2 = 4 ventanas). Los ids de `winVehicleData` son **`vid` de vehiculo** (no placa); al cargar se traducen con `vehicleManager.getAllVehicleById()`; ids inexistentes se descartan. |
| (indirecto) | Estado en vivo: `StandardPositionAction_statusEx.action` (ver 1.4) | - | no es llamada propia del modulo. |
| (indirecto) | Direccion: `POST /report/StandardReportAlarmAction_analysisLocation.action` (`latlng`,`toMap`) o geocoder cliente con claves Baidu/Google/AutoNavi | - | `mapLocation[]`; resultado en cache `IndexGlobalData.gpsToAddress`. |
El arbol de vehiculos sale de memoria (`vehicleManager.getAllVehiTeam()/getAllVehicle()`, cargado por `getUserVehicleExForIndex`), no hay llamada nueva al abrirlo.

### 1.3 Permisos
- Entrada de menu `group_monitor` con privilegio `31` (real: presente). Sin permiso no aparece en el menu; no hay chequeo adicional en el modulo.
- Los vehiculos visibles dependen de la autorizacion del usuario (`vehicleManager`). No hay permiso separado para guardar la configuracion.

### 1.4 Tiempo real
- Sin timers propios. Cada vez que `VehicleStatusRefresh` termina un ciclo (`runSuccess` => `IndexCallEvent.flashVehicleStatusEnd`) se ejecuta `refreshMapVehicleStatus()` para todas las ventanas con vehiculos: recalcula `gpsParseTrackStatus()` de cada vehiculo y `updateImageMarker`.
- Cadencia del estado: `statusEx` cada 10 s en la pestana de mapa (20 s en otras; LS `RefreshInterval` en s), carga completa cada 5 min, rotacion de 200 dispositivos si hay mas de 200 en linea; GPS puro cada 60 s (`refreshGpsStatus`) (detalle en doc 10, sec. 9).
- Rastro: con "Abrir", por vehiculo y ventana se acumulan en memoria los puntos distintos del anterior (`vehiclePoints[ventana][idno]`), se redibuja la polilinea y se recentra en el ultimo punto en cada refresco; con "Cerrar" se vacia el acumulado. Es solo cliente (no se consulta historico al servidor); se pierde al recargar.

### 1.5 Notas para el clon
- Estructura persistida: `{winNum:1|2|3, winVehicleData:{<indice>:[vid]}, winTitles:{<indice>:"texto"}}`, limite del cliente 2048 caracteres (si se supera muestra toast `echartsSerialData`+`longErr` pero IGUAL envia: el servidor puede truncar; el clon debe validar y no enviar). Indices 0..8; el clon puede soportar otro numero de ventanas, pero compatibilidad de datos solo con 1/4/9.
- El guardado es explicito (boton), no automatico; un unico juego de ventanas por usuario (tp 7). Al entrar, `initWinByUserData` abre automaticamente las ventanas con vehiculos.
- Limites: 500 vehiculos por ventana (`select_vehicle_max_500` "Select up to 500 vehicles"); numero de ventanas segun layout; titulo 20 car.
- Marcadores solo con GPS valido; coordenadas de dibujo `mapJingDu/mapWeiDu` ya convertidas al datum del mapa segun `toMap`; aplica `convert=1` en las consultas de GPS.
- Rendimiento: 9 mapas con cluster y hasta 4500 marcadores; el refresco recrea el objeto marcador de cada vehiculo en cada ciclo de 10 s (considerar actualizacion diferencial). El rastro crece sin limite (riesgo de memoria en sesiones largas).
- Dependencias: arbol de vehiculos compartido (`CompanyVehicleTree`), `VehicleStatusRefresh`, geocodificacion lazy solo para el vehiculo seleccionado.
- Casos borde: vehiculo eliminado/desautorizado tras guardar (se descarta silenciosamente), vehiculo sin GPS (no pinta), usuario sin vehiculos, cambio de pestana (el modulo sigue activo en memoria), pantalla completa/flotante simultaneas.

---
## 2. Trayectoria multi-vehiculo (`MultiTrack`)

**Propósito**: consultar el recorrido historico de hasta 16 vehiculos en un rango (max 7 dias) y verlos en ventanas de mapa simultaneas, con filtro por distancia recorrida.

### 2.1 Elementos UI
Barra superior (`#multi_track_toolbar`):
| Control | Etiqueta ES | Detalle |
|---|---|---|
| Fecha inicio | "Starting time" (`beginTime`, en ingles) | input fecha-hora `yyyy-MM-dd HH:mm:ss`; por defecto hoy 00:00:00 (`dateCurDateBeginString`). |
| Fecha fin | "Finalizo" (`endtime`) | por defecto hoy 23:59:59 (`dateCurDateEndString`). |
| Seleccionar vehiculos | "Sel Vehiculo" (`selectVehicleTitle`), solo lectura | abre `CompanyVehicleTree` (seleccion multiple); muestra la placa si es una o "Seleccionado: N" (`isSelected`). Maximo 16: si se pasan, toast "Too many vehicles selected, intercept the first 16 impressions!" y recorta a los 16 primeros. |
| Consulta | "Consulta" (`query`, boton primario) | valida y lanza la cola. Durante la consulta el boton se desactiva y muestra `n/total` con spinner. |
| Parar | "Parar" (`stop`) | solo efectivo mientras hay cola o consulta sin terminar; detiene, pinta lo ya cargado y limpia la cola. |
| Filtro de distancia | etiqueta "Distancia" + "Filtrado de alcance" (`licheng`+`taxi_order_select_vehicle_range`), multiseleccion con "TODOS" | rangos dinamicos segun la mayor distancia hallada: `0~10`, `10~50`, `50~100`, `100~300`, `300~500`, `500~1000`, `>1000` + unidad (`getMileageUnit()`: km/milla segun `velocityType`), con contador entre parentesis; solo se listan rangos con al menos un vehiculo. Al elegir oculta las ventanas fuera del rango (`multi-track-win-item-hide`). |
Validaciones: sin vehiculos => aviso "Seleccione terminal" (`selectPoliceFirst`); inicio > fin => "El tiempo de inicio no sera mayor que el tiempo de finalizacion!" (`errQueryTimeRange`); rango > 7 dias => alert "Tiempo de Busquedad no mas de 7 Dias!" (`report_timeRangOver7Day`).
Ventanas (16 posibles `multi_track_win_item_0..15`): se muestran tantas como vehiculos; tamano por cantidad: 1 => 100%x100%; 2 => 50%x100%; 3 => 33,3%x100%; 4 => 25%x100%; 5-16 => calc(25%)x calc(50%) (4 columnas, filas por desbordamiento). Cabecera: titulo = nombre del vehiculo (`getNameLinesOperation()`; policia: abreviatura) y, al terminar, `nombre - <distancia> <unidad>`; iconos: **Maximizar** (`bi-aspect-ratio`, tooltip "Maximizar" `window_maximize`) abre la reproduccion completa en la capa bajo index con los mismos parametros (`IndexPage.openInitPlayBack`), **Mejor vista** (`bi-eye`), **Cerrar** (`bi-x-lg`; quita la ventana y el vehiculo de la seleccion y actualiza el input).
Mapa por ventana (`TtxMapGL`, `autoConverterPoint:true`, sin barra ni buscador): polilinea con los puntos validos (`geocoderLng/Lat`), marcador inicio "Iniciar" (`track_qiDian`, `/808gps/ttxmap/google/image/qidian.gif`, verde `#009900`) y fin "Fin" (`track_zhongDian`, `zhongdian.gif`, rojo `#FF0000`).

### 2.2 Endpoints
La consulta reutiliza el reproductor global `rootElement.trackPlayer` (clase `trackPlayback`, el mismo de Reproduccion historica), una consulta a la vez (cola; espera a `queryFinished` entre vehiculos, reintento cada 500 ms mientras otro proceso ocupa el reproductor).
| Metodo | URL | Parametros | Respuesta/uso |
|---|---|---|---|
| POST (`$.myajax.jsonPostEx`, form `json=`) | `/report/StandardTrackAction_query.action?pageRecords=500&currentPage=<n>&lbShowInvalid=false&cacheKey=<k>&closeParse=1` | cuerpo (lista name/value): `vehiIdno` = **`vehicle.vid`** (id numerico, aunque el nombre diga Idno), `devIdno` = id del dispositivo GPS del vehiculo (`getGpsDevice().idno`), `begintime`, `endtime` (`yyyy-MM-dd HH:mm:ss`), `parkTime` 0, `distance` 0, `trackType` 1, `toMap` (datum), `requestType` 2 | `infos[]` por punto (dev `id`, `gpsTime`, `mliCheng` (metros), lat/lng, `isGpsValid`, `geocoderLng/Lat`...), `pagination.currentPage`, `cacheKey` (se reenvia en la siguiente pagina). Se pagina de 500 en 500 hasta agotar; `totalTrackLiCheng` lo acumula el reproductor (filtra saltos imposibles: `mliCheng/segundos*36 >= 1600` se considera dato invalido). |
| iframe | `/808gps/TrackManagement/Track.html?type=1` | `searchTrackByParams({vehicleId, vehicleIdno, title, startTime, endTime})` | reproduccion detallada (doc de Reproduccion). Antes se llama `mapMarkManager.getMapmarkers()`. |
Sin otras llamadas. Datos de vehiculos desde memoria.

### 2.3 Permisos
Privilegio de menu `32` (real: presente; entrada `multi_track`, con skin 4/5 bajo "Reproduccion historica"). Acceso al historico en el servidor depende de la autorizacion del vehiculo.

### 2.4 Tiempo real / polling
No hay tiempo real. Proceso de carga en cola: por cada vehiculo se llama `trackPlayer.queryTrack()` y se hace sondeo `setTimeout` (500 ms) de `queryFinished`; tras cada vehiculo se dibuja (`showTrackLineToMap`) y se recalcula el filtro de distancia; el boton muestra progreso `hechos/total`.

### 2.5 Notas para el clon
- Es N consultas secuenciales a `StandardTrackAction_query` (500 puntos/pagina): 16 vehiculos x 7 dias pueden ser miles de paginas; el clon debe permitir paralelismo acotado, cancelacion real (abort XHR) y compresion/decimacion de puntos.
- Parametro enganoso: `vehiIdno` lleva el `vid` numerico. La placa (`idno`) solo se usa para nombres. Verificar contra la API de Reproduccion antes de reutilizar.
- La distancia usa el odometro del dispositivo (`mliCheng`, con coeficiente por vehiculo `mileCoefficient`) o el calculo por GPS segun `IndexGlobalData.gpsTotalMile` (cookie `gpsTotalMile==1`); mostrar unidad segun `velocityType`.
- Puntos invalidos (`isGpsValid=false`) se omiten del trazado; `lbShowInvalid=false`.
- Casos borde: vehiculo sin dispositivo GPS (`getGpsDevice()` nulo rompe: validar), sin datos en el rango (ventana vacia con distancia 0), parar a mitad (los ya cargados se muestran), cerrar una ventana durante la carga, rango exacto de 7 dias, zona horaria (horas del servidor; el navegador solo da el valor por defecto).
- Estado global compartido: usa el mismo `trackPlayer` que la pestana Reproduccion historica; el clon debe aislar estados.

---
## 3. Distribucion en tiempo real de vehiculos (`RealTimeDistribution`)

**Propósito**: mapa de coropletas (echarts) con el numero de vehiculos EN LINEA por provincia / ciudad / distrito de China, con drill-down.
Relevancia para el clon (Colombia): **nula en la practica**: depende de poligonos y GeoJSON de China (`/geo/<codigo>.json`, `/808gps/bigScreen/operateScreen/map/data-china.json`) y de nombres de provincias en chino; el tooltip esta cableado en chino (`实时车辆：`). En la captura real el privilegio 34 existe pero la entrada esta oculta por `shieldMenu`. Se documenta para completitud.

### 3.1 Elementos UI
| Elemento | Etiqueta | Detalle |
|---|---|---|
| Selector de provincia | por defecto "China (Predeterminado)" (`china`+`defaultValue`) | lista: China (100000) + provincias nivel 1. Persistido en LS `vehicle_distribution_province_code` (default `100000`). |
| Selector de ciudad | por defecto "Todos" (`allEx`) | ciudades hijas (`parentId`) de la provincia; vacio para Beijing 110000, Tianjin 120000, Shanghai 310000, Taiwan 710000, Macao 820000, Hong Kong 810000. LS `vehicle_distribution_city_code` (default `0`). |
| Boton | "Trasladar" (`switching`) | aplica la seleccion: Taiwan => alert "No map display for this area"; si ciudad = 0 carga provincia (`/geo/<prov>.json`, China usa `data-china.json`), si no la ciudad (`/geo/<ciudad>.json`). Persiste ambos codigos en LS. |
| Mapa echarts | - | coropletas con leyenda por tramos: 0~100, 101~200, 201~300, 301~400, 401~500, "500以上" (colores `#d2e5fa`,`#b1d1f6`,`#8db7f4`,`#6a9af0`,`#3b79ea`,`#33519e`); tooltip `<nombre><br>实时车辆：<valor>`. |
| Interaccion | clic (con retardo anti-doble clic) en una provincia baja un nivel (mapIndex 1 China -> 2 provincia -> 3 ciudad/distrito) y sincroniza los selectores; doble clic vuelve a China; areas sin mapa => alert `No_map_display_for_this_area`. |
Barra reutiliza el contenedor `vehicle_distribution-toolbar` y ventana `vehicle_distribution_win`; redimensiona el chart en `window.resize`.

### 3.2 Endpoints
| Metodo | URL | Respuesta/uso |
|---|---|---|
| GET (`$.myajax.get`) | `/StandardLoginAction_queryAllAreaEx.action` | `{result:0, markers:[{id, nm, anm, pid, lng:"x,x,x", lat:"y,y,y"}]}`: poligonos de TODAS las regiones administrativas. **Medido en vivo: ~145 MB** (se descarga entera al abrir el modulo; bloquea la UI con spinner). `fillMapMarker` construye `latlng` ("lat,lng;lat,lng") por region. |
| GET | `/geo/<codigo>.json`, `/808gps/bigScreen/operateScreen/map/data-china.json` | GeoJSON echarts. |
| (memoria) | `vehicleManager.getAllVehicle()` | contabiliza vehiculos `isOnline() && isValidGps()` con `getLastLngLat()` valido (no `''`, `0.0`, `0.000000`). |
Conteo en cliente (`parseArea.judgeExistsProvince|City|Area`, punto-en-poligono) segun `mapIndex`; en nivel 2 filtra por ciudades de la provincia; el resultado es `{name, value}` para echarts. Hay un arreglo `allData` con valores `Math.random()*100` que se calcula y no se usa (codigo muerto).

### 3.3 Permisos
Privilegio de menu `34`; en la captura real la entrada no aparece (oculta por `shieldMenu`).

### 3.4 Tiempo real
`ChartTimer = setTimeout(loadData, 60000)`: recomputa los conteos cada 60 s a partir del estado ya refrescado por `VehicleStatusRefresh` (no pide al servidor). Se cancela al cambiar de mapa.

### 3.5 Notas para el clon
- Para Colombia, sustituir por un mapa propio (departamentos/municipios) o prescindir. Si se mantiene, resolver la geocodificacion por region en servidor (no descargar 145 MB).
- Dependencias: echarts 5.3.2, echarts-gl, `parseArea`, `country.js`, LS de seleccion, `vehicleManager` completo.

---
## 4. Dependencias comunes de los tres modulos
| Dependencia | Uso |
|---|---|
| `vehicleManager` (`getVehicle(idno)`, `getAllVehicle`, `getAllVehiTeam`, `getAllVehicleById`, `getNameLinesOperation`, `gpsParseTrackStatus()`) | modelo de vehiculos/dispositivos en memoria, alimentado por `getUserVehicleExForIndex` y `statusEx` (doc 10, 4.4/9). `gpsParseTrackStatus()` devuelve `{isGpsValid, mapJingDu/mapWeiDu, geocoderLng/Lat, huangXiang(rumbo), image(icono de estado), position, statusString(HTML)}`. |
| `CompanyVehicleTree` | seleccion de vehiculos (ver doc 10, 13.2). |
| `TtxMapGL` | mapa propio (WebGL/canvas) con `addImageMarker`, `updateImageMarker`, `setTrackLineData`, cluster, `fitExtent`; `mapType = getMapType()`. |
| `FlexPanelUtil` | controles de barra (fecha, select, botones). |
| `GpsToAddress` | geocodificacion lazy y cache. |
| `trackPlayer` | reproductor global (solo multi-track). |

## Huecos/riesgos
- `StandardUserAction_saveParamInfos.action`: es escritura; no se probo ni se vio respuesta real. Se infiere `result==0`/otro por el cliente y almacenamiento como parametro tipo 7 por la captura de `groupMonitorData`.
- `StandardTrackAction_query.action`: estructura de `infos` inferida de `trackplay.js` (compartido con Reproduccion); no se ejecuto consulta (requiere sesion web y es dato real de dispositivos).
- Formas exactas de `getUserVehicleExForIndex` y `statusEx` no verificadas en vivo (la sesion de la API no sirve para acciones `StandardLoginAction_*` web).
- Codigo de `TtxMapGL`, `vehicleManager`, `parseArea` y `FlexPanelUtil` no analizado aqui (fuera de alcance); comportamiento de cluster y estilos de marcador solo por las opciones pasadas.
- Pestana de distribucion: no se ejecuto (descarga de ~145 MB); el calculo y colores salen del codigo.
- Textos ES: varias etiquetas de estos modulos no estan traducidas en `lang_es.js` (aparecen en ingles: "Window", "Trajectory tracking", "One/Four/Nine windows", "Top", "Unpin", "Save Ok", "Starting time").
