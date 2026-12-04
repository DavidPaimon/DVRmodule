# 41 - Delta monitoreo y dispositivo (espejo autenticado)

Alcance: archivos NUEVOS de `.analysis/mirror_auth/808gps/{LocationManagement,deviceSetting,VideoManagement,TrackManagement,EvidenceManagement,AlarmTrack,ttxmap,ttxvideo}` (338 listados en `nuevos_con_sesion.txt`; 132 diálogos/pantallas con JS propio documentados abajo; el resto son HTML de esqueleto, `ttxmap/{baidu,gaodeMap,google}/js` = librerías de mapa sin endpoints, y utilidades).
Método: scripts deterministas (python) sobre el espejo: `tabs{display,name,type,length,tips}` de `flexPanel`, `colModel`, `.push({id,name})` de combos, `$.myajax.{postC,getC,jsonPost,jsonGet}`, `Command:` de `urlData`, `$.dialog({content:'url:'})` desde todo el espejo, y etiquetas ES de `lang_es.js`. **Todo es "confirmado en código"**; ninguna llamada al servidor (no hay "confirmado en vivo"). Las respuestas de servidor son **inferidas** de cómo las consume el cliente. Etiqueta `clave` sin traducir = falta en `lang_es.js` (existe solo en `lang_en.js`; p. ej. `taxi_*`, `hb_video_needle_*`).
Convenciones: `{user}`/`{gateway}`/`{storage}` = servidores C++ de `getGateStoServer`/`userServer` (acceso directo del navegador, `jsession` por query). `tipo` = COMANDO (viaja al terminal/servidor C++), escritura HTTP o lectura. "menú/guard" = ítem del menú contextual de `monitorTreeMenu_ztree.js` y su condición de visibilidad (privilegios: 651 `isParamConfigSupport`, 652 info, 653 upgrade, 654 3G, 656 TTS, 658 aceite, 659 control/GPS/TPMS, 224 media taxi, 2050 taxímetro; ver doc 12/14). Permiso real en servidor: no confirmable.

## 0. Mecanismo común de los diálogos de comando (familia "808")
- Patrón (ControlVehicle, SnapCommand, RecordingCommand, EventSettings, PhoneBook, QuestionsIssued, InformationSetting, SetStatusAmount, SettingInformation2003/2012, Location Tracking, DataDownlink, phoneCallback, blacklist, ReportDriver, StoreMultimedia*, taxi_*, muckTruck, heBei, chuanBiao...): panel de campos (`flexPanel`) + tabla `#configListTable` (columnas `idno`=Placa, `time`=Tiempo, `status`=Estado, a veces `content`/`type`) + botones "Configuración" (`btnSave`), "Guardar en otro vehículo" (`btnSaveOther` -> diálogo `LocationManagement/deviceParamConfigToOther.html?type=<8082011|8082019|905>` 400x630 -> `saveToOtherSuccess(listaPlacas)`), "Cerrar".
- Envío: cola secuencial por vehículo (`selVehiList`); solo vehículos en línea y con dispositivo `isOnline() && isCan808ParamConfig()`; si no, fila "Fallo en Configuracion!" (`monitor_setFail`). Un envío > 70 s se aborta (`abort()`) y se marca fallo. `result==0` -> "Configurado Exitosamente"; `cmsserver==1` -> `getServerErrorMessage(result)`; `result==45` -> "El dispositivo no admite esta característica".
- Petición: `POST {user}/2/74?Command=<N>&DevIDNO=<dev>&jsession=<JSESSIONID>[&toMap=1]` con el cuerpo JSON `data` (claves cortas de protocolo: `CTLA`, `SNOR`, `SETP`...). `DevIDNO` = dispositivo del vehículo (en 905: id de vehículo). Respuesta `{result:int[,cmsserver:1,...campos]}`. Las lecturas ("Refrescar"/"consultar") usan otro `Command` y rellenan el formulario; algunos diálogos lo hacen por la web app (`StandardTTSAction_ajaxRefreshParamConfig.action?Command=33028&DevIDNO&jsession`, `..._ajaxRefreshParam905Config` con `toMap`) en lugar de ir directo al C++.
- `FactoryType` (query del iframe) cambia opciones y claves: 905, 2011, 2019, 259, `905BeiJing`; `jiangSu=1` cambia la nota de canal.

## 0.1 Tabla de `Command` sobre `{user}/2/74` (confirmado en código; nombres de campo = lo que construye el JS)
| Command | Diálogo (js) | Sentido | Cuerpo / query extra |
|---|---|---|---|
| 517 | deviceParamConfigTtx | leer+escribir (`Action:'get'|'set'`) | `Action, ChannelId, Resolution, FrameRate, Quality, CodeRate, Baudrate, Databit, Check, CenterIP_0..2, ContrlPort_0..2, DevPhone, DevPlate...` |
| 33027 / 33028 | deviceParamConfigOften, 905_beijing, Valuation, vehicleInfoApplication | escribir / leer (+`toMap`) | claves numéricas `80..94` (Often), `P1..P6` (beijing), `p_0x90/91/96/97` (Valuation), `65029..65034,131,132` (vehicleInfoApplication) |
| 33029 | terminalControl, terminalControl_905, muckTruck/terminalControl | control de terminal | 808: `Flag`, `Command`(sic), `URL,ADD,AUT,COCT,DICT,DINA,DIPWD,HAV,LITI,PRID,SOV,TCP,UDP`; 905: `DTYPE,FFN,FFS,FIV,PSW,USR,...` |
| 33030 | blacklistDistribution | enviar lista negra IC | `ANSL, Count, icItem` |
| 33031 | QueryTerminaProperties | consultar propiedades (lectura) | respuesta `DTYPE,MID,DMODEL,DID,DSIMBCD,DHVER,DFVER,GNSSA,COMMA` |
| 33281 | (doc 14) lista de vehículos | GET | - |
| 33282 | LocationTrackingSetting | seguimiento de ubicación | `ATTR,TIBT,POTR,ANSL` |
| 33283 | alarmConfirmSetting | confirmación manual de alarma | `serial, armType` (ver entrada) |
| 33536 | textMessageDelivery | envío de texto (`toMap=1`) | `dataStr` |
| 33537 | EventSettings | ajuste de eventos | `SETP, Count, EVIT, utf8` |
| 33538 | QuestionsIssued | pregunta con respuestas | `Flag, QS, ANSL, utf8` |
| 33539 / 33540 | InformationSetting | pestaña 1 / pestaña 2 (alta de información / texto de información) | `SETP, EVIT, INTY, TextInfo, utf8` |
| 33792 | phoneCallback; EvidenceManagement/indexHandle | llamada de retorno / monitoreo | `{Flag, PHONE}`: `Flag` 0 llamar GSM, 1 monitor GSM, 128 llamar VOIP, 129 monitor VOIP; `PHONE` <=20 dígitos (obligatorio) |
| 33793 | PhoneBookSettings | agenda | `SETP, Count, PHIT, utf8` |
| 34048 | ControlVehicle | control del vehículo 808 | `CTLA` (+`Type` en 905) |
| 34560 / 34561 | SetStatusAmount, SettingInformation2003/2012 | leer (`{CDID:6,utf8:1}`) / escribir | `CDID`=130/131/132/194/195/196, `SINNM0..7`, `VIN, CARID, SORT, DTM, INITMILE...` |
| 34562 | ReportDriverInformation | pedir identidad del conductor | `{}` (solo id/vid) |
| 34817 | SnapCommand | disparo de foto | `CHID,SNOR,SNBT,SALA,PIC,PIX,BRI,CT,COLOR,HUE` |
| 34818 | StoreMultimediaDataIndex | consulta de índice multimedia | `METY, CHID, EVCO, BTM, ETM` |
| 34819 | StoreMultimediaDataUpload | subida de multimedia almacenada | `METY, CHID, EVCO, BTM, ETM, DELA` |
| 34820 | RecordingCommand | grabación de audio | `SOOR, SOTI, SALA, VOICE` |
| 34821 | SingleStorageMultimediaDataUpload | subida de un multimedia | `MDID, DELA` |
| 35072 | DataDownlinkTransparentSettings | transmisión transparente | `CMT, CMC / CMC_HEX` |
| 35594 / 35595 | CentralAlarm | confirmar / descartar alarma (GET, sin cuerpo) | - |
| 35601 | equipmentInspection | inspección de equipo (taxi 905) | `PLIST` |
| 35745 | taxi_center_fee | tarifas del centro de taxi | `fee_data, discountFee, discountRate, feeFuel, immediateFee, reservationFee, showInfo, enableTime*` |
| 35829 | taxi_edit_driver | datos del conductor (taxi) | `P1..P7` |
| 36867 | TerminaAudioVideoProperties | consultar atributos A/V (lectura) | respuesta `ACODE,ASR,AFL,ASB,ACHN,AOUT,VCODE,VCHNN,ACHNN` |
| 36609..36613 | muckTruck/terminalControl_muckTruck_ruiming | `Command` = tipo de control elegido (bloqueo/velocidad/elevación/configuración/identidad) | `controlType, commandType, limitSpeed, clearEvent, clearTime, identityWay` |
| 38149 | deviceSetting/beijing/alarmIssued | emitir alarma (Beijing) | `alarmId, alarmFlag, alarmLevel, startTime, tipText` |
| 38662 / 38688 | chuanBiao/platform_inspection; subiao/platform_inspection_heiLongJiang | inspección de plataforma | `value` (=2 en chuanBiao) |
| 20481 | heBei/videoNeedle | aguja de vídeo (Hebei) | `videoNeedleId, videoNeedleUrl, videoNeedleContent, items` |
| 61441 | muckTruck/managementControl_muckTruck | control de gestión (muck) | `value` |
| 63488 | taxi_check_face | verificación facial (taxi) | `item` (tiempo de muestreo) |
| 36369/36370/36385/36386 | driver/identityDatabase (vía `StandardApiAction_setIdentityVault`/`queryIdentityVault`, no 2/74 directo) | base de caras | `lstData` |
Otras rutas C++: `GET {user}/2/7` (control: `DevIDNO,CtrlType,Usr,Pwd`), `GET {user}/2/15` (intervalo GPS: `DevIDNO,Start,Type,Distance,Time`), `POST {user}/2/5` (TTS), `POST {user}/7/10` (809: `devIDNO`, `begTime`, `endTime`, `armType`), `POST {gateway}/3/61` (pantalla compartida: `SrcUser, DestUser, DevIDNO, Chn, Stream`), `POST {user}/2/11` (info de dispositivo `DevIDNO`), `POST {gateway}/2/85` (tareas FTP, ver G), `POST {gateway}/3/7` (chuanBiao identidad: `DevIDNO, UploadType, File, License`).

## 0.2 Variantes de fabricante en `deviceSetting/<N>` (endpoint `StandardApiAction_deviceSetting.action?Type=<T>&jsession&DevIDNO=<dev>`, POST JSON; lectura con `param=null`)
| Carpeta | Menú (fn) | `Type` leer / escribir / borrar | Contenido |
|---|---|---|---|
| 34 | `is34FactoryTypeParamConfig` 490x405 | 600001 (usuario) · 600002 (leer codificación) · 600003 (guardar); vía `ajaxSettingRequest` | selector de canal `encode_chn_list`; claves `chn,m_rs,m_crs,m_cfr,s_rs,s_crs,s_cfr` (stream principal/sub: resolución, tasa, fps) |
| 35 | `doTtxParamConfigNew` 500x327 | leer 700001, 700003, 700005 · escribir 700002, 700004, 700006 (pestañas live `loadLive` y wifi `loadWifi`; red) | `channelName, stream, resolution, frameRate, ssid, password, netType, havessid` |
| 41 | `is41FactoryTypeParamConfig` 900x450 | 500011 leer codificación · 500012 escribir · 500013 leer IO · 500014 escribir IO | `ChannelId, Type, IsRec, HaveAudio, Resolution, FrameRate, Quality, CodeRate, CodeIo*` |
| 43 | `doRearviewMirrorParamConfig` 490x200 | 800001 leer exceso de vel. · 800002 escribir · 800003 leer servicio · 800004 escribir | `devid, ipaddress, port, speedover, duration, type(0|1)` |
| 44 | `is44FactoryTypeParamConfig` 628x315 | 500015 leer vallas · 500016 escribir · 500017 borrar | lista de vallas (`id, nm, ft, tm, aid`) + `selectFence.html` |
| 66 | `is66FactoryTypeParamConfig` 628x315 | 600002 leer · 600003 escribir | `videoEncode (0=264,4=265), 264resolution/265resolution, frameRate (10..30), quality (1 alta,2 media,3 baja)` -> `codecName, videoCodec` |
| Ttx (LocationManagement) | `doTtxParamConfig` 700x615 | `StandardPositionAction_deviceSetting.action?Type=500011/500012/500013/500014` + `2/74 Command=517` | ver entrada deviceParamConfigTtx |

# Diálogos por grupo (generado por script: `gen.py`/`build.py` en scratchpad; campos = `name=etiqueta ES[tipo,longitud máx]{nota}`)

## A. Comandos y control del vehículo (2/74, 2/7, 2/15, 7/10, 3/61)

### ControlVehicle.js — html `LocationManagement/ControlVehicle.html` · abre: `do808ControlVehicle` (monitorTreeMenu_ztree.js) · menú: `control_vehicle`="Control de Vehiculo" [guard: isVehicleControlSupport()] · tipo: **COMANDO a dispositivo/servidor C++ (POST {user}/2/74)**
- Campos: ControlFlag=Bandera de control[select,3]
- Opciones initControlFlag: 0=Cerradura de puerta; 1=Puerta abierta; 0=Desbloqueo de puerta; 1=Puerta bloqueada; 0=Restaurar aceite del vehículo; 1=Desconectar el aceite del vehículo; 2=Restaurar circuitos del vehículo; 3=Desconectar circuito del vehículo; 4=Desbloqueo de puerta; 5=Puerta bloqueada; 6=Vehículo desbloqueado; 7=Bloqueo del vehículo
- C++: POST {userServer}/2/74 Command=34048 query=['Command', 'DevIDNO', 'jsession']
- Claves de cuerpo: CTLA, Type, id, vid
### vehicleControl.js — html `LocationManagement/vehicleControl.html` w450 h420 · abre: `doVehicleControl` (monitorMedia.js) · tipo: **COMANDO a servidor C++**
- Campos: deviceType=Tipo de Dispositivo[]; controlType=Tipo de Control[]; otherParam=Otro[]; userName=Nombre de usuario[input,40]; password=Contraseña[password,40]
- Opciones getControlItems: 1=Combustible Desconectado; 2=Combustible Conectado; 3=Apagar Poder; 4=Encender Poder; 5=Reiniciar; 7=Dormir; 8=Despertar; 9=Abrir Grabacion; 10=Detener Grabacion; 5=Reiniciar; 6=Restaurar Config. de Fabrica; 15=Limpiar Kilometraje; 18=Limpiar Alarma; 14=Formateando Disco; 9=Grabación; 10=Detener la grabación de video; 19=Cambiar cámara; 20=Begin Recording Sound; 21=Detener el sonido de grabación
- C++: GET {userServer}/2/7 Command=? query=['DevIDNO', 'CtrlType', 'Usr', 'Pwd', 'jsession']
- Claves de cuerpo: id, other, status, statusInt, time, type, vehiIdno
### gpsReportInterval.js — html `LocationManagement/gpsReportInterval.html` w450 h150 · abre: `doGpsReportInterval` (monitorMedia.js) · tipo: **COMANDO a servidor C++**
- Campos: reportInterval=Intervalo de Informe[input,4]
- C++: GET {userServer}/2/15 Command=? query=['DevIDNO', 'Start', 'Type', 'Distance', 'Time', 'jsession']
- Claves de cuerpo: id, other, status, statusInt, time, type, vehiIdno
### terminalControl.js — html `LocationManagement/terminalControl.html` · abre: `close` (monitorTreeMenu_ztree.js) · tipo: **COMANDO a dispositivo/servidor C++ (POST {user}/2/74)**
- Campos: URLmapAddress=URLDomicilio[input]; devModelInfoDName=Nombre del punto de marcación[input]; devModelInfoFUser=Nombre de usuario de marcación[input]; devModelInfoDPwd=Contraseña de marcación[input]; mapAddress=Domicilio[input]; devModelInfoTcpPort=Puerto TCP[input,5]{(0~65535)}; devModelInfoUdpPort=Puerto UDP[input,5]{(0~65535)}; devModelInfoProId=ID del fabricante[input]; devModelInfoHardVer=Version Hardware[input]; devModelInfoSoftVer=Versión de firmware[input]; timeLimit=Límite de tiempo[input,5]{(0~65535)min}; ConnectionControl=Control de conexión[select]; AuthenticationCode=Código de autenticación[input,16]; devModelInfoDName_1=Nombre del punto de marcación[input]; devModelInfoFUser_1=Nombre de usuario de marcación[input]; devModelInfoDPwd_1=Contraseña de marcación[input]; mapAddress_1=Domicilio[input]; devModelInfoTcpPort_1=Puerto TCP[input,5]{(0~65535)}; devModelInfoUdpPort_1=Puerto UDP[input,5]{(0~65535)}; timelimit_1=Límite de tiempo[input,5]{(0~65535)min}; OtherParametersControl=Otros parámetrosControl[select]; OtherExtraParametersControl=wake_up_time(segundo)[input,11]
- Opciones initParam: 3=TerminalApagar; 4=TerminalReiniciar; 5=TerminalRestaurar Config. de Fabrica; 6=Desactivar la comunicación de datos; 7=Desactivar todas las comunicaciones inalámbricas; 8=wake_up_terminal_sleep
- Opciones initConnection: 0=Cambiar al servidor de plataforma de supervisión especificado; 1=Volver al servidor de plataforma de supervisión predeterminado original
- Columnas: idno=Placa, time=Tiempo, status=Estado, type=Tipo, content=Contenido
- C++: POST {userServer}/2/74 Command=33029 query=['Command', 'DevIDNO', 'jsession']
- Claves de cuerpo: 233, 48, ADD, AUT, COCT, Command, DICT, DINA, DIPWD, Flag, HAV, LITI, PRID, SOV, TCP, UDP, URL, id, utf8, vid
- Accion: ? StandardTTSAction_ajaxRefreshParamConfig.action params=['Command', 'DevIDNO', 'jsession']
### terminalControl_905.js — html `LocationManagement/terminalControl_905.html` · abre: `do808TerminalControl` (monitorTreeMenu_ztree.js) · menú: `param_config_code`="Configuracion de Parametros" [guard: -]; `param_config`="Configuracion de Parametros" [guard: isParamConfigSupport()] · tipo: **COMANDO a dispositivo/servidor C++ (POST {user}/2/74)**
- Campos: deviceType=Tipo de Dispositivo[select,3]; VendorID=ID de proveedor[input,3]; HardwareVersionNumber=Número de versión de hardware[input,2]; haijuVersionDetailSoft=Versión de software Nº.[input,4]; APN=APN[input,32]; devModelInfoDUser=Nombre de usuario de marcación[input,32]; devModelInfoDPwd=Contraseña de marcación[input,32]; UpgradeServerAddress=Actualizar dirección del servidor[input,32]; UpgradeServerPort=Actualizar puerto del servidor[input,5]{(0~65535)}; UpgradeServerUsername=Actualizar nombre de usuario del servidor[input,32]; UpgradeServerPassword=Actualizar contraseña del servidor[input,32]; FirmwareBuild=Compilación de firmware[input,32]; FirmwareDownloadAddress=Dirección de descarga de firmware[input,32]; FirmwareFileName=Nombre de archivo de firmware[input,32]; FirmwareSize=Tamaño del firmware[input,5]; OtherParametersControl=Otros parámetrosControl[select]
- Opciones initParam: 3=TerminalApagar; 4=TerminalReiniciar; 5=TerminalRestaurar Config. de Fabrica; 6=Desactivar la comunicación de datos; 7=Desactivar todas las comunicaciones inalámbricas
- Opciones initDeviceType: 0=Terminal; 1=Módulo de comunicación; 2=Taxímetro; 3=Módulo de seguridad de taxis; 4=Pantalla LED; 5=Luz de techo inteligente; 6=Evaluador de servicios (última fila); 7=Dispositivo de cámara; 8=Equipo de posicionamiento por satélite; 9=Pantalla multimedia de cristal líquido (LCD); 10=Equipo terminal de interacción humano-computadora; 11=Evaluador de servicios (primera fila); 0=Terminal; 1=Módulo de comunicación; 2=Dispositivo de conteo y temporización; 3=Módulo de seguridad de taxis; 4=Pant…
- C++: POST {userServer}/2/74 Command=33029 query=['Command', 'DevIDNO', 'jsession']
- Claves de cuerpo: ADD, Command, DICT, DINA, DIPWD, DTYPE, FFN, FFS, FIV, HAV, PRID, PSW, SOV, TCP, URL, USR, id, utf8, vid
### CentralAlarm.js — html `LocationManagement/CentralAlarm.html` w450 h100 · abre: `do905CentralAlarm` (monitorTreeMenu_ztree.js) · menú: `Central_alarm`="Centro de reconocimiento / descarte de alarma" [guard: isAlarmHandle()] · tipo: **COMANDO a servidor C++**
- C++: GET {userServer}/2/74 Command=param query=['Command', 'DevIDNO', 'jsession']
### alarmConfirmSetting.js — html `LocationManagement/alarmConfirmSetting.html` · abre: `dovehicleAlarmConfirm` (monitorTreeMenu_ztree.js) · menú: `vehicle_alarm_confirm`="confirm_alarm" [guard: isParamConfigSupport()] · tipo: **COMANDO a dispositivo/servidor C++ (POST {user}/2/74)**
- Campos: serial=alarm_message_serial_number[input,5]{confirm_alarm_tip}; armType=manual_acknowledgment_of_alarm_types[]
- Columnas: idno=Placa, time=Tiempo, infoType=Tipo de información, status=Estado, content=Contenido
- C++: POST {userServer}/2/74 Command=33283 query=['Command', 'DevIDNO', 'jsession']
- Claves de cuerpo: id, vid
### alarmConfirmSettingNormal.js — html `LocationManagement/alarmConfirmSettingNormal.html` w450 h150 · abre: `dovehicleAlarmConfirmNormal` (monitorMedia.js) · tipo: **COMANDO a servidor C++**
- Campos: password=Contraseña[input]
- C++: GET {userServer}/2/7 Command=? query=['DevIDNO', 'CtrlType', 'Usr', 'Pwd', 'jsession']
- Claves de cuerpo: id, other, status, statusInt, time, type, vehiIdno
### LocationTrackingSetting.js — html `LocationManagement/LocationTrackingSetting.html` · abre: `do808LocationTrackingSettings` (monitorTreeMenu_ztree.js) · menú: `Location_tracking_settings`="Configuración de seguimiento de ubicación" [guard: -] · tipo: **COMANDO a dispositivo/servidor C++ (POST {user}/2/74)**
- Campos: Attributes=Atributos[select]; timeInterval=Intervalo de tiempo[input,5]{(0~65535s)}; LocationTrackingValidity=Validez de seguimiento de ubicación[input,9]{(0~999999999s)}
- Opciones initAttributes: 0=Por intervalo de tiempo, duración; 17=Intervalo por distancia, Distancia continua; 1=Intervalo de tiempo, distancia continua; 16=Intervalo, duración por distancia; 255=Detener seguimiento actual
- C++: POST {userServer}/2/74 Command=33282 query=['Command', 'DevIDNO', 'jsession']
- Claves de cuerpo: ANSL, ATTR, POTR, TIBT, id, vid
### phoneCallback.js — html `LocationManagement/phoneCallback.html` · abre: `do808PhoneCallback` (monitorTreeMenu_ztree.js) · menú: `phone_callback`="Regresar Llamada" [guard: isParamConfigSupport()] · tipo: **COMANDO a dispositivo/servidor C++ (POST {user}/2/74)**
- Campos: callType=Tipo[]; callType2= []; phoneNum=Telefono[input,19]{(Menos de 20 Digitos)}
- C++: POST {userServer}/2/74 Command=33792 query=['Command', 'DevIDNO', 'jsession']
### PhoneBookSettings.js — html `LocationManagement/PhoneBookSettings.html` · abre: `doPhoneBookSettings` (monitorTreeMenu_ztree.js) · menú: `phone_book`="Configurar la agenda telefónica" [guard: isParamConfigSupport()] · tipo: **COMANDO a dispositivo/servidor C++ (POST {user}/2/74)**
- Campos: SettingtypeS=Tipo de configuración[select]; zfpt_contact_1=Contactos1[input,20]{(Hasta 20 caracteres)}; Sign_1=Firmar[select]; monitor_callback_phone_1=Telefono[input,20]{(Hasta 20 dígitos)}; callType1=name[type]{(Hasta 20 caracteres)}; zfpt_contact_2=Contactos2[input,20]; Sign_2=Firmar[select]{(Hasta 20 dígitos)}; monitor_callback_phone_2=Telefono[input,20]{(Hasta 20 caracteres)}; callType2=name[type]; zfpt_contact_3=Contactos3[input,20]{(Hasta 20 dígitos)}; Sign_3=Firmar[select]{(Hasta 20 caracteres)}; monitor_callback_phone_3=Telefono[input,20]; callType3=name[type]{(Hasta 20 dígitos)}; zfpt_contact_4=Contactos4[input,20]; Sign_4=Firmar[select]; monitor_callback_phone_4=Telefono[input,20]; callType4=name[type,]
                    // tips: [parent.lang.contact_range]
