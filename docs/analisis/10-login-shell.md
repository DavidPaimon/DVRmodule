# 10 - Login, shell (index), sesion, menu dinamico, avisos, centro de descargas, Help Center

Alcance: `login.html`, `js/login.js`, `auto_login.js`, `session-login.js`, `login_help*`, `index.html`, `js/index.js`, `index-left-nav`, `page-info`, `customMenuGroupHandler`, `head-menu-config`, `index/common/*`, `index/components/*`, cabecera/menu usuario, cambio de clave, avisos, centro de descargas, `helpcenter.html`, `home.html`, `downloadPage.html`, endpoints `StandardLoginAction_*`, sesion/idioma/zona horaria.
Fuentes: espejo `.analysis/mirror/808gps`, capturas reales `.analysis/api/*.json` (information, getNavPage, loadIndexCommData), GET publicos puntuales (`StandardLoginAction_download`, `findbannerByPos`, estaticos `user_mpwd`, `Verify_mobile_phone_number`, `AllXzCenter`, `lang_fun.js`, `webSocket.js`), `lang_es.js`.
Convenciones: "LS" = `rootElement.LS` (wrapper de localStorage; `SetCookie/GetCookie` escriben/leen LS, salvo `JSESSIONID` que ademas va a cookie real, no HttpOnly, path `/`). `$.cookie(...)` = cookie real. Todas las peticiones del shell pasan por `$.myajax` (ver 0.3).

## 0. Mecanica transversal

### 0.1 Sesion
| Aspecto | Detalle |
|---|---|
| Id de sesion | `JSESSIONID` (cookie del servidor + copia en LS). Cabeceras que `$.myajax.init()` pone en TODA llamada: `jsessionId: <JSESSIONID>`, `csrfToken: <ultimo csrfToken recibido en cabecera de respuesta>`. |
| Obtencion csrf | Cada respuesta de `jsonPost/jsonGet` lee la cabecera `csrfToken` y la guarda en `rootElement.csrfToken`. |
| Sesion vencida | El servidor responde `result != 0`. `result == 2` o `111002` (ej. real capturado: `{"result":111002,"resultTip":"会话不存在！","message":"...","key":"errLogin_Session"}`; y `{"result":2}` en `loadCompanyList`) => `showDialogErrorMessage` llama `toLoginPage()` (salvo flag `isCountdownLoginOut` en sessionStorage). Ademas `checkLoginStatus` cada 3 s: si LS `JSESSIONID` vacio => toast `errSessionUnvalid` ("La sesion ha expirado!") + `toLoginPage()`. |
| Keep-alive | `GET StandardLoginAction_keepSessionLive.action?requestTime=<ms>` cada 120000 ms (`public.js`), 180000 ms en `home.js`/`helpCenter.js` (`/HelpCenter/keepSessionLive`). Respuesta `{"result":0}`. |
| Cierre por tiempo | LS `loginOut` (minutos, viene en login `closeVedio`/`loginOut`): `loginOutAuto()` compara contra la hora de carga cada 5 s y llama `doLoginOut()` (no se reinicia con actividad: es tiempo absoluto desde carga de index). |
| Logout | Confirmacion `isExit` ("Desea salir?") -> `GET StandardLoginAction_logout.action` (variante `?rand=<ms>` en cierre de ventana) -> `toLoginPage()`; timer de 2 s fuerza redireccion aunque la llamada tarde. `beforeunload/unload` con diferencia <=5 ms (cierre de pestana) tambien llama `exitLogin()`. No aplica si `clientLogin==1`. |
| Destino de `toLoginPage()` | `/808gps/login{suffix}.html` (`suffix` = `_<vType>` salvo v7 y salvo si `loginPageType==vType`; `_v1` si `isFromV1`; `_v9_old` policia); `?c=<cuenta>` si existe; Help Center => `/808gps/login_help.html`. Si LS `loginInfo` existe (clientLogin=1) reintenta login (`doReLogin`) en vez de redirigir. Para el clon: login unico. |
| Cifrado | AES-ECB/PKCS7, clave `ttx` + `123456` + `Aes1234` = `ttx123456Aes1234` (`getKey()`); salida base64. Se usa para: `pages` de `getNavPage`, `infos` de `getAllAccountEx`, `loginName`/`loginAccount` en LS, listados de Centro de descargas (`data` cuando `message==='1'`). |
| Password en login | `ipson` = `btoa(clave)` (base64) si `information.enableAESLogin != 1` (real: `0`), o `AES(clave)` si 1. Si `information.ignoreLetterCase==1` la clave se pasa a minusculas antes. Real: `ignoreLetterCase:0`. |
| Clave en cambio de contrasena | `hex_md5(clave)` (minusculas si `isIgnoreLetterCase`) en query string. |

### 0.2 Codigos `result` (tabla global `getServerErrorMessage`, aplica a todo el sistema)
0 OK | 1 error de sistema | 2 sin permiso / sesion invalida (redirige a login) | 3 parametro incorrecto | 4 error BD | 5 no existe | 6 desconocido | 7 nombre en uso | 21 dispositivo no existe | 22 sin respuesta del dispositivo | 23 no en linea | 24 dispositivo ocupado | 26 conexion interrumpida | 40-44 limites de sesion/usuario de dispositivo | 45 no soportado | 46-48 respuesta de dispositivo falla/mensaje incorrecto/no soportado | 61-66 archivos (formato, no existe, descargado, descargando, sin video, en uso) | 81 usuario no existe | 82 clave incorrecta | 83 usuario incorrecto | 101 conexion a servidor fallida | 102 espacio insuficiente | 103 ocupado | 104 no creo archivo | 105 modulo SMS | 106 servidor no existe | 107 descargando | 108 actualizando | 109 offline | 110 desconectado | 111 sin resultado de evaluacion | 113 SIM instalada | 216, 217 | 61000 correo repetido | 83100-83106 limites de vehiculos | 111002 sesion inexistente. Si el servidor manda `cmsserver:1` el mensaje sale de esta tabla; si no, `showErrorMessage(result, resultTip)` (sin tabla local) y `resultTip`/`message` del servidor.
Textos ES de login en 1.3.

### 0.3 Capa de red (`js/myajax.js`)
- `jsonPost(url, obj)` = POST `application/x-www-form-urlencoded`, cuerpo `json=<JSON.stringify(obj)>`, `dataType json`; `jsonGet(url, cb, obj)` tambien es POST con `json=<encodeURIComponent(JSON)>`; `get/post(url,data)` = jQuery estandar; `postCUrl(url,data)` = XHR crudo con timeout 60 s y cuerpo `JSON.stringify(data)` (usado para alarmas al user-server).
- Exito == `json.result == 0`; si no, `showDialogErrorMessage`. Timeout/error de red: toast `errSendRequired` ("Fallo la solicitud de envio!") o error 101.
- `cache:false` en todo. Parametros comunes en URL: `toMap` (sistema de coordenadas: 1 Google, 2 Baidu, 3 AutoNavi, 7/8 offline, 9 Bing, 10 OSM, 11 tiles Google; el espejo usa 2 por defecto, ver `getMapType()`), `vType` (subsistema, mayusculas en query: `V7`).
- Si `accountId < 0` (login por matricula) se anade parametro de cuenta de vehiculo (`handleVehicleAccountParams`).

## 1. Pantalla: Login (`login.html` + `js/login.js`)

**Propósito**: autenticar al usuario web, mostrar titulo/logo/copyright configurables, banners, descargas de clientes, idioma.
Config de pagina: `vType='v7'`, `vLoginNewStyle='1'`, `excludeChinese/excludeTaiwan` (ocultan idiomas), `ttxWebVersion=7.33.0.7_20240508-...`.

