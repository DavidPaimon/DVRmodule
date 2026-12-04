# 12 - LocationManagement (parte 1): mapa, árbol de vehículos, tabla de estados, burbuja, panel de info

Fuente: `.analysis/mirror/808gps/LocationManagement/Location.html` + `js/{location_ztree,monitorTreeMenu_ztree,monitorStatus_cheetah_new,monitorMapTip,monitorpaneinfo,monitorLine,monitorHWCLine,monitorRealtimeTrack,monitorStatusCol,monitorTableCustomize,Move,faceDialogSetting,talkRequestProcess,DispatchOpreate*,governmentVehicleAlarm,taskVehicleAlarm,monitorSafetyAlarm,monitorControlAlarm}.js`, compartidos que dan forma a los datos (`js/{vehicleManager,vehicleDevice,standardStatus,vehicleTeamTree_ztree,userRole,myajax,mapConfig,public}.js`, `index/common/vehicle-status-refresh.js`, `index/pages/location-delay.js`) y motores de mapa (`ttxmap/*`, `js/ttxmap/ttxmap2.0.{html,js}`, `tilesMapUntil/js/map-google.js`). Menú: `weizhi` = `LocationManagement/Location`, `privi=25` (00-menu-servidor.txt). Etiquetas ES de `.analysis/lang_es.js`; `[en]` = la clave no existe en ES y se usó el texto inglés (`lang_en.js`); `(sin texto)` = clave en ninguno de los dos.

Alcance excluido (otro análisis): alarmas (`monitorAlarm*`, `alarmHandle`, `InspectAlarm`, `riskLevel`, popups de alarma), video/comandos (`monitorMedia`, `captureImage`, `dispatchToolNew`, `deviceParamConfig*`, `monitorChemical`, `ttxvideo/*`). Aquí solo se listan los puntos de contacto.

---------------------------------------------------------------------

## 0. Arquitectura (lo que el clon debe replicar)

| Capa | Hecho verificado |
|---|---|
| Marco | `Location.html` corre dentro de `index.html` (`rootElement = _getRootFrameElement()`). TODO el estado vive en el padre: `vehicleManager`, `myUserRole`, `lang`, `mapConfig`, `LS` (localStorage), `VehicleStatusRefresh`, `mapMarkManager`. La página nunca pide su propia lista de vehículos; la hereda. |
| Mapa | iframe `#frameMap` -> `../ttxmap/ttxmap.html?showNav=1&isWeiZhi=1&showMapDrawTool=true&isMapv=1&rectSearch=1&150613` (+`&showEsmap=1` estilo policía, `&isPolice=1`). Variantes: `ttxmap/esmap/esmap.html` (mapType 19) y `ttxmap/bnmap/bnmap.html` (20). El HTML real de `ttxmap.html` NO está en el espejo (es una página 404 de 488 B); el equivalente funcional está en `js/ttxmap/ttxmap2.0.html` + `ttxmap2.0.js` (motor **maptalks** `TtxMapGL`) y el glue `ttxmap/ttxmap-new.js`. El padre habla con el mapa vía `TtxMap` (`ttxmap/ttxmapapi.js`, fachada que llama funciones del `contentWindow`). |
| Video | iframes `#framePreview` (`ttxvideo-h5.html?ttx=1&isVideoPlay=1&reconnect=1&portrait=0|1`) y `#framePreviewPoll` (`...&videoPoll=1&cancelVideoClose=1&reconnect=1`), carga diferida por `LocationDelay`. Fuera de alcance. |
| Líneas | iframe `#frameLine` -> `../ttxline/ttxline.html` (solo rol de líneas de bus). |
| Alarma rápida | `#alarmHandlePanel` -> `fastAlarmHandle.html`, cargado 3 s después (`LocationDelay.initLazy`). Fuera de alcance. |
| Datos | Dos canales HTTP: (a) `*.action` en el mismo origen (POST `json=<JSON>` por `$.myajax.jsonGet/jsonPost`; ojo: `jsonGet` TAMBIÉN es POST y codifica `encodeURIComponent(JSON.stringify(p))`, `jsonPost` manda `JSON.stringify(p)` sin codificar); (b) servidores C++ por `ip:puerto/<cparam>` (`$.myajax.getC/postC`, timeout 60 s) cuyo `ip/puerto` salen de `StandardLoginAction_getGateStoServer.action`. Cabeceras: `csrfToken` y `jsessionId` (`$.myajax.init`, `cache:false`). En HTTPS el puerto se antepone con `1` (`8080`->`18080`) salvo mapa `httpsMapHttpPortParamsMap`. |
| Errores | `json.result==0` = OK. `result` 2 o 111002 ("Sesión no existe", clave `errLogin_Session`) => `toLoginPage()` (con guarda por `isCountdownLoginOut`). `cmsserver==1` => mensaje desde `getServerErrorMessage(result)`; si no, `showErrorMessage(result,resultTip)`. Timeout (`textStatus=='timeout'`) => `showDialogErrorMessage(3)`. |
| Tiempo real | SIN WebSocket en todo el alcance. Todo es polling HTTP (sec. 9). |
| Cifrado | No se observó AES en este alcance (solo en login/API y `public.js`). No hay respuestas cifradas en las llamadas de Location. |

Roles de estilo: `isPoliceStyle` (V9 "policía", tema oscuro, `$('.CMSV6').hide()`) vs V6 (clase `.CMSV6`, `$('.CMSV9').hide()`). Un clon para flota normal = rama V6; lo V9/policía se anota pero es opcional.

---------------------------------------------------------------------

## 1. Location.html: estructura y layout

**Propósito**: consola de monitoreo en vivo: árbol de vehículos a la izquierda, mapa (o video) a la derecha, panel de eventos/estados abajo y barra de resumen al pie.

### Elementos UI (de arriba abajo, izquierda a derecha)

| Zona | Selector / id | Contenido | Notas |
|---|---|---|---|
| Columna izquierda | `.pro_list` (+`.slider_btn` colapsar) | ancho persistido en `LS lastProListWidth`; redimensionable con `Tdrag`; colapsado = 10 px (`TdragResizeHeight`) | `dispTips` (rojo) para avisos |
| Filtros | `#filter_vehicle_contain` | 3 desplegables (sec. 2.2) | se quitan en rol policía (tipo y dispositivo) |
| Barra del árbol | `.dh` | `.pz` (icono lista), buscador `#searchTeam`, engranaje `#system_config`, leyenda `.icon_tips` (oculta) | |
| Árbol | `#vehicle_tree.ztree` | empresas > flotas > vehículos > canales | sec. 2 |
| Colaboración | `#dispatch_group` (`#dispatch_tree`, `#searchMember`, `#group_tool`) | árbol de grupo de despacho (solo rol despachador/policía) | `dispatchToolNew.js` fuera de alcance |
| Panel de estado | `#tab_state` (jQuery UI tabs) | 4 pestañas `#state_0..3`: Estado / PTZ / Color / Voz + botón plegar `.icon_state_box` | sec. 5 |
| Resumen V9 | `#v9_online_vehicle_total`, `#v9_vehicle_total`, `#v9_online_vehicle_rate` | solo estilo policía | |
| Área principal | `.d_main` | contiene tabla de eventos, mapa, video, líneas | alto = ventana - 21 px (`#gps-storage`) |
| Panel inferior (eventos) | `#dragTable.map_action` | cabecera `ul.map_tab` + `.gps_box` con una tabla por pestaña; altura mín 46, media 239 px, máx = alto de ventana; asas `icon_liebiaozhankai/shouqi`; iconos `min_s` (ventana/"windowing", bi-files) y `min_big` (maximizar, bi-app) | sec. 3.1 |
| Mapa | `.dm_map` > `#frameMap` | alto = `_height - mapActionHeight`; ancho = ventana - ancho del árbol (solo se fuerza si >960) | |
| Riesgo | `.dm_risk_level#dm_risk_level_container` | ficha de nivel de riesgo (solo si `isEnableRole(35)`) | fuera de alcance |
| Conmutador de modo | `#show_page_vedio` (Modo de video), `#show_page_gps` (Modo de mapa), `#show_page_videoPoll` (Encuesta de video) | `currentPage` = `shipin` / `weizhi` / `shipin_poll`; se guarda en cookie vía `rootElement.setCookiePage` | cada botón se oculta sin permiso (sec. 8) |
| Pie | `#gps-storage` (21 px) | contadores (sec. 3.3) + `#ttx_version` + `#handleBtn` ("Habilitar control de alarma rápida", solo policía) | |
| Barra segura | `#safety-bar` (escudo con contador de alarmas activas) | solo `isSafetyMonitor()` | alarmas: fuera de alcance |
| Diálogos | `#vehicle_search` (búsqueda avanzada), `#v9_settings` (centro de ajustes V9), `#alarm_*`, `#settingHandle*` | | |
| Aviso IE | `.ie-tip` si IE7-9: oculta `.main` y sugiere Firefox/Chrome (+QQ/Sogou/360/UC/Opera en zh) | no replicar |

Pestañas del panel inferior (`ul.map_tab`, etiqueta ES) y visibilidad:

| id | Etiqueta ES (clave) | Visible | Tabla |
|---|---|---|---|
| `gps-line` | Linea (`monitor_lineMonitor`) | `isManageLine()` o `isSanitationTruck()` | `#gpsLineTable` |
| `gps-stationReport` | Reporte de Estacion (`monitor_stationReport`) | `isManageLine()` | `#stationReportTable` |
| `gps-monitor` | Monitor GPS (`monitor_gpsMonitor`) | por defecto activa (no policía) | `#gpsMonitorTable` (cheetah-grid) |
| `gps-people` | Supervisión de personal (`policeVideoManage`) | policía / `isPoliceOperation()` | `#gpsPeopleTable` |
| `gps-alarm` (`.CMSV9`) | Info de Alarma (`monitor_alarmInfo`) | solo V9 | `#alarmTable` |
| `gps-safety-alarm` `.CMSV6` | Alarma segura (`safeAlarmLabel`) | V6 | `#safety_alarmTable` |
| `gps-speed-alarm` | Alarma de exceso de velocidad (`alarm_name_11`) | V6 | `#speed_alarmTable` |
| `gps-fatigue-alarm` | Conducir por fatiga (`alarm_name_49`) | V6 | `#fatigue_alarmTable` |
| `gps-displacement-alarm` | Desplazamiento / Madrugada (`displacement_alarm_label`) | V6 | `#displacement_alarmTable` |
| `gps-fence-alarm` | Valla del mapa (`mapFence`) | V6 | `#fence_alarmTable` |
| `gps-ohter-alarm` | Otra alarma (`alarm_type_other`) | V6 | `#ohter_alarmTable` |
| `gps-driver-alarm` | Relojes del conductor (`driver_clock`) | V6 | `#driver_alarmTable` |
| `gps-mediaFiles` | Archivos Media (`monitor_mediaFiles`) | oculta por defecto (se activa con media) | `#mediaFilesTable` |
| `gps-inspect` | Inspeccionar lista (`inspectList`) | `isGovernmentHandle() && !isVehiLogin()` | `#inspectEventTable` |
| `gps-government` | Plataforma de supervisión superior (`manage_my_government`) | idem | `#governmentEventTable` |
| `gps-system` | Eventos del Sistema (`monitor_systemEvent`) | siempre | `#serverEventTable` |
| `gps-taskReport` | Informe de tareas (`task_submit`) | `isZSYRoadList()` | `#taskReportEventTable` |
| `gps-dispatchReport`, `gps-dispatchMedia` | (sin texto fijo) | despachador | `#dispatchReportEventTable`, `#dispatchMediaEventTable` |