- Opciones initSettingType: 0=Eliminar todos los contactos; 2=Agregar directorio telefónico; 1=Actualizar directorio telefónico; 3=Modificar directorio telefónico
- Opciones initSign: 1=Inbound; 2=Llamar; 3=Inbound/Llamar
- Opciones initType: 0=GSM_voice_number; 1=VOIP_number
- C++: POST {userServer}/2/74 Command=33793 query=['Command', 'DevIDNO', 'jsession']
- Claves de cuerpo: Count, PHIT, SETP, id, utf8, vid
### blacklistDistribution.js — html `LocationManagement/blacklistDistribution.html` w600 h600 · abre: `icCardBlacklistDistribution` (monitorTreeMenu_ztree.js) · menú: `taxi_blacklist_distribution`="IC_card_blacklist_distribution" [guard: -] · tipo: **COMANDO a dispositivo/servidor C++ (POST {user}/2/74)**
- Campos: delAll=Delete_all[input]; ic_carnum=ic_carnum[textArea]{comma_separat}
- Opciones initAttributes: (igual que en LocationTrackingSetting.js)
- C++: POST {userServer}/2/74 Command=33030 query=['Command', 'DevIDNO', 'jsession']
- Claves de cuerpo: ANSL, Count, icItem, id, vid
### DataDownlinkTransparentSettings.js — html `LocationManagement/DataDownlinkTransparentSettings.html` w500 h450 · abre: `do808DataDownlinkTransparentSettings` (monitorTreeMenu_ztree.js) · menú: `data_downlink_transparent`="data_downlink_transparent_transmission" [guard: -] · tipo: **COMANDO a dispositivo/servidor C++ (POST {user}/2/74)**
- Campos: transparentType=transparent_type[input,3]{(0~255)}; contentType=transparent_content_type[select]; transparentContent=transparent_content[textarea,512]
- Opciones initContentTypes: 1=transparent_content_type_string; 2=transparent_content_type_hex
- Columnas: idno=Placa, time=Tiempo, status=Estado, type=transparent_type, contentType=transparent_content_type, content=transparent_content
- C++: POST {userServer}/2/74 Command=35072 query=['Command', 'DevIDNO', 'jsession']
- Claves de cuerpo: CMC, CMC_HEX, CMT, id, vid
### ReportDriverInformation.js — html `LocationManagement/ReportDriverInformation.html` · abre: `doReportDriverInformation` (monitorTreeMenu_ztree.js) · menú: `Report_driver_identity_information`="Informar INFO de identidad del controlador" [guard: -] · tipo: **COMANDO a dispositivo/servidor C++ (POST {user}/2/74)**
- C++: POST {userServer}/2/74 Command=34562 query=['Command', 'DevIDNO', 'jsession']
- Claves de cuerpo: id, vid
### QueryTerminaProperties.js — html `LocationManagement/QueryTerminaProperties.html` w650 h730 · abre: `do808QueryTerminalProperties` (monitorTreeMenu_ztree.js) · menú: `Query_terminal_properties`="Propiedades de la terminal de consultas" [guard: -] · tipo: **COMANDO a dispositivo/servidor C++ (POST {user}/2/74)**
- Campos: Attributes=Atributos[textArea]
- C++: POST {userServer}/2/74 Command=33031 query=['Command', 'DevIDNO', 'jsession']
- Claves de cuerpo: COMMA, DFVER, DHVER, DID, DMODEL, DSIMBCD, DTYPE, GNSSA, MID, id, vid
- Accion: ? StandardTTSAction_ajaxRefreshParamConfig.action params=['Command', 'DevIDNO', 'jsession']
### TerminaAudioVideoProperties.js — html `LocationManagement/TerminaAudioVideoProperties.html` w650 h730 · abre: `do808TerminalAudioVideoProperties` (monitorTreeMenu_ztree.js) · menú: `Query_terminal_audio_video_attributes`="Atributos de audio y video de la terminal de consultas" [guard: -] · tipo: **COMANDO a dispositivo/servidor C++ (POST {user}/2/74)**
- Campos: Attributes=Atributos[textArea]
- C++: POST {userServer}/2/74 Command=36867 query=['Command', 'DevIDNO', 'jsession']
- Claves de cuerpo: ACHN, ACHNN, ACODE, AFL, AOUT, ASB, ASR, VCHNN, VCODE, id, vid
- Accion: ? StandardTTSAction_ajaxRefreshParamConfig.action params=['Command', 'DevIDNO', 'jsession']
### equipmentInspection.js — html `LocationManagement/equipmentInspection.html` · abre: `EquipmentInspection` (monitorTreeMenu_ztree.js) · menú: `Equipment_inspection`="Inspección del equipo" [guard: isParamConfigSupport()]; `Questions_issued`="Preguntas emitidas" [guard: -] · tipo: **COMANDO a dispositivo/servidor C++ (POST {user}/2/74)**
- Opciones getEvaluationType: -1=TODOS; 0=Terminal; 1=Módulo de comunicación; 2=Dispositivo de conteo y temporización; 3=Módulo de seguridad de taxis; 4=Pantalla LED; 5=Luz de techo de crucero; 7=Cámara; 8=Equipo de posicionamiento por satélite; 16=Equipo terminal de interacción humano-computadora; 18=Impresora de facturas
- Columnas: type=TODOS, plate_number=Placa, terminal=Terminal, Communication_module=Módulo de comunicación, Counting_and_timing_device=Dispositivo de conteo y temporización, Taxi_security_module=Módulo de seguridad de taxis, LED_display=Pantalla LED, Cruising_roof_light=Luz de techo de crucero, camera=Cámara, Satellite_positioning_equipment=Equipo de posicionamiento por satélite, Terminal_interaction_equipment=Equipo terminal de interacción humano-computadora, Invoice_printer=Impresora de facturas
- C++: POST {userServer}/2/74 Command=35601 query=['Command', 'DevIDNO', 'jsession']
- Claves de cuerpo: PLIST, id, idno
### SetStatusAmount.js — html `LocationManagement/SetStatusAmount.html` · abre: `do808SetStatusAmount` (monitorTreeMenu_ztree.js) · tipo: **COMANDO a dispositivo/servidor C++ (POST {user}/2/74)**
- Campos: Status_signal_name_D0=D0 Nombre de la señal de estado[input,10]{(Máximo diez bytes)}; Status_signal_name_D1=D1 Nombre de la señal de estado[input,10]{(Máximo diez bytes)}; Status_signal_name_D2=D2 Nombre de la señal de estado[input,10]{(Máximo diez bytes)}; Status_signal_name_D3=D3 Nombre de la señal de estado[input,10]{(Máximo diez bytes)}; Status_signal_name_D4=D4 Nombre de la señal de estado[input,10]{(Máximo diez bytes)}; Status_signal_name_D5=D5 Nombre de la señal de estado[input,10]{(Máximo diez bytes)}; Status_signal_name_D6=D6 Nombre de la señal de estado[input,10]{(Máximo diez bytes)}; Status_signal_name_D7=D7 Nombre de la señal de estado[input,10]{(Máximo diez bytes)}
- Columnas: idno=Placa, time=Tiempo, status=Estado, content=Contenido, type=Tipo, type=Seleccionar
- C++: POST {userServer}/2/74 Command=34561 query=['Command', 'DevIDNO', 'jsession']
- C++: POST {userServer}/2/74 Command=34560 query=['Command', 'DevIDNO', 'jsession']
- Claves de cuerpo: CDID, Item, SINNM0, SINNM1, SINNM2, SINNM3, SINNM4, SINNM5, SINNM6, SINNM7, id, utf8, vid
### SettingInformation2003.js — html `LocationManagement/SettingInformation2003.html` · abre: `doSettingInformation2003` (monitorTreeMenu_ztree.js) · tipo: **COMANDO a dispositivo/servidor C++ (POST {user}/2/74)**
- Campos: DriverCode=Código del controlador[input,8]{0~16777215}; DriverLicenseNumber=Número de licencia de conducir[input,18]{Menos de 18 bytes}; BeijingTimeClock=Reloj horario de Beijing[div]; Vehicle_VIN_number=Vehículo VIN Nº.[input,17]{Menos de 17 bytes}; plate_number=Placa[input,12]{Menos de 12 bytes}; Vehicle_classification=Clasificación de vehículos[input,12]{Menos de 12 bytes}; VehicleCharacteristicCoefficient=Coeficiente de característica del vehículo[input,8]{0~16777215}
- Columnas: idno=Placa, time=Tiempo, status=Estado, content=Contenido, type=Tipo, type=Seleccionar
- C++: POST {userServer}/2/74 Command=34561 query=['Command', 'DevIDNO', 'jsession']
- C++: POST {userServer}/2/74 Command=34560 query=['Command', 'DevIDNO', 'jsession']
- Claves de cuerpo: CARID, CARID8, CDID, DAY, FEA, GCP, GDI, HOUR, MIN, MONTH, SEC, SORT, SORT8, VIN, YEAR, id, utf8, vid
### SettingInformation2012.js — html `LocationManagement/SettingInformation2012.html` · abre: `doSettingInformation2012` (monitorTreeMenu_ztree.js) · tipo: **COMANDO a dispositivo/servidor C++ (POST {user}/2/74)**
- Campos: Vehicle_VIN_number=Vehículo VIN Nº.[input,17]{Menos de 17 bytes}; plate_number=Placa[input,12]{Menos de 12 bytes}; Vehicle_classification=Clasificación de vehículos[input,12]{Menos de 12 bytes}; BeijingTimeClock1=Fecha de instalación inicial[div]; BeijingTimeClock2=Reloj horario de Beijing[div]; BeijingTimeClock3=Reloj horario de Beijing[div]; RecorderPulseFactor=Factor de pulso del registrador[input,5]{(0~65535)}; InitialMileage=Kilometraje inicial[input,9]{(0~999999999),' + lang.param_park_unit + ':0.1km}
- Columnas: idno=Placa, time=Tiempo, status=Estado, content=Contenido, type=Tipo, type=Seleccionar
- C++: POST {userServer}/2/74 Command=34561 query=['Command', 'DevIDNO', 'jsession']
- C++: POST {userServer}/2/74 Command=34560 query=['Command', 'DevIDNO', 'jsession']
- Claves de cuerpo: 92, CARID, CARID8, CDID, DAY, DTM, FEA, HOUR, IDTM, INITMILE, MIN, MONTH, RDTM, SEC, SORT, SORT8, VIN, YEAR, id, utf8, vid
### vehicleInfoApplication.js — html `LocationManagement/vehicleInfoApplication.html` w510 h405 · abre: `issuedVehicleInfo` (monitorTreeMenu_ztree.js) · tipo: **COMANDO a dispositivo/servidor C++ (POST {user}/2/74)**
- Campos: vehiIdno=Placa[input,64]; plateType=Color de Placa[input,64]; engineNum=travelmanger_engineNumber[input,64]; vehiBand=Marca[input,64]; vehiType=Tipo de placa del vehículo[input,64]; frameNum=Frame No.[input,64]; ownerName=Propietario[input,64]; lineId=LineId[input,64]
- C++: POST {userServer}/2/74 Command=33027 query=['Command', 'DevIDNO', 'jsession']
- Claves de cuerpo: 131, 132, 65029, 65030, 65031, 65032, 65033, 65034
- Accion: jsonGet StandardLoginAction_getVehicleInfo.action params=['vehiIdno']
### UploadVehiRegisterInfoTip809.js — html `LocationManagement/UploadVehiRegisterInfoTip809.html` w880 h630 · abre: `close` (monitorTreeMenu_ztree.js) · tipo: **COMANDO a servidor C++**
- C++: POST {userServer}/cparam Command=? query=['jsession']
- Claves de cuerpo: devIDNO
### ReissueVehiInfoTip809.js — html `LocationManagement/ReissueVehiInfoTip809.html` w880 h630 · abre: `close` (monitorTreeMenu_ztree.js) · tipo: **COMANDO a servidor C++**
- C++: POST {userServer}/cparam Command=? query=['jsession']
- Claves de cuerpo: begTime, devIDNO, endTime
### ReissueVehiAlarmInfoTip809.js — html `LocationManagement/ReissueVehiAlarmInfoTip809.html` w880 h680 · abre: `close` (monitorTreeMenu_ztree.js) · tipo: **COMANDO a servidor C++**
- C++: POST {userServer}/cparam Command=? query=['jsession']
- Claves de cuerpo: armType, begTime, devIDNO, endTime
### ReportVehiPositionInfoTip809.js — html `LocationManagement/ReportVehiPositionInfoTip809.html` w880 h630 · abre: `close` (monitorTreeMenu_ztree.js) · tipo: **COMANDO a servidor C++**
- C++: POST {userServer}/cparam Command=? query=['jsession']
- Claves de cuerpo: devIDNO
### shareScreen.js — html `LocationManagement/shareScreen.html` w350 h200 · abre: `sharingScreen` (monitorpaneinfo.js) · tipo: **COMANDO a servidor C++**
- C++: POST {gatewayServer}/3/61 Command=? query=['jsession']
- Claves de cuerpo: Chn, DestUser, DevIDNO, SrcUser, Stream
### managementControl_muckTruck.js — html `deviceSetting/muckTruck/managementControl_muckTruck.html` w900 h686 · abre: `muckTruckTerminalManagementControl` (monitorTreeMenu_ztree.js) · tipo: **COMANDO a dispositivo/servidor C++ (POST {user}/2/74)**
- Campos: controlType=Configuración de control[]
- Opciones addManagementControlDevice: 0=Enable car lock control
- Opciones initControlType: 0=Abrir cerradura de coche; 1=Límite de velocidad de apertura; 2=Límite de elevación abierta; 3=Estado del controlador abierto
- Columnas: did=device_idno, time=Tiempo, status=Estado, type=Tipo, desc=Descripcion
- C++: POST {userServer}/2/74 Command=61441 query=['Command', 'DevIDNO', 'jsession']
- Claves de cuerpo: did, id, value
### terminalControl_muckTruck.js — html `deviceSetting/muckTruck/terminalControl_muckTruck.html` w900 h680 · abre: `muckTruckTerminalControl` (monitorTreeMenu_ztree.js) · menú: `muckTruck_control`="Terminal de Control" [guard: -] · tipo: **COMANDO a dispositivo/servidor C++ (POST {user}/2/74)**
- Campos: controlType=Tipo de Control[select]; colorSet=Color[select]; lockCar=Bloquear coche[select]; limitSpeed=Valor límite de velocidad[input,3]; liftSet=Límite de elevación[select]
- Opciones initControlType: 100=Color; 101=Bloquear coche; 102=Límite de velocidad; 103=Límite de elevación
- Opciones initLift: 0=Aliviar; 1=Límite
- Opciones initLock: 0=Desbloquear; 1=Bloquear
- Opciones initColor: 1=Rojo; 2=Grass Green; 3=Amarillo
- Columnas: did=device_idno, time=Tiempo, status=Estado, type=Tipo, desc=Descripcion
- C++: POST {userServer}/2/74 Command=33029 query=['Command', 'DevIDNO', 'jsession']
- Claves de cuerpo: colorSet, controlType, did, id, liftSet, limitSpeed, lockCar
### terminalControl_muckTruck_ruiming.js — html `deviceSetting/muckTruck/terminalControl_muckTruck_ruiming.html` w900 h680 · abre: `muckTruckTerminalControlRuiMing` (monitorTreeMenu_ztree.js) · tipo: **COMANDO a dispositivo/servidor C++ (POST {user}/2/74)**
- Campos: controlType=Tipo de Control[select]; commandType=Comando[select]; limitSpeed=Valor límite de velocidad[input,3]; clearEvent=Descartar evento[input,3]; clearTime=Tiempo de lanzamiento[input,5]; idSet=Control de identidad[select]
- Opciones initControlType: 36609=Control de bloqueo; 36610=Control de velocidad; 36611=Control de límites; 36612=Configuración de control; 36613=Autenticación de identidad
- Opciones initLift: 1=Elevación; 2=Restricciones de elevación
- Opciones initLock: 1=Bloqueo del vehículo; 2=Desbloquear
- Opciones initControl: 1=Terminal Control Abierto; 2=Control de terminal cerrado
- Opciones initIdentity: 1=Autenticación de identidad activada; 2=Autenticación de identidad desactivada
- Opciones initIdentityWay: 0=No cambie el método de autenticación; 1=alarm_name_113_97
- Columnas: did=device_idno, time=Tiempo, status=Estado, type=Tipo, desc=Descripcion
- C++: POST {userServer}/2/74 Command=controlType query=['Command', 'DevIDNO', 'jsession']
- Claves de cuerpo: clearEvent, clearTime, commandType, controlType, did, id, identityWay, limitSpeed
### management_certificate_muckTruck.js — html `deviceSetting/muckTruck/management_certificate_muckTruck.html` w900 h646 · abre: `muckTruckTerminalManagementCertificate` (monitorTreeMenu_ztree.js) · menú: `muckTruck_management_certificate`="Configuración de certificado" [guard: -] · tipo: **escritura/acción HTTP**
- Opciones getSelectTime: -1=no_maturity; 0=Certificado de permiso de transporte; 1=Certificado de eliminación; 2=Aprobar certificado
- Columnas: operator=Operador, index=Indice, type=Tipo, sendTimeStr=Hora de emisión, recordUpdateTimeStr=Actualizar Hora, content=Contenido
- Accion: ? /CertificateController_listCertificateRecords.action params=['devIdno', 'status']
- Accion: ? /CertificateController_sendCertificate.action params=['id', 'devIdno']
### platform_inspection.js — html `deviceSetting/chuanBiao/platform_inspection.html` w630 h300 · abre: `doChuanBiaoInspectionConfig` (monitorTreeMenu_ztree.js) · tipo: **COMANDO a dispositivo/servidor C++ (POST {user}/2/74)**
- Columnas: did=device_idno, time=Tiempo, status=Estado, desc=Descripcion
- C++: POST {userServer}/2/74 Command=38662 query=['Command', 'DevIDNO', 'jsession']
- Claves de cuerpo: did, id, value
### platform_inspection_heiLongJiang.js — html `deviceSetting/subiao/platform_inspection_heiLongJiang.html` w900 h646 · abre: `doHeiLongJiangInspectionConfig` (monitorTreeMenu_ztree.js) · tipo: **COMANDO a dispositivo/servidor C++ (POST {user}/2/74)**
- Campos: controlType=Inspección de plataforma[]
- Opciones initControlType: 0=Operación del vehículo; 1=Comportamiento de conducción; 2=Identificación del controlador
- Columnas: did=device_idno, time=Tiempo, status=Estado, desc=Descripcion
- C++: POST {userServer}/2/74 Command=commandType query=['Command', 'DevIDNO', 'jsession']
- Claves de cuerpo: did, id, value
### videoNeedle.js — html `deviceSetting/heBei/videoNeedle.html` w630 h500 · abre: `doHeBeiVideoNeedleConfig` (monitorTreeMenu_ztree.js) · tipo: **COMANDO a dispositivo/servidor C++ (POST {user}/2/74)**
- Campos: videoNeedleId=hb_video_needle_id[input,16]; videoNeedleUrl=hb_video_needle_url[input,100]; videoNeedleContent=hb_video_needle_content[textArea,125]{hb_video_needle_content_tips}
- Columnas: did=device_idno, time=Tiempo, status=Estado, desc=Descripcion
- C++: POST {userServer}/2/74 Command=20481 query=['Command', 'DevIDNO', 'jsession']
- Claves de cuerpo: did, id, items, videoNeedleContent, videoNeedleId, videoNeedleUrl
### alarmIssued.js — html `deviceSetting/beijing/alarmIssued.html` w600 h600 · abre: `doIssuedAlarm` (monitorTreeMenu_ztree.js) · tipo: **COMANDO a dispositivo/servidor C++ (POST {user}/2/74)**
- Campos: alarmType=Tipo de Alarma[,16]; flagStatus=flag_status[,16]; alarmGrade=Nivel de alarma[,16]; alarmTime=Hora de Alarma[input,16]; tipText=tipText[textArea,255]
- Opciones getAlarmTypes: 4097=Conducir por fatiga; 4098=No mire hacia adelante por mucho tiempo; 4099=Alarma de fumar; 4100=alarm_call_now; 4101=Alarma de ambas manos fuera del volante; 4102=Alarma de cinturón de seguridad desabrochado; 4103=driver_position_alarm; 8193=Alarma de colisión frontal; 8194=Distancia del automóvil cerca de la alarma; 8195=Alarma de desviación de carril; 8196=Alarma de colisión de peatones; 8197=blind_spot_monitoring_alarm; 12289=equipment_blocking_alarm; 12290=infrared_blocking_alarm; 122…
- Opciones getAlarmGrades: 1=low_risk_alarm; 2=normal_risk_alarm; 3=high_risk_alarm
- Opciones getFlagStatus: 0=not_available; 1=start_flag; 2=end_flag
- Columnas: did=device_idno, time=Tiempo, status=Estado, desc=Descripcion
- C++: POST {userServer}/2/74 Command=38149 query=['Command', 'DevIDNO', 'jsession']
- Claves de cuerpo: alarmFlag, alarmId, alarmLevel, did, id, startTime, tipText
### taxi_center_fee.js — html `deviceSetting/taxi/taxi_center_fee.html` w820 h450 · abre: `taxiCenterFee` (monitorTreeMenu_ztree.js) · menú: `taxi_center_fee`="taxi_center_fee" [guard: -] · tipo: **COMANDO a dispositivo/servidor C++ (POST {user}/2/74)**
- Opciones initControlFlag: 1=Recargo por combustible; 2=taxi_discount_rate; 3=Tarifa de pedido; 4=taxi_show_info_tips
- Columnas: idno=Placa, time=Tiempo, type=Tipo, status=Estado, content=Contenido
- C++: POST {userServer}/2/74 Command=35745 query=['Command', 'DevIDNO', 'jsession']
- Claves de cuerpo: discountFee, discountRate, enableTime, enableTimeCall, enableTimeRate, feeFuel, fee_data, fee_id, id, immediateFee, reservationFee, showInfo, type, vid
### taxi_edit_driver.js — html `deviceSetting/taxi/taxi_edit_driver.html` w820 h600 · abre: `taxiEditDriver` (monitorTreeMenu_ztree.js) · menú: `taxi_edit_driver`="taxi_edit_driver" [guard: -] · tipo: **COMANDO a dispositivo/servidor C++ (POST {user}/2/74)**
- Columnas: idno=Placa, time=Tiempo, status=Estado, content=Contenido
- C++: POST {userServer}/2/74 Command=35829 query=['Command', 'DevIDNO', 'jsession']
- Claves de cuerpo: P1, P2, P3, P4, P5, P6, P7, id, vid
### taxi_check_face.js — html `deviceSetting/taxi/taxi_check_face.html` w900 h450 · abre: `taxiCheckFace` (monitorTreeMenu_ztree.js) · menú: `taxi_check_face`="taxi_check_face" [guard: -] · tipo: **COMANDO a dispositivo/servidor C++ (POST {user}/2/74)**
- Columnas: idno=Placa, time=Tiempo, status=Estado, content=Contenido
- C++: POST {userServer}/2/74 Command=63488 query=['Command', 'DevIDNO', 'jsession']
- Claves de cuerpo: id, item, vid

