# 21 · CMSV6 `OperationManagement` (menú «Operación / Configuración», privi 3)

Análisis de solo lectura para clonar el módulo con UI nueva. Sin datos reales: plazas, nombres, IDs y credenciales anonimizados u omitidos.

**Fuentes**: `.analysis/mirror/808gps/OperationManagement` (listados + shell), `.analysis/lang_es.js`/`lang_en.js` (etiquetas; `(en)` = sin traducción es), `docs/analisis/00-menu-servidor.txt`. Los **diálogos de alta/edición** (`VehicleInfoNew.html`, `UserInfoNew`, `RoleInfo`, etc., ~60 html + ~50 js) **no estaban en el espejo**: se bajaron con GET estático de los html/js públicos del servidor a un directorio temporal (no versionado). Campos de respuesta confirmados con GET/POST de **solo listado/consulta** (1 página, sin imprimir datos). Nada de altas/ediciones/borrados ejecutado.
**Leyenda**: `CHINA-ESPECÍFICO` = propio de China (JT808/809, taxi, escombros, certificados chinos). `PRIORIDAD ALTA/MEDIA/BAJA` = para producto fuera de China. `[inferido]` = deducido del código, no probado en vivo.

---

## 0. Convenciones transversales del módulo

| Tema | Detalle |
|---|---|
| Shell | `OperationManagement.html` + `js/OperationManagement.js`: GET `StandardLoginAction_getOperationPage.action[?vType=]` → `{result, pages}`. **`pages` va cifrado AES-ECB (clave `ttx123456Aes1234`, Base64)**; descifrado = array `{name, lang, url, privi:null, title}`. Cuenta admin ve 19 pestañas (ver §1). Si hay «grupo de menú personalizado» activo, `CustomMenuGroupHandler.filterPageByOpera` filtra pestañas. Título = `page.title` o `lang[page.lang]`. Primera pestaña se carga por defecto; `showPageSubName` abre una concreta. |
| Listados (flexigrid) | Petición **POST** `application/x-www-form-urlencoded`: `page`, `rp`, `query`, `qtype`, `pagin` (JSON urlenc. `{currentPage,pageRecords}`) + params propios de cada pantalla. En vivo también responde a GET. `rp` por defecto 15 (50 en Empresas y vehículos de grupos). |
| Respuesta de listado | `{result:0, pagination:{currentPage,totalPages,pageRecords,totalRecords,startRecord,endRecord,nextPage,previousPage,hasNextPage,hasPreviousPage,primaryKey,sortParams,pagin,rp,query,qtype,page,directQuery}, infos:[...]}`. Endpoints nuevos (no `.action`) usan sobre `{result,message,data,pagination,infos,key,resMap}`. `result` ≠ 0 = error (mensaje por código en cliente). |
| Escrituras | `jsonPost(action,obj)` = POST form con **un solo campo `json=<JSON.stringify(obj)>`**. `myajax.post` = campos form. `postBody` = body JSON crudo (endpoints nuevos `/custom/menu`, `/common/use/function`). Cabecera de respuesta `csrfToken` se guarda y reenvía. |
| Escrituras por GET | Todos los **borrados** y varias acciones (`deleteX.action?id=`, `batchModifyInspect`, `exitLogon`, `saveUserPermit`…) son **GET con efecto** → en el clon: DELETE/POST + CSRF. |
| Exportación | `FlexPanelUtil.submitFormByParams(url, params)`: form POST oculto (añade `jsession` al body) → descarga. `exportType`: 1 Excel, 2 CSV, 3 PDF (solo Usuarios ofrece los tres). `headerInfo` = JSON `[{title, filed}]` de columnas visibles. Si trae `xzOrPage` va al «centro de descargas». Exportación **personalizada** (vehículos/dispositivos): diálogo de columnas → `colSelect=1`, `colStr`, `headerInfo`. |
| Importación | Diálogo con `<input type=file accept="*.xls">` → multipart a `*_importExcel.action`; plantilla = POST `*_excel.action?type=import`. Resultado `{result, totalNum, successNum, errMessage:{fila:{campo:claveError}}, headErr, vehicleAreaError, lstErrors, …}`. Códigos: 0 ok, 85 error de parseo (claves `*Error` por fila), 13/213003 excede capacidad, 83100/831001 máx. vehículos autorizados, 83101-83106 topes por empresa/jerarquía, 83109 `maxVehicleNumErrorCode10`. |
| Imágenes | WebUploader: `gif,jpg,jpeg,bmp,png`, ≤10 MB/archivo; `WebuploaderAction_uploadFileByTypegd.action?uploadType=<tipo>` y `…ajaxAttachUploadDriverRg.action`; limpieza `WebuploaderAction_clearUselessPicturesEx.action` (POST `urls`,`key=hash(urls)`). Respuesta `{result:0|104(demasiado frecuente), image/url}`. |
| Contraseñas | **MD5 hex en cliente** (`hex_md5`) → `encryptPwd`. Política: 4–16 caracteres; si `isCheck==1`: `^(?=.*\d)(?=.*[A-Z])(?=.*[a-z])(?=.*[^a-zA-Z]).{8,16}$`. Clave por defecto `000000` (`parent.defaultPassword`). `changePassword` manda el MD5 **en la query string**. `isIgnoreLetterCase` → minúsculas antes de hashear. |
| Fechas | Fechas vacías se guardan como `1970-01-01`; respuestas devuelven `1969-12-31` como «sin fecha» (ver MaturityInfo). Textos de estado de `loadVehicleMaturitys` vienen **localizados en chino** desde el servidor. |
| Tabla personalizable | `/table_custom_filed/findByUserId` (POST) y `/table_custom_filed/merge` (POST `{customField:"colA,colB"}` = columnas **ocultas**) guardan columnas visibles del listado de vehículos por usuario. |
| Modelo de permisos cliente | `userRole`: `isAdmin()`, `isMaster()` (cuenta maestra de empresa), `isNormal()`, `privileges` CSV (`isPermit(id)`), `vehiAddDel` bitmask (`hasVehiAddDelAuth(n)`: bit0 alta, bit1 baja, bit2 carga/cargo-add), banderas de cliente/plataforma (`isVehiLogin`, `isPolice`, `isChemicals`, `isShanghaiBaitengfa`=customerId 9, `isXinTianDi`, `isZSYRoadList`, `isEnableInstallProve`, `isEnableWuxiInstallation`, `isOpenRegion`, `isGov`, `isVehiInternet`). Cookies que alteran comportamiento: `enableCustomAccountEditVehicle`, `enableDriverInforDesensitization`. |
| Funciones→privi usadas en el módulo | `isHasVehiModify` = 48 ∨ 140 · `isUserManageSupport` = 33 · `isRoleManageSupport` = 32 ∨ 133 · `isCompanyManageSupport` = 31 · `isImportantEditSupport` = 644 · `isCargoAddSupport` = 643 ∧ bit2 · `isServiceExpirationDateEditSupport` = 646 · `isExpirationReminder` = 310 ∧ `enableOperationMaturity` · `isEnablePreviewChannel` = rol 32 |
| Niveles de empresa (`level`) | 1 empresa · 2 flota/equipo · 3 `[inferido]` sub-empresa (se trata como empresa en Grupos) · 4 `[inferido]` raíz/otra · 12 departamento (policía) · 15 región administrativa (V9). Selectores de empresa usan `level 1,4,15` (+2,3 en Vehículos). En vivo (cuenta admin): `loadCompanyList` devuelve `{id(str), name, parentId, level, companyId, actName, organizationCode, vehiAddDel, quasiTransport}`. |

### Selectores comunes (valores)
- **Estado de vehículo** `stu`: 0 Normal · 1 Reparar · 2 Inhabilitar · 3 Atrasos (filtro además: 4 Todos, 5 En línea, 6 Fuera de línea).
- **Color de placa** `ptp`: 1 azul, 2 amarilla, 3 negra, 4 blanca, 5 verde, 93 amarillo-verde, 224 amarillo-verde+FJ, 225 verde-blanca+FJ, 91 amarillo agrícola, 92 verde agro, 94 verde gradual, 0 no, 9 otro (CHINA-ESPECÍFICO en su mayoría).
- **Tipo de vehículo** `vehicleType`: 0 no · 1 mercancías peligrosas · 2 pasaje ordinario · 3 pasaje rural · 14 línea · 12 turístico · 13 ciudad · 20 pasaje pequeño · 4 taxi · 18 ride-hailing · 5 carga · 6 muck truck · 7 saneamiento · 8 hormigonera · 9 excavadora · 11 construcción · 15 bus · 16 privado · 17 escolar · 19 barco · 21 pasaje personalizado · 10 minion.
- **Tipo de terminal** `devType`: 5 posicionamiento · 7 video · -7 «defensa principal» (se guarda `devType=7`+`ifMainDefense=1`) · 8 handheld/exporter · (policía: 9 enforcement, 10 despacho, 11 PTT).
- **Industria de empresa** `industryType`: 1 logística, 2 alquiler, 10 peligrosos, 11 pasajeros, 12 bus, 13 ride-hailing, 3 pasajeros, 4 taxi, 5 hormigón, 6 especial, 9 carbón, 8 taller, 7 maquinaria, 0 otras.
- **Tipo de cuenta** `dis`: 0 usuario promedio · 1 despachador (solo `isPolice`). **Estado de usuario** `stu`: 0 Inhabilitar · 1 Usar · 2 Borrar. `at`=1 → cuenta maestra.
- **Canal de vista previa del rol** `chn`: 0 todos · 1 CH1 · 2 CH1/CH2 · … · N canales (solo con permiso rol 32).

---

## 1. Mapa de pantallas (pestañas de la cuenta admin) y prioridad

| # | Pestaña (`name` / lang) | URL | Priv. árbol rol | Prioridad |
|---|---|---|---|---|
| 1 | AllVehicleInfo · Vehículo | `AllVehicleInfo.html` | 36 consulta, 47 alta, 48 modif., 49 baja, 643 carga, 644 import/modif. lote | **ALTA** |
| 2 | VehicleTeamZtree · Grupo | `VehicleTeam_ztree.html` | 38 | **ALTA** |
| 3 | AllDriverInfo · Conductores | `AllDriverInfo.html` | 37 | **ALTA** |
| 4 | AllUserInfo · Usuario | `AllUserInfo.html` | 33 | **ALTA** |
| 5 | AllRoleInfo · Rol | `AllRoleInfo.html` | 32 (133) | **ALTA** |
| 6 | AllCompanyInfo · Empresa | `AllCompanyInfo.html` | 31 | **ALTA** |
| 7 | AllRegionInfoV9 · Región | `region/AllRegionInfoV9.html` | 42 | BAJA (CHINA-ESPECÍFICO: división administrativa china) |
| 8 | AllDeviceInfo · Dispositivo | `AllDeviceInfo.html` | 35 | **ALTA** |
| 9 | AllSIMInfo · Tarjeta SIM | `AllSIMInfo.html` | 34 | **ALTA** |
| 10 | AllDrivingCertificate · Licencia de circulación | `AllDrivingCertificate.html` | 319 | MEDIA (concepto = tarjeta de circulación; campos CHINA) |
| 11 | AllTransportCertificate · Certificado de transporte | `AllTransportCertificate.html` | 318 | BAJA (CHINA-ESPECÍFICO: «运输证») |
| 12 | AllSafeInfo · Aseguradora | `AllSafeInfo.html` | 39 | **ALTA** |
| 13 | AllVehicleRepair · Mantenimiento (reparaciones) | `AllVehicleRepair.html` | 321 | MEDIA |
| 14 | AllUpkeepInfo · Mantenimiento programado | `UpkeepManage/AllUpkeepInfo.html` | 888 | **ALTA** |
| 15 | MaturityInfo · Vencimientos | `MaturityInfo.html` | 310 (+646) | **ALTA** |
| 16 | AnnouncementNotice · Anuncios | `AnnouncementNotice.html` | 903 | MEDIA |
| 17 | BannerManagement · Banners | `BannerManagement.html` | sin privi en árbol (solo admin `[inferido]`) | BAJA |
| 18 | customMenuGroup · Grupo de menú personalizado | `customMenuGroup/AllMenuGroup.html` | sin privi en árbol `[inferido]` admin | MEDIA |
| 19 | commonUseFunction · Funciones comunes | `commonUseFunction/AllFunction.html` | 909 | MEDIA |
| — | RegulatoryAuthorities · Autoridades reguladoras | `RegulatoryAuthorities.html?rtype=2&objectType=1` (vive en menú DirtTruck, mismo directorio) | 558/562 `[inferido]` | BAJA (CHINA-ESPECÍFICO escombros) |
| — | upgradeInfo / upgradeInfo_suBiao | `upgradeInfo*.html` (se abren desde RulesManagement/AutoUpgrade) | 684/685 | MEDIA (OTA) / suBiao BAJA |
| — | handOver (forward/handOver) | `handOver/**` sin entrada de menú | — | BAJA |
| — | Diálogos auxiliares | Status, SelectInfo, user_mpwd, SetLogoInfo, SetCompanyLogoInfo, EditVehicleCompany, VehicleInstall*, *Import, *ExportCol, *Copy | — | ver cada sección |

---

## 2. Vehículos (`AllVehicleInfo`) — PRIORIDAD ALTA

**Propósito**: CRUD de vehículos con 1–2 dispositivos asociados, ficha técnica/comercial/documentos, importación/exportación masiva.

**Filtros**: combo Estado (`status`: 4 Todos, 0 Normal, 5 En línea, 6 Fuera de línea, 1 Reparar, 2 Inhabilitar, 3 Atrasos) · fecha instalación desde/hasta (`startTime`/`endTime`, `yyyy-MM-dd`, máx. hoy; se envía con `00:00:00`/`23:59:59`; error si inicio>fin) · árbol de empresa (`companyId`) · tipo de coincidencia `types` (0 Todos, 1 Placa, 2 ID dispositivo, 3 Empresa, 4 Marca, 5 Modelo, 6 Líneas, 7 Conductor, 8 Tipo vehículo, 9 SIM, 10 Flota, 11 Bastidor, 12 Motor) · búsqueda libre `name` (`qtype=devIdno` convierte vía `gpsGetVehicleIdno`) · botón «Todos los vehículos».

**Columnas** (etiqueta es → campo): Operador (acciones) · Índice · Placa → `vid` · No. SIM → `devList[].simInfo` · Tipo de vehículo → `vehicleType` · Modelo → `vehicleModel` · Color de placa → `ptp` · ID dispositivo → `devList[].name` (enlace a ficha de dispositivo) · Serie → `devList[].serialID` · Última hora en línea → `tm` · Fecha instalación → `itm` · Fin de servicio → `stm` · Estado de uso → `stu`+`ol` (online) · Empresa → `com` (si flota: nombre de empresa padre) · Flota → `com.name` si `level==2` · Conductor → `dn` · Área → `area` · Rubro → `introduction` · Licencia de negocio → `code` · NuclearAuthority → `nuclearAuthority` · Rep. legal/teléfono/dirección → `legal`,`legalPhone`,`legalAddress` · Líneas → `lp` · Color vehículo → `cor` · Agente → `agent` · Bastidor → `frameNum` · Motor → `engineNum` · Abreviación → `abbr` · Actualizado → `utm`. Checkbox de fila, paginador, selector de columnas visibles (persistente por usuario, ver §0).
Campos extra de la respuesta no mostrados: `id, btm, itmDate, describe, chnName, speedLimit, dateProduct, datePurchase, brand, online, userName…`.