Iconos a la derecha de las pestañas (`li#gps-export`), todos `display:none` salvo los que habilite permiso:
`icon_open_alarm_comapny` (Company Alarm Filtering [en]) · `icon_open_alarm_Shield` (Escudo de alarma del vehículo) · `icon_map_pop_item` (Configuración del mapa emergente) · `icon_company_status` (Estado de la empresa logística) · `icon_alarm_dialog` (Abrir ventana emergente de alarma) · `icon_alarm_linkage` (Configuracion Enlace de Alarmas) · `icon_alarm_mask` (Configuracion Escudo de Alarma) · `icon_alarm_mask_safety` (Blindaje de alarma de seguridad activa) · `icon-ttx-duijiang` (Solicitud de conversación). Cada uno abre un diálogo `LocationManagement/*.html` (no espejado, ver Huecos).

### Layout / responsive (para el clon)
- Alturas fijas de referencia (`domHeight`): mapBtn 38, mapTab 35, alarm-button 29, tdrag-resize 10, MapAction min 46 / medio 239, GStorage 21, ancho mínimo de video 720 px. `setPanelWidth()` recalcula en `window.resize` (y a 1 s/2 s) y compensa `document.body.style.zoom`.
- Interacción pesada de escritorio: arrastrar divisores, ventanas flotantes `Tdrag`, menú contextual por clic derecho (`disableSysRight('body',true)` bloquea el contextual del navegador). El clon necesita equivalente táctil: el original no tiene vista móvil.
- Si `isEnableBaFang()` se ocultan `#tab_state` y `#dragTable` (alto 0).

---------------------------------------------------------------------

## 2. Árbol de vehículos (`location_ztree.js` + `vehicleTeamTree_ztree.js` + `monitorTreeMenu_ztree.js`)

**Propósito**: seleccionar qué vehículos se monitorean (casilla = añadir a mapa y tabla), ver su estado, y operar por menú contextual.

### 2.1 Carga y estructura
1. `loadVehiTree()` espera `rootElement.isLoadVehiList && isLoadPermitVehiGroupList` (sondea cada 50 ms). Datos = `vehicleManager` (sec. 8: respuesta de `StandardLoginAction_getUserVehicleExForIndex.action`).
2. Nodos (zTree con checkbox): raíz "Centro de monitoreo" (`policeManage`) con contador `(en línea/total)`; equipos `team` con id `*_<teamId>` (prefijo `*_`), nivel 1 empresa (icono `group.png`), 2 flota (`team.gif`), 3 línea de bus (`busline.png`); grupo temporal `*_-2` ("Attention [en]", `temporary_grouping`, siempre primero; oculto si no hay vehículos seguidos); vehículo = nodo hoja con `id=selfId=idno` (placa), `vid`, `isVehicle`, `isParent` solo si tiene canales; los canales cuelgan perezosamente (`loadVehicleChannel` al abrir; id `#_<chn>_<idno>`).
3. Nombre del vehículo = `getName()` (placa) o `selfNumbered` (o abreviatura si `LS EnableShowVehicleAbbreviation=='1'`) + `"  "+linesOperation` (si `enableShowLinesOperation`) + texto de estado `[...]` (sec. 4.3). Policía: abreviatura.
4. Orden: por nombre (alfabético case-insensitive; chino al final); equipos con `actName` por ese campo en Shanghai Linjia; con `EnableOpenVehiSort` se reordenan los hijos de la flota abierta: en línea primero, luego offline, cada grupo por `getVehicleIcon().image` (`reflashTeamTreeRun`, cola de 300 ms, solo nodos visibles).
5. Contador por equipo: `Nombre  (en línea/total)`; con filtro activo cuenta solo visibles (`refreshCompanyCount`). Se recalcula con scroll (debounce 300 ms) y en cada refresco de estado.
6. Optimización de render: `setNodeIsVisible()` calcula qué nodos están en pantalla (`isOnScreen`); solo esos actualizan icono/estado (`needReflashStatusVehicle`). El resto se actualiza al hacer scroll. Un clon con lista virtualizada debe conservar la idea: no repintar 900 nodos cada 10 s.
7. Alto: `#vehicle_tree` = `.pro_list` - 300 (+9) px; doble clic en un equipo expande/colapsa (`ztreeDblClickExpand` desactiva el doble clic sobre vehículos).

### 2.2 Filtros (3 desplegables, `reloadThreeByFilter(type,value)`)
| Control | Valores (id -> etiqueta ES) | Lógica |
|---|---|---|
| `#vehicleStatusSelect` (tipo 1, `filterStatus`) | 0 Todos los estados · 7 Conduciendo (no policía) · 1 En Linea · 3 Fuera de Linea · 2 Alarma (`Alarm`) · 4 Parqueo Ignicion On (policía: Statico) · 5 Vehicle Parqueado (no policía) · 6 No dirigido · 8 Camión pesado (no policía) | `isMatchVehicle` (sec. 4.4) |
| `#vehicleTypeSelect` (tipo 2, `filterVehicleType`) | -1 Todos los tipos + `getVehicleTypes()`: 0 (no), 1 Mercancías peligrosas, 2 Pasajeros ordinario, 3 Pasajeros rural, 14 Coche de línea, 12 Turismo chárter, 13 Chárter urbano, 20 (`car_class_type4`), 4 Taxi, 18 Ride-hailing, 5 Carga, 6 Escombros, 7 Saneamiento, 8 Concreto, 9 Excavadora, 11 Construcción, 15 Bus, 16 Particular, 17 Bus escolar, 19 Barco, 21 Pasajeros a pedido | `vehicle.vehicleType == filtro` |
| `#vehicleDeviceTypeSelect` (tipo 3) | -1 TODOS Dispositivos · 7 Dispositivo de video · 5 Positioning device [en] · -2 Seguridad activa (`isSafeTyVehi()`) | dispositivo con `isVideoDevice()` / `isGpsDevice()` |
Al cambiar filtro: se oculta/muestra nodo por nodo (`hideNodes/showNodes`), se conserva la selección (`selectCheckedVehicle` -> `refreshSelectVehiTree`), se recalculan contadores y se reinicia el panel inferior. Un nodo oculto por filtro que está en el mapa se mantiene marcado (`checkedNodeAutoChkboxType`).
Leyenda `.icon_tips` (6 items, ocultos): En Linea, Alarma, Fuera de Linea, Parqueo Ignicion On, Vehicle Parqueado, No dirigido (clases `onlineMark/alarmMark/offlineMark/parkingMark/parkedMark/invalidMark`).

### 2.3 Búsqueda
- **Autocompletar** `#vehiIdnoOnTree` (placeholder "Por favor ingrese un nombre o número"; `input` con debounce 200 ms -> `searchVehicle(texto, 'searchTeam', 1)`): lista `#so_tree_vehiList` máx ~100 resultados (corte `index>100`), `>7` filas => alto 200 px. Coincide (case-insensitive, `indexOf`) con: nombre del equipo (empresa/flota/línea con icono por nivel), `selfNumbered`/placa (policía: abreviatura), `idno` de cada dispositivo, SIM de cada dispositivo, nombre del conductor. Texto >18 caracteres se corta con "..." y `title`. Solo nodos visibles (no ocultos por filtro). Clic en resultado => `selectTeamVehiSearch(id)` (abre ramas, selecciona y, si `isCheckedBySearch`, marca).
- **Búsqueda avanzada** (icono lupa `#searchTeam .fa-search`): diálogo `#vehicle_search` arrastrable (800 px, centrado, top 120). Campos: Placa (`search_vehiIdno`), Empresa/Flota (`search_company`; policía: Empresa), Conductor (`search_driver`), Dispositivo/SIM (`search_device`), Tipo de vehículo (`search_vehicle_type`, oculto en policía), radio Todos / En Linea / Fuera de Linea (`online` 0/1/2), botón Buscar. Se ejecuta 100 % en cliente sobre `vehicleManager.mapVehiList`, y además respeta los filtros del árbol (`isMatchVehicle`). Resultado en layui-table paginada (por defecto `LS customize-page-size`||10; opciones 10/15/20/50/100/200/500), columnas: Indice · Placa (`selfNumbered`) · Tipo de Vehiculo · Empresa · Flota · Dispositivo(SIM) (`idno(sim)` unidos por coma) · Controlador · Estado en línea · Operador (icono check "Seleccionar"). Doble clic en fila o icono => `addVehicleByTreePlus(idno)` (selecciona en el árbol y lo agrega al mapa/tabla). Empresa/Flota/Dispositivo/Conductor muestran tooltip layui al pasar el ratón (`openLayUiMsg`).

