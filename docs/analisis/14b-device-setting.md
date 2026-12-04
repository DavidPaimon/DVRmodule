# 14b. Location (parte 4): `808gps/deviceSetting/*` (configuración remota de equipos)

Fuente: re-espejo con sesión `.analysis/mirror_auth/808gps/deviceSetting/` (88 archivos) y el despachador `LocationManagement/js/monitorTreeMenu_ztree.js` (menú contextual del vehículo, líneas 140-530, 795-860, 960-1260, 3640-3770, 4135-4310, 7000-7260). Ningún archivo es una hoja del menú: todas son **diálogos que abre el menú contextual del vehículo** con `?jsession&devIdno&vehiIdno`. En el nuevo front viven en el diálogo «Configuración remota» (feature `dispositivo-remoto`), enchufado a `detailActions` de `weizhi`.

Convenciones comunes
- Todas las escrituras son **comandos al equipo** (espera hasta 70 s; el CMS reintenta lecturas 10 veces cada 200 ms en 41).
- Errores de los servidores C++ (`result` con `cmsserver=1`): 3/7 parámetro inválido · 21 equipo no existe · 22 fuera de línea · 23 sin respuesta · 8 sin permiso · 5 sesión vencida · 6 error del servidor.
- Las páginas originales hacen su propio `StandardApiAction_login` / `sessionLogin` / `getGateStoServer`: **no hace falta**, el BFF inyecta `jsession` y resuelve el host (`/api/gw/{user|storage|gateway}`).
- Quién ve qué (`monitorTreeMenu_ztree`): el CMS decide por **tipo de fabricante** del equipo (`factoryType` 34/35/41/43/44/66, `isCan808ParamConfig`, 905, `isMuckTruckNew`…). `Device` del nuevo front no trae `factoryType`: el diálogo ofrece el selector «Tipo de equipo» y el usuario elige (hueco H1).
- Privilegios (`userRole.js`): 651 parámetros · 658 combustible/peso · 660 nivel de agua · 659 control de vehículo · 224 multimedia · 2050 taxímetro. Pantallas de nicho: solo si el privilegio está **explícito** en `/auth/me`.

---

## 1. Protocolo 34 · Grabadora de ley (`34/setting.html`, `34/js/setting.js`, `ajaxrequest.js`)
- **Propósito**: datos del policía y codificación de grabación de la grabadora.
- **UI**: pestañas «Información de usuario» (5 inputs deshabilitados: nº policía ≤6, nombre ≤31, nº organización ≤12, nombre org ≤31, id producto ≤7) y «Información de codificación» (canal CH1..n; flujo principal: resolución/tasa; frames principal; flujo secundario: resolución/tasa; frames secundario; Guardar; aviso «guardar aplica a todos los canales» si hay >1).
- **Endpoints**: `StandardApiAction_deviceSetting?Type&DevIDNO&jsession` con cuerpo JSON. `600001` leer usuario → `{policeNo,policeName,organizedNo,organizedName,productIdno}`. `600002` leer codificación → `{recSRate, chns:[{m_rs:"1080P(8M),…", m_crs:"0", m_fr:"5,10,…", m_cfr:"5", s_rs, s_crs, s_fr, s_cfr}]}` (`*_rs`/`*_fr` listas separadas por coma; `*_crs` índice elegido). `600003` guardar `{chn, m_crs, m_rs, s_crs, s_rs, m_cfr, s_cfr}`; `m_rs/s_rs` = 3 si «1296», 0 si «1080», 1 si «720», 4 si «QVGA», 2 el resto. Si `recSRate>0` la tasa principal se copia a todos los canales.
- **Notas**: el original no guarda info de usuario (solo lectura). Mensajes `result`: 1 falso, 2 no hay USB, 3 sin login, 4 clave, 5 sin respuesta.
- **Huecos**: tabla de resolución→código inferida del texto (`getResolutionVal`).