### 1.1 Elementos UI
| Elemento | Etiqueta ES / comportamiento |
|---|---|
| Titulo/logo | `#logoImg` (`information.imgUrl` = `808gps/images/home/logo_v7.png`) + `#spanTitle`: `*MainTitle` por idioma (zh `主动安全监控云平台`, en `Active Security Cloud Platform`, tw). `title.split('&')[0]` = titulo, `[1]` = subtitulo. |
| Encabezado | Enlace "Descargar" (`website_download_now`, solo si `lstDown[0].name=='clientWin'`), selector de idioma (`.language`; "Chino", "Ingles", "Chino TW" ... segun `lang_*`), enlace "API" (`website_openApi`, solo `information.showApi==0` -> `./open/webApi.html`). "Inicio"/"Funciones" ocultos. |
| Bienvenida | `website_welcome` "Bienvenido". |
| Usuario | `#loginAccount` maxlength 32, placeholder `login_InputUserName` "Nombre de usuario". |
| Clave | `#loginPassword` maxlength 20, placeholder `website_pwdPlaceholder`. |
| Captcha | `#phraseLogin` maxlength 4 (`website_yzmPlaceholder` "Codigo") + imagen `#lwm` 99x35 (clic = refrescar) + enlace refrescar. Visible solo si `information.cheakSum != 1` (real: `0` => captcha OBLIGATORIO; `cheakSum==1` => se elimina el campo). |
| Boton | `#loginSubmit` valor `login`; durante envio `website_logining` "Iniciando..." + puntos animados (cada 1 s, 1-3 puntos); Enter en cualquier campo = login. |
| Aviso privacidad | si `information.privacyAgreementHtml` != null: "Login as if you agree" + enlace a `./../upload/privacyAgreementHtml/<archivo>`. |
| Descargas | hasta 6 `li.mod-download` (ver 1.4), QR (qrcode.js) hacia `/808gps/downloadPage.html?lang=<lang>` (ampliable al pasar el raton). |
| Banners | 3 `div.banner1..3` (imagen de fondo = `info[i].imgUrl`; clic abre `linkUrl`). Textos por defecto `homeBox3Tips1/2`, `homeBox2Tips1/2`, `data_analysis_system`/`homeBox1Tips2`. |
| Pie | `#spanCopyright` (`*Copyright`), `#serverVersion` = "Version: 7.33.0.7_20240508". |
| Avisos | Navegador no-Chrome: toast `browser_no_chrome` 2 s. Tras login con `checkIdCard`: dialogo "Verificacion de numero de ID" (`user_Idcard_check_vaild.html`, 450x250). Con `phoneCheck`: dialogo `smsCode` (`phoneCheckVaild.html?CodeKey=`, 450x150). |
| Selector subsistema | `.system-info-all li[data-type]` v0 oficial, v2 basura inteligente, v5 taxi 905, v8 bus escolar; se eliminan segun `isEnableZSYRoadList/isEnableDirtTruck/isEnable905/isEnableHasSchoolBus`. Cambia `vType` antes de enviar. Para el clon con v7 unico: omitir. |

### 1.2 Endpoints
| Metodo | URL | Parametros | Respuesta usada |
|---|---|---|---|
| GET (via jsonGet = POST con json) | `StandardLoginAction_information.action?isLogin=1&1=1[&cAccount=<c>][&vType=V7]` | - | **Captura real**: `ChineseMainTitle,EnglishMainTitle,TwMainTitle,ChineseCopyright,EnglishCopyright,TwCopyright,ServerVersion,imgUrl,styleConfig("1"),police(0),phoneCheck(false),checkIdCard(false),cheakSum(0),ignoreLetterCase(0),enableAESLogin(0),showApi(0),excludeChinese,excludeTaiwan,enableOnlyGoogle,isShiGan,isHuanQi,isEnable905,isEnableDirtTruck,isEnableZSYRoadList,isEnableHasSchoolBus,enableAdvertising,enableAPILoginProhibited,playerBackgroundImgUrl(null),loginPageType?,mapCenter?,mapZoom?,privacyAgreementHtml?`. Publico (no requiere sesion). |
| POST | `StandardLoginAction_initLoginSession.action` | - | `{jsessionId}`; luego `ajaxSetup` fija cabeceras `csrfToken` y `jsessionId`. Se llama la primera vez que se pide captcha. |
| GET (img) | `/ttx/rand.action?d=<ms>&jsessionId=<id>` | - | PNG captcha 4 caracteres. Se refresca tras cada respuesta de login (exito o error). |
| POST | `StandardLoginAction_beforeLogin.action` (solo si `phoneCheck`) | `account, ipson, language, verificationCode, v9OldStyle` | `result` 0 ok (+`sms`,`CodeKey` => abrir dialogo SMS), 4 captcha mal, 215 fallo SMS. |
| POST | `/StandardLoginAction_login.action` | form: `account`(encodeURI-decoded), `ipson`(base64 o AES), `language`(`langCurLocal()`: zh/en/tw/es...), `verificationCode`, `v9OldStyle`; cabecera `jsessionId:''` | ver 1.3. |
| POST | `StandardLoginAction_checkSMSCode.action?smsCode=&CodeKey=` | - | dialogo SMS. |
| POST | `StandardLoginAction_checkUserIdNumber.action?username=&idCard=<md5>` | - | verificacion ID. |
| POST | `/after_login/insertCheckLog` | - | solo si `enableChuanBiao==1` (registro de verificacion). |
| GET | `StandardLoginAction_download.action?language=<l>` | - | **Real (publico)**: `{result:0,lstDown:[{style,name,url,verValue,dateValue}|null,...]}`. Ej: `clientWin` `product/cmsv6/install/CMSV6_WIN_7.33.0.7_20240429.exe` v7.33.0.7 20240429; posicion 2 = `null`; `clientIos` (URL App Store, v1.9.2); `androidGoogle` `product/mobile/android/CMSV7_ANDROID(GOOGLE)_6.7.3.44_20240122.apk`; `player` `product/player/MDVRPlayer_WIN_7.33.0.6_20240424.exe`. Otros nombres: `androidBaidu`, `chromecef`. **Ojo**: el array puede traer `null` (se salta el hueco). |
| GET | `StandardBannerManagementAction_findbannerByPos.action` | - | **Real**: `{result:0,info:[]}`; item `{sortNo(1..3),imgUrl,linkUrl}`. |
| GET | descargas | `href = "../"+url` salvo iOS (URL absoluta) | descarga directa de binario. |

### 1.3 Resultado del login (`result`) y mensajes (ES)
Exito = `json.accountId` presente y `result==0`. Si no hay `accountId`:
| result | Mensaje (tecla -> ES) |
|---|---|
| 1 | `errLogin_UserNoExist` "El nombre de usuario no existe!" si `enableLoginDetailTip==1`, si no `incorrect_login_information` "Informacion de inicio de sesion incorrecta!" |
| 2 | `errLogin_PasswordError` "La contrasena es incorrecta!" (o generico igual que 1) |
| 3 | `errLogin_Expired` "El periodo del usuario ha expirado!" (`errLogin_supper_expired` si `accountValidity==1`: cuenta superior) |
| 4 | `errLogin_Verify` "Verificar error de codigo!" |
| 5 | `errException` "El sistema es anormal!" |
| 7 | `errLogin_Session` "La sesion no existe!" (o generico) |
| 8 | `errLogin_Storage` "Espacio en disco insuficiente!" |
| 9 | `errorValidServer` (numero de registro de dispositivo no coincide) |
| 10 | `errorUserAlreadyLogin` "La cuenta ha sido registrada en otro lugar!" (SSO activo) |
| 11 | `dispatcher_disabled_login` |
| 12 | `password_simple` (>=8, mayus/minus/numeros, 8-16, sin especiales) |
| 13 | `login_ret_password_relogin` con `errorCount` ("...quedaran {} oportunidades") |
| 14 | `login_ret_password_waitlogin` "La cuenta actual esta bloqueada 30 minutos!" |
| 16, 211 | generico |
| 46 | `errUserDeactivated` "El usuario ha desactivado!" (o `errLogin_supper_disable` si `checkIsMaster`) |
| 55 | `errLogin_LockedBefore` + `needWaitTime` + `errLogin_LockedAfter` ("La cuenta ha sido bloqueada, espere N minutos ...") |
| 105 | `userLoginUpperNumber` "El numero de usuarios simultaneos ha superado el limite" |
| 213 | `vehicleStatusAbnormal` |
| otro | `errUnkown` "Desconocido!" |
Validaciones cliente: usuario vacio `login_UserNameEmpty`; clave vacia `monitor_passwordNotEmpty`; captcha vacio `login_VerifycodeEmpty` / <4 `login_VerifycodeLength`. Tras cualquier fallo: refrescar captcha, reactivar formulario. Error de red: `errSendRequired`.