### 2.4 Selección y eventos
| Evento | Acción |
|---|---|
| Marcar casilla de vehículo | `monitorStatus.doCheckVehi(node)` -> `addMonitorVehicle`: agrega a la cola de monitoreo (**FIFO máx 2000**; al pasar el límite expulsa el más antiguo y lo quita de mapa/tabla), registra sus `devIdno` para refresco, inserta marcador si `status.isGpsValid`, resalta fila y, si es el único, abre burbuja y centra |
| Marcar equipo/raíz | igual pero para todos los hijos (con máscara de carga; `isTop` desmarcado: quita todos) |
| Clic en vehículo | si no está marcado, se marca; si lo está: centra/selecciona en mapa (si GPS válido), enfoca fila en tabla, `freshSelectVehiGps()` (refresca solo ese vehículo con `refreshGpsStatus`), y actualiza panel de estado |
| Clic en canal | selecciona el vehículo padre (si ya está en mapa) |
| Doble clic en vehículo/canal | `doDbClickTreeVehi`: si hay permiso 621 y canales, lanza `previewVideo(idno,-1)` (o el canal); no actúa sobre dispositivos de despachador. Fuera de alcance (video) |
| Clic derecho | `rightClickHandlerOnTree` -> menú contextual por tipo de nodo (sec. 2.5); no en multipantalla |
| Abrir/cerrar equipo | refresca orden y contadores del equipo |
| Clic en fila de tabla de estados | `selectVehicle(idno,true,false,true)`: sincroniza árbol y burbuja |
Con "EnableInitAllVehicle" (`LS`, default activo) y estilo policía, al cargar el mapa se marcan todos los vehículos (`selectAllVehicleToMap`).

### 2.5 Menú contextual (`monitorTreeMenu`; usa dhtmlxMenu; ids `polygon_{vehicleInfo|channel|team}_dhxWebMenuTopId`)
Se construye por permisos (`roleCls` = `myUserRole`) y se re-filtra al abrir según el dispositivo (`vehicleMenuItemShow`: 1 dispositivo vs 2 dispositivos GPS+video; en línea; capacidades del equipo). Con 2 dispositivos casi todo cuelga de submenús "Dispositivo de video" / "Dispositivo GPS". El menú es posicionado a `clientX/Y` (hacia arriba si no cabe; 26 px por ítem, 36 px en policía).

**Vehículo (primer nivel, id -> etiqueta ES [permiso])**: `preview_all_start` Vista previa de todos los videos y `preview_all_stop` Detener todos los videos [621 video] · `talkback_mic_start/stop` Talkback / Stop Talkback [623] · `monitor_mic_start/stop` Monitor / Stop Monitor [624] · `broadcast_mic_start/stop` Iniciar/Parar Transmisión [629] · `issued_info` Enviar Mensajes [656 TTS] · `image_capture` Capturar Frente [625] · `vehicle_control`/`vehicle_remote_control` Comando de control descendente [659] · `police_electronic_fence` Valla del mapa [659] · `gps_report_interval` Config Interavlo de Informe GPS [659] · `3G_count` Estadística de tráfico de red (siempre) · `3G_config` Configurar Redes [654] · `wifi_download_task` Configuración de descarga de Wi-Fi [657] · `status_info` (solo estilo policía) · `device_info` Info Dispositivo [652] · `online_upgrade`/`offline_upgrade` Dispositivo UPG / OFL UPG y `issued_file` Archivo emitido [653] · `oil_config` Configuración de aceite [658] · `muck_config` Configuración del sensor de peso · `water_config` Configuración de cálculo de escala de nivel de agua [660] · `param_config` Configuracion de Parametros y `param_config_often` Configuración de parámetros (común) [651] + variantes por fabricante/protocolo (`_sb_*` "active_peripheral", `_hlj_*`, `_cb_driver_*`, `_hb_video_needle`, `_beijing_alarm_issued`, `_code`) · `tpms_info` TPMS [659] · `wifi_application` [657] · `issued_vehicle_info` [656 + Yunnan] · `realtime_tracking` Seguimiento de ubicación en tiempo real / `realtime_tracking_close` · `set_video_resolution` Establecer resolución de video en vivo · `alarm_clear` Limpiar Alarma (policía) · `vehicle_alarm_confirm` Acknowledge Alarm [en] y bloque 808 (`Information_Setting`, `phone_book`, `phone_callback`, `Location_tracking_settings`, `data_downlink_transparent`, `Query_terminal_properties`, `Report_driver_identity_information`, `Query_terminal_audio_video_attributes`, `Download_of_driving_record_parameters`, `Multimedia_settings`, `Event_settings`, `Questions_issued`, `terminal_control`, `control_vehicle`, `Snap_command`, `Recording_Command`, `Store_multimedia_data_*`, `fence_area_settings`, `fence_line_settings`) [651/659] agrupados en "Función 808"/"función 905" · taxi (`taxi_*`, `meter_control` [2050]) · volquetas (`muckTruck_*`) · `run_stop` Informe de interrupción [900 + `isOpenRunStop`] · `service_expiration` Servicio caducado · 809 (`vehi_registration_info`, `reissue_vehi_info`, `reissue_vehi_alarm_info`, `report_vehi_position_info`; solo ES zh + `isEnable809`) · estado de uso `vehi_status_0..3` Normal / Reparar / Inhabilitar / Atrasos (+ `Set_usage_status`) · `custom_menu1..10` MENÚ PERSONALIZADO N · `add_group` ("Attention [en]") / `remove_group` ("Unfollow [en]") temporales.
**Canal**: Vista previa del flujo principal/secundario (+ detener) [621], Detener todos los videos, Capturar Frente [625], Talkback [623], Monitor [624], Grabación (`startRecording`), Config. Sensor de Movimiento (`motion_detection_configuration`).
**Equipo (empresa/flota/línea)**: Enviar Mensajes [656] (`issued_info_team`), Empresa emisora TTS (`issued_team_type`, solo admin/master y nivel 1-2), Mostrar/Esconder Linea Arriba/Abajo/Monitor de Linea (solo `isManageLine`), más `issuedTeamInformation`, `EquipmentInspection`, `StoreMultimediaDataIndex`.
**Miembro de despacho**: Push / Pop / Enviar mensaje / Details / Ver ubicación / Monitor / Dynamic group.
Casi todos los ítems abren un diálogo `LocationManagement/*.html` o `deviceSetting/*` (no espejados) o envían un comando al servidor C++; son del alcance "video/comandos". Para el clon de **solo lectura**: implementar únicamente Ver detalles, seguimiento en tiempo real (cliente), grupo temporal (preferencia de usuario) y mostrar el resto deshabilitado.

Acciones con escritura (documentadas, NO ejecutar en pruebas): `StandardVehicleAction_setUsageStatus.action?id=<vid>&status=<0..3>`; `/taxiQueryCount/addGroup?vehiId=` y `/removeGroup?vid=`; `.../2/7?DevIDNO&CtrlType=18|19&Usr&Pwd&jsession` (comando a dispositivo: limpiar alarma, etc.).

### Endpoints propios del árbol
Ninguna llamada de lectura nueva: el árbol se construye de `vehicleManager` (datos del padre). Refresco: sec. 9.

### Permisos
`isVideoSupport` 621, `isVideoSoundSupport` 622, `isTalkbackSupport` 623, `isMonitorSupport` 624, `isCaptureSupport` 625, `isVideoPTZSupport` 626, `isVideoLightsSupport` 628, `isVideoBroadcastSupport` 629, `isVideoPollSupport` 630, `isParamConfigSupport` 651, `isDevInfoSupport` 652, `isDevUpgradeSupport` 653, `is3GConfigSupport` 654, `isTTSSupport` 656, `isWifiConfigSupport`/`isWifiApplication` 657, `isOilConfigSupport` 658 (+reglas de logística), `isVehicleControlSupport`/`isGPSReportIntervalSupport`/`isTpmsSupport` 659, `isWaterConfiguration` 660, `isOpenRunStop` 900 (+bandera), `isParamConfigVehicleMedia` 224, `isPermit(2050)` taxímetro. Los privilegios llegan en `loadIndexCommData` (`user`...), consultados con `isPermit(n)` (regex sobre `privileges`).

---------------------------------------------------------------------

## 3. Tabla de estados / panel inferior (`monitorStatus_cheetah_new.js`, `monitorStatusCol.js`, `monitorTableCustomize.js`)

### 3.1 Pestaña "Monitor GPS" (`#gpsMonitorTable`, librería cheetah-grid, canvas)
Propósito: una fila por vehículo seleccionado (orden: en línea primero, luego offline; dentro, el último agregado arriba), con color de fila según estado.
- Altura de fila 35 px (cabecera 35). Fondo: cabecera `#eef2f7`, filas alternas `#ffffff`/`#fafafa`, fila marcada `#d9ebf5`, selección `#ecf5ff`; texto centrado 12 px Microsoft YaHei; color del texto = `row.color` (invalid `#BB6FDD`, offline `#808080`, resto por estado). V9: cabecera `#19317A` texto blanco.
- Clic en celda => `selectVehicle` (sincroniza árbol y mapa). `mouseup_cell` enfoca la columna `gpsTime`. Columnas no ordenables (los `sort` son vacíos).
- Se redibuja cada 1 s (`setInterval 1000`, `runUpdateVehiclePosition`: asigna `tableIndex` y `dataSource`), pero no si `!pageIsVisible`.
- Botones `#monitor_button`: **Editar columna** (`edit_column_properties`, id `editColumnProperties`, abre `monitorStatusCol.html` 250x430) y **EXP Excel** (`exportExcel`). Solo rol logística petrolera (`isZSYRoadList`): "Todos los vehículos" y "En línea" (re-filtran los seleccionados; se reevalúan cada 5 s).