## B. TTS y mensajes

### issuedInformation.js — html `LocationManagement/issuedInformation.html` w880 h650 · abre: `doDown` (taxi_emergency_plan.js) · tipo: **COMANDO a servidor C++**
- Columnas: time=Tiempo, status=Estado, content=Contenido
- C++: POST {userServer}/2/5 Command=? query=[]
- Claves de cuerpo: DevIDNO, Flag, Param, Text, condiIdno, content, jsession, vehiIdnos
- Accion: jsonPost StandardTTSAction_addFixedTtsInfo.action params=[]
- Accion: jsonPost StandardTTSAction_getFixedTtsInfoList.action params=[]
- Accion: jsonPost StandardTTSAction_delFixedTtsInfo.action params=['ttsId']
### issuedTeamInformation.js — html `LocationManagement/issuedTeamInformation.html` w880 h630 · abre: `issuedTeamInformation` (monitorTreeMenu_ztree.js) · menú: `issued_team_type`="Empresa emisora ​​TTS" [guard: isAdmin() || isMaster()] · tipo: **escritura/acción HTTP**
- Columnas: time=Tiempo, status=Estado, content=Contenido
- Claves de cuerpo: companyIds, content
- Accion: jsonPost StandardTTSAction_addFixedTtsInfo.action params=[]
- Accion: jsonPost StandardHuanQiViolationRecordAction_saveTtsRecord.action params=[]
- Accion: jsonPost StandardTTSAction_getFixedTtsInfoList.action params=[]
- Accion: jsonPost StandardTTSAction_delFixedTtsInfo.action params=['ttsId']
### textMessageDelivery.js — html `LocationManagement/textMessageDelivery.html` · abre: `vehicleMenuClick` (monitorTreeMenu_ztree.js) · tipo: **COMANDO a dispositivo/servidor C++ (POST {user}/2/74)**
- Columnas: index=Indice, vehicleNo=Placa, createTime=Tiempo, textType=Tipo de información, status=Estado, content=Enviar contenido
- C++: POST {userServer}/2/74 Command=33536 query=['Command', 'DevIDNO', 'toMap', 'jsession']
- Claves de cuerpo: dataStr
- Accion: ? /808gps/StandardVehicleAction_loadVehicles.action params=['type', 'status']
- Accion: ? StandardTTSAction_ajaxRefreshParam905Config.action params=['Command', 'DevIDNO', 'jsession', 'toMap']
### EventSettings.js — html `LocationManagement/EventSettings.html` w700 h545 · abre: `do905EventSettings` (monitorTreeMenu_ztree.js) · menú: `Event_settings`="Configuración del evento" [guard: -] · tipo: **COMANDO a dispositivo/servidor C++ (POST {user}/2/74)**
- Campos: SettingtypeS=Tipo de configuración[select]; Event_ID_1=ID de evento[input,3]{(0~255)}; content_1=Contenido[input,127]{(Hasta 127 caracteres)}; Event_ID_2=ID de evento[input,3]{(0~255)}; content_2=Contenido[input,127]{(Hasta 127 caracteres)}; Event_ID_3=ID de evento[input,3]{(0~255)}; content_3=Contenido[input,127]{(Hasta 127 caracteres)}; Event_ID_4=ID de evento[input,3]{(0~255)}; content_4=Contenido[input,127]{(Hasta 127 caracteres)}
- Opciones initSettingType: 0=Eliminar todos los elementos de información del terminal; 1=Evento de actualización; 3=Modificar evento; 4=Eliminar eventos específicos; 2=Agregar evento
- C++: POST {userServer}/2/74 Command=33537 query=['Command', 'DevIDNO', 'jsession']
- Claves de cuerpo: Count, EVIT, SETP, id, utf8, vid
### QuestionsIssued.js — html `LocationManagement/QuestionsIssued.html` · abre: `do905QuestionsIssued` (monitorTreeMenu_ztree.js) · menú: `Questions_issued`="Preguntas emitidas" [guard: -] · tipo: **COMANDO a dispositivo/servidor C++ (POST {user}/2/74)**
- Campos: Signs=Firmar[]; questions=Problema[input,127]{(Hasta 127 caracteres)}; answer_1=Respuesta1[input,127]{(Hasta 127 caracteres)}; answer_2=Respuesta2[input,127]{(Hasta 127 caracteres)}; answer_3=Respuesta3[input,127]{(Hasta 127 caracteres)}; answer_4=Respuesta4[input,127]{(Hasta 127 caracteres)}; correctAnswer=Respuesta correcta[input]
- Opciones initSettingType: (igual que en EventSettings.js)
- Opciones getAlarmItems: 1=Urgencia; 2=TTS; 3=Pantalla de visualización
- Columnas: idno=Placa, time=Tiempo, status=Estado, content=Contenido, type=Tipo, type=Seleccionar
- C++: POST {userServer}/2/74 Command=33538 query=['Command', 'DevIDNO', 'jsession']
- Claves de cuerpo: ANSL, Flag, QS, id, utf8, vid
### InformationSetting.js — html `LocationManagement/InformationSetting.html` w800 h591 · abre: `do808InformationSetting` (monitorTreeMenu_ztree.js) · menú: `Information_Setting`="Configuración de información" [guard: isParamConfigSupport()] · tipo: **COMANDO a dispositivo/servidor C++ (POST {user}/2/74)**
- Campos: SettingType=Tipo de configuración[select]; Event_ID_1=ID1[input,3]{(0~255)}; content_1=Contenido1[input,127]{(Hasta 127 caracteres)}; Event_ID_2=ID2[input,3]{(0~255)}; content_2=Contenido2[input,127]{(Hasta 127 caracteres)}; Event_ID_3=ID3[input,3]{(0~255)}; content_3=Contenido3[input,127]{(Hasta 127 caracteres)}; Event_ID_4=ID4[input,3]{(0~255)}; content_4=Contenido4[input,127]{(Hasta 127 caracteres)}; informationType=Tipo de información[input,3]{(0~255)}; reportContent=Contenido[textArea,127]{(Hasta 127 caracteres)}
- Opciones initSettingType: 0=Eliminar todos los elementos de información del terminal; 1=Evento de actualización; 2=Agregar evento; 3=Modificar evento
- C++: POST {userServer}/2/74 Command=Command_ query=['Command', 'DevIDNO', 'jsession']
- Claves de cuerpo: EVIT, INTY, SETP, TextInfo, id, utf8, vid
### policeIssuedInformation.js — html `LocationManagement/policeIssuedInformation.html` w680 h333 · abre: `doVehicleElectronicFence` (monitorMedia.js) · tipo: **escritura/acción HTTP**
- Opciones getFenceType: 2=Prohibido; 3=Prohibido
- Columnas: operator=Operador, id=ID de valla, nm=Nombre de la valla, ft=Tipo de valla, tm=Actualizar Hora, aid=Tipo de región
- Accion: ? StandardApiAction_deviceSetting.action params=['Type', 'jsession', 'DevIDNO']
- Accion: ? StandardLoginAction_findArea.action params=['id']
- Accion: ? StandardVehicleRuleAction_findRuleInfos.action params=['ruleId']

## C. Parámetros y configuración remota del equipo (deviceSetting y afines)