**Acciones / diálogos**
| Acción | Diálogo / efecto |
|---|---|
| Agregar | `VehicleInfoNew.html?type=add` (975×620) — formulario completo (abajo). `&cargoVehicle=1` = alta de carga. |
| Agregación breve | `VehicleInfoQuickNew.html?type=add` (500×620): alta rápida **en lote por rango de ID de dispositivo** (ver abajo). |
| Ver / Editar | `VehicleInfoNew.html?id=&type=` / `type=edit` |
| Copiar | `VehicleInfoCopy.html?id=&type=copy&vehicleIdno=`: elige qué bloques (dispositivos/canales/IO/sensores/documentos/menú personalizado/…) copiar a otros vehículos → POST `StandardCopyAction_copyVehicle.action?id&isSelectedModule&isCopyPass&selCompanyId&vehicleType`. Falla por vehículo si nº de dispositivos distinto o nº de registro de dispositivo no coincide. «Seleccione al menos un contenido». |
| Cambiar contraseña de vehículo | `user_mpwd.html?super=1&id=&type=vehi` (solo admin/master con `isChangePsw`). |
| Autorización de usuario | `SelectInfo.html?type=giveVehiclePermit&id=<placa>&singleSelect=false&isFilterVehicleAccount=true` (800×530): lista de usuarios con/ sin permiso sobre el vehículo. |
| Borrar | Diálogo SI/NO/Cancelar: **SI** = `deldev=1` (borra también dispositivos), **NO** = `deldev=2` (conserva dispositivos). |
| Borrar lote | igual con `deleteVehicles.action?ids=<csv>&deldev=`; exige selección. |
| MOD Empresa | `EditVehicleCompany.html?vehiIds=` (300×530): árbol de empresa destino → GET `StandardVehicleAction_exitVehiCompany.action?vehiIds=` + body `{company:{id}}`; no permite regiones («No seleccione una región administrativa»). |
| IMP Excel | `VehicleImport.html`: descargar plantilla (`StandardVehicleAction_excel.action?type=import`), subir `StandardVehicleAction_importExcel2.action` (ajaxForm). Tabla de claves de error por fila (ver lista de claves `*Error` en §0 y abajo). |
| Importar y modificar por lotes | `VehicleCustomImport.html`: plantilla `…excel.action?type=customimport`, sube a `StandardVehicleAction_customImportExcel.action`; la cabecera de la plantilla no se puede modificar (`headErr`). |
| Exportación personalizada | `VehicleExportCol.html` (86 columnas elegibles agrupadas en: Información básica, Info dispositivo, Documentos, Parámetros técnicos, Transporte operativo, Registro de compra; `name` snake_case p.ej. `plate_number`, `report_plate_color`, `belong_company`, `vehicle_device1_devIDNO`, `channelCount`…) → POST `StandardVehicleAction_easyExcel.action` con `colSelect=1,colStr,exportType=1,headerInfo`. |
| Certificado de instalación / Wuxi | CHINA-ESPECÍFICO: `vehicleInstallProve/*`, `vehicleInstall/*`, `/vehicle_install_prove/getInstallProveInfo`, `/vehicle_install_prove/push|batchPush`, `/vehicleInstall/vehicleUnbinding`, `StandardVehicleAction_refreshVehicleInfoInfo`. Hay un **token fijo hardcodeado en el JS** (no reproducido). |
| Asignar personal | solo `isXinTianDi` (cliente concreto) `xtdManagement/SelectInfo.html`. |

**Formulario `VehicleInfoNew` (add/edit/view)** — paneles; `*` = obligatorio (validación cliente en `checkVehiParam`)
- **Información básica**: `vehiIDNO` Placa * (20 car.; sin espacios; ≤31 **bytes** contando 3 por carácter no ASCII; se limpia con `cleanSpelChar`) · `plateType` Color de placa * · `vehiColor` (10) · `frameNumber` Bastidor (20; obligatorio solo clientes HuanQi `isEnableHuanQi`) · `company` Empresa * (árbol; no regiones) · `driver` Conductor(es) (selector `DriverSelector.html`, requiere empresa; principal + lista → `driver`, `driverIds`, `driverjobNums`) · `agent` (20; obligatorio HuanQi) · `operatorCompanyId` Operador (solo `enablePlatformManage`) · `abbr` (32) · `payBegin` Inicio de servicio * · `payEnd` Fin (20; no anterior a inicio) · `install` Fecha de instalación (20) · `vehicleType` * · `freightVehicleType` · `vehicleManufacturer` (20) · `vehiBand` Marca (32) · `VehicleModel` (20) · `vehicleGrade` (20) · `vehiUse` (20) · `status` Estado de uso * · `vehicleScrapDate` (20) · `dateAnnualSurvey` (20) · `ownerName` (40; solo Yunnan/Xinjiang) · `lineId` (40; solo Yunnan) · `speedLimit` * (20 car.; entero ≥0; **≤300**; oculto si `enableMaxSpeedAndTime`) · `gpsRetentionDay` * (4) · `mileCoefficient` Factor de kilometraje % (9) · `allowVehiLogin` (checkbox: login por placa; habilita `role` Rol textarea-selector `selectRole`) · `vehicleIcon` (radio de iconos `iconType` 1..N) · `remark` (500).
- **Info dispositivo (1 o 2 por vehículo; botón `+` solo admin/`hasVehiAddDelAuth()`/carga)**: `device` ID dispositivo * (selector o alta rápida) · `devType` Tipo de terminal · `simInfo` No. SIM (selector/alta) · `device_serial` (40) · `actualCard` (64; HuanQi: 11 dígitos) · `productModel` (20) · parámetros de canales `chn` (nombre por canal, único; máx. 32 car./nombre), `ioIn`, `ioOut`, `temp` (**máx. 6** sensores; nombres 32) · módulos periféricos (checkbox: video, oilControl, elecControl, monitor, talkback, viceOilSensor, oilSensor, TTSControl, odb, people, tpms, taxiMeter, muckTruck, waterLevel, waterDepth, lock).
  Reglas cruzadas: dispositivo y SIM no repetidos entre los 2; dispositivo maestro debe ser **video**, secundario **posicionamiento** (dual); solo un dispositivo define canales / sensor temp.; periférico no igual en ambos; Intercom/Monitor exigen video seleccionado; video con 0 canales no permitido (también «defensa principal»); «Solo los dispositivos de video pueden establecer canales en dispositivos duales».
- **Equipo ADAS/instalación** (solo alta, `tabshide:isEdit`): `installTire/tireBrand/tireModel`, `installAdas/adasBrand/adasModel`, `installDsm/dsmBrand/dsmModel`, `installBlind/blindBrand/blindModel` (BSD), `installLca/lcaBrand/lcaModel`, `installOM/oMBrand/oMModel` (marca/modelo 64 car.), `installPerson` (20), `installPersonPhone` (20), `facialDevices` (64), `deviceInstallImgSrc` (fotos).
- **Configuración/parámetros técnicos** (cada campo texto, longitud entre paréntesis): `vehicleChassis`(20), `LongOutlineDimensions/WideOutlineDimensions/HighOutlineDimensions`(9, mm), `LongInsideDimension/WideInnerDimensions/HighInsideDimensions`(9), `TotalWeight`(9 kg), `vehicleCurbWeight`(20), `QuasiTractionMass`(9), `approvedLoad`(10; numérico `^[0-9]+(\.[0-9]+)?$`), `approvedNumber`(3), `EngineModel`(20), `engineNumber`(15), `vehicleDisplacement`, `vehiclePower`, `vehicleEmissionStandards`, `vehicleFuelType`, `vehicleBatteryType`, `vehicleDriveMotorModel`, `vehicleMotorPower`, `vehiclePowerType`, `vehicleWheelbase`(todos 20), `AxesNumber`(9), `vehicleTiresSpecification`, `vehicleServiceBrakingMethod`, `vehicleBrakeForm`, `vehicleAntilockBrakingSystem`, `vehicleTransmissionForm`, `vehicleRetarder`, `vehicleAirConditioningSystem` (20).
- **Transporte operativo**: `vehicleOperatingLicense`(64), `vehicleClassLine`, `vehicleLineMileage`, `linesOperation`/`operatingId`(con `enableOperationLine`, `StandardVehicleAction_loadOperating`), `code` Licencia de negocio, `vehicleExpiryBusinessPeriod`, `introduction`, `vehicleBusinessNature`, `area`, `nuclearAuthority`(20), `industry`, `car_type`, `country` (lugar), `param1..4` (64; tonelaje/origen/artículo/destino), `transportVolume`(8). Empresa legal: `legal`, `legalPhone`, `legalAddress`.
- **Compra/registro**: `vehicleNumber`(64), `vehicleOwner`(32), `vehicleRegistrationDate`, `vehicleRegistrationNumber`(64), `linkPeople`(40), `linkPhone`(40), `vehicleSource`, `vehicleStopwatchMileage`, `vehicleTransfer`, `vehicleTransferOut`, `datePurchase`(11), `dateProduct`(40), `carPrice`(10), `vehicleInvoiceNumber`.
- **Documentos/imágenes** (WebUploader, 10 MB, 1 o varias): `drivingNum/drivingDate/drivingNumImgUrl` (licencia circulación), `operatingNum/operatingDate/operatingImgUrl`, `vehiImgUrl`, `vehicleRegistrationCertificateImageUrl`, `idCardImageUrl`, `transportProof`, `carBill`. Si hay imagen pendiente de subir: «The image upload server has not been completed».
- **Menú personalizado**: `menu` (nº) + `menu1..menu10` rutas (256 c/u) + `Conventional` (textarea). Validaciones: no vacío si se usa, **sin repetidos**, total ≤1024 caracteres. Además `alarmTask`, `punchCard`, `recordTask` (módulos).
- Botones: Guardar, Cerrar; Yunnan: «Sincronizar datos de la plataforma» (`refreshVehicleInfoInfo`) y «Emitido al dispositivo» (POST a servidor C++ `2/74`).
- Modo restringido (`enableCustomAccountEditVehicle==1` y usuario no admin/master): se deshabilitan placa, empresa, conductor, estado; otros no.

**Alta rápida `VehicleInfoQuickNew`**: placa (= ID de dispositivo por defecto), `abbr`, `plateType`, empresa (`StandardVehicleAction_loadCompanyList.action?act=1&team=1`), `icon`, SIM, tipo terminal, canales/IO/sensores, `allowLogin`, `remark`; **rango**: `devIDNO` + sufijos `idnobf`–`idnobg` (4 dígitos cada uno, `inicio ≤ fin`, **máx. 200 dispositivos**), usuarios `StandardVehicleAction_getUsers.action?companyid=`. POST `StandardVehicleAction_quickNewVehicle.action?removeReplenish=`; respuesta `existIdno` si ya existe. `vehicleType=0`, `speedLimit=0` por defecto.

**Endpoints**
| Método | Ruta | Params | Respuesta |
|---|---|---|---|
| POST (grid) | `StandardVehicleAction_loadVehicles.action?type=1&vehicleManager=true` | `name,status,types,vehicleManager,startTime,endTime,companyId`+paginación | `infos[]` con `{id,vid,com{id,name,parentId,level,companyId,companyName,linkMan},stu,ptp,cor,ol,tm,itm,itmDate,btm,stm,devList[{id,name,simInfo,serialID,actualCardNumber}],abbr,lp,brand,speedLimit,dateProduct,datePurchase,area,nuclearAuthority,legal,legalPhone,legalAddress,code,introduction,dn,online,vehicleType,engineNum,frameNum,agent,vehicleModel,utm,…}`; 913 vehículos en el servidor probado, `pageRecords=10` |
| GET | `StandardVehicleAction_findVehicle.action?id=&type=` | `type`='' ver / `edit` | `{result,companyName,relations[],vehicle{…~230 campos: todos los del formulario, `devices`,`driverList`,`customizeMenu`,`oldRelations`,`loginPwd`(hash MD5 32 car.), …}}` |
| POST | `StandardVehicleAction_mergeVehicleNew.action?vehicleRestoreVehicId=` | `json={id,vehiIDNO,roleId,vehiColor,agent,company{id},plateType,status,driver{id},driverIds,driverjobNums,abbr,vehiBand,vehicleType,freightVehicleType,speedLimit,operatingId|linesOperation,repairDate,vehicleGrade,approvedNumber,approvedLoad,vehiUse,payBegin,payEnd,stlTm,linkPeople,linkPhone,payDelayDay,drivingNum/Date,operatingNum/Date,dateProduct,datePurchase,dateAnnualSurvey,icon,engineNum,industry,carType,carPlace,param1-4,transportVolume,frameNum,ownerName,lineId,alarmTask,punchCard,recordTask,chnCount,chnName,ioInCount/Name,ioOutCount/Name,tempCount/Name,relations[{device{devIDNO,serialID,model,actualCardNumber,devType,ifMainDefense,simInfo…},chnAttr,…}],install*/…Brand/…Model,operatorCompanyId,area,nuclearAuthority,legal*,code,introduction,vehicleModel,engineModel,axesNumber,totalWeight,quasiTractionMass,*OutlineDimensions,*InsideDimension,allowLogin,mileCoefficient,drivingNumImgUrl,operatingImgUrl,vehiImgUrl,…}` | `{result,vehicle}` (alta/edición) |
| GET | `StandardVehicleAction_deleteVehicle.action?id=&deldev=1|2` · `deleteVehicles.action?ids=&deldev=` | | `{result}` |
| GET | `StandardVehicleAction_exitVehiCompany.action?vehiIds=` (+body `company`) | | `{result}` |
| POST | `StandardVehicleAction_quickNewVehicle.action` · `StandardCopyAction_copyVehicle.action` · `StandardVehicleAction_importExcel2.action` · `…customImportExcel.action` · `…easyExcel.action` · `…excel.action` · `…exportTypeDes.action?type=importType|customImportType` | ver arriba | descarga / `{result,…}` |
| GET | `StandardLoginAction_loadCompanyList.action?team=1` | | `{result,ownCompanys[],companys[]}` |
| GET | `StandardVehicleAction_loadCompanyList.action`, `StandardLoginAction_loadDriverList.action?type=0`, `StandardVehicleAction_loadOperating.action?type=0`, `StandardVehicleAction_getUsers.action?companyid=` | | listas para selectores |

**Permisos (toolbar/fila)**
- `isVehiLogin` (login por placa): solo «Todos» + «Exportación personalizada»; sin acciones de fila salvo detalle.
- Alta/Agregación breve: `isAdmin ∨ hasVehiAddDelAuth()` (privi 47 + bit0). «Agregar carga»: `isCargoAddSupport` (643 + bit2).
- MOD Empresa: `isAdmin ∨ isMaster ∨ isHasVehiModify` (48/140). Borrar lote y borrar fila: `isAdmin ∨ hasVehiAddDelAuth(1)` (49).
- IMP Excel: `isAdmin ∨ hasVehiAddDelAuth()`. Importar y modificar por lotes: `isAdmin ∨ isMaster ∨ (cookie≠1 ∧ privi 644)`.
- Fila: cambiar contraseña (`isChangePsw ∧ (admin ∨ master)`), copiar+editar (`admin ∨ master ∨ 48/140`), autorizar usuarios (`admin ∨ master ∨ privi 33`, oculto en `isChemicals`), borrar.

**Notas / bordes**
- Borrar vehículo pregunta si borrar dispositivos (SI=1/NO=2/Cancelar) — decisión de producto a replicar.
- Límites por jerarquía de empresa (`maxVehicleNum`) producen códigos 831xx/83100-83106 en alta e importación.
- `findVehicle` devuelve `loginPwd` (hash MD5, 32 car.) al cliente → no replicar.
- `fillCellInfo` calcula «Empresa» de forma distinta si `level==2` (flota → empresa padre; en `isZSYRoadList` muestra ruta completa).
- Errores de import por fila (claves): `vehiNameTypeError, vehiNameLengthError(>20), vehiIdNOSameError, comNameTypeError, chNumTextError/AreaError/NotNumError (canales 0–16), devIdNO{Text,Same,NotExist}Error, simTextError, simNOSameError, lstErrors(obligatorios), companyNotExistError, operatorNotExistError, vehiExistError, deviceUnEnableError, simUnEnableError, driverNotExistError, singleVedioError, notChnVedioError, linkTypeError, phoneTypeError, installTypeError(fecha 2017-11-10), …Length/TextError de marca/bastidor/serie/transport*`.