**Columnas** (id -> etiqueta ES; ancho px; origen del dato). El orden de la tabla es el de esta lista; el usuario elige cuáles ver.
| id | Etiqueta ES | Ancho | Valor / condición |
|---|---|---|---|
| `GPS` (primera, botón) | Seguimiento de GPS (`track_gps_real`), texto botón "GPS" | 180 | solo `isHaveRole(7)`; abre diálogo `showTrackGps.html?vehiId=&vehiIdno=` 1200x435 "placa - Seguimiento de GPS" (últimas 100 posiciones; HTML no espejado) |
| `idno` | Placa | 100 | `abbr` (policía/autonumeración) o `idno` |
| `parentCompany` | Empresa | 100 | empresa raíz |
| `company` | Grouping [en] (`vehicle_belong_company`) | 100 | flota/grupo directo |
| `lineOperation` | Líneas en funcionamiento | 100 | solo `enableShowLinesOperation` |
| `gpsTime` | GPS Time | 150 | `YYYY-MM-DD HH:mm:ss` (primeros 19 chars de `gt`) |
| `positionRaw` | Longitude/Latitude | 400 | `lat,lng` 6 decimales |
| `position` | Position [en] | 400 | dirección geocodificada; si GPS inválido "GPS Invalido"; si aún no hay dirección muestra `lat,lng` |
| `expiration` | Servicio caducado | 200 | fecha de vencimiento |
| `roadType` | Current road type [en] | 400 | `limitRoadType` |
| `driveRecorderspeed` | Velocidad de la grabadora de unidades (KM/H) | 200 | `driveRecorderspeed/10`, convertida a unidad de usuario |
| `speed` | Velocidad (KM/H) | 120 | `velocidad(rumbo)`, p. ej. `35.00(Norte)` |
| `limitSpeed` | Valor límite de velocidad actual del vehículo (KM/H) | 120 | |
| `limitRoadSpeed` | Límite de velocidad actual en la carretera (KM/H) | 120 | |
| `alarm` | Alarm [en] | 200 | `gpsAlarm,videoAlarm,someAlarm` unidos por coma (alarmas de estado del dispositivo, no eventos) |
| `normal` | Estado | 200 | `gpsStatus` (red 3G/4G/5G/WiFi, ACC, "No dirigido", "Conduciendo", Estático/Parqueo + duración, etc.) |
| `liCheng` | Distancia (km) | 100 | `liCheng/1000` km |
| `todayLichengStr` | Kilometraje hoy (km) | 100 | `bsdAlarmL1/10` si el protocolo lo trae |
| `rwType`,`rwJingdu` | Mission type [en], task_progress | 100 | solo logística petrolera |
| `other` | Otra Info | 200 | `videoStatus,someStatus` |
| `driver` | DriverInfo | 200 | |
| `driverSwipeTimeStr` | Tiempo de deslizamiento del controlador | 200 | |
| `driverOperTime` | Tiempo de funcionamiento del controlador | 200 | `gps - driSw` |
| `forwardOrReverse` | Estado inverso hacia adelante | 200 | |
| `emptyOrHeavy` | Estado pesado vacío | 200 | |
| `emptyOrHeavyLoad` | Estado de recarga vacío | 200 | |
Unidades: velocidad por `velocityType` del usuario (0 km/h, 1 mi/h = v/1.609344, 2 nudos = v/1.852; 2 decimales); kilometraje igual.

**Personalización de columnas** (`monitorTableCustomize`, tableId `gpsMonitorTable` y `map_pop_item`): la preferencia del usuario se guarda en servidor: lectura al cargar `POST /user/table/customize/list` (JSON vacío; respuesta `{result:0, infos:[{tableId, fileds:",id1,id2,"}]}`); guardado `POST /user/table/customize/merge` form `tableId=<id>&fields=,id1,id2,` (el diálogo exige >=1 columna: "Choose at least one [en]"; éxito "Guardado Exitosamente!"). Sin registro => todas visibles salvo las marcadas `hide`.

**Exportar Excel** (cliente, SheetJS `xlsx.core`): cabeceras = captions visibles (sin la columna GPS); `position` se re-geocodifica fila a fila con `ttxMap.getGeoAddress` (si falla: "GPS Invalido"); `speed`=speedDirection, `liCheng`=liChengNum, `todayLichengStr`=todayLichengNum, `roadType`=limitRoadType, `idno`=abbr si existe. Sin datos: "No hay data, No puedes exportar el reporte!". No hay endpoint de exportación.

### 3.2 Pestaña "Supervisión de personal" (policía)
`#gpsPeopleTable`, misma mecánica con `initPeopleTable` (columnas de personal; batería = `driveRecorderspeed` 1-100 %). Solo estilo policía.

### 3.3 Barra inferior `#gps-storage` (se recalcula en cada refresco de estado, `initVehicleNewStatusCount`)
| Clase | Etiqueta ES | Cálculo (sobre TODOS los vehículos de `mapVehiList`, no solo los seleccionados) |
|---|---|---|
| `storage-alarm` | Alarma de Almacenamiento: | en línea con alarma de disco/almacenamiento y no persona |
| `storage-online` | En linea: | `isOnline()` |
| `vehicle-run` | Conduciendo: | en línea, GPS y estado válidos y `speed>0` |
| `vehicle-alarm` | Alarm [en]: | en línea y (`isAlarm()` o servicio vencido) |
| `vehicle-idle` | Parqueo Ignicion On: | en línea, válido, quieto con ACC encendido |
| `vehicle-park` | Vehicle Parqueado: | en línea, válido, quieto con ACC apagado |
| `vehicle-unvalid` | No dirigido: | en línea y GPS inválido |
| `storage-damage` | Recuento de Daños: | offline con último GPS hace >= `damageTime` h (cookie `damageTime` 24-240 h, default 72; 168 en logística petrolera) |
| `storage-all` | Total: | `mapVehiList.size()` |
| `storage-onlinerates` | Tasa En Linea: | `online/total*100` 2 decimales + `%` |
| `storage-damagerates` | Tasa de Daños: | `damage/total*100` |
En policía se ocultan alarm/run/idle/park/unvalid/damage.

### 3.4 Tiempo real
Ver sec. 9. La tabla se alimenta de `monitorStatus.flashVehicleStatus(status[])` (callback registrado en `VehicleStatusRefresh` con clave `monitorStatus`).

### Permisos
Ocultar pestañas/iconos por `myUserRole` (sec. 8). Columna GPS: `isHaveRole(7)` (bit de `alarmParam_`).

---------------------------------------------------------------------

## 4. Modelo de estado del vehículo (reglas que el clon debe reproducir)

Fuente: `standardStatus.js`, `vehicleDevice.js`. Un **vehículo** tiene 1-2 **dispositivos** (`dl[]`: video y/o GPS); estado del vehículo = el del dispositivo "válido".

### 4.1 Campos del status (respuesta `status[]` de `statusEx`/`refreshGpsStatus`)
`id` (devIdno) · `ol` (en línea, >0) · `gt` (hora GPS, se corta a 19 chars) · `lng`/`lat` (microgrados enteros, /1e6) · `mlng`/`mlat` (ya convertidos al mapa activo por el servidor según `toMap`) · `glng`/`glat` (para geocodificar) · `ps` (dirección ya resuelta por el servidor) · `sp` (velocidad en 0.1 km/h) · `lc` (odómetro en metros) · `hx` (rumbo en grados) · `s1..s4` (palabras de estado) · `gd` (altitud) · `pk` (segundos parado) · `yl` (combustible) · `t1..t4` (temperaturas) · `pt/dt/ft/fdt` (protocolo, disco, fábrica, tipo) · `net` (0 3G, 1 WiFi, 2 cable, 3 4G, 4 5G) · `tsp` (velocidad del tacógrafo /10; en personal = batería %) · `sn` (satélites) · `ust` (estado de uso) · `lg`/`ls`/`ct`/`ios`/`es`/`aq`/`adas1,2`/`dsm1,2`/`bsd1,2`/`tp`... (extendidos, solo si `lg==2`) · `dsw`,`dswS`,`djn`,`dif`,`clc` (conductor) · `lid`,`dct`,`sfg`,`snm`,`sst` (bus) · `pu/pd/pc` (pasajeros) · `p1..p10` (sensores). Los atributos con valor 0 no se envían (el cliente aplica 0 por defecto).
**Equivalencia de actualización**: se ignora una respuesta si `gt` no cambió (`isEqualStatus`) salvo que cambie `ol`.

### 4.2 Bits (`s1`/`s2`)
`s1` bit0 GPS válido · bit1 ACC encendido · bit13 quieto · bit14 exceso de velocidad · bit15 posición suplementada · bit16 velocidad baja · bit17 nocturno · bit18 sobrecarga. `s2` bit18 "dispositivo parado/último GPS válido" (el GPS marca válido pero la posición es la última conocida). Más: parado >=180 s (`pk`) = "Parqueado" por tiempo.

### 4.3 Estado visual del vehículo (`getVehicleIcon().image`, prioridad)
| image | Significado | Condición |
|---|---|---|
| 1 | Fuera de Linea | no hay dispositivo en línea (o ningún dispositivo con status válido y offline) |
| 2 | No dirigido (inválido) | en línea pero sin GPS válido (`!isLocationInvalid && isValidGps`) |
| 3 | Alarma | en línea, GPS válido y (`isAlarm()` o servicio vencido o deshabilitado) |
| 16 | Camión pesado | taxi/volqueta con estado de peso |
| 10 | Parqueado (ACC off) | quieto + ACC apagado (`isParkedNew`) |
| 9 | Ralentí / "Parqueo Ignicion On" | quieto + ACC encendido (`isIdling`) |
| 0 | En línea normal | resto |
`isAlarm()` = el dispositivo reporta alarmas de ESTADO (bits de velocidad/sobrecarga, etc., salvo los blindados por `isAlarmShield`) o el vehículo está deshabilitado; NO son eventos de alarma de la bandeja de alarmas. Colores: offline `#808080`, inválido `#BB6FDD`.
Icono de nodo/marcador: `images/vehicle/<icon>/<estado>/<rumbo+1>.png` con estados `online|offline|parkaccon(2)|stopaccon(9)|stopaccoff(10)|io(11)|weight(16)|alarm`, `icon`=tipo de ícono del vehículo (campo `icon`), rumbo = `((hx+22)/45)&7` (8 sectores N,NE,E,SE,S,SW,W,NW); `icon==34` usa `.gif`; despachador por tipo de login (20-24).
Texto del nodo `[...]` (solo `EnableShowVehiStatusInfo`): nombre de estado + tiempo + sentido (adelante/reversa si `EnableShowForwardReverseStatus`) + color de placa si `EnableShowLicensePlateColor`.

### 4.4 Filtro por estado (`isMatchVehicle`)
1 en línea · 2 en línea y status==3 · 3 offline · 4 en línea+válido+ralentí · 5 en línea+válido+parqueado · 6 en línea y no (`isLocationInvalid && isValidGps`) · 7 en línea+válido+`speed>0` · 8 pesado. Filtros de tipo y dispositivo se componen con AND.
Servicio vencido: `servicePeriod` + 1 día < ahora (salvo `enableAllowExpirationMonitor`): en línea => cuenta como alarma; la burbuja y menús del mapa no se arman.

### 4.5 Posición
Coordenada mostrada = `mlng/mlat` si el servidor las manda convertidas; el cliente además reconvierte con `geocoderLngLat(lat,lng,mapType)`: Baidu (3,7) `fixConvert`; Bing (9), Gaode (4) `fixCoordinate`; OSM (10), tianditu (18), 20 y esmap (19) sin corrección (WGS84 `fixCoordinateOriginal`); resto `fixCoordinate`. Para la dirección: `glng/glat` + `toMap`.

---------------------------------------------------------------------

## 5. Panel de información bajo el árbol (`monitorpaneinfo.js`, `#tab_state`)

**Propósito**: ficha del vehículo seleccionado + controles rápidos. Se actualiza cada 2 s si el panel está desplegado (>=50 px) y hay vehículo seleccionado (`reflashPaneVehicleInfoTimer`). Plegado persistido en cookie (valor 0/1) con el icono `icon-ttx-yuntaishouqi/zhankai`.