### deviceParamConfigOften.js — html `LocationManagement/deviceParamConfigOften.html` · abre: `do808ParamConfigOften` (monitorTreeMenu_ztree.js) · tipo: **COMANDO a dispositivo/servidor C++ (POST {user}/2/74)**
- Campos: AlarmMaskWord=Palabra de máscara de alarma[]; documentSMSSwitch=Interruptor de SMS de documento de envío de alarma[]; AlarmShootingSwitch=Interruptor de disparo de alarma[]; AlarmShootingStorageMark=Marca de almacenamiento de disparo de alarma[]; KeySign=Signo clave[]; alarmMaxSpeed=Velocidad máxima[input,3]{(0-120 Km/h)}; paramSpeedDuration=Duracion de Velocidad[input,3]{(seg.)}; paramContinuousDrivingTime=Tiempo continuo de Conduccion[input,9]{paramContinuousDrivingTime_tip}; paramTotalDriveTime=Tiempo total de Conduccion[input,9]{paramTotalDriveTime_tip}; paramMinRestPeriod=Tiempo minimo de Descanso[input,9]{paramMinRestPeriod_tip}; paramMaxParkTime=Tiempo Maximo de Parqueo[input,9]{(seg.)}; OverSpeedWarningDifference=Diferencia de advertencia de exceso de velocidad[input,3]{(1/10 Km/h)}; FatigueDrivingWarningDifference=Diferencia de advertencia de conducción por fatiga[input,9]{(segundo)}; CollisionTime=Tiempo de colisión[input,3]{(0~255)(ms)}; CollisionAcceleration=Aceleración de colisión[input,2]{(0~79)(0.1g)}; RolloverAngle=Ángulo de vuelco[input,3]{(0~255)Grados}
- Opciones initStrategy: 0=RPT temporizado; 1=Distancia RPT; 2=RPT cronometrado y de distancia
- Opciones initSolution: 0=Según el estado de ACC; 1=Según el estado del camión pesado y vacío; 2=Según el estado de inicio de sesión y el estado de ACC; 3=Según el estado de inicio de sesión y el estado de vehículos pesados ​​y vacíos
- Opciones initConfig: 0=Respuesta automática; 1=(ACC) -ON: Respuesta automática / OFF: Respuesta manual
- Opciones initFrameRate: i=i1
- Opciones initCoding: 0=0:CBRTasa de bits fija; 1=1:VBRTasa de bits variable; 2=2:ABRTasa de bits promedio
- Opciones initvideoResolution: 1=CIF; 2=WCIF; 3=D1; 4=WD1; 5=720P; 6=1080P
- Opciones initRecordingMode: 1=Grabación completa; 2=Grabación en el flop
- Opciones initStoreType: 1=Transmisión de video; 2=Flujo compuesto de audio y video
- Opciones initVideoMode: 0=Sin instalación; 1=Desactivar grabación; 2=Grabación de video del curso completo; 3=Video de camiones pesados
- Opciones initSensitivity: 0=1(' + rootElement.lang.Most_sensitive + '); 1=2; 2=3; 3=4; 4=5
- Opciones initProtocolMode: 0=TCP; 1=UDP
- Opciones initPhotoMode: 0=No habilitar; 1=Viaje completo; 2=Bajo carga pesada
- Opciones initResolution: 0=320*240; 1=640*480; 2=800*600; 3=1024*768; 4=1280*960; 5=1920*1080
- Opciones initVolume: 0=0; 1=1; 2=2; 3=3; 4=4; 5=5; 6=6; 7=7; 8=8; 9=9
- Opciones getAlarmItems: 1=Emergencia; 2=Alarma de exceso de velocidad; 3=Conducir por fatiga; 4=Alerta temprana; 5=Fallo del módulo GNSS; 6=Antena GNSS perdida o cortada; 7=Cortocircuito de antena GNSS; 8=Subtensión de alimentación principal; 9=Fallo del suministro principal; 10=LCD o falla de pantalla; 11=Fallo del módulo TTSAlarm; 12=Mal funcionamiento de la cámaraAlarm; 13=Fallo del módulo de la tarjeta IC de permiso de transporte por carretera; 14=Advertencia de exceso de velocidad; 15=Advertencia de conducción…
- Opciones initImage: 0=1; 1=2; 2=3; 3=4; 4=5; 5=6; 6=7; 7=8; 8=9; 9=10
- Opciones initPlate: 0=Tarjeta Azul; 1=Tarjeta Amarilla; 2=Tarjeta Negra; 3=Tarjeta Blanca; 4=Verde; 5=Otro
- Columnas: idno=Placa, time=Tiempo, status=Estado, content=Contenido, type=Tipo, type=No seleccionado
- C++: POST {userServer}/2/74 Command=33027 query=['Command', 'DevIDNO', 'jsession']
- C++: POST {userServer}/2/74 Command=33028 query=['Command', 'DevIDNO', 'jsession']
- Claves de cuerpo: 80, 81, 82, 83, 84, 85, 86, 87, 88, 89, 90, 91, 92, 93, 94, id, vid
### deviceParamConfig_905_beijing.js — html `LocationManagement/deviceParamConfig_905_beijing.html` w900 h670 · abre: `taxiParamConfig` (monitorTreeMenu_ztree.js) · menú: `taxi_param_setting`="Configuración de parámetros" [guard: isParamConfigSupport()] · tipo: **COMANDO a dispositivo/servidor C++ (POST {user}/2/74)**
- Campos: p_0x55=Velocidad máxima[input,3]{(0-255 KM / H)}; p_0x56=Duracion de Velocidad[input,3]{(0-255 seg.)}; p_0x57=Umbral de tiempo de conducción continuo[input,5]{(seg.)}; p_0x58=Tiempo minimo de Descanso[input,5]{(seg.)}; p_0x59=Tiempo Maximo de Parqueo[input,5]{(seg.)}; p_0x5A=Umbral de tiempo de conducción acumulado para el día[input,5]{(seg.)}; p_0x80=Lectura de Odometro[input,9]{(1/10 KM)}; p_0x20=Estrategia de informes de ubicación[select]; p_0x21=Solución de informes de ubicación[select]; p_0x22=Intervalo de informes no registrados[input,5]{(seg.)}; p_0x23=ACC OFF Intervalo de informe[input,5]{(seg.)}; p_0x24=ACC ON Intervalo de informes[input,5]{(seg.)}; p_0x25=Intervalo de informes de vehículos vacíos[input,5]{(seg.)}; p_0x26=Intervalo de notificación de camiones pesados[input,5]{(seg.)}; p_0x27=Intervalo de Sueño[input,5]{(seg.)}; p_0x28=Intervalo Alarma de Emergencia[input,5]{(seg.)}; p_0xAF=Tiempo para ingresar al modo de suspensión después de ACC OFF[input,5]{(seg.)}; p_0x29=Intervalo de distancia de notificación no registrado[input,5]{(meter)}; p_0x2A=ACC OFF Informe Intervalo de distancia[input,5]{(meter)}; p_0x2B=ACC ON Informe Intervalo de distancia[input,5]{(meter)}; p_0x2C=Intervalo de distancia de notificación de vehículo vacío[input,5]{(meter)}; p_0x2D=Intervalo de distancia de notificación de vehículos pesados[input,5]{(meter)}; p_0x2E=Intervalo de dormir x distancia[input,5]{(meter)}; p_0x2F=Intervalo de Alarma Emergencia x Distancia[input,5]{(meter)}; p_0x30=Relleno de inflexión de ángulo de biografía[input,3]{(0-179 grados)}; p_0x50=Palabra de máscara de alarma[]; p_0x51=Interruptor de SMS de documento de envío de alarma[]; p_0x52=Interruptor de disparo de alarma[]; p_0x53=Marca de almacenamiento de disparo de alarma[]; p_0x45=Estrategia de 
- Opciones initAdType: 0=car_advertising; 1=off_advertising
- Opciones initStrategy: (igual que en deviceParamConfigOften.js)
- Opciones initSolution: (igual que en deviceParamConfigOften.js)
- Opciones initRecordingMode: (igual que en deviceParamConfigOften.js)
- Opciones initRemoteLock: 0=Abrir; 1=Cerrar
- Opciones initSignInFace: 0=sign_in_mode_remote_setting_param_0; 1=sign_in_mode_remote_setting_param_1; 2=sign_in_mode_remote_setting_param_2
- Opciones initConfig: (igual que en deviceParamConfigOften.js)
- Opciones initVolume: (igual que en deviceParamConfigOften.js)
- Opciones getAlarmItems: 1=Emergencia; 2=Alerta temprana; 3=Fallo del módulo de posicionamiento del satélite; 4=Antena de posicionamiento satelital faltante o cortada; 5=Cortocircuito de la antena de posicionamiento del satélite; 6=Subtensión de alimentación principal de ISU; 7=Apagado principal de ISU; 8=El cristal líquido (LCD) muestra una falla en la ISU; 9=Fallo del módulo de síntesis de voz; 10=Mal funcionamiento de la cámara; 11=Fallo del dispositivo de cálculo de impuestos; 12=Fallo del evaluador de servicios…
- Opciones initImage: 1=1; 2=2; 3=3; 4=4; 5=5; 6=6; 7=7; 8=8; 9=9; 10=10
- Opciones initPlate: (igual que en deviceParamConfigOften.js)
- Columnas: idno=device_idno, time=Tiempo, status=Estado, type=Tipo, type_=Seleccionar
- C++: POST {userServer}/2/74 Command=33027 query=['Command', 'DevIDNO', 'jsession']
- C++: POST {gatewayServer}/2/74 Command=33027 query=['Command', 'DevIDNO', 'jsession']
- C++: POST {userServer}/2/74 Command=33028 query=['Command', 'DevIDNO', 'toMap', 'jsession']
- Claves de cuerpo: P1, P2, P3, P36626, P4, P5, P6, ad, id, vid
### deviceParamConfigValuation.js — tipo: **COMANDO a dispositivo/servidor C++ (POST {user}/2/74)**
- Campos: p_0x90=Límites en el número de veces que funciona el dispositivo de medición[input,4]{(0~9999);0No significa restricciones}; p_0x91=Límite de tiempo del dispositivo de medición[input,10]{(YYYYMMDDhh);0000000000No significa restricciones}; p_0x96=remote_lock_meter[select,'']; p_0x97=interruption_center_allowed_operating_hours[input,4]{interruption_center_allowed_operating_hours_tips}
- Opciones initRemoteLock: (igual que en deviceParamConfig_905_beijing.js)
- Columnas: idno=device_idno, time=Tiempo, status=Estado, type=Tipo
- C++: POST {userServer}/2/74 Command=33027 query=['Command', 'DevIDNO', 'jsession']
- C++: POST {userServer}/2/74 Command=33028 query=['Command', 'DevIDNO', 'toMap', 'jsession']
- Claves de cuerpo: id, vid
### deviceParamConfigTtx.js — html `LocationManagement/deviceParamConfigTtx.html` w700 h615 · abre: `doTtxParamConfig` (monitorTreeMenu_ztree.js) · tipo: **COMANDO a dispositivo/servidor C++ (POST {user}/2/74)**
- Campos: devIdno=device_idno[input,40]; phone=número de teléfono móvil[input,20]; vehiIdno=Placa[input,40]; mediaIp=IP del servidor de medios[input,20]; mediaPort=Puerto del servidor de medios[input,10]; mainSvrIp=IP principal del servidor[input,20]; mainSvrPort=Puerto del servidor principal[input,10]; subSvrIp=IP de servidor de respaldo[input,20]; subSvrPort=Puerto de servidor de respaldo[input,10]; channel=Canal[]; stream=Tipo de secuencia de código[]; switch=Interruptor de video[]; sound=Video Sound[]; resolution=Resolución[]; framerate=frameRate[]; quality=quality[]; codeIoChannel=Canal[]; codeIoresolution=Resolución[]; codeIoframerate=frameRate[]; codeRate=codeRate[]; channel-PTZ=Canal[]; protocol=Protocolo[]; baud=Velocidad en baudios[]; dataBit=Bit de datos[]; stopBit=Bit de parada[]; checksum=Verificar código[]; address=Código de dirección[input,2]{(0-99)}; lowEnable=Habilitar[]; lowUnit=Unidad[]; lowSpeed=Velocidad baja[input,3]{(0-200)}; overEnable=Habilitar[]; overUnit=Unidad[]; overSpeed=Sobre velocidad[input,3]{(0-200)}; timeEnable=Habilitar[]; timeUnit=Unidad[]; timeSecond=Tiempo de espera[input,2]{(0-99)}
- Opciones loadPoliceCodeSuc: chns[i].no=chns[i]
- Opciones loadPoliceCodeIoSuc: chnsIo[i].no=chnsIo[i]
- Opciones initDeviceChannelList: i=chnNames[i]; i=CH(i1); 0=CH1
- Opciones initStreamList: 0=Transmisión principal; 1=Sub-stream
- Opciones initSwitchList: 0=Cerrar; 1=Abrir
- Opciones initSoundList: 0=noContain; 1=contain
- Opciones initResolutionList: 0=D1; 1=HD1; 2=CIF; resolutionId=resolutions[resolutionId].name
- Opciones initResolution: 0=CIF; 1=D1; 2=720P; 3=1080P
- Opciones initFramerateList: i=i; i=i
- Opciones initByteRateList: i=i
- Opciones initQualityList: i=i; i=i
- Opciones initProtocolList: 0=PELCO-D; 1=PELCO-P
- Opciones initBaudList: 0=1200; 1=2400; 2=4800; 3=9600
- Opciones initDataBitList: i=i
- Opciones initStopBitList: 1=1; 2=2
- Opciones initChecksumList: 0=None; 1=Odd; 2=Even; 3=Mark; 4=Space
- Opciones initSpeedUnitList: 0=KM / H; 1=Mi / H; 2=NMi / H
- C++: POST {userServer}/2/74 Command=517 query=['Command', 'DevIDNO', 'jsession']
- Claves de cuerpo: Action, Baudrate, CenterIP_0, CenterIP_1, CenterIP_2, Channel, ChannelId, Check, CodeIoframerate, CodeIoresolution, CodeRate, ContrlPort_0, ContrlPort_1, ContrlPort_2, Databit, DevPhone, DevPlate, EtNum, FrameRate, HaveAudio, IsRec, LowSpeed, LowSpeedIsEnable, LowSpeedUnit, OverSpeed, OverSpeedIsEnable, OverSpeedUnit, OverTime, PeakingIsEnable, Protocol, Quality, Resolution, Stopbit, StreamType, TimeUnit, Type, a, br, devIdno, fr, id, q, r, rec, vid
- Accion: ? StandardPositionAction_deviceSetting.action params=['Type', 'jsession', 'DevIDNO']
### deviceParamConfigToOther.js — html `LocationManagement/deviceParamConfigToOther.html` w400 h630 · abre: `ajaxSaveParamConfigToOther` (taxi_center_fee.js) · tipo: **lectura/UI**
### setting.js — html `deviceSetting/areaOrLineSetting/setting.html` · abre: `doSelectLine` (monitorTreeMenu_ztree.js) · menú: `fence_line_settings`="Configuración de línea" [guard: -] · tipo: **lectura/UI**
- Claves de cuerpo: chn, m_cfr, m_crs, m_rs, s_cfr, s_crs, s_rs
### setting.js — html `deviceSetting/areaOrLineSetting/setting.html` · abre: `doSelectLine` (monitorTreeMenu_ztree.js) · menú: `fence_line_settings`="Configuración de línea" [guard: -] · tipo: **escritura/acción HTTP**
- Campos: channel=Canal[]; switch=Interruptor de video[]; sound=Video Sound[]; resolution=Resolución[]; framerate=frameRate[]; quality=quality[]; codeIoChannel=Canal[]; codeIoresolution=Resolución[]; codeIoframerate=frameRate[]; codeRate=codeRate[]
- Opciones loadPoliceCodeSuc: (igual que en deviceParamConfigTtx.js)
- Opciones loadPoliceCodeIoSuc: (igual que en deviceParamConfigTtx.js)
- Opciones initDeviceChannelList: i=CH(i1); 0=CH1
- Opciones initSwitchList: (igual que en deviceParamConfigTtx.js)
- Opciones initSoundList: (igual que en deviceParamConfigTtx.js)
- Opciones initResolutionList: resolutionId=resolutions[resolutionId].name
- Opciones initResolution: (igual que en deviceParamConfigTtx.js)
- Opciones initFramerateList: i=i
- Opciones initByteRateList: (igual que en deviceParamConfigTtx.js)
- Opciones initQualityList: i=i
- Claves de cuerpo: ChannelId, CodeIoframerate, CodeIoresolution, CodeRate, FrameRate, HaveAudio, IsRec, Quality, Resolution, Type, a, br, fr, q, r, rec
- Accion: ? StandardApiAction_deviceSetting.action params=['Type', 'jsession', 'DevIDNO']
### setting.js — html `deviceSetting/areaOrLineSetting/setting.html` · abre: `doSelectLine` (monitorTreeMenu_ztree.js) · menú: `fence_line_settings`="Configuración de línea" [guard: -] · tipo: **escritura/acción HTTP**
- Campos: speed=codeRate[input]; second=quality[input]; devID=frameRate[input]; ipaddress=Resolución[input]; port=Video Sound[input]
- Claves de cuerpo: devid, duration, ipaddress, port, speedover, type
- Accion: ? StandardApiAction_deviceSetting.action params=['Type', 'jsession', 'DevIDNO']
### setting.js — html `deviceSetting/areaOrLineSetting/setting.html` · abre: `doSelectLine` (monitorTreeMenu_ztree.js) · menú: `fence_line_settings`="Configuración de línea" [guard: -] · tipo: **escritura/acción HTTP**
- Opciones getFenceType: (igual que en policeIssuedInformation.js)
- Columnas: operator=Operador, id=ID de valla, nm=Nombre de la valla, ft=Tipo de valla, tm=Actualizar Hora, aid=Tipo de región
- Accion: ? StandardApiAction_deviceSetting.action params=['Type', 'jsession', 'DevIDNO']
- Accion: ? StandardLoginAction_findArea.action params=['id']
- Accion: ? StandardVehicleRuleAction_findRuleInfos.action params=['ruleId']
### setting.js — html `deviceSetting/areaOrLineSetting/setting.html` · abre: `doSelectLine` (monitorTreeMenu_ztree.js) · menú: `fence_line_settings`="Configuración de línea" [guard: -] · tipo: **escritura/acción HTTP**
- Campos: videoEncode=videoEncoding[]; 264resolution=Resolución[]; 265resolution=Resolución[]; frameRate=frameRate[]; quality=quality[]
- Opciones getVideoEncode: 0=264; 4=265
- Opciones getResolution: array[i]=array[i]
- Opciones getFrameRate: 10=10; 15=15; 20=20; 25=25; 30=30
- Opciones getQuality: 1=high; 2=Middle; 3=Bajo
- Claves de cuerpo: codecName, videoCodec
- Accion: ? StandardApiAction_deviceSetting.action params=['Type', 'jsession', 'DevIDNO']
### setting.js — html `deviceSetting/areaOrLineSetting/setting.html` · abre: `doSelectLine` (monitorTreeMenu_ztree.js) · menú: `fence_line_settings`="Configuración de línea" [guard: -] · tipo: **escritura/acción HTTP**
- Opciones initVolume: 0=Canal1; 1=Canal2; 2=Canal3; 3=Canal4; 4=Canal5; 5=Canal6; 6=Canal7; 7=Canal8; 8=Canal9; 9=Canal10; 10=Canal11; 11=Canal12; 12=Canal13; 13=Canal14; 14=Canal15; 15=Canal16
- Opciones inintTireUnit: 0=kg/cm²; 1=bar; 2=Kpa; 3=PSI
- Opciones initPhoto: 0=no_open; 1=Imágenes de sincronización; 2=photo_distance_interval; 3=card_start_drive_trigger; 3=sim_card_in; 4=ignition_trigger
- Opciones initPhotoHuNan: 0=no_open; 1=timing_trigger; 2=fixed_distance_trigger; 3=card_start_drive_trigger
- Opciones driverComparisonSwitch: 0 + i=Cerrar; 1 + i=Abrir
- Opciones inintPath: 0=Default_path; 1=Custom_path
- Opciones initPhotoResolution: 1=352*288; 2=704*288; 3=704*576; 4=640*480; 5=1280*720; 6=1920*1080
- Opciones initRecResolution: 1=CIF; 2=HD1; 3=D1; 4=WD1; 5=VGA; 6=720P; 7=1080P
- Opciones initHuNanAlarmEnable: 0=Overcrowding_alarm; 0=physiological_fatigue_driving_alarm; 2=receive_call_the_handheld_phone; 4=smoking_alarm; 6=do_not_look_forward; 8=camera_deviates_driving_position; 16=play_cell_phone; 18=not_wearing_seat_belt; 24=equipment_blocking_failure_alarm; 25=Fallo de gafas de sol; 4=lane_departure; 6=forward_collision; 8=pedestrian_collision; 10=car_is_too_close
- Opciones initAdasAlarmEnableGanSu: 0=alarm_forward_one; 1=alarm_forward_two; 2=alarm_deviate_one; 3=alarm_deviate_two; 4=alarm_vehicle_one; 5=alarm_vehicle_two; 6=alarm_goer_one; 7=alarm_goer_two
- Opciones initDsmAlarmEnableGanSu: 0=alarm_tired_one; 1=alarm_tired_two; 2=alarm_call_one; 3=alarm_call_two; 4=userPhone_leave1; 5=userPhone_leave2; 6=alarm_Not_looking_ahead_one; 7=alarm_Not_looking_ahead_two; 8=driverNotMonitored_leave1; 9=driverNotMonitored_leave2; 10=alarm_smoke_one; 11=alarm_smoke_two; 18=alarm_Leave_steering_wheel_one; 19=alarm_Leave_steering_wheel_two; 20=alarm_no_seat_belt_one; 21=alarm_no_seat_belt_two; 22=pedestrian_monitoring_carriages_one; 23=pedestrian_monitoring_carriages_two; 24=equip…
- Opciones initAlarmEnableGuangXi: 0=alarm_name_1439; 4=alarm_deviate_one; 5=alarm_deviate_two; 6=alarm_forward_one; 7=alarm_forward_two; 8=alarm_goer_one; 9=alarm_goer_two; 10=alarm_vehicle_one; 11=alarm_vehicle_two; 16=Alarma de rebasamiento para señales de tráfico
- Opciones initAlarmEnable: 0=alarm_block_one; 1=alarm_block_two; 2=alarm_change_one; 3=alarm_change_two; 4=alarm_deviate_one; 5=alarm_deviate_two; 6=alarm_forward_one; 7=alarm_forward_two; 8=alarm_goer_one; 9=alarm_goer_two; 10=alarm_vehicle_one; 11=alarm_vehicle_two; 12=right_blind_zone_one; 13=right_blind_zone_two; 14=ahead_blind_zone_one; 15=ahead_blind_zone_two; 16=Alarma de rebasamiento para señales de tráfico; 17=lane_departure_distinguishes; 17=Crossing_speed_alarm; 17=lane_change_one; 18=lane_change_two; 19=…
- Opciones initEventEnable: 0=event_road_sign; 1=event_photo; 0=event_change_driver; 1=event_photo; 2=Evento de identificación del conductor
- Opciones getAlarmTypeBeiJing: 62737=alarm_tired_now; 62738=No mire hacia adelante por mucho tiempo; 62739=Alarma de fumar; 62740=alarm_call_now; 62741=hands_off_wheel_same_time; 62742=alarm_without_seat_belt; 62743=driver_position_alarm; 62744=Alarma por discrepancia fiscal; 62753=Alarma de colisión frontal; 62754=Distancia del automóvil cerca de la alarma; 62755=Alarma de desviación de carril; 62756=Alarma de colisión de peatones; 62757=blind_spot_monitoring_alarm
- Opciones getAlarmLeaveBeiJing: 1=low_risk_alarm; 2=general_risk_alarm; 3=high_risk_alarm
- Opciones getBroadcastBeiJing: 0=unbroadcast; 1=broadcast
- Opciones inintInstallDirection: 1=direction_one; 2=direction_two
- Opciones initVideoResolutionHeiLongJiang: 1=D1; 2=WD1; 3=720P; 4=1080P; 5=hlj_photo_resolution_max
- Opciones initPhotoResolutionHeiLongJiang: 1=1280*720; 2=1920*1080; 3=hlj_photo_resolution_max
- Columnas: type=Seleccionar
- Claves de cuerpo: P57656, P57657, P57664, P57665, P61441, P61442, P61673, P61674, P62308, P62309, P62310, P62312, P62320, P62322, P62323, P62464, P65281, P65282
- Accion: ? StandardHttpSendAction_getParm.action params=['DevIDNO', 'jsession']
- Accion: ? StandardHttpSendAction_setParm.action params=['DevIDNO', 'jsession']
- Accion: ? StandardHttpSendAction_setParm.action params=['DevIDNO', 'jsession', 'ExtendedProtocol']
### deviceParamConfigToOtherApi.js — html `deviceSetting/weight/deviceParamConfigToOtherApi.html` w387 h143 · abre: `saveToOthers` (water.js) · tipo: **lectura/UI**
- Accion: jsonGet /VehiAction_getUserVehicleForTree.action params=['userSession', 'toMap', 'type', 'extra', 'isNotFilterOffline']
### deviceInfo_shubiao.js — html `deviceSetting/subiao/deviceInfo_shubiao.html` · abre: `doSuBiaoParamStatus` (monitorTreeMenu_ztree.js) · tipo: **escritura/acción HTTP**
- Campos: /*'adas_devType=/*lang.dev_type[]; */ 'adas_work=*/ lang.work[]; adas_alarm=AlarmStatus[]; /*'driver_devType=/*lang.dev_type[]; */ 'driver_work=*/ lang.work[]; driver_alarm=AlarmStatus[]; /*'tire_devType=/*lang.dev_type[]; */ 'tire_work=*/ lang.work[]; tire_alarm=AlarmStatus[]; /*'blind_devType=/*lang.dev_type[]; */ 'blind_work=*/ lang.work[]; blind_alarm=AlarmStatus[]; /*'lca_devType=/*lang.dev_type[]; */ 'lca_work=*/ lang.work[]; lca_alarm=AlarmStatus[]; /*'dra_devType=/*lang.dev_type[]; */ 'dra_work=*/ lang.work[]; dra_alarm=AlarmStatus[]; /*'int_devType=/*lang.dev_type[]; */'int_work=*/ lang.work[]; int_alarm=AlarmStatus[]; /*'cb_devType=/*lang.dev_type[]; */ 'cb_work=*/lang.work[]; cb_alarm=AlarmStatus[]; adas_company=Nombre de Empresa[]; adas_model=Modelo[]; adas_hard=Version Hardware[]; adas_soft=Version Software[]; adas_devID=dev_id[]; adas_customer=customer_code[]; driver_company=Nombre de Empresa[]; driver_model=Modelo[]; driver_hard=Version Hardware[]; driver_soft=Version Software[]; driver_devID=dev_id[]; driver_customer=customer_code[]; tire_company=Nombre de Empresa[]; tire_model=Modelo[]; tire_hard=Version Hardware[]; tire_soft=Version Software[]; tire_devID=dev_id[]; tire_customer=customer_code[]; blind_company=Nombre de Empresa[]; blind_model=Modelo[]; blind_hard=Version Hardware[]; blind_soft=Version Software[]; blind_devID=dev_id[]; blind_customer=customer_code[]; lca_company=Nombre de Empresa[]; lca_model=Modelo[]; lca_hard=Version Hardware[]; lca_soft=Version Software[]; lca_devID=dev_id[]; lca_customer=customer_code[]; dra_company=Nombre de Empresa[]; dra_model=Modelo[]; dra_hard=Version Hardware[]; dra_soft=Version Software[]; dra_devID=dev_id[]; dra_customer=customer_code[]; int_company=Nombre de Empresa[]; int_model=Modelo[]; int_hard=Ve
- Accion: ? /StandardHttpSendAction_getDevInfo.action params=['DevIDNO', 'jsession']
### deviceFlowConfig.js — html `LocationManagement/deviceFlowConfig.html` w820 h660 · abre: `deviceFlowConfig` (monitorTreeMenu_ztree.js) · tipo: **escritura/acción HTTP**
- Campos: dayUse=Usado hoy[input]; dayUseVideo=Video de hoy usado[input]; monthUse=Mes utilizado[input]; monthUseVideo=Mes video usado[input]; monthSurplus=Excedente del mes[input]; settlementDayFrom=Distancia de fecha de liquidación[input]; monitorOpen=Abrir monitor[]; settlementDay=Fecha de liquidación[input,2]; monthLimit=Límite mensual[input,7]; dayLimit=Límite de día[input,7]; dayRemindOpen=Abrir recordatorio diario[]; dayRemind=Recordatorio diario[input,2]; monthRemindOpen=Abrir recordatorio mensual[]; monthRemind=Recordatorio mensual[input,2]; overLimitOpen=Restricción abierta[]
- Claves de cuerpo: did, fdl, fml, ndr, nflt, nmr, nmtd, nodfr, nofc, nomfr
- Accion: jsonGet StandardFlowAction_getFlowInfo.action params=['devIdno']
- Accion: ? StandardFlowAction_saveConfig.action params=[]
### flowToOther.js — html `LocationManagement/flowToOther.html` w400 h630 · abre: `ajaxSaveFlowConfigToOther` (deviceFlowConfig.js) · tipo: **escritura/acción HTTP**
- Claves de cuerpo: devIdnos
- Accion: .get StandardFlowAction_saveFlowToOther.action params=['devIdno']
### upgrademation.js — html `LocationManagement/upgrademation.html` w720 h350 · abre: `offlineUpgrade` (monitorTreeMenu_ztree.js) · menú: `issued_file`="Archivo emitido" [guard: -]; `offline_upgrade`="OFL UPG" [guard: isDevUpgradeSupport()] · tipo: **escritura/acción HTTP**
- Campos: fileType=Tipo de archivo[]; fileVersion=Versión del archivo UPG[]; filename=Nombre de archivo UPG[ttype]; uploaded=Archivos cargados[ttype]; oflTask=Tarea creada[ttype]
- Opciones getFileTypes: 1=Tipo de imagen; 3=Archivo de configuración
- Opciones getOflFiles: oflFiles[i].id=oflFiles[i].sp
- Opciones getPhotoFiles: photoFiles[i].id=photoFiles[i].sp
- Opciones getConfigFiles: configFiles[i].id=configFiles[i].sp
- Claves de cuerpo: ct, did, fid, ft, id, ts
- Accion: jsonGet StandardDeviceAction_getFileUpgrade.action params=['devIdno', 'protocol', 'factoryType', 'isUpgrade']
- Accion: ? StandardDeviceAction_saveFileUpgrade.action params=[]
- Accion: jsonGet StandardDeviceAction_deleteDeviceFileUpgrade.action params=['devIdno', 'fileId']
### upgradeToOther.js — html `LocationManagement/upgradeToOther.html` · abre: `saveToOthers` (upgrademation.js) · tipo: **escritura/acción HTTP**
- Claves de cuerpo: ct, fid, ft, ts
- Accion: ? StandardDeviceAction_saveOtherUpgrade.action params=['devIdnos']
### file_detail.js — html `LocationManagement/file_detail.html` · abre: `manageFile` (upgrademation.js) · tipo: **escritura/acción HTTP**
- Columnas: index=Indice, operator=Operador, fileName=Nombre de archivo, verNum=Version #, verName=Nombre de Version, fileDesc=Descripción del archivo, upDate=Archivos cargados
- Claves de cuerpo: param
- Accion: ? StandardDeviceAction_getFileList.action params=['begintime', 'endtime', 'protocol', 'factoryType', 'fileType']
- Accion: ? StandardDeviceAction_getFileList.action params=[]
- Accion: jsonGet StandardDeviceAction_deleteFileUpgrade.action params=['id']
- Accion: ? StandardDeviceAction_uploadFileEx.action params=['devIdno', 'protocol', 'factoryType', 'param', 'fileType']
### wifiApplication.js — html `LocationManagement/wifiApplication.html` w640 h520 · abre: `wifiApplication` (monitorTreeMenu_ztree.js) · tipo: **lectura/UI**
- Campos: vehiIdno=Placa[]; devIdno=device_idno[]; downLoadServerName=DownloadServer[]; downLoadStationName=Estación DownLoad[]; updateTime=Tiempo de recepción[]
- Accion: jsonGet StandardWifiApplicationAction_getWifiApplicationStatus.action params=['devIdno']
- Accion: jsonGet StandardWifiApplicationAction_getSsidMatching.action params=['downLoadStationId']
- Accion: jsonGet StandardWifiApplicationAction_getLanIp.action params=['downLoadStationId']
- Accion: jsonGet StandardWifiApplicationAction_getWifiDownload.action params=['vehiIdno']
- Accion: jsonGet StandardWifiApplicationAction_getSameLan.action params=['devIdno', 'downLoadServerId']
### wifiDownloadTask.js — html `LocationManagement/wifiDownloadTask.html` w800 h520 · abre: `doWifiDownloadTask` (monitorTreeMenu_ztree.js) · tipo: **escritura/acción HTTP**
- Columnas: status=TODOS, operator=Operador, index=Indice, vehiIdno=Placa, downType=Tipo de descarga, beginTime=beginTime, endTime=Finalizo, status=Estado, taskTag=Etiquetas, remark=Notas
- Accion: ? StandardDownTaskAction_getWifiDownTaskList.action params=[]
- Accion: jsonGet StandardDownTaskAction_deleteWifiDownTask.action params=['id']
### wifiDownTaskInfo.js — html `LocationManagement/wifiDownTaskInfo.html` w450 h600 · abre: `addWifiDownloadTask` (wifiDownloadTask.js) · tipo: **escritura/acción HTTP**
- Campos: vehiIdno=reportVehiIdno[]; taskTag=Etiquetas[input,240]; taskDay=date[input,10]; startTime=Inicio[input,10]; endTime=Finalizo[input,10]; downType=Tipo de descarga[]; armType=Tipo de Alarma[]; remark=Notas[textArea,240]
- Opciones getDownTypes: 1=TODOS; 2=Video; 3=Fotos; 4=Registro de alarma; 5=JPEG de alarma
- Opciones getArmType: 127=TODOS; 0=IO Alarm; 1=Speeding; 2=Velocidad Baja; 3=gravity_sensor; 4=Alarma de temperatura; 5=Alarma de detección de movimiento; 6=Línea de corte de UPS
- Columnas: downType=TODOS, armType=TODOS
- Claves de cuerpo: atp, btm, etm, lab, mak, typ, vehiIdnos, vid
- Accion: ? StandardDownTaskAction_saveWifiDownTask.action params=[]
### chooseDownStation.js — html `LocationManagement/chooseDownStation.html` w280 h150 · abre: `addDownStation` (wifiApplication.js) · tipo: **lectura/UI**
- Accion: jsonGet StandardWifiApplicationAction_getDownloadServer.action params=[]
- Accion: jsonGet StandardServerAction_allStation.action params=[]
### dataImport.js — html `LocationManagement/dataImport.html` w600 h245 · abre: `doDataImportConfig` (monitorTreeMenu_ztree.js) · menú: `param_dataImport`="import_trajectory_data" [guard: isParamConfigSupport() && isZSYRoadList()] · tipo: **escritura/acción HTTP**
- Accion: ? StandardDeviceAction_uploadDataGpsFilegq.action params=['devIdno']
### deviceInfoFind.js — html `LocationManagement/deviceInfoFind.html` w655 h685 · abre: `findDeviceInfo` (monitorTreeMenu_ztree.js) · menú: `device_info`="Info Dispositivo" [guard: isDevInfoSupport()] · tipo: **COMANDO a servidor C++**
- Campos: vehiIdno=platenumber[]; devIdno=device_idno[]; machineType=machine_type[]; version=Version #[]; netType=netTypeLabel[]; imei=IMEI[]; wireless=Módulo WLan[]; moduleType=Tipo de módulo WLan[]; wirelessAddr=WLan Network Addr[]; wifi=Módulo WIFI[]; wifiName=Nombre WIFI[]; wifiAddr=WIFI Network Addr[]; =[]; =[]
- Columnas: index=Indice, chnName=Nombre del canal, recording=Grabación, videoLost=Pérdida de video, index=Indice, number=Número de serie del disco
- C++: POST {W}/2/11 Command=? query=['DevIDNO', 'jsession']