---

## 3. Grupos / flotas (`VehicleTeam_ztree`) — PRIORIDAD ALTA

**Propósito**: gestionar flotas (nivel 2) dentro de empresas y asignar/desasignar vehículos arrastrando. Layout en 3 columnas: árbol de empresa/flotas · vehículos de la flota (`vehicleTable`) · vehículos libres de la empresa (`freeVehicleTable`).

**Filtros**: búsqueda por nombre en árbol (`#name`, 64), en vehículos de flota (`#vehiName`, 64) y en vehículos libres (`#freeName`, 32); clic en nodo recarga tablas.
**Columnas** (ambas tablas, `rp 50`, checkbox): Índice · Placa → `name` · Empresa → `company`.
**Acciones**
| Acción | Detalle |
|---|---|
| Agregar flota | `VehicleTeam_info.html?parentId=&parent=`: campo `name` (1–64; mensaje dice «no más de 32»; `cleanSpelChar`), empresa padre solo lectura. POST `StandardVehicleTeamAction_add.action` `{name,parentId}` → `{id}`. No permite sobre nivel 3. |
| Modificar flota | `VehicleTeam_info.html?id=` → POST `StandardVehicleTeamAction_save.action?id=`. Solo nivel 2 (no empresa nivel 1/3). |
| Borrar flota | GET `StandardVehicleTeamAction_delete.action?id=`; error «todavía ocupado (hay subpaquete o vehículo)». |
| Mover flota | `VehicleTeam_move.html?hasChild=&groupId=&name=` (o `?vehiIdno=` para un vehículo): árbol destino → POST `StandardVehicleTeamAction_move.action?groupId=|vehiIdno=` `{parentId}`; no soporta mover empresa con sub-flotas («mover primero la de más bajo nivel»). **Drag & drop** del árbol llama a lo mismo. |
| `<< Mover a flota` / `Fuera de flota >>` | selección múltiple de la tabla libre/asignada → POST `StandardVehicleTeamAction_moveSelect.action?groupId=` `{vehiIdnos:"csv"}` / `…removeSelect.action` `{vehiIdnos}`; exige flota seleccionada y filas. |
| IMP Excel | `vehicleTeam/ImportVehicleTeamTip.html` → `StandardVehicleTeamAction_importExcel.action` (resultado con `errMessage` por fila). |
**Endpoints**: GET `StandardVehicleTeamAction_loadCompanyTeamsCount.action` → `infos[{id(str),name,parentId,level,companyId,count}]` (árbol con contador de vehículos; 12 nodos nivel 1 en prueba) · POST (grid) `StandardVehicleTeamAction_loadVehiclesByCompany.action` (`id`, `name`; mismo endpoint para asignados y libres según nodo/`params`) con `rows` por `vehiId` · GET `StandardVehicleAction_loadVehicles.action?type=0` (búsqueda auxiliar).
**Permisos**: botones de alta/edición/borrado/mover ocultos para usuario `isNormal ∧ isEnableNormalUser`; con cookie `enableCustomAccountEditVehicle==1` y no admin/master solo lectura. Privi de pestaña 38.
**Notas**: cascada empresa → flota → vehículo; un vehículo pertenece a una empresa **o** a una flota hija de ella; mover vehículo a flota actualiza `com`. Recarga de `vehiGroupList` global (`parent.isChangedVehiGroup`).

---

## 4. Conductores (`AllDriverInfo`) — PRIORIDAD ALTA

**Propósito**: ficha de conductor, licencia, vínculo con vehículo(s) e importación/edición masiva.
**Filtros**: búsqueda `name` + `types` (0 Todos, 1 Nombre, 2 Empresa, 3 ID/cédula, 4 Placa, 5 Tipo vehículo, 6 Teléfono, 7 Nº trabajo, 8 Grado) · «Todos los controladores».
**Columnas**: (oculta `enable`) Operador · Índice · No. trabajo `jobNum` · Nombre `name` · Género `sex` · Contacto `contact` · No. identificación `cardNumber` · Tarjeta IC `card` · Tipo de licencia `licenseType` · Hora de expedición `startTime` · Vencimiento licencia `validity` · Días de aviso `reminderDays` · Empresa `company` · No. licencia `licenseNum` · Nacimiento `birth` · Fecha de licencia `rushDate` · Tiempo conducción acumulado `drivingTime` (seg→h) · Km acumulados `drivingLiCheng` · Grado `drivingScore` · Lugar de nacimiento `birthplace` · Área `area` · Nacionalidad `nationality` · Nivel educativo `educationalLevel` · Tipo de certificado `certificatesType` · Nº tarjeta de supervisión `supervisionCardNum` · `nuclearAuthority` · Placa `vehiIDNO` · Color `vehiColor` · Modelo `vehicleModel` · Tipo vehículo `vehicleType` · Domicilio `address` · Estado certificado de cualificación `qualificationCertificateTatus` · Tarjeta bancaria `bankCardNumber`. (La respuesta de listado en el servidor probado venía vacía: forma de `infos[]` **solo por código**.)
**Acciones**: Agregar (`DriverInfo.html?type=add`, 975×630) · Ver/Editar (`?id=&type=|edit`) · Borrar fila (confirma «No es posible restaurar…»; **oculto/`not-delete` si `enable==1` = asociado a vehículo**) · Borrar lote «(No asociado)» solo filas con `enable==1`… (en código filtra `rows[i][1].Value==1`) → GET `StandardDriverAction_deleteDrivers.action?id=csv` · IMP Excel (`DriverImport.html`, plantilla `StandardDriverAction_excel.action?type=import`, sube `StandardDriverAction_importExcel.action`) · EXP Excel (`StandardDriverAction_easyExcel.action`, `exportType=1`) · Importar y modificar por lotes (`driver/DriverCustomImportEditTip.html` → `StandardDriverAction_importExcelEdit.action`, tipo `exportTypeDes`) · Reset de contraseña (`StandardDriverAction_resetPassword.action` POST `{id}`; función presente, sin botón en la tabla observado).
**Formulario `DriverInfo`** (todos obligatorios en add/edit **salvo**: `certificatesType, educationalLevel, nationality, birthplace, area, nuclearAuthority, transportCertificate, address, supervisionCardNum, supervisionCardReviewTime, supervisionCardStatus, onlineLicenseNum, qualificationCertificateTatus` — lista de exclusión de `checkParam`)
`name`(30) · `sex` · `company` (árbol; avisos si no autorizado) · `vehicle` (selector múltiple, principal `vehiId` + `vehicleIds`) · `birth`(20) · `contact`(30, **único** vía `checkCarNumberUnique type=3`) · `birthplace`(20) · `nationality`(20) · `address`(20) · `area`(20) · `educationalLevel`(20) · `completeEducation`(checkbox) · `cardNumber`(18, único, `checkCarNumberUnique` sin type) · `cardNumberImgUrl`, `facePhotoUrl`, `licenseSrc`, `fingerprintImgUrl` (imágenes) · `icCard`(20, selector `ICcard`) · `jobNum`(20) · `qualificationCertificateTatus`, `certificatesType`(20), `qualificationCertificateImgUrl` · `transportCertificate`(30) + `jobNumImgUrl` · `licenseNum`(20, único type=1) + `licenseNumUrl` · `licenseType`(20) · `rushDate`(20) · `startTime`(20) · `validity` (fecha; expedición **<** vencimiento: «Hora de expedición ni mayor ni igual a vencimiento») · `reminderDays`(6) · `operatingCertificateImgUrl` · supervisión: `supervisionCardNum`(20), `supervisionCardReviewTime`, `supervisionCardStatus`, `nuclearAuthority`(30) · taxi/ride-hailing: `onlineLicenseNum` (único type=2), `onlineLicenseNumUrl`, `onlineStartTime`, `onlineValidity` · pago: `bankCardNumber`, `wechatpayQrCodeUrl`, `alipayQrCodeUrl`, `wingPayQRcode` · solo lectura: `drivingTime`, `drivingScore`, `drivingLiCheng`.
**Endpoints**: POST grid `StandardDriverAction_loadDrivers.action?type=1` (`name`,`types`; también `install=0&companyId=` desde selectores) · GET `StandardDriverAction_findDriver.action?id=&type=` · `StandardDriverAction_findVehicleDriver.action?vid=` · POST `StandardDriverAction_mergeDriver.action` · GET `StandardDriverAction_checkCarNumberUnique.action?id=&carNumber=&type=0..3` → `{isUnique}` (nombre engañoso: `isUnique==true` = **ya existe**) · GET `StandardDriverAction_deleteDriver.action?id=` · `StandardDriverAction_loadCompanyList.action` · `StandardLoginAction_loadDriverList.action?type=0`.
**Permisos**: Agregar/Importar/Borrar lote si `!isVehiLogin`; «Importar y modificar» `admin ∨ master ∨ privi 644`. Pestaña privi 37.
**Notas**: **desensibilización** con cookie `enableDriverInforDesensitization=1` y no admin: nombre → inicial+`**`; contacto → `abc****wxyz`; documento → `XX********YY`. «Tiempo de conducción» se pasa de segundos a `H:MM`. Imágenes: máx. 6 en algunos campos («Solo se pueden agregar hasta 6 hojas»). CHINA-ESPECÍFICO parcial: certificado de transporte por carretera, tarjeta de supervisión, licencia online (ride-hailing), Wechat/Alipay/WingPay.

---

## 5. Usuarios (`AllUserInfo`) — PRIORIDAD ALTA

**Propósito**: cuentas de acceso a la plataforma, estado, empresa, rol/permisos, vehículos autorizados, sesiones en línea.
**Filtros**: búsqueda `name` sobre cuenta/nombre/empresa (solo cuenta/nombre en `isVehiInternet`) · «Todos los usuarios» · contador «En línea: N» (`getOnlineClientCount`).
**Columnas**: Operador · Índice · Cuenta `act` · Nombre `nm` · Empresa `pnm` · (solo `isPolice`) Tipo de cuenta `dis` · Validez `vld` (oculta en policía) · Estado `stu` (Inhabilitar/Usar/Borrar) · Actualizado `utm` · [ZSY: Departamento `depart`] · Teléfono `phone` · Buzón `email` · Conductor asociado `driver` · [VehiInternet: Cargo `duty`/`dutyLevel`, Contacto `contact`] · Identidad `identity` · Industria `industry` · Puesto `post` · `departmentEx` · `phoneEx` · Permisos de rol `role`←`roleStr`.
Campos de respuesta: `{id,nm,act,vld,pid,pnm,role,stu,ctm,utm,ism,pms,at,isSingleLogin,cps,lv,rid,rnm,mtl,mtl2,img,dis,email,phone,depart,driId,driver,identity,industry,post,departmentEx,phoneEx,maxLoginNumber,muckDepartmentId,accountCategory,isOnline,lup,openAutoAuthorize,wxUnionid,wxOpenid,userPosts,watermark,aesEncrypt,adminPermission,serverPermission,roleStr}`.
**Acciones**
| Acción | Detalle |
|---|---|
| Agregar | `UserInfoNew.html?type=add&pageType=` (oculto si `isVehiLogin`/`isShanghaiBaitengfa`). |
| Ver / Editar | `UserInfoNew.html?id=&type=|edit&accountType=&otherControlVal=` (975×600). |
| Cambiar contraseña | `user_mpwd.html?super=1&id=` (`admin ∨ (master ∧ isChangePsw)`). |
| Privilegio | `RoleInfo.html?uid=&type=edit` (edita el rol efectivo de la cuenta). Cuenta maestra: icono `not-changeRole` («Cuenta Master tiene toda autoridad»). |
| Autorización de vehículo | `SelectInfo.html?type=vehiclePermit&id=&singleSelect=false&selectAll=true` (oculto/`not-authorize` si `at==1`). Guardar: POST `StandardUserAction_savePermitNew.action?id=&isPermit=&selCompanyId=&vehicleType=` (+`savePermit.action?id=` desde `User_Vehi_Permit.html`). |
| Logo de título | `SetLogoInfo.html` (nombre, nombre de navegación, imagen). |
| Borrar | GET `StandardUserAction_deleteUserAccount.action?id=`; no a la cuenta propia ni maestra (`not-delete`). |
| Clientes en línea | `Status.html?type=client` (ver §Auxiliares). |
| IMP Excel | `UserImport.html` (solo policía/vehiLogin según código; `StandardUserAction_excel.action?type=import`, `…importExcel.action`). «Importar usuario-vehículo» `UserVehicleImport.html` → `StandardUserAction_vehiclePermitsImportExcel.action` (claves de error `account*Error`, `vehiIdno*Error`, `accountVehiIdnoPermitError`). |
| EXP Excel/CSV/PDF | `StandardUserAction_easyExcel.action` (`exportType` 1/2/3; en ZSY variante propia). |
**Formulario `UserInfoNew`**: `company` (árbol; sin región; avisos «Seleccionar empresa») * · `authority` (autoridad reguladora, VehiInternet) · `account` Cuenta * (20; 31 en Baitengfa; sin espacios; `cleanSpelChar`) · `name` Nombre (20) · `password`/`confirmPWD` (4–16; defecto `000000`; política fuerte si `isCheck`; deben coincidir; `cleanSpace`) · `validity` (fecha-hora; no menor que ahora; vacío = sin caducidad) · `permit` Número autorizado (solo con límite) · `status` (Inhabilitar `0` / Usar `1`) · `singleLogin` (inicio único, 0/1) · `simultaneouslyLoginNum` (9 dígitos) · `modifyPassword` (deshabilitar cambio de contraseña) · `level` (nivel de usuario) · `dispatch` Tipo de cuenta (policía) · `role` Rol * (textarea→`selRole` selector; `roleId`) · `phone`,`email`,`identity`,`industry`,`post`,`departmentEx`,`phoneEx`,`idNumber` (20) · `accountCategory` (0 desconocido / 1 call-seat) · `userPosts` (0 promedio / 1 líder) · `openAutoAuthorize` · «Otros parámetros de control» `lstParam` (tipo: Cerrar video… + overTimeType por flota) · `driverId` (ZSY). POST `/StandardUserAction_mergeUserAccount.action` con `{id,account,name,encryptPwd(md5),company{id},roleId,validity,status,modifyPassword,dispatcher,singleLogin,openAutoAuthorize,accountCategory,userPosts,level,identity,industry,post,departmentEx,phoneEx,maxLoginNumber,idNumber,permits,lstParam,muckDepartmentId,phone,email,driverId}`.
**Endpoints**: POST grid `StandardUserAction_loadUsers.action?type=1&nomalCancelQueryAuthorize=true[&police=1]` · GET `StandardUserAction_findUserAccount.action?id=&type=edit&showCompanyType=1` · GET `StandardUserAction_loadCompanyList.action?nomalCancelQueryAuthorize=true` · GET `StandardUserAction_getOnlineClientCount.action` → `{result,onlineCount}` · GET `StandardUserAction_getOnlineClientList.action` · GET `StandardUserAction_loadCompanyVehicleList.action?type=0` · `StandardUserAction_getPermitVehicles/getPermitUsers/findVehicle/saveUserPermit` (permisos vehículo↔usuario) · `StandardUserAction_removeAccountPic.action`, `…setLogoInfosty.action`.
**Notas**: la cuenta con `at==1` (maestra) no se borra ni cambia permiso; hash MD5 sin sal enviado al servidor; el listado muestra `aesEncrypt` (significado no visible en JS `[hueco]`).