### Pestaña Estado (`#state_0`)
Filas (etiqueta ES): Nombre (`state_vehi`, placa + color de placa) · Nº de policía (`state_police`, solo V9) · ID del dispositivo (`state_devId`, ids unidos por coma) · Empresa (`state_company`) · Flota (`state_level`, solo no-personal) · Estado (`state_status`: "Fuera de Linea" si image==1; "Vencimiento del servicio terminal" si servicio vencido; texto de uso si `getUseString()`; si no "En Linea") · GPS Time · Position + enlace "Copiar" (`copyPosition`, copia `lng,lat`; si GPS inválido muestra "No válido") · Velocidad (`speed` sin unidad extra, solo no-personal) · Eléctrico (batería %, solo personal con valor 1-100) · Tipo de terminal (`state_devType`, oculto).
### Pestaña PTZ (`#state_1`, oculta sin permiso 626)
Cruceta 8 direcciones + autocrucero (comandos 0-7,18), zoom/enfoque/iris (8-13), luz 14/15 (permiso 628), limpiaparabrisas 16/17, deslizador de velocidad `#yt_handle`, spinner de preset (0-255), botones Transfer/Settings/Del (21/22/23). `onmousedown` envía el comando y `onmouseup` envía 19 (parar). **Envío**: `POST http://{gateway}/2/9?DevIDNO&Chn&Command&Speed&Param&jsession`. COMANDO A DISPOSITIVO: no ejecutar nunca en pruebas.
### Pestaña Color (`#state_2`)
5 deslizadores jQuery UI: brillo (def. 128), contraste (0), tono (0), saturación (128), exposición (128) + botón "Valor por defecto". Envío: `POST http://{gateway}/2/50?DevIDNO&Chn&Exposure&Brightness&Constract&Hue&Saturate&jsession` (comando; requiere ventana de video en foco). Solo escritura.
### Pestaña Voz (`#state_3`, oculta si no hay 623/624/629)
Radios Talkback / Listen (Monitor) / Broadcast; interfaz de intercom/escucha/difusión (`doTalkback`, `doListen`, `doBroadcast`, selector `broadcastVehicleSelector.html`, `talkbacktip.html`, compartir pantalla `shareScreen.html`, descarga `ttxvideo/downLoader.html`). Fuera de alcance (video/comandos); solo se anota que usa los mismos servidores C++.
Permisos: ver sec. 8.

---------------------------------------------------------------------

## 6. Mapa (`ttxmapapi.js`, `ttxmap-new.js`, `ttxmap2.0.{html,js}`, `geocoderUtils.js`, `mapConfig.js`, `tilesMapUntil`, `bnmap/esmap`)

### 6.1 Fachada `TtxMap` (el padre solo usa esto)
`initialize(cb)` sondea cada 100 ms hasta que el iframe expone `isLoadMapSuc()`. Métodos usados por Location: marcador de vehículo (`insertVehicle/deleteVehicle/deleteAllVehicle/findVehicle`, `setVehiName`, `setVehiPlate`, `setVehiIcon`, `setVehiLinesOperation`, `updateVehicle(idno, lng, lat, rumbo, imagenEstado, velocidad, hora, htmlBurbuja, ..., placa)`, `batchUpdateVehicle(mapData)` en lote cada refresco, `updateVehiclePop`, `selectVehicle`, `centerVehicle`, `getPopmarkerVehiceId`, `showMenuDiv`), menú de burbuja (`setVehiMenu`, `setVehiPopMenuName`, `delVehiMenu`, `resetVehiMenu`), geocodificación (`getGeoAddress`, `geocoderAddress`, `initGeocoderUtil`), cluster (`setMarkerClusterParam`), vista (`setCenter(lng,lat,zoom,force)`, `isPtInVisibleMap`, `visibleMapResize`, `enableSaveMapCenter`), herramientas (`enableMyMap/enableMapTool/enableDrawPoint/enableDrawLine/enableMapFull/enableSearchbox/enableChangeMap/enableButtonMap/enableMapMoreBtnAdd/enableChemicalMap`, `addBtnToMapTool`, `addCheckBoxToMapTool`, `doAddDrawMarker`, `hideToolbar`), tracks (`trackInsertTrack/PushPoint/DrawPoint/DrawContinuousPoint/InsertVehicle/UpdateVehicle/DeleteTrack`), marcas (`insertMarker/updateMarker/selectMarker/deleteMarker/addMarkerEventListener`), 3D (`switchBirdView`), lado juego de reproducción (`trackFollowPlayer*`, usados en Playback, no en Location).
Retorno de mapa -> padre (callbacks): `webNotifyFun('OnMapMarker', tipo, ...)` con tipos 1 punto, 2 rectángulo, 3 polígono, 4 ..., 9, 10 círculo, 20 y 21 (buscar vehículos por figura), 99, 8 = cambio de tipo de mapa; `OnClickMap` (clic en vehículo => selecciona); `webMenuNotifyFun(idno, menuId, subId)` => `monitorMapTip.ttxMapClickmenuitem`.

### 6.2 Tipos de mapa (`mapType`, id -> etiqueta ES, sistema de coordenadas del tile)
| id | Etiqueta ES | Coord | Tile / motor |
|---|---|---|---|
| 3 | Mapa de Baidu | BD09 | `//maponline{0-3}.bdimg.com/tile/?qt=vtile&x&y&z&styles=pl&scaler&udt=...` (satélite `shangetu*.map.bdimg.com/it/...`, tráfico `its.map.baidu.com/traffic/TrafficTileService`) |
| 4 | Autonavi (Gaode) | GCJ02 | `//wprd0{1-4}.is.autonavi.com/appmaptile?lang&size=1&style=7&z&x&y&scl=1` (vía `style=8`, satélite `webst04... style=6`, tráfico `tm.amap.com`) |
| 11 | Google Map (tiles) | GCJ02 si idioma zh/tw, si no WGS84 | `//mt{0-3}.google.com/vt/lyrs=m@167000000&hl&gl&x&y&z`; alternativo `gmap.cmsv8.com/maps/vt` (proxy del fabricante); satélite `lyrs=y` |
| 1 | Google (autorizado/API JS) | | `maps.googleapis.com` con key (ver 6.5) |
| 9 | Mapa de Bing | GCJ02 | SDK Bing (`bing.com/api/maps/mapcontrol?key=`) |
| 12 | Barra de mapa (4D MapBar) | GCJ02 | SiWei `.../engine?st=GetImage&type=vect&uid=&box={x},{y}&lev={z}` |
| 18 | TianDi Map [en] (tianditu) | WGS84 | `//t{0-7}.tianditu.gov.cn/vec_w/wmts?...&tk=<key>` + capa de etiquetas `cva_w`; satélite `img_w` |
| 10 | Mapa OSM | WGS84 | `//tile.openstreetmap.org/{z}/{x}/{y}.png` (solo botón 3D) |
| 7 / 8 | Baidu OffMap / Google OffMap | BD09 / GCJ02-WGS84 | `/offlinemap/tiles_baidu/{z}/{x}/{y}.jpg`, `/offlinemap/tiles_google/{z}/{x}/{y}.jpg` (tiles en el propio servidor; centro offline por defecto `114.063807, 22.543759`, zoom 12, extent limitado) |
| 19 / 20 | 3D Map [en] (esmap) / BNMap [en] | | páginas aparte; esmap carga `c.map.icttic.cn:81/SE_JSAPI`; bnmap `.../BNMap/BNMap.js`. Opcionales (V9 / `enableBnmap`) |
El selector de mapa por usuario lo limita `mapShield` (bitmask 11 bits en orden `[3,1,9,4,7,8,12,0,10,11,18]`, +19, +20): bit en 1 = mapa bloqueado; si el mapa actual está bloqueado se cambia al primero libre distinto de 1. Orden mostrado: Baidu, Google tiles, Google autorizado, mapinfo, Bing, Gaode, 4D, Baidu off, Google off, OSM, TianDi. Servidor Vietnam solo Google (11). Tipo por defecto si no hay configuración: 3 (zh) / 11 (otros idiomas).
`toMap` = tipo de análisis de dirección/conversión: 3->2, 4->3, 9->9, 10,11,12,18,19 igual, 20->18, resto 1/2; `saveMapType`/`saveMapTypeLoaction` (cookie/LS) lo derivan. El mapa de la página Location mantiene su propio `mapTypeLoaction`/`toMapLoaction` distinto al de otras pantallas (`LS MapTypeLoaction`).
Capas superpuestas (toolbar superior derecha, solo visibles según tipo): Condiciones de la carretera (`map_road_condition`; Google tiles usa `api.tomtom.com/traffic/map/4/tile/flow/absolute/{z}/{x}/{y}.png?key=` ), Satélite, Límite (`speed_limit`, solo GCJ02; `http://ovtileni.transmap.com.cn/xiansu/{z}/{y}/{x}.png` o proxy `/ovtilenitransmap/xiansu/...`), 3D (`setPitch(40)`, desactiva tráfico y límite), Cluster (`map_enable_cluster` si `showClusterBtn`, activo por defecto). OSM: solo 3D; tianditu: 3D + satélite.
Estilo oscuro (`style:'dark'`) si V9 y `LS bMapStyle != "0"` (botones `map_style_select_white/dark` recargan la página).