**Campos de respuesta de login que se persisten (LS)** (clon: guardar en un store de sesion): `accountId(userId), account, name(loginName), isAdmin, isMaster, isRegionUser, isFirstCompany, isSecondCompany, isThreeCompany, isSTY, isVehiInternet, hasAddArea, hasLine, hasRoadRule, privilege, companyId, isAllowManage, isManageLine, isSanitationTruck, isGov, isOpenEnterprisesViolations, isOpenRegion, isOpenRunStop, isChemicals, level, verify, isPolice, baiDuWebAPIKey, googleWebAPIKey, gaoDeWebAPIKey, siWeiWebAPIKey, geocoderMapType, defaultGeocoderMapType, isXinTianDi, isYunNanTransport, isZSYRoadList, allowPassword(->isAllowPassword; 1 = NO puede cambiar clave), isFangHao, mainTitle, image, policeOperation, policeOrPeople, isGeoAddress, isDispatcher, velocityType(0 km,1 milla,2 nautica), tireType, isMuck, isXinJiang, isHaiJu, closeVedio(VideoSet), closeListen(Speak), loginOut(min), shieldReport, enableSubiao, enableStrongPassword, enableNetworkControlAlarmReportBlackLabel, enableGuangDongLedger, JSESSIONID, loadMapFence, realVideo, backVideo, alarmParam (bitmask), enableParam (bitmask), enableHandOver, enableSafetyMonitor, enableCustomAccountEditVehicle, enableDriverInforDesensitization, enableModifyFuelConsumption, enableShangHai809, enableDeCheng809, enableChuanBiao, enableChangePasswordToSmsVerification, enableModifyMobilePhoneNumber, enableHighestScreenDisplay, enableCityPlatform, isSimplePassword(1 => fuerza cambio), expiryDate, expiryPasswordDate, userConfigMap, vehiAddDel, configurationForName, toFixed, styleConfig, mapShield, isEnableYuHangHaoKong, enable905, enableDirtTruck, userHasIdCard, isReceipt, notValidServer`.
Redireccion: `index.html?lang=<l>&isLogin=1[&vType=v7][&c=<cuenta>]` (v1 se trata como v7; v5+905 o v2+dirtTruck van a `home.html`; `isShiGan` a `wisdomMuck/index.html`; `isHuanQi` a `/platform/index.html#/main?jsession=`). LS `isFromV1` 0/1.

### 1.4 Reglas de descarga
`downName` por tipo: `clientWin` `website_download_win`, `clientIos` `website_download_ios`, `androidGoogle/Baidu` `website_download_andriod`, `player` `website_download_gPlayer`, `chromecef` `website_download_chromecef`; version (`website_download_version` + `verValue`) y fecha (`update1`/`website_download_date` + `dateValue`). Sin ninguna descarga => se oculta el bloque y los banners ocupan todo.

### 1.5 Permisos / flags
Todo depende de `information` (flags de pagina) y del propio login. No hay privilegios previos al login.

### 1.6 Tiempo real
Ninguno (timer de animacion del boton).

### 1.7 Notas para el clon
- Puerta de seguridad real: captcha obligatorio, bloqueo tras 5 intentos fallidos (30 min), SSO opcional (result 10), caducidad de cuenta/clave.
- `ipson` en base64 NO es cifrado; exigir TLS. `JSESSIONID` queda en cookie legible por JS y copia en localStorage (no HttpOnly): en el clon usar cookie HttpOnly+Secure.
- `login.js` incluye URL externa hardcodeada (`yaozw.gicp.net:8001`, "recibo" `isReceipt`) y `denglu` en index: vestigios; no clonar.
- El nombre de usuario real se guarda cifrado AES (`loginName`) y se descifra en cliente.
- Estados a cubrir: captcha caducado, cuenta bloqueada con cuenta regresiva, clave simple (forzar cambio tras entrar), usuario deshabilitado, SSO, aviso de expiracion.

## 2. Login automatico / por sesion (`auto_login.js`, `session-login.js`, `index.js: directLogin`)

**Propósito**: entrar sin formulario (cliente de escritorio, pantallas, integraciones).
| Entrada (query de index/pantallas) | Efecto |
|---|---|
| `userSession`/`jsession=<JSESSIONID>` | `GET /StandardLoginAction_sessionLogin.action?userSession=<id>[&ctype=][&language=][&menuKey=]&ignoreAes=1` -> devuelve los mismos campos de login (incl. `JSESSIONID`, `userConfigMap`, `mapCenter`, `mapZoom`, privilegios); se guarda en `myUserRole`. |
| `account` + `password` | `GET/POST /StandardLoginAction_login.action?account=&password=&ignoreCode=1&ignoreAes=1` (clave en claro en URL). `auto_login.js` ademas exige `information.ipAddr === '2.89.203.109'` (IP hardcodeada del proveedor) y manda a login si no coincide. |
| `ctype=1` / `clientLogin=1` | modo cliente de escritorio: sin logout, sin avisos, sin websocket, menu filtrado (`clientExcludeNavName`), re-login automatico (`doReLogin`) con `loginInfo` en LS. |
| `vType=v9` + `account` | login v9 (policia). |
Notas clon: el `JSESSIONID` en query es filtrable por Referer/historial; las pantallas grandes (`zh-screen`, `bigScreen`, `safeBigScreen`...) se abren con `?userSession=<JSESSIONID>&lang=`. Replicar con token de un solo uso. Errores: alerta `errSendRequired`/`errUnkown`; `auto_login` redirige a login.

## 3. Login Help Center (`login_help.html`, `js/login_help.js`)
Formulario reducido: usuario, clave (sin captcha en UI), boton Login. `POST /808gps/StandardLoginAction_loginHelpCenter.action` (mismos campos que login) -> respuesta con `helpCenterAccountId, isAdmin, helpCenterAccountName, JSESSIONID`; se guardan en LS `helpCenterUserId, helpCenterIsAdmin, helpCenterAccountName, helpCenterJSESSIONID, helpCenter=1` y va a `../helpcenter.html?lang=&isLogin=1`. Mapeo de errores igual que login (1,2,7 -> generico; 3; 4; 5; 8; 12; 13; 14; 16; 46). `information` leido con ruta absoluta. Cuentas del Help Center son un universo aparte (tabla propia, endpoints `/HelpCenter/*`).

## 4. Shell principal (`index.html` + `js/index.js`)

**Propósito**: marco de la aplicacion: cabecera, menu (izquierda o superior) y un panel por modulo (iframes salvo `group_monitor`, `multi_track`, `vehicle_RealTime_Distribution` que se montan inline, ver doc 11).

### 4.1 Parametros de URL
`lang, vType, hpage, sname, excludeSName, c(cuenta empresa), ctype, clientLogin, pageclik, userSession/jsession, account, password, menuIds, menuKey, singleExportRpt, exportId, exportData, isLogin, vehiIdno, style (fuerza skin), ttx (muestra parametros servidor)`.

### 4.2 Arranque (orden)
1. `initFirstLoading` (spinner `loading.svg`), `langInitByUrl`, `checkDispatchSingleLogin` (si LS `tipUserOffline=='true'` => `exitLogin`), `inintLocationMap`, `initMapTypeMethod`, `initNeedRequestUrl`, `initClientExcludeNav`.
2. Si hay `userSession`/`account+password` => `directLogin` (sec. 2); si no `loadPage`.
3. `loadPage`: skin/estilo, nombre de usuario (descifrado), `initNavPageUrl` (getNavPage), `loadMapConfig`, tablas de monitoreo, `userSystemParam`, avisos de expiracion, `setInterval(checkLoginStatus,3000)`, `loadDomainInfo`.
4. `initNavPageUrl` -> `getNavPage` -> `initUserRole` -> `loadIndexCommData` -> menu.
5. `loadDefaultValue(pageclik)`: `getUserVehicles()` + `VehicleStatusRefresh.runIndexFirst()` (estado de todos los dispositivos), `getParentCompanyTeams`, `getMapmarkers`, `getAlarmByShieldVehicle`, `getParentVehiList`, `getParentDrivers`, avisos, `handleByWeizhiPage` (forward service/entrega de turno).