---

## 6. Roles / permisos (`AllRoleInfo` + `RoleInfo`) — PRIORIDAD ALTA

**Propósito**: roles por empresa con árbol de privilegios; asignables a usuarios (y a vehículos con login por placa).
**Filtros**: `name` (Nombre de rol / Empresa) · «Todos los roles».
**Columnas**: Operador · Índice · Nombre `name` · Empresa `company.name` · Participación global `share` (SI/NO) · [con rol 32] Permiso de canales `chn`. Respuesta: `{id,name,privilege(csv con comas inicial/final), company{…}, remark, updateTime, userIds, share, view(bool: editable), chn}`.
**Acciones**: Agregar (`RoleInfo.html?type=add&pageType=`), Detalle, Editar (solo si `view==true`; si no `not-edit`/`not-delete`), Borrar (confirma; aviso extra «Si al vehículo se le ha asignado el rol, se eliminarán los permisos de rol correspondientes»), EXP Excel (`StandardRoleAction_loadRoles.action?type=1` con `exportType=1`).
**Formulario `RoleInfo`**: `role-name` * (no editable en edición) · `company` * (árbol de empresas level 1/4/15; departamentos level 12 en policía; no editable en edición) · `global_share` checkbox («Participación global» `share`) · `chnType` (solo con rol 32) · árbol de checkboxes **dinámico** (`StandardRoleAction_getRolePage.action[?police=1][&vType=v0]` → `{pages:[{name,lang,index,listSubPrivi:[{name(privi id),lang,title}]}]}`; ver §22 completo) · botones «Sel TODOS»/«Limpiar TODOS» y toggle por grupo (estado tri-estado). Al guardar: POST `StandardRoleAction_mergeUserRole.action[?uid=]` `{id?,name,privilege:",id,id,…,",share,chn,company{id}}`.
**Reglas de guardado (cliente)**
- Permiso vacío → «Permission cannot be empty».
- No se puede marcar a la vez 158 (apelación de alarma) y 159 (auditoría de alarma).
- Si marca 5 (reglas) debe marcar ≥1 sub-regla `5-x` (salvo policía).
- **662 (protección de alarma) y 680 (manejo de alarma) son «negativos»**: marcados NO se escriben; si no están marcados se añaden `,662` / `,680` → ausencia de marca = permiso concedido.
- Si hay privilegios personalizados (>20000 y <200000) se añade `2` (reportes); si `673` sin `668` se añade `668`; si `674` sin `666` se añade `666`; siempre se añade `50` si hay 501-507 (la condición en JS es siempre verdadera `[hueco]`).
- Edición desde Usuarios (`uid`): carga `StandardUserAction_findUserAccount` y muestra cuenta/nombre; si la cuenta es maestra (`ism==1`) los checks quedan deshabilitados.
**Endpoints**: POST grid `StandardRoleAction_loadRoles.action?type=1[&police=1]` · GET `StandardRoleAction_findUserRole.action?id=` → `{result,role{…}}` · POST `StandardRoleAction_mergeUserRole.action` · GET `StandardRoleAction_deleteUserRole.action?id=` · GET `StandardRoleAction_getRolePage.action`.
**Permisos**: pestaña privi 32 (o 133). **Árbol completo**: sección 22.

---

## 7. Empresas (`AllCompanyInfo`) — PRIORIDAD ALTA

**Propósito**: árbol de empresas/departamentos con cuenta maestra propia.
**Filtros**: `name` + `types` (0 Todos, 1 Nombre, 2 Contacto, 3 Teléfono, 5 Operador) · «Todos los departamentos».
**Columnas**: Operador · Índice · Nombre `name` · Departamento superior `parentName` · [con `isOpenRegion`: Zona `regionName`] · Industria `industryType` · Cuenta principal `accountName` · Licencia de negocio `code` · Operador `operatorName` · Contacto `linkMan` · Teléfono `linkPhone` · Área `area` · `nuclearAuthority` · Teléfono legal `legalPhone` · Dirección legal `legalAddress` · Actualizado `updateTime`. Respuesta: `{id,name,level,code,abbreviation,legal,linkMan,linkPhone,linkEmail,industryType,parentId,businessLicenseNum,registeredCapital,address,introduction,remark,updateTime,parentName,isMine,companyId,accountID,accountName,area,nuclearAuthority,legalPhone,legalAddress,gbCode,regionId,regionName,navTitle,navImage,website,vehiAddDel,inspectReply,inspectAccount,maxVehicleNum,configuration,strongPass,monitor,monitorSupervisor,supervisorPhone,operatorCompanyId,…}`.
**Acciones**: Agregar (`CompanyInfo.html?type=add`) · «Modificar inspeccionar» (selección múltiple excluyendo la propia empresa → diálogo Habilitar/No habilitar → GET `StandardCompanyAction_batchModifyInspect.action?enable=1|0&ids=`) · EXP Excel (POST `loadUserCompanys?type=1` con `types,name,exportType=1,headerInfo`) · IMP Excel (`companyInfo/ImportCompanyTip.html` → `StandardCompanyAction_importExcel.action`) · fila: cambiar contraseña de la cuenta maestra (`user_mpwd.html?super=1&id=<accountID>`), detalle, editar, logo (`SetCompanyLogoInfo.html`: `name`(40), `website`(225, debe empezar por http/https), imagen → POST `StandardCompanyAction_setLogoInfosEx.action`; limpiar `removeCompanyPic`), borrar (GET `StandardCompanyAction_deleteCompany.action?id=`; **no si `isMine==1`** = empresa propia).
**Formulario `CompanyInfo`**: `companyName` * (32) · `abbreviation` = **cuenta principal** * (20; `accountID`) · `password`/`confirmPWD` (20; MD5 → `encryptPwd`; 4–16) · `validity` (fecha-hora ≥ ahora) · `organizationCode` Licencia (32) · `company` Departamento superior (nivel 1/15) · `region` (solo `isGov`/`isOpenRegion`) · `industryType` · `companyType` · `legalPerson`(20) · `legalPhone`(20) · `legalAddress`(20) · `linkMan`(20) · `linkPhone`(20) · `linkEmail`(30; regex de correo) · `area`(64), `nuclearAuthority`(30), `monitor`/`monitorSupervisor`/`supervisorPhone`(20; CHINA) · `operatorCompanyId` · `gbCode` (20 dígitos, **único** `StandardCompanyAction_checkGbCodeUnquie.action?gbCode=`; CHINA-ESPECÍFICO código GB) · «Agregar o quitar vehículos» (`vehiAddDel`=1 + `maxVehicleNum` 5 dígitos; exige que el padre lo tenga) · `quasiTransport` (permitir descargar licencia de transporte; exige padre; CHINA) · `inspectReply` auto-respuesta a inspección + `inspectAccount` (CHINA «查岗») · `configuration` (**12 checkboxes `reportN_x` → bitmask `parseInt(bits,2)`**, «Black Label report», CHINA) · Info opcional: `businessLicenseNum`(32), `registeredCapital`(20), `address`(60), `introduction`(128), `website`(256, http/https), `remark`(128). POST `StandardCompanyAction_mergeCompany.action`.
**Endpoints**: POST grid `StandardCompanyAction_loadUserCompanys.action?type=1` · GET `StandardCompanyAction_findCompany.action?id=&type=` · GET `StandardCompanyAction_loadCompanyList.action` · `StandardRegionAction_loadRegionList.action` · `StandardCompanyAction_checkGbCodeUnquie` · `StandardCompanyAction_setLogoInfosEx`.
**Permisos**: acciones de fila solo `admin ∨ master`; cambiar contraseña además `isChangePsw ∧ !Baitengfa`; Agregar/EXP/IMP ocultos si `isShanghaiBaitengfa`. Privi 31.
**Notas**: borrar empresa en cascada afecta flotas/vehículos/usuarios `[hueco: sin confirmación de cascada en cliente]`.

---

## 8. Regiones V9 (`region/AllRegionInfoV9`) — PRIORIDAD BAJA (CHINA-ESPECÍFICO)

**Propósito**: división administrativa jerárquica (código oficial de 6 dígitos).
**Filtros**: `name` («Área de búsqueda») · «Todas las áreas».
**Columnas**: Operador · Índice · Nombre `name` · Código `regionCode` · Zona superior `parentName`. Listado vacío en el servidor probado (`infos:[]`).
**Acciones**: Agregar/Ver/Editar (`region/RegionInfoV9.html?type=add|info|edit&id=`) · Logo (reutiliza `SetCompanyLogoInfo`) · Borrar (GET `StandardRegionAction_deleteRegion.action?id=`; si `json.isTop` limpia cookie `region`) · EXP Excel.
**Formulario**: `regionName` * (32) · `regionCode` * (6) · `company` = región superior * (árbol de `StandardRegionAction_loadRegionList.action`; vacío = región raíz y refresca cookie con `StandardLoginAction_getTopRegion.action`) · descripción. POST `StandardRegionAction_mergeRegion.action` `{id,name,regionCode,parentId}` · GET `StandardRegionAction_getRegion.action?id=&type=`.
**Permisos**: privi 42; solo útil con `isOpenRegion`/`isGov`.

---

## 9. Dispositivos (`AllDeviceInfo`) — PRIORIDAD ALTA

**Propósito**: inventario de terminales (video/GPS), vinculación a vehículo, contadores de licencia, dispositivos en línea y no registrados.
**Filtros**: Condición de instalación `install` (2 Todos, 1 Instalado, 0 No instalado) · Tipo de dispositivo `gpsType`→`devType` (2 Todos, 7 Video, 5 Posicionamiento, −7 Defensa principal → `ifMainDefense`; policía 10/11) · árbol de empresa `companyId` · `searchType` (0 Todos, 1 Placa, 2 ID, 3 Fabricante, 4 Marca, 5 Modelo, 6 Serie, 7 Fecha producción, 8 Fecha encuadernación, 9 MAC, 10 Versión SW, 11 Versión HW, 12 Teléfono, 13 Empresa, 14 Estándar inspección, 15 Fecha inspección, 16 Nº tarjeta real) · texto `devIDNO` · «TODOS Dispositivos».
**Cabecera de contadores** (`getDeviceCountInfo`): `videoCount, useDeviceNum, gpsCount, manageVideoCount, manageGPSCount, total, onlineCount, unregCount` (+ policía `addedEnforcementDevice, addedDispatchDevice, pttCount, addedPttDevice, addedOtherDevice`).
**Columnas**: Operador · (checkbox/Borrar lote) · Índice · ID `devIDNO` · Empresa `companyName` · Tipo `devType` · Condición/Instalado `install` · Fecha de encuadernación `stlTmStr` · Vehículo asociado `vehiIdno` · SIM `simInfo` · Serie `serialID` · Marca `brand` · Modelo `model` · Nº tarjeta real `actualCardNumber` · [MAC check `checkStatus`, `checkTimeStr`] · icono de dispositivo. Respuesta: `{id,devIDNO,companyId,companyName,devType,serialID,actualCardNumber,brand,model,install,stlTm,stlTmStr,vehiIdno,simInfo,chnName,stlTmEx,factoryDevType,checkStatus,checkTime,ifMainDefense}`.
**Acciones**: Agregar (`DeviceInfoNew.html?type=add`; policía `PoliceManagement/DeviceInfoNew.html`) · Ver/Editar · Copiar (`DeviceInfoCopy.html?id=&type=copy`: elige campos y dispositivos destino → POST `StandardCopyAction_copyDevice.action`) · Cambiar contraseña (`user_mpwd.html?type=dev`) · Borrar (GET `StandardDeviceAction_deleteDevice.action?id=`; **no si `install==1`**, icono `not-delete`) · Borrar lote «(No instalado)» (`?batch=1&id=csv`) · «Dispositivo en línea» (`Status.html?type=device`) · «Quitar dispositivo» (no registrados, `Status.html?type=unRegDevice`) · EXP Excel / Exportación personalizada (`deviceCustomExport/DeviceCustomExportCol.html`, `StandardDeviceAction_easyExcel.action`) · Importar y modificar (`deviceCustomExport/DeviceCustomImportEditTip.html` → `StandardDeviceAction_customImportExcel.action`; plantilla `StandardDeviceAction_excel.action`). En un dispositivo no registrado: «Agregar vehículo» abre `VehicleInfoQuickNew?devIdno=`.
**Formulario `DeviceInfoNew`**: `devIDNO` * (20; en alta masiva también rango `idnobf/idnobg` de 4 dígitos) · `company` * · `devType` * · `simInfo` (selector SIM) · `audioCodec` · `factoryDevType` Tipo de protocolo · `factoryType` Tipo de fábrica (40; si 30→29/`devSubType=9`) · `serial` (40) · `netAttr` (WAN 2 → `netAddrType`) · `updateGps` (`parseGps`) · `gbCode` (20 dígitos, único `StandardDeviceAction_checkGbCodeUnquie.action?[type=3&]gbCode=`; «códigos 11,12,13 deben ser 111») · `faceProtocol` · `talkPhysicalChannel` · `loginAccount`(20) · `loginPwd`(20) · vínculo a vehículo/fecha (solo lectura) · MAC check · **Otra info**: `brand`(20), `model`(20), `actualCardNumber`(64), `softwareVer`(20), `hardwareVer`(20), `instalPlace`(20), `lineMode`(20), `enterprise`(20), `serverAddress`(20), `serverPort`(6), `identityCheack`(20), `useStatus`, `nonCoding`(20), `factory`(20), `imei`(20), `provinceId`(9, numérico), `cityId`(9), `manufacturerId`(20), `macLoaction`, `produce`, `installDate`(60), `inspectionStandard`, `inspectionDate`(20), `positioningMode`, `communicationMode`, `roadNetworkInfoParam`, `remark`(200) · **Video**: `cameraNum`(5), `pickupNum`(5), `videoModel`(20), `videoType`(20), `videoStorage`(20) · **Canales**: `chnParam` nº de canales (20) + nombres (`lstDeviceChn`, únicos; canal físico 20 dígitos). POST `StandardDeviceAction_mergeDeviceNew.action`.
**Endpoints**: POST grid `StandardDeviceAction_loadDevices.action?type=1&deviceManager=true` (`devIDNO,install,devType,ifMainDefense,companyId,searchType,deviceManager`) · GET `StandardDeviceAction_findDevice.action?id=&type=` · GET `…getDeviceCountInfo|getOnlineDeviceCount|getUnregDeviceCount.action` (`{onlineCount}`/`{unregCount}`) · GET `…getOnlineDeviceList|getUnregDeviceList.action` · `StandardDeviceAction_loadCompanyList.action`.
**Permisos**: Agregar/Quitar: `admin ∨ hasVehiAddDelAuth()`; Borrar lote y fila: `admin ∨ hasVehiAddDelAuth(1)`; copiar/editar: `admin ∨ master ∨ privi 48/140`; Importar/modificar lote: `admin ∨ master ∨ (cookie≠1 ∧ 644)`; `isVehiLogin` solo lectura. Privi 35.
**Notas**: un dispositivo **instalado** no se borra; contadores se comparan con licencia del servidor (`manageVideoCount`). CHINA-ESPECÍFICO parcial: GB code, provinceId/cityId/manufacturerId (JT808), campos de inspección.

---

## 10. Tarjetas SIM (`AllSIMInfo`) — PRIORIDAD ALTA