### 6.3 Barra superior izquierda del mapa y herramientas
Barra `ttxmap-toolbar` (img 32px): Zoom in por caja ("Box Enlarge"), Zoom out por caja ("Box Narrow"), Distancia (`tipDistance`), Medir área (`tipArea`), Agregar punto personalizado, círculo, rectángulo, polígono, línea (solo con `isMyMapSupport` 611 y `showMapDrawTool`), Buscar (`btnSearch`: buscar vehículos por figura: círculo/rectángulo/polígono "Coche propio" `rectSearchType=1` vs "Coche de historia" `=2`), Mapa de pantalla completa, "Establecer la información del mapa actual es la información predeterminada del mapa" (guardar centro), Print Map [en], Save Map [en], Query Road Information [en] (solo idioma zh, `careland` externo).
Controles maptalks: zoom con indicador de nivel abajo-izquierda; barra vertical arriba-izquierda: Navegación (solo zh/tw) y Address search [en] (cuando se oculta el buscador); panel de navegación usa `https://api.map.baidu.com/direction/v2/driving` (solo zh).
Selector de mapa: desplegable "Mapa" (`#currentMap`) con la lista permitida por `mapShield`; clic => `switchMap(type)` -> `savePageMapType` (sin recarga salvo esmap/bnmap, que recargan el iframe) y `ttxChangeMapType`: limpia caché de direcciones (`IndexGlobalData.gpsToAddress.clear()`), reinicia geocoder y reconvierte todas las capas (`transformLayerCoordinate`); al pasar de/hacia Baidu (3,7) ajusta zoom +-1 y reconvierte el centro; tianditu/4D limitan `maxZoom` a 18; Baidu a 19.
Menú "Mis mapas"/"Valla del mapa" (`#my_map_box`, `#map_fence_box`): panel flotante `#custom_btn` con pestañas Puntos/Áreas/Líneas, buscador por nombre, importar Excel (`ttxmap/mapImport.html`), editar con `RulesManagement/AreaInfo.html`; datos del `mapMarkManager` del padre (`StandardLoginAction_markerLists.action?markId=` incremental; refresco completo `allMarkerLists` cada 10 min), borrado `StandardLoginAction_deleteArea.action?id=`, vallas `StandardVehicleRuleAction_getMapFenceRules.action?ruleType=forbidInto,forbidOut` y `StandardVehicleRuleAction_delVehicleRule.action?id=`. (Pertenecen al módulo Reglas; aquí solo contacto.)
Valores por defecto del motor: centro `[104.80982, 37.939837]` zoom 5 (China); `minZoom 4`, `maxZoom 19`; `maxClusterZoom 14`; cluster por radio (25-50 px); throttle de capa de marcadores 100 ms.
Centro inicial de la página: configuración del usuario `mapConfig {mapType, jingDu, weiDu, level}` (microgrados; llega en `loadIndexCommData`) -> `setMapConfig(jingDu/1e6, weiDu/1e6, level)`; el mapa llama `setCenterAndZoom` al cargar y el padre hace `ttxMap.setCenter(...,1)` en `ttxMapLoadSuc`. Si hay `initMapType` distinto del actual convierte coordenadas (Baidu<->Google).
Guardar centro ("Establecer..."): `GET StandardPositionAction_saveMapCenter.action?mapType=<tipo>&jingDu=<lng*1e6>&weiDu=<lat*1e6>&level=<zoom>` (escritura de preferencia), luego `LS userConfigMap = "lngE6,latE6,level"`; mensaje "Configurado Exitosamente" (`monitor_setSuccess`).

### 6.4 Geocodificación inversa (`GeocoderUtils`, caché por `lng-lat-toMap`)
- Cola con prioridad (`topLeave` = vehículo seleccionado) y máx 3 resoluciones concurrentes ("token"), temporizador de procesado; clave de caché `lng-lat-toMap`.
- Si el parámetro de sistema `systemParamsMap.IsEnable === '1'` o `toMap` es 12 (4D), 18 (TianDi) o 19 (esmap): **geocodificador del propio servidor**: `GET http://{ip}:{port}/api/geocoder?location=<lat>,<lng>&lang=<idioma>&toMap=<toMap>` con `{ip,port}` de `GET StandardServerAction_getServerByType.action?type=21` (`mapServer.clientIp|lanip|clientIp2|clientIp3`, `clientPort`; se elige la IP alcanzable con `getComServerIp` y `handleVideoUrl`); respuesta `{result:0, data:[{address, city}]}`; fallo => reintenta una vez (v2); sin dirección no se reintenta durante 10 s. Variante: `GET StandardServerAction_getOneOnLineServer.action?type=100` -> `deviceIp`, `devicePort`.
- Si no: geocodificadores del navegador por mapa: Baidu `api.map.baidu.com/geocoder/v2` (o `reverse_geocoding/v3`), Gaode `restapi.amap.com/v3/geocode/regeo` (batch, radius 500), Google `maps.googleapis.com/maps/api/geocode/json?latlng=`, Bing `dev.virtualearth.net/REST/v1/Locations/`, SiWei. Las claves (browser/server por proveedor) vienen de `MapUserKeyConfig` (`mapKeyUserConfig.js`) y de claves por defecto embebidas en `mapConfig.js` y en `ttxmap2.0.js` (Baidu, Google x13, Gaode x5, Bing x20, TomTom, tianditu). **El espejo contiene claves reales; no se reproducen aquí.** El clon debe usar claves propias.
- Dirección en tabla: `position` de la columna = `status.address` si ya resuelta; la resolución se dispara al seleccionar o mostrar (`getGeoAddress(lng,lat,vehicle)`), con `vehicle.topLeave=1`.
- Clima en burbuja: `rootElement.weatherManager.getAddressWeather(...)` (solo idioma zh; fuera de alcance).

### 6.5 `mapConfig.js` (resumen)
Clase `MapConfig`: `isHttps`, `mapConfigStatus` (0 offline/1 online), `isOutSea`, `isClient`, `offlineServer = getRootPath()+"/"`, URLs de SDK por proveedor (Baidu 3.0, Google JS, Gaode 1.3, Bing mapcontrol), rotación de claves por día (`MapKey.isValid`: una clave marcada inválida se reintenta al día siguiente), tipos offline (`offlinemap/js/baidu`, `offlinemap/js/google`, tiles `offlinemap/tiles_google*`), `currentMapType` 1 Google/2 Baidu/3 Gaode (`setMapCurrentType`). `tilesMapUntil/js/map-google.js`: capa común para Google/OSM tiles (`google`, `google_satellite`, `OSM`; GALL_PETERS 256 px, zoom 3-18), usa `mapConfig.isTilesMap/isOffLineMap/isOutSeaVersion`.

---------------------------------------------------------------------

## 7. Burbuja y menú del vehículo en el mapa (`monitorMapTip.js`)

**Propósito**: construir la burbuja HTML y su menú al seleccionar un marcador; abrir acciones.
- `addVehicleToMap` solo si `isShowVehicle` (saneamiento filtra por tipo 2/3/otros con casillas del mapa) y, opcionalmente, punto visible en pantalla (`isPtInVisibleMap`). Texto del marcador: placa (policía: abreviatura; `selfNumbered` si existe).
- `updateStatusInMap`: solo repinta si `gpsTime` cambió.
- **Contenido de la burbuja** (`statusString`, HTML; ítems configurables con el diálogo "Configuración del mapa emergente", tableId `map_pop_item`, sin selección = predeterminados): Empresa (`company`), Tiempo (`time`), Posición, Estado (`normal`), Alarma (`alarm`, en rojo), Velocidad, Elevación (si != 0), Velocidad de la grabadora, Valor límite de velocidad del vehículo, Tipo de carretera actual, Límite de la carretera, Distancia, Kilometraje hoy, Profundidad/nivel del agua, Aceite (principal/auxiliar), Número de personas, Info Dispositivo (idno, SIM, serie), Frame No., Sensor, Controlador, Estado inverso hacia adelante, Estado pesado vacío, Factura Electrónica, Datos comprimidos; ocultos por defecto: carga/pesado, puerta, cerradura, estado de operación, cifrado de coordenadas, circuito de aceite, circuito eléctrico, analógicos, info de recorrido del día, fecha de vencimiento, color de placa. V9: nombre, nº policía, teléfono, batería, vencimiento. Datos de línea (bus): línea, estación actual/anterior y siguiente.
- **Menú de la burbuja** (botones; máx 6, si hay más los extras van a "Más"): Video (`video`, un submenú por canal `CH1..`, nombres reales de `chnName`) [621 y canales>0 y video en línea] · Talkback [623 + soporte del dispositivo] · Monitor (`listen`, por canal) [624] · Capturar (`capture`, por canal) [625] · TTS (`sendMessage`) [656] · Info Dispositivo [652] · Configuracion de Parametros (`paramConfig`) [651] · Dispositivo UPG / Archivo emitido [653] · (dos dispositivos: submenús "Dispositivo de video" y "Dispositivo GPS" con TTS, info, parámetros, upgrade, TPMS) · Herramientas de mapa (`drawAreaManage`: punto/círculo/rectángulo/polígono, `isDrawAreaSupport`; congelando el marcador mientras se dibuja `setVehicleDrowing`) · Cerraduras electrónicas (`eleLock`, `isElectronicLockSupport` y en línea) · Detallado (`vDetail`, solo no policía; abre `OperationManagement/vehicleDriverDetailMap.html?id=<vid>&isMap=1`) · Factura electrónica (`waybill`, logística) · Rastreo (`playback`, `isTrackPlaybackSupport`: salta a `SafeDashboardManagement/Playback.html?type=2` con `defaultTrackVehiIdno`) · Reproducir (`videoback`, `isRecordPlaybackSupport` y canales>0: `Playback.html?type=1`) · TPMS (`isTpmsSupport`) · Reports (`isHaveRole(5)` y `reportNav`: abre pestaña de reporte de velocidad de Huabao; personalizado).
- Reglas de ocultación: no hay menú si el vehículo está deshabilitado (`getIsDisable`) o servicio vencido; los ítems de comando solo con vehículo en línea.
- `findOBDRTInfo` (`deviceSetting/obdRTInfo/obdrtInfo.html`), `findEleLockInfo`, `findPersonnelInfoDetail`: diálogos no espejados.
- `loadMarkerClusterParam`: lee cookies `EnableMarkerCluster` ('1'), `MaxClusterZoom`, `MinClusterSize`.
- `displayLineOnMap`, `displayHWCLineOnMap`, `drowHWCVehicleLine`: dibujo de líneas de bus/saneamiento sobre el mapa (sec. 8).
- Convertir coordenadas entre mapas: `getConvertBaiduGoogle` (Baidu <-> Google/Gaode al cambiar de mapa).

---------------------------------------------------------------------

## 8. Otros módulos de la página (cada uno con propósito/elementos/endpoints)