## 2. Protocolo 35 · TTX móvil / visor (`35/setting.html`, script embebido)
- **Propósito**: video en vivo de baja resolución, WiFi y red del equipo.
- **UI**: 3 pestañas. «Parámetros en vivo»: canal, resolución, tasa de bits (flujo), frames. «WiFi»: SSID y contraseña. «Red»: tipo de red actual (solo lectura: 3G/WiFi/cableada/4G) + SSID, botones «Actualizar», «Cambiar a WiFi», «Cambiar a 4G».
- **Endpoints**: `deviceSetting` `700001` (leer vivo) → `{chns:[{chn, s_rs:"CIF,160K-240K|D1,480K-640K", s_crs:"CIF,160K", s_fr:"5-30", s_cfr}]}`; `700002` escribir `{chn, s_crs:"<res>,<flujo>", s_cfr}`; `700003` leer WiFi `{ssid,pwd}`; `700004` escribir `{ssid,pwd}`; `700005` leer red `{net:0..3, ssid}`; `700006` cambiar red `{net:1|3}`.
- **Notas**: el cuerpo original va como `json=encodeURIComponent(JSON)` en form; el BFF acepta JSON.

## 3. Protocolo 41 · Grabadora policial (`41/setting.html`, `41/js/setting.js`)
- **UI**: menú lateral «Codificación» / «Subflujo»; por canal; Guardar, Actualizar.
- **Endpoints**: `500011` leer codificación → `{chns:[{no, rec, a, r, fr, q, av, frr:"min,max", qr:"min,max", rs:"0,1,2,3"}]}`; `500012` escribir `{chns:[{no,a,fr,q,r,rec}]}` (siempre **todos** los canales); `500013` leer subflujo → `{chns:[{no, r, fr, br, frr, brr, rs}]}`; `500014` escribir `{chns:[{no,fr,r,br}]}`.
- **Campos**: grabar (0 cerrado/1 abierto), sonido (0/1; oculto si `av==0`), resolución (0 CIF,1 D1,2 720P,3 1080P, solo las de `rs`), frames y calidad (rango `frr`/`qr`), tasa KB/s (rango `brr`).
- **Notas**: lecturas se reintentan hasta 10 veces; validación «no vacío» en cada select.

## 4. Protocolo 43 · Retrovisor (`43/setting.html`, `43/js/setting.js`)
- **UI**: «Exceso de velocidad» (velocidad límite, duración s) y «Servidor» (ID equipo deshabilitado, IP, puerto numérico). Etiquetas del original son claves reutilizadas (sin sentido); se usan las del significado real.
- **Endpoints**: `800001` leer `{speedover,duration}`; `800002` escribir `{speedover,duration}`; `800003` leer `{devid,ipaddress,port}`; `800004` escribir `{devid,ipaddress,port}`.

## 5. Protocolo 44 · Cercas del equipo (`44/setting.html`, `44/js/setting.js`, `44/js/selectFence.js`)
- **UI**: tabla (nombre, tipo, actualización) con acciones por fila (ver, actualizar, borrar) y botones Añadir / Borrar seleccionadas. Máximo 8 filas (aviso «límite»). Diálogo «Añadir cerca» con lista de cercas del servidor tipo «prohibido entrar/salir».
- **Endpoints**: `deviceSetting 500015` leer `{infos:[{id,nm,ft,tm,aid,markId,param,at}]}`; `500016` añadir/actualizar `{fences:[{id,nm,aid,at,rad,ft,vt,vc,tm}]}` (`vt`=`param[6]` segundos de grabación, `vc`=`parseInt(param[7],2)` canales en bits); `500017` borrar `{fences:[{id}]}`. Apoyo: `StandardLoginAction_findArea?id=` (→`marker`), `StandardVehicleRuleAction_findRuleInfos?ruleId=` (→`markRuleInfo`, `error=1` no existe), `StandardVehicleRuleAction_getMapFenceRules?ruleType=forbidInto,forbidOut&existIds&type=1`.