**Filtros**: Estado (`status`: 2 Todos, 1 Habilitado, 0 No habilitado) · Estado de instalación (`install`: 2/1 Instalado/0 Desinstalado) · árbol empresa (`companyId`) · texto `num` (No. SIM) · «TODOS SIM».
**Columnas**: Operador · Índice · No. SIM `cardNum` · Placa `vehiIDNO` · ID dispositivo `devIDNO` · Estado `status` · Instalación `install` · Registro `registrationTime` · Empresa `companyName` · Ciudad `city` · Operadora `network`/`operator` · Vencimiento `endTime` · Comerciante `cardMerchant` (enlace a detalle) · MSISDN `msisdn`. Respuesta: `{id,cardNum,status,registrationTime,company{…},remark,updateTime,install,devIDNO,vehiIDNO,companyID,companyName,city,operator,devId,endTime,cardMerchant,msisdn,…}`.
**Acciones**: Agregar (`SIMInfo.html?type=add`) · detalle/editar · **copiar campos** (`SIMCopy.html?currentSimId=`: elige campos y SIM destino → GET/POST `StandardSIMCardInfoAction_copyFieldInfo.action` `{simFields[],copyForCardNums[]}`) · borrar (GET `StandardSIMCardInfoAction_deleteSIMInfo.action?id=`; **no si `install==1`**) · borrar lote (`?batch=1&id=csv`) · IMP Excel (`simCardImport.html`, `StandardSIMCardInfoAction_importExcel.action`) · EXP Excel (POST `loadSIMInfos?type=1` con `num,status,install,companyId,exportType=1`) · «Información del comerciante» (`SIMCardMerchantInfo.html?currentCardNum=` → GET `StandardSIMCardInfoAction_getSimCardMerchantInfoByCardNum.action?cardNum=` → `{data:{result,message,data:{cardNum,msisdn,status,deviceState,activeDate,serverStartDate,serverEndDate,communicatingState,stopState,total(MB),use(MB)}}}`, API de proveedor de SIM).
**Formulario `SIMInfo`**: `cardNum` * (20; sin espacios) · `company` * · `registrationTime` (10) · `status` (Habilitado 1/No 0) · `issueCity`(15) · `operatorEx`(15) · `device` (vincular dispositivo `devId`) · `simEndTime` (no anterior al registro) · `msisdn` (≤20, `^[0-9a-zA-Z]*$`) · `cardMerchant` (50) · `remark` (128). POST `StandardSIMCardInfoAction_mergeSIMInfo.action` · GET `findSIMInfo.action?id=&type=`.
**Endpoints extra**: `StandardSIMCardInfoAction_loadCompanyList.action`, `StandardLoginAction_loadCompanyList.action`.
**Permisos**: `isVehiLogin` solo «TODOS SIM» + EXP; privi 34. Botón «borrar todos» generado con `generatorDeleteAllBtn`.
**Notas**: vencimiento SIM alimenta Vencimientos; SIM instalada no se elimina; `cardMerchant`/`msisdn` dependen de integración de operadora (CHINA: proveedores chinos).

---

## 11. Licencias de circulación (`AllDrivingCertificate`) — PRIORIDAD MEDIA (campos CHINA-ESPECÍFICO: tarjeta «行驶证»)

**Filtros**: texto `name` (Placa).
**Columnas**: Operador · Índice · Placa `vehiIdno` (`vehiId`) · Empresa `companyName` · Color `plateType` · Licencia `travelNumber` · Uso `natureOfUse` · Modelo `brandModelNumber` · Motor `engineNumber` · Vigente desde `startTime` · Vence `endTime` · Días de aviso `reminderDays` · Código VIN `vehicleCode` · Largo/ancho/alto `carLength/carWidth/carHeight` mm · Peso total `totalWeight` · Masa tracción `uasiTractionMass` · Pasajeros aprobados `approvedNumber` · Carga aprobada `approvedLoad` · Notas `remark`.
**Acciones**: Agregar (`VehicleTravelInfo.html?type=add`, **multi-vehículo**: `vehiId` = lista) · ver/editar (`?vehiId=&vehiIdno=&type=|edit`) · borrar (GET `StandardVehicleTravelAction_deleteVehicelTravel.action?vehiId=`) · IMP (`DrivingLicenseImport.html` → `StandardVehicleTravelAction_importExcel.action`) · EXP (`StandardVehicleTravelAction_easyExcel.action`).
**Formulario**: `vehiIdno` (20; selector de vehículo(s)) · `travelNumber`(64) · `natureOfUse`(64) · `brandModelNumber`(64) · `engineNumber`(64) · `reminderDays`(6) · `vehicleCode`(20) · `carLength/Width/Height`(9) · `totalWeight`(9) · `uasiTractionMass`(9) · `approvedNumber`(9) · `approvedLoad`(9) · `startTime` · `endtime` (rango válido: «El rango de fechas… es ilegal») · `remark`(128). Alta: GET previo `StandardVehicleTravelAction_isExistsTravel.action?vehiID=` (duplicado). POST `StandardVehicleTravelAction_mergeVehicleTravelNew.action?vehiId=` · GET `findVehicelTravel.action?vehiId=&type=`.
**Endpoints**: POST grid `StandardVehicleTravelAction_loadVehicleTravels.action` (`name`). **Errores de import**: `Unauthorizederror`, `drivingLicenseExistError`, `vehiExistError`, `vehiNameLengthError`, `travelNumberNameError`, `natureOfUseNameError`, `brandModelNumberNameError`, `engineNumberNameError`, `lstErrors`.
**Permisos**: privi 319. **Notas**: un registro por vehículo (clave `vehiId`).

---

## 12. Certificados de transporte (`AllTransportCertificate`) — PRIORIDAD BAJA (CHINA-ESPECÍFICO «道路运输证»)

**Filtros**: `name`. **Columnas**: Operador · Índice · Placa `vehiIdno` · Empresa `companyName` · Color `plateType` · Nº tarjeta/cédula de transporte `transportNumber` · Rubro `businessScope` · Entrega de evaluación técnica `assessmentExpiration` · Desde `startTime` · Hasta `endTime` · Días aviso `reminderDays` · Código de alcance `businessScopeCode` · Autoridad emisora `swipeIssue` · Notas `remark`.
**Acciones**: Agregar (`VehicleTransportInfo.html?type=add`, multi-vehículo) · ver/editar (`?vehiId=&vehiIdno=&type=|edit&id=`) · borrar (GET `StandardVehicleTransportAction_deleteVehicelTransport.action?vehiId=`) · IMP (`TransportCertificateImport.html` → `…importExcel.action`) · EXP (`…easyExcel.action`).
**Formulario**: `vehiIdno`(20) · `transportNumber`(64) · `businessScope`(64) · `reminderDays`(6) · `businessScopeCode`(20) · `swipeIssue`(20) · `startTime`/`endtime`(20; rango válido) · `assessmentExpiration`(20) · `remark`(128). POST `StandardVehicleTransportAction_mergeVehicleTransportNew.action` · GET `findVehicelTransport.action`.
**Errores import**: `TransportExistError`, `assessmentDateError`, `assessmentError`, `rushDateError`, `endTimeBeforeError`, `validityError`, `reminderDaysError/TypeError`, `transportNumberNameError`, `businessScopeNameError`, `remarkNameError`. **Permisos**: privi 318.

---

## 13. Aseguradora (`AllSafeInfo`) — PRIORIDAD ALTA

**Filtros**: `name` (placa). **Columnas**: Operador · Índice · Placa `vehiIdno` · Empresa `companyName` · Color `plateType` · Aseguradora `safeCom` · Agente `agent` · Teléfono `telephone` · Tipo `safeType` · Póliza `safeIdno` · Tomador `policyholderName` · Beneficiario `beneficiaryName` · Vigente `startTime` · Vence `endTime` · Precio real `actualPrice` · Días aviso `count` · Condición `safeCondition`.
**Acciones**: Agregar (`VehicleSafeInfo.html?type=add`) · ver/editar (`?id=&type=`) · borrar (GET `StandardVehicleSafeAction_deleteVehicelSafe.action?id=`) · IMP (`InsuranceImport.html` → `…importExcel.action`) · EXP (`…easyExcel.action`).
**Formulario**: `vehiIdno`(20) · `safeCom`(64) · `agent`(32) · `telePhone`(20) · `safeType`(20) · `safeIdno`(24) · `policyholderName`(20) · `beneficiaryName`(20) · `startTime`/`endtime` («Insurance Date Range Illegal») · `count`(6) días aviso · `price`(9) · `discount`(3, %) · `actual`→`actualPrice` (precio×descuento) · `safeCondition`(128 textarea) · `remark`(128). POST `StandardVehicleSafeAction_mergeVehicleSafeNew.action` (con `id` si edita) · GET `findVehicelSafe.action?id=&type=`.
**Endpoints grid**: `StandardVehicleSafeAction_loadVehicleSafes.action`. **Errores import**: `safeComNameError`, `driverNameError`(agente), `phoneTypeError`, `safeTypeNameError`, `safeIdnoNameError`, `actualPriceNameError/TypeError`, `discountNameError/TypeError`, `reminderDays…`, `endTimeBeforeError`.
**Permisos**: privi 39. **Notas**: varias pólizas por vehículo (clave `id`); en Vencimientos aparece la fecha máxima («`;`» separa varias).

---

## 14. Mantenimiento: reparaciones (`AllVehicleRepair`) — PRIORIDAD MEDIA

**Filtros**: `name`. **Columnas**: Operador · Índice · (oculta `id`) · Placa `vehiIdno` · Empresa `companyName` · Color `plateType` · Tipo de mantenimiento `repairType` · Taller `repairCompany` · Desde `startTime` · Hasta `endTime` · Días aviso `reminderDays` · Notas `remark` · Costo `repairFee` (yuan).
**Acciones**: Agregar (`VehicleRepairInfo.html?type=add`, multi-vehículo) · ver/editar (`?id=&vehiIdno=&type=`) · borrar (GET `StandardVehicleRepairAction_deleteVehicelRepair.action?id=`) · EXP (`loadVehicleRepairs?type=1` + `exportType=1`). Sin import.
**Formulario**: `vehiIdno`(20) · `repairType`(64) · `repairCompany`(64) · `reminderDays`(6) · `startTime`/`endtime` («rango de fecha ilegal») · `remark`(128) · `repairFee`(7; **se envía ×100 entero**, `parseInt(x*100)`). Alta: GET previo `StandardVehicleRepairAction_isExitsRepairRecord.action?vehiIDNO=`; POST `StandardVehicleRepairAction_mergeVehicleRepair.action?id=`; GET `findVehicelRepair.action`.
**Endpoints grid**: `StandardVehicleRepairAction_loadVehicleRepairs.action?type=1`. **Permisos**: privi 321.

---

## 15. Mantenimiento programado (`UpkeepManage/AllUpkeepInfo`) — PRIORIDAD ALTA (endpoints REST nuevos, no `.action`)

**Filtros**: búsqueda por placa.
**Columnas**: Operador · Índice · Placa `vehiIdNo` · Kilometraje de mantenimiento `upkeepMileage` (km) · Intervalo `upkeepDay` (días) · Estado `upkeepStatuStr` · Km del último servicio `recentUpkeepMileage` · Fecha último servicio `recentUpkeepDayStr` · Días de aviso `remindDay` · Próximo km `nextUpkeepMileage` · Próxima fecha `nextUpkeepDayStr`. (`createTime` mencionado en código).
**Acciones**: Agregar (`UpkeepInfo.html?type=add`) · ver (`type=view&id=`) · editar (`type=edit&id=`) · borrar · EXP Excel (`/upkeep_manage/export`; parámetro `toMap` = sistema de mapa del cliente).
**Formulario** (todos `*`): `vehiIdNo` placa (readonly, selector `selVehLists`→`vehicleId`) · `upkeepMileage` (8 dígitos) · `upkeepDay` (3) · `recentUpkeepMileage` (8) · `recentUpkeepDay` (fecha `yyyy-MM-dd`, defecto hoy) · `remindDay` (3).
**Endpoints**: POST `/upkeep_manage/list` (probado: devuelve `{result,message,data,pagination,infos:[],key,resMap}`; vacío en la prueba) · GET `/upkeep_manage/getUpkeepById?id=&toMap=` · POST `/upkeep_manage/merge` `{id?,vehicleId,upkeepMileage,upkeepDay,recentUpkeepMileage,recentUpkeepDay,remindDay}` · POST/GET `/upkeep_manage/delete` `{id}` · `/upkeep_manage/export`.
**Permisos**: privi 888 («Maintenance Management»). **Notas**: cálculo de próximo servicio = último + intervalo (km y días), alimenta Vencimientos (`upkeepExpiredTime`, `upkeepExpiredLicheng`) y alarmas. Forma de `infos[]` **solo por código**.

---

## 16. Vencimientos (`MaturityInfo`) — PRIORIDAD ALTA

**Propósito**: tablero de fechas de vencimiento por vehículo (seguro, licencia de circulación, certificado de transporte, reparación, servicio, mantenimiento, SIM, licencia online, evaluación técnica).
**Filtros**: Tipo de vencimiento `maturityType` (0 Todos, 1 Seguro, 2 Licencia circulación, 3 Certificado operador, 4 Reparación/Hora de vencimiento, 5 Licencia online, 6 Fin de servicio, 7 Evaluación técnica, 8 Mantenimiento, 9 SIM; policía solo 6) · rango de tiempo `selecttime` (8 Sin vencimiento, 0 Personalizado con `begin`/`end`, 9 Vencido 7 días, 10 Vence en un mes, 11 Este mes, 12 Mes pasado, 13 Próximo mes; error «inicio no mayor que fin») · texto `name` (Empresa/Placa).
**Columnas**: Operador · Índice · Placa `vehiIDNO` · Empresa `companyName` · Color `plateType` · Seguro `safe` · Licencia circulación `driving` · Cert. operador `operating` · Reparación `repair` · Mantenimiento `upkeepExpiredTime`/`upkeepExpiredLicheng` · Licencia online `onlineVehicleLicenseExpire` · Servicio `service` · Evaluación técnica `assessmentExpiration` · SIM `sim` · Estado `status` (texto resumen «…ya caducado;…») · Contacto `linkPeople` · Teléfono `linkPhone` · `vehiId` (oculto). Respuesta confirmada: `{vehiId,vehiIDNO,company{…},plateType,safe,driving,operating,repair,service,status,companyName,onlineVehicleLicenseExpire,assessmentExpiration,linkPeople,linkPhone,upkeepExpiredTime,upkeepExpiredLicheng,sim}`; **textos sin dato llegan en chino** («未购买保险», «无维修», «无任何服务», «无到期日», «无保养») y fechas vacías como `1969-12-31`.
**Acciones**: EXP Excel (POST `StandardVehicleAction_loadVehicleMaturitys.action?type=1` con `name,begin,end,maturityType,exportType=1,headerInfo`) · «Importar y modificar por lotes» (`MaturityImport.html` → `StandardVehicleAction_maturityImportExcel.action`; plantilla `StandardVehicleAction_excel.action`; resultado `headErr`/`errMessage`) · **Editar fila/lote** (`batch_edit_maturity.html?type=edit|batchEdit` → POST `StandardVehicleAction_editVehicleMaturitys.action`): fechas `safe, driving, operating, repair, service, upkeepExpiredTime, sim, assessmentExpiration, onlineVehicleLicenseExpire`; formato `AAAA-MM-DD` (se valida `split("-").length==3`), campos obligatorios «No puede estar vacío»; `service` solo `admin ∨ master ∨ (isHasVehiModify ∧ privi 646)`; `safe` con varias fechas separadas por `;` usa la máxima.
**Endpoints**: POST grid `StandardVehicleAction_loadVehicleMaturitys.action?type=1` (`name,begin,end,maturityType`).
**Permisos**: botones de edición y checkbox de fila `admin ∨ isHasVehiModify`; en cuentas con cookie `enableCustomAccountEditVehicle=1` solo admin/master editan. Pestaña privi 310 (exige `enableOperationMaturity`).
**Notas**: es una **vista agregada** de datos de §11–15 y SIM; el clon debe calcular estado/sentinelas en backend con i18n.

