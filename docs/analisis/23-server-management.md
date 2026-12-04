# 23 · Server Management (`ServerManagement/*`) — análisis para clonar con UI nueva

Fuente: espejo `.analysis/mirror/808gps/ServerManagement` (50 html + 50 js) + 40 html/js de diálogos que el espejo no traía (bajados por GET estático, no versionados), `nav-server.js`, `lang_es.js` (si falta la clave en es se cita `en:`), `endpoints_by_file.tsv` (incompleto: faltaban 14 endpoints REST/test-mailbox, añadidos aquí), lecturas GET de consulta en producción (solo forma de respuesta; **no se copió ningún valor de configuración, clave ni IP**). Servidor = producción: no se ejecutó ninguna escritura (ver incidente menor en §Riesgos).
Complementa `25-safety-seguridad-activa.md` y `24-reportes.md`.

Leyenda: **[CN]** = CHINA-ESPECÍFICO · **[ALTA|MEDIA|BAJA]** = prioridad para producto fuera de China · **[INF]** = inferido del código, sin confirmar en servidor · **[HUECO]** = sin código/respuesta verificable.

## 0. Convenciones transversales

- **Entrada**: `ServerManagement/ServerManagement.html` (menú raíz `server`, `privi=6`). Carga `StandardServerAction_serverConfig.action` (flags de licencia/módulos) y construye pestañas con `NavServer.getNav()` (`js/nav-data/nav-server.js`). Cada pestaña es un `<iframe>` con una subpágina (`pageManagement.addPage(name, título, url)`). Si `navLayout==="2"` no hay menú interno (el menú izquierdo del shell lo sustituye).
- **Flags de módulo** (`serverConfig`): `enableFence, enable3GFlow, enableMdvr, enableDvr, enablePad, enableSafety(num), enableAutoDown, enableSms, enableTracker, enableStorage, enablePhone, enablePlayback`. Gobiernan visibilidad: `enableSafety==1` → bloque Seguridad activa; `enableStorage` → Servidor de almacenamiento; `enableAutoDown` → Estación/Servidor de descarga.
- **Gates de rol** (en el JS del menú, **no** son privi numéricos): `isPolice()` oculta casi todo menos servidor/parámetros/función/mapa/idioma/navegación/db/usuarios; `isAdmin()` requerido para «Recuperación de vehículos eliminados»; `langType==='zh'` para Regiones administrativas; `isEnable905()` para «905 Function»; cookie `urlTtx=='1'` para Custom System Param/Config; `isEnableDebugEx()` para botones de edición en «Parámetros del sistema». Además cada usuario tiene `adminPermission` y `serverPermission` («Server Administration Rights», ver §N1) que se asignan desde «Autorización de usuario».
- **Transporte (todas las pantallas)**: la web usa `$.myajax.jsonGet/jsonPost/jsonGetEx/jsonPostEx` → **POST** form-urlencoded `json=<JSON urlencoded>` (+ `pagin=<JSON>` en los `*Ex`), cabeceras `jsessionId` y `csrfToken` (el token rota: se lee de la cabecera de respuesta `csrfToken` y se reenvía). Los listados Struts aceptan también GET (verificado). Cookie `JSESSIONID` vía `StandardLoginAction_sessionLogin.action?userSession=<jsession>`.
- **Respuesta estándar**: `{result:0, ...}`; `result!=0` → error (`cmsserver:1` ⇒ error del servidor C++ → `getServerErrorMessage`; `7` params incorrectos; `28` sesión ya existe). Listados: `{result, pagination:{currentPage,totalPages,pageRecords,totalRecords,startRecord,endRecord,nextPage,previousPage,hasNextPage,hasPreviousPage,primaryKey,sortParams}, infos:[...]}`. Flexigrid: `rp` = 15 por página en UI, ninguna columna ordenable (`sortable:false`). Respuestas **no cifradas** en esta instancia (si algún endpoint viniera cifrado: AES-128-ECB, clave `ttx123456Aes1234`).
- **Guardado de configuración global**: casi todo se **lee** con `StandardServerAction_reportConfig.action` (un único JSON de ~107 claves que alimenta ~25 pantallas) y se **escribe** con un `save*Config` por pantalla. Tras guardar, varias pantallas hacen `top.window.location.reload()` (el shell recarga: afecta menús/mapas/estilo).
- **Convención de valores**: banderas funcionales = cadena posicional `'0'/'1'` (un carácter por casilla, orden = orden de aparición; ver §D/E/F); campos compuestos separados por `;` o `|` (se indican abajo).
- **Claves reportConfig (nombres y tipo; valores no documentados)**: ver tabla de claves en §P.

## 1. Mapa del menú interno

| Pestaña (lang es / en) | `name` | Subpáginas (privi = `name`) | Gate |
|---|---|---|---|
| Servidor | `serverManagement` | Resumen · Login · Gateway · User · Media · Data · Storage(*) · DownStation(**) · DownServer(**) · IP en un clic · Login (duplicado `loginServer.html`) · Analysis | (*) enableStorage (**) enableAutoDown |
| Configuración de Parámetros | `parameterConfigManagement` | paramConfig · webChatConfig · storageConfig(OSS) · thirdPartyKeyConfig · parameter905Config(905) · muckFunctionConfig(no policial) · whiteList · SMSConfig · roadLevelConfig(no policial) · bindDomainNameIp | 905: `isEnable905`; muck/road: no policial |
| Application server parameters | `applicationConfigManagement` | deviceNetworkLibraryParam(no pol.) · statisticalReportParam · ruleBaseParam · customSystemParam(urlTtx) · customSystemConfig(urlTtx) | no policial |
| Configuración de funciones | `functionConfigManagement` | functionConfig(no pol.) · normalFunctionConfig | |
| Configuración de informes | `reportConfigManagement` | reportConfig · dailyReportStatistics | no policial |
| Evaluación de seguridad | `safetyEvaluationConfigManagement` | safetyEvaluationConfig · privacyAgreementConfig · userAgreementConfig | |
| Gestión de alarmas | `alarmManagement` | keyAlarmConfigEx · comprehenskeyAlarmConfig · keyAlarmConfig · wisdomScreenAlarmConfig(safety) · alarmPush · alarmSummary · violationAlarmType905 | no pol. salvo alarmPush; wisdom: enableSafety |
| Gestión de mapas | `mapConfigManagement` | Server.html?type=MapKeyUserConfig · mapConfig · geoCoderConfig (· reportFunctionConfig?type=mapShield **comentado**) | |
| Configuración de seguridad activa | `activeSafeManagement` | alarmCustomizeConfig · Server.html?type=alarmNameCustomizeConfig · systemParams/systemParams.html | enableSafety==1 y no policial |
| Regla personalizada | `ruleCustomizeConfig` | ruleCustomizeConfig.html | no policial |
| Navegación personalizada | `customizeNavigation` | customizeNavigation.html | |
| Gestión del área administrativa | `regionsManegeConfig` | RegionsManege/AllRegionInfo | no policial y `langType==='zh'` **[CN]** |
| Custom Lang | `customLangManege` | customLangManege/AllCustomLangInfo | |
| Actualización de la base de datos | `CreateIndexConfig` | createIndex.html | |
| Parámetros del servidor | `systemParams` | systemParams/systemParams.html (mismo html que bajo seguridad activa) | |
| Autorización de usuario | `UserAuthorize` | userAuthorize.html | |
| Third Party Session Management | `UserThirdSession` | userThirdSessionManagement/AllUserThirdSession | no policial |
| Vehicle Deletion Recovery | `vehicleRestore` | vehicleRestoreManagement/vehicleRestore | isAdmin y no policial |
| (legacy, bloque comentado) | `serverConfigManagement` | reportParamConfig · reportFunctionConfig · reportFunctionConfigure | **no accesible** en 7.33; ver §O |

Huérfanos (en carpeta, no enlazados desde el menú): `reportFunctionConfig.html?type=mapShield` (comentado). `loginServer.html` y `LoginServer.html` son idénticos (el menú los carga ambos con el mismo título «Servidor de inicio de sesión»).

---

## A. Servidor (`serverManagement`) — PRIORIDAD ALTA (núcleo operativo; el clon solo necesita lo que el despliegue use)

### A1 · Resumen del servidor — `AllServer.html` / `js/AllServer.js`
- **Propósito**: contadores total/online por tipo de servidor + estado del servidor de login.
- **Filtros/columnas**: ninguno (tarjetas): Login(estado online/offline) · Gateway · User · Media · Data · Storage(*) · Download(**) con «Total / En línea». Click en tarjeta salta a la pestaña del tipo (`switchServerPage`).
- **Endpoint**: `StandardServerAction_allserver.action` → `loginServerStatus:bool, serverGatewayCount/Online, serverUserCount/Online, serverMediaCount/Online, serverDataCount/Online, serverStorageCount/Online, serverDownloadCount/Online, enableStorage, enableAutoDown, result`. Verificado.
- **Permisos**: pestaña `AllServerManagement`. **Notas**: Storage/Download se ocultan según `enableStorage/enableAutoDown`; no hay Analysis en el resumen.

### A2 · Servidor de login — `LoginServer.html` (= `loginServer.html`) / `js/LoginServer.js`
- **Propósito**: ver/editar las direcciones públicas del servidor de login (a las que se conectan equipos y clientes).
- **Campos** (todos obligatorios `*`): Estado (solo lectura online/offline) · `lanAddress` Dirección LAN (IP, maxlen 32) · `deviceIp` WAN dispositivo 1 · `deviceIp2` WAN dispositivo 2 · `devicePort` (0-65535, maxlen 5) · `clientIp` WAN cliente 1 · `clientIp2` · `clientIp3` · `clientPort` (0-65535).
- **Validación**: `checkIPAddress` (IP v4/dominio) en las 7 direcciones; `checkPortValid`; **devicePort ≠ clientPort** (`server_errPortEqual`). `clientIp3` se rellena con `clientIp2` si viene vacío.
- **Acciones**: Guardar · «Recursos del servidor» (diálogo `serverResource.html?serverId=1`, 700x630, ver A5).
- **Endpoints**: `StandardServerAction_loginGet.action` → `{lanAddress,deviceIp,deviceIp2,devicePort,clientIp,clientIp2,clientIp3,clientPort,status:bool}`; `StandardServerAction_loginSave.action` (POST `json`: `lanip,deviceIp,deviceIp2,devicePort,clientIp,clientIp2,clientIp3,clientPort`). Sin paginación.
- **Notas**: cambia la dirección a la que reconectan MDVR/clientes → riesgo operativo alto; exigir confirmación y validar alcanzabilidad en la UI nueva.

### A3 · Listado de servidores — `Server.html?type=<T>` / `js/Server.js` (misma pantalla para 7 tipos)
- **Tipos** (`svrtype`): `GatewayServer`=2 · `UserServer`=4 · `MediaServer`=3 · `DataServer`=13 · `StorageServer`=5(*) · `DownServer`=7(**) · `AnalysisServer`=100. (`LoginServer`=1 existe en el mapeo pero tiene su pantalla propia.)
- **Filtros**: ninguno (salvo en alarmNameCustomize, ver H2). **Acción de barra**: «Agregar».
- **Columnas** (`infos[]`): Operador (acciones) · Asociado*(`relation`, solo Storage/Media) · Configuración de almacenamiento*(`storageSet`, solo Storage/Media) · Índice · Nombre `name` · Número `idno` · Estación DownLoad `station` (solo DownServer; = `area` resuelto con `allStation`) · Estado `status` (En línea si `svrSession!=null`) · Lan `lanip` · WAN dispositivo 1 `deviceIp` (para DownServer: «Wi-Fi (Dispositivo)») · WAN dispositivo 2 `deviceIp2` · Puerto dispositivo `devicePort` · WAN cliente 1/2/3 `clientIp/clientIp2/clientIp3` · Puerto cliente `clientPort`.
- **Fila completa devuelta** (verificada): `id,name,idno,area,type,lanip,deviceIp,devicePort,clientIp,clientPort,svrSession:{id,svrid,svridno,session,status,updatetime},deviceIp2,clientIp2,clientIp3,offlineTimeout,clientPortOther,authorizeCode,device1078Port,updateTime`.
- **Acciones por fila**: Editar · Borrar (confirmación «No es posible restaurar…») · «Proporción de recursos» (A5) · (solo Media) «Adelante» → streamServer (A6) · (Storage/Media) Asociar servidor (`OperationManagement/SelectInfo.html?type=stoRelation|mediaRelation`, 800x560 multi-select) y «Configuración de almacenamiento» (A7).
- **Endpoints**: `StandardServerAction_standardServerList.action?svrtype=N` (paginado flexigrid `page`,`rp`) ; `StandardServerAction_delete.action?idno=<idno>` (borrado; **no se probó**) ; `StandardServerAction_allStation.action` (lista de estaciones).
- **Permisos**: `GatewayServer, UserServer, MediaServer, DataServer, StorageServer, DownServer, AnalysisServer`. **Notas**: borrar un servidor en uso rompe equipos; la asociación (relation) vincula Storage↔Media en `stoRelation/mediaRelation` (endpoint en `OperationManagement`, fuera de este módulo **[HUECO]**).

### A3b · Alta/edición de servidor (diálogo) — `serverinfo.html` / `js/serverinfo.js` (480x630)
| Campo (id → JSON) | Tipo | Oblig. | Validación | Aplica a |
|---|---|---|---|---|
| `name` → `name` | texto 1-32 | sí | no vacío, ≤32 | todos |
| `idno` → `idno` | alfanumérico 1-32 | sí | letras/números | todos |
| `stationList` → `area` | select (estaciones) | sí (DownServer) | | solo svrtype 7 |
| `lanAddress` → `lanip` | IP/host ≤64 | sí | `checkIPAddress` | todos |
| `deviceIp`,`deviceIp2` | IP ≤64 | sí | idem | todos |
| `devicePort` | entero ≤5 díg. | sí | 0-65535 | todos |
| `clientIp`,`clientIp2` (`clientIp3` opcional) | IP ≤64 | sí/sí/no | idem | todos |
| `clientPort` | entero | sí | 0-65535 | todos |
| `clientPortOther` | texto ≤128 | no | «Puerto (Cliente) Más» | solo Media(3) |
| `device1078Port` | texto ≤64 | sí | «1078 Puerto de dispositivo» | solo Media(3) |
| `authorizeCode` | texto ≤64 | no | «Contraseña de la empresa» | solo Media(3) |
| `offlineTimeout` | entero (s) | — | default **180 (Gateway)**, 60 (resto) si 0/null | Gateway/… («Dispositivo sin conexión (S)») |
| `timeOut` | entero (s) | — | «Duración del tiempo de espera» | solo DataServer(13), se guarda en `offlineTimeout` |
- **Endpoints**: `StandardServerAction_get.action?idno=` (carga), `StandardServerAction_add.action` y `StandardServerAction_save.action` (POST `json` con los campos anteriores + `svrtype`). `allStation.action` (selector).