## D. Geocercas, áreas y líneas desde el mapa

### setting.js — html `deviceSetting/areaOrLineSetting/setting.html` · abre: `doSelectLine` (monitorTreeMenu_ztree.js) · menú: `fence_line_settings`="Configuración de línea" [guard: -] · tipo: **escritura/acción HTTP**
- Columnas: vehiIdno=Región, operator=Operador, index=Indice, sendTimeStr=Enviar hora, fenceName=Región, mapMarkerType=Tipo de región, fenceTypeExpand=Muck AreaType, noDoorOpening=Sin apertura de puerta, closeCommunication=Ingrese Cerrar comunicación, collectionGnss=Ingrese Recopilar GNSS, lngType=Longitud oeste, latType=latitud sur, enterNoticePlatform=Ingrese la alarma a la plataforma, outNoticePlatform=Salida de alarma a la plataforma, enterNoticeDriver=Ingrese la alarma al conductor, outNoticeDriver=Salida de alarma al conductor, enableTimeJudgment=Según el tiempo, everyDay=Todos los días, startTimeStr=Inicio, endTimeStr=Finalizo, speedLimit=Límite, enableDrivingTime=Tiempo de viaje, weekD
- Accion: ? /regionalSettingAction_merge.action params=[]
- Accion: ? /regionalSettingAction_listSettings.action params=['devIdno', 'markType']
- Accion: ? /regionalSettingAction_batchUpdate.action params=['id']
- Accion: ? /regionalSettingAction_update.action params=[]
- Accion: ? /regionalSettingAction_sendToOther.action params=['id', 'markType']
- Accion: ? /regionalSettingAction_send.action params=['id', 'markType']
- Accion: ? /regionalSettingAction_delete.action params=['id', 'markType']
### addAreaOrLine-new.js — tipo: **lectura/UI**
- Columnas: device=Región, index=Indice, name=Nombre, operator=Operador
- Claves de cuerpo: jingdu, markType, param, weidu
- Accion: ? StandardVehicleRuleAction_listMark.action params=['markType', 'tabType']
### editAreaOrLines.js — tipo: **escritura/acción HTTP**
- Accion: ? /regionalSettingAction_find.action params=['id']
- Accion: ? /regionalSettingAction_updateEntity.action params=['id']
### batchUpdateAreaOrLines.js — tipo: **lectura/UI**
### mapFenceInfo.js — html `LocationManagement/mapFenceInfo.html` · abre: `addMapFenceInfo` (myMap.js) · tipo: **escritura/acción HTTP**
- Campos: ruleName=Nombre[input,40]; areaType=Tipo[]; province=province[]; areaName=Región[]; zone=Área[]; status=Estado[]; video=Tiempo de grabación[input,4]; videoWebcam=Cámara web de video[]; voice=Voz de advertencia[textArea,200]
- Opciones getProvinces: provinceList[i].id=provinceList[i].name
- Opciones getCitys: cityList[i].id=cityList[i].areaName
- Opciones getZones: zoneList[i].id=zoneList[i].areaName
- Opciones getFenceStatus: 2=Prohibido; 3=Prohibido
- Claves de cuerpo: areaType, beginTime, endTime, id, markId, name, param, parentId, text, type
- Accion: ? StandardVehicleRuleAction_findVehicleRule.action params=['id']
- Accion: ? StandardVehicleRuleAction_mergeVehicleRule.action params=[]
### selectFence.js — html `deviceSetting/44/selectFence.html` w600 h420 · abre: `addInfo` (setting.js) · tipo: **lectura/UI**
- Columnas: index=Indice, id=ID de valla, name=Nombre de la valla, type=Tipo de valla, markType=Tipo de región, updateTime=Actualizar Hora
- Accion: ? StandardVehicleRuleAction_getMapFenceRules.action params=['ruleType', 'existIds', 'type']
### selectArea.js — html `LocationManagement/searchVehicleSelectArea/selectArea.html` w375 h500 · abre: `addCustomSelectRegionInfo` (areaInfos.js) · tipo: **lectura/UI**
- Campos: areaType=Tipo[]; province=province[]; areaName=Región[]; zone=Área[]
- Opciones getProvinces: (igual que en mapFenceInfo.js)
- Opciones getCitys: cityList[i].id=cityList[i].name
- Opciones getZones: zoneList[i].id=zoneList[i].name
- Claves de cuerpo: areaId, areaName
- Accion: jsonGet StandardLoginAction_findArea.action params=['id']
### areaInfos.js — html `LocationManagement/searchVehicleSelectArea/areaInfos.html` w700 h400 · abre: `searchVehicleSelectArea` (location_ztree.js) · tipo: **lectura/UI**
- Columnas: operator=Operador, areaId=ID de área, areaName=Región
- Claves de cuerpo: index
### mapImport.js — html `ttxmap/mapImport.html` w600 h250 · abre: `initMyMap` (myMap.js) · tipo: **escritura/acción HTTP**
- Accion: ? StandardMapExcelAction_excel.action params=['type', 'isGlobalShare']
- Accion: .get StandardMapExcelAction_importExcel.action params=['mapType']

## E. Búsqueda de audio/imagen y multimedia

### searchImage.js — html `deviceSetting/driver/searchImage.html` w870 h830 · abre: `taxiImageInformation` (monitorTreeMenu_ztree.js) · menú: `taxi_image_config`="Buscar imagen" [guard: isParamConfigVehicleMedia()] · tipo: **escritura/acción HTTP**
- Campos: payBegin=search_image_begin[ttype,64]; payEnd=search_image_end[ttype,64]; adasBrand=search_image_chn[,64]; selectDeviceType=search_image_result[]
- Opciones addChnArray: (i + 1)=CH(i1)
- Opciones inintAlarm2: 0=alarm_emergency; 1=alarm_warning; 2=alarm_positioning_module; 3=alarm_positioning_antenna; 4=alarm_positioning_short_circuit; 5=alarm_isu_undervoltage; 6=alarm_isu_off; 7=alarm_isu_lcd; 8=alarm_tts; 9=alarm_camera; 10=alarm_meter_failure; 11=alarm_server_front_back; 12=alarm_led_screen; 13=alarm_lcd_screen; 14=alarm_safe_module; 15=alarm_led_light; 16=alarm_overspeed; 17=alarm_last_drive; 18=alarm_day_drive; 19=alarm_park_timeout; 20=alarm_area_in_out; 21=alarm_area_drive; 22=alarm_line_forb…
- Opciones inintAlarm1: 0=alarm_no_meter_operation; 1=alarm_driver_face; 2=alarm_tired; 3=alarma_distracted; 4=alarm_smoke; 5=alarm_call; 6=alarm_over_speed
- Accion: ? /StandardApiAction_uploadPhotoTaxi.action params=['jsession', 'devIdno']
- Accion: ? /StandardApiAction_login.action params=['account', 'password', 'md5']
- Accion: ? /StandardApiAction_queryPhotoTaxi.action params=['jsession', 'devIdno']
### searchAudio.js — html `deviceSetting/driver/searchAudio.html` w850 h730 · abre: `taxiAudioInformation` (monitorTreeMenu_ztree.js) · menú: `taxi_audio_config`="Buscar audio" [guard: isParamConfigVehicleMedia()] · tipo: **escritura/acción HTTP**
- Campos: payBegin=search_image_begin[ttype,64]; payEnd=search_image_end[ttype,64]; selectDeviceType=search_image_result[]
- Accion: ? /StandardApiAction_uploadAudioTaxi.action params=['jsession', 'devIdno']
- Accion: ? /StandardApiAction_login.action params=['account', 'password', 'md5']
- Accion: ? /StandardApiAction_queryAudioTaxi.action params=['jsession', 'devIdno']
### penetrate.js — html `deviceSetting/driver/penetrate.html` w850 h600 · abre: `taxiUpwardInformation` (monitorTreeMenu_ztree.js) · menú: `taxi_upward_config`="Paso de enlace ascendente" [guard: isParamConfigSupport()] · tipo: **lectura/UI**
- Campos: selectDeviceType=Tipo de Dispositivo[]; =[]; asciiData=ascii_data[textArea,64]; hexData=hex_data[textArea,64]; =[,64]
- Opciones devTypes: 0=ISU; 1=communication_module; 2=dev_type_meter; 3=dev_type_safe; 4=dev_type_led; 5=dev_type_intelligent; 6=dev_type_service_back; 7=dev_type_camera; 8=dev_type_gps; 9=dev_type_lcd; 10=dev_type_isu; 11=dev_type_service_front; -1=RFU
- Columnas: time=search_image_begin, type=Tipo de Dispositivo, dtype=factory_type, command=Comando, asciiDate=ascii_data, hexData=hex_data
- Accion: ? /StandardApiAction_login.action params=['account', 'password', 'md5']
- Accion: ? /StandardApiAction_penetrateDataTaxi.action params=['jsession', 'devIdno']
### identityDatabase.js — html `deviceSetting/chuanBiao/identityDatabase.html` w850 h700 · abre: `doChuanBiaoParamFace` (monitorTreeMenu_ztree.js) · tipo: **escritura/acción HTTP**
- Claves de cuerpo: lstData
- Accion: ? /StandardApiAction_setIdentityVault.action params=['ruiMing', 'Command', 'jsession', 'devIdno', 'type']
- Accion: ? /StandardApiAction_login.action params=['account', 'password', 'md5']
- Accion: ? /StandardApiAction_queryIdentityVault.action params=['ruiMing', 'jsession', 'devIdno', 'Command']
### selectDriver.js — html `deviceSetting/driver/selectDriver.html` w700 h600 · abre: `selDriver` (identityDatabase.js) · tipo: **escritura/acción HTTP**
- Claves de cuerpo: lstData
- Accion: ? /StandardApiAction_loadDriverFacePicture.action params=['id']
### SnapCommand.js — html `LocationManagement/SnapCommand.html` · abre: `do808SnapCommand` (monitorTreeMenu_ztree.js) · menú: `Snap_command`="Comando Snap" [guard: -]; `taxi_snap_command`="Comando Snap" [guard: isParamConfigSupport()] · tipo: **COMANDO a dispositivo/servidor C++ (POST {user}/2/74)**
- Campos: alarmChannelID=CanalID[input,3]{chnTips}; ShootingOrder=Orden de disparo[input,5]{(0 ~ 65535) 0 significa detener el disparo; 65535 significa vídeo; otros indican el número de disparos}; ShootingInterval=Intervalo de disparo[input,5]{(0~65535)Segundos}; SaveSign=Guardar signo[select]; paramVideoResolution=Resolución[select]; ImageQuality=Calidad de imagen[input,2]{(1 ~ 10,1 significa pérdida mínima de calidad)}; brightness=Brillo[input,3]{(0~255)}; contrast_ratio=Relación de contraste[input,3]{(0~127)}; saturation=Saturación[input,3]{(0~127)}; chroma=Chroma[input,3]{(0~255)}
- Opciones initSaveSign: 0=Carga en vivo; 1=Guardar
- Opciones getResolution: 0=320*240; 1=640*480; 2=800*600; 3=720*576; 4=1024*768; 5=1280*720; 1=320*240; 2=640*480; 3=800*600; 4=1024*768; 5=176*144; 6=352*288; 7=704*288; 8=704*576
- C++: POST {userServer}/2/74 Command=34817 query=['Command', 'DevIDNO', 'jsession']
- Claves de cuerpo: BRI, CHID, COLOR, CT, HUE, PIC, PIX, SALA, SNBT, SNOR, id, vid
### RecordingCommand.js — html `LocationManagement/RecordingCommand.html` w600 h510 · abre: `do808RecordingCommand` (monitorTreeMenu_ztree.js) · menú: `Recording_Command`="Comando de grabación" [guard: -] · tipo: **COMANDO a dispositivo/servidor C++ (POST {user}/2/74)**
- Campos: RecordingTime=Tiempo de grabación[input,5]{(0 ~ 65535 segundos, 0 significa siempre grabando)}; RecordingCommand=Comando de grabación[select]; SaveSign=Guardar signo[select]; Audio_samplingRate=Frecuencia de muestreo de audio[select]
- Opciones initSaveSign: (igual que en SnapCommand.js)
- Opciones initRecordingCommand: 0=Detener el sonido de grabación; 1=Begin Recording Sound
- Opciones getAudiosamplingrate: 0=8k; 1=11k; 2=23k; 3=32k
- C++: POST {userServer}/2/74 Command=34820 query=['Command', 'DevIDNO', 'jsession']
- Claves de cuerpo: SALA, SOOR, SOTI, VOICE, id, vid
### StoreMultimediaDataIndex.js — html `LocationManagement/StoreMultimediaDataIndex.html` · abre: `do808StoreMultimediaDataIndex` (monitorTreeMenu_ztree.js) · menú: `Store_multimedia_data_index`="Almacenar índice de datos multimedia" [guard: -] · tipo: **COMANDO a dispositivo/servidor C++ (POST {user}/2/74)**
- Opciones initMediaType: 0=Imagen; 1=Frecuencia de Audio; 2=Video
- Opciones initEventEncoding: 0=Plataforma de Instrucciones emitidas; 1=Accion Cronometrada; 2=Alarma de Robo Activada; 3=Alarma de Collision & Volcado Activado; 4=Puerta abierta para tomar fotografías; 5=Puerta cerrada para tomar fotografías; 6=La puerta cambia de abierta a cerrada; 7=Foto de distancia fija; 101=Desinstalar el área ofensiva; 102=Cubierta de vehículo pesado sin cerrar; 103=Autenticación del controlador
- Columnas: status=Imagen, status1=Plataforma de Instrucciones emitidas, sch_carnum=Placa, Operating_time=Tiempo de funcionamiento, status=Estado, content=Contenido, type=Tipo, sch_carnum=Placa, Operating_time=Tiempo de funcionamiento, status=Estado, mediaTypes_=MediaTypes, EventEncoding=EventEncoding, reportDate=Tiempo, locationInformation=INFORMACIÓN DE LA UBICACIÓN.
- C++: POST {userServer}/2/74 Command=34818 query=['Command', 'DevIDNO', 'jsession']
- Claves de cuerpo: BTM, CHID, ETM, EVCO, METY, id, idno
- Accion: ? /report/StandardReportAlarmAction_analysisLocation.action params=[]
### StoreMultimediaDataUpload.js — html `LocationManagement/StoreMultimediaDataUpload.html` w600 h535 · abre: `do808StoreMultimediaDataUpload` (monitorTreeMenu_ztree.js) · menú: `Store_multimedia_data_upload`="Almacenar carga de datos multimedia" [guard: -] · tipo: **COMANDO a dispositivo/servidor C++ (POST {user}/2/74)**
- Campos: alarmChannelID=CanalID[input,3]{(0~255)}; mediaTypes=MediaTypes[select]; EventEncoding=EventEncoding[select]; begintime=beginTime[input]; endtime=Finalizo[input]; Deleteflag=Eliminar bandera[select]
- Opciones initMediaType: 0=Imagen; 1=Frecuencia de Audio; 2=Video; 3=file_text
- Opciones initDeleteflag: 0=Mantener; 1=Borrar
- Opciones initEventEncoding: (igual que en StoreMultimediaDataIndex.js)
- C++: POST {userServer}/2/74 Command=34819 query=['Command', 'DevIDNO', 'jsession']
- Claves de cuerpo: BTM, CHID, DELA, ETM, EVCO, METY, id, vid
### SingleStorageMultimediaDataUpload.js — html `LocationManagement/SingleStorageMultimediaDataUpload.html` w520 h430 · abre: `do808SingleStorageMultimediaDataUpload` (monitorTreeMenu_ztree.js) · tipo: **COMANDO a dispositivo/servidor C++ (POST {user}/2/74)**
- Campos: reportMediaID=MultimediaID[input,9]{(1~999999999)}; Deleteflag=Eliminar bandera[select]
- Opciones initDeleteflag: (igual que en StoreMultimediaDataUpload.js)
- C++: POST {userServer}/2/74 Command=34821 query=['Command', 'DevIDNO', 'jsession']
- Claves de cuerpo: DELA, MDID, id, vid
### vehicleMediaFiles.js — html `LocationManagement/vehicleMediaFiles.html` w880 h650 · abre: `doMediaFilesFind` (monitorMedia.js) · tipo: **lectura/UI**
- Opciones loadOfflineUpgradeDetailPage: 2=TODOS; 0=Normal; 1=Alarm
- Opciones getCompletions: 1=Fotos; 5=Frecuencia de Audio; 2=Video
- Columnas: completion=Seleccione el tipo de medio, type=TODOS, atype=TODOS, vehType=Tipo de terminal
- Claves de cuerpo: alarmType, vehiIdnos, vehiIds
- Accion: ? /StandardReportMediaAction_photoList.action params=[]
- Accion: ? /StandardReportMediaAction_audioList.action params=[]
- Accion: ? /StandardReportMediaAction_videoList.action params=[]
### showPicture.js — html `LocationManagement/showPicture.html` w600 h300 · abre: `showPicture` (Capture_pictures.js) · tipo: **lectura/UI**
### alarmAudio.js — html `LocationManagement/alarmAudio.html` w800 h530 · abre: `manageAudio` (alarmLinkage.js) · tipo: **escritura/acción HTTP**
- Columnas: index=Indice, name=Nombre de archivo, desc=Descripcion, operator=Operador
- Accion: ? StandardAlarmMotionAction_getAudioPaginList.action params=[]
- Accion: ? StandardAlarmMotionAction_uploadAudioEx.action params=[]
- Accion: jsonPost StandardAlarmMotionAction_deleteAudioFile.action params=['id']