---

## 17. Anuncios (`AnnouncementNotice`) — PRIORIDAD MEDIA

**Filtros**: texto (`name`). **Columnas**: Operador · Índice · Título `title` · Contenido `content` (celda `contenteditable`, 500 px) · Usuario emisor `accountName` · Alcance `noticeScope` (0 «Todos los departamentos» / 1 empresas específicas → `companyName`) · Modo de visualización `showType` (0 «Avisar mientras no se lea» / 1 «Avisar siempre») · Actualizado `update_time`.
**Acciones**: Agregar (`NoticeInfo.html?type=add`) · ver/editar (`?id=&type=|edit&rootId=<companyId>`) · borrar (GET `StandardAnnouncementNoticeAction_delInfo.action?id=`).
**Formulario**: `title` * (100) · `noticeScope` radio 0/1 · `specifyCompany` (selector multi-empresa → `companyIds` CSV) · `showType` radio 0/1 · `content` * (div editable, **≤2048 chars de texto**; se envía `htmlEscape(html)`). POST `StandardAnnouncementNoticeAction_addInfo.action?id=&type=` `{addTitle,addContent1,noticeScope,companyIds,showType,selCompanyId}` · GET `findInfo.action?id=&type=`.
**Endpoints grid**: `StandardAnnouncementNoticeAction_loadInfo.action` (listado vacío en prueba; forma por código).
**Permisos**: privi 903. **Notas**: el contenido HTML se guarda escapado: riesgo XSS al mostrar sin sanitizar (`[riesgo]`).

---

## 18. Banners (`BannerManagement`) — PRIORIDAD BAJA

**Filtros**: texto (`name`). **Columnas**: Operador · Índice · URL de imagen `imgUrl` (miniatura) · URL de enlace `linkUrl` · Orden `sortNo` · Posición `position` (0 APP Inicio / 1 Página de login WEB). (Tipo `0 APP,1 Cliente,2 WEB` se usa en el render.)
**Acciones**: Agregar (`BannerInfo.html?type=add`) · ver/editar · borrar (GET `StandardBannerManagementAction_delBanner.action?id=`).
**Formulario**: `PictureUrl` Foto * (obligatoria; gif/jpg/jpeg/bmp/png ≤10 MB) · `linkUrl` (100; debe empezar por `http://`/`https://`) · `Sort` (hidden-Sort; 1..3; **ya existe** → «La clasificación ya existe» vía `judgmentSort`) · `position` (0/1; **máx. 3 imágenes por posición** vía `count`). POST `StandardBannerManagementAction_bannerOperat.action?id=` · GET `findBanner.action?id=` · GET `count.action?position=` · GET `judgmentSort.action?position=&sort=&id=` · `DeviceAction_isPoliceSystem.action`.
**Endpoints grid**: `StandardBannerManagementAction_loadBanner.action` (vacío en prueba). **Permisos**: sin privi propio en el árbol `[hueco]`; visible para admin.

---

## 19. Grupos de menú personalizados (`customMenuGroup/AllMenuGroup`) — PRIORIDAD MEDIA

**Propósito**: definir subconjuntos de menú (por usuario/cuenta) que `OperationManagement.js` y el menú lateral aplican (`LeftNav.isCustomGroup`/`cutomMenuGroupValue`).
**Filtros**: texto de búsqueda (`searchText`). **Columnas**: Operador · Índice · Nombre `groupName` · Clave `groupKey` · Creado `createTime`.
**Acciones**: Agregar/Ver/Editar (`MenuGroupInfo.html?type=add|view|edit&id=`) · borrar (GET `/custom/menu/deleteById?id=`).
**Formulario**: `groupName` * (20; mensaje `pleaseInputMenuGroupName`) · árbol de checkboxes con **todo el menú** (`LeftNav.originNav`: cada nav + `subPrivi` con título/lang; búsqueda por texto) → `groupValue` = CSV de nombres de subprivi; ≥1 seleccionado (`pleaseSelectMenuGroupContent`), sin repetidos. POST `/custom/menu/insert` o `/custom/menu/update` `{groupName,groupValue,id?}`.
**Endpoints**: POST `/custom/menu/selectList` (`{id}` para uno; grid con `pagination`/`infos`; probado vacío) · `/custom/menu/insert` · `/custom/menu/update` · `/custom/menu/deleteById` (GET).
**Permisos**: sin privi propio `[hueco]`. **Notas**: la clave `groupKey` la genera el servidor; la asignación del grupo a usuarios no está en este módulo `[hueco]`.

---

## 20. Funciones comunes (`commonUseFunction/AllFunction`) — PRIORIDAD MEDIA

**Propósito**: atajos («favoritos») por sección de menú (safety, tongji/reportes, yunying/operación, guize/reglas, server) con orden arrastrable. Secciones mapeadas a privi: safety 27, tongji 2, yunying 3, guize 5, server 6.
**UI**: tarjetas por sección con botones de función (`data-name`,`data-sub-name`), modo edición (iconos setting/cancel/done/close), «Long press to drag sort».
**Acciones**: Agregar (`FunctionInfo.html?type=add&showPageSubName=` — checkboxes del menú disponible, **máx. 10 funciones por sección**: «Common function settings cannot exceed 10») · reordenar (drag & drop) · borrar (uno o lote).
**Endpoints**: POST `/common/use/function/selectList` → `{result,message,data:{<sección>:[{id,…}]}}` (probado: `data:{}`) · POST body `/common/use/function/insert` `{dataName,functionList:[…]}` · POST body `/common/use/function/updateOrder` `[{id,orderBy}]` · POST body `/common/use/function/deleteBy` `{deleteList:[…]}` · GET `StandardLoginAction_getNavPage.action?clientLogin=&vType=v7` (cifrado AES, mismo `pages`).
**Permisos**: privi 909. **Notas**: filtra opciones según privilegios del usuario (`FunctionHandler.filter`).

---

## 21. Pantallas auxiliares dentro del módulo

| Pantalla | Propósito / campos / endpoints | Prioridad |
|---|---|---|
| `Status.html` (3 modos) | `type=client`: usuarios en línea (Cuenta, Nombre, Domicilio/IP, Hora de login, Empresa, Tipo, Servidor) con **«cerrar sesión forzada»** `StandardLoginAction_exitLogon.action?loginJsession=<sesión>`; `type=device`: dispositivos en línea (ID, Empresa, Lat/Lon, Hora GPS, Dirección, Red, Servidor gateway, Protocolo, Fabricante, Audio codec, Disco); `type=unRegDevice`: no registrados (ID, Lat/Lon, Ubicación, Hora, Red, Servidor, Protocolo, Fabricante). Búsqueda por cuenta/nombre o ID. Endpoints `StandardUserAction_getOnlineClientList.action` → `{userId,ip,pt,tp,ut,nm,ac,dp,cn,svrIdno,sn,se,uts}` (**incluye id de sesión `sn`**) · `StandardDeviceAction_getOnlineDeviceList.action` → `{device{…},devStatus{…}}` · `getUnregDeviceList.action` → `{device:null,devStatus{devIdno,network,gwsvrIdno,online,jingDu,weiDu,ip,port,protocol,diskType,audioCodec,factoryType,…}}`. | ALTA |
| `SelectInfo.html` (multiuso, ~30 `type`) | Selector genérico con árbol de empresa + tabla: `giveVehiclePermit` (vehículo→usuarios, `getPermitUsers`/`saveUserPermit`), `vehiclePermit`/`userPermit` (usuario→vehículos, `getPermitVehicles`/`savePermitNew`, `isPermit` 1/0), `selRole`, `device`, `simInfo`, `driver`, `ICcard`, `selVehicle`, `selVersion`, `assignRule/assignCompanyRule` (reglas), `assignUpgrade`, línea/ruta/cooperativos/educación (otros módulos). Columnas/estado «Permitido / No permitido» (`hidden-status`). | ALTA |
| `user_mpwd.html` | Cambio de contraseña de cuenta, empresa maestra, vehículo (`type=vehi`) o dispositivo (`type=dev`); `super=1` omite contraseña anterior. GET `StandardLoginAction_changePassword.action?super=&id=&encryptPwd=<md5>&type=&oldPwd=<md5>` (**credenciales hash en URL**) ; centro de ayuda `/HelpCenter/changePasswordEx`. Política §0; «contraseña demasiado simple» si débil. | ALTA |
| `SetLogoInfo.html` / `SetCompanyLogoInfo.html` | Marca blanca por usuario/empresa: nombre (40), nombre de navegación (40)/sitio web (225, http/s), imagen 200×100, 10 MB; botones Guardar/Cerrar/Limpiar. `StandardUserAction_setLogoInfosty.action`, `StandardCompanyAction_setLogoInfosEx.action`, `…removeAccountPic/removeCompanyPic`. | MEDIA |
| `EditVehicleCompany.html` | Cambio de empresa masivo (ver §2). | ALTA |
| `VehicleInstall*/vehicleInstallProve*` | Certificado/ reporte de instalación (Wuxi) y desvinculación: CHINA-ESPECÍFICO. | BAJA |
| `DriverSelector.html` + `DriverProcessor.js`/`DriverInfoService.js` | Selector de conductor(es) de un vehículo (principal + lista) y servicios de formulario de conductor; `StandardDriverAction_loadDrivers`, `StandardLoginAction_getUserVehicleExForIndex`. | MEDIA |
| `RegulatoryAuthorities.html` (+`RegulatoryAuthoritiesInfo`) | CHINA-ESPECÍFICO (escombros): departamentos reguladores. Columnas Nombre `name`, Tipo `type` (0 transporte de proyecto, 1 gestión de residuos, 2 aprobación de rutas, 3 tiempo y velocidad, 4 aprobación final Muck Office). Form: `name` * (32), `type` * (multi-selección, 64). Endpoints `StandardRegulatoryAuthoritiesAction_loadDepartmentInfo.action`, `findDepartmentInfo`, `mergeDepartmentInfo`, `delDepartmentInfo`, `loadApprovalProcess`. Selector «autoridad subordinada» en Usuarios (`muckDepartmentId`). | BAJA |
| `upgradeInfo.html` / `upgradeInfo_suBiao.html` | Tarea de **actualización remota de firmware** (OTA). Campos: `taskName`(64) * · `targetSoftVer`(64) · `targetInnerVer`(9) · `startTime`/`endtime` (ventana) · URL `url`(256) · `dName` punto de marcación(32) · `dUser`(32) · `dPwd`(32; **contraseña en claro**) · `address`(256) · `tcpPort`(11) · `udpPort`(11) · `proId` fabricante(32) · `hardVer`(32) · `softVer`(32) · `limitTime`(11) · autorización de versiones/vehículos (`selectVersion`, `permitIds`). Endpoints `StandardUpgradeAction_findUpgrade.action?id=` / `mergeUpgrade.action`; variante suBiao `StandardUpgradeSuBiaoAction_*` (CHINA-ESPECÍFICO JT/T 808 Su-Biao). Se abre desde Reglas > AutoUpgrade. | MEDIA / suBiao BAJA |
| `handOver/forward` y `handOver/handOver` | Entrega de turno: tipo 1 Mañana / 2 Tarde, descripción, usuario receptor; POST `/handOver/save`, `/handOver/getOne?userId=&startRecords=0`, `/handOver/forward`. Sin entrada de menú; nombre de usuario leído de cookie `loginName` cifrada. | BAJA |
| `*ExportCol` | Selector de columnas para exportación personalizada (vehículos 86, dispositivos 5 grupos). | ALTA (con exportación) |

---

## 22. Árbol de privilegios completo (`StandardRoleAction_getRolePage.action`)

Respuesta en vivo para cuenta admin (200 permisos en 15 grupos). `name` del permiso = **id de privilegio** (se guarda como `,id,id,…,` en `role.privilege` y en `loginUser.privilege`; `5-N` = sub-regla). `lang` = clave i18n. Las etiquetas «(en)» no tienen traducción española en `lang_es.js`. El árbol es **dinámico por cuenta** (el servidor filtra); privilegios personalizados >20000 y <200000 (reportes personalizados) se añaden aparte; `662` y `680` son **semántica invertida** (ver §6).

**Grupo `safetyBoardManagement`** — (en) Dashboard (orden None; lang `wisdom_kanban`) — 6 permisos

| privi | etiqueta (es; `(en)`=sin traducción es) | lang |
|---|---|---|
| `161` | Panel de control diario | `operationBoard` |
| `162` | Panel de AI | `safetyBoard` |
| `163` | Tablero de taxi | `taxiBoard` |
| `165` | Panel de datos | `dataAnalysisTitle` |
| `166` | Panel de supervisión | `dataSupervisionTitle` |
| `556` | Panel de control de DirtTruck | `dirtTruckBoardTitle` |

**Grupo `safetyMonitorManagement`** — AI Safe (orden None; lang `safety_monitor`) — 1 permisos

| privi | etiqueta (es; `(en)`=sin traducción es) | lang |
|---|---|---|
| `18` | AI Safe | `safety_monitor` |

**Grupo `safetyManagement`** — AI Manage (orden None; lang `safetyManager`) — 9 permisos

| privi | etiqueta (es; `(en)`=sin traducción es) | lang |
|---|---|---|
| `151` | Evidencia de seguridad activa | `subiao_safety` |
| `154` | Identificación del controlador RPT | `report_subiao_safety_driver_abnormal` |
| `152` | Análisis de seguridad activo | `safetyAnalysis` |
| `153` | Mango de seguridad activa | `safetyHandle` |
| `155` | Retrato de riesgo de seguridad activo | `safetyRiskPortrait` |
| `156` | RPT de seguridad | `safetyReport` |
| `853` | Personalizar OperationReport | `customizeOperationReport` |
| `158` | (en) Alarm Appeal | `alarm_appeal` |
| `159` | (en) Alarm Audit | `alarm_audit` |

**Grupo `report`** — Reportes (orden None; lang `statistical_reports`) — 23 permisos

| privi | etiqueta (es; `(en)`=sin traducción es) | lang |
|---|---|---|
| `213` | Reporte de Manejo | `report_park_title` |
| `211` | Kilometraje | `report_licheng_title` |
| `22` | Conducir el comportamiento RPT | `driving_report` |
| `275` | Driver RPT | `driver_report` |
| `24` | En Linea / Fuera de Linea | `report_login_title` |
| `224` | Multimedia | `report_media` |
| `23` | Consulta de Data | `report_data` |
| `268` | Análisis de posicionamiento RPT | `report_pos_analy` |
| `237` | RET de comportamiento del usuario | `userOnline_report` |
| `29` | Alarmas | `alarm_report` |
| `2005` | Consulta de alarma de clave | `Key_alarm_query` |
| `284` | RPT de control conjunto de red | `report_control_supervision_report_chengwei` |
| `1021` | Procesamiento de alarma de clave | `report_supervision_keyAlarm` |
| `1022` | Procesamiento de exceso de velocidad | `report_supervision_overSpeedAlarm` |
| `215` | Geocerca | `report_fence_title` |
| `217` | Combustible | `report_navOil` |
| `676` | (en) Load Report | `report_load` |
| `243` | Temperatura RPT | `temp_report` |
| `850` | RPT hacia adelante y hacia atrás | `forwardReverse` |
| `265` | (en) Passenger Statistics Report | `passenger_statistics_report` |
| `950` | G-Sensor RPT | `gSensorReport` |
| `233` | IO Alarm RPT | `io_report` |
| `234` | (en) Door Magnetic Status Alarm RPT | `door_magnetic_RPT` |

**Grupo `operationManagement`** — Configuración (orden None; lang `operations_management`) — 23 permisos