### 8.1 Líneas de bus (`monitorLine.js`, `ttxline/*`) - solo `isManageLine()`
Pestaña "Linea": tabla de líneas (columnas: Line Name 100, Abreviación 150, Empresa 200, Primera/Última salida ascendente y descendente (`line_up_first_time`, `line_up_end_time`, `line_down_first_time`, `line_down_end_time`) 100, Operador 230); `selectLine` dibuja la línea en el mapa; `ttxLine` (iframe) muestra el diagrama de estaciones. Pestaña "Reporte de Estacion": Placa 150, Estado 160, Tiempo 120, Reporte de Estacion 300, Posición 180; las llegadas/salidas se detectan comparando `{lineId,lineDirect,stationIndex,stationStatus}` del dispositivo; las filas se agregan por lotes de 50 con ciclos de 500 ms. Sin endpoints propios (datos de `vehicleManager`: `lineInfos`, `stationInfos`, `lineRelations` de `getUserVehicleExForIndex`).
### 8.2 Saneamiento (`monitorHWCLine.js`) - solo `isSanitationTruck()`
Tabla de líneas: Line Name, Limpieza de Vehiculo, Rociadores de Agua, Barrer Vehiculo, Abreviación, Empresa; porcentaje de avance y estado de trabajo; casillas en la barra del mapa (`addCheckboxToMapTool`) para mostrar tipos de vehículo; estado de línea desde `json.vehicleStatus`.
### 8.3 Seguimiento en tiempo real (`monitorRealtimeTrack.js`)
Cliente puro: por cada refresco añade `mapJingDu/mapWeiDu` a un track maptalks (`trackInsertTrack/PushPoint/DrawContinuousPoint`) mientras la opción del menú ("Seguimiento de ubicación en tiempo real") esté activa para ese vehículo; se cierra con "Cerrar ubicación de seguimiento...". Sin endpoint.
### 8.4 Pestañas de eventos (la tabla y su alimentación; el detalle de alarmas es del otro análisis)
- Alarma segura (`monitorSafetyAlarm.js`): columnas Operador 80, Empresa 150, Placa, Tipo de Alarma, Nivel de alarma, Adjuntos Nº., Inicio 120, Finalizo 120, Info de Alarma 300, Posicion Inicial 150, Posición final 150. Doble clic -> detalle (`doAlarmFind/doOperatorFind`, `dialogInspect`).
- Plataforma superior (`governmentVehicleAlarm.js`): Operador, Plataforma superior, Tipo de evento, Tiempo, Contenido 850, Tiempo de respuesta, Contenido de respuesta, Cuenta de respuesta. Alimentado por la inspección: cada 5 s `POST /report/StanardReportGovernmentAction_detail.action?adminRecvPlatformType1=2&toMap=2&pagin=&begintime=<hoy 00:00:00>&endtime=<hoy 23:59:59>` con `json={"typeIdno":21,"condiIdno":0}`; si `infos.length>0` dispara `alarmMotion.doAlarmMotionRun_({sd:1, sds:"Alarm1"})` (sonido). Solo si `isEnableCheckPostRemind() && isGovernmentAction()` (permiso 800 o 274). Tipos de evento (`governmentAlarmTypes`): ids 1-14 y 0x0011, 0x0012, 0x1009, 0x5001-0x500C, 0x6001-0x6002, 0xB001-0xB019, 0xC001-0xC003 (alarma de velocidad, fatiga, entrada/salida de área, bloqueo de vía, ... ver `initAssistClass2`).
- Informe de tareas (`taskVehicleAlarm.js`, logística petrolera): Placa, Mission type [en], Ubicación inicial/final, Controlador actual, Tiempo previsto, Información del pasajero, Task progress, Posición final, Otra.
- Despacho (`DispatchOpreateAlarm.js`: Nombre del miembro, Grupo, Empresa, Tiempo, Tipo, Otra Info; `DispatchOpreateMedia.js`: Reproducir, Estado de reproducción, Nombre del miembro, Grupo, Longitud del archivo, Tiempo; reproduce audios de despacho en cola).
- `monitorControlAlarm.js` (alarma de lista de control/rostro, V9): abre `PoliceManagement/controllistPepoleNew/controllistPepoleNew.html?id=`, `controlListPepole.html`, `controlVehiDetail/controlVehiDetail.html?id=`; imágenes `MobileAction_imageName.action?FLENGTH=`; `POST /media/queryMeidaImg`.
- `talkRequestProcess.js`: cola de solicitudes de intercomunicación (tipo 127) con estado por `devIdno`; icono "Solicitud de conversación" abre `talkRequestDialog.html`.
### 8.5 Utilidades
`Move.js`: arrastre de un div por su título (`Mover`; problema de burbujeo de eventos al arrastrar sobre tablas). `faceDialogSetting.html/.js`: ajustes de la ventana emergente de rostros (V9; guarda con `VehiSubmit`). `monitorStatusCol.html/.js`: diálogo de columnas (checkbox por columna, Guardar/Cerrar).

---------------------------------------------------------------------

## 9. Endpoints y tiempo real

### 9.1 Tabla de endpoints (alcance Location)
| M | URL | Parámetros | Respuesta usada | Notas |
|---|---|---|---|---|
| POST | `StandardPositionAction_statusEx.action?toMap=<n>[&loadAll=1][&vType=<v>]` | form `json={"devIdnos":"id1,id2,...|*"}` | `status[]` (sec. 4.1), `zsyVehicleStatus[]`, `zsyVehicleTask[]` | Polling principal (9.2). `*` = todos (primera carga `runIndexFirst`, con `loadAll=1`); lote <=200 en flotas grandes |
| POST | `StandardPositionAction_refreshGpsStatus.action?convert=1&toMap=<n>` | `json={"devIdnos":"..."}` | `status[]` solo GPS: `lng,lat,mlng,mlat,glng,glat,gt,ol,s1..s4,sp` | cada 60 s (todos los en línea) y al seleccionar un vehículo |
| POST | `StandardLoginAction_getGateStoServer.action` | - | `gatewayServer[0]`, `storageServer[0]`, `userServer`, `loginServer`: `{clientIp,lanip,clientIp2,clientIp3,clientPort,devicePort}` | solo para construir URLs de comandos/video; el clon de solo lectura no la necesita |
| POST | `StandardLoginAction_getUserVehicleExForIndex.action?toMap=&vType=` (en `index.js`, compartido) | - | `infos[]` (equipos: id,name,parentId,level,companyId), `vehicles[]` (sec. 9.4), `groupVehicles`, `vehicleTemporaryGroups`, `lineInfos/stationInfos/lineRelations` | respuesta `{"result":111002,"resultTip":"会话不存在！","key":"errLogin_Session"}` sin sesión (verificado en `.analysis/api`) |
| POST | `StandardLoginAction_loadIndexCommData.action?notFilterHtml=1` (compartido) | - | `user` (privilegios `lup/lv/...`), `mapConfig{mapType,jingDu,weiDu,level,speedUnit,tire}`, `mapShield`, flags `enable*`, `lstAlarmName`, `storageServerInfo`, `userServerInfo` | capturado real: `mapConfig.mapType=17`, `level=6` |
| POST | `/user/table/customize/list` | JSON vacío | `infos[{tableId,fileds}]` | lectura de columnas guardadas |
| POST | `/user/table/customize/merge` | form `tableId`,`fields=,a,b,` | `result` | ESCRITURA (preferencia) |
| GET | `StandardPositionAction_saveMapCenter.action` | `mapType,jingDu,weiDu,level` | `result` | ESCRITURA (preferencia) |
| GET | `StandardPositionAction_saveUserGeocoderMapType.action` | `geocoderMapType,velocityType,tireType` | `result` | ESCRITURA (preferencia); al cambiar unidades refresca la app |
| GET | `StandardServerAction_getServerByType.action?type=21` | - | `mapServer{clientIp,lanip,clientIp2,clientIp3,clientPort}` | servidor de geocodificación |
| GET | `StandardServerAction_getOneOnLineServer.action?type=100` | - | `deviceIp,devicePort` | variante |
| GET | `http://{ip}:{port}/api/geocoder?location=lat,lng&lang=&toMap=` | | `{result,data:[{address,city}]}` | geocodificación |
| GET | `StandardTTSAction_getLastMsg.action` | - | último mensaje de procesado de alarma | alarmas (fuera de alcance) |
| POST | `/report/StanardReportGovernmentAction_detail.action?...` | ver 8.4 | `infos[]` | polling 5 s si habilitado |
| POST | `/StandardPositionAction_checkCompanyStatus.action` | - | `infos` (empresa con atributos 905) | comentado en búsqueda por figura |
| GET | `StandardVehicleAction_setUsageStatus.action?id=&status=` | | | ESCRITURA |
| GET | `/taxiQueryCount/addGroup?vehiId=`, `/removeGroup?vid=` | | | ESCRITURA (grupo temporal) |
| POST | `/report/StandardVideoTrackAction_queryDownloadServer.action`, `StandardVideoTrackAction_downLoad.action?isTure=1&path=`, `StandardReportMediaAction_reOffsetImg.action?filePath=`, `StandardReportAlarmSuBiao_zipdownload.action?guid=` | | | descargas de alarma/video (otro análisis) |
| cmd | `http://{gateway}/2/9`, `/2/50`, `/2/112`; `http://{userServer}/2/7`; `http://{storage}/3/5` | PTZ, color, ..., control, descarga | | COMANDOS: no ejecutar |
Todos requieren cookie de sesión `JSESSIONID` + cabeceras `csrfToken`/`jsessionId`; el token CSRF rota (`csrfToken` en cabecera de respuesta).

### 9.2 Tiempo real / polling
| Qué | Intervalo | Dónde |
|---|---|---|
| Estado de dispositivos (`statusEx`) | `flashInterval` = 10 s en Location (20 s en otras pestañas); configurable por usuario `LS RefreshInterval` (segundos) vía diálogo de ajustes; <=200 vehículos en línea: todos cada ciclo; >200: se rota entre los 200 de la lista del mapa + el seleccionado + visibles en el árbol; cada 5 min refresco completo (`loadAll=1`) | `VehicleStatusRefresh.run` |
| Posición GPS (`refreshGpsStatus`) | 60 s (todos los en línea); inmediato al seleccionar vehículo | `runGps`, `freshSelectVehiGps` |
| Estado local -> cola de repintado | 10 ms procesa 1 vehículo de `updateVehiMap` | `runLocalStatusTimer` |
| Tabla de estados | 1 s (`runUpdateVehiclePosition`) | |
| Panel de info del vehículo | 2 s si visible | `reflashPaneVehicleInfoTimer` |
| Orden del árbol | cola cada 300 ms (solo con `EnableOpenVehiSort`) | `reflashTeamTreeTimer` |
| Contadores por scroll | debounce 300 ms | `setZtreeScrollTimer` |
| Botones "todos/en línea" (petrolera) | 5 s | `initMonitorTableButton` |
| Inspección (gubernamental) | 5 s | `initInspectTimer` |
| Marcas del mapa (`allMarkerLists`) | 10 min | `mapMarkManager` |
| Alarmas | `AlarmRefInterval` (cookie) | fuera de alcance |
No se refresca nada si `!rootElement.pageIsVisible`. Al fallar `statusEx`: aviso `monitor_flashVehicleError` y continúa el ciclo (siempre se reprograma el siguiente tick).