## 6. Protocolo 66 · TTX ley H.264/H.265 (`66/setting.html`, `66/js/setting.js`)
- **UI**: codificación (264, 265 si `videoCodecCount>1`), resolución del códec elegido, frames (10-30), calidad (1 alta, 2 media, 3 baja), Guardar, Actualizar.
- **Endpoints**: `600002` leer → `{videoCodecCount, videoCodec, cameras_capability:[{camera_1:{codec:[{codec_n:{name,subResolution:"a,b"}}]}}], cameras:[{camera_1:{codec:[{codec_n:{name,subResolution}}]}}], videoChannle:[{channel_1:{subFrameRate,subQuality}}]}`; `600003` escribir el **mismo objeto** modificado (`videoCodec`, `codecName`, `subResolution` del códec, `subFrameRate`, `subQuality`).
- **Notas**: sin `videoCodecCount` la lectura se considera fallida.

## 7. Zonas y rutas JT/T 808-2019 (`areaOrLineSetting/*`)
- **Propósito**: áreas (`markType=3`) y rutas (`markType=2`) asignadas al terminal y su envío.
- **UI**: buscador por nombre, botones Añadir · Borrar en lote · Enviar en lote · Modificar en lote, casilla «Más» (columnas avanzadas). Tabla por fila: Enviar, Copiar a otros, Borrar (y Editar solo para integrador especial `isShenZhenQiangHong`). Columnas: envío, nombre, tipo escombrera (solo `isTruck`: 1 obra, 2 zona restringida, 3 vertedero, 4 límite de velocidad, 5 parqueo), no abrir puertas, apagar comunicación, recoger GNSS, longitud O, latitud S, avisar plataforma entrada/salida, avisar conductor entrada/salida, juzgar por hora, todos los días, inicio, fin, límite de velocidad, vel. máx, vel. máx. nocturna, duración s, tiempo de marcha (solo rutas), mín/máx s, ancho de vía m (≤255), días de la semana (bits 0-6), solo noche, umbrales anormal/exceso/crítico, duraciones, paro, parada, estancia. Edición en la propia celda (auto-guardado) con validación inicio<fin.
- **Endpoints**: `regionalSettingAction_listSettings?devIdno&markType` (→`infos`), `regionalSettingAction_find?id`, `regionalSettingAction_updateEntity` (auto-guardado de celda), `regionalSettingAction_merge` (POST array `{type,deviceIdno,mapMarkerId,mapMarkerType,lngType,latType,fenceName,vehicleId,status:0}`), `regionalSettingAction_send?id&markType` (ids por coma), `regionalSettingAction_sendToOther?id&markType` (cuerpo: equipos), `regionalSettingAction_delete?id&markType`, `regionalSettingAction_batchUpdate?id` (POST campos marcados), `StandardVehicleRuleAction_listMark?markType&tabType` (catálogo de marcas), `StandardLoginAction_sessionLogin`.
- **Notas**: `lngType=1` si todas las longitudes ≤0; `latType=1` si todas las latitudes ≤0.
- **Huecos**: el editor de mapa (`addAreaOrLine`) dibuja marcas; aquí solo se **asigna** desde el catálogo (listMark). Respuesta de `updateEntity`/`find` inferida (H2).

## 8. Combustible/peso y nivel de agua (`weight/*`)
- **Propósito**: calibración de sensores de peso (escombro) y de nivel de agua.
- **UI**: tabla «escala del sensor / valor correspondiente» con alta, edición y borrado; entradas: peso a plena carga (0-260), carga máxima / cambio (1-260, por defecto 10), umbral de cambio; Guardar y «Guardar en otros» (selector de vehículos).
- **Endpoints**: `StandardApiAction_getOilConfig?devIdno` → `{deviceYouLiang:{id,re:"a,b,c",oil:"x,y,z",fl,nc,extendParam1}}`; `saveOilConfig?devIdno` (POST `{id,did,nt:0,nc:cambio×1000,re,oil,fl,tp:1,extendParam1}`); `saveOtherOilConfig?devIdnos=a,b` (mismo cuerpo sin id); agua: `getWaterConfig`, `saveWaterConfig` (`{id,did,nt:0,nc,re,oil,tp:1}`), `saveOtherWaterConfig` (`tp:3`). `VehiAction_getUserVehicleForTree` solo para el selector.
- **Reglas**: los pares (escala, valor) deben ser **estrictamente crecientes** en ambas columnas; se ordenan al insertar; valores mostrados = `oil/1000`; escala 1-100000, valor 0-260. Defecto del original: al editar filtra con `&&` (borra de más); aquí se reemplaza la fila exacta.