| privi | etiqueta (es; `(en)`=sin traducción es) | lang |
|---|---|---|
| `36` | Consulta del vehículo | `vehicleQURole` |
| `48` | Revisión del vehículo | `vehicleModify` |
| `47` | Agregar vehículo | `vehicleADRole` |
| `49` | Vehículo Remover | `vehicleDel` |
| `644` | Importar y modificar por lotes | `customImportExcel` |
| `643` | (en) Cargo Add | `general_cargo_vehicle_entry` |
| `38` | Grupo | `vehiTeam_management` |
| `37` | DriverInfo | `driverInfo` |
| `33` | Usuario | `user_information` |
| `32` | rol | `role_management` |
| `31` | Empresa | `company_information` |
| `42` | Información de la región | `region_information` |
| `35` | Dispositivo | `device_management` |
| `34` | Tarjeta SIM | `SIM_card_information` |
| `319` | Licencias de Conducir | `vehicle_drivinglicense` |
| `318` | Manejo de Certificados de Transporte | `vehicle_tscertificatemanagement` |
| `39` | Asegurador | `vehiSafe_management` |
| `321` | Gestión de mantenimiento | `vehicle_repair` |
| `310` | Expiration Reminder | `expiration_reminder` |
| `903` | Aviso de anuncio | `Announcement_Notice` |
| `909` | (en) Common Use | `commonUseFunction` |
| `646` | (en) Service Expiration Date Modification | `Service_Expiration_Date_Modification` |
| `888` | (en) Maintenance Management | `upkeep_manage` |

**Grupo `dirtTruckManagement`** — WisdomMuck (orden None; lang `dirtTruckManagement`) — 11 permisos

| privi | etiqueta (es; `(en)`=sin traducción es) | lang |
|---|---|---|
| `557` | INFORMACIÓN BÁSICA | `dirtTruckBase` |
| `551` | Gestión de la ciudad | `dirtTruckCity` |
| `552` | Operación RPT | `dirt_truck_operation` |
| `553` | Viaje RPT | `dirt_truck_trips` |
| `554` | Violación RPT | `dirt_truck_violation` |
| `559` | Gestión de ingeniería | `Engineering_Management` |
| `558` | gestión del proceso de aprobación | `approval_process_management` |
| `561` | Aprobación de ingeniería | `Engineering_approval` |
| `562` | (en) Vehicle Certificate Management | `muck_vehi_certificate_management` |
| `560` | Informe de vehículo de la lista negra | `blackVehicleListReport` |
| `1017` | (en) Download of transportation permit | `download_of_transportation_permit` |

**Grupo `wisdomCarManagement`** — WisdomCar (orden None; lang `wisdomCarManagement`) — 23 permisos

| privi | etiqueta (es; `(en)`=sin traducción es) | lang |
|---|---|---|
| `601` | CMS | `phone_order` |
| `602` | Operación RPT | `dirt_truck_operation` |
| `6004` | (en) Operation statistics | `Operation_statistics` |
| `603` | Pedido RPT | `orderRpt` |
| `604` | Regulación de la industria | `industryRegulation` |
| `645` | (en) Alarm Statistics | `Alarm_Statistics` |
| `6003` | (en) Multimedia management | `Multimedia_management` |
| `605` | Calidad de servicio | `Quality_of_Service` |
| `6001` | Estadísticas de consultas | `query_count` |
| `606` | Gestión del índice de evaluación del conductor | `Driver_evaluation_index_management` |
| `619` | Gestión de índices de evaluación empresarial | `Enterprise_evaluation_index_management` |
| `632` | Evaluación crediticia del conductor | `Driver_credit_assessment` |
| `633` | Evaluación de la reputación corporativa | `Corporate_reputation_assessment` |
| `634` | Advertencia anormal de crédito del conductor | `Driver_credit_abnormal_warning` |
| `635` | Alerta temprana anormal de crédito empresarial | `Enterprise_credit_abnormal_warning` |
| `636` | Publicación de información crediticia | `Credit_information_release` |
| `6002` | (en) Enterprise violation management | `Enterprise_violation_management` |
| `637` | (en) Reputation query statistics | `reputation_query_statistics` |
| `609` | Integrity_management | `Integrity_management` |
| `610` | Sistema de auditoría dinámico | `Dynamic_supervision_and_inspection_system` |
| `638` | Gestión de transporte de mercancías de cruceros | `Cruise_car_freight_management` |
| `642` | Gestión de traspasos | `handOverManage` |
| `640` | (en) Order monitoring | `Order_monitoring` |

**Grupo `wisdomscreen`** — Pantalla de nube (orden 1; lang `cloudScreen`) — 14 permisos

| privi | etiqueta (es; `(en)`=sin traducción es) | lang |
|---|---|---|
| `19` | Pantalla de nube inteligente | `wisdom_screen` |
| `20` | Pantalla de nube de seguridad | `securityCloudScreen` |
| `164` | Pantalla de la nube de taxi | `taxiCloudScreen` |
| `167` | Pantalla de supervisión | `supervisionScreenTitle` |
| `168` | Pantalla de nube de DirtTruck | `dirtTruckScreenTitle` |
| `169` | Flujo hacia la pantalla grande | `Flow_to_the_big_screen` |
| `170` | (en) Operate Screen | `operateScreen` |
| `171` | (en) Security Screen | `safeScreen` |
| `172` | (en) Muck Screen (New) | `muckScreenNew` |
| `173` | (en) Operate Screen(3D) | `operateScreen3D` |
| `174` | (en) Security Screen(3D) | `safeScreen3D` |
| `176` | (en) Taxi Operation | `operation_screen_905` |
| `177` | (en) Taxi Revenue  | `revenue_screen_905` |
| `178` | (en) Combination large screen | `combination_large_screen` |

**Grupo `mymap`** — Localizacion (orden 2; lang `location_positioning`) — 2 permisos

| privi | etiqueta (es; `(en)`=sin traducción es) | lang |
|---|---|---|
| `613` | Monitoreo de Mapa | `map_monitoring` |
| `611` | Mis Mapas | `manage_my_maps` |

**Grupo `teminal`** — Terminal de Control (orden 3; lang `terminal_control`) — 12 permisos

| privi | etiqueta (es; `(en)`=sin traducción es) | lang |
|---|---|---|
| `651` | Configuracion de Parametros | `monitor_paramConfig` |
| `652` | Ver Dispositivo | `deviceView` |
| `682` | Actualización automática | `auto_upgrade` |
| `653` | Actualizacion Remota | `remote_upgrade` |
| `654` | Configurar Redes | `traffic_of_3G_parameter_configuration` |
| `655` | Config. Sensor de Movimiento | `motion_detection_configuration` |
| `659` | Otro Control (Apagar Combustible, Poder, etc.) | `other_control_include` |
| `657` | Control Wifi | `wifi_control` |
| `658` | Configuración de aceite | `oil_config` |
| `656` | Enviar Mensajes | `monitor_send_message` |
| `660` | Configuración del nivel de agua | `water_config` |
| `2050` | (en) Meter Control | `meter_control` |

**Grupo `alarm`** — Gestión de alarmas (orden 5; lang `alarm_configuration`) — 4 permisos

| privi | etiqueta (es; `(en)`=sin traducción es) | lang |
|---|---|---|
| `661` | Enlazar Alarma | `alarm_linkage` |
| `662` | Proteccion de Alarma | `alarm_shielded` |
| `680` | Manejo de Alarma | `monitor_alarm_handle` |
| `681` | Ventana emergente de alarma | `monitor_alarm_dialog` |

**Grupo `avmonitor`** — Vigilancia Audio & Video. (orden 6; lang `audio_and_video_surveillance`) — 10 permisos

| privi | etiqueta (es; `(en)`=sin traducción es) | lang |
|---|---|---|
| `621` | Video | `video_monitoring` |
| `630` | Encuesta de video | `videoPoll` |
| `622` | Reproduccion de Sonido | `sound_playback` |
| `623` | Intercomunicador bidireccional | `report_vehicleModify_mediaTackback` |
| `624` | Monitor de Audio | `audio_monitoring` |
| `625` | Capturar Frente | `front_end_capture` |
| `626` | Control PTZ | `PTZ_control` |
| `627` | Video en Vivo | `realtime_video` |
| `628` | Luces encendidas o apagadas | `open_PTZ_lights` |
| `629` | Usar transmisión | `open_broadcast` |

**Grupo `playBack`** — Reproductor (orden 7; lang `playBack`) — 3 permisos

| privi | etiqueta (es; `(en)`=sin traducción es) | lang |
|---|---|---|
| `631` | Rastreo | `track_playback` |
| `641` | Reproducir | `video_query` |
| `831` | Pista de seguridad | `safety_tack_playback` |

**Grupo `rule`** — Seteo de Reglas (orden 10; lang `rule_set`) — 55 permisos

| privi | etiqueta (es; `(en)`=sin traducción es) | lang |
|---|---|---|
| `5` | Seteo de Reglas | `rule_set` |
| `677` | (en) Add Rule | `add_rule` |
| `683` | (en) Param Task Configuration | `param_task_label` |
| `684` | (en) Automatic upgrade task | `auto_upgrade_task` |
| `685` | (en) Remote Upgrade Task | `remote_upgrade_task` |
| `5-1` | Regla de fatiga | `rule_fatigue` |
| `5-41` | Violación de alarma de conducción por fatiga (conducción única) | `rule_fatigue_single` |
| `5-42` | (en) Vehicle running timeout rule every day | `Vehicle_running_timeout_rule_daily` |
| `5-4` | Regla de límite de velocidad de área | `rule_areaPeriodSpeed` |
| `5-11` | Romper la regla del límite de velocidad | `rule_linerangelimit` |
| `5-14` | Regla de aceleración del camino | `rule_roadGrade` |
| `5-5` | Regla de conducción nocturna | `rule_nightDriving` |
| `5-39` | Violación de alarma de exceso de velocidad | `rule_overspeed` |
| `5-40` | Violación de alarma por exceso de velocidad nocturno | `rule_night_overspeed` |
| `5-15` | Posicionamiento anormal | `rule_abnormalPosition` |
| `5-55` | (en) Over mileage level alarm | `rule_over_mileage_level_alarm` |
| `5-56` | (en) Emergency button level | `rule_emergency_button_level` |
| `5-31` | Detección de rebasamiento | `overrunDetection` |
| `5-19` | Excepción ACC | `acc_abnormal` |
| `5-25` | Pantalla negra de la cámara | `alarm_black_screen` |
| `5-6` | Regla de tiempo de espera de estacionamiento | `rule_parkingTooLong` |
| `5-20` | Excepción del informe de ubicación | `position_abnormal` |
| `5-21` | Fuera de línea anormal a largo plazo | `offline_abnormal` |
| `5-17` | Reconocimiento de identidad | `driver_recognise` |
| `5-22` | Verificación dinámica | `dynamic_check` |
| `5-2` | Prohibited Enter | `rule_forbidInto_span` |
| `5-3` | Prohibited Leave Rule | `rule_forbidOut` |
| `5-7` | Regla de compensación de línea | `rule_lineOffset` |
| `5-12` | Regla clave de puntos | `rule_keypoint` |
| `5-28` | Regla de alarma agregada | `gather_alarm_rule_title` |
| `5-29` | Reglas del hotspot | `hot_area_rule_title` |
| `5-49` | (en) Early Warning Rules for Non-Key Areas | `Early_Warning_Rules_for_Non_Key_Areas` |
| `5-34` | Reglas de waypoint | `rule_way_point_statistics` |
| `5-36` | (en) Cross-regional operating rules | `Cross_regional_operating_rules` |
| `5-52` | (en) Collision Alarm Rule | `collision_alarm_rule_title` |
| `5-50` | (en) Illegal boarding and alighting rules | `Illegal_boarding_and_alighting_rules` |
| `5-13` | Regla de enlace de alarma | `rule_alarmMotion` |
| `5-16` | Nivel de alarma 2 | `alarm_fatigue_type2` |
| `5-24` | Recordatorio de manejo de alarmas | `alarm_handling_reminder` |
| `5-32` | Proteccion de Alarma | `alarm_shielded` |
| `5-33` | Reglas falsas / positivas | `rule_false_positive` |
| `5-43` | (en) Three-level Risk Rule | `threeLevelRiskRule` |
| `5-44` | (en) Classified handling of alarm violations | `alarmClassifiedHandling` |
| `5-53` | (en) Frequent Alarm Rules | `alarm_frequent` |
| `5-9` | Regla de grabación de temporizador | `rule_timerRecording` |
| `5-8` | Regla de imágenes de tiempos | `rule_timingPicture` |
| `5-10` | Regla de descarga de Wi-Fi | `rule_wifiDownload` |
| `5-30` | Reglas de tiempo de TTS | `rule_timingTts` |
| `5-37` | (en) Customized information release | `Customized_information_release` |
| `5-18` | Carretera temporal | `zsy_temporaryRoad` |
| `5-23` | Accesorio | `accessory` |
| `5-38` | Embargo a expirar | `rule_due_reminder` |
| `5-51` | Expiration Reminder | `expiration_reminder` |
| `5-54` | (en) Stop operation and prohibit operation | `outage_prohibition` |
| `5-57` | (en) Passenger Statistics | `rule_passenger_statistics` |

**Grupo `system`** — Config. Sistema (orden 12; lang `system_configuration`) — 4 permisos

| privi | etiqueta (es; `(en)`=sin traducción es) | lang |
|---|---|---|
| `663` | Config. de Sistema | `system_settings` |
| `664` | Config. Video | `video_settings` |
| `998` | (en) 809 Business Menu | `business_menu_809` |
| `997` | (en) 809 Link | `link_809` |

**Correspondencia permiso → pantalla de este módulo** (por coincidencia de etiqueta, `[inferido]`): 36→Vehículos (consulta); 47/48/49→alta/modificación/baja de vehículo (y dispositivos con 140); 643→alta de carga; 644→importar/modificar por lotes (vehículos, dispositivos, conductores); 38→Grupos; 37→Conductores; 33→Usuarios (+autorización de vehículos); 32/133→Roles; 31→Empresas; 42→Regiones; 35→Dispositivos; 34→SIM; 319→Licencias de circulación; 318→Certificados de transporte; 39→Aseguradora; 321→Reparaciones; 310→Vencimientos; 646→editar fecha fin de servicio; 903→Anuncios; 909→Funciones comunes; 888→Mantenimiento programado. **Banners y Grupos de menú personalizados no aparecen en el árbol** (sin permiso asignable).

---

## 23. Tabla resumen de endpoints del módulo

Método = el usado por el cliente (`G`=GET, `P`=POST form, `PJ`=POST `json=`, `PB`=POST body JSON, `F`=form de descarga/subida). Prefijo implícito `/` (relativo a `/808gps/` en el cliente, servido en raíz).