### 4.3 Elementos UI de cabecera
| Elemento | Detalle |
|---|---|
| Logo + titulo | `#logoImg`, `#spanTitle` (titulo/subtitulo). Si `loadIndexCommData.website` != '' => clic abre sitio. Titulo del documento `setDocumentTitle(modulo, mainTitle)`. |
| Buscador de menu | `#navSearchInput` placeholder `enterKeyWord` ("Introduzca palabras clave"), lista `#searchNavList` con items favoritos (estrella; LS `nav-star-<name>`=1). Con layout superior: boton lupa. |
| Usuario | `.login-mess .account` nombre (max 6 car + "..."), flecha => menu rapido (`.quick-menu`): **Cambiar Contrasena** (`modify_password`, oculto si `allowPassword==1`/vehiculo/Shanghai), **Completar informacion** (`Complete_information`, solo quimicos no admin), **Recordatorio de vencimiento** (`expiration_reminder`, requiere priv 310 + `isEnableOperationMaturity`), **Modificar/Vincular telefono** (`modify_mobile_phone_number`/`Bind_mobile_phone_number`, solo si `enableModifyMobilePhoneNumber==1`); icono **Salir** `#login-out` (tooltip `logout`). |
| Pantallas en nube | icono nube `#bgscreen` ("Pantalla de nube" `cloudScreen`): lista con `toScreen`(wisdom_screen, bit0), `toBigScreen`(securityCloudScreen, bit1), taxi, supervision, muck, direction, operate(2D/3D), safe(2D/3D), epidemic, taxi operate/revenue, combinacion. Se abren con `window.open('/808gps/<pagina>?userSession=<JSESSIONID>&lang=')` (URL por pantalla en 8.3). Visibilidad: `isPermit(19/20/164/170/171...)` AND `isEnableRole(bit)`; se quita en policia/ctype 1/clientLogin 1. |
| Avisos | `#notice_btn` (sobre) con globo `.unread-num` (max 9). Lista `#notice_list` ("Lista de anuncios") y detalle `#notice_dtl` con botones Anterior/Leer/Todo leido/Siguiente (ver 6). |
| Piel | `.header-nav-skin` (camiseta): panel con Diseno (Arriba=1 / Izquierda=2 `navLayout`), Piel (Oscuro=4, Blanco=5, Azul cielo=1, Noche negra=2, Verde=3 `navStyle`), "Enable Theme" + colores de tema/fuente. Guardado en cookie real (`navLayout`,`navStyle`,`enableTheme`,`themeColor`,`themeFontColor`) y LS; recarga la pagina. Oculto en policia/ctype1. |
| Directorio | `.header-nav-menu` (rejilla): configurar pestanas visibles del menu superior; clic en item activa/desactiva (min. 1: `keepAtLeastOne`); persiste con `GET StandardLoginAction_saveUserConfigMenu.action?name=<menu>&active=<bool>`. Solo si `enableHeadMenuConfig==1`, skin 1-3, no v2/v5. |
| Descargas | `.header-nav-download-btn` + punto rojo `#download-remind` => dialogo Centro de descargas (sec. 7). |
| Inicio | `.header-nav-home` (solo v2/v5): vuelve a `home.html`. |
| Otros | boton retorno Huanqi (IP externa hardcodeada, no clonar), pestanas `#mainNavTab` (skin 4/5) con flechas izquierda/derecha y scroll. |
| Cierre de dialogo de salida | `isExit` + Si/No (`yes`/`no`). |

### 4.4 Endpoints del shell
| Metodo | URL | Parametros | Respuesta / uso |
|---|---|---|---|
| POST(jsonGet) | `StandardLoginAction_getNavPage.action?clientLogin=<>[&menuIds=][&menuKey=][&vType=V7]` | - | **Real**: `pages` (AES base64 -> JSON, ver 5), `privilege` (cadena `,1,2,21,...` ids; tambien con sufijos tipo `5-1`), `cloudPages` (bitmask int, real 30719), `customNavMap` ({}), `customMenuGroup`, `shieldMenu` ("1,1,vehicle_RealTime_Distribution"), `enableHeadMenuConfig`, `enableParam`/`alarmParam` (bitmasks int64: 31847377600528 / 17137490), `isAdmin`, `isMaster`, `isRegionUser`, `hasAddArea`, `isGeoAddress`, `isOpenRegion`, `enableRegion`, `isEnableOperationMaturity`, `isEnableDirtTruck`, `isZSYRoadList`, `enableSafety`, `enableSafetyMonitor`, `enableStrongPassword`, `enableStorage`, `enableAutoDown`, `enableWatermark`, `enableWatermarkOverlay`, `enableHighestScreenDisplay`, `enableCityPlatform`, `enableCheckPostRemind`, `enableCustomMadeGeo`, `checkIdCard`, `isEnableHandOver`, `isOpenSupervisionScreen`, `isVehicleLogin`, `ruleShow` ({dataValue:"-1"} => bloque Reglas visible; `-2` oculto), `lstAlarmName`, `lstLangName` (renombres de alarma/idioma, ver 4.5), `configurationForName`. |
| POST | `StandardLoginAction_loadIndexCommData.action?notFilterHtml=1[&vType=V7]` | - | **Real** (ver 4.5). |
| POST | `StandardLoginAction_information.action?1=1&vType=V7&byId=true&cAccount=<userId>` | - | titulo/logo/copyright (home y titulo). |
| POST | `StandardLoginAction_getAllAccountEx.action` | - | `infos` AES -> lista de usuarios `[{id, ..., phoneEx}]`; se usa para telefono propio y flujo de clave simple. |
| POST | `StandardLoginAction_findUserAccount.action?type=edit&id=<userId>` | - | `user` (objeto usuario completo: `act`, `nm`, `lup[]`, `pnm`, `aesEncrypt`, `watermark`, ...) -> `window.userData.allData`; `act` se usa para alarmas. |
| POST | `StandardLoginAction_loadCompanyList.action?team=1[&own=1&companyId=&loadParent=1&shieldLine=true]` | - | `companys[]` {id,pid,nm,level(1 empresa,2 flota,3 linea,4 region,12 departamento,15 region admin)}, `isVehiCompany`, `vehiCompanys`. Sin sesion: `{"result":2}`. |
| POST | `StandardLoginAction_getUserVehicleExForIndex.action?toMap=<n>&vType=<v>` | - | arbol: `infos`(grupos), `vehicles`, `groupVehicles`, `vehicleTemporaryGroups`, `lineInfos/stationInfos/lineRelations/groupInfos`, `vehicleStatus`, `zsyVehicleStatus/zsyVehicleTask`. (Forma no verificable en vivo: requiere sesion web; ver doc de Localizacion. Sin sesion: result 111002.) |
| POST | `StandardLoginAction_getUserVehicleContainsGroup.action?toMap=` | - | solo despachadores: `companys`, `vehicles`. |
| POST | `StandardLoginAction_loadUserVehicleList.action` | - | `vehicles[]` con banderas `count`(aceite),`obd`,`level`(personas),`tpms`,`temp`. |
| POST | `StandardLoginAction_loadDriverList.action?type=0&loaduser=1` | - | `infos` (conductores), `users`. |
| POST | `StandardLoginAction_findArea.action?id=` / `markerLists.action?markId=` / `allMarkerLists.action?markId=` | - | marcadores de mapa (cache incremental por `maxMarkId`). |
| POST | `StandardLoginAction_hasVehiAddDelAuth.action` | - | `vehiAddDel`. |
| POST | `StandardLoginAction_getWhoisAndCertificateData.action` | - | `isExpireCertificateDate` 0/1/2 (+`expireCertificateDate`), tras 1 s al arrancar, 1 sola vez (LS `isExpireCertificateDate`). Avisos 5 s: `certificate_expire(V2)` / `certificate_expired`. |
| POST | `StandardLoginAction_loadDirtTruckMarkMap.action` | - | solo `isDirtTruckSiteConsumption`. |
| POST | `StandardLoginAction_loadAlarmNameData.action` | - | `lstAlarmName`, `lstLangName` (renombres). |
| POST | `StandardVehicleAlarmShieldAction_getVehicleAlarmShield.action?accountId=<id>` | - | `info[{vehiId}]` vehiculos con alarmas silenciadas. |
| POST | `StandardVehicleRuleAction_getMapFenceRules.action?ruleType=forbidInto,forbidOut&isAll=1` | - | solo `isIsLoadMapFence`. |
| POST | `/user/system/param/list` (JSON) | - | **Real**: `{"result":0,"message":"","data":"","pagination":"","infos":"","key":"","resMap":""}` (sin parametros guardados para admin). Items `{dataType,dataCode,dataValue}`. |
| POST | `/user/system/param/merge` | `dataType,dataCode,dataValue` (form) | guarda preferencia de usuario. ESCRITURA. |
| GET | `/server/queryAllParamsList` | - | **Real**: `{result:0,message:"OK",data:[{id,parentId,dataType,dataCode,dataValue,sortNo,status,dataDesc,updateTime,createTime,isCustom}]}` (~10 KB). Parametros clave: `HttpsMapHttpPort` (map `puerto:puertoHttps;`), `MapCenter`/`MapZoom` (`lat,lng`), `VideoAutoCloseParams`, `PlayerBackgroundImgUrl`, `QweatherKeys/Paid`, `AdminRecvPlatformType1`, `RoadInfo*`, `GeoCoder.IsEnable/UseGeoCoderType`. |
| GET | `/pageIndex/queryUserViewDriver` | - | **Real**: `{result:0,message:"OK",data:[]}`; item = driver `{id,dn,...}`. |
| POST | `/report/StandardReportAlarmAction_analysisLocation.action` | `latlng="lat,lng;lat,lng"`, `toMap` | `mapLocation[]` (geocodificacion inversa en lote; cola de 1 en vuelo). |
| GET | `StandardLoginAction_keepSessionLive.action` / `logout.action` | - | ver 0.1. |