## 9. Parámetros de seguridad activa «subiao» (`subiao/setting.html`, `setting_guobiao.html`, `js/setting.js`)
- **Propósito**: parámetros del sistema de seguridad activa (ADAS/DSM, T/JSATL12 y variantes provinciales) por **grupos de parámetros** del terminal.
- **UI**: 25 pestañas (ADAS 62308, DSM 62309, presión de neumáticos 62310, ángulo muerto 62320+62311, deslumbramiento 62464, conducción brusca 62320, reconocimiento inteligente 62312, servidor principal 65281, servidor de respaldo 65282, alarma nocturna 61441+61442, comparación de conductor 61673, captura de conductor 61674, Heilongjiang 57656/57657/57664/57665, Hunan ADAS 62308/DSM 62309/inspección/comparación/captura, versión de protocolo 62320, monitoreo de carga 62322, límite de altura 62323, decisión de cambio de carril 62311) con Guardar y «Guardar en otros». `setting_guobiao.html` = misma pantalla con `ExtendedProtocol`.
- **Endpoints**: `StandardHttpSendAction_getParm?DevIDNO` POST `{PLIST:["62311"]}` → `{result:0, P62311:{P1:…,P2:…}}`; `StandardHttpSendAction_setParm?DevIDNO&ExtendedProtocol` POST `{"P62311":{P1,P2,ExtendedProtocol}}`. `StandardHttpSendAction_getDevInfo?DevIDNO` (estado/versión de periféricos ADAS/DSM/TPMS/BSD…).
- **Huecos H3**: las ~214 KB de HTML mapean `P1..Pn` por **posición de fila**; no hay etiquetas por parámetro extraíbles de forma fiable. Se implementa un editor por grupo (ID + nombre de pestaña) que lee `PLIST`, lista `P1..Pn` devueltos y envía **solo los cambiados**. Etiquetas por campo quedan pendientes de contraste con un equipo real.

## 10. Escombros / camión de volteo (`muckTruck/*`) — nicho
- `terminalControl_muckTruck`: «Control de terminal». Tipo 100 color (1 rojo, 2 verde, 3 amarillo), 101 bloquear (0/1), 102 límite de velocidad (km/h, entero >0), 103 elevar (0/1). `POST user /2/74?Command=33029&DevIDNO` cuerpo `{Command:<tipo>, CTLA:<valor>}`.
- `terminalControl_muckTruck_ruiming`: variante Ruiming (tipo, commandType, clearEvent, clearTime, límite de velocidad, forma de identificación). Mismo `2/74`. **Hueco H4**: códigos de `commandType` no extraídos.
- `managementControl_muckTruck`: «Gestión y control» casillas 0 abrir cerradura, 1 abrir límite de velocidad, 2 abrir elevación, 3 abrir conductor; valor = binario de las casillas (orden inverso) → `2/74?Command=61441` cuerpo `{Command:<valor>}`.
- `management_certificate_muckTruck` + `selectInfo`: documentos del vehículo: `CertificateController_listCertificateRecords?devIdno&status=0` (lista), emitir, borrar en lote, actualizar en lote (acciones de `CertificateController`, fuera de `Standard*`). **Hueco H5**: requiere ruta REST de certificados; no se implementa más que el aviso.