### 9.3 Cookies/LS usados por la página (preferencias del usuario)
Cookies: `RefreshInterval`, `AlarmRefInterval`, `damageTime`, `RequestVideo`, `VideoSet`, `EnableMarkerCluster`, `MaxClusterZoom`, `MinClusterSize`, `geocoderMapType`, `velocityType`, `tireType`, `EnableShowLinesOperation` (default 1), `EnableShowDriverInfo`, `EnableInitAllVehicle` (default activo), `bubbleSpeedV9`, `EnableOpenVehiSort`, `EnableShowVehiStatusInfo`, `EnableShowForwardReverseStatus`, `EnableShowParkStatus`, `mapShield`, `language`, `JSESSIONID`. LS: `lastProListWidth`, `customize-page-size`, `open-alarm-company`, `bMapStyle`, `EnableShowVehicleAbbreviation`, `EnableShowLicensePlateColor`, `MapTypeLoaction`, `userConfigMap`. El diálogo de ajustes (`ttxvideo/siteInfo.html?infoType=3`, 600x380) edita estos valores; no está en el espejo.

### 9.4 Forma real de los datos de vehículo (capturado en `.analysis/api/queryUserVehicle.json`, 912 vehículos, 12 empresas)
`companys[]` = `{id, nm, pId}`. `vehicles[]` = `{id, nm (placa), ic, pid (id equipo), pnm (nombre equipo), abbr, dl[] (dispositivos), pt, vehiColor, status, vehiBand, vehiType, vehiUse, icon, chnCount, chnName, ioInCount/Name, ioOutCount/Name, tempCount/Name, payBegin, payEnd, stlTm, safeDate, drivingNum/Date, operatingNum/Date, vehicleType, installTire, installAdas, installDsm, installBlind, speedLimit, linesOperation, ownerName, linkPeople, linkPhone, ...}`. `dl[]` = `{id (devIdno), pid, cc (nº canales), cn (nombres), ic, io, tc, tn, sim, md (modelo), us (uso), did, srl, gps, fp, tkc, ist (fecha de instalación)}`. (`ic`/`md`/`fp`/`tkc` sin significado confirmado.) Nota: ese archivo es de otro endpoint (`queryUserVehicle`); la respuesta de `getUserVehicleExForIndex` usa `infos` en vez de `companys`.

---------------------------------------------------------------------

## 10. Permisos que ocultan/muestran elementos (`myUserRole`)

| Elemento | Regla |
|---|---|
| Menú/pantalla | `privi=25` (weizhi) |
| Botón "Modo de mapa" | `isMapPosition()` = permiso 613 |
| Botón "Modo de video" | `isVideoSupport()` 621 |
| Botón "Encuesta de video" | `isVideoPollSupport()` 630 |
| Mis mapas / herramientas de dibujo | `isMyMapSupport()` 611 |
| Pestaña PTZ | 626; luz 628; Voz: 623 (talkback), 624 (monitor), 629 (difusión), ocultar `#state_3` si ninguno |
| Escudo de alarma de vehículo / empresa | `isAlarmScreen()` = `!permit(662)` |
| Enlace de alarmas | 661 |
| Ventana emergente de alarma | 681 |
| Tratar alarmas | `isAlarmHandle()` = admin o master o `!permit(680)` |
| Barra de alarma segura | `isSafetyMonitor()` = permiso 18 + `isEnableSafetyMonitor` |
| Estado de empresa logística | químicos + (admin o tráfico o policía de tráfico) |
| Pestañas inspección/superior | `isGovernmentHandle() && !isVehiLogin()` |
| Valla del mapa | `isMapFenceManageSupport()` y no químicos/saneamiento |
| Líneas / saneamiento / químicos | `isManageLine()` / `isSanitationTruck()` / `isChemicals()` |
| Columna GPS | `isHaveRole(7)`; borrar alarma `isHaveRole(25)`; riesgo `isEnableRole(35)` |
| Estilo | `isPolice()` (V9), `isPoliceOperation()`, `isDispatcher()` = dispatcher && police |
| Multipantalla | `rootElement.isMultiScreen` desactiva clic derecho/selección |
Los ids de menú comparan `privileges` con `isPermit(id)`; `Admin`/`Master` saltan algunas reglas.

---------------------------------------------------------------------

## 11. Notas para el clon

1. **No hay un API de "lista de vehículos con estado" en Location**: el cliente carga la lista una vez (`getUserVehicleExForIndex`, ~1.7 MB para 912 vehículos), luego sondea `statusEx` por `devIdnos`. Para un clon propio conviene un único endpoint paginado/filtrable de estado, pero hay que mantener la semántica de 4.x para igualar contadores y colores.
2. **Escala**: el original trunca el monitoreo a 2000 vehículos seleccionados (FIFO) y optimiza a 200 por ciclo; el árbol es virtualizado "a mano". Con 912 vehículos hay que tener cuidado con N repintados por ciclo.
3. **Seguridad**: el espejo incluye claves de mapas y servidores externos en claro (`mapConfig.js`, `ttxmap2.0.js`, `geocoderUtils.js`): no copiar. Las URLs de comandos (`2/7`, `2/9`, `2/50`, `2/112`, `3/5`) llevan `jsession` en la query: evitar ese patrón.
4. **Coordenadas**: backend entrega microgrados; el mapa elegido define la proyección de tiles y la corrección (BD09/GCJ02/WGS84). En Colombia lo correcto es WGS84: usar OSM/Google tiles/TianDi (18) o tiles propios, sin conversión. El centro por defecto del motor es China; el configurado del usuario (`mapConfig`) lo sobrescribe: en el servidor analizado la cuenta tiene `mapType=17`, un id que no existe en la enumeración (`clientMapTypeToWebMapType`): tolerar ids desconocidos y caer a un valor por defecto.
5. **Direcciones**: resolver en servidor (propio geocodificador) con caché `lng,lat` redondeado; el original encola máx 3 concurrentes y no repite fallos 10 s.
6. **Fechas/horas**: `gt` viene `YYYY-MM-DD HH:mm:ss[...]` (se recortan 19 caracteres), sin zona explícita: el cliente interpreta como hora local del navegador/servidor (`new Date(str.replace(/-/g,'/'))`). Definir zona única en el clon.
7. **Unidades**: velocidad `sp` en décimas de km/h; `lc` en metros; unidad de usuario (`velocityType` 0/1/2) aplicada en cliente con 2 decimales.
8. **Sesión vencida**: `result` 2 o 111002 en cualquier llamada => redirigir a login; el sondeo no se detiene (se reintenta), así que el clon debe cortar el polling al detectar sesión inválida.
9. **Doble fuente de verdad**: el estado "alarma" de la lista NO viene de la bandeja de alarmas; sale de bits de estado y servicio vencido. No confundir con los eventos de alarma.
10. **Dependencias entre pantallas**: Rastreo/Reproducir del menú de mapa abren `Playback.html` con `defaultTrackVehiIdno`; la columna GPS abre `showTrackGps.html`; "Detallado" abre `vehicleDriverDetailMap.html`; ajustes y diálogos viven en HTML sueltos no espejados (ver Huecos).
11. **Orden y selección**: el orden "en línea primero" de la tabla y del árbol es por `getVehicleIcon().image` + nombre; mantenerlo evita saltos al refrescar.
12. **Multi-idioma**: muchas claves ES caen a inglés `[en]` (p. ej. "Position", "Alarm", "Attention", "Unfollow"); el clon debe revisar textos finales.
13. **Móvil/PC**: el original es solo escritorio (ventanas flotantes, menú contextual, drag de divisores). En móvil: árbol como cajón, tabla como tarjetas, mapa a pantalla completa, filtros en hoja inferior, objetivos táctiles >=44 px.

---------------------------------------------------------------------

## Huecos/riesgos

- **No se hicieron llamadas en vivo**: todo se dedujo del código y de `.analysis/api/*.json` (el endpoint de vehículos sin sesión devuelve 111002; `statusEx` y `refreshGpsStatus` son POST con sesión, y no se verificó la forma real de `status[]` en producción). Los campos de 4.1 salen de `standardStatus.js` (`setStatus`, `propertiesMap`); pueden existir campos adicionales.
- `ttxmap/ttxmap.html`, `bnmap.html`, `esmap.html` están como página 404 en el espejo; `TtxMapGL` se analizó en `js/ttxmap/ttxmap2.0.{html,js}` (puede diferir ligeramente del servido en `/808gps/ttxmap/`). Los HTML de diálogos referenciados no están espejados: `ttxvideo/siteInfo.html` (ajustes), `LocationManagement/{showTrackGps,vehicleList,vehicleListPlus,storageList,allAlarmLinkage,openCompanyAlarmShield,openVehicleAlarmShield,alarmShield,safeCommonAlarm,areaInfos,talkRequestDialog,mapFenceInfo,fastAlarmHandle,alarmConfirmSetting,...}.html`, `deviceSetting/*`, `OperationManagement/vehicleDriverDetailMap.html`, `ttxmap/mapImport.html`, `RulesManagement/AreaInfo.html`.
- `js/mapMarkManager.js`, `weatherManager.js`, `IndexGlobalData`, `GpsToAddress` y el diálogo de ajustes (`RefreshInterval`, cluster, damageTime) se citaron solo por contacto; sus endpoints exactos (`StandardLoginAction_markerLists/allMarkerLists`) no se probaron.
- Significado de algunos campos del dispositivo (`ic`, `md`, `fp`, `tkc`, `gps`) y de `mapType=17` (id fuera de la enumeración web) no confirmado.
- El detalle del menú contextual (todas las variantes por protocolo/fabricante, ~300 ids) se resumió por familias; la lista exhaustiva está en `monitorTreeMenu_ztree.js` líneas 3441-4371 (ids con permisos) y se delega al análisis de video/comandos.
- Bits de `s1..s4` solo se documentaron los usados en Location (0,1,13-18 de `s1`; 18 de `s2`); la tabla completa (808/905, `analyTaxi*`, `getLongGpsStatus`) no se cubrió.
- Estilo policía (V9): flujos `isPolice`, `isDispatcher`, `#v9_settings`, esmap, `dispatch_tree` solo anotados.
- Claves ES ausentes en `lang_es.js` (sin texto): `searchTeam`, `eleLock`, `Speeding` y otras; marcadas como `[en]`/sin texto, no inventadas.
- Permisos exactos de rol policía/despachador, `isHaveRole(n)` (bits de `alarmParam_`) y `enableParam_` no se mapearon a nombres.