### 4.5 `loadIndexCommData` (captura real, claves)
`imgUrl` (`808gps/images/home/logo_v7.png`; `-1` = logo por defecto del estilo), `website`, `Chinese/English/TwMainTitle`, `Chinese/English/TwCopyright`, `ServerVersion`, `styleConfig`, `police`, `mapShield`, `enableAESLogin`, `enableProtocolValue` y `protocol_` (lista CSV de tipos de alarma de seguridad activa permitidos: `740,741,742,...`; `-1` = todos), `alarmShield` (CSV de alarmas silenciadas globalmente, ej. `4,54,600,...`), `aiAlarmShield`, `aiAlarmWinEnableString`, `aiArmWinEnable`, `aiArmWinOccasion` (0 al terminar subida de adjuntos / 1 al recibir), `alarmOpenDialog`, `alarmLinkageOpenDialog`, `notices[]` (avisos), `ruleShow`, `user` (objeto usuario con `lup[]` = preferencias: tp 7 = ventanas de Monitoreo de grupo, tp 8 = `shieldMenu`), `groupMonitorData` ({id,uId,tp:7,sp:"<json>"}), `mapConfig` ({mapType:17,jingDu:-9939880,weiDu:32386271,level:6,...}; coordenadas x1e6), `userServerIp` ("dvr.bronto-byte.com"), `userServerPort` (6603), `userServerInfo`/`storageServerInfo` (objetos servidor: id,name,idno,type,lanip,deviceIp,clientIp,...), `isVehicleLogin`, `defaultPassword` ("000000"), `enableCloudScreen`, y ~70 banderas `enable*`/`isEnable*` (809, 905, Safety, TireByte, BaFang, HuaMing, Vietnam, etc.) que alimentan `myUserRole`.

## 5. Menu dinamico (`getNavPage`, `index-left-nav`, `page-info`, `head-menu-config`, `customMenuGroupHandler`)

### 5.1 Formato
`pages` = `AES-ECB(JSON)`; JSON = lista de modulos `{privi, url, name, id, subPrivi[] | listSubPrivi[]}`; hijo `{name, id, lang(clave i18n), title, url}`; hojas con `url:""` abren inline (`group_monitor`, `multi_track`). Captura real (admin, usuario COPETRAN): 14 nodos principales (ver `docs/analisis/00-menu-servidor.txt`, arbol completo con `privi=`):
`safeDashboard(24)`, `weizhi(25)`, `group_monitor(31)`, `safety_monitor(28)`, `playback(26)`, `multi_track(32)`, `safety(27, 7 sub)`, `dirtTruck(55, 9)`, `wisdomCar(60, 23)`, `tongji(2, 20)`, `yunying(3, 18 en listSubPrivi)`, `guize(5)`, `waybill(20, 9)`, `server(6)`.
- `guize` y `server` llegan SIN hijos desde el servidor: el hijo lo construye el cliente (`js/nav-data/nav-rule.js`, `nav-server.js`) con condiciones por rol: Reglas = Mantenimiento de reglas, Asignar mantenimiento, Gestion de reglas de vehiculos (si `ruleShow.dataValue != -2`); AutoUpgradeSuBiao, paramTask, paramTaskLog, remoteUpgradeTask/Log, manageOmTasksRule (v8), InspectMaintain/AutoUpgrade (admin), CheckPostRules (ciudad). Servidor = serverManagement, parameterConfigManagement, applicationConfigManagement, functionConfigManagement, reportConfigManagement, safetyEvaluationConfigManagement, alarmManagement, mapConfigManagement, activeSafeManagement (requiere `enableSafety`), ruleCustomizeConfig, customizeNavigation, regionsManegeConfig/customLangManege/CreateIndexConfig/systemParams/UserAuthorize (solo idioma zh), UserThirdSession, vehicleRestore (solo admin). (Detalle de paginas en docs de Reglas y Servidor.)
- Etiquetas de modulo por `privi` (`getPageDisplay`): 24 "tablero de sabiduria"/`wisdom_kanban` (v9: nube visual), 25 `real_time_monitoring`, 31 `groupMonitor`, 32 `multiTrack`, 34 `vehicleRealTimeDistribution`, 26 `history_back`, 27 `safetyManager`, 28 `safety_monitor`, 29 `safe_education`, 2 `statistical_reports`, 3 `operations_management`, 4 `Internal_management`, 5 `rules_management`, 6 `Server_management`, 55 `dirtTruckManagement`, 60 `wisdomCarManagement`, 99 `dataCenter`, 120 bus escolar, `>=200000` = menu personalizado (usa `title` del servidor).

### 5.2 Filtrado en cliente (vType=v7, caso del clon)
`filterPageMod`: sin `hpage`, se ELIMINAN `dirtTruck` (si vType!=v2), `wisdomCar` (!=v5), `xiaoche/xinxiaoche` (!=v8), `waybill` (!=v0); con `ctype=1` se quita `safety_monitor`; con `clientLogin=1` se aplica `clientExcludeNavName`. Resultado v7: safeDashboard, weizhi(+group_monitor, vehicle_RealTime_Distribution, bajo `weizhi`), playback(+multi_track), safety_monitor, safety, tongji, yunying, guize, server.
`rearrangeNavListNewStyle` (skin 4/5): `group_monitor` y `vehicle_RealTime_Distribution` pasan a ser hijos de `weizhi` ("Monitoreo en tiempo real" > Monitoreo en tiempo real / Monitoreo de grupo / Distribucion en tiempo real de vehiculos) y `multi_track` hijo de `playback`; si solo queda 1 modulo raiz se sube su submenu a primer nivel. `shieldMenu` (CSV; real "1,1,vehicle_RealTime_Distribution") oculta nombres de menu; si el menu inicial esta oculto abre la primera pestana.
Si la lista queda vacia: toast `user_error` y logout a los 1,5 s.
Modo `customMenuGroup` (`json.customMenuGroup` = CSV de `name`): `CustomMenuGroupHandler.filterNavV2` deja solo los nombres listados.
Subsistemas `home.html`/`page-info.js`: v2/v5 tienen menus de "tarjetas" (`HomePage.mainMenuV2/V5`) con parametros `hpage`/`sname`/`excludeSName` para filtrar submenus (no aplica a v7).

### 5.3 Seleccion de pagina inicial
Orden: `pageclik` de URL; si vacio, cookie `PageMonitor` (ultima vista); si no existe en el menu, primera entrada. Fuerza `weizhi`/`shipin`/`xianlu` cuando esta por defecto y no es clientLogin. Cookie `gpswebCurrentPage` guarda la actual. Al cambiar de pestana: cookie `PageMonitor` (365 d).
Carga de paneles (`getMainPane`): modulos propios inline (`IndexPage.navKeys`), iframes a `url` (`.html?1=1`; `safeDashboard/dataDashboard` anade `&jession=<JSESSIONID>`), `playback` e iframe; el resto usa panel izquierdo (iframe con `url`) + derecho; `guiji/luxiang/multimap/mobileMonitor` abren ventana aparte via `openMyPage` (reutiliza ventana existente por nombre). Menus personalizados `privi>=200000`: `customNavMap[name]` {`menuType`,`menuShowLocation`,`menuOpenType`}: tipo 0 con ubicacion 1/2 abre `window.open(url)` (nueva ventana/pestana); resto carga en iframe.
Reglas de permiso en `userRole.isPermit(id)` = id presente en `privilege` (split por `,`). Bitmasks: `enableParam` (`isEnableRole(n)`, soporta >31 bits partiendo en dos), `alarmParam` (`isHaveRole(n)`: bit0 gafas de sol, bit1, bit2 seguridad independiente, bit3 plataforma gobierno). Ejemplos: pantalla sabiduria `isPermit(19)&&role(23)`, nube seguridad `isPermit(20)&&role(24)`, recordatorio vencimiento `isPermit(310)`, cambio de clave `!allowPassword`.