### A3c · Estación de descarga (DownStation) — `Server.html?type=DownStation` + `serverdownstation.html` (500x250) **[ALTA solo si se usa descarga automática Wi-Fi; resto MEDIA]**
- **Columnas**: Operador · Índice · Nombre del servidor `name` · SSID `ssid` (300 px). Acciones: Agregar/Editar/Borrar (`id`).
- **Campos diálogo**: `name` (obligatorio), `ssid` (obligatorio), `type=2` fijo.
- **Endpoints**: `StandardServerAction_standardStationList.action` (listado paginado; fila `{id,name,position,ssid,ip,type}`), `getStation.action`, `addStation.action`, `saveStation.action`, `deleteStation.action?id=`.

### A4 · IP del servidor en un clic — `ServerIp.html` / `js/ServerIp.js` **[MEDIA]**
- **Propósito**: autodetectar IPs del host actual y reescribir las 6 direcciones del login a la IP pública detectada (instalación todo-en-uno).
- **Campos**: `lanAddress` y `deviceIp` (solo lectura, valores de BD) · `clientIp` select con las IP locales detectadas (`myIPLocal[]`) · `clientIp2` IP pública (`v4IP`, editable, obligatoria).
- **Acciones**: «Obtiene la IP del servidor actual» → `StandardServerAction_obtainIp.action` → `{v4IP, myIPLocal[]}` ; «Configurar la IP del servidor» → `StandardServerAction_SaveIP.action` (POST: `lanip=clientIp`, `deviceIp,deviceIp2,clientIp,clientIp2,clientIp3 = v4IP`). Aviso rojo si LAN seleccionada ≠ LAN en BD o WAN BD ≠ v4IP detectada. Precarga con `loginGet`.
- **Notas**: pisa **todas** las direcciones → peligroso en producción; en la UI nueva mostrar diff antes/después.

### A5 · Uso de recursos del servidor — `serverResource.html` / `js/serverResource.js` (700x630) **[MEDIA]**
- **Propósito**: CPU/RAM/hilos/handles del proceso y del sistema, con gráficas (ECharts) y refresco.
- **Endpoint**: `StandardServerAction_loadServerResourceUsage.action?serverId=<id>` → `{result, server:{sysCpuProcessors, ...}}` **[INF: campos exactos no verificados; etiquetas: núcleos CPU, memoria usada/total física/caché, handles, hilos, procesos, tiempo de ejecución, hora de inicio, uso CPU/RAM de servidor y sistema]**. `serverId=1` desde Login.

### A6 · Información de la transmisión (streaming) — `streamServer/streamServer.html` + `streamServerService.js` (1300x630, solo Media) **[MEDIA]**
- **Tablas**: izquierda «Información del servidor de transmisión»: Índice · Placa `vehicleNo` · Canal `channel` · Tipo de secuencia `streamType` · Hora de instalación `setupTime` · Tiempo (s) de vista previa `previewTime` · Estado `mediaStatus` · Amplio (M) `usedFlow`. Derecha «Mensaje dinámico»: Tipo de cliente `clientType` · Nombre `userName` · Cuenta `userAccount` · `previewTime` · `usedFlow`.
- **Endpoints**: `/server/stream/vehicle/info` y `/server/stream/user/info` (REST, param `serverIdNo`) **[HUECO: ver §Riesgos, REST no verificado]**.

### A7 · Configuración de almacenamiento (Storage/Media) — `StorageConfiguration.html` / `js/StorageConfiguration.js` (690x580) **[ALTA si se despliega almacenamiento propio]**
- **Propósito**: parámetros de disco/retención del servidor de almacenamiento o media (se leen y escriben **a través de CMS** hacia el servidor C++).
- **Secciones**: Administración de discos (tabla `letter, allRoom (MB), usedRoom, residual`; casilla activar por disco `DISK`/`ENABLE`) · Parámetro de video · Tarea de descarga.
- **Campos**: `AUTODELFLAG` select (0 Parar grabación / 1 Cubrir el archivo actual) · `RETAINSIZE` espacio reservado (MB) · `DISKWARNSIZE` espacio de advertencia (MB) · `DISKWARNFLAG` (0/1, se reenvía tal cual) · `DAYNORMAL` días de retención video normal (**15-730**) · `DAYALARM` días de retención alarma (**183-730**) · `DOWNTASK` descargas simultáneas · `SPLITTIME` duración de segmento en min (combo) · `DISKLIST[{DISK,ENABLE}]`.
- **Endpoint**: `StandardServerAction_serverStorageConfigInfo.action?getUrl=38&idno=<idno>` (leer) / `?getUrl=40&idno=` (guardar; POST `json` con los campos). Si el servidor no está online: «El dispositivo no está en línea»; `cmsserver:1` ⇒ mensaje de error del servidor.
- **Notas**: `getUrl` = código de comando del protocolo C++ (38=get, 40=set). Mismo html sirve para el tipo `mediaRelation` y se invoca desde la ficha de dispositivo (`vehiIdno/devIdno`).

---

## B. Configuración de parámetros (`parameterConfigManagement`)

### B1 · Parámetros generales — `paramConfigManagement/paramConfig.html` / `.js` (47 KB)
- **Propósito**: parámetros globales de plataforma. **Secciones y campos**:

| Sección | Campo UI | Clave save | Tipo / rango | Default | Consumidor |
|---|---|---|---|---|---|
| Estilo (solo policial: radios) | Estilo 1 Azul cielo · 2 Noche negra · 3 Verde pasto · 4 Oscuro · 5 Blanco | query `style` (+cookie `style`,`navStyle`) | enum 1-5 | 1 [INF] | tema del shell (`changeTheme.js`) |
| Nombre (policial) | Configuración con nombre | query `instr` (+cookie `configurationForName`) | radio | 0 | etiquetas «instrumento» policial **[CN]** |
| Reglas de mapeo / HTTPS | Puerto HTTPS Nginx / mapeo `6604:16604; 6605:16605` | `httpsMapHttpPort` (carga `{dataValue}`) | texto ≤200 | — | proxy de vídeo/Nginx |
| Puerto de envío web | `webSendingPort` | `webSendingPort` | entero ≤5 díg. | — | envío de comandos |
| Configuración nacional | País (`select_country.html` → `StandardUserAction_saveCountry.action?id=&name=`) | `countryConfig` | id país | — | localización **[MEDIA]** |
| Vídeo cerrado por defecto | `videoClose` Duración | `videoCloseTime` | entero ≤10 [INF s] | — | autocierre de preview |
| Condición online del vehículo | Tiempo en línea (h) `vehicleOnlineTime` ≤2 díg.; Kilometraje (km) `vehicleDriving` ≤10 díg. | `vehicleOnline`, `vehicleDriving` (carga: `vehicleOlTime`, `vehicleOlLicheng`) | enteros | vacío | lógica de «vehículo online» |
| TTS lista blanca | Cuentas en lista blanca (selector de usuarios) | `accountWhitelist` (ids `,`; **≤2048**) | — | — | TTS / transmisión de texto |
| Filtrado de contenido | `contentFiltering` («parámetros separados por barras verticales») | `textContentLimit` | texto ≤2048 | — | filtro de textos enviados |
| Código de autenticación | `authenticationCode` | `authenticationCode` | texto ≤200 | — | dispositivo facial bus escolar **[CN]** |
| Identificación del sistema | `systemIdentification`, `signatureKeyIdentification` | idem | texto ≤200 | — | plataformas superiores 809 **[CN]** |
| Inspección (809) | «Only the admin receives the subordinate platform whose check type is currently connected» | `adminRecvPlatformType1` | `"1"/"0"` | 0 | inspección 809 **[CN]** |
| Imagen de fondo del reproductor | upload (`WebuploaderAction_uploadImgV1Ex.action?path=playerBackgroundImg&fileName=playerBackground`; gif/jpg/jpeg/bmp/png) | `playerBackgroundImg` (nombre archivo) | imagen | — | fondo del player web |
| Contraseña por defecto (empresa/usuario/vehículo) | `vehiclePassword` | `vehiclePassword` | 4-16 car.; si `isCheck==1` regex `^(?=.*\d)(?=.*[A-Z])(?=.*[a-z])(?=.*[^a-zA-Z]).{8,16}$` | vacío | alta de cuentas/vehículos |
| Caducidad de contraseña | Habilitar + `expirationDays` + `reminderDays` (≤4 díg.) | `passwordModifyConfig` = `"<0\|1>;<exp>;<rem>"` | exp>0, rem>0, **exp>rem** si habilitado | `0;;` | login: forzar cambio/aviso |
| Autorización de usuario (whitelist) | Habilitar + usuarios (`whitelistLimitUser`, ≤4) | `LimitEnable` `"1"/"0"` + `StandardUserAction_savePermit808.action?isPermit=&selCompanyId=` | — | 0 | habilita autorización por usuario de funciones 808 |
- **Endpoints**: lectura `reportConfig`; escritura `StandardServerAction_saveParamsConfigEx.action?instr=<n>&style=<n>` (POST `json`); `StandardUserAction_savePermit808.action`; upload imagen; `StandardUserAction_saveCountry.action`. Tras guardar recarga el shell.
- **Permisos**: `parameterConfig`. **Notas**: tema/estilo y política de contraseñas viven aquí. Idioma **no** (es por usuario/sesión en login). **[ALTA]** contraseñas, vencimiento, TTS, tema; resto **[MEDIA/CN]**.

### B2 · WeChat / Email / Teléfono — `webChatConfig.html` / `.js` (35 KB)
- **Secciones** (se guardan juntas con `StandardServerAction_saveWebChatConfig.action`):
  1. **Informe empresa control conjunto (etiqueta negra) [CN]**: `enableBlackReport` + `dayBlackReport` + `monthBlackReport` → `blackReportConfig="<0|1>;<d>;<m>"`.
  2. **Libro de monitoreo Guangdong [CN]**: `enableGuangDongReport`, `dayGuangDongReport` → `guangDongReportConfig`.
  3. **Llamada telefónica (Aliyun Voice) [MEDIA]**: `alyCallAccessKeyId`, `alyCallAccessKeySecret`, `alyCallTemplateId` (≤2048).
  4. **WeChat (informes de seguridad) [CN]**: `wxProgramAppId, wxProgramAppSecret, appId, appSecret, templateId (alarma), templateIdByReport, templateIdByInspect` (≤60 c/u); horas de push `dayReport` (diario), `weekReport` (lunes), `monthReport` (día 1); lectura de hora con `GET /808gps/SafeReportPushController_getSafeReportPushConfig.action` → `{result, responseMap:{day,week,month}}`.
  5. **Suscripciones de correo [ALTA]**: `emailHost` (≤32), `emailPort` (≤6), tabla de buzones (`emailAddress`, `emailPassword`= «código de autorización») editable con diálogo `CustomEmaiAddressPasswordInfo.html` (valida formato de correo; ambos obligatorios), horas `emailDayReport/WeekReport/MonthReport`. Payload: `emailSubscriptionsPushData:{emailHost,emailPort,emailAddress:"a;b",emailPassword:"x;y",emailDayReport,emailWeekReport,emailMonthReport}` (listas con `;`, **contraseñas en claro en payload y en reportConfig**).
  6. **Bus escolar WeChat [CN]**: `schoolWxProgramAppId, schoolWxProgramAppSecret, schoolProgramAppId, schoolProgramAppSecret, schoolComingSoonTemplateID, schoolReachTemplateID, schoolPayByCardTemplateID` (≤60).
- **Botón «Enviar prueba»** de correo: `POST /test-mailboxAndSMS/mailbox` (host, puerto, buzón, código; REST fuera de Struts **[INF]**). Aviso «Guardar datos antes de probar».
- **Notas**: secretos (SMTP, AppSecret, AccessKey) viajan y se devuelven **sin cifrar** por `reportConfig`: en el clon, no devolver secretos al front (enmascarar y aceptar «sin cambio»).

### B3 · Almacenamiento de objetos (OSS) — `storageConfig.html` / `.js` **[ALTA]** (label «Configuración de Aliyun OSS»)
- **Campos**: `enableOSSConfig` · `ossType` combo: 1 Aliyun OSS, 2 Huawei OBS, 3 Tencent COS, 4 Baidu BOS, 5 Amazon S3, 6 China Mobile EOS, 7 China Telecom OOS, 8 Microsoft Azure Blob · `storageSpaceName` (bucket) · `authenticationKey` (≤128; no requerido si tipo 8) · `authenticationPrivateKey` (≤128) · `innerDomain` (intranet ≤128) · `outerDomain` (extranet ≤128; requerido salvo tipo 8) · `amazonSelector` región AWS (20 opciones) · `ordinaryFileLifeCycle` y `alarmFileLifeCycle` (≤4 díg., **10-2400** días, obligatorios).
- **Guardado**: `alyossconf = "0"` (deshabilitado) o `"<ossType>|<bucket>|<key>|<privateKey>|<innerDomain>|<outerDomain>|<ciclo normal>|<ciclo alarma>"` (tipo 5: 5º elemento vacío, solo outer). Endpoint `StandardServerAction_saveStorageConfig.action`. Carga: `reportConfig.alyossconf:dict`.
- **Consumidor**: servicio de archivos/evidencias (adjuntos de alarma, media); ciclos = TTL en el bucket.