| Pantalla | Método | Ruta | Params / body | Respuesta clave |
|---|---|---|---|---|
| Shell | G | `StandardLoginAction_getOperationPage.action` | `vType` | `pages` AES |
| Shell/Funciones | G | `StandardLoginAction_getNavPage.action` | `clientLogin,vType=v7` | `pages` AES |
| Común | G | `StandardLoginAction_loadCompanyList.action` | `team=1` | `companys[]`,`ownCompanys[]` |
| Común | G | `StandardLoginAction_loadDriverList.action` | `type=0` | conductores |
| Común | G | `StandardLoginAction_getTopRegion.action` | — | `region` |
| Común | G | `StandardLoginAction_sessionLogin.action` | `userSession,ctype` | login sesión |
| Común | G | `StandardLoginAction_changePassword.action` | `super,id,encryptPwd,type,oldPwd` | `result` |
| Común | G | `StandardLoginAction_exitLogon.action` | `loginJsession` | `result` |
| Común | G | `StandardLoginAction_getGateStoServer.action`, `getUserVehicleExForIndex.action` | — | gateway / árbol |
| Común | P | `table_custom_filed/findByUserId`, `/merge` | `customField` | `data.customField` |
| Común | P | `WebuploaderAction_uploadFileByTypegd.action`, `ajaxAttachUploadDriverRg.action`, `clearUselessPicturesEx.action` | archivo / `urls,key` | `{result,image}` |
| Vehículos | P | `StandardVehicleAction_loadVehicles.action?type=1&vehicleManager=true` | filtros §2 | `infos[]`,`pagination` |
| Vehículos | G | `StandardVehicleAction_findVehicle.action` | `id,type` | `vehicle{}`,`relations[]` |
| Vehículos | PJ | `StandardVehicleAction_mergeVehicleNew.action` | `vehicleRestoreVehicId` + vehículo | `vehicle` |
| Vehículos | PJ | `StandardVehicleAction_quickNewVehicle.action` | `removeReplenish` | `existIdno` |
| Vehículos | PJ | `StandardCopyAction_copyVehicle.action` | `id,isSelectedModule,isCopyPass,selCompanyId,vehicleType` | `lstVehicleIdno,lstRegistVehicleIdno` |
| Vehículos | G | `StandardVehicleAction_deleteVehicle.action` / `deleteVehicles.action` | `id|ids,deldev=1|2` | `result` |
| Vehículos | G+PJ | `StandardVehicleAction_exitVehiCompany.action` | `vehiIds` + `company` | `result` |
| Vehículos | G | `StandardVehicleAction_loadCompanyList.action`, `loadOperating.action`, `getUsers.action`, `refreshVehicleInfoInfo.action` | `act,team,companyid,type,id` | listas |
| Vehículos | F | `StandardVehicleAction_excel.action`, `easyExcel.action`, `importExcel2.action`, `customImportExcel.action`, `exportTypeDes.action`, `maturityImportExcel.action` | ver §2 | xls / `{result…}` |
| Vehículos (CHINA) | G | `/vehicle_install_prove/getInstallProveInfo`, `/vehicle_install_prove/push|batchPush`, `/vehicleInstall/vehicleUnbinding` | `vehiIdNo,plateColor…` | `{data:{status,errorCode…}}` |
| Grupos | G | `StandardVehicleTeamAction_loadCompanyTeamsCount.action` | — | `infos[{id,name,parentId,level,companyId,count}]` |
| Grupos | P | `StandardVehicleTeamAction_loadVehiclesByCompany.action` | `id,name` | `infos[]` |
| Grupos | PJ | `StandardVehicleTeamAction_add.action` / `save.action?id=` | `{name,parentId}` | `{id}` |
| Grupos | G | `StandardVehicleTeamAction_delete.action` | `id` | `result` |
| Grupos | PJ | `StandardVehicleTeamAction_move.action` | `groupId|vehiIdno` + `{parentId}` | `result` |
| Grupos | PJ | `StandardVehicleTeamAction_moveSelect.action` / `removeSelect.action` | `groupId` + `{vehiIdnos}` | `result` |
| Grupos | F | `StandardVehicleTeamAction_importExcel.action` | xls | `{result,errMessage}` |
| Conductores | P | `StandardDriverAction_loadDrivers.action` | `type=1,name,types[,install,companyId]` | `infos[]` |
| Conductores | G | `findDriver`, `findVehicleDriver`, `checkCarNumberUnique`, `deleteDriver`, `deleteDrivers`, `loadCompanyList` (`StandardDriverAction_*.action`) | `id,vid,carNumber,type` | `driver`,`isUnique` |
| Conductores | PJ | `StandardDriverAction_mergeDriver.action` | ficha | `driver` |
| Conductores | P | `StandardDriverAction_resetPassword.action` | `id` | `result` |
| Conductores | F | `StandardDriverAction_importExcel.action`, `importExcelEdit.action`, `excel.action`, `exportTypeDes.action`, `easyExcel.action` | — | xls |
| Usuarios | P | `StandardUserAction_loadUsers.action?type=1&nomalCancelQueryAuthorize=true` | `name[,police]` | `infos[]` |
| Usuarios | G | `StandardUserAction_findUserAccount.action` | `id,type,showCompanyType` | `user`,`company`,`myVehicles` |
| Usuarios | PJ | `StandardUserAction_mergeUserAccount.action` | usuario | `user` |
| Usuarios | G | `StandardUserAction_deleteUserAccount.action` | `id` | `result` |
| Usuarios | G | `StandardUserAction_getOnlineClientCount.action` / `getOnlineClientList.action` | — | `onlineCount` / lista |
| Usuarios | G/PJ | `StandardUserAction_savePermitNew.action`, `savePermit.action`, `saveUserPermit.action`, `savePermit808.action`, `getPermitVehicles.action`, `getPermitUsers.action`, `findVehicle.action`, `loadCompanyVehicleList.action`, `loadCompanyList.action` | `id,isPermit,selCompanyId,vehicleType,companyId` | permisos |
| Usuarios | F | `StandardUserAction_importExcel.action`, `vehiclePermitsImportExcel.action`, `easyExcel.action`, `excel.action`, `setLogoInfosty.action`, `removeAccountPic.action` | — | — |
| Roles | P | `StandardRoleAction_loadRoles.action?type=1` | `name[,police]` | `infos[]` |
| Roles | G | `StandardRoleAction_getRolePage.action` | `police,vType` | `pages[]` (árbol §22) |
| Roles | G | `StandardRoleAction_findUserRole.action` | `id` | `role` |
| Roles | PJ | `StandardRoleAction_mergeUserRole.action` | `uid?` + `{id,name,privilege,share,chn,company{id}}` | `role` |
| Roles | G | `StandardRoleAction_deleteUserRole.action` | `id` | `result` |
| Empresas | P | `StandardCompanyAction_loadUserCompanys.action?type=1` | `name,types` | `infos[]` |
| Empresas | G | `StandardCompanyAction_findCompany.action`, `loadCompanyList.action`, `deleteCompany.action`, `batchModifyInspect.action` | `id,type,enable,ids` | — |
| Empresas | PJ | `StandardCompanyAction_mergeCompany.action`, `checkGbCodeUnquie.action?gbCode=`, `setLogoInfosEx.action`, `removeCompanyPic.action` | empresa | `company` |
| Empresas | F | `StandardCompanyAction_importExcel.action` | xls | — |
| Regiones | P | `StandardRegionAction_loadRegions.action?type=1` | `name` | `infos[]` |
| Regiones | G/PJ | `StandardRegionAction_getRegion|loadRegionList|deleteRegion|mergeRegion.action` | `id,type` | `region(s)` |
| Dispositivos | P | `StandardDeviceAction_loadDevices.action?type=1&deviceManager=true` | filtros §9 | `infos[]` |
| Dispositivos | G | `StandardDeviceAction_findDevice|deleteDevice|getDeviceCountInfo|getOnlineDeviceCount|getUnregDeviceCount|getOnlineDeviceList|getUnregDeviceList|loadCompanyList.action` | `id,batch` | contadores / listas |
| Dispositivos | PJ | `StandardDeviceAction_mergeDeviceNew.action`, `checkGbCodeUnquie.action`, `StandardCopyAction_copyDevice.action` | dispositivo | `device` |
| Dispositivos | F | `StandardDeviceAction_easyExcel.action`, `excel.action`, `customImportExcel.action` | — | xls |
| SIM | P | `StandardSIMCardInfoAction_loadSIMInfos.action?type=1` | `num,status,install,companyId` | `infos[]` |
| SIM | G/PJ | `StandardSIMCardInfoAction_findSIMInfo|mergeSIMInfo|deleteSIMInfo|copyFieldInfo|getSimCardMerchantInfoByCardNum|loadCompanyList.action` | `id,batch,cardNum` | `sim` |
| SIM | F | `StandardSIMCardInfoAction_importExcel.action`, `excel.action` | — | — |
| Lic. circulación | P | `StandardVehicleTravelAction_loadVehicleTravels.action` | `name` | `infos[]` |
| Lic. circulación | G/PJ | `…findVehicelTravel|isExistsTravel|deleteVehicelTravel|mergeVehicleTravelNew|importExcel|easyExcel.action` | `vehiId,vehiID` | — |
| Cert. transporte | P | `StandardVehicleTransportAction_loadVehicleTransports.action` | `name` | `infos[]` |
| Cert. transporte | G/PJ | `…findVehicelTransport|deleteVehicelTransport|mergeVehicleTransportNew|importExcel|easyExcel.action` | `vehiId,vehiIdno,id` | — |
| Aseguradora | P | `StandardVehicleSafeAction_loadVehicleSafes.action` | `name` | `infos[]` |
| Aseguradora | G/PJ | `…findVehicelSafe|deleteVehicelSafe|mergeVehicleSafeNew|importExcel|easyExcel.action` | `id` | — |
| Reparaciones | P | `StandardVehicleRepairAction_loadVehicleRepairs.action?type=1` | `name` | `infos[]` |
| Reparaciones | G/PJ | `…findVehicelRepair|isExitsRepairRecord|deleteVehicelRepair|mergeVehicleRepair.action` | `id,vehiIDNO` | — |
| Mant. programado | P | `/upkeep_manage/list` | paginación | `infos[]` (sobre nuevo) |
| Mant. programado | G/P | `/upkeep_manage/getUpkeepById`, `/merge`, `/delete`, `/export` | `id,toMap` | — |
| Vencimientos | P | `StandardVehicleAction_loadVehicleMaturitys.action?type=1` | `name,begin,end,maturityType` | `infos[]` |
| Vencimientos | PJ | `StandardVehicleAction_editVehicleMaturitys.action` | fechas por vehículo | `result` |
| Anuncios | P | `StandardAnnouncementNoticeAction_loadInfo.action` | `name` | `infos[]` |
| Anuncios | G/PJ | `…findInfo|addInfo|delInfo.action` | `id,type` | — |
| Banners | P | `StandardBannerManagementAction_loadBanner.action` | `name` | `infos[]` |
| Banners | G/PJ | `…findBanner|bannerOperat|count|judgmentSort|delBanner.action`, `DeviceAction_isPoliceSystem.action` | `id,position,sort` | — |
| Grupos de menú | P | `/custom/menu/selectList` | `{id?}` | `infos[]` |
| Grupos de menú | P / G | `/custom/menu/insert`, `/update`; `/custom/menu/deleteById?id=` | `{groupName,groupValue,id}` | — |
| Funciones comunes | P/PB | `/common/use/function/selectList`, `/insert`, `/updateOrder`, `/deleteBy` | ver §20 | `data{}` |
| Autoridades reg. | P/G/PJ | `StandardRegulatoryAuthoritiesAction_loadDepartmentInfo|findDepartmentInfo|mergeDepartmentInfo|delDepartmentInfo|loadApprovalProcess.action` | `id,name` | — |
| OTA | G/PJ | `StandardUpgradeAction_findUpgrade|mergeUpgrade.action`, `StandardUpgradeSuBiaoAction_*` | `id` | — |
| Entrega de turno | PJ/G | `/handOver/save`, `/handOver/getOne`, `/handOver/forward` | `userId,startRecords` | — |
| Selectores | G | `StandardCooperateAction_*`, `StandardLineAction_*`, `StandardICCardAction_loadICCards.action`, `StandardLoginAction_getUserVehicleExForIndex.action` | — | otros módulos |
| Dispositivos (cliente→C++) | PB | `2/74` en servidor de medios (Yunnan «emitido al dispositivo») | — | CHINA |

---

## 24. Riesgos y huecos

**Seguridad (no replicar)**
1. **Borrados y mutaciones por GET** (`delete*`, `batchModifyInspect`, `exitLogon`, `saveUserPermit`…): CSRF/prefetch; sin idempotencia ni auditoría visibles.
2. **Contraseñas = MD5 sin sal** calculado en cliente y enviado en query string (`changePassword?encryptPwd=…&oldPwd=…`) y en el body de empresas/usuarios; contraseña por defecto `000000`; política fuerte solo si `isCheck==1`.
3. `findVehicle` devuelve **`loginPwd` (hash)** al navegador; `upgradeInfo` maneja `dPwd` en claro; token de «installProve» **hardcodeado** en JS; `Status` expone **id de sesión** (`sn`) de usuarios y permite expulsar con `loginJsession`.
4. Exportaciones envían `jsession` en el cuerpo del form oculto; listados aceptan GET (sesión por cookie/jsession sin cabecera `Authorization`).
5. **XSS**: anuncios guardan HTML (`contenteditable`) con `htmlEscape` solo en cliente; banners/logos aceptan URLs arbitrarias http(s).
6. Autorización mayormente en cliente (`isAdmin()`, `isPermit`): el servidor debe validar todo; permisos 662/680 invertidos (ausencia = concesión) es una trampa de migración.
7. `pages` de menú cifradas con AES-ECB y **clave fija** pública en el JS (ofuscación, no seguridad).

**Funcionales / de datos**
8. Sentinelas de fecha (`1970-01-01`, `1969-12-31`) y textos de estado localizados en chino en `loadVehicleMaturitys`; hay que normalizar a `null` + enums.
9. Nombres de API engañosos: `checkCarNumberUnique.isUnique==true` significa «ya existe»; `Unquie` mal escrito; `repairFee` ×100; ids de empresa como string (`"*_0"`…) en `loadCompanyList` frente a int en otros listados.
10. Listados con `rp` ignorado en GET (devolvió 10); paginación del servidor no documentada → fijar contrato.
11. Cascadas: borrar empresa/flota/rol/dispositivo/SIM/conductor depende del servidor (instalado ⇒ bloqueo en UI, pero **no hay verificación de cascada en cliente para empresas**); borrar vehículo con `deldev` 1/2.
12. Reglas duplicadas cliente/servidor: máx. 300 de velocidad, 200 dispositivos/lote, ≤2 dispositivos/vehículo, ≤6 sensores temp., ≤1024 caracteres de menú, ≤10 funciones comunes, ≤3 banners/posición, 20 dígitos GB; `checkVehiParam` no valida `payBegin` salvo por la lista de obligatorios.
13. Condición siempre verdadera `str.indexOf(',501,')||…` al guardar roles (añade `50` siempre) — comportamiento a confirmar con backend.
14. Tabla de vehículos soporta personalización por usuario (`/table_custom_filed`) pero el clon debe definirla (qué guarda: lista de columnas **ocultas**).
15. Muchas ramas por cliente concreto (`isShanghaiBaitengfa`, `isXinTianDi`, `isZSYRoadList`, `isHuanQi`, Yunnan, Xinjiang, Wuxi, police `pageType=2`): decidir cuáles se descartan.

**Huecos de este análisis**
- Formas de `infos[]` de **Conductores, Anuncios, Banners, Regiones, Grupos de menú, Mantenimiento programado, Licencias/Transporte/Aseguradora/Reparaciones** solo por código (listas vacías o sin registros en el servidor de prueba; `findX` sin id disponible no consultados).
- `StandardVehicleTeamAction_loadVehiclesByCompany` params exactos por modo (asignados/libres) deducidos de `params` id/name; semántica de niveles 3 y 4 de `company.level`.
- Significado de `aesEncrypt` y `isOnline`/`lup` en el listado de usuarios; `adminPermission`/`serverPermission`.
- Privilegios que gobiernan **Banners** y **Grupos de menú personalizados** (no están en el árbol de roles).
- Plantillas Excel (cabeceras exactas) no descargadas (son POST de descarga); lista completa de claves `lang` de errores de import (`parent.lang[rowKey]`).
- Catálogos (`getTerminalTypes`, `factoryType`, `TtxCommonType.*`, `getVehicleType`, países/regiones chinas `country.js` 540 KB) solo parcialmente volcados.
- Formularios de otros módulos reutilizados por `SelectInfo` (rutas, líneas, educación, cooperativos) no documentados aquí.