### 5.4 `cloudPages` (bitmask real 30719 = bits 0-9,11-14)
0 pantalla sabiduria (`zh-screen/zh-screen-3.html`), 1 nube seguridad (`SafeDashboardManagement/safeBigScreen.html`), 2 taxi (v5: `TaxiOperationDataAnalysis/index.html`), 3 supervision (v3: `zh-screen/supervision-screen.html`), 4 muck (v2: `wisdomCarManagement/muck-screen.html`), 5 direction (v2), 6 operacion (`bigScreen/operateScreen/operateScreen.html`), 7 pantalla de seguridad (`bigScreen/safeScreen/safeScreenNew.html`), 8 muckNew (v2), 9 operateNew (`operateScreenNew.html`), 10 seguridad 3D (`bigScreen/safeScreen/safeScreen.html`), 11 epidemia (`zh-screen/epidemic/epidemic-screen.html`), 12 taxi operation, 13 taxi revenue (`bigScreen/taxiAndRideHailingScreen/*Screen.html`), 14 combinacion (`bigScreen/combinationLargeScreen/index.html`). Todas con `?userSession=<JSESSIONID>&lang=`.

## 6. Avisos / notificaciones
- Fuente: `loadIndexCommData.notices[]` en el arranque (muestra un modal del primer no leido si hay) y `GET StandardAnnouncementNoticeAction_loadAll.action` al pulsar el sobre o al llegar websocket 18. **Real**: `{"result":0,"infos":[]}`.
- Item: `{id,title,content(HTML),create_time,showType(1=siempre mostrar),noticeScope(1=incluye empresa),companyName}`.
- Lectura: LS `notice-<userId>-<id>=1`; se marca leido si `showType!=1` y (leido o con mas de 10 dias). Globo = no leidos (tope 9). Lista: titulo + `(empresa)` + fecha `timestampToTime`, negrita si no leido. Detalle: encabezado "Aviso de anuncio", titulo, contenido (`strToHtml`), botones Anterior/Leer/Todo leido/Siguiente (ciclicos). Titulo escapado con `htmlEscape`; contenido se inyecta como HTML.
- Otros avisos del shell (toasts/popup): expiracion de cuenta (`account_expiry_tips` "Your account will expire in d% days (s%)", horas si <1 dia, solo si <=16 dias), expiracion de clave (popup `passwordModifyTime` con boton "Cambiar Contrasena"), certificado HTTPS (5 s), usuario desconectado (capa `offlineTips`/`userOfflineTips` con cuenta atras de 9 s y logout automatico a los 10 s, tras websocket 22), expiracion de vehiculo (Recordatorio de vencimiento, ver sec. 4.3).

## 7. Centro de descargas
Boton de cabecera (descargas) abre dialogo 975x720 (maximizable) `OperationManagement/XzCenter/AllXzCenter.html?page=down`.
- UI: busqueda por `fileName` (`lang.fileName`), botones **Descarga por lotes** (`Batch_download`), **Eliminacion por lotes** (`batch_deletion`), Cerrar; tabla con checkbox y columnas: Operador (icono descarga), Indice, Nombre de archivo (475), Tipo de archivo (`fileTypeStr`), Finalizado (`ifFinishStr`), Anormal (`ifAbnormalStr`), Hora de creacion (`createTime`).
- Endpoints: `POST /xz_center/dllist` (flexigrid; respuesta `{message:'1', data:<AES>}` => `infos = JSON.parse(decrypt(data))`; la prueba GET devolvio 405: es POST), `POST /xz_center/batchDelete` (`ids=1,2,3`), `POST /xz_center/downloadAllZip` (`ids`) -> `{data:"/upload/..zip"}` y `location.href = origin+data`.
- Descarga individual: icono habilitado solo si `ifFinish==1 && ifAbnormal==0`; URL = `fileUrl` (prefijo `/report/` si `ifRpt`); nombre sugerido = parte antes del ultimo `_` + extension. Archivos pdf se bajan como blob.
- Tiempo real: websocket codigo 30 (descarga completada): si el dialogo esta abierto recarga la tabla; si no, toast "descargando" y descarga automatica de `data` (si contiene `/upload/XzCenter`). Punto rojo `#download-remind` (`showRedRound`).
- Permisos: acciones de exportacion en reportes encolan trabajos aqui (otras pantallas).
`downloadPage.html` (publica, para QR del login): llama `StandardLoginAction_download.action`; segun user-agent redirige a `androidGoogle|androidBaidu` (`../<url>`) o `clientIos` (URL absoluta); en WeChat+Android muestra overlay `images/live_weixin.png` (abrir en navegador).

## 8. Websocket de la plataforma (`/js/webSocket/webSocket.js`)
- `ReconnectingWebSocket(ws|wss://<host>/ws/webSocket/<page|index>/<userId>)`; no se abre si `ctype==1||clientLogin==1`.
- Al abrir envia `{"code":1,"userId":<n>,"session":"<JSESSIONID>"}`; heartbeat `{"code":-1}` 60 s despues de cada mensaje.
- Mensajes `json.code` (servidor->cliente): 2 rol cambiado (logout 5 s), 3 renombres, 5 cuenta modificada (logout), 6 cuenta deshabilitada (logout), 7 `alarmParam`, 8 `enable808CheckVesion`, 10 vehiculo borrado (`refreshVehicle('delete')`), 11 nuevo miembro equipo (refrescar vehiculos), 14 estilo, 15 `enableParam`, 16 recargar usuarios, 17 permiso alta/baja vehiculos, 18 nuevo aviso, 19 `mapShield`, 20 login por matricula offline, 21 autorizacion de vehiculos cambio (alerta + `location.reload`), 22 despachador offline (`tipUserOffline`), 23 empresa eliminada (logout), 24 funciones de empresa (alerta + reload), 25 entrega de turno, 26/27 refrescar rostros/matriculas (policia), 28 parametro de servidor (`IndexGlobalData.systemParams`), 29 Help Center cuenta modificada, 30 descarga completada. Textos ES: `roleUpdated` "Los permisos de usuario han cambiado y se cerraran!", `updateUserInfo`+`exitSoon`, `userCompanyDeleted`, `Vehicle_authorization_change`, `function_change`.

## 9. Tiempo real y polling del shell
| Que | Intervalo | Detalle |
|---|---|---|
| Estado de vehiculos | 10 s en `weizhi` (20 s en otras pestanas; configurable por LS `RefreshInterval` s) | `POST StandardPositionAction_statusEx.action?toMap=&vType=&[loadAll=1]` cuerpo `json={"devIdnos":"id1,id2"}`; carga inicial `devIdnos:'*'&loadAll=1`; refresco total cada 5 min; si hay >200 dispositivos en linea se rota en lotes de 200 (mapa + seleccionados + visibles en arbol). Respuesta `status[]` (por dispositivo: `id, ol(en linea), gt(hora GPS), lng/lat/mlng/mlat, sp(velocidad), s1-s4 (bits), ls, ps, ust(uso)...`) + `zsyVehicleStatus/Task` en Petrochina. |
| GPS puro | 60 s | `POST /StandardPositionAction_refreshGpsStatus.action?convert=1&toMap=` `json={"devIdnos":"online1,..."}`; ademas al seleccionar vehiculo. |
| Alarmas | 10 s (LS/cookie `AlarmRefInterval` s) | **Al user-server, no a la web**: `POST <protocolo>//<userServerIp>:<port>/66/11` (https: puerto `HttpsMapHttpPort[port]` o `'1'+port`; real `dvr.bronto-byte.com:6603`); cuerpo `JSON.stringify({jsession:"<JSESSIONID>!",ACCOUNT:<user.act>,toMap,DevIDNO:[...ids...,"@@NOTIFY_EVENT@@"]})`. Respuesta `{result:0, more, alarmlist:[{guid,type,stType,info,p4,DevIDNO,time,img,...}]}`; `more>0` => repite sin esperar; respuesta nula => detiene y reintenta a los 30 s. Filtros: `ignoreAlarm` (type 143), v9 (types 18, 68), vehiculos silenciados, `protocol_`/`protocolValue` (seguridad activa permitida), `aiAlarmShield`; no se cachean 17/67/127 ni `type 113` con info 21,28,29,44,72. Cache `alarmStorage` (LS). Contadores de seguridad activa (`safety-bar-num`, tope 99). Tipos de alerta destacada: 686,646-649,696-698,664; mensajes 638,688; lista negra 530-537. |
| Usuarios/vehiculos | 10 s | `flashCompanyTeamsAndVehicle`: recarga solo si flags `isChangedVehiGroup/isChangedVehicle`. |
| Sesion | 120 s keep-alive, 3 s `checkLoginStatus`, 5 s control de `loginOut` | ver 0.1. |
| Websocket | continuo | sec. 8. |
| Visibilidad | `pageIsVisible` por `visibilitychange` | usado por modulos para pausar. |