### B4 · Claves de terceros — `thirdPartyKeyConfig.html` / `.js`
- **Campos**: `weatherPaid` (checkbox «Commercial Edition») · `weatherKey` (QWeather, ≤2048) · **Baidu OCR** `baiduorcAppId`, `baiduorcClientId`, `baiduorcClientSecret` (≤2048; listas por coma, **mismo nº de elementos en las tres** o aviso) · **Proveedores de tarjetas SIM** `cqjdApikey`, `cqjdPwd`, `szzyToken` (≤200 c/u) **[CN]**.
- **Guardado**: `StandardServerAction_saveThirdPartyKeyConfig.action` (`weatherKey, weatherPaid("1"/"0"), baiduorc*, cqjdApikey, cqjdPwd, szzyToken`). Carga: `reportConfig` (`weatherKey, weatherPaid, baiduorc*, simCardMerchantConfig:dict`).
- **Consumidor**: clima en mapa, OCR de licencias/placas, estado/saldo de SIM. **[MEDIA]** (clima/OCR), SIM **[CN]**.

### B5 · Configuración 905 — `parameter905Config.html` / `.js` **[CN]**
- **Campos**: «Pico de operación»: lista dinámica de rangos `HH:mm - HH:mm` (add/remove; `laydate` rango) → `peak`; «Turno de noche blanco»: `Turno de día`/`Tarde` rangos → `whiteEvening`; «Monitoreo de agrupación anómala en zonas no clave»: `enable`, `minimum_quantity`, `range_radius`.
- **Guardado**: `StandardServerAction_saveParameter905Config.action` (`{peak, whiteEvening}` cadenas `;`; carga `reportConfig.peak/whiteEvening:{dataValue}`). Solo si `isEnable905()` y no policial.

### B6 · Muck / DirtTruck — `muckFunctionConfig.html` / `.js` **[CN]**
- **Banderas** (`dirtyManagement`, cadena 0/1): 0 «Elevador abierto del juez de DirtTruck», 1 «Cubierta abierta del juez de DirtTruck». `StandardServerAction_saveMuckFunctionConfig.action`.

### B7 · Lista blanca de IP — `whiteList.html` / `.js` **[MEDIA]**
- **Campos**: `enable` (checkbox) · `ipList` textarea ≤4000 → `saveWhiteConfig` `{ipList, enable("1"/"0")}`; carga `whiteEnable`, `whiteList`. Consumidor: control de acceso por IP al login/API.

### B8 · SMS — `SMSConfig.html` / `.js` **[ALTA/MEDIA]**
- **Campos**: proveedor `smsProvider` (0 Alibaba Cloud SMS · 1 Amazon SMS) → `SMSType`; Aliyun: `AlySmsAccessKeyID, AlySmsAccessKeySecret, AlySmsRegionId` (default `cn-hangzhou`), `AlySmsSignName`, `AlySmsTemplateID` (plantilla push de alarma 661), `AlySmsNotLimit20` (quita el límite de 20 caracteres por parámetro); AWS: `AwsSmsAccessKeyID, AwsSmsAccessKeySecret, AwsSmsRegion` (default `us-east-2`).
- **Guardado**: `StandardServerAction_mergeSMSConfig.action`. **Prueba**: `GET /test-mailboxAndSMS/sms?phone=<tel>` (móvil no vacío; «Guardar datos antes de probar»). Carga `reportConfig.smsProvider, aly*, aws*`.

### B9 · Límite de velocidad por grado de vía (Aliyun IoT) — `roadLevelConfig.html` / `.js` **[CN]**
- **Campos** (texto ≤100, todos obligatorios, si no «Parameter cannot be null»): `platformCode, endpoint, regionId (default cn-hangzhou), accessId, accessKey, projectName, rolearn, devstatusTopicName, alarmTopicName, subId`. Guardado `saveRoadLevelConfig` `{roadLevelConfig:"v1|v2|…|v10"}`. Carga `reportConfig.roadLevelConfig:dict`.

### B10 · Dominio ↔ IP — `bindDomainNameIp.html` / `.js` **[MEDIA]**
- **Campos**: `enable` + `list` textarea ≤4000 («Domain Name IP List»). `saveBindDomainNameIpConfig` `{list, enable}`; carga `bindDomainNameIpEnable`, `bindDomainNameIpList`.

---

## C. Parámetros del servidor de aplicación (`applicationConfigManagement`) **[ALTA para operación del gateway; CN donde se indica]**

Las 3 primeras pantallas usan el helper declarativo `ApplicationConfig` (`applicationConfigManagement.js`): `addTabs(etiqueta, clave|[min,max], tipo, maxlen, ayuda, default)`; tipos `CheckBox` (1/0), `input` numérico con límites, `MultipleInput` (pareja min/max), `ComBobox`, `wdateInput`. Se **cargan** con `StandardServerAction_reportApplicationConfig.action` (sub-objetos `libMdvrNetIni808Config`, `ruleBaseParamConfig`, `statisticalReportConfig`) y se **guardan** con `merge*Config` (POST `json` = pares clave/valor de todos los campos; error «Illegal input» si min>max). Las claves son las de los `.ini` del servidor C++ (LibMdvrNet.ini / reglas / estadísticas). Consumidor: el servidor C++ (gateway/rule/report), no la web.

- C1 `deviceNetworkLibraryParam.html` → `mergeLibMdvrNetIni808Config.action`
- C2 `ruleBaseParam.html` → `mergeRuleBaseParamConfig.action`
- C3 `statisticalReportParam.html` → `mergeStatisticalReportParamConfig.action`

(`Rango` = límites de `enterDigitalRangeLimit`; `Default` = valor inicial; vacío = sin límite/sin default declarado.)


**deviceNetworkLibraryParam** (25 parametros)