## 11. Taxi JT/T 905 (`taxi/*`, `driver/*`) — nicho
- `taxi_center_fee`: «Tarifas del centro». `fee_id` 1 recargo de combustible (`enableTime`, `feeFuel`) · 2 descuento (`enableTimeRate`, `discountRate`) · 3 tarifa por pedido (`enableTimeCall`, `immediateFee`, `reservationFee`) · 4 texto a mostrar (`showInfo`). `2/74?Command=35745` (`type:0` leer, `type:1` fijar).
- `taxi_edit_driver`: datos del conductor `P1` id, `P2` licencia, `P3` departamento, `P4` nombre, `P5` tarjeta, `P6` estrellas, `P7` teléfono → `2/74?Command=35829`.
- `taxi_check_face`: horas de comprobación facial aleatoria (`item:[n,…]`, ≤255 valores, estrictamente crecientes) → `2/74?Command=63488`.
- `driver/searchImage`: buscar fotos del taxímetro: `StandardApiAction_queryPhotoTaxi?devIdno&begintime&endtime&chnIndex&resutlt` → `MDID[]` (905-2014) o `Item[{MDID,CHID,DTM,FLENGTH,ARM1,ARM2}]` (2019); subir: `uploadPhotoTaxi?devIdno&id&type[&chnIndex]`.
- `driver/searchAudio`: `queryAudioTaxi?devIdno&begintime&endtime&resutlt` → `Item[]`; `uploadAudioTaxi?devIdno&id`.
- `driver/penetrate`: transparente descendente: `penetrateDataTaxi?devIdno&asciiData&hexData&type` (tipo de dispositivo 0 ISU … 10) → `{Type,DTYPE,Command,CMC,CMC_HEX}`.
- `driver/identityDatabase` + `selectDriver` + `selectInfo`: base de rostros del equipo: `queryIdentityVault?ruiMing&devIdno&Command(36369|36385)` → `{infos, infoMiss}`; `setIdentityVault?ruiMing&Command&devIdno&type` con `type` 0 añadir reemplazando todo, 3 añadir sin reemplazar, 2 borrar seleccionadas (`json:{lstData:[{id,pro:1,qcc:"",src:1,url:""}]}`), 1 borrar todo; `loadDriverByDevIdno?devIdno` (conductores), `loadDriverFacePicture?id`.

## 12. Otras provinciales (nicho)
- `heBei/videoNeedle`: tarea de «video por fotogramas» (Hebei): `videoNeedleId` (≤16 bytes), `videoNeedleUrl` (≤100 bytes), contenido `timestamp|sufijo;…` → `2/74?Command=20481` `{item:[{timestamp,urlSuffix}]}`.
- `beijing/alarmIssued`: enviar alarma: `alarmId` (4097-4103, 8193-8197, 12289-12292…), `alarmFlag` 0 no disponible/1 inicio/2 fin, `alarmLevel` 1/2/3, `startTime` `YY-MM-DD hh:mm:ss`, `tipText` → `2/74?Command=38149`.
- `chuanBiao/platform_inspection`: la plataforma pide identidad del conductor → `2/74?Command=38662` cuerpo `{}`. `chuanBiao/identityDatabase`: igual que base de rostros (11).
- `subiao/platform_inspection_heiLongJiang`: inspección HLJ → `Type` 0..2: `38688` `{Type}`; si `Type==2` → `38662` `{}`.
- `subiao/deviceParamConfigToOtherApi`, `weight/deviceParamConfigToOtherApi`: selector de vehículos «guardar en otros» (`VehiAction_getUserVehicleForTree`).

## 13. Lecturas en tiempo real
- `eleLock/eleLockInfoPage`: cerradura electrónica: `StandardApiAction_loadEleLockInfos?vehiIdno|devIdno` POST → `{result, infos:[…]}` (equipo, hora, LockDevID, CardID, LockPower %, estado normal×n).
- `obdRTInfo/obdrtInfo`: OBD: `loadObdRtInfos?vehiIdno|devIdno` y `delObdRtInfos` (borrar registros); grupos de estado, DTC (`error_code`), AEBS.

## Huecos globales
H1 tipo de fabricante no viene en `Device` (selector manual). H2 formas de respuesta de `regionalSetting*` y `updateEntity` inferidas (lectura defensiva). H3 etiquetas de `subiao` por campo. H4 códigos Ruiming. H5 certificados de escombros. H6 mapa de dibujo de áreas/rutas (solo se asigna desde el catálogo). H7 `CIF/160K` y demás catálogos de resolución se toman de lo que devuelve el equipo.