## F. Cerraduras, OBD, combustible, agua, peso, TPMS

### eleLockInfo.js — tipo: **escritura/acción HTTP**
- Campos: devIdno=device_idno[]; gpsTime=Tiempo de recepción[]; param1_'+i=LockDevID[]; param2_'+i=CardID[]; param3_'+i=LockPower(%)[]; param4_'+i=SealTempered[]; param5_'+i=LockRope[]; param6_'+i=TimeOut[]; param7_'+i=CoverStatus[]; param8_'+i=UnCoverBack[]; param9_'+i=LockOpen[]; param10_'+i=LockCutOff[]; param11_'+i=LockStuck[]; param12_'+i=LowPower[]; param13_'+i=IllegalCard[]
- Accion: ? /StandardApiAction_loadEleLockInfos.action params=['jsession']
### obdrtInfo.js — html `deviceSetting/obdRTInfo/obdrtInfo.html` w600 h565 · abre: `findOBDRTInfo` (monitorMapTip.js) · tipo: **escritura/acción HTTP**
- Campos: devIdno_0=device_idno[]; gpsTime_0=Tiempo de recepción[]; param1_0=param1[]; param2_0=param2[]; param3_0=Velocidad de conducción[]; param4_0=param4[]; param5_0=param5[]; param6_0=param6[]; param7_0=param7[]; param8_0=param8[]; param9_0=Millaje actual[]; param10_0=Distancia total[]; param11_0=param11[]; param12_0=param12[]; param13_0=param13[]; param14_0=param14[]; param15_0=param15[]; devIdno_1=device_idno[]; gpsTime_1=Tiempo de recepción[]; param1_1=Estado del motor[]; param2_1=param1[]; param3_1=param2[]; param4_1=Velocidad de conducción[]; param5_1=Distancia total[]; param6_1=param7[]; param7_1=param8[]; param8_1=remaining_oil[]; param9_1=error_code[]; errorCode=error_code[]; aebs_0=velocidad del vehículo[]; aebs_1=alarm_name_1605[]; aebs_2=ECU_sound_alarm[]; aebs_3=Forward_radar_alarm_signal[]; aebs_4=Forward_radar_target_longitudinal_distance[]; aebs_5=Forward_radar_target_lateral_distance[]; aebs_6=Forward_radar_recognition_for_static_movement_judgment[]; aebs_7=Lateral_radar_alarm_signal[]; aebs_8=Lateral_backward_radar1Longitudinal_distance[]; aebs_9=Lateral_backward_radar1lateral_distance[]; aebs_10=Lateral_backward_radar1Target_object_stationary_movement_judgment[]; aebs_11=Lateral_backward_radar2Longitudinal_distance[]; aebs_12=Lateral_backward_radar2lateral_distance[]; aebs_13=Lateral_backward_radar2Target_object_stationary_movement_judgment[]; aebs_14=Lateral_backward_radar3Longitudinal_distance[]; aebs_15=Lateral_backward_radar3lateral_distance[]; aebs_16=Lateral_backward_radar3Target_object_stationary_movement_judgment[]; aebs_17=Lateral_backward_radar4Longitudinal_distance[]; aebs_18=Lateral_backward_radar4lateral_distance[]; aebs_19=Lateral_backward_radar4Target_object_stationary_movement_judgment[]; aebs_20=Side_forward_radar1Longitudinal_dista
- Accion: ? /StandardApiAction_loadObdRtInfos.action params=['jsession']
- Accion: ? /StandardApiAction_delObdRtInfos.action params=['jsession']
### oilConfig.js — html `LocationManagement/oilConfig.html` · abre: `oilConfig` (monitorTreeMenu_ztree.js) · menú: `oil_config`="Configuración de aceite" [guard: isOilConfigSupport()] · tipo: **escritura/acción HTTP**
- Campos: change=Main TankAgregar combustibleUmbral de alarma (L)[input,9]; dec=Main TankReducción de combustibleUmbral de alarma (L)[input,9]; change2=Tanque auxiliarAgregar combustibleUmbral de alarma (L)[input,9]; dec2=Tanque auxiliarReducción de combustibleUmbral de alarma (L)[input,9]
- Columnas: index=Indice, operator=Operador, fuelSensor=Valor de escala de combustible (valor de resistencia), acountOfOil=Correspondiente a la cantidad de aceite (litros), index=Indice, operator1=Operador, fuelSensor=Valor de escala de combustible (valor de resistencia), acountOfOil=Correspondiente a la cantidad de aceite (litros)
- Claves de cuerpo: did, extendParam1, id, nc, nt, oil, re, rp, tp
- Accion: jsonGet /StandardApiAction_getMainOilConfig.action params=['devIdno', 'jsession']
- Accion: jsonGet /StandardApiAction_getViceOilConfig.action params=['devIdno', 'jsession']
- Accion: ? /VehiOilExAction_exportMainOilConfig.action params=['devIdno', 'jsession', 'type']
- Accion: ? StandardApiAction_saveMainOilConfig.action params=[]
### oilConfigToOther.js — html `LocationManagement/oilConfigToOther.html` w285 · abre: `saveToOthers` (oilConfig.js) · tipo: **escritura/acción HTTP**
- Claves de cuerpo: extendParam1, nc, nt, oil, re, tp
- Accion: jsonGet /VehiAction_getUserVehicleForTree.action params=['userSession', 'toMap', 'type', 'isNotFilterOffline']
- Accion: ? StandardApiAction_saveOtherMainOilConfig.action params=['devIdnos']
### OilConfigImport.js — html `LocationManagement/OilConfigImport.html` w500 h150 · abre: `importExcel` (oilConfig.js) · tipo: **escritura/acción HTTP**
- Accion: ? VehiOilExAction_importExcel.action params=['devIdno']
### OilConfigImportDeputy.js — html `LocationManagement/OilConfigImportDeputy.html` w500 h150 · abre: `importExcel2` (oilConfig.js) · tipo: **escritura/acción HTTP**
- Accion: ? VehiOilExAction_importExcelDeputy.action params=['devIdno']
### setting.js — html `deviceSetting/areaOrLineSetting/setting.html` · abre: `doSelectLine` (monitorTreeMenu_ztree.js) · menú: `fence_line_settings`="Configuración de línea" [guard: -] · tipo: **escritura/acción HTTP**
- Campos: full=weight_full[input,6]; change=Carga máxima (toneladas)[input,6]; changeThreshold=change_threshold[input,9]
- Columnas: index=Indice, operator=Operador, fuelSensor=Escala de peso, acountOfOil=Peso correspondiente (toneladas)
- Claves de cuerpo: did, extendParam1, fl, id, nc, nt, oil, re, rp, tp
- Accion: jsonGet StandardApiAction_getOilConfig.action params=['jsession', 'devIdno']
- Accion: ? StandardApiAction_saveOtherOilConfig.action params=['jsession', 'devIdnos']
- Accion: ? StandardApiAction_saveOilConfig.action params=['jsession', 'devIdno']
### water.js — tipo: **escritura/acción HTTP**
- Campos: change=Umbral de alarma de nivel de agua[input]
- Columnas: index=Indice, operator=Operador, fuelSensor=Valor de escala del nivel de agua, acountOfOil=Nivel de agua correspondiente (litros)
- Claves de cuerpo: did, id, nc, nt, oil, re, rp, tp
- Accion: jsonGet StandardApiAction_getWaterConfig.action params=['jsession', 'devIdno']
- Accion: ? StandardApiAction_saveOtherWaterConfig.action params=['jsession', 'devIdnos']
- Accion: ? StandardApiAction_saveWaterConfig.action params=['jsession', 'devIdno']
### tpmsInfoFindNew.js — html `LocationManagement/tpmsInfoFindNew.html` w600 h565 · abre: `findOBDRTInfo` (monitorMapTip.js) · tipo: **lectura/UI**
- Campos: vehiIdno=Placa[]; devIdno=device_idno[]; gpsTime=Tiempo de recepción[]; =[]
- Columnas: index=Indice, tpmsName=Sensor de posición
- Accion: jsonGet StandardDeviceAction_getTpmsStatus.action params=['devIdno']
### tpmsInfoFindNew2.js — html `LocationManagement/tpmsInfoFindNew2.html` · abre: `findTpmsInfo` (monitorTreeMenu_ztree.js) · menú: `tpms_info`="'TPMS'" [guard: isTpmsSupport()] · tipo: **lectura/UI**
- Campos: vehiIdno=Placa[]; devIdno=device_idno[]; gpsTime=Tiempo de recepción[]; =[]
- Accion: jsonGet /report/StandardTrackAction_getRealTimeTyre.action params=['devIdno']

## G. Video, recorrido, evidencia, alarmas y varios