| Etiqueta (en) | Clave | Tipo(maxlen) | Rango | Default | Nota |
|---|---|---|---|---|---|
| Filter after checking the same GPS time | CHECKSAMETIME | CheckBox |  | 1 | Default filter |
| Snapshot default resolution | DefaultResolution | input(3) | 1..8 | 8 | The default is 8:704*576; the range is 1-8, refer to the 8801 protocol of the 808 protocol, resolution parameters |
| Parking timeout | ParkLongTimeThreshold | input(3) | 0.. | 180 | Unit seconds, default 180 |
| Adas equipment parking timeout | AdasParkLongTimeThreshold | input(3) | 0.. | 180 | Unit seconds, default 180 |
| Do not generate ACC alarm | DisableAcc | CheckBox |  |  | Generated by default |
| Verify the time when the 808 driver clocks in | Check808DriverTime | CheckBox |  |  | No verification by default. After enabling it, it will compare the time reported when signing in and checking out. Only when it is greater than or  |
| Whether the 808-2011 protocol parses the door open state | Custom2011Door | CheckBox |  |  | No parsing by default |
| Whether the 808-2011 protocol resolves the empty overload status | Custom2011Load | CheckBox |  |  | No parsing by default |
| When the 905-2014 protocol is reported, it will be parsed according to | DefaultBj905 | CheckBox |  |  | No processing by default |
| Sleep analysis | StatusDefault905_2020 | CheckBox |  |  | No processing by default |
| Shield transparently transmitted data, no alarm, no storage | ShieldTransportData | CheckBox |  |  | Default unblocked |
| Whether to enable the support of the Ruiming 905 driver information pr | EnableRm905Driver | CheckBox |  |  | Not supported by default |
| Whether to regenerate the alarm when the ACC state changes | AccChangeRegenerateAlarm | CheckBox |  | 1 | Default regenerate |
| Replacement point generates an alarm | PatchGenerateAlarm | CheckBox |  |  | Default not generated |
| Replenishment point generates alarm trigger threshold | PatchAlarmInterval | input(4) | 0..1800 | 60 | Unit seconds, default 60, range 0-1800 |
| The supplementary transmission point generates an alarm, but does not  | DisablePatchAcc | CheckBox('') |  |  | Generated by default |
| Generate alarm using status bit in 809 position | PosStatusGenerateAlarm809 | CheckBox('') |  |  | Default not generated+' '+Note: After configuring this parameter, the alarm + alarm processing + attachment reported by the subordinate will be  |
| 0704 that is not a supplementary transmission does not need to be pars | Shield0704Normal | CheckBox('') |  |  | Default not generated |
| Shield 808 protocol 0x0200 extension ID=0xEA (DCR and DVR extension da | ShieldParaeDcrDvr | CheckBox('') |  |  | Default unblocked |
| Delivery upgrade package, each sub-package response waiting time | UpgradeWaitTimeMS | input('4') | .. | 3000 | The default is 3000 (milliseconds), do not wait when it is 0 |
| Mask active security alarm speed | IgnoreSafetyAlarmSpeed | CheckBox('') |  |  | Default unblocked |
| Whether to end the cumulative driving overtime alarm of the device on  | ENABLEDEVDRIVERTIMEOUTEND | CheckBox('') |  |  | Default no |
| 808tts send flag | DefaultTextFlag | input('3') | 0..255 | 12 | Default 12, range: 0-255; flag 0 digit: 1 emergency, 1 digit: reserved 2 digits: terminal information display 3 digits: terminal TTS broadcast and  |
| Disable door sensor alarm | DisableDoor | CheckBox('') |  | 1 | Disabled by default |
| Offline Fatigue Alarm | DevDisOnlineFatigueMode | CheckBox('') |  |  | Disabled by default: Delay 20 minutes (take system time) , Enable: Alarm when offline (take last GPS time) |

**ruleBaseParam** (20 parametros)

| Etiqueta (en) | Clave | Tipo(maxlen) | Rango | Default | Nota |
|---|---|---|---|---|---|
| Mapper Type | SOURCE | ComBobox |  | 0 | 0- NavInfo (Easy Weihang), 1,2- Kay Rucker (new/old version), 4- Black Mark (4D Graphics) (default is 0) |
| Mapper domain name | DOMAIN | input(255) |  | 'a.qqearth.com' | When the map provider type is 0, the default domain name is a.qqearth.com; when the map provider type is 1 or 2, the default domain name is pi.care |
| Mapper request port | ROADPORT | input(8) | .. | 81 | When the map provider type is 0, the port defaults to 81; when the map provider type is 1 or 2, the port defaults to 80; when the map provider type |
| Request speed limit | ROADSPEEDLIMIT | input(3) | .. | 20 | Unit km/h, the road speed limit value will be requested only when the speed is greater than or equal to this speed, the default is 20 |
| Road Speed Limit | ROADALARMSPEEDLIMIT | input(3) | .. | 20 | The unit is km/h, and the alarm will be generated only when the speed is greater than or equal to the speed threshold. The default is 20 |
| Warning speed limit for roads | ROADWARNSPEEDLIMIT | input(3) | .. | 20 | The unit is km/h, and the alarm will be generated only when the speed is greater than or equal to the speed threshold. The default is 20 |
| Ignore auxiliary road false alarms on highways below 40 | IgnoreHighAuxiliaryRoad | CheckBox |  | 1 | Default ignore |
| Report speed limit template parameters during road grade overspeed ala | TtsSendRoadSpeedLimitTemplate | input(8) |  |  | When sending to the TTS of the device, bring the current road speed limit value (use the alarm voice configured in the rule to match the template)  |
| GPS speed limit template parameters for road grade overspeed alarm and | TtsSendGpsSpeedLimitTemplate | input(8) |  |  | When sending TTS to the device, bring the current GPS speed limit (use the alarm voice configured in the rule to match the template) and the maximu |
| Repetir recordatorio | ROADALARMREMIN | CheckBox |  |  | Default no |
| Calibration Platform Overspeed Alarm | CHECKOVERSPEED | CheckBox |  |  | The default is no verification, and the platform overspeed alarm is judged by the overspeed value configured in the vehicle information, and the al |
| Alarm delay processing time range | ['HANDLEALARMDELAYSEC','HANDLEALARMDELAYSECMAX'] | MultipleInput(6) | 60..7200 60..7200 | [120,120] | In seconds, the minimum and maximum value of the delay processing alarm, both default to 120, and the value range is 60-7200 |
| Enable the function of adding attachments to alarm emails | EnableEmailAttachment | CheckBox |  |  | After enabling, the alarm needs to send an email, but when there is a capture or video task, it will be delayed for a certain period of time, and t |
| Attachment send wait time | EmailAttachmentWaitTime | input(3) | .. | 60 | Unit seconds, default 60 |
| Verification driver collection alarm | CHECKDRIVERALARM | CheckBox |  | 1 | Verification without driver ID, default verification |
| Mail Customization | EMailFmtCustom | CheckBox |  |  | Disabled by default (generic), enable: US Mail |
| The start of offline displacement alarm is the current GPS time | AbnormalGpsAlarmTimeCurGps | CheckBox |  |  | Default no |
| Delay sending speed limit value to device | DelaySendVehiSpeedLimit | CheckBox |  |  | The default is no. Note: Sending general responses and settings at the same time will cause the device not to respond |
| Does the forbidden rule generate 1135, 1136 events | MakeAreaAlarmEvent | CheckBox |  |  | No by default, 1135: Entering area event (platform), 1136: Exiting area event (platform) |
| Fatigue driving judges whether the GPS interval from rest to driving i | GpsIntervalRestSec | input(3) | 0..1200 | 0 | The default is 0, the value range is 0-1200 |

**statisticalReportParam** (62 parametros)

| Etiqueta (en) | Clave | Tipo(maxlen) | Rango | Default | Nota |
|---|---|---|---|---|---|
| Statistics Execution Time | Second | input(5) | 0..79200 | 5400 | 0-79200 seconds, default 5400 (1:30) |
| Days setting for each statistical data | DayCount | input(2) | 0..10 | 1 | Yesterday is the first day, the maximum is 10 days, the default is 1 (only yesterday) |
| Enable track discontinuity notification | NotifyTrackDisconn | CheckBox |  |  | No notification by default |
| Filter ACC off and speed to 0 when track discontinuity is enabled | NotifyTrackDisconnParkFilter | CheckBox |  |  | Disabled by default |
| Execution time | NotifyTrackDisconnSecond | input(5) | .. | 79200 | Default 79200 seconds (22 points) |
| Whether fuel quantity statistics calculate invalid GPS | CHECKUNVALIDGPS | CheckBox |  | 1 | Default is |
| Whether to check the fuel consumption per 100 kilometers | CHECKFUELCONSUMPTION | CheckBox |  |  | Default no |
| Scheduling Statistics | DISPATCHSTATISTICS | CheckBox |  |  | No statistics by default |
| Taxi Statistics | CZCSTATISTICS | CheckBox |  |  | No statistics by default |
| Mileage Increase Percentage | LiChengAddPercent | input(5) | ..99999 |  | Support decimal point, such as 0.1 means an increase of 0.1% |
| Filter the mileage of the specified speed | SpeedFilter | input(3) | .. | 0 | Default 0 does not filter |
| Plug-in statistics (TrackGPSLiCheng and RealGPSLiCheng are not unified | PatchTrackGpsLicheng | CheckBox |  |  | Default Unified |
| GPS Data Quality Statistics | ABNORMALGPSSTATISTICS | CheckBox |  | 1 | Default Statistics |
| Range of Valid Longitude Values | ['JINGDUMIN','JINGDUMAX'] | MultipleInput(10) | -180000000..180000000 -180000000..180000000 | [73550000,135080000] | Valid value range: -180000000~180000000, the default longitude minimum value is: 73550000, the maximum value is: 135080000 |
| Range of Valid Values for Latitude | ['WEIDUMIN','WEIDUMAX'] | MultipleInput(10) | -90000000..90000000 -90000000..90000000 | [3850000,53550000] | Valid value range: -90000000~90000000, the default minimum latitude value is: 3850000, the maximum latitude value is: 53550000 |
| Speed range | ['SPEEDMIN','SPEEDMAX'] | MultipleInput(3) | 0..160 0..160 | [0,160] | Unit: km/h, default minimum speed: 0, maximum speed: 160 |
| Height range | ['GAODUMIN','GAODUMAX'] | MultipleInput(6) | -200..6500 -200..6500 | [-200,6500] | Unit meters, default minimum height: -200, maximum height: 6500 |
| Direction range | ['DIRMIN','DIRMAX'] | MultipleInput(3) | 0..360 0..360 | [0,360] | Direction range is 0-360 |
| Judging that the ACC is off, the speed is 0, the speed of the driving  | ABNORMALGPSDISTANCE | CheckBox |  |  | No processing by default |
| Drift speed | DRIFTSPEED | input(3) | 0..160 | 160 | Unit: km/h, default 160 |
| Suspected Discontinuous Range | ['TRACKCONNNMIN','TRACKCONNNMAX'] | MultipleInput(4) | 2000..6000 2000..6000 | [2000,6000] | Unit meter, minimum 2000, maximum 6000 |
| Suspected number of discontinuities | TRACKCONNNCOUNT | input(2) | 0..10 | 3 | Default 3 times |
| Enable the monthly report statistics customized by Haimo | EnableHaiJuCompMonthly | CheckBox |  |  | Disabled by default |
| Enable fuel consumption calculation function (Xin Changyu) | EnableYouHaoCalc | CheckBox |  |  | Disabled by default |
| Enable Vision_Gps daily report statistics | EnableVisionGpsDaily | CheckBox |  |  | Disabled by default |
| Generate alarm based on supplementary GPS | PatchGPSGenerateAlarmHJ | CheckBox |  |  | Haiju customization, only counts some alarms, not enabled by default |
| Huanqi customization, statistics of all 808 alarms | PatchGPSGenerateAlarmHQ | CheckBox |  |  | No statistics by default |
| Automatic processing after an alarm is generated | PatchGPSAlarmAutoHandle | CheckBox |  |  | No processing by default |
| When retransmitting an alarm, the end time of the alarm is the last GP | PatchAlarmLastGPS | CheckBox |  |  | The default is the next GPS |
| Validation speed :80 | EnableCheckOverSpeed80 | CheckBox |  | 1 | Default Validation |
| Validation speed :90 | EnableCheckOverSpeed90 | CheckBox |  | 1 | Default Validation |
| Validation speed :100 | EnableCheckOverSpeed100 | CheckBox |  | 1 | Default Validation |
| Validation speed :110 | EnableCheckOverSpeed110 | CheckBox |  | 1 | Default Validation |
| Validation speed :120 | EnableCheckOverSpeed120 | CheckBox |  | 1 | Default Validation |
| Whether to verify invalid GPS when verifying overspeed | EnableCheckOverSpeedInvalidGPS | CheckBox |  | 1 | Default Validation |
| Real-time Statistics | StaticStatus | CheckBox |  |  | No statistics by default |
| Total Vehicle Types | VehiTypeTotal | input(5) | .. | 16 | Default 16 |
| Whether to ignore the vehicle mileage coefficient in the daily report  | IgnoreMileCoefficient | CheckBox |  |  | Default no |
| Ledger | EnableLedgerManagement | CheckBox |  |  | Disabled by default |
| GPS Outage Statistics | GPSSUSPENDSEC | CheckBox |  |  | No statistics by default |
| Record the time when ACC is turned on and off | ACCGPSTIME | CheckBox |  |  | No logging by default |
| Increase and improve the speeding alarm statistics, according to the M | ASSESSMEENTALARM | CheckBox |  |  | Disabled by default |
| Travel Timetable of Acceptable Vehicles | EnableNJNKTrip | CheckBox |  |  | Disabled by default |
| Working hours are only counted on ACC | ACCONWORKTIME | CheckBox |  |  | Disabled by default |
| Judging that the vehicle is offline | OFFLINETIMEOUT | input(4) | 180..1200 | 300 | Default 300, range 180-1200 |
| Time for loop monitoring | HLJMonitorMin | input(2) | 5..60 | 20 | (unit: minute, default is 20) range 5-60 |
| Number of vehicle monitoring per day | HLJMonitorTIMES | input(2) | 1..10 | 3 | (default 3 times) range 1-10 |
| Statistics of Prohibited Travel in Heilongjiang | EnbaleHLJNitghForbidDrive | CheckBox |  |  | No statistics by default |
| Alarm processing mode is 5 ignore statistics | IGNOREALARMHANDLESTATUS | CheckBox |  | 1 | Default ignore |
| Offline Displacement Time | OfflineShiftIntervalsTime | input(6) |  |  | Unidad Segundos |
| Offline Displacement Distance | OfflineShiftIntervalsDistance | input(6) | 1000.. |  | Unit meter, minimum 1000 |
| Alarm processing timeout configuration | AlarmSumHandleTimeOutSec | input(6) | 0.. | 0 | Unit seconds, default to 0 |
| Huabao oil volume come on | HuaBaoOilThreshold | input(3) | .. | 20 | Unit: L, default 20 |
| Huabao Oil Quantity Reduced Oil | HuaBaoStillOilThreshold | input(3) | .. | 30 | Unit: L, default 30 |
| YCZJ Customization | EnableYCZJCustom | CheckBox |  |  | Disabled by default |
| Mongo test mode | MongoTestMode | CheckBox |  |  | Disabled by default |
| Statistics Days | DayCountHistory | input(3) |  |  | Like 10 days |
| Statistics start time | DayHistory | wdateInput(10) |  |  | As in 2022-01-01 |
| Statistics by vehicle | DayVehi | input |  |  | License plate number, multiple license plates are separated by commas, such as Guangdong A0001, Guangdong A0002; Note: Both the car and the user ar |
| Statistics by User | DayUser | input |  |  | User name, multiple users are separated by commas, such as admin, test; Note: Both the car and the user are empty, which means all statistics |
| Whether to ignore GPS active state to calculate mileage | IgnoreGpsValidStatus | CheckBox |  | 1 | Default not ignored |
| Long time offline judgment time | LongTimeOfflineHour | input(6) | 0..87600 | 168 | Default 7 days, value = 7*24, unit hour, range: 0-87600 (= 3650*24, means 10 years), if it is 0, no alarm will be generated; if it is changed to 3  |

### C4 · Parámetros de sistema personalizados — `customSystemParam/customSystemParam.html` (solo cookie `urlTtx=='1'`) **[BAJA/INTERNO]**
- **Columnas**: Operador · Índice · Categoría `dataType` · Código `dataCode` · Valor `dataValue` · Descripción `dataDesc` · Create Time `createTime` · Actualizar `updateTime`. **Diálogo** (`customSystemParamsInfo.html`): `dataType`, `dataCode`, `dataValue` (textarea), `dataDesc` (textarea), `status=0`.
- **Endpoints REST**: `GET /server/queryPage?isCustom=1`, `/server/queryParamById/<id>`, `POST /server/mergeParam`, `GET /server/delDataType/<id>` (**no verificados**).

### C5 · Configuración de sistema personalizada — `customSystemConfig/customSystemConfig.html` (solo `urlTtx=='1'`) **[BAJA/INTERNO]**
- **Columnas**: Operador · Índice · `configCode` · `configValue` · Nombre `name` · Create/Update Time. **Diálogo**: `name`, `configCode`, `configValue`.
- **Endpoints**: `/server/queryConfigPage`, `/server/queryConfig/<id>`, `POST /server/mergeConfig`, `/server/delConfig/<id>`.

---

## D. Configuración de funciones (`functionConfigManagement`) — habilitar/ocultar menús y capacidades **[ALTA como patrón; el contenido es mayormente CN/OEM]**

Patrón común (D, E, F y B6): árboles de casillas «CheckBoxGroup» con buscador (`lineName`), expandibles; se guardan como **cadena `0/1` posicional**; se leen de `reportConfig`. Los textos mostrados abajo son los de `lang` (es, o `en` si falta) y pueden diferir del menú real que habilitan.

### D1 · Funciones (menús visibles) — `functionConfig.html` / `.js` (solo no policial)
- **Endpoints**: lectura `reportConfig`; escritura `StandardServerAction_saveCustomizeFunctionConfig.action` (POST: `configFunctionDataReport, cloudDisplayManagement, kanbanManagement, historyBack, safeManagement, operaManagement`; recarga el shell). Permiso `functionConfig`.
- **Filtro**: buscador de texto resalta/expande casillas coincidentes. **Acciones**: Guardar.

### D2 · Funciones generales — `normalFunctionConfig.html` / `.js`
- **Escritura**: `saveCustomizeFunctionConfig.action` con solo `commonManagement` (lectura de `commonManagementNew`). Permiso `normalFunctionConfig` (único visible para rol policial).

### Catálogo de banderas (D1 + D2 + E + F + B6; orden = índice)


**Funciones (menus visibles)** (`functionConfigManagement/functionConfig.js`)

- `configFunctionDataReport` = cadena 0/1 posicional (13 bits): 0=AI Safe; 1=AI Manage; 2=WisdomCar; 3=WisdomMuck; 4=809 Business Menu; 5=Official Car; 6=Safety Edu; 7=Safety CAL; 8=Report vehicle positioning information; 9=Epidemic Analysis; 10=City Platform; 11=Smart School Bus; 12=Autobús escolar
- `cloudDisplayManagement` = cadena 0/1 posicional (15 bits): 0=Pantalla de nube inteligente; 1=Pantalla de nube de seguridad; 2=Pantalla de supervisión; 3=Pantalla de la nube de taxi; 4=Pantalla de nube de DirtTruck; 5=Flujo hacia la pantalla grande; 6=Operate Screen; 7=Security Screen; 8=Muck Screen (New); 9=Operate Screen  + "(3D); 10=Security Screen  + "(3D); 11=Epidemic Screen; 12=Taxi Operation; 13=Taxi Revenue; 14=Combination large screen
- `kanbanManagement` = cadena 0/1 posicional (5 bits): 0=Panel de AI; 1=Panel de datos; 2=Panel de control diario; 3=Panel de supervisión; 4=Tablero de taxi
- `safeManagement (carga: safeManagementNew)` = cadena 0/1 posicional (16 bits): 0=Mango de seguridad activa; 1=Alarm Handle Analysis; 2=Alarm false positive query; 3=Alarm false positive analysis; 4=Comprehensive Key Alarm RPT; 5=Epidemic Analysis Rpt; 6=Identificación del controlador RPT; 7=Evidencia de seguridad activa; 8=Análisis de alarma; 9=Terminal Failure Schedule; 10=Retrato de riesgo de seguridad activo; 11=RPT de seguridad; 12=Personalizar OperationReport; 13=Informe de operación de control de riesgo inteligente; 14=CO. MonitorRpt; 15=Monitoring reports
- `historyBack` = cadena 0/1 posicional (1 bits): 0=Pista de seguridad
- `operaManagement (carga: operaManagementNew)` = cadena 0/1 posicional (26 bits): 0=DriverInfo; 1=Gestión de traspasos; 2=Transferir a la empresa matriz; 3=Línea de valla; 4=Informe de interrupción; 5=Información de la región; 6=Tarjeta SIM; 7=Información de la tarjeta IC; 8=Licencias de Conducir; 9=Manejo de Certificados de Transporte; 10=Licencia de automóvil en línea; 11=Asegurador; 12=Gestión de mantenimiento; 13=Gestión de accidentes; 14=Gestión de infracciones; 15=Suscripciones por correo electrónico; 16=Gestión de plataforma; 17=Gestión de banners; 18=Aviso de anuncio; 19=Expiration Reminder; 20=Custom Menu Group; 21=Common Use; 22=Zhejiang Standard Installation Prove; 23=Key area management; 24=Maintenance Management; 25=Wuxi Installation Report

**Funciones generales** (`functionConfigManagement/normalFunctionConfig.js`)

- `commonManagement` = cadena 0/1 posicional (75 bits en total; 0-24 variante PolicePlatform, 25-74 variante estandar; carga por `commonManagementNew`):
  - Variante policial (idx 0-24): 0=Máscara del código de verificación de inicio de sesión de la; 1=¿Verifica la API el inicio de sesión?; 2=Máscara de código complejo de verificación de inicio de sesi; 3=Pantalla de nube de visualización; 4=Gestión de documentos; 5=Envío de registros de control; 6=Ocultar el intercambio global de puntos, líneas y áreas; 7=Permitir monitor de caducidad del vehículo; 8=Expiration Reminder Management; 9=Eliminación de archivos multimedia del servidor; 10=Add the highest screen display configuration; 11=Cambiar contraseña para habilitar la verificación por SMS; 12=Disable APP login; 13=Turn off table fixed columns; 14=Alarm Repeat Processing; 15=Watermark Overlay; 16=Enable custom made geoo; 17=APP disables intercom listening; 18=Enable Rule Binding Company; 19=Login Mobile Verification Code; 20=Real Time Video Wasm Playback; 21=Preview channel Permissions; 22=Media Session Validation; 23=Download Session Number; 24=Enable Matching Vehicles Global Sharing
  - Variante estandar (idx 0-49 relativo): 0=Máscara del código de verificación de inicio de sesión de la; 1=Máscara de código complejo de verificación de inicio de sesi; 2=¿Verifica la API el inicio de sesión?; 3=Cambiar contraseña para habilitar la verificación por SMS; 4=modificar el número de teléfono móvil; 5=Disable APP login; 6=VehiIdno y el nombre de usuario tienen el mismo nombre; 7=Navigation Directory Configuration; 8=Mostrar el estado del vehículo de inspección; 9=Turn off table fixed columns; 10=Mostrar reglas de exceso de velocidad en la carretera; 11=Clasificación de alarmas de plataforma; 12=Alarm Repeat Processing; 13=Clear Processed Real-time Alarms; 14=Enterprise WeChat Alarm Push Configuration; 15=Desensibilización de la información personal del conductor; 16=Text Message Desensitization(I,*,I); 17=Ocultar el intercambio global de puntos, líneas y áreas; 18=Permitir monitor de caducidad del vehículo; 19=Compañía autorizada de filtro de usuarios ordinarios; 20=Los usuarios comunes no pueden modificar la información del ; 21=Eliminación de archivos multimedia del servidor; 22=Modificación de kilometraje diario; 23=Líneas en funcionamiento; 24=GPS Parsing Mileage; 25=Sichuan standard function; 26=Driver swipe card auto entry; 27=The team shows the company name under the report page; 28=Frequent reminders of the check; 29=Watermark Overlay; 30=Enable custom made geoo; 31=APP disables intercom listening; 32=Enable Rule Binding Company; 33=Fujian 809; 34=Real-time distribution of vehicles; 35=Modify fuel consumption; 36=ShangHai 809; 37=Login Mobile Verification Code; 38=Maximum speed and fatigue driving time limit; 39=Real Time Video Wasm Playback; 40=Preview channel Permissions; 41=Add the highest screen display configuration; 42=Alarm processing on superior platform; 43=Enable Excel formulas; 44=WeChat robot automatically authorizes when adding a vehicle; 45=Media Session Validation; 46=Download Session Number; 47=Including Level Alarms; 48=Display False Alarm; 49=Enable Matching Vehicles Global Sharing

**Informes habilitados** (`reportConfigManagement/reportConfig.js`)

- `vehicleDataReport` = cadena 0/1 posicional (20 bits): 0=Reporte de Manejo; 1=Kilometraje; 2=Detalle de Kilometraje; 3=Conducir el comportamiento RPT; 4=Velocidad de seguimiento RPT; 5=Detalle de Rastreo; 6=Night Driving Report; 7=Driving Trips Report; 8=Resumen de trabajo del vehículo; 9=Estadísticas de exceso de velocidad RPT mensual; 10=Straight/Curve Speeding Alarm Detail; 11=Abnormal Driving Behavior; 12=Driver RPT; 13=Device Report Rpt; 14=Informe ADAS; 15=Trip Detailed Report; 16=Parking Driving RPT; 17=Statistical details of passing vehicles; 18=Summary of passing vehicle statistics; 19=Detalle de Info. Emitida
- `otherDataReport` = cadena 0/1 posicional (18 bits): 0=En Linea / Fuera de Linea; 1=Multimedia; 2=Text, picture, audio, video reports; 3=Consulta de Data; 4=Análisis de posicionamiento RPT; 5=RET de comportamiento del usuario; 6=Entrega RPT; 7=Informe de seguimiento de rollo de tres días; 8=Análisis estadístico RPT; 9=Equipment MAC RPT; 10=Alarmas; 11=ESTADÍSTICAS preparadas por la POLICÍA; 12=Estadisticas; 13=Consulta; 14=Vehicle Driving Summary; 15=Identificación de tarjeta de identificación RPT; 16=Terminal registration log; 17=Vehicle Violation Statistics Report
- `ledgerReport` = cadena 0/1 posicional (17 bits): 0=Operational data (jibiao); 1=Monitor log (jibiao); 2=Company Violation Reporting (Jibiao); 3=Monitoring ledger (Shanghai standard); 4=Monitoring ledger (Zhanjiang); 5=Monitoring report (Chuanbiao); 6=Monitoring Report (Black Label); 7=Umbral de exceso de velocidad RPT; 8=Common Ledger; 9=Dynamic monitoring ledger; 10=24-hour Monitoring RPT; 11=Monitoring Report (Fujian); 12=Monitoring Ledger (Guangdong); 13=Assessment Management (Beijing); 14=Monitoring Ledger (Guangxi); 15=Monitoring Ledger (Xinjiang); 16=Monitoring ledger (Anhui)
- `vehicleSupervisionReport` = cadena 0/1 posicional (12 bits): 0=Speeding Class RPT; 1=Speeding Assessment Report in Vehicle Department; 2=Blind Spot Analysis Report; 3=Violación RPT; 4=Terminal drift detail list; 5=Fatigue Driving Level RPT; 6=RPT de control conjunto de red; 7=RPT de vencimiento del embargo; 8=Shutdown and Prohibition Report; 9=Level alarm report; 10=Offline Displacement Level RPT; 11=Early Morning Operation Level RPT
- `electricFenceReport` = cadena 0/1 posicional (3 bits): 0=Geocerca; 1=Estadísticas de viaje RPT; 2=Alarma de punto de ruta RPT
- `sensorDataReport` = cadena 0/1 posicional (14 bits): 0=Combustible; 1=Informe detallado de seguimiento de aceite; 2=Load Report; 3=Temperatura RPT; 4=Informe de control de la presión de los neumáticos; 5=Nivel de agua RPT; 6=RPT hacia adelante y hacia atrás; 7=Electronic Locks Rpt; 8=Passenger Statistics Report; 9=G-Sensor RPT; 10=OBD RPT; 11=IO Alarm RPT; 12=Door Magnetic Status Alarm RPT; 13=Passenger statistics report
- `regulatoryAssessmentReport` = cadena 0/1 posicional (12 bits): 0=Control de supervisión RPT; 1=Compañía de control conjunto de la red RPT; 2=Networked Joint Statistics; 3=Networked Joint Supervision Assessment; 4=Alarm Statistical Analysis; 5=Enterprise Alarm Processing Analysis; 6=Enterprise Operation Management Score; 7=Enterprise And Vehicle Spot Check; 8=Active Safety Statistics; 9=Dynamic Supervision Assessment; 10=Registro de supervisión de plataforma superior RPT; 11=Regulatory Reports (City Platform)
- `operationFaultReport` = cadena 0/1 posicional (7 bits): 0=Fallas; 1=Alarmas de Video; 2=Medios Almacenados; 3=Actualizacion de Dispositivos; 4=Informe de reparación; 5=Alarma de GPS interrumpida RPT; 6=Alarma falsa / positiva RPT

**Seguridad / evaluacion** (`safetyEvaluationConfigManagement/safetyEvaluationConfig.js`)

- `safeConfigDataReport` = cadena 0/1 posicional (12 bits): 0=Comprobación de la seguridad de la contraseña de la cuenta; 1=No se pudo bloquear el inicio de sesión de la cuenta; 2=La interfaz de inicio de sesión no muestra la API; 3=Cifrado AES de contraseña de inicio de sesión; 4=Habilitar política de seguridad de contenido; 5=Acceso a API prohibido; 6=Disable API Access; 7=API login interface can only use POST; 8=Turn off log management; 9=Enable security response headers; 10=API login password encryption; 11=Habilitar el dominio cruzado CORS

**Muck (DirtTruck)** (`paramConfigManagement/muckFunctionConfig.js`)

- `dirtyManagement` = cadena 0/1 posicional (2 bits): 0=Elevador abierto del juez de DirtTruck; 1=Cubierta abierta del juez de DirtTruck

**Notas**: los índices cambian entre versiones; el clon debe tratar la cadena como contrato versionado del servidor C++ (no reordenar). Varias banderas son de seguridad y aplican a todo el sistema: máscara de captcha, verificación API de login, SMS en cambio de contraseña, desactivar login APP, sesiones de media, watermark, desensibilización de datos personales y de SMS, CORS/CSP (ver §F1). Prioridad: seguridad/captcha/watermark/desensibilización **[ALTA]**; 809/ledger/escolar/muck/Chuan-Min-Hu **[CN]**.

---

## E. Informes (`reportConfigManagement`)

### E1 · Informes habilitados — `reportConfigManagement/reportConfig.html` / `.js` (no policial)
- **Propósito**: habilitar/ocultar cada informe del módulo de reportes (`24-reportes.md`) mediante banderas por grupo: `vehicleDataReport, otherDataReport, ledgerReport, vehicleSupervisionReport, electricFenceReport, sensorDataReport, regulatoryAssessmentReport, operationFaultReport` (lista en catálogo anterior). Escribe con `StandardServerAction_saveFunctionConfig.action` (POST con las 8 claves; también envía `map:0` heredado, ignorar). Permiso `reportConfig`. **[ALTA]** como mecanismo de habilitación de informes; ledgers/regulatory **[CN]**.

### E2 · Estadísticas diarias por ruta — `dailyReportStatistics.html` / `.js`
- **Campos**: «Configuración de estadísticas de carretera de ruta»: Habilitar (`dailyReportRouteIsEnable`) · Autorización de usuario (selector multi-usuario, `dailyReportRouteUser`) · Línea/área (selector, `dailyReportRouteArea`) · Ancho de línea `dailyReportRouteLineWidth` (default **100**, metros, obligatorio).
- **Endpoint**: `StandardServerAction_mergeDailyReportStatistics.action` (`{routeStatisticalConfig:{…}}` [INF: estructura exacta]). **[CN/MEDIA]**.

---

## F. Evaluación de seguridad (`safetyEvaluationConfigManagement`)

### F1 · Seguridad del sistema — `safetyEvaluationConfig.html` / `.js` **[ALTA]**
- **Banderas** `safeConfigDataReport` (12 bits, ver catálogo): comprobación de seguridad de contraseña de cuenta, bloqueo de login por fallos, ocultar API en login, cifrado AES de contraseña de login, habilitar CSP, acceso API prohibido, deshabilitar API, login solo POST, desactivar gestión de logs, cabeceras de respuesta de seguridad, cifrado de contraseña en API de login, **CORS**.
- **Campos de texto**: `crosUrl` (orígenes CORS permitidos), `fileType` (tipos de fichero permitidos en subida), `xssFilter` (patrón/lista de filtro XSS), `authenticationCode` (código de autenticación) — todos `trim`, sin límite declarado.
- **Endpoint**: `saveCustomizeFunctionConfig.action` (`safeConfigDataReport, crosUrl, fileType, xssFilter, authenticationCode`); carga `reportConfig.safeConfigDataReport` + `crosConfig:bool`. Permiso `safetyEvaluationConfig`.
- **Notas**: afecta a todo el servidor (puede romper clientes API si se activa «Acceso API prohibido»/«login solo POST»). Documentar defaults seguros en el clon.

### F2 · Acuerdo de privacidad — `privacyAgreementManagement/privacyAgreementConfig.html` / `.js` **[MEDIA]**
- **Campos**: checkbox habilitar + editor WYSIWYG (wangEditor; subida de imagen `POST /808gps/WebuploaderAction_uploadFileByTypegd.action?uploadType=eduCourseWangeImg&pageType=1`, máx. 1 imagen por vez, campo `upload`).
- **Guardado**: `StandardServerAction_savePrivacyAgreement.action` (`privacyAgreementReport` = 0/1, `wangeContent` = HTML **urlencoded**); carga `reportConfig.privacyAgreementConfig` = `"<0|1>;<contenido>"`. **Riesgo**: HTML libre → sanear (XSS) al mostrarlo.

### F3 · Acuerdo de usuario — `userAgreementManagement/userAgreementConfig.html` / `.js` **[MEDIA]**
- Idéntica a F2 con `savePrivacyAgreement→saveUserAgreement`, `userAgreementReport`, `userWangeContent`, `reportConfig.userAgreementConfig`.

---

## G. Gestión de alarmas (`alarmManagement`)

Todas las pantallas G1-G7 son un **selector de tipos de alarma** (árbol con casillas por categoría, «Sel o No-Sel: todos / ninguno», generado por `AlarmManager.initObject(<modo>)` de `808gps/js/alarmManager.js`; categorías: velocidad/fatiga, operación, geocerca, sensores, otras, seguridad activa…). Valor guardado = lista de IDs de alarma separada por coma (`"-1"` = todas). Respuesta de carga `info.dataValue` (o `info.sAlarm`, `info.armString`). Sin filtros ni tablas. Cada una tiene un botón Guardar y se guarda por POST `json`.

| # | Pantalla (es/en) · html | Modo `initObject` | Guardar | Leer | Campo | Valida |
|---|---|---|---|---|---|---|
| G1 | Configuración personalizada de alarmas clave (reporte de seguridad/ controladores en red/ tramitación de alarmas) · `keyAlarmConfigEx.html` | `'dailySummaryEx'`, excluye 542, 543 | `StandardServerAction_saveKeyAlarmConfigEx.action` | `getKeyAlarmConfigEx.action` | `summaryAlarm` | — |
| G2 | Config. personalizada alarmas clave comprehensivas · `comprehenskeyAlarmConfig.html` | `10`, excluye 632 y categoría `activeSafetyTmps` | `saveComprehenKeyAlarmConfig.action` (POST `json`) | `getComprehenKeyAlarmConfig.action` | `alarms` | **al menos 1** alarma («Keep at least one Alarm») |
| G3 | Config. alarma clave del informe de seguridad · `keyAlarmConfig.html` (idéntica a G1; título «…Customized configuration of key alarms for security management/reporting») | `'dailySummaryEx'`, excluye 542, 543 | `saveKeyAlarmConfig.action` | `getKeyAlarmConfig.action` | `summaryAlarm` | — |
| G4 | Personalización de alarmas WisdomScreen · `wisdomScreenAlarmConfig.html` (solo `enableSafety`) | `'wisdomScreenAlarm'` (11, 49, 428, madrugada, …) | `saveWisdomScreenAlarmConfig.action` | `getWisdomScreenAlarmConfig.action` → `{info:{dataValue}, names:{}, langNames:{}}` | `summaryAlarm` | — | 
| G5 | Configuración de envío de alarma · `alarmPush.html` (visible también al rol policial) | `10` | `alarmPushConfig.action` (**es el guardado**, no una consulta) | `loadAlarmPushConfig.action` → `{info:{armString}}` | `armString` + `accountID=0` | — |
| G5b | Config. de alarma predeterminada de WeChat · `alarmPush.html?type=wechat` (bloque **comentado** en menú 7.33) | `10` | igual + `type=wechat` | `loadAlarmPushConfig.action?type=wechat` → `info:str` | `armString`, `type` | — |
| G6 | Estadísticas de alarmas personalizadas · `alarmSummary.html` | `10` | `saveAlarmSummaryConfig.action` | `getAlarmCustSummary.action` → `{info:{id,uid,alarm,sAlarm}}` | `summaryAlarm` (se lee `sAlarm`) | — |
| G7 | Tipo de alarma de infracción 905 · `violationAlarmType905.html` **[CN]** | `10` | `save905AlarmConfig.action` | `get905AlarmCustSummary.action` → `{info:{…sAlarm}}`/null | `summaryAlarm` | — |

- **Permisos** (`name`): `keyAlarmConfigEx, comprehensiveKeyAlarmConfig, keyAlarmConfig, wisdomScreenAlarmCustomizeConfig, alarmPushConfig, alarmSummary, violationAlarmType905, wechatAlarmPushConfig`.
- **Consumidores**: G1/G3 → informes de seguridad y procesamiento de alarmas clave (24/25); G2 → flujo de «Manejo de seguridad activa»; G4 → pantalla WisdomScreen; G5 → qué alarmas se envían (push/SMS/correo/WeChat) a cuentas; G6 → «estadísticas de alarmas»; G7 → informe 905.
- **Prioridad**: G1/G2/G5/G6 **[ALTA]** (selección de alarmas relevantes y envío), G3 **[ALTA]** duplicado de G1 (unificar en el clon), G4 **[MEDIA]**, G7 **[CN]**.
- **Notas / casos borde**: los IDs son los de `alarm_name_<id>` (ver catálogo en H1; ~236 tipos en `public.js:alarmClassification` + los de `AlarmManager`); `loadAlarmPush` de G4 hace `split(",|")` [INF: bug/formato]; G1 y G3 comparten datos conceptualmente pero endpoints distintos; en G2 `alarms` (no `summaryAlarm`). Linkage de alarmas (vídeo/captura/TTS por alarma) **no está en este módulo**: vive en las reglas (`ruleCustomizeConfig` → «Alarm linkage rule» id 13) y en las reglas de vehículo.

---

## H. Configuración de seguridad activa (`activeSafeManagement`) **[ALTA en general; protocolos provinciales CN]**

### H1 · Personalización del tipo de seguridad activa — `alarmCustomizeConfig.html` / `js/alarmCustomizeConfig.js` (39 KB)
- **Propósito**: elegir qué tipos de alarma ADAS/DSM/etc. aparecen en toda la plataforma (filtro global de alarmas de seguridad activa); reduce ruido y habilita sets por protocolo.
- **Estructura**: (1) bloque «Selección auxiliar» con 22 protocolos (bit `pro0x1…pro0x200000`, ver tabla) que **autoseleccionan** el conjunto de alarmas de ese protocolo; (2) 12 grupos de alarmas con casillas por tipo y nivel: **ADAS** (bit 1, 66 tipos), **DSM** (bit 2, 79), **TPMS** (bit 4), **BSD** (bit 8), **FD conducción intensa** (bit 16, 23), **SP posicionamiento por satélite** (bit 32, 6), **ID pruebas inteligentes/znjc** (bit 64, 10), **Identificación del conductor** (bit 128, 13), **Operación del vehículo** (bit 256, 6), **Fallo de equipo** (bit 512, 7), **Otra alarma** (bit 1024, 6), **AEBS** (bit 2048, 4) — cada grupo con «seleccionar todo». Toolbar: Sel todos / Limpiar todos / Guardar.
- **Protocolos** (id → bit): `pro0x1` Seguridad activa estándar (Su Biao) · `0x2` Shan Biao · `0x4` Bu Biao (883) · `0x8` 1078 Liao Ning · `0x10` Zhe · `0x20` Yu · `0x40` Chuan · `0x80` Ji · `0x100` Shanghai · `0x200` Guangxi · `0x400` Xinjiang · `0x800` Jiangxi · `0x1000` Hebei · `0x2000` Gansu · `0x4000` Heilongjiang · `0x8000` Foshan · `0x10000` Shandong · `0x20000` Xiang(Hunan) · `0x40000` Guangdong · `0x80000` Beijing · `0x100000` Tianjin · `0x200000` Jiangsu(2023). **[CN]** salvo que el producto soporte JT/T 808-1078 provinciales.
- **Guardado**: `StandardServerAction_saveReportConfigEx.action` (POST `json`: `{protocol:"600,601,602,…"}` lista de IDs de alarma marcadas; **al menos una** o «¡Seleccione el tipo de alarma!»); tras OK recarga `top.window.location`. Carga: `reportConfig.otherSetting.protocol` (`"-1"` = todas). Permiso `alarmCustomizeConfig`.
- **Catálogo de alarmas** (resumen; IDs = `alarm_name_<id>` en `lang`, generados en `public.js:alarmClassification`): ADAS 66 (600/601 colisión frontal L1/L2, 602/603 desvío de carril, 604/605 distancia, 606/607 peatón, 608/609 cambios frecuentes, 610/611 señales de tráfico, 612/613 barrera, 700/701 velocidad en curva, 728-733, 530-537 listas negra/blanca/autorización, 1207-1225 niveles 3 / límites de velocidad-altura-ancho-peso, 1211-1213 punto ciego, 1400-1403…) · DSM 79 (618/619 fatiga, 620/621 llamada, 622/623 fumar, 624/625 distracción, 626/627 anormal, 639-642, 644/645 agua, 702-711 no mira adelante/cinturón/sin conductor/manos fuera, 717-719, 734-739, 1226-1233 alcohol, 1408/1409, 845/846…) · Fierce 23 · Proximity 15 · DriverIdentification 13 · Znjc 10 · EquipmentFailure 7 · Satellite 6 · VehicleOperation 6 · Other 6 · ActiveBraking 4 · Tmps 1 (total 236 IDs únicos). El clon debe tomar el catálogo del servidor/lang, no codificarlo a mano.
- **Casos borde**: marcar un protocolo y desmarcar a mano alarmas sueltas es válido (la selección auxiliar solo marca); el guardado reemplaza todo; rol policial no ve el bloque de protocolos.

### H2 · Personalización del nombre de la alarma de seguridad activa — `Server.html?type=alarmNameCustomizeConfig` + `addAlarmNameConfig.html` (600x350)
- **Filtro**: texto «Nombre de alarma actual» (`name`, Enter/botón). **Acción de barra**: Agregar.
- **Columnas**: Operador · Índice · Idioma `langType` (1 Chino, 2 Chino TW, 3 Inglés) · Nombre actual `newName` · Nombre inicial `oldAlarmName` (= `lang.alarm_name_<alarmType>_default`).
- **Acciones**: Asociar/Modificar (diálogo) · Borrar (confirmación) `StandardServerAction_deleteAlarmName.action?id=`.
- **Diálogo**: `alarmType` (selector auxiliar con `selectAlarm.html`; opciones limitadas a las alarmas renombrables: 620 llamar, 626 anormal, 708 conductor no detectado, 710 manos fuera, 706 cinturón, 734 oclusión de sonda, 740 sobrecarga…, 17 opciones) **obligatorio** · `langType` (1/2/3) obligatorio · `newName` ≤40 obligatorio · `id` (en edición). Mensaje si el servidor no soporta la alarma: «¡El servidor actual no admite este nombre personalizado de alarma!».
- **Endpoints**: `StandardServerAction_loadAlarmNameConfigList.action` (paginado; fila `{id,alarmType,langType,newName,…}`), `saveAlarmNameConfig.action` (`{alarmType,newName,langType,id?}`), `deleteAlarmName.action`. Tras guardar/borrar, si el idioma coincide con el de la UI actualiza `parent.lang['alarm_name_<type>']` en caliente. **[MEDIA]**; el clon puede resolverlo con i18n de plataforma.

### H3 · Parámetros del servidor (diccionario de datos) — `systemParams/systemParams.html` + `systemParamsInfo` + `systemParamsDetail` + `systemParamsDetailInfo` **[BAJA/INTERNO]**
- **Lista** (`GET /server/queryPage`): Operador · Índice · Categoría `dataType` · Descripción `dataDesc` · Create/Update Time. Filtro: `dataType` (texto). Botones agregar/editar/borrar solo con `isEnableDebugEx()`; icono «Ver ítems» siempre.
- **Diálogo categoría** (`systemParamsInfo.html`): `dataType`, `dataDesc` (textarea) → `POST /server/addDataType` | `/server/updateDataType` (+`id`); `GET /server/delDataType/<id>`.
- **Ítems** (`systemParamsDetail.html`): `GET /server/queryParamsList?id=<id>`; columnas Operador · Data Code `dataCode` · Data Value `dataValue` · Descripción · Habilitar `status` (0=habilitado,1=deshabilitado) · Create/Update Time. Diálogo `systemParamsDetailInfo.html` (type add/view/edit): `dataCode`, `dataValue`, `dataDesc`, `status`, `parentId`, `dataType` → `POST /server/addDataCode` | `/server/updateDataCode`; `GET /server/delDataCode/<id>`; `GET /server/queryParamById/<id>`.
- **Notas**: REST nuevo (Java Spring, no Struts) **sin verificar en servidor (504)** [HUECO]. Es un diccionario clave/valor genérico (`isCustom=1` lo comparte C4).

---

## I. Gestión de mapas (`mapConfigManagement`)

### I1 · Claves de mapa del usuario — `Server.html?type=MapKeyUserConfig` + `addMapKeyConfig.html` (490x260) **[ALTA]**
- **Columnas** (`getMapKeyConfigList.action`, sin filtros ni alta): Operador (solo editar) · Índice · Nombre de clave `keyName` · Valor clave `key` (500 px). Ayuda: «key1, key2 (varios separados por comas)».
- **Tipos** `keyType`: 1 Google · 2 Baidu · 3 Google lado servidor (autorizado) · 4 Baidu lado servidor · 5/6 Autonavi (AMap) · 7 Bing · 12 SiWei (四维) · 18 Tianditu · 19 TTX · 20 Careland · 21 TomTom. En esta instancia el listado devuelve 9 filas (tipos 1, 2, 6, 7, 12, 18, 19, 20, 21).
- **Diálogo editar**: `key` (textarea, maxlength **1000**), `keyType` (hidden, define el título). Endpoints: `GET StandardServerAction_getMapKeys.action` (→ `keysInfo`, precarga), `POST saveKeys.action` (`{key, keyType}`).
- **Consumidor**: JS del mapa en cliente (las claves **se sirven al navegador**; en el clon: claves públicas restringidas por dominio y claves de servidor solo en backend). **No documentadas las claves reales.**

### I2 · Gestión de mapas (proveedores habilitados, centro, vial) — `mapConfig.html` / `js/mapConfig.js`
- **Campos**: (a) «Protección de mapas» (`shield.maps` bitmask, un bit por mapa; el orden de bits es el de la lista): 0 Baidu · 1 Google · 2 Bing · 3 Autonavi · 4 Baidu Off-line · 5 Google Off-line · 6 «Barra de mapa» (Careland) · 7 MapInfo · 8 OSM · 9 Google (2º) · 10 TianDi · 11 Mapa 3D · 12 BNMap (los bits 1 y alguno oculto por CSS `td-mapShield1`); (b) **Centro del mapa por defecto**: `mapCenter` (lat,lng; solo lectura, se elige en `ttxmap2.0.html?selectMapCenter=1`, 975x600) y `mapZoom` (entero); (c) **Interfaz SiWei [CN]**: `roadInfoUid, roadInfoUrl, speedLimitUid, speedLimitUrl` (texto ≤128) — **desactivado** (`&& false`) en 7.33.
- **Validación**: máscara resultante; si `(map & 2045)==2045` («Conserve al menos uno de estos tipos de mapas»); si `(map & 1917)==1917` («Can't keep only MapInfo map»). Oculto con `enableVietnam`.
- **Guardado**: `StandardServerAction_saveMapConfig.action` (`{map:<bitmask>, mapCenterData:{mapCenter,mapZoom}, roadInfoData:{roadInfoUrl,roadInfoUid,speedLimitUrl,speedLimitUid}}`). Tras OK: cookies `mapCenter`,`mapZoom` (365 d, path `/808gps`) + `LS` y recarga. Carga: `reportConfig.shield.maps`, `mapCenter:{dataValue}`, `mapZoom:{dataValue}`, `roadInfo*`. **[ALTA]** (qué mapas ofrece el selector).

### I3 · Resolución de ubicación (geocoder) — `geoCoderConfig.html` / `js/geoCoderConfig.js` (28 KB)
- **Campos**: `maxAnalysis` (nº máx. de GPS por llamada de resolución; **0 = sin límite**; solo dígitos) · `isEnable` (checkbox) + `useGeoCoderType` combo: `default` (Baidu) · `TTX` · `TTX(Global|Asia|Europe|Africa|America|Oceania|Singapore|Hongkong|Usa)` · `AMAP` Autonavi · `CMAP` · `BING` · `GMAP` · `TIAN` · `CARELAND` · `openstreetmap` (oculto en el combo) · `CTI`/`SITUO` (solo si `isEnableCustomMadeGeo`) con URL obligatoria → `cti`, `situo` · **servidor web de georresolución propio**: `lanip` (obligatorio IP), `clientIp` (obligatorio, acepta `*`), `clientIp2`, `clientIp3` (opcionales), `clientPort` (0-65535, obligatorio) · **servidores de resolución personalizados Baidu**: tabla Operador · `ip` · `port` (diálogo `CustomBaiduGeoCoderInfo.html`: IP y puerto obligatorios; se serializan como `ip:port;ip:port` en `customBaiduGeoCoderUrl`, + `customBaiduGeoCoderIsEnable`).
- **Guardado**: `StandardServerAction_saveGeoCoderConfig.action` (`{maxAnalysis, geoCoderData:{geoCoderIsEnable(1/0), useGeoCoderType, cti, situo}, webGeoCoderData:{lanip,clientIp,clientIp2,clientIp3,clientPort}, …custom Baidu}`). Si habilitado y tipo vacío / CTI o SITUO sin URL → aviso. Tras OK recarga. Carga: `reportConfig.geoCoderIsEnable/useGeoCoderType/cti/situo/openstreetmap/customBaiduGeoCoder*` + `otherSetting.maxAnalysis`. **[ALTA]** (dirección de calle en toda la plataforma; elegir proveedor global/OSM).

### I4 · (legacy) Protección de mapas — `reportFunctionConfig.html?type=mapShield` — **comentado en el menú**, sustituido por I2.

---

## J. Regla personalizada — `ruleCustomizeConfig.html` / `js/ruleCustomizeConfig.js` **[ALTA]**
- **Propósito**: elegir qué **tipos de regla** existen en el sistema (reglas de fatiga, límites de velocidad, geocercas, enlace de alarma, tareas programadas, etc.). Usuarios no administradores solo ven/operan las reglas habilitadas.
- **Estructura**: árbol de casillas por grupo (id negativo) y regla (id positivo) de `public.js:getRuleGroup()` (59 entradas):
  - Fatiga (-1): 1 regla de fatiga · 41 violación fatiga (aviso) · 42 vehículo en marcha con timeout diario.
  - Límite de velocidad (-2): 4 velocidad por área/periodo · 11 por tramo · 14 aceleración por vía (si rol 4) · 5 conducción nocturna · 58 niveles de sobrevelocidad · 39 exceso de velocidad · 40 nocturno · 15 posicionamiento anormal · 55 sobre-kilometraje · 56 botón de emergencia · 45 / 48 prohibido circular (Chuan/Hei Biao, bajo -2).
  - Sensores (-3): 31 rebasamiento · 19 ACC · 25 pantalla negra de cámara · 6 timeout de estacionamiento · 20 reporte de ubicación · 21 offline prolongado.
  - Identidad (-4): 17 reconocimiento · 22 verificación dinámica.
  - Región/ruta (-5): 2 prohibido entrar · 3 prohibido salir · 7 compensación de línea · 12 puntos clave · 27 línea de valla · 28 alarma agregada · 29 hotspot · 52 colisión · 49 zonas no clave.
  - Alarmas (-6): 13 enlace de alarma (linkage) · 16 nivel 2 · 24 recordatorio de manejo · 32 protección de alarma · 33 falsos positivos · 35 cinco niveles · 43 riesgo tres niveles · 44 manejo clasificado · 53 alarma frecuente.
  - Tareas (-7): 9 grabación temporizada · 8 foto temporizada · 10 descarga Wi-Fi · 30 TTS temporizado.
  - Otras (-8): 18 carretera temporal · 23 accesorio · 38 embargo por vencer · 51 recordatorio de expiración · 54 parada/prohibir operación · 57 estadística de pasajeros.
- **Guardado**: `StandardServerAction_saveRuleCustomizeConfig.action` (`summaryAlarm` = ids coma, `-1` = todas; ≥1 regla o «Please select at least one rule»). Carga: `getRuleCustomizeConfig.action` → `{info:{dataValue}}`. Permiso `ruleCustomizeConfig`.
- **Notas**: estos ids son los `ruleType` de los endpoints de reglas (`RulesManagement`): ver análisis de reglas. **El «linkage» de alarmas se habilita aquí (13) y se configura en cada regla.**

---

## K. Navegación personalizada (menús propios) — `customizeNavigation.html` + `navigationInfo.html` **[MEDIA]**
- **Tabla** (`listCustomizeMenu.action`, paginada): Operador · Índice · Nombre del menú `menuName` · Descripción `menuDesc` · Tipo `menuType` (0 Navegación, 1 Reportes) · URL `menuUrl`. Acción: Agregar · Ver · Editar · Borrar (`deleteMenu.action?id=`; confirmación).
- **Formulario**: `menuName` (obligatorio) · `menuKey` único (obligatorio; verifica con `checkCustomizeMenuKey.action?menuKey=` → «¡La tecla de menú existía!») · `menuType` (0/1) · `menuUrl` (obligatorio) · `menuIcon` + `menuPointIcon` (selector de icono) · `menuShowLocation` (0 Cliente, 1 Web, 2 Cliente/Web, 3 Tercero) · `menuOpenType` (0 popup, 1 página nueva, 2 iframe) · `menuDesc` · índice · **menú padre**: `menuFatherKey` + `menuFatherName` + `menuFatherIcon` (obligatorios si `menuType==1`; «¡Solo admite el menú secundario!») · ocultar para admin / cuenta maestra (`isAdminShow`, `isMasterShow`).
- **Endpoints**: `getCustomizeMenu.action?id=`, `saveCustomizeMenu.action` (`{id?,createTime?,menuName,menuDesc,menuKey,menuType,menuUrl,menuIcon,menuPointIcon,menuFatherKey,menuFatherName,menuFatherIcon,menuShowLocation,menuOpenType,…}`). Lista vacía en esta instancia. Permiso `customizeNavigationPage`.

---

## L. Regiones e idioma

### L1 · Gestión del área administrativa — `RegionsManege/AllRegionInfo.html` + `RegionInfo.html` + `MapMarkerSelector.html` **[CN]**
- **Columnas** (`POST /map_marker_region/list`): Operador · Índice · Nombre de marca `name` · Nombre del área administrativa `areaName` · Zona (padre) `parentName` · Actualizar `updateTime`. Acciones: Agregar/Editar (`/map_marker_region/merge`: `name` ≤100, `areaName` ≤64, código de área ≤100 ×2, `parentId` por selector `findAllMapRegion`, `id`), Borrar (`/map_marker_region/delete`), Exportar (`/edu_class/export` [INF: copiado de otro módulo, probablemente roto]). Solo visible con `langType==='zh'`.

### L2 · Idioma personalizado (Custom Lang) — `customLangManege/AllCustomLangInfo.html` + `CustomLangInfo.html` + `selectLang.html` **[MEDIA]**
- **Propósito**: sobrescribir textos de la UI por idioma sin tocar los ficheros `lang`.
- **Filtros**: `langType` (Chino 1 / Chino TW 2 / Inglés 3; es(?) según sesión) y nombre (`newLangName`). **Columnas** (`POST /user/lang/customize/list`, paginado): Operador · Índice · Tipo de idioma `langType` · Nombre personalizado `newLangName` · Nombre original `oldLangName` (+ `langKey`). Borrar `POST /user/lang/customize/delete` (`id`,`langKey`…).
- **Diálogo**: selector auxiliar (`selectLang.html`: lista paginada de claves originales `langKey`/`oldLangName`, buscador) · `langKey` · `newLangName` (≤1024, obligatorio) · `langType` combo. `POST /user/lang/customize/find` (`id`), `POST /user/lang/customize/merge`. Aplica en caliente al recargar. **Idioma/tema global del usuario no están en este módulo.**

---

## M. Actualización de la base de datos — `createIndex.html` / `js/createIndex.js` **[BAJA, operación de mantenimiento]**
- **4 bloques con rango de fechas** («Starting time/Finalizo»; error «¡El tiempo de inicio no será mayor que el tiempo de finalización!»): (1) **Actualizar índice de tabla de alarmas** (v≥7.13.0.1_0921; botón `btnSave`), (2) **Migración de datos de medios antiguos** (`btnSave_`), (3) **Migración de alarmas ADAS antiguas** (`btnSave_1`), (4) **Migración de alarmas personalizadas / datos de identidad del conductor** (7.33.0.1+, `btnSave_2`).
- **Endpoints**: `StandardServerAction_getCreatIndexStatus.action` → `{status:{index,move,adas,def}}` (1 = en ejecución; sondeo cada **5 s**; mientras corre se deshabilita y muestra «Migración de datos…»/«El servidor está ejecutando la creación del índice») ; `StandardServerAction_creatAlarmTableIndex.action?type=<n>&begin=<fecha>&end=<fecha>` (**escritura pesada**; **no probado**).
- **Notas**: trabajo de larga duración en servidor; exige confirmación y bloqueo de doble envío. No aplica a un clon nuevo salvo migración desde CMSV6.

---

## N. Usuarios y sesiones

### N1 · Autorización de usuario — `userAuthorize.html` + `editUserAuthorize.html` **[ALTA]**
- **Filtro**: `name` (cuenta/nombre; Enter). **Botón**: «Todos los usuarios». **Columnas** (`StandardUserAction_loadUsers.action?type=1`, paginado): Operador · Índice · Cuenta `account` · Nombre `name` · Empresa `company` · Permiso admin `adminPermission` · Derechos de administración del servidor `serverPermission`.
- **Diálogo editar** (`findUserAccount.action?type=edit&id=` → `user`; guardar `StandardUserAction_userAuthorize.action?id=`): checkboxes `adminPermission` y `serverManagementPermission`; **dependencia**: marcar «server» marca «admin»; desmarcar «admin» desmarca «server».
- **Notas**: este flag es el que da acceso al módulo Server Management (privi 6) a un usuario no-super. Plataformas gubernamentales (`isVehiInternet`) ocultan la columna de empresa.

### N2 · Gestión de sesiones de terceros — `userThirdSessionManagement/AllUserThirdSession.html` + `userThirdSessionInfo.html` **[MEDIA]**
- **Propósito**: crear **`jsession` fijos** para que sistemas externos llamen a la API sin hacer login (token de integración por usuario).
- **Filtro**: `name` («Nombre de usuario / jsession»). **Columnas** (`StandardServerAction_loadUserThirdSession.action`, paginado): Operador · Índice · Nombre de usuario `userName` · `jsession` (`session`). Acciones: Agregar · Editar · Borrar (`StandardApiAction_delUserSession.action?userSession=&jsessionId=<propio>`).
- **Diálogo**: usuario (selector, obligatorio) + `userSession` (texto ≤32, obligatorio, único: `result==28` → «Session number already exists»; `7` → parámetros incorrectos). Carga `StandardApiAction_findUserSession.action?userSession=&jsessionId=`; guarda `StandardApiAction_saveUserSessionEx.action?id=<accountId>&userSession=&jsessionId=`.
- **Notas seguridad**: el token se elige a mano y no caduca; el clon debe generarlos aleatorios, hash en BD y con expiración/alcance. Lista vacía en esta instancia.

### N3 · Recuperación de vehículos eliminados — `vehicleRestoreManagement/vehicleRestore.html` **[MEDIA]**
- **Filtro**: placa (`name`). **Columnas** (`POST /vehicleRestore/list`): Operador · Índice · Placa `vehiIdno` · Hora de eliminación `updateStr`. Acción «Restaurar» → diálogo `OperationManagement/VehicleInfoNew.html?vehicleRestoreId=<id>` (alta de vehículo prellenada). Solo `isAdmin` y no policial. REST **no verificado**.

---

## O. Legacy (no enlazado en 7.33; solapa con las pantallas actuales)

| html | Contenido | Guardado | Sustituido por |
|---|---|---|---|
| `reportParamConfig.html` / `js/reportParamConfig.js` (99 KB) | Monolito: contraseña por defecto, llamada Aliyun, `maxAnalysis`, WeChat (`wxProgramAppId…templateIdByInspect`), horas de push, SMTP (`emailHost,emailPort,emailAddress,emailPassword`), puerto HTTPS, peak/whiteEvening 905, estilo/nombre, imagen del player, caducidad contraseña, whitelist TTS, `roadInfoData`, `geoCoderData`, clima/OCR | `StandardServerAction_saveParamsConfig.action` (+ upload `WebuploaderAction_uploadImgV1Ex`) | B1-B10, I2, I3 |
| `reportFunctionConfig.html` / `js/reportFunctionConfig.js` (42 KB) | Funciones + mapas + informes + monitoreo + 905 + muck + seguridad en una sola pantalla (`configReportObj` 53 informes; `monitorManagement`, `monitor905Management`, `alarmDataReport`…) | `StandardServerAction_saveFunctionConfig.action` (+`crosUrl`, `map`) | D, E, F, I2 |
| `reportFunctionConfigure.html` / `js/reportFunctionConfigure.js` | Informes (8 grupos) | `saveFunctionConfig.action` | E1 |

Para el clon: ignorar; solo sirven para entender claves heredadas de `reportConfig` (`monitorManagement`, `monitor905Management`, `alarmDataReport`, `configReport`…).

---

## P. Claves de `reportConfig` (lectura global) — solo nombre y tipo

`StandardServerAction_reportConfig.action` (107 claves, sin cifrar; contiene **secretos** en claro: SMTP, AccessKeys, AppSecrets, OSS, claves de mapa/clima/OCR → el clon debe filtrarlas).
- Banderas posicionales (str): `commonManagement(New), safeManagement(New), operaManagement(New), kanbanManagement, cloudDisplayManagement, historyBack, configFunctionDataReport, dirtyManagement, monitorManagement, monitor905Management, vehicleDataReport, otherDataReport, alarmDataReport, ledgerReport, vehicleSupervisionReport, electricFenceReport, sensorDataReport, regulatoryAssessmentReport, operationFaultReport, safeConfig, safeConfigDataReport, reportConfig`.
- Mapa/geo: `shield(dict), mapCenter, mapZoom, roadInfoUid/Url, speedLimitUid/Url, useGeoCoderType, geoCoderIsEnable, customBaiduGeoCoderUrl/IsEnable, cti, situo, openstreetmap`.
- Login/IP: `lanip, clientIp, clientIp2, clientIp3, clientPort, whiteEnable, whiteList, bindDomainNameIpEnable/List, accountWhitelist(+NameStr), textContentLimit, LimitEnable, crosConfig(bool)`.
- Contraseñas/seguridad: `vehiclePassword, passwordModifyConfig, authenticationCode, identificationCode(dict), privacyAgreementConfig, userAgreementConfig`.
- Comunicación: `emailHost, emailPort, emailAddress, emailPassword, emailDay/Week/MonthReport, smsProvider, alySms*, awsSms*, aly Call*, wechatConfig(dict), schoolWechatConfig(dict), blackReportConfig, guangDongReportConfig`.
- Otros: `alyossconf(dict), weatherKey/Paid, baiduorc*, simCardMerchantConfig(dict), roadLevelConfig(dict), peak/whiteEvening(dict), otherSetting(dict: `protocol`, `maxAnalysis`…), playerBackgroundImg, videoClose, vehicleOlTime/Licheng, httpsMapHttpPort, webSendingPort, countryConfig, adminRecvPlatformType1, dailyReportRoute*, speedLimitUid…, result`.

---

## Q. Funciones pedidas que NO están en este módulo

| Tema | Dónde está en CMSV6 | Nota |
|---|---|---|
| Registros / logs (operación, login, dispositivos) | Reportes: `user-log` (Registro de Acciones Usuario, `swtichVehiNetInPage.html?objectType=8`), `userOnline-detail` (login de usuario), `userMedia-log`, `vehicleModify-detail`, `emailPushRecord`; desactivar gestión de logs en F1 | ver `24-reportes.md` |
| Licencias | No hay pantalla; solo flags `serverConfig` (`enableStorage, enableAutoDown, enableSafety…`) que el servidor C++ deriva de la licencia | [HUECO] |
| Copias de seguridad | No existe en la web; solo migraciones/índices (M) | [HUECO] |
| Idioma / tema global del usuario | Idioma: login y barra del shell; tema: `style` 1-5 en B1 (solo flujo policial) + `changeTheme.js`; textos: L2 | ver `10-login-shell.md` |
| Linkage de alarmas (acciones) | Reglas (`RulesManagement`) y config. de dispositivo | G5/J solo habilitan |
| Sonidos de alarma / niveles | En el shell/monitor (`alarmManager`, preferencias por usuario) | no en server mgmt |
| ADAS/DSM umbrales | Parámetros del **dispositivo** (ficha de vehículo), no del servidor; aquí solo qué tipos mostrar (H1) | ver `25-safety...` |

---

## R. Tabla resumen de endpoints

Método real en la web = POST `json=` (ver §0). `V` = forma de respuesta verificada con GET de consulta en producción · `C` = solo código · `E` = **escritura/acción, no ejecutada**. Prefijo `StandardServerAction_` salvo indicación.

| Endpoint (`.action` / REST) | Tipo | Pantalla | Params clave | Respuesta / campos |
|---|---|---|---|---|
| `serverConfig` | V lectura | shell/menú | — | flags `enable*`, `result` |
| `allserver` | V lectura | A1 | — | contadores por tipo + `loginServerStatus` |
| `loginGet` | V lectura | A2, A4 | — | IPs/puertos del login + `status` |
| `loginSave` | E | A2 | `lanip,deviceIp,deviceIp2,devicePort,clientIp,clientIp2,clientIp3,clientPort` | `result` |
| `obtainIp` | V lectura | A4 | — | `v4IP`, `myIPLocal[]` |
| `SaveIP` | E | A4 | `lanip,deviceIp,deviceIp2,clientIp,clientIp2,clientIp3` | `result` |
| `standardServerList` | V lectura paginada | A3 | `svrtype`, `page`, `rp` | `infos[]` (ver A3), `pagination` |
| `get` / `add` / `save` / `delete` | C / E | A3b, A3 | `idno`, campos de serverinfo | `result` |
| `allStation` | V lectura | A3, A3b | — | `stations[{id,name,position,ssid,ip,type}]` |
| `standardStationList` | V lectura paginada | A3c | `page`,`rp` | `infos[{id,name,position,ssid,ip,type}]` |
| `getStation` / `addStation` / `saveStation` / `deleteStation` | C / E | A3c | `id`, `name`, `ssid`, `type=2` | `result` |
| `loadServerResourceUsage` | C | A5 | `serverId` | `server{…}` |
| `serverStorageConfigInfo` | C / E | A7 | `getUrl=38\|40`, `idno`, body (ver A7) | proxy a servidor C++; `cmsserver`, `result` |
| `/server/stream/vehicle/info`, `/server/stream/user/info` | C | A6 | `serverIdNo` | filas de streaming |
| `reportConfig` | V lectura | ~25 pantallas | — | 107 claves (§P) |
| `reportApplicationConfig` | C lectura | C1-C3 | — | `libMdvrNetIni808Config, ruleBaseParamConfig, statisticalReportConfig` |
| `mergeLibMdvrNetIni808Config` / `mergeRuleBaseParamConfig` / `mergeStatisticalReportParamConfig` | E | C1-C3 | pares clave/valor | `result` |
| `saveParamsConfigEx` (`?instr=&style=`) / `saveParamsConfig` (legacy) | E | B1, O | ver B1 | `result` (recarga shell) |
| `saveWebChatConfig` | E | B2 | ver B2 | `result` |
| `saveStorageConfig` | E | B3 | `alyossconf` | `result` |
| `saveThirdPartyKeyConfig` | E | B4 | ver B4 | `result` |
| `saveParameter905Config` | E | B5 | `peak, whiteEvening` | `result` |
| `saveMuckFunctionConfig` | E | B6 | `dirtyManagement` | `result` |
| `saveWhiteConfig` | E | B7 | `ipList, enable` | `result` |
| `mergeSMSConfig` | E | B8 | `SMSType, Aly*, Aws*` | `result` |
| `saveRoadLevelConfig` | E | B9 | `roadLevelConfig` | `result` |
| `saveBindDomainNameIpConfig` | E | B10 | `list, enable` | `result` |
| `saveCustomizeFunctionConfig` | E | D1, D2, F1 | banderas + `crosUrl,fileType,xssFilter,authenticationCode` | `result` |
| `saveFunctionConfig` | E | E1, O | 8 grupos de informes | `result` |
| `mergeDailyReportStatistics` | E | E2 | `routeStatisticalConfig` | `result` |
| `savePrivacyAgreement` / `saveUserAgreement` | E | F2, F3 | `privacyAgreementReport,wangeContent` / `userAgreementReport,userWangeContent` | `result` |
| `getKeyAlarmConfig` / `getKeyAlarmConfigEx` / `getComprehenKeyAlarmConfig` / `getWisdomScreenAlarmConfig` / `getAlarmCustSummary` / `get905AlarmCustSummary` / `getRuleCustomizeConfig` | V lectura | G1-G7, J | — | `info{dataValue \| sAlarm}` |
| `saveKeyAlarmConfig(Ex)` / `saveComprehenKeyAlarmConfig` / `saveWisdomScreenAlarmConfig` / `saveAlarmSummaryConfig` / `save905AlarmConfig` / `saveRuleCustomizeConfig` | E | G, J | `summaryAlarm` (G2: `alarms`) | `result` |
| `loadAlarmPushConfig` | V lectura | G5 | `type=wechat`? | `info{armString}` (`info:str` en wechat) |
| `alarmPushConfig` | **E** (guardado) | G5 | `accountID,armString,type?` | `result` |
| `saveReportConfigEx` | E | H1 | `protocol` | `result` (recarga) |
| `loadAlarmNameConfigList` | V lectura paginada | H2 | `name`, `page`, `rp` | `infos[]` |
| `saveAlarmNameConfig` / `deleteAlarmName` | E | H2 | `alarmType,newName,langType,id` | `result` |
| `getMapKeyConfigList` | V lectura paginada | I1 | — | `infos[{keyType,keyName,key}]` |
| `getMapKeys` / `saveKeys` | C / E | I1 | `key,keyType` | `keysInfo` |
| `saveMapConfig` | E | I2 | `map,mapCenterData,roadInfoData` | `result` (recarga) |
| `saveGeoCoderConfig` | E | I3 | ver I3 | `result` (recarga) |
| `listCustomizeMenu` | V lectura paginada | K | `page`,`rp` | `infos[]` |
| `getCustomizeMenu` / `saveCustomizeMenu` / `deleteMenu` / `checkCustomizeMenuKey` | C / E | K | ver K | `result` |
| `getCreatIndexStatus` | V lectura | M | — | `status{index,move,adas,def}` |
| `creatAlarmTableIndex` | **E pesada** | M | `type,begin,end` | `result` |
| `loadUserThirdSession` | V lectura paginada | N2 | `name` | `infos[]` |
| `StandardApiAction_findUserSession` / `saveUserSessionEx` / `delUserSession` | C / E | N2 | `userSession,jsessionId,id` | `info`, `result` (28 duplicado) |
| `StandardUserAction_loadUsers?type=1` | C lectura paginada | N1 | `name` | `infos[]` |
| `StandardUserAction_findUserAccount` / `userAuthorize` | C / E | N1 | `id`, flags | `user` |
| `StandardUserAction_savePermit808` / `saveCountry` | E | B1 | `isPermit,selCompanyId` / `id,name` | `result` |
| `WebuploaderAction_uploadImgV1Ex` / `uploadFileByTypegd` | E upload | B1, F2/F3 | `path,fileName` / `uploadType,pageType`, campo `upload` | URL/nombre |
| `SafeReportPushController_getSafeReportPushConfig` (`/808gps/`) | C lectura | B2 | — | `responseMap{day,week,month}` |
| `/test-mailboxAndSMS/mailbox` · `/test-mailboxAndSMS/sms` | E (envía correo/SMS) | B2, B8 | host/puerto/buzón/código · `phone` | `result` |
| `/server/queryPage`, `/server/queryParamsList`, `/server/queryParamById/<id>`, `/server/queryConfigPage`, `/server/queryConfig/<id>` | C lectura (REST) | H3, C4, C5 | `isCustom`, `id`, paginación | `data` [INF] |
| `/server/addDataType` `/updateDataType` `/delDataType/<id>` `/addDataCode` `/updateDataCode` `/delDataCode/<id>` `/mergeParam` `/mergeConfig` `/delConfig/<id>` | E (REST) | H3, C4, C5 | ver pantallas | `result` |
| `/user/lang/customize/list` · `/find` · `/merge` · `/delete` | C / E (REST) | L2 | `langType,newLangName,id` | `data` |
| `/map_marker_region/list` · `/getInfoById` · `/findAllMapRegion` · `/merge` · `/delete` | C / E (REST) | L1 | ver L1 | `data` |
| `/vehicleRestore/list` | C lectura (REST) | N3 | `name` | filas `{id,vehiIdno,updateStr}` |

REST (`/server/*`, `/user/lang/customize/*`, `/map_marker_region/*`, `/vehicleRestore/*`, `/test-mailboxAndSMS/*`): llamados con `jsonGetEx/jsonPostEx` (`pagin`, `json`). En la prueba GET sobre `https://<host>/server/queryPage`, `/user/lang/customize/list`, `/map_marker_region/list`, `/vehicleRestore/list`, `/server/queryConfigPage` y bajo `/808gps/…` respondieron **504 (HTML)**: no son accesibles por ese camino con GET; quizá van por otro puerto/servicio o exigen POST/cabeceras. Quedan **[HUECO]**.

---

## S. Riesgos y huecos

**Hallazgos de seguridad (para el clon)**
1. `reportConfig` devuelve **secretos en claro** (SMTP, AccessKey/Secret de Aliyun/AWS/OSS, AppSecret de WeChat, claves de mapa, QWeather, Baidu OCR, SIM). La nueva API debe enmascararlos y aceptar «sin cambio».
2. Contraseñas de buzones SMTP y `vehiclePassword` se envían/guardan en claro (listas `;`). Cifrar en reposo.
3. `jsession` de terceros (N2) elegido a mano, sin expiración ni alcance; reemplazar por tokens de API.
4. Acuerdos HTML (F2/F3) son HTML libre → sanear al renderizar; `fileType/xssFilter/crosUrl` son listas libres sin validación.
5. Muchos `save*` hacen `reload` completo del shell y no validan permisos más allá del privi 6 (la autorización fina es `serverPermission` de N1). Exigir permiso por sección y auditoría.
6. Operaciones peligrosas sin confirmación (A2, A4 reescriben IPs de reconexión; M migraciones largas; A3 borrar servidor).

**Huecos / pendientes**
- **Endpoints REST** (`/server/*`, `/user/lang/customize/*`, `/map_marker_region/*`, `/vehicleRestore/list`, `/server/stream/*`, `/test-mailboxAndSMS/*`): 504 al GET; estructura inferida del código.
- `OperationManagement/SelectInfo.html?type=stoRelation|mediaRelation` (asociaciones Storage/Media) y `VehicleInfoNew.html` (restaurar vehículo): fuera de este módulo, sin endpoint documentado aquí.
- `loadServerResourceUsage` (A5), `mergeDailyReportStatistics.routeStatisticalConfig` (E2), `creatAlarmTableIndex type` (M): estructura exacta no verificada.
- `selectAlarm.html` (25 KB) se descargó pero no se detalló: selector de alarmas del diálogo H2 (mismo patrón que H1, usa `inintAlarm`).
- Catálogo completo de ids de alarma y de `AlarmManager.initObject` (modos `10`, `dailySummaryEx`, `wisdomScreenAlarm`): se cita solo por conteo; extraer desde `public.js`/`alarmManager.js` y `lang` al implementar.
- Textos en español: parte de las claves no existen en `lang_es.js` (se citó `en:`); el clon debe tener sus propias cadenas.
- Licencias, backups y logs no existen en este módulo (ver §Q).
- Alcance de «solo lectura»: ver incidente a continuación.

**Incidente menor de la prueba**: durante la verificación se llamó **por GET sin parámetros** a `StandardServerAction_alarmPushConfig.action` (que es el endpoint de **guardado** del envío de alarmas, G5; se confundió con el de lectura). Respondió `{"result":1}` (rechazado por falta de parámetros) y `loadAlarmPushConfig` sigue devolviendo lo mismo que antes (`info:null` para el usuario normal; la config wechat sigue existiendo), por lo que no se detecta cambio. Se recomienda que el dueño lo confirme si requiere certeza absoluta.

**Prioridad para el producto fuera de China (resumen)**
- **ALTA**: A (servidores, almacenamiento), B1/B2(correo)/B3/B7/B8, C (parámetros del gateway, filtrado a lo útil), D/E/F1 (habilitación de funciones, informes y seguridad), G1/G2/G5/G6, H1 (tipos ADAS/DSM, protocolos genéricos), I1-I3, J, N1.
- **MEDIA**: A4-A6, B4 (clima/OCR), B10, H2, K, L2, N2, N3, F2/F3.
- **BAJA/INTERNO**: C4/C5, H3, M, B9.
- **CHINA-ESPECÍFICO**: protocolos provinciales (H1), 905/809/ledger/Muck/escolar/Chuan-Min-Hu (B5, B6, D/E catálogos), WeChat y llamada/SMS Aliyun (B2/B8), SIM merchants (B4), SiWei/roadLevel (B9, I2), L1, G7, E2.