## 10. Cambio de contrasena y telefono (dialogos)
### 10.1 `OperationManagement/user_mpwd.html?id=<userId>&isEditAccount=1` (500x220)
Campos: `oldPwd` ("Contrasena anterior"), `pwd1` ("Nueva Contrasena"), `pwd2` ("Confirmar Contrasena"), todos maxlength 16, `autocomplete off`, limpian caracteres especiales/espacios; asterisco rojo de error por campo; boton **Guardar** (`save`). Si LS `isSimplePassword==1` aparece aviso `password_is_simple` 3 s y boton "No More Reminders" (`no_more_reminders`).
Validaciones: vacio `monitor_passwordNotEmpty`; `pwd2 != pwd1` => `msg_password_not_same`; con `enableStrongPassword==1` o (admin + isEditAccount): regex `^(?=.*\d)(?=.*[A-Z])(?=.*[a-z])(?=.*[^a-zA-Z]).{8,16}$` => `passwordcheck`; si no, longitud 4-16 (`passwordLimit`). `super=1` oculta `oldPwd` (admin cambia a otro).
Envio: `POST StandardLoginAction_changePassword.action?super=<0|1>&id=<userId>&encryptPwd=<md5(nueva)>&type=<vehi|dev|undefined>&oldPwd=<md5(anterior)>` (minusculas si `ignoreLetterCase`). Exito => `doPasswordSuc`: cierra, toast `saveok`, LS `isSimplePassword=0`. Errores: `result 82` "La contrasena es incorrecta", otros por tabla.
Help Center: `GET /HelpCenter/changePasswordEx?id=&password=<md5>&super=&oldPwd=<md5>`.
Con `enableChangePasswordToSmsVerification==1` primero se pide verificar telefono (10.2) y solo luego abre el dialogo; sin telefono => `The_password_can_be_changed_after_binding_the_mobile_phone_number`.
Clave simple tras login (`isSimplePassword==1`, `allowPassword` permite): dialogo forzado hasta cambiar (cierra => `isSimplePassword=0` y recuerda "no mas avisos" en LS `<account>`); si no tiene permiso => `need_edit_authority`; si SMS activo y sin telefono => `need_bind_phone`.
### 10.2 `Verify_mobile_phone_number.html?type=1|2|3&phone=` (435x200)
type 1 verificar para cambiar clave, 2 verificar telefono viejo antes de cambiar, 3 vincular/cambiar a nuevo (`New_phone_number`). Boton "Enviar el codigo de verificacion"/"Reenviar" con cuenta atras de 60 s (`Frequent_operations` si se repite pronto). Endpoints: `GET StandardLoginAction_verifyMobile.action?phone=` (envia SMS; ESCRITURA), `POST StandardLoginAction_checkVerifyMobileSMSCode.action?code=&phone=` (types 1,2), `POST StandardUserAction_changePhoneNumber.action?code=&phone=` (type 3; la nueva debe diferir de la anterior: `The_new_number_cannot_be_the_same_as_the_old_number`). Exito => `doPhoneVerificationSuc(type)`: 1 abre cambio de clave, 2 abre vincular, 3 toast `modifySuccess`.
Ambas operaciones enmascaran el telefono en `phoneEx` (viene de `getAllAccountEx`).

## 11. Help Center (`helpcenter.html`, `js/helpCenter.js`, `HelpCenter/*`)
**Propósito**: portal de ayuda/videos/documentacion del proveedor (CMSV6/CMSV9) con cuentas propias.
- Entrada: `?noLogin=1` (publico, sin cabecera de usuario ni menus de admin) o con sesion de Help Center (`checkHelpCenterSession`: `POST /808gps/StandardLoginAction_checkHelpCenterSession.action`; falla => login_help). Keep-alive `GET /HelpCenter/keepSessionLive?requestTime=` cada 3 min.
- Cabecera: logo, titulo "CMSV6/CMSV9 " + `Help_Center`, usuario (6 car), menu rapido: **Cambiar Contrasena** (dialogo user_mpwd `helpCenter=1`), **Usuario** (editar cuenta `helpCenterUserInfo.html?type=edit&id=`), **Salir** (`isExit` -> `GET /HelpCenter/logout`).
- Pestanas (iframes): Tutoriales de video (`video_tutorial`, `videoTutorial.html?noLogin&nodeId&videoId`), Documentacion (`Help_document`, `http://faq.cmsv8.com/web/#/3?page_id=275`), "HelpCenter" (`.../#/5?page_id=1084`), Gestion de usuarios (`function_user_management`, solo `helpCenterIsAdmin==0`), y ocultas/secundarias: Backstage, Fabricantes, Clasificacion de productos, Gestion de dispositivos (`HelpCenter/*/*.html` = paginas 404 placeholders en esta instalacion), Configuracion de servidor, Centro de equipos, Centro de descargas (`xzCenter`).
- Usuarios (`helpCenterAllUserInfo`): busqueda `userName`; botones Agregar; columnas Operador, Indice, Cuenta de inicio de sesion, Nombre de usuario, Tipo de usuario, Estado; acciones editar, deshabilitar (`GET /HelpCenter/disable?id=`, `dismiss_disable`), eliminar (`GET /HelpCenter/delUserInfo?id=`). Listado `GET /HelpCenter/loadAllUserInfo?name=&isAdmin=&id=` (paginado, 15/pagina).
- Videos: arbol `GET /HelpCenter/loadAllDirectory`, busqueda `GET /HelpCenter/queryContentTree?content=`, videos de un nodo `GET /HelpCenter/loadCatalogVideosById?nodeId=[&content=]` (6/pagina), detalle `GET /HelpCenter/loadOneVideoInfoById?id=`, borrar `POST /HelpCenter/delCatalogue?id=` y `delVideoInfo?id=` (ESCRITURA; altas/ediciones en `helpCenterVideo.js` via formularios no capturados).
- Websocket codigo 29 cierra sesion si el admin modifica la cuenta.
Notas clon: es un servicio externo de documentacion; para el clon basta con enlaces a documentacion propia. El iframe usa HTTP plano (`http://faq.cmsv8.com`), bloqueado como contenido mixto sobre HTTPS.

## 12. `home.html` + `js/home.js` (solo v2 y v5)
Pantalla de tarjetas de subsistema (cabecera con "usuario, Bienvenido" y "Salir"; 2 filas de tarjetas con color/icono por `HomePage.mainMenuV2/V5` y fila de nube). Redirige a `404.html` si `vType` no es v2/v5. Usa `getNavPage?clientLogin=&vType=` para decidir tarjetas visibles (reglas de privilegio por indice en v5: 601, 602/603/604/640/642/645, 605/606/609/619/632-637/6001, 610, 638) y cada tarjeta abre `index.html?hpage=,<names>,&sname=<x>&vType=`. `cloudPages` bit a bit para fila nube. No aplica a v7: omitir en el clon.