### downloadTask.js — html `VideoManagement/downloadTask.html` w900 h500 · abre: `doQueryDownloadTask` (VideoReplay.js) · tipo: **lectura/UI**
- Columnas: status=TODOS, operator=Operador, index=Indice, status=Estado, submitTime=Enviar hora, fileStartTime=Hora de inicio del archivo, fileEndTime=Hora de finalización del archivo, downloadStartTime=Hora de inicio de descarga, downloadEndTime=Descargar hora de finalización, taskTag=Etiquetas, videoType=Tipo de registro, downloadType=Tipo de descarga, vehiChn=Canal, fileSrc=Archivo
- Accion: ? /report/StandardVideoTrackAction_downloadTasklist.action params=[]
### downloadTaskFtp.js — html `VideoManagement/downloadTaskFtp.html` w900 h500 · abre: `doQueryFtpDownloadTask` (VideoReplay.js) · tipo: **COMANDO a servidor C++**
- Columnas: status=TODOS, operator=Operador, index=Indice, vehiIdno=Placa, gPSStatus=Estado del GPS, devIDNO=device_idno, chnMask=Canal, fileBegTime=Fecha de inicio del archivo, fileEndTime=Hora de finalización del archivo, arm1=Tipo de alarma 1, arm2=Tipo de alarma 2, resourceType=Tipo de audio y video, streamType=Tipo de secuencia de código, storeType=Tipo de memoria, taskStatus=Estado de carga, upLoadPath=DownLoad Addr, sequence=Secuencia, fileSize=Tamaño de archivo (MB), fileName=Nombre de archivo, uploadSpeed=Velocidad de subida, uploadProgress=Progreso de carga, estimateFileSize=Tamaño de archivo estimado
- C++: POST {gatewayServer}/2/85 Command=? query=['DevIDNO', 'SEQUENCE', 'jsession']
- C++: POST {gatewayServer}/2/85 Command=? query=['DevIDNO', 'SEQUENCE', 'TASKTYPE', 'jsession']
- Claves de cuerpo: devIdnos
- Accion: ? /report/StandardVideoTrackAction_queryDownLoadReplayEx.action params=[]
- Accion: jsonPost StandardPositionAction_alarm.action params=['toMap']
- Accion: ? StandardTTSAction_deleteDownLoad.action params=['id']
### selectVideoDownload.js — tipo: **COMANDO a servidor C++**
- Campos: VehiIDNO=Placa[input,200]; Chn=Número de canal lógico[input,200]; beginDate=beginTime[,'']; endDate=Finalizo[,'']; Res=Tipo de medio[input,200]; Stream=Tipo de secuencia de código[input,200]; Store=Tipo de memoria[input,200]; NetMask=Red de ejecución de tareas[,'']; armType=Tipo de Alarma[,'']
- C++: POST {gatewayServer}/2/85 Command=? query=['DevIDNO', 'TASKTYPE', 'CHN', 'BEGYEAR', 'BEGMON', 'BEGDAY', 'BEGSEC', 'ENDYEAR', 'ENDMON', 'ENDDAY', 'ENDSEC', 'ARM1', 'ARM2', 'RES', 'STREAM', 'STORE', 'NETMASK', 'WMFLAG', 'WMACCOUNT', 'jsession']
### setTaskTag.js — html `VideoManagement/setTaskTag.html` w450 h120 · abre: `setDownloadTaskTag` (videoplay.js) · tipo: **escritura/acción HTTP**
- Campos: TaskTag=Etiquetas:[input,240]
- Claves de cuerpo: id, lab, svr
- Accion: jsonPost /report/StandardVideoTrackAction_getVideoTag.action params=['id']
- Accion: ? /report/StandardVideoTrackAction_setVideoTag.action params=[]
### selectCompanyTreeTip.js — html `VideoManagement/selectCompanyTreeTip.html` w430 h630 · abre: `queryMoreCompany` (VideoReplay.js) · tipo: **lectura/UI**
- Accion: ? StandardLoginAction_loadCompanyList.action params=['team', 'own']
- Accion: ? StandardRegulatoryAuthoritiesAction_loadCompanyList.action params=['team', 'own']
### searchParam.js — html `TrackManagement/searchParam.html` w610 h550 · abre: `selSearchParam` (Track.js) · tipo: **lectura/UI**
- Columnas: filter_0=Velocidad de filtro 0, showMap_0=Mostrar mapa de lugares de estacionamiento, parkTime=Umbral de estacionamiento, filter_1=Filtrar latitud y longitud 0, filter_2=Filtro no dirigido, showMap_1=Indicador de dirección, directionDistance=Distancia de separación de la marca de dirección, showMap_2=Punto de inicio de la alarma, filter_3=Búsqueda instantánea, showMap_3=Mostrar Snap On Track
- Claves de cuerpo: alarmTypes, directionDistance, filterParam, parkTime, showType
### settingPlus.js — html `TrackManagement/trackSetting/settingPlus.html` w550 h550 · abre: `searchMoreParam` (Track.js) · tipo: **lectura/UI**
- Campos: lineColor=Color de pista:[]; lineSupplementColor=Color suplementario:[]; lineEmptyColor=Empty_car_track：[]; lineHeavyColor=Heavy_vehicle_track：[]; resetColor=none[]; lineWidth=Ancho de pista:[]; filterSpeed=none[]; filterLatLon=none[]; filterGpsValid=none[]; showSummaryTrack=none[]; showMapPark=none[]; showMapDirection=none[]; showMapAlarm=none[]; searchPicture=none[]; showMapPicture=none[]; showSpeedAndDirection=none[]; selectAll=none[]
- Claves de cuerpo: alarmTypes, directionDistance, filterParam, parkTime, showTrackSummary, showType
### Track.js — html `AlarmTrack/Track.html` w975 h720 · abre: `showAlarmLine` (public.js) · tipo: **lectura/UI**
- Columnas: operator=Operador, trackindex=Indice, gpsTime=Tiempo, limitRoadType=current_road_type, positionRaw=Longitude/Latitude, position=Posición actual, status=Estado, alarm=Alarm, youLiang=Aceite, waterDepthLevel=Profundidad / nivel del agua, driver=DriverInfo, forwardOrReverse=Estado inverso hacia adelante, emptyOrHeavy=Estado pesado vacío, emptyOrHeavyLoad=Estado de recarga vacío, supplementStr=Suplemento, acceptTime=Tiempo de recepción, operator=Operador, trackindex=Indice, beginTime=Hora de inicio, endTime=Hora de finalización, licheng=Kilometraje, parkTime=Tiempo de Parqueo, position=position, trackindex=Indice, gpsTime=Tiempo, position=position, status=Estado, alarm=Alarm, supplemen
- Accion: ? /report/StandardTrackAction_gpstrackExcel.action params=['mapPopShowItems']
### indexHandle.js — html `EvidenceManagement/indexHandle.html` w1020 h540 · abre: `doAlarmFind` (monitorSafetyAlarm.js) · tipo: **COMANDO a dispositivo/servidor C++ (POST {user}/2/74)**
- Opciones recordOperationTypes: 0=Llamada Normal; 1=Monitor
- C++: POST {userServer}/2/74 Command=33792 query=['Command', 'DevIDNO', 'jsession']
- Claves de cuerpo: condiIdno, content, devIdnos, sendType, sourceIdno, typeIdno, vehiColor, vehiIdnos
- Accion: jsonPost StandardApiAction_queryAlarmDetail.action params=[]
- Accion: jsonPost StandardApiAction_saveAlarmHandle.action params=['jsession']
- Accion: ? StandardApiAction_sendTtsInformation.action params=['jsession']
- Accion: ? StandardApiAction_addFixedTtsInfo.action params=['jsession']
- Accion: jsonPost StandardApiAction_getFixedTtsInfoList.action params=['jsession']
- Accion: jsonPost StandardApiAction_delFixedTtsInfo.action params=['ttsId', 'jsession']
- Accion: ? StandardApiAction_alarmEvidence.action params=['language', 'noSession', 'jsession', 'guid', 'begintime']
- Accion: ? StandardApiAction_zipAlarmEvidence.action params=['noSession', 'jsession', 'guid', 'begintime']
### batchHandle.js — html `EvidenceManagement/batchHandle.html` w910 h600 · abre: `doAIAlarmHandle` (monitorAlarm_cheetah.js) · tipo: **escritura/acción HTTP**
- Opciones recordOperationTypes: (igual que en indexHandle.js)
- Claves de cuerpo: condiIdno, devIdnos, handleStatus, sourceIdno, typeIdno, vehiColor, vehiIdnos
- Accion: jsonPost StandardPositionAction_saveAlarmHandle.action params=[]
- Accion: ? /report/StandardReportAlarmSuBiao_alarmEvidence.action params=['guid', 'begintime']
- Accion: ? /report/StandardReportAlarmSuBiao_zipdownload.action params=['guid', 'begintime']
- Accion: ? /report/StandardReportAlarmAction_rocessingReport.action params=[]
### binExport.js — html `EvidenceManagement/binExport.html` w800 h580 · abre: `onresize` (location_ztree.js) · tipo: **lectura/UI**
- Columnas: totalCount=TotalDataBlocks, currentIndex=CurrentBlocks, alarmStr=AlarmStatus, vehiStatusStr=Estado del vehículo, weidu=Latitud, jingdu=Longitud, gaoCheng=SatelliteElevation (m), speed=SatelliteSpeed ​​(1 / 10km / h), directionStr=SatelliteDirection, dateTime=Tiempo, gearStatusStr=Estado del engranaje, acceleratorPedal=Recorrido del pedal del acelerador (%), brakePedalStroke=Carrera del pedal de freno (%), brakeStateStr=Estado de freno, transmitterSpeed=Velocidad del transmisor (RPM), steeringWheelAngle=SteeringWheelAngle, turnSignalStatusStr=Estado de TurnSignal, highBeamStatusStr=Luz de carretera, lowBeamStatusStr=Luz de cruce, airConditionerStatusStr=Aire acondicionado, heaterSta
- Accion: ? /report/StandardTrackAction_parsingBinFile.action params=['did', 'path', 'pathdown']
- Accion: ? /report/StandardTrackAction_binFileExcel.action params=['did', 'exportType', 'type', 'path', 'pathdown', 'xzOrPage']
- Accion: ? /report/StandardTrackAction_binFileExcel.action params=['did', 'exportType', 'type', 'path', 'pathdown']
### videoReplay.js — html `LocationManagement/videoReplay.html` w640 h520 · abre: `videoFileReplay` (monitorMedia.js) · tipo: **lectura/UI**
- Claves de cuerpo: did, ftp, loc
- Accion: ? /report/StandardVideoTrackAction_downLoad.action params=['isTure', 'path']
- Accion: ? /report/StandardVideoTrackAction_queryReplayServer.action params=[]
- Accion: ? StandardTTSAction_doReplayVideoFileInfo.action params=['ip', 'port']
### storageList.js — html `LocationManagement/storageList.html` w820 h450 · abre: `queryStorage` (location_ztree.js) · tipo: **lectura/UI**
- Columnas: index=Indice, status=Estado, index=Indice, abbr=Nombre, gpsTime=Tiempo, position=position, positionStr=Ubicación, alarm=Alarm, normal=Estado, other=Otra Info, index=Indice, abbr=Nombre, gpsTime=Tiempo, offlineTimeStr=Tiempo Fuera de Linea, position=position, positionStr=Ubicación, alarm=Alarm, normal=Estado, other=Otra Info, index=Indice, gpsTime=Tiempo, offlineTime=Tiempo Fuera de Linea, position=Posicion Fuera de Linea, positionStr=Ubicación
- Claves de cuerpo: newp
- Accion: jsonPost StandardLoginAction_getCompanyChilds.action params=['selCompanyId']
- Accion: ? StandardPositionAction_detailStorageExcel.action params=['exportType', 'infoType']
- Accion: ? StandardPositionAction_detailStorageExcel.action params=['exportType', 'infoType', 'damageTime']
### vehicleList.js — html `LocationManagement/vehicleList.html` w1000 h600 · abre: `searchVehicleByRectangle` (location_ztree.js) · tipo: **lectura/UI**
- Opciones initVehiStatus: -1=TODOS; 0=Vacío; 1=Camión pesado
- Opciones initVehiStatus2: -1=TODOS; 0=En Linea; 1=Fuera de Linea
- Columnas: index=Indice, abbr=Nombre, idno=Placa, deviceIdno=device_idno, driver=DriverInfo, emptyOrHeavy=Estado pesado vacío, companyName=Empresa, gpsTime=Tiempo, location=position, positionStr=Ubicación, status2=Estado del vehículo, status3=Estado del vehículo, index=Indice, abbr=Nombre, vehiIdno=Placa, devIdno=device_idno, driver=DriverInfo, emptyOrHeavy=Estado pesado vacío, parentId=Empresa, startTimeStr=Tiempo de Entrada, startPosition=Posicion de Entrada, endTimeStr=Tiempo de Salida, endPosition=Posicion de Salida, parkTime=Hora de Residencia, status=Estado del vehículo
- Claves de cuerpo: abbr, companyName, content, deviceIdno, driver, emptyOrHeavy, gpsTime, idno, index, location, parentId
- Accion: ? StandardPositionAction_queryVehicle.action params=[]
### vehicleListPlus.js — html `LocationManagement/vehicleListPlus.html` w1000 h600 · abre: `searchVehicleByRectanglePlus` (location_ztree.js) · tipo: **lectura/UI**
- Opciones initVehiStatus: (igual que en vehicleList.js)
- Opciones initVehiStatus2: (igual que en vehicleList.js)
- Columnas: index=Indice, abbr=Nombre, idno=Placa, deviceIdno=device_idno, driver=DriverInfo, emptyOrHeavy=Estado pesado vacío, companyName=Empresa, gpsTime=Tiempo, location=position, positionStr=Ubicación, status2=Estado del vehículo, status3=Estado del vehículo, index=Indice, abbr=Nombre, vehiIdno=Placa, devIdno=device_idno, driver=DriverInfo, emptyOrHeavy=Estado pesado vacío, parentId=Empresa, startTimeStr=Tiempo de Entrada, startPosition=Posicion de Entrada, endTimeStr=Tiempo de Salida, endPosition=Posicion de Salida, parkTime=Hora de Residencia, status=Estado del vehículo
- Claves de cuerpo: abbr, companyName, content, deviceIdno, driver, emptyOrHeavy, gpsTime, idno, index, location, parentId
- Accion: ? StandardPositionAction_queryVehiclePlus.action params=[]
### vehicleAlarmList.js — html `LocationManagement/vehicleAlarmList.html` · abre: `doAlarmFind` (monitorAlarm_cheetah.js) · tipo: **escritura/acción HTTP**
- Opciones loadPage: hai809ReportStatusArr[i].id=hai809ReportStatusArr[i].name
- Opciones getStatus: 2=TODOS; 0=Dispositivo; 1=Plataforma
- Columnas: handleStatus=TODOS, reportStatus=TODOS, handleWay=TODOS, status=TODOS, operator=Operador, index=Indice, vehiName=Nombre, companyName=Empresa, plateType=Color de Placa, contact=Contactos, phone=Telefono, armTypeStr=Tipo de Alarma, alarmSource=Fuente de Alarma, armTimeStart=beginTime, armTimeEnd=Finalizo, timeLength=Duracion de Alarma, startPosition=Posicion Inicial, endPosition=Posición final, armInfoDesc=Info de Alarma, picId=Estado del informe, handleStatus=Estado, handleuser=Usuario, handleContent=Contenido, handleWay=Método de procesamiento, handleTime=Tiempo de Manejo
- Claves de cuerpo: abbr, alarmLengthValue, atp, condiIdno, devIdnoAlarm, devIdnos, handleContent, handleStatus, handleTime, handleWay, handleuser, id, picId, recId, reportStatus, source, sourceIdno, strEndPos, strStartPos, typeIdno, vehiColor, vehiIdno, vehiIdnos, vehiIds
- Accion: ? StandardPositionAction_queryAlarmDetail.action params=['toMap']
- Accion: jsonPost StandardPositionAction_queryAlarmDetail.action params=[]
- Accion: jsonPost StandardPositionAction_saveAlarmHandle.action params=[]
- Accion: ? /report/StandardReportAlarmAction_rocessingReport.action params=[]
- Accion: ? StandardPositionAction_detailAlarmExcel.action params=[]
### vehicleAlarmList2.js — html `LocationManagement/vehicleAlarmList2.html` w1150 h600 · abre: `alarmDetails` (online_info_query.js) · tipo: **escritura/acción HTTP**
- Opciones getStatus: (igual que en vehicleAlarmList.js)
- Columnas: handleStatus=TODOS, reportStatus=TODOS, handleWay=TODOS, status=TODOS, operator=Operador, index=Indice, vehiName=Nombre, companyName=Empresa, plateType=Color de Placa, contact=Contactos, phone=Telefono, armTypeStr=Tipo de Alarma, alarmSource=Fuente de Alarma, armTimeStart=beginTime, armTimeEnd=Finalizo, timeLength=Duracion de Alarma, startPosition=Posicion Inicial, endPosition=Posición final, armInfoDesc=Info de Alarma, picId=Estado del informe, handleStatus=Estado, handleuser=Usuario, handleContent=Contenido, handleWay=Método de procesamiento, handleTime=Tiempo de Manejo
- Claves de cuerpo: abbr, alarmLengthValue, atp, condiIdno, devIdnoAlarm, devIdnos, handleContent, handleStatus, handleTime, handleWay, handleuser, id, picId, recId, reportStatus, source, sourceIdno, strEndPos, strStartPos, typeIdno, vehiColor, vehiIdno, vehiIdnos, vehiIds
- Accion: ? StandardPositionAction_queryAlarmDetail.action params=['toMap']
- Accion: jsonPost StandardPositionAction_queryAlarmDetail.action params=[]
- Accion: jsonPost StandardPositionAction_saveAlarmHandle.action params=[]
- Accion: ? /report/StandardReportAlarmAction_rocessingReport.action params=[]
- Accion: ? StandardPositionAction_detailAlarmExcel.action params=[]
### vehicleAlarmListEx.js — html `LocationManagement/vehicleAlarmListEx.html` w1150 h550 · abre: `doAlarmFindEx_old` (monitorAlarm_cheetah.js) · tipo: **escritura/acción HTTP**
- Columnas: operator=Operador, index=Indice, type=Tipo de Alarma, startTime=beginTime, endTime=Finalizo, desc=Info de Alarma, startPos=Posicion Inicial, endPos=Posición final, picId=Estado del informe, handleStatus=Estado, handleUser=Usuario, handleContent=Contenido, handleWay=Método de procesamiento, handleTime=Tiempo de Manejo
- Claves de cuerpo: condiIdno, devIdnoAlarm, devIdnos, handleStatus, sourceIdno, typeIdno, vehiColor, vehiIdnos
- Accion: ? StandardPositionAction_queryAlarmDetail.action params=['toMap']
- Accion: jsonPost StandardPositionAction_saveAlarmHandle.action params=[]
- Accion: ? /report/StandardReportAlarmAction_rocessingReport.action params=[]
### vehicleSafetyAlarm.js — html `LocationManagement/vehicleSafetyAlarm.html` w1020 h540 · abre: `doAlarmFind` (monitorSafetyAlarm.js) · tipo: **escritura/acción HTTP**
- Opciones loadPage: 48=alarm_name_48
- Columnas: handleStatus=TODOS, armType=TODOS, operator=Operador, index=Indice, type=Tipo de Alarma, startTime=beginTime, endTime=Finalizo, desc=Info de Alarma, startPos=Posicion Inicial, endPos=Posición final, handleStatus=Estado, handleuser=Usuario, handleContent=Contenido, handleTime=Tiempo de Manejo
- Claves de cuerpo: abbr, atp, condiIdno, devIdnoAlarm, devIdnos, handleContent, handleStatus, handleTime, handleuser, id, sourceIdno, strEndPos, strStartPos, typeIdno, vehiColor, vehiIdno, vehiIdnos
- Accion: ? StandardPositionAction_queryAlarmDetail.action params=['toMap']
- Accion: jsonPost StandardPositionAction_queryAlarmDetail.action params=[]
- Accion: jsonPost StandardPositionAction_saveAlarmHandle.action params=[]
### governmentAlarmList.js — html `LocationManagement/governmentAlarmList.html` w1250 h600 · abre: `doAlarmFind` (governmentVehicleAlarm.js) · tipo: **lectura/UI**
- Opciones initAlarmTypes: 28=Mensaje de plataforma; 29=Supervisión de alarmas; 28=Mensaje de plataforma; 29=Supervisión de alarmas
- Columnas: handleStatus=TODOS, armType=TODOS, checkPortType=TODOS, index=Indice, operator=Operador, name=Plataforma superior, typeStr=Tipo de evento, startTime=Tiempo, content=Contenido, expectedTime=Tiempo de respuesta, peopleInfo=Contenido de respuesta, account=Cuenta de respuesta
- Claves de cuerpo: account, condiIdno, expectedTime, handleStatus, peopleInfo, startTime, typeIdno
- Accion: ? StanardReportGovernmentAction_detail.action params=['toMap', 'isCheckPort']
- Accion: ? /report/StanardReportGovernmentAction_detailExcel.action params=['alarmType', 'toMap', 'begintime', 'endtime', 'alarmInfo', 'isCheckPort']
- Accion: jsonPost /report/StanardReportGovernmentAction_detail.action params=[]
### governmentAndInspectAlarmList.js — html `LocationManagement/governmentAndInspectAlarmList.html` · abre: `analysisGovernmentOperate` (monitorAlarm_cheetah.js) · tipo: **lectura/UI**
- Columnas: operator=Operador, name=Plataforma superior, typeStr=Tipo de evento, startTime=Tiempo, content=Contenido, expectedTime=Tiempo de respuesta, peopleInfo=Contenido de respuesta, account=Cuenta de respuesta
- Accion: ? StanardReportGovernmentAction_detail.action params=['toMap', 'isCheckPort']
### inspectViewAlarmList.js — html `LocationManagement/inspectViewAlarmList.html` w1280 h600 · abre: `doAlarmFind` (InspectAlarm.js) · tipo: **lectura/UI**
- Columnas: handleStatus=TODOS, index=Indice, operator=Operador, name=Plataforma, startTime=Hora de búsqueda, typeStr_=Inspeccionar ObjectType ：, netId_=Inspeccionar InfoId ：, companyName_=Compañía, content_=Verificar el contenido del puerto, peopleInfo=Contenido de respuesta, account=Cuenta de respuesta, expectedTime=Tiempo de respuesta
- Claves de cuerpo: account, condiIdno, expectedTime, handleStatus, peopleInfo, typeIdno
- Accion: ? /report/StanardReportGovernmentAction_detail.action params=['toMap']
- Accion: ? /report/StanardReportGovernmentAction_detailExcel.action params=['adminRecvPlatformType1', 'toMap', 'begintime', 'endtime', 'alarmInfo', 'isInspectList']
- Accion: jsonPost /report/StanardReportGovernmentAction_detail.action params=[]
### alarmLinkage.js — html `LocationManagement/alarmLinkage.html` w640 h600 · abre: `addAlarmLinkage` (allAlarmLinkage.js) · tipo: **escritura/acción HTTP**
- Campos: preview=Vista previa de video:[]; previewChannel=Canales de vista previa:[]; previewTime=Tiempo de vista previa:[input,4]; alarmSound=Recordatorio de sonido:[]; alarmSoundFile=Audio:[]; mapLocked=Maps Lock:[]; deployTime=Hora de alarma:[]; isEnable=Habilitar:[]
- Columnas: soundFile=Sel Audio
- Claves de cuerpo: atp, btm, enb, etm, id, ird, rch, rtm, sam, sd, sds, slatp, vid
- Accion: jsonPost StandardAlarmMotionAction_getAudioList.action params=[]
- Accion: jsonGet StandardAlarmMotionAction_get.action params=['id']
- Accion: ? StandardAlarmMotionAction_save.action params=[]
- Accion: ? StandardAlarmMotionAction_edit.action params=['id']
### allAlarmLinkage.js — html `LocationManagement/allAlarmLinkage.html` w800 h500 · abre: `setAlarmLinkage` (location_ztree.js) · tipo: **escritura/acción HTTP**
- Columnas: scope=TODOS, type=TODOS, operator=Operador, index=Indice, scope=Alcance, vehiIdno=Placa, armType=Tipo de Alarma, isPreview=Vista previa de video, previewTime=Tiempo de vista previa, mapLocked=Bloqueo de mapas, alarmSound=Recordatorio de sonido, isEnable=Habilitar
- Claves de cuerpo: uid
- Accion: ? StandardAlarmMotionAction_list.action params=[]
- Accion: jsonGet StandardAlarmMotionAction_delete.action params=['id']
### alarmShield.js — html `LocationManagement/alarmShield.html` w360 h500 · abre: `doMediaFilesAlarmLinkageShield` (monitorMedia.js) · tipo: **escritura/acción HTTP**
- Claves de cuerpo: armString
- Accion: jsonPost StandardPositionAction_saveAlarmShield.action params=['type']
### openCompanyAlarmShield.js — html `LocationManagement/openCompanyAlarmShield.html` w400 h650 · abre: `setCompanyAlarmOpen` (location_ztree.js) · tipo: **lectura/UI**
### openVehicleAlarmShield.js — html `LocationManagement/openVehicleAlarmShield.html` w400 h650 · abre: `setAlarmOpen` (location_ztree.js) · tipo: **escritura/acción HTTP**
- Claves de cuerpo: addList, delList
- Accion: ? StandardVehicleAlarmShieldAction_mergeVehicleAlarmShield.action params=['accountId']
### talkRequestDialog.js — html `LocationManagement/talkRequestDialog.html` w620 h600 · abre: `handleTalkRequest` (monitorAlarm_cheetah.js) · tipo: **lectura/UI**
- Columnas: index=Indice, id=ID del dispositivo, requestId=ID del dispositivo, deviceIdAndVehicle=Placa, count=Frecuencia, time=Tiempo, status=Estado, vehicleNo=Placa, deviceId=ID del dispositivo, receive=Estado
- Claves de cuerpo: deviceId, deviceIdAndVehicle, receive, requestId, time
- Accion: ? /808gps/StandardServerAction_toBlockIntercomRequests.action params=[]
### shareVideo.js — html `LocationManagement/shareVideo.html` w600 h550 · abre: `action` (monitorAlarm_cheetah.js) · tipo: **lectura/UI**
- Accion: jsonGet StandardLoginAction_getLoginServer.action params=[]
### siteInfo.js — html `ttxvideo/siteInfo.html` w600 h380 · abre: `checkDragCallBack` (location_ztree.js) · tipo: **escritura/acción HTTP**
- Opciones getStreamTypes: 1=Sub-stream; 0=Transmisión principal
- Opciones getSpeakTimes: 0=No cerrar automáticamente; 1=Después de 1 minuto de inactividad; 2=Después de 2 minutos de inactividad; 3=Después de 3 minutos de descanso; 4=Después de 4 minutos de inactividad; 5=Después de 5 minutos de inactividad; 6=Después de 6 minutos de inactividad; 7=Después de 7 minutos de inactividad; 8=Después de 8 minutos de inactividad; 9=Después de 9 minutos de inactividad; 10=Después de 10 minutos de inactividad; 15=Después de 15 minutos de inactividad; 30=Después de 30 minutos de inactivida…
- Opciones getMaxPictures: 0=Mostrar 16 imágenes; 1=Mostrar 25 imágenes; 2=Mostrar 36 imágenes; 3=show_64_picture; 4=show_100_picture; 5=show_121_picture
- Opciones getRefreshInterval: 2=2s; 5=5s; 10=10s; 15=15s; 20=20s; 30=30s; 60=60s; 90=90s
- Opciones getGeocoderMapTypes: 0=Predeterminado; 1=Google Map; 2=Mapa de Baidu; 3=Autonavi; 4=Barra de mapa
- Opciones getVelocityTypes: 0=KM / H; 1=Mi / H; 2=NMi / H
- Opciones getClusterZooms: 18=50m; 17=100m; 16=200m; 15=500m; 14=1km; 13=2km; 12=5km; 11=10km; 10=20km; 9=25km; 8=50km; 7=100km; 6=200km; 5=500km; 4=1000km; 3=2000km; 17=50m; 16=100m; 15=200m; 14=500m; 13=1km; 12=2km; 11=5km; 10=10km; 9=20km; 8=25km; 7=50km; 6=100km; 5=200km; 4=500km; 3=1000km; 2=2000km
- Claves de cuerpo: p1, p3
- Accion: ? StandardUserAction_setParamInfos.action params=[]
### showTrackGps.js — html `LocationManagement/showTrackGps.html` w1200 h435 · abre: `doShowTrackGps` (monitorStatus_cheetah_new.js) · tipo: **lectura/UI**
- Columnas: index=Indice, speed=Velocidad, liCheng=licheng, gpsStatus=Estado, gpsAlarm=Alarm, otherInfo=Otra Info
- Claves de cuerpo: liChengRun, newp
- Accion: ? StandardReportSpeedHb_getHeadInfoVehiIdno.action params=['vehiId']
### broadcastVehicleSelectorService.js — tipo: **lectura/UI**
- Columnas: index=Indice, abbr=Nombre, companyName=Nombre de Empresa
- Accion: ? /808gps/StandardVehicleAction_loadVehicles.action params=['type', 'status']
## H. Notas de los diálogos con formulario dinámico o muy grande
- **`deviceSetting/subiao/setting.html` / `setting_guobiao.html`** (menú `doSuBiaoParamConfig`, 900x630; query `jsession, DevIDNO, lang[, ExtendedProtocol=7|15|21]`): NO usa `2/74`. Usa la web app: `POST StandardHttpSendAction_getParm.action?DevIDNO&jsession` con cuerpo `{PLIST:["<id>"...]}` -> respuesta `{result, P<id>:{P1:..,P2:..}}`, y `POST StandardHttpSendAction_setParm.action?DevIDNO&jsession[&ExtendedProtocol=<n>]` con `{P<id>:{P1..Pn}}`. `result==8` = "req_error"; otro = `getServerErrorMessage`. Hay modo por lote ("Guardar en otro vehículo": `deviceParamConfigToOtherApi.html?type=808|1078&extra=...`, 380x530, `requestCount` por vehículo). Pestañas (`listSettings[i]`, id de parámetro -> `PLIST`): 0 driveAdasNet 62308 (ADAS) · 1 driverStateNet 62309 (DSM) · 2 tirePressureNet 62310 (TPMS) · 3 blindAreaNet 62320+62311 · 4 sunglassFailureNet 62464 · 5 intenseDrivingNet 62320 · 6 IntelligentRecognitionNet 62312 · 7 servidor principal 65281 · 8 servidor secundario 65282 (FTP: dirección, puerto, usuario, contraseña, ruta/ruta personalizada) · 9 alarma nocturna 61441+61442 · 10 comparación de conductor 61673 · 11-14 Heilongjiang 57656/57657/57664/57665 · 15-19 Hunan 62308/62309/62312/61673/61674 · 20 versión de protocolo Guangdong 62320 · 22 monitorización de carga 62322 · 23 límite de altura 62323 · 24 asistencia de cambio de carril 62311. Cada pestaña son decenas de campos (velocidad umbral, tiempo de grabación, nº de fotos, intervalo, resolución, volumen, habilitación por bit); etiquetas ES en `lang_es.js` (`adas_*`, `driver_*`, `heiLongJiang*`, `guangxi_*`). Enumerados `alarmEnable` por región (BeiJing 62737..62757 `alarm_tired_now`...; GanSu/GuangXi/HuNan con bits propios): ver `initHuNanAlarmEnable`, `initAdasAlarmEnableGanSu`, `initDsmAlarmEnableGanSu`, `initAlarmEnableGuangXi`, `initAlarmEnable` en `subiao/js/setting.js` (no volcados aquí por tamaño: ~290 KB).
- **`deviceSetting/areaOrLineSetting/setting.html`** (menús `fence_area_settings`/`fence_line_settings`, 850x600; query `jsession, did, lang`; `markType` 2 = línea, 3 = zona/área (comentario de `doSelectLine/doSelectArea`)): lista = `GET regionalSettingAction_listSettings.action?devIdno&markType` (flexigrid). Acciones: "Agregar" (`addAreaOrLine.html?markType&did`, mapa + lista de marcas del usuario, `StandardVehicleRuleAction_listMark.action?markType&tabType`; guarda `POST regionalSettingAction_merge.action` con array de `{type, deviceIdno, mapMarkerId, mapMarkerType, fenceName, vehicleId, status:0, lngType, latType}`, `lngType/latType=1` si todas las coordenadas son oeste/sur), "Editar" (`editAreaOrLines.html?id`, `GET regionalSettingAction_find.action?id` -> `info`; `POST regionalSettingAction_updateEntity.action?id`), "Actualización por lote" (`batchUpdateAreaOrLines.html`, `POST regionalSettingAction_batchUpdate.action?id=<ids,>`), "Enviar al dispositivo" (`GET regionalSettingAction_send.action?id&markType` = **COMANDO**), "Enviar a otros" (`deviceParamConfigToOtherApi.html?type=808&toMap=1&filterDevIdno=1...` -> `POST regionalSettingAction_sendToOther.action?id&markType` con `{deviceIdno:"a,b,c"}` = **COMANDO**), "Eliminar" (`GET regionalSettingAction_delete.action?id&markType`). El formulario de edición es **dinámico** (`W.colsShow` con `editType`): `mapMarkerType` (select: 1 Obra, 2 Zona restringida, 3 Campo de consumo, 4 Círculo límite de velocidad, 5 Estacionamiento, 0 No), `noDoorOpening, closeCommunication, collectionGnss, lngType, latType, enterNoticePlatform, outNoticePlatform, enterNoticeDriver, outNoticeDriver, enableTimeJudgment, everyDay, speedLimit, enableDrivingTime, onlyNight` (select 0 No/1 Sí), `startTimeStr, endTimeStr` (datetime `yyyy-MM-dd HH:mm:ss`; inicio <= fin), `weekDay` (checkbox dom..sáb, "elija al menos uno"), numéricos `maxSpeed, maxNightSpeed, duration, roadWidth` (máx 255 los dos últimos, 999 el resto). Resultado `{error?}` en el merge.
- **`ControlVehicle.html`** (`do808ControlVehicle`, menú `control_vehicle[_video|_gps]`, guard `isVehicleControlSupport()`): combo "Bandera de control" (`ControlFlag`), opciones según `FactoryType`: 2019 -> 0 Cerradura de puerta / 1 Puerta abierta; 2011 -> 0 Desbloqueo de puerta / 1 Puerta bloqueada; resto (905) -> 0 Restaurar aceite, 1 Desconectar aceite, 2 Restaurar circuitos, 3 Desconectar circuito, 4 Desbloqueo de puerta, 5 Puerta bloqueada, 6 Vehículo desbloqueado, 7 Bloqueo del vehículo. Cuerpo: 808 `{CTLA:<id>}`; 905 `{Type, CTLA}` (strings) con opción n -> (Type=floor(n/2), CTLA=n%2): 0->(0,0) 1->(0,1) 2->(1,0) 3->(1,1) 4->(2,0) 5->(2,1) 6->(3,0) 7->(3,1).
- **`vehicleControl.js`** (ya en doc 14 §7.2): el código real contiene las constantes `TTX_CTRL_TYPE_START_RECORD 9, STOP_RECORD 10, SWITCH_CAM 19, RECORD_SOUND 20, STOP_REC_SOUND 21`; la opción 19 existe comentada (no se ofrece).
- **`deviceSetting/driver/*`** (menús "Buscar imagen" `taxiImageInformation` 870x830, "Buscar audio" 850x730, "Paso de enlace ascendente" `penetrate` 850x600, guard 224 / `isParamConfigSupport`): hacen login propio con `POST /StandardApiAction_login.action` (`account, password, md5`) y llaman `StandardApiAction_queryPhotoTaxi|queryAudioTaxi|uploadPhotoTaxi|uploadAudioTaxi|penetrateDataTaxi?jsession&devIdno` (**COMANDOS** al terminal 905/taxi). Filtros: inicio/fin (`payBegin, payEnd`), tipo de dispositivo (0..11, -1 RFU: ISU, módulo de comunicación, taxímetro, módulo de seguridad, LED, luz inteligente, evaluador trasero, cámara, GPS, LCD, ISU, evaluador delantero), canal (`CH1..`), tipo de alarma (`inintAlarm1`: 0 sin operación del taxímetro .. 6 exceso de velocidad; `inintAlarm2`: 0 emergencia .. 30 usuario). `penetrate`: `asciiData`/`hexData` (<=64) + comando.
- **`deviceSetting/{chuanBiao,driver}/identityDatabase.html`** (`doChuanBiaoParamFace` 850x700 / `doSuBiaoParamFace`): base de caras de conductores; `selectDriver.html` -> `StandardApiAction_loadDriverFacePicture.action?id`; envío por `{gateway}/3/7` (chuanBiao: `UploadType, File, License`) o `StandardApiAction_setIdentityVault.action` / `queryIdentityVault` (`ruiMing, Command, devIdno, type`; Command 36369/36370/36385/36386).
- **Peso / combustible / agua** (`oilConfig.html`, `weight/setting.html`, `weight/waterConfig.html`): tablas de calibración (`fuelSensor` = valor de resistencia/escala, `acountOfOil` = litros/toneladas); `GET StandardApiAction_getMainOilConfig|getViceOilConfig|getOilConfig|getWaterConfig?jsession&devIdno`; guardar `POST StandardApiAction_saveMainOilConfig|saveOilConfig|saveWaterConfig?jsession&devIdno` (cuerpo `{did,extendParam1,nc,nt,oil[],re,rp,tp,fl}`: `nc` umbral de aumento, `nt` umbral de reducción), a otros `saveOther*Config?devIdnos=a,b`, exportar `VehiOilExAction_exportMainOilConfig?devIdno&type` y importar Excel `VehiOilExAction_importExcel|importExcelDeputy?devIdno`. Sin 2/74: es **configuración de plataforma** (el cálculo lo hace el servidor), no comando.
- **Tráfico 3G** (`deviceFlowConfig.html`, priv 654): `GET StandardFlowAction_getFlowInfo?devIdno`, `POST StandardFlowAction_saveConfig` (`did, fdl, fml, ndr, nflt, nmr, nmtd, nodfr, nofc, nomfr` = límites y avisos diarios/mensuales), a otros `GET StandardFlowAction_saveFlowToOther?devIdno&devIdnos`. Escritura de plataforma.
- **Actualización** (`upgrademation.html` 720x350, priv 653; `file_detail.html`): `StandardDeviceAction_getFileUpgrade?devIdno&protocol&factoryType&isUpgrade`, `saveFileUpgrade` (`ct, did, fid, ft, ts`), `deleteDeviceFileUpgrade?devIdno&fileId`, `getFileList?begintime&endtime&protocol&factoryType&fileType`, `uploadFileEx?devIdno&protocol&factoryType&param&fileType` (subida de archivo), `deleteFileUpgrade?id`, a otros `saveOtherUpgrade?devIdnos`. Tipos de archivo: 1 imagen, 3 configuración. Crea **tareas de actualización** (el terminal actúa después).
- **`ttxvideo/siteInfo.html`** (600x380 "Configuración de parámetros", `StandardUserAction_setParamInfos.action` cuerpo `p1,p3`): preferencias del usuario (tipo de stream 0 principal/1 sub, auto-cierre de habla 0..60 min, nº de imágenes 16/25/36/64/100/121, refresco 2..90 s, geocodificador 0 por defecto/1 Google/2 Baidu/3 Autonavi/4 barra de mapa, unidad de velocidad KM/H, Mi/H, NMi/H, zoom de cluster 50 m..2000 km). Escritura de preferencias (no comando).
- **Búsquedas en `TrackManagement`**: `searchParam.html` (610x550, "Opciones de seguimiento"), `trackSetting/setting.html`/`settingPlus.html` (estilo y filtros) NO llaman al servidor: persisten preferencia en cookie/estado local (claves `filterParam, parkTime, showType, alarmTypes, directionDistance, showTrackSummary`); `selectVehicle.html` y `showPicture.html` son selectores/visores reutilizados por Track/alarmas (estados de vehículo 0 todos,7 viaje,1 en línea,3 fuera de línea,2 alarma,4 parqueado ACC,5 parqueado,6 no válido,8 pesado).
- **`AlarmTrack/Track.html`** (975x720, "Rastreo", desde `showAlarmLine` en `public.js`/`publicEsmap.js`; query `vehiIdno, devIdno, beginTime, endTime, passXzCenter`): datos por `POST /report/StandardTrackAction_query` (3 llamadas flexigrid, igual que doc 17) y exporta `GET /report/StandardTrackAction_gpstrackExcel.action?...&mapPopShowItems` (descarga). Columnas: Índice, Tiempo, tipo de vía, velocidad, velocidad del registrador, límite del vehículo, límite de la vía, kilometraje/total, aceite, profundidad de agua, conductor, adelante/reversa, vacío/cargado...
- **EvidenceManagement**: `indexHandle.html` (1020x540; alarmas de plataforma superior) maneja alarma con `StandardApiAction_queryAlarmDetail`, `saveAlarmHandle`, `sendTtsInformation` (**COMANDO TTS**), frases `addFixedTtsInfo/getFixedTtsInfoList/delFixedTtsInfo` (variantes `StandardApiAction_*` con `jsession`), `alarmEvidence`/`zipAlarmEvidence?guid&begintime...` (descarga), y llamada de retorno `2/74 Command=33792` (`{Flag,PHONE}`). `batchHandle.html` (910x600 "Procesamiento de alarma AI"): `POST StandardPositionAction_saveAlarmHandle` (`condiIdno, devIdnos, handleStatus, sourceIdno, typeIdno, vehiColor, vehiIdnos`), `GET /report/StandardReportAlarmSuBiao_alarmEvidence|zipdownload?guid&begintime`, `/report/StandardReportAlarmAction_rocessingReport`. `binExport.html` (800x580): `/report/StandardTrackAction_parsingBinFile?did&path&pathdown` y `binFileExcel?did&exportType&type&path&pathdown&xzOrPage` (descarga/convierte archivo .bin de la caja negra).
- **`ttxmap/mapImport.html`** (600x250 "IMP Excel"): `GET StandardMapExcelAction_excel.action?type&isGlobalShare` (plantilla) y `POST StandardMapExcelAction_importExcel.action?mapType` (subida de Excel; **escritura**).