## 13. Componentes compartidos `index/components` y `index/common`
### 13.1 Dialogos de seleccion (`select-dialog`) - base comun
Tabla en dialogo modal (800x530; flexigrid 350 px, paginada) con filtros opcionales: arbol de empresa/flota (`companyTree`), tipo (`vehicleType`: "Todos"+tipos), busqueda de texto; botones **Guardar** (`save`, multi), **Guardar todo** (`selectAllSave`), **Cerrar**, icono seleccionar por fila; seleccion unica por doble clic. Escribe en el `<input>` de la pagina llamante: `#combox-<dom>` (texto: "Todos", `isSelected N`, nombres o empresa) y `#hidden-<dom>` (`*` = todos, o ids CSV). Opciones por rol (`role.*`) anaden parametros booleanos a la URL.
| Dialogo | Endpoint | Columnas (ES) |
|---|---|---|
| Empresa (`select-company-dialog`) | `StandardLoginAction_loadUserCompanys.action` (y `loadCompanyList.action?team=1&own=&companyId=&loadParent=1&shieldLine=true`; `StandardRegulatoryAuthoritiesAction_loadCompanyList` para autoridades) | Indice, Nombre de empresa (`company_name`), Departamento superior (`supDepartment`), Flota (`motorcade`, solo no-policia), Operacion; filtro tipo: Todos / Por empresa (1) / Flota (2) / Linea (3) / Departamento (12); niveles 4 region, 5 produccion, 15 region administrativa. |
| Vehiculo (`select-vehicle-dialog`) | `StandardReportAlarmAction_getUserVehicleListEx.action` (params: `ids`, companyId, vehiType, busqueda, `showNoGps`) | Indice, Nombre, Matricula (`vehiIDNO`), oculta VehiID/plateType, Conductor, Empresa (`belong_company`), Flota, Conductor, Operacion; botones "Todos los vehiculos" y "Sin GPS hoy" (`today_no_gps`, informes de parada). |
| Dispositivo (`select-device-dialog`) | `StandardDeviceAction_loadDevices.action` (params `install`, `onlySafety`, `police`) | Indice, ID dispositivo (`devIDNO`), Serie, Tipo, Empresa, Operacion. No admin => solo instalados. |
| Conductor (`select-driver-dialog`) | `StandardReportAlarmAction_loadDriverList.action` | Indice, Nombre conductor, Empresa, Operacion. |
| Usuario (`select-user-dialog`) | `StandardUserAction_loadUserList.action` (params `normal, dispatch, loadParent, queryMaster, noAdmin, isContainDispatch`) | Indice, Cuenta, Nombre, Empresa, Operacion. |
Formato de respuesta de estos listados: flexigrid `{rows|infos, pagination:{totalRecords,currentPage,...}}` (misma convencion de `$.myajax.jsonGetEx` + `pagination {currentPage,pageRecords}`).
### 13.2 `company-vehicle-tree`
Dialogo 400 px con buscador y arbol zTree empresa > flota > vehiculo (datos de `vehicleManager`, ya en memoria; `limitVehicleIdnos` restringe). Opciones: `isMoreSelect`, `maxSelectVehicleNum` (500: `select_vehicle_max_500`), `isMustSelect` (`selectPoliceFirst`). Botones Guardar/Seleccionar y Cerrar; doble clic en vehiculo confirma. Devuelve nodos `{isVehicle,selfId(idno),...}`.
### 13.3 `index/common`
`gps-to-address.js` geocodificacion con cache (`IndexGlobalData.gpsToAddress`, clave `lat,lng`) usando proveedor segun claves web (Baidu/Google/AutoNavi/Siwei, tipos de `geocoderMapType`) o lote `analysisLocation`; `vehicle-status-refresh.js` (sec. 9); `moduleJs.js` carga perezosa de scripts (forwardService, parseArea, country, echarts 5.3.2, echarts-gl, monitorHWCLine, monitorChemical, monitorLine, y los 3 modulos inline). `location-delay.js`: carga diferida de iframes de video (`../ttxvideo/ttxvideo-h5.html?ttx=1&isVideoPlay=1&reconnect=1`, `...videoPoll=1&cancelVideoClose=1`), linea (`../ttxline/ttxline.html`) y panel `fastAlarmHandle.html` (a los 3 s). `sub-pages-call-event.js` puentea eventos de subpaginas a index (estado refrescado, geocodificacion terminada).

## 14. Idioma, formatos, unidades, zona horaria
- Idioma: `langInitByUrl` (`?lang=zh|en|tw|spanish|arabic|portugues|iw/he`) o `langInitByBrowser` (LS `language`, si no `navigator.language`; mapea es->`es`, pt, fr, ru, ro, vi, hu, bg, tr, th, ar, iw, mn; default `en`). Guarda LS `language`. Carga `/js/lang.js` (zh) o `/js/lang_en.js` + overlay `/js/lang_<x>.js` (el overlay ES deja MUCHAS claves en ingles; el clon debe completar ES). Renombres del servidor (`lstAlarmName`, `lstLangName`) solo aplican a zh/tw/en. `excludeChinese/excludeTaiwan` quitan esos idiomas.
- Unidades: `velocityType` 0 km/h, 1 millas, 2 nauticas: reemplaza dinamicamente el texto "km" en las etiquetas (`loadChangeVelocity`); `getMileageUnit()`; `toFixed` decimales.
- Zona horaria: NO hay manejo explicito. Las horas se muestran/envian tal cual el servidor (cadenas `yyyy-MM-dd HH:mm:ss` locales del servidor) y los rangos por defecto usan la hora del navegador (`dateCurrentTimeString`, `dateCurDateBeginString`). Ejemplo real `ist:"2026-01-29 18:43:53"`, `payBegin:1769662800000` (ms epoch). Clon: fijar TZ del servidor (America/Bogota presumible, no verificado) y no mezclar con hora del navegador.
- Coordenadas: `lng/lat` en grados con 6 decimales; `mapConfig.jingDu/weiDu` x1e6; `toMap` define datum de salida (conversion GCJ02/BD09 en cliente solo dentro de China).
- Skin/tema: cookies `navLayout`(1 arriba/2 izquierda, default 2), `navStyle`(1-5), `style`; temas personalizados por color de tema/fuente (`themeColor`,`themeFontColor`).

## 15. Notas para el clon (resumen)
1. Un unico login (v7) con captcha+base64; reproducir los 20 codigos de `result`.
2. Sesion: cookie de sesion + `jsessionId`/`csrfToken` en cabeceras; keep-alive 2 min; `result 2/111002` = a login.
3. El menu NO es estatico: servidor devuelve estructura cifrada por rol + flags; Reglas/Servidor se definen en cliente. Decidir si el clon calcula el menu con RBAC propio.
4. Estado en vivo: polling `statusEx` 10 s + alarmas a user-server `/66/11` + websocket `/ws/webSocket`. Ningun SSE. Debe soportar >900 dispositivos (rotacion 200).
5. Preferencias de usuario via `/user/system/param/*` y `saveUserConfigMenu`.
6. Todo el cifrado AES-ECB con clave fija es ofuscacion, no seguridad.

## Huecos/riesgos
- No se hizo login web (POST) por regla: las formas de `getUserVehicleExForIndex`, `loadCompanyList` (con sesion), `loadUserVehicleList`, `statusEx`, `refreshGpsStatus`, `getAllAccountEx` (descifrado), `findUserAccount`, `changePassword` y `checkVerifyMobileSMSCode` se infieren del codigo; solo `information`, `getNavPage`, `loadIndexCommData` (capturas previas), `download`, `findbannerByPos`, `queryAllParamsList`, `user/system/param/list`, `queryUserViewDriver`, `loadAll` avisos, `keepSessionLive` (con sesion API) estan verificados en vivo. Las acciones `StandardLoginAction_*` web respondieron `111002` con la sesion de la API (`StandardApiAction_login`), es decir son sesiones distintas.
- `StandardLoginAction_queryAllAreaEx.action` (distribucion en vivo) devuelve ~145 MB (poligonos de regiones chinas): prohibitivo; se uso solo para medir tamano.
- `POST /xz_center/dllist` (405 en GET) y el resto de `/xz_center/*`: forma de fila inferida del cliente.
- Archivos no espejados: `login_v9*.html`, `login_<vType>.html`, `function.html`, `welcome.html`; `HelpCenter/*` devuelve 404 en varias pestanas; `helpCenterUserInfo.html` y formularios de video no se capturaron.
- Textos ES: `lang_es.js` es overlay parcial sobre ingles; varias etiquetas citadas aparecen en ingles reales (marcado en el texto).
- Zona horaria del servidor no determinable desde el frontend.
- Detalle de `userRole` (88 privilegios `isPermit`) no se enumera aqui: ver `00-menu-servidor.txt` para `privi=` por entrada.