## Contradicciones con docs 10-19 (qué decía / qué dice el código real)
1. **Doc 14 §7.5 (frases fijas TTS)**: decía `GET StandardTTSAction_getLastMsg.action` (lista) y `GET StandardTTSAction_delFixedTtsInfo.action?ttsId`. Código real (`issuedInformation.js`, `issuedTeamInformation.js`): lista `POST StandardTTSAction_getFixedTtsInfoList.action` y borrado `POST StandardTTSAction_delFixedTtsInfo.action?ttsId=<id>` (jsonPost); `getLastMsg` solo aparece en `locationPlugin/alarmHandle.js` (panel de alarma). El alta sí coincide (`POST addFixedTtsInfo`, `{content}`). Además `issuedTeamInformation` añade `POST StandardHuanQiViolationRecordAction_saveTtsRecord` y `companyIds`.
2. **Doc 18 fila 12 (`StandardTTSAction_deleteDownLoad`)**: decía `?devIdno=<id>&sequence=<n>`. Código real (`VideoManagement/js/downloadTaskFtp.js:597`): `jsonPost StandardTTSAction_deleteDownLoad.action?id=<id de fila>` (sin devIdno/sequence).
3. **Doc 18 (tareas FTP `2/85`)**: decía `TASKTYPE 1 reanudar/0 pausar; cancelar usa su propio`. Código real: `TASKTYPE` 0 pausar, 1 reanudar, 2 cancelar (`chanelDownLoad`), **3 crear tarea** (`selectVideoDownload.js`: `DevIDNO, TASKTYPE=3, CHN, BEGYEAR/BEGMON/BEGDAY/BEGSEC, ENDYEAR.., ARM1, ARM2, RES, STREAM, STORE, NETMASK, WMFLAG, WMACCOUNT, jsession`; la respuesta trae `SEQUENCE`). El doc no recogía la creación ni los parámetros.
4. **Doc 18 §"No están en el mirror"** (y doc 14 §9 ítem 6): daba por desconocidos `downloadTask(.Ftp).html`, `selectVIdeoDownload`, `setTaskTag`, `binExport`, `selectInfo/selectVehicle/selectCompanyTreeTip` y los ~65 diálogos 808/deviceSetting. Ahora confirmados: columnas de la tarea FTP (secuencia, estado de carga, ruta, tamaño, velocidad, progreso...), `setTaskTag` = `POST /report/StandardVideoTrackAction_getVideoTag?id` / `setVideoTag` (`id, lab, svr`), `selectVideoDownload` (campos `VehiIDNO, Chn, beginDate, endDate, Res, Stream, Store, NetMask, armType`), etc. (entradas arriba).
5. **Doc 14 §7.1 (tabla `2/74`)**: "GET (roll call) / POST (parámetros)" con solo `Command` 33027/33028/33281. Código real: más de 30 `Command` distintos (tabla 0.1), con lecturas por GET sin cuerpo para 35594/35595 (CentralAlarm) y envíos POST con cuerpo de claves cortas; algunas lecturas/escrituras pasan por la web app (`StandardTTSAction_ajaxRefreshParamConfig`, `StandardHttpSendAction_getParm/setParm`, `StandardApiAction_deviceSetting?Type=`) y no por el C++ directo; `deviceParamConfig_905_beijing.js` también envía `2/74` al **`gatewayServer`** (no `userServer`) en un punto (línea 931).
6. **Doc 14 §9 ítem 4** ("`CtrlType=19` y 16-17: no aparece en el JS"): `vehicleControl.js` real documenta `TTX_CTRL_TYPE_SWITCH_CAM = 19` (opción comentada, no ofrecida) junto a 9/10/20/21; 16-17 siguen sin aparecer.
7. **Doc 14 §7.10 (menú contextual)**: listaba "Preguntas emitidas" y similares solo por URL; faltaban `Command` y formularios (ahora 0.1 y entradas). Tamaños de diálogo de la tabla 14 §7.10 contrastados con el código: **coinciden** (comparación automática de las filas localizables en `monitorTreeMenu_ztree.js`: sin diferencias).
8. **Doc 14 (alta de frases / alarmas por TTS)**: la nota "No mas de 240" vs 1023 ya estaba; confirmado también en `issuedInformation.js:335/487` (ambos 1023).

## Sigue sin poder confirmarse
- Todas las **respuestas reales** del servidor (forma de `result`, `cmsserver`, campos de consulta 33031/36867/lecturas de `StandardApiAction_deviceSetting`) = inferidas del cliente; ninguna llamada en vivo (norma del encargo; son comandos o requieren dispositivo).
- Significado **fino de las claves cortas** de cuerpo (`CTLA, SNOR, SETP, EVIT, PHIT, CDID, SINNM0..7, DTM...`) y valores por protocolo (JT808-2011/2013/2019, 905): el cliente las envía pero el mapeo a campos del protocolo no está en el JS.
- **`subiao/setting.js` (293 KB) y `setting_guobiao.html` (120 KB)**: solo se extrajo la estructura de pestañas y los `PLIST`; el detalle campo a campo (≈470 inputs / 45 selects) y los bits de `alarmEnable` por región no se volcaron.
- **Formularios dinámicos** (`areaOrLine editAreaOrLines`/`batchUpdate`, `StoreMultimediaDataIndex` columnas, `alarmLinkage`): el conjunto exacto de columnas editables lo decide el servidor/`W.colsShow`; parámetros de `regionalSettingAction_merge/update/batchUpdate` salvo los citados no se pudieron enumerar.
- **Etiquetas ES faltantes** (`?`/clave cruda): `taxi_*`, `hb_video_needle_*`, `device_idno` de varios diálogos, `rootElement.lang.*` de los 905; existen en `lang_en.js`.
- **Permisos servidor**: solo se conocen los guards de visibilidad del cliente; autorización real (por rol/empresa, `isPermit`) no verificable sin sesión de prueba con distintos roles.
- Menús `fn -> id` se infirieron por nombre/ubicación en `monitorTreeMenu_ztree.js`; algunos diálogos (`terminalControl.html`, `deviceParamConfig.html`, `selectMember`, `talkRequestService`, `talkbacktip`, `vehicleAlarmHandle`, `wifiToOther`, `oilInfo`, `waterInfo`, `safeCommonAlarm`) se abren desde otros diálogos o dentro de funciones genéricas y su permiso no se aisló.
- No se verificó **en vivo** el efecto de `regionalSettingAction_send/sendToOther`, `uploadFileEx`, `importExcel`, `setIdentityVault`, `penetrateDataTaxi` (comandos/escrituras prohibidos en pruebas).
