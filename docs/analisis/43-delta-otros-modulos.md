# 43 - Delta de otros módulos (espejo autenticado)

> Solo lectura; sin llamadas al servidor. Fuentes: `.analysis/mirror_auth` (829 archivos nuevos, `nuevos_con_sesion.txt`), `lang_es.js` (`(EN)` = clave ausente en es, se usó `lang_en.js`; `[clave]` = sin texto), `api/navpages.json`. Extracción determinista (scripts en el scratchpad de la sesión): parser de `flexPanel tabs {display,name,type,length}`, `colModel`, `<input>`, `push({id,name})`, rutas `*.action` + verbo (`jsonGet*`/`jsonPost*`/`$.ajax`; `?` = no determinable estáticamente), `data.x=` (payload) y `json.x` (respuesta leída). Todo es **confirmado en código** salvo lo marcado «inferido». No hay verificación en vivo (prohibida en esta tarea): nombres de respuesta son los que lee el JS, no una muestra real.
> Alcance estático = cadena más corta de referencias html/js desde una entrada de `navpages.json` (se ignora `public.js`); existir una cadena NO implica visible: ver flags de login.

## Resumen por módulo

| Módulo | Nuevas pant. | En menú real (navpages) | Condición de aparición | China |
|---|---|---|---|---|
| wisdomCarManagement | 37 diálogos | Sí (`wisdomCar`, 106 entradas) | listas padre del menú | Mixto |
| whManagement | 17 (9 huérfanas) | **No** | `isChemicals` (login) + mapa Baidu; árbol Location | Sí |
| ElectronicWaybillManagement | 15 | Sí (`waybill`) | `isZSYRoadList` | No |
| DirtTruckManagement | 8 | Sí (`dirtTruck`) | cuenta con módulo escombros | Sí |
| PoliceManagement | 5 | **No** | `isPolice`/`policeOperation` | Sí |
| HelpCenter / SafeProduct | 4 / 1 | **No** (portal `helpcenter.html`) | prelogin | Proveedor |
| xtdManagement | 2 | **No** | `isXinTianDi` | Sí |
| EduManagement | 1 | **No** | cadena genérica, módulo no habilitado | Probable |
| SupervisionReportChengWei | 2 | Sí (vía reportes `supervision_chengwei_*`) | | Sí |
| open (player) | 4 | **No** (API abierta) | `open/webApi.html` | No |
| mobile | 2 | **No, código muerto** (refs comentadas) | nunca | Sí |
| CountryPage, AlarmTrack, selectVehicle, safety-monitor, zh-screen | 1 c/u | diálogos de pantallas ya en menú (zh-screen: pantalla grande fuera del menú) | | No |
| TrackManagement, ttxvideo | 5 / 2 | solapa con bloques Track/Video (incluidos por completitud) | | No |
| js/commonFile.js, vehicleTeamTree.js, ttx-upload.js, CountryPage/areaCodes.js | utilidades | n/a | | |

Total: 110 pantallas/diálogos HTML documentados (+ 118 js asociados parseados); 173 rutas `.action` distintas, 127 no citadas en `docs/analisis/*.md`.

## wisdomCarManagement  (37 pantallas/diálogos nuevos)

- **Qué es**: Taxi / transporte inteligente + evaluación y crédito (norma JT/T 905) + auditoría
- **Alcanzable**: SI: 106 entradas de menú (`wisdomCar`); estos 37 diálogos se abren desde esas listas
- **China-específico**: Mixto: formularios CRUD genéricos (planes, umbrales, ciclos, índices); tarifas, estaciones de llamada, 809/905 y crédito regulatorio son China


### `wisdomCarManagement/Appointment_distribution.html` · Ver Appointment distribution (EN)

- Alcance: cadena estática Appointment_distribution.html <- emergency_dispatch_execution.js <- emergency_dispatch_execution.html · doc 26/27: SI · args URL: `deliveryMethod, schedulingId, vehicleNo, vehiids`
- Campos (flexPanel): Hora de emisión `startTime` (input/20)
- Obligatorios (inferido de checks `name==`): `cycleName`, `endTime`, `startTime`
- Validación: helpers: WdatePicker · mensajes: Informacion Basica / No puede estar vacio!

### `wisdomCarManagement/Changes_over_the_years.html` · Cambios a lo largo de los años

- Alcance: cadena estática Changes_over_the_years.html <- Changes_in_driver_credibility_over_years.js <- Changes_in_driver_credibility_over_years.html · doc 26/27: SI · args URL: `id, versionId, versionType`
- Endpoints: GET `StandardIndexManageAction_ChangesOverYears.action` ?type
- Respuesta (campos leídos): `gradeDistribution`, `infos`, `years`

### `wisdomCarManagement/Credit_information.html` · Crear Información crediticia

- Alcance: cadena estática Credit_information.html <- Enterprise_credit_information_release.js <- Enterprise_credit_information_release.html · doc 26/27: SI · args URL: `id, type, versionType`
- Campos (flexPanel): tname `driver` (/20); Título `title` (input/64); Tipo `infoType` (/9); Resultados de la evaluación `resultId` (/64); Descripción `description` (textArea/64)
- Opciones: `getBadRecordType`: 0=No hay servicio después de un pedido exitoso, 1=No informado después de completar el servicio | `getInfoType`: 0=Resultados de la evaluación, 1=Buen comportamiento, 2=Información incorrecta del material
- Obligatorios (inferido de checks `name==`): `description`, `driver`, `infoType`, `title`
- Validación: helpers: enterDigital, cleanSpelChar · mensajes: Informacion Basica / Información incorrecta del material / No puede estar vacio! / Porfavor Elegir Empresa! / Sel Emp. / Seleccionado:
- Endpoints: GET `StandardIndexManageAction_LoadOneEvaluationItems.action` ?id; GET `StandardIndexManageAction_mergeEvaluationItems.action` ?id
- Payload leído de JS (`data.*=`): `description`, `driverId`, `infoType`, `resultId`, `title`, `versionType`

### `wisdomCarManagement/Driver_index_classification_info.html` · Crear Información de clasificación del índice

- Alcance: cadena estática Driver_index_classification_info.html <- Driver_index_classification_management.js <- Driver_index_classification_management.html · doc 26/27: SI · args URL: `id, type, versionType`
- Campos (flexPanel): Nombre de clase de indicador `indicatorClassName` (input/20); Versión del indicador `indicatorVersion` (/20); Total_score_number `totalScore` (input/3); Puntuación asignada `assignedScore` (input/3); Notas `remark` (textArea/64)
- Obligatorios (inferido de checks `name==`): `indicatorClassName`, `indicatorVersion`, `totalScore`
- Validación: helpers: enterDigital, cleanSpelChar · mensajes: Informacion Basica / No puede estar vacio! / No puede ser menor que los puntos asignados / Seleccionado: / Versión del indicador / ¡Nombre ha sido usado!
- Endpoints: GET `StandardDriverEvaluationAction_loadOneIndexClassification.action` ?id; POST `StandardDriverEvaluationAction_mergeIndexClassification.action` ?id; GET `StandardDriverEvaluationAction_checkClassificationName.action` ?name
- Payload leído de JS (`data.*=`): `assignedScore`, `classificationType`, `indicatorClassName`, `indicatorVersionId`, `remark`, `totalScore`
- Respuesta (campos leídos): `indicatorVersion`, `isExistName`

### `wisdomCarManagement/Driver_warning_threshold_info.html` · Crear Umbral de advertencia

- Alcance: cadena estática Driver_warning_threshold_info.html <- Driver_warning_threshold_setting.js <- Driver_warning_threshold_setting.html · doc 26/27: SI · args URL: `id, type, versionType`
- Campos (flexPanel): Nombre del umbral de alerta temprana `thresholdName` (input/20); Clase de indicadores `indexClassification` (/20); Puntuación de alerta temprana `warningScore` (input/3); Tipo de recordatorio `reminderType` (/3); Fundador `founder` (input);  `none` (/64); Notas `description` (textArea)
- Opciones: `getReminderType`: 0=SMS
- Obligatorios (inferido de checks `name==`): `founder`, `indexClassification`, `reminderType`, `thresholdName`, `warningScore`
- Validación: helpers: enterDigital, cleanSpelChar · mensajes: Informacion Basica / No puede estar vacio! / No se pueden exceder los puntos asignados / Seleccionado: / Seleccionar clase de indicador / ¡Nombre ha sido usado!
- Endpoints: GET `StandardIndexManageAction_loadOneWarningThreshold.action` ?id; POST `StandardIndexManageAction_mergeWarningThreshold.action` ?id; GET `StandardIndexManageAction_checkWarningThresholdName.action` ?name
- Payload leído de JS (`data.*=`): `description`, `founder`, `indexClassificationId`, `reminderType`, `thresholdName`, `versionType`, `warningScore`
- Respuesta (campos leídos): `indexClassification`, `isExistName`

### `wisdomCarManagement/Enterprise_warning_threshold_info.html` · Crear Umbral de advertencia

- Alcance: cadena estática Enterprise_warning_threshold_info.html <- Enterprise_warning_threshold_setting.js <- Enterprise_warning_threshold_setting.html · doc 26/27: no · args URL: `id, type, versionType`
- Campos (flexPanel): Nombre del umbral de alerta temprana `thresholdName` (input/20); Clase de indicadores `indexClassification` (/20); Puntuación de alerta temprana `warningScore` (input/3); Tipo de recordatorio `reminderType` (/3); Fundador `founder` (input);  `none` (/64); Notas `description` (textArea)
- Opciones: `getReminderType`: 0=SMS
- Obligatorios (inferido de checks `name==`): `founder`, `indexClassification`, `reminderType`, `thresholdName`, `warningScore`
- Validación: helpers: enterDigital · mensajes: Informacion Basica / No puede estar vacio! / No se pueden exceder los puntos asignados / Seleccionado: / Seleccionar clase de indicador / ¡Nombre ha sido usado!
- Endpoints: GET `StandardIndexManageAction_loadOneWarningThreshold.action` ?id; POST `StandardIndexManageAction_mergeWarningThreshold.action` ?id; GET `StandardIndexManageAction_checkWarningThresholdName.action` ?name
- Payload leído de JS (`data.*=`): `description`, `founder`, `indexClassificationId`, `reminderType`, `thresholdName`, `versionType`, `warningScore`
- Respuesta (campos leídos): `indexClassification`, `isExistName`

### `wisdomCarManagement/Evaluation_cycle_info.html` · Crear Ciclo de evaluación

- Alcance: cadena estática Evaluation_cycle_info.html <- Driver_evaluation_cycle.js <- Driver_evaluation_cycle.html · doc 26/27: SI · args URL: `id, type, versionType`
- Campos (flexPanel): Nombre del ciclo `cycleName` (input/32); Descripcion `description` (input/32); Hora de inicio de la evaluación `startTime` (input/20); Hora de finalización de la evaluación `endTime` (input/20)
- Obligatorios (inferido de checks `name==`): `cycleName`, `endTime`, `startTime`
- Validación: helpers: cleanSpelChar, WdatePicker · mensajes: Informacion Basica / Intervalo de tiempo no válido / No puede estar vacio! / ¡Nombre ha sido usado!
- Endpoints: GET `StandardDriverEvaluationAction_checkCycleName.action` ?versionName; GET `StandardDriverEvaluationAction_loadOneEvaluationCycle.action` ?id; GET `StandardDriverEvaluationAction_mergeEvaluationCycle.action` ?id
- Payload leído de JS (`data.*=`): `cycleName`, `description`, `endTime`, `startTime`, `versionType`
- Respuesta (campos leídos): `isExistName`

### `wisdomCarManagement/Evaluation_index.html` · Índice de evaluación

- Alcance: cadena estática Evaluation_index.html <- Driver_evaluation_plan_management.js <- Driver_evaluation_plan_management.html · doc 26/27: SI · args URL: `id, indicatorVersionName, versionType`
- Validación: regex: `/^complete$/` `/^(complete|loaded)$/` `/^-?\d+$/`
- Endpoints: ? `StandardDriverEvaluationAction_loadEvaluationIndex.action` ?type
- Respuesta (campos leídos): `android`, `ios`, `os`

### `wisdomCarManagement/Freight_plan_infoEx.html` · Crear Plan de transporte

- Alcance: cadena estática Freight_plan_infoEx.html <- Freight_plan_management.js <- Freight_plan_management.html · doc 26/27: SI · args URL: `id, type`
- Campos (flexPanel): Nombre del proyecto `projectName` (input/32); Nivel de ingresos del residente `residentIncomeLevel` (input/20); Nivel de ingresos del conductor `driversIncomeLevel` (input/20); condición del tráfico `trafficCondition` (input/20); Calidad de servicio `serviceQuality` (input/20); Tiempo de activación del parámetro `validPeriod` (input/20); Desde la noche `nightTimeStart` (input/20); Parada nocturna `nightTimeEnd` (input/20); Kilometraje inicial `startMileage` (input/5); Kilómetros adicionales (continuos) de tarifa `markUpKilometers` (input/5); Kilómetro de ida `oneWayKilometer` (input/5); Kilómetro de adherencia de aire secundario `secondaryAirPostedKilometers` (input/5); Precio unitario de ida y vuelta del día `dayTripPrice` (input/5); Precio unitario de ida y vuelta nocturno `nightTripPrice` (input/5); Precio unitario de ida y vuelta pico `peakTripPrice` (input/5); Precio unitario de ida durante el día `dayOneWayPrice` (input/5); Precio nocturno de ida `nightOneWayPrice` (input/5); Precio unitario máximo de ida `peakOneWayPrice` (input/5); El precio unitario por segunda vez durante el día `daySecondTimePrice` (input/5); Precio unitario de la segunda pegatina de aire por la noche `nightSecondTimePrice` (input/5); Precio unitario de etiqueta vacía por segundo tiempo pico `peakSecondTimePrice` (input/5); Precio inicial durante el día `dayStartPrice` (input/5); Precio de inicio nocturno `nightStartPrice` (input/5); Precio inicial máximo `peakStartPrice` (input/5); Precio unitario por tiempo de espera durante el día `dayWaitingTimePrice` (input/5); Precio unitario para el tiempo de espera nocturno `nightWaitingTimePrice` (input/5); Precio unitario del tiempo de espera pico `peakWaitingTimePrice` (input/5); Recargo por combustible `fuelSurcharge` (input/5); Tiempo de espera libre `freeWaitingTime` (input/32); Tiempo de marcado `markupTime` (input/32); Cancelar millas sin esperar `cancelMilesWithoutWaiting` (input/20); Unidad de tiempo utilizada para la carrera `unitTimeUsedForStroke` (input/20); El tiempo de marcado se convierte en kilometraje `markupTimeConvertedIntoMileage` (input/5); Velocidad de conmutación `switchingSpeed` (input/5); método de impresión `printingMethod` (/32); Configuración unidireccional `oneWaySetting` (/20); Configuración de tiempo `timingSettings` (/20); Configuración de trazo `strokeSetting` (/20); Hora de inicio pico uno `peakOneStartTime` (input/20); Hora máxima de finalización `peakOneEndTime` (input/20); Hora de inicio del pico dos `peakTwoStartTime` (input/20); Hora de finalización de la hora pico `peakTwoEndTime` (input/20)
- Obligatorios (inferido de checks `name==`): `dayOneWayPrice`, `daySecondTimePrice`, `dayStartPrice`, `dayTripPrice`, `dayWaitingTimePrice`, `fuelSurcharge`, `markUpKilometers`, `markupTimeConvertedIntoMileage`, `nightOneWayPrice`, `nightSecondTimePrice`, `nightStartPrice`, `nightTripPrice`, `nightWaitingTimePrice`, `oneWayKilometer`, `peakOneWayPrice`, `peakSecondTimePrice`, `peakStartPrice`, `peakTripPrice`, `peakWaitingTimePrice`, `secondaryAirPostedKilometers`, `startMileage`, `switchingSpeed`
- Validación: helpers: enterDigital, WdatePicker · mensajes: Informacion Basica / Información de flete / No puede estar vacio! / No puede ser mayor que / Precio unitario de etiqueta vacía por segundo tiempo pico / Repetir
- Endpoints: GET `StandardFreightManageAction_checkProjectName.action` ?id; GET `StandardFreightManageAction_loadOneFreightPlan.action` ?id; GET `StandardFreightManageAction_mergeFreightPlan.action` ?id
- Payload leído de JS (`data.*=`): `cancelMilesWithoutWaiting`, `dayOneWayPrice`, `daySecondTimePrice`, `dayStartPrice`, `dayTripPrice`, `dayWaitingTimePrice`, `driversIncomeLevel`, `freeWaitingTime`, `fuelSurcharge`, `markUpKilometers`, `markupTime`, `markupTimeConvertedIntoMileage`, `nightOneWayPrice`, `nightSecondTimePrice`, `nightStartPrice`, `nightTimeEnd`, `nightTimeStart`, `nightTripPrice`, `nightWaitingTimePrice`, `oneWayKilometer`, `oneWaySetting`, `peakOneEndTime`, `peakOneStartTime`, `peakOneWayPrice`, `peakSecondTimePrice`, `peakStartPrice`, `peakTripPrice`, `peakTwoEndTime`, `peakTwoStartTime`, `peakWaitingTimePrice`
- Respuesta (campos leídos): `isUnique`

### `wisdomCarManagement/Grade_distribution.html` · Distribución de calificaciones

- Alcance: cadena estática Grade_distribution.html <- Corporate_annual_reputation_distribution.js <- Corporate_annual_reputation_distribution.html · doc 26/27: SI · args URL: `cycleId, versionId, versionType`
- Endpoints: GET `StandardIndexManageAction_loadReputationDistribution.action` ?type
- Respuesta (campos leídos): `levelName`, `name2Nunber`

### `wisdomCarManagement/Index_item_info.html` · Crear Elemento de índice

- Alcance: cadena estática Index_item_info.html <- Driver_index_item_management.js <- Driver_index_item_management.html · doc 26/27: SI · args URL: `id, type, versionType`
- Campos (flexPanel): Nombre del elemento de índice `indexItemName` (input/20); Clase de indicadores `indexClassification` (/20); Total_score_number `totalScore` (input/3); Atributos de puntuación `scoringAttributes`; Método de medición `measurementMethod`; Valor de puntuación `scoringValue` (input/3); Descripción de la calificación `ratingDescription` (textArea/64)
- Obligatorios (inferido de checks `name==`): `indexClassification`, `indexItemName`, `scoringValue`, `totalScore`
- Validación: helpers: enterDigital, cleanSpelChar · mensajes: Informacion Basica / La puntuación no puede ser mayor que la puntuación total / La relación de puntos no puede exceder los 100 / No puede estar vacio! / Seleccionado: / Seleccionar clase de indicador
- Endpoints: GET `StandardDriverEvaluationAction_loadOneIndexItemName.action` ?id; POST `StandardDriverEvaluationAction_mergeIndexItemName.action` ?id; GET `StandardDriverEvaluationAction_checkIndexItemName.action` ?name
- Payload leído de JS (`data.*=`): `indexClassificationId`, `indexItemName`, `itemType`, `measurementMethod`, `ratingDescription`, `scoringAttributes`, `scoringValue`, `totalScore`
- Respuesta (campos leídos): `indexClassification`, `isExistName`

### `wisdomCarManagement/Indicator_version_details.html` · Crear Versión del indicador del controlador

- Alcance: cadena estática Indicator_version_details.html <- Driver_indicator_version_management.js <- Driver_indicator_version_management.html · doc 26/27: SI · args URL: `id, type, versionType`
- Campos (flexPanel): Nombre de Version `versionName` (input/20); Puntuación inicial `initialScore` (input/3); Puntuación asignada `assignedScore` (input/3); Notas `remark` (textArea/64)
- Obligatorios (inferido de checks `name==`): `Evaluation_item_description`, `initialScore`, `versionName`
- Validación: helpers: enterDigital, cleanSpelChar · mensajes: Informacion Basica / No puede estar vacio! / No puede ser menor que los puntos asignados / ¡La licencia del vehículo ya existe! / ¡Nombre ha sido usado!
- Endpoints: GET `StandardDriverEvaluationAction_checkVersionName.action` ?versionName; GET `StandardDriverEvaluationAction_LoadOneIndicatorVersion.action` ?id; GET `StandardVehicleTravelAction_isExistsTravel.action` ?vehiID; GET `StandardDriverEvaluationAction_mergeIndicatorVersion.action` ?id
- Payload leído de JS (`data.*=`): `assignedScore`, `initialScore`, `remark`, `versionName`, `versionType`
- Respuesta (campos leídos): `isExistName`

### `wisdomCarManagement/Passenger_bad_record_info.html` · Crear Registro incorrecto del pasajero

- Alcance: cadena estática Passenger_bad_record_info.html <- Passenger_bad_record.js <- passenger_bad_record.html · doc 26/27: no · args URL: `id, type`
- Campos (flexPanel): pasajero `passenger` (/20); operador `operator` (input/64); Tiempo de funcionamiento `operatorTime` (input/9); Tipo de registro incorrecto `badRecordType` (/64); Notas `remark` (textArea/64)
- Opciones: `getBadRecordType`: 0=Cancelación de llamada, 1=Incumplimiento de llamada
- Obligatorios (inferido de checks `name==`): `badRecordType`, `operator`, `operatorTime`, `passenger`
- Validación: helpers: enterDigital, WdatePicker · mensajes: Informacion Basica / No puede estar vacio! / Sel pasajeros / Seleccionado:
- Endpoints: GET `StandardBadRecordAction_findPassengerRecord.action` ?id; GET `StandardBadRecordAction_mergePassengerRecord.action` ?id
- Payload leído de JS (`data.*=`): `badRecordType`, `operator`, `operatorTime`, `passengerId`, `remark`

### `wisdomCarManagement/Score_breakdown.html` · Desglose del puntaje de evaluación

- Alcance: cadena estática Score_breakdown.html <- Driver_Credit_File.js <- Driver_Credit_File.html · doc 26/27: SI · args URL: `id, versionType`
- Validación: regex: `/^complete$/` `/^(complete|loaded)$/` `/^-?\d+$/`
- Endpoints: ? `StandardDriverEvaluationAction_loadScoreBreakdown.action` ?type
- Respuesta (campos leídos): `android`, `ios`, `os`

### `wisdomCarManagement/Score_details.html` · Crear Detalles de la puntuación

- Alcance: cadena estática Score_details.html <- enterprise_evaluation_score_record.js <- enterprise_evaluation_score_record.html · doc 26/27: SI · args URL: `id, type, versionType`
- Campos (flexPanel): Versión del indicador `indexVersion` (/20); Clasificación de índice `indexClass` (/64); Elemento de índice `indexItem` (/64); tname `driver_name` (/20); Hora de evaluación `evaluationTime` (input/64); Valor en puntos `pointValue` (input/64); Desc: `description` (input/64)
- Opciones: `loadSafeInfo`: indexVersion[i].id=indexVersion[i].versionName, indexClassList[i].id=indexClassList[i].indicatorClassName, indexItemList[i].id=indexItemList[i].indexItemName
- Obligatorios (inferido de checks `name==`): `address`, `content`, `driver_name`, `evaluationTime`, `remark`
- Validación: helpers: cleanSpelChar, WdatePicker · mensajes: Elemento indicador no seleccionado / Informacion Basica / No puede estar vacio! / Sel Emp. / Seleccionado: / Seleccionar el controlador
- Endpoints: GET `StandardDriverEvaluationAction_loadOneScoreRecord.action` ?id; GET `StandardDriverEvaluationAction_mergeScoreRecord.action` ?id
- Payload leído de JS (`data.*=`): `description`, `driverId`, `evaluationTime`, `indexItemId`
- Respuesta (campos leídos): `indexClassMap`, `indexItemMap`, `indexVersion`, `pointValueMap`

### `wisdomCarManagement/Shift_configuration_details.html` · Crear Shift time configuration (EN)

- Alcance: cadena estática Shift_configuration_details.html <- Shift_time_configuration.js <- Shift_time_configuration.html · doc 26/27: SI · args URL: `id, type`
- Campos (flexPanel): Placa `plateNumber` (input/32); Inicio `startTime` (input/20); Finalizo `endTime` (input/20)
- Obligatorios (inferido de checks `name==`): `endTime`, `plateNumber`, `startTime`
- Validación: helpers: WdatePicker · mensajes: Informacion Basica / No puede estar vacio! / Sel Vehiculo
- Payload leído de JS (`data.*=`): `endTime`, `id`, `startTime`, `vehiId`

### `wisdomCarManagement/TaxiPhoneOrderManagement/Smart_call_station_info.html` · Crear Información de la estación de llamada inteligente

- Alcance: cadena estática Smart_call_station_info.html <- Smart_call_station.js <- Smart_call_station.html · doc 26/27: SI · args URL: `id, type`
- Campos (flexPanel): Abreviatura de la estación de llamada `name` (input/32); Número de estación de llamada `num` (input/32); Ubicación de la estación de llamada `position` (input/32); Teléfono de la estación de llamada `phone` (input/32); Ruta cercana `nearbyRoute` (input/32); Notas `remark` (textArea/32)
- Obligatorios (inferido de checks `name==`): `name`, `nearbyRoute`, `num`, `phone`, `position`
- Validación: helpers: enterDigital, cleanSpelChar · mensajes: Informacion Basica / No puede estar vacio! / Seleccionar ubicación
- Endpoints: GET `StandardLocationInfoAction_singleLocationInfo.action` ?type,id; GET `StandardLocationInfoAction_mergeCallStationInfo.action` ?id
- Payload leído de JS (`data.*=`): `locationDescription`, `locationName`, `locationPosition`, `nearbyRoute`, `num`, `phone`, `remark`

### `wisdomCarManagement/TaxiPhoneOrderManagement/audit_abnormal_entry.html` · Auditar entrada anormal

- Alcance: cadena estática audit_abnormal_entry.html <- audit_task_management.js <- audit_task_management.html · doc 26/27: SI · args URL: `id, type`
- Campos (flexPanel): Placa `vehiIdno` (input/32); Controlador `driver` (input/32); Número de licencia de conducir `licenseNumber` (input/32); Tipo de excepción `exceptionType` (/32); parent.lang.Driving_speed+parent.lang.labelKmPerHour `drivingSpeed` (input/6); Dirección de conducción `drivingDirection` (input/32); [position] `position` (input/32); Hora de inspección `inspectionTime` (input/32); Estado `handlingSituation` (input/32)
- Opciones: `getExceptionType`: 0=Vehículo desguazado, 1=Vehículos sin revisión anual, 2=Otro
- Obligatorios (inferido de checks `name==`): `driver`, `exceptionType`, `inspectionTime`, `position`, `vehiIdno`
- Validación: helpers: enterDigital, WdatePicker · mensajes: Informacion Basica / No puede estar vacio! / Sel Vehiculo / Seleccionar el controlador / Seleccionar ubicación
- Endpoints: POST `StandardAuditSystemAction_auditAbnormalEntry.action`
- Payload leído de JS (`data.*=`): `auditTaskID`, `driver`, `drivingDirection`, `drivingSpeed`, `exceptionType`, `handlingSituation`, `inspectionTime`, `licenseNumber`, `position`, `vehiId`

### `wisdomCarManagement/TaxiPhoneOrderManagement/common_car_appointment_locations_info.html` · Crear Información de la ubicación de la cita del coche

- Alcance: cadena estática common_car_appointment_locations_info.html <- common_car_appointment_locations.js <- common_car_appointment_locations.html · doc 26/27: SI · args URL: `id, type`
- Campos (flexPanel): Nombres de lugares comunes `name` (input/32); Ubicación común `position` (input/32); Tipo de ubicación común `type` (input/32); Teléfono de ubicación de uso frecuente `phone` (input/32); Notas `remark` (textArea/32)
- Obligatorios (inferido de checks `name==`): `name`, `phone`, `position`, `type`
- Validación: helpers: enterDigital, cleanSpelChar · mensajes: Informacion Basica / No puede estar vacio! / Seleccionar ubicación
- Endpoints: GET `StandardLocationInfoAction_singleLocationInfo.action` ?type,id; GET `StandardLocationInfoAction_mergeLocationInfo.action` ?id
- Payload leído de JS (`data.*=`): `locationDescription`, `locationName`, `locationPosition`, `locationType`, `phone`, `remark`

### `wisdomCarManagement/TaxiPhoneOrderManagement/range_select_vehicle.html` · range_select_vehicle

- Alcance: cadena estática range_select_vehicle.html <- emergency_dispatch_execution.js <- emergency_dispatch_execution.html · doc 26/27: no · args URL: `id, jingdu, pos, reassignment, type, weidu`
- Opciones: `initVehiStatus`: -1=TODOS, 0=Vacío, 1=Camión pesado
- Validación: mensajes: Vacío / ¡No seleccioné grabar información!
- Payload leído de JS (`data.*=`): `abbr`, `companyName`, `deviceIdno`, `driver`, `emptyOrHeavy`, `gpsTime`, `idno`, `index`, `location`, `parentId`
- Respuesta (campos leídos): `infos`, `pagination`, `push`
- Sin formulario ni endpoints propios (contenedor/visor)

### `wisdomCarManagement/TaxiPhoneOrderManagement/schedule_record_details.html` · Schedule Record Details (EN)

- Alcance: cadena estática schedule_record_details.html <- emergency_dispatch_records.js <- emergency_dispatch_records.html · doc 26/27: SI · args URL: `emergencySend, id, pos, reassignment, type`
- Opciones: `initVehiRanges`: -1=TODOS, 1=Evaluated (EN), 0=Not rated (EN) | `initVehiStatus`: -1=TODOS, 0=Delivered successfully (EN), 1=Failed (EN) | `loadQuery`: $('#toolbar-search .search-input').val()=vehiIdno, $('#hidden-status2').val()=status2, $('#hidden-status').val()=status | `initOperatingStatus`: 0=, 1=Vacío, 2=Camión pesado
- Validación: mensajes: Vacío
- Sin formulario ni endpoints propios (contenedor/visor)

### `wisdomCarManagement/TaxiPhoneOrderManagement/selectInfo.html` · Seleccionar Ubicaciones de citas de autos comunes

- Alcance: cadena estática selectInfo.html <- taxiPhoneOrder.js <- taxiPhoneOrder.html · doc 26/27: SI · args URL: `id, pos, reassignment, type`
- Opciones: `initVehiRanges`: 1000=1KM, 2000=2KM, 4000=4KM, 5000=5KM, 0=Ilimitado | `initVehiStatus`: -1=TODOS, 0=Vacío, 1=Camión pesado | `loadPage`: $('#hidden-status').val()=status | `loadQuery`: $('#toolbar-search .search-input').val()=name, $('#hidden-ranges').val()=ranges, $('#hidden-status').val()=status
- Validación: mensajes: Filtrado de alcance / Ilimitado / Seleccionar / Vacío / ¡No seleccioné grabar información!
- Endpoints: ? `StandardApiAction_loadOrderVehicle.action` ?jsession

### `wisdomCarManagement/TaxiPhoneOrderManagement/selectLocation.html` · selectLocation

- Alcance: cadena estática selectLocation.html <- common_car_appointment_locations_info.js <- common_car_appointment_locations_info.html · doc 26/27: SI · args URL: `locationDescription, locationPosition, type`
- Campos (flexPanel): Seleccionar ubicación `position` (input/32)
- Obligatorios (inferido de checks `name==`): `name`, `phone`, `position`, `type`
- Validación: helpers: enterDigital · mensajes: No puede estar vacio! / No seleccionado / Seleccionar ubicación

### `wisdomCarManagement/TaxiPhoneOrderManagement/select_delivery_vehicle.html` · Sel Vehiculo

- Alcance: cadena estática select_delivery_vehicle.html <- emergency_dispatch_execution.js <- emergency_dispatch_execution.html · doc 26/27: no · args URL: `id, pos, reassignment, type`
- Opciones: `initVehiStatus`: -1=TODOS, 0=Vacío, 1=Camión pesado | `loadPage`: $('#hidden-status').val()=status | `loadQuery`: $('#toolbar-search .search-input').val()=name, $('#hidden-status').val()=status
- Validación: mensajes: Vacío / ¡El sistema es anormal! / ¡El usuario no tiene permiso! / ¡La sesión ha expirado! / ¡Los parámetros de solicitud no son correctos! / ¡No seleccioné grabar información!
- Endpoints: ? `PhoneOrderAction_loadScheduleVehicle.action` ?jsession
- Respuesta (campos leídos): `push`

### `wisdomCarManagement/TaxiPhoneOrderManagement/showLocation.html` · Order reassignment (EN)

- Alcance: cadena estática showLocation.html <- taxiPhoneOrder.js <- taxiPhoneOrder.html · doc 26/27: no · args URL: `locationDescription, locationPosition, type`
- Obligatorios (inferido de checks `name==`): `name`, `phone`, `position`, `type`
- Validación: mensajes: No puede estar vacio! / No seleccionado
- Sin formulario ni endpoints propios (contenedor/visor)

### `wisdomCarManagement/TaxiPhoneOrderManagement/showPosition.html` · showPosition

- Alcance: cadena estática showPosition.html <- abnormal_vehicle_info_record.js <- abnormal_vehicle_info_record.html · doc 26/27: no · args URL: `locationDescription, locationPosition, type`
- Sin formulario ni endpoints propios (contenedor/visor)

### `wisdomCarManagement/TaxiPhoneOrderManagement/taxiPhoneOrderHistory.html` · Orden histórico

- Alcance: cadena estática taxiPhoneOrderHistory.html <- taxiPhoneOrder.js <- taxiPhoneOrder.html · doc 26/27: SI
- Campos (HTML): `begintime` (text); `endtime` (text)
- Columnas: Operador `operator`; Order number (EN) `orderNo`; Estado del pedido `orderStatus`; Tipo `orderType`; Fuente `orderSource`; Hora `useCarTimeStr`; Tarifa `orderFee`; Teléfono `passengerPhone`; Número `passengerNumber`; Inicio `orderStartPos`; Fin `orderEndPos`; Descripción `orderDesc`; Vehículo de pedido en mano `vehiIdno`; Controlador de pedido en mano `dirver`; Hora del pedido `obtainTimeStr`
- Opciones: `loadPage`: begintime=begintime, endtime=endtime | `loadQuery`: begintime=begintime, endtime=endtime, status=status, type=type, source=source, $.trim($('#combox-name').val())=name
- Validación: helpers: cleanSpelChar, WdatePicker · mensajes: Seleccionar ubicación / ¡Desconocido! / ¡El formato del tiempo de consulta no es correcto! / ¡El tiempo de inicio no será mayor que el tiempo de finalización!
- Endpoints: ? `StandardApiAction_listPhoneOrder.action` ?jsession; ? `StandardApiAction_issueInstruction.action` ?jsession

### `wisdomCarManagement/auditDetail.html` · Detalles de la auditoría

- Alcance: cadena estática auditDetail.html <- audit_task_account.js <- audit_task_account.html · doc 26/27: no · args URL: `id`
- Opciones: `loadAlarmSummaryPage`: id=id | `queryComplaint`: id=id | `getExceptionType`: 0=Vehículo desguazado, 1=Vehículos sin revisión anual, 2=Otro
- Endpoints: ? `StandardAuditSystemAction_queryAbnormalInfo2.action`

### `wisdomCarManagement/auditListInfo.html` · Crear Lista de vehículos

- Alcance: cadena estática auditListInfo.html <- auditListManagement.js <- auditListManagement.html · doc 26/27: SI · args URL: `id, type`
- Campos (flexPanel): Placa `plateNumber` (input/32); Tipo de vehículo de inspección `vehicleType` (/9)
- Opciones: `getVehicleType`: 0=Todos los vehiculos, 1=Vehículo desguazado, 2=ISU perdido, 2=Vehículos sin revisión anual
- Obligatorios (inferido de checks `name==`): `companyName`, `plateNumber`, `vehicleType`
- Validación: mensajes: Informacion Basica / No puede estar vacio! / Sel Vehiculo
- Endpoints: GET `StandardAuditSystemAction_loadOneAuditList.action` ?id; GET `StandardAuditSystemAction_mergeAuditList.action` ?id
- Payload leído de JS (`data.*=`): `companyName`, `plateNumber`, `vehicleType`

### `wisdomCarManagement/audit_task_management_info.html` · audit_task_management_info

- Alcance: cadena estática audit_task_management_info.html <- audit_task_account.js <- audit_task_account.html · doc 26/27: SI · args URL: `id, type`
- Campos (flexPanel): Nombre de la tarea `taskName` (input/32); inspector `inspector` (input/64); número de teléfono móvil `phone` (input/11); Security_code `securityCode` (input/64); Tipo de auditoría `auditType` (/64); Área de auditoría `inspectionArea` (/64); [beginTime] `startTime` (input/64); Finalizo `endTime` (input/64); Descripción de la tarea `taskDescription` (textArea/64)
- Opciones: `getAuditType`: 0=Todos los vehiculos, 1=Vehículo desguazado, 2=Vehículos sin revisión anual
- Obligatorios (inferido de checks `name==`): `auditType`, `endTime`, `inspector`, `phone`, `securityCode`, `startTime`, `taskName`
- Validación: helpers: enterDigital, WdatePicker · regex: `/^1[34578]\d{9}$/` · mensajes: Informacion Basica / No puede estar vacio! / Seleccionado: / Seleccionar el controlador / ¡Nombre ha sido usado!
- Endpoints: GET `StandardAuditSystemAction_checkTaskNameUnique.action` ?taskName; GET `StandardAuditSystemAction_loadOneAuditTask.action` ?id; GET `StandardAuditSystemAction_mergeAuditTask.action` ?id
- Payload leído de JS (`data.*=`): `auditType`, `endTime`, `inspectionArea`, `inspector`, `phone`, `securityCode`, `startTime`, `taskDescription`, `taskName`
- Respuesta (campos leídos): `isExit`

### `wisdomCarManagement/driver_bad_record_info.html` · Crear Registro incorrecto del conductor

- Alcance: cadena estática driver_bad_record_info.html <- driver_bad_record.js <- driver_bad_record.html · doc 26/27: no · args URL: `id, type`
- Campos (flexPanel): Controlador `driver` (/20); operador `operator` (input/64); Tiempo de funcionamiento `operatorTime` (input/9); Tipo de registro incorrecto `badRecordType` (/64); Notas `remark` (textArea/64)
- Opciones: `getBadRecordType`: 0=No hay servicio después de un pedido exitoso, 1=No informado después de completar el servicio
- Obligatorios (inferido de checks `name==`): `badRecordType`, `driver`, `operator`, `operatorTime`
- Validación: helpers: enterDigital, WdatePicker · mensajes: Informacion Basica / No puede estar vacio! / Seleccionado: / Seleccionar el controlador
- Endpoints: GET `StandardBadRecordAction_findDriverRecord.action` ?id; GET `StandardBadRecordAction_mergeDriverRecord.action` ?id
- Payload leído de JS (`data.*=`): `badRecordType`, `driverId`, `operator`, `operatorTime`, `remark`

### `wisdomCarManagement/evaluationRankInfo.html` · Crear Información de clasificación de puntuación de evaluación

- Alcance: cadena estática evaluationRankInfo.html <- enterpriseEvaluationRankManagement.js <- enterpriseEvaluationRankManagement.html · doc 26/27: SI · args URL: `id, type, versionType`
- Campos (flexPanel): Nombre del rango de puntuación `name` (input/20); Código de escala de calificación `code` (input/64); Puntaje más bajo `minScore` (input/9); Puntaje más alto `maxScore` (input/9); Versión del indicador `indicatorVersion`; Descripción de la escala de calificación `directions` (input/64); Notas `remark` (textArea/64)
- Obligatorios (inferido de checks `name==`): `code`, `directions`, `indicatorVersion`, `maxScore`, `minScore`, `name`
- Validación: helpers: enterDigital, cleanSpelChar · mensajes: Informacion Basica / No puede estar vacio! / Seleccionado: / Versión del indicador / ¡La licencia del vehículo ya existe! / ¡Nombre ha sido usado!
- Endpoints: GET `StandardDriverEvaluationAction_LoadOneScoreGrade.action` ?id; GET `StandardVehicleTravelAction_isExistsTravel.action` ?vehiID; POST `StandardDriverEvaluationAction_mergeScoreGrade.action` ?id; GET `StandardDriverEvaluationAction_checkLevelName.action` ?name
- Payload leído de JS (`data.*=`): `code`, `directions`, `indicatorVersionId`, `initialScore`, `maxScore`, `minScore`, `name`, `remark`, `versionType`
- Respuesta (campos leídos): `indicatorVersion`, `isExistName`

### `wisdomCarManagement/evaluation_plan_info.html` · Crear Plan de evaluación

- Alcance: cadena estática evaluation_plan_info.html <- Driver_evaluation_plan_management.js <- Driver_evaluation_plan_management.html · doc 26/27: SI · args URL: `id, type, versionType`
- Campos (flexPanel): Nombre del plan de evaluación `planName` (input/20); Versión del indicador `indicatorVersion` (/20); Ciclo de evaluación `cycle` (/3); Fundador `founder` (input/32); Notas `remark` (textArea/64)
- Obligatorios (inferido de checks `name==`): `cycle`, `founder`, `indicatorVersion`, `planName`
- Validación: helpers: enterDigital, cleanSpelChar · mensajes: Informacion Basica / No puede estar vacio! / Seleccionado: / Versión del indicador / ¡Nombre ha sido usado!
- Endpoints: GET `StandardDriverEvaluationAction_checkEvaluationPlan.action` ?name; GET `StandardDriverEvaluationAction_loadOneEvaluationPlan.action` ?id; GET `StandardDriverEvaluationAction_mergeEvaluationPlan.action` ?id
- Payload leído de JS (`data.*=`): `cycleId`, `founder`, `indicatorVersionId`, `planName`, `remark`, `versionType`
- Respuesta (campos leídos): `isExistName`

### `wisdomCarManagement/index_item.html` · Editar par

- Alcance: cadena estática index_item.html <- Driver_index_classification_management.js <- Driver_index_classification_management.html · doc 26/27: no · args URL: `id, versionType`
- Columnas: Indice `index`; Nombre del elemento de índice `indexItemName`; Total_score_number `totalScore`; Atributos de puntuación `scoringAttributes`; Método de medición `measurementMethod`; parent.lang.Scoring_value + "/" +parent.lang.Point_ratio `scoringValue`; Descripción de la calificación `ratingDescription`
- Opciones: `loadQuery`: name=name
- Endpoints: ? `StandardDriverEvaluationAction_loadIndexItem.action` ?id; GET `StandardDriverEvaluationAction_delIndexItemName.action` ?type,id

### `wisdomCarManagement/orderIssuanceEecord.html` · Detalles de la auditoría

- Alcance: cadena estática orderIssuanceEecord.html <- audit_task_account.js <- audit_task_account.html · doc 26/27: no · args URL: `id`
- Opciones: `queryComplaint`: id=id | `getExceptionType`: 0=Vehículo desguazado, 1=Vehículos sin revisión anual, 2=Otro
- Endpoints: ? `StandardAuditSystemAction_queryOrderIssuanceEecord.action`

### `wisdomCarManagement/passenger_info.html` · Crear Información del pasajero

- Alcance: cadena estática passenger_info.html <- passenger_info_management.js <- passenger_info_management.html · doc 26/27: SI · args URL: `id, type`
- Campos (flexPanel): Nombre `name` (input/32); número de teléfono móvil `phone` (input/16); Genero `sex`; edad `age` (input/3); Si está desactivado `disabled`; Frequently used bus locations (EN) `locationDescription` (input/32); Si está embarazada `pregnantWoman`; Placeholder `Placeholder` (input/32); Notas `remark` (textArea/32)
- Obligatorios (inferido de checks `name==`): `name`, `phone`
- Validación: helpers: enterDigital · mensajes: Informacion Basica / No puede estar vacio! / Seleccionar ubicación
- Endpoints: GET `StandardLocationInfoAction_singlePassengerInfo.action` ?id; GET `StandardLocationInfoAction_mergePassengerInfo.action` ?id
- Payload leído de JS (`data.*=`): `age`, `commonLocations`, `disabled`, `locationDescription`, `name`, `phone`, `pregnantWoman`, `remark`, `sex`

### `wisdomCarManagement/showResult.html` · Resultados de la evaluación

- Alcance: cadena estática showResult.html <- Enterprise_credit_information_release.js <- Enterprise_credit_information_release.html · doc 26/27: SI · args URL: `id, versionType`
- Opciones: `queryComplaint`: id=id | `getExceptionType`: 0=Vehículo desguazado, 1=Vehículos sin revisión anual, 2=Otro
- Endpoints: ? `StandardDriverEvaluationAction_showEvaluationResult.action`

## whManagement  (17 pantallas/diálogos nuevos)

- **Qué es**: Supervisión de transporte de sustancias peligrosas (危化品): empresas productoras/logística, áreas, rescate, navegación, mapa de calor, guías de embarque
- **Alcanzable**: NO en navpages. Se carga desde el mapa (`ttxChemical.js` incluido por ttxmap/myMap) solo si `myUserRole.isChemicals()` (campo `isChemicals` de la respuesta de login) y desde el árbol de Location (`icon_company_status`, `location_ztree.js:5279`); 9 de 17 pantallas sin ningún referente (código muerto o de otra versión)
- **China-específico**: China (Baidu BMap, etiquetas zh codificadas, `companyLevel==5` = empresa de producción y almacenaje)


### `whManagement/AllVehiclePrivilege_approval.html` · Vehicle permission review (EN)

- Alcance: sin referente estático (huérfano) · doc 26/27: no
- Columnas: Indice `index`; 车牌号 `vehiIdno`; 企业 `companyName`; 申请开始时间 `beginDate`; 申请结束日期 `endDate`; 申请说明 `applyDesc`; 权限 `privilege`; 状态 `status`; 提交时间 `submitTime`; Operador `operator`
- Opciones: `loadQuery`: condition=condition, status=status
- Endpoints: ? `WHVehiclePrivilegeAction_findLogisticAllVehiclePrivilege.action`

### `whManagement/AreaInfo.html` · AreaInfo

- Alcance: cadena estática AreaInfo.html <- ttxChemical.js <- ttxmap.html · doc 26/27: no
- Campos (flexPanel): areaName `areaName` (input/40); Color `color` (input/11); Tipo de mapa `mapType`; Longitud `jingDu` (input/11); Latitud `weiDu` (input/11); Radio `banJing` (input/10); 最高限速 `maxSpeed` (input/3); 最低限速 `minSpeed` (input/3); 时间段1 `time1`; 时间段2 `time2`; Descripcion `description` (textArea/200)
- Validación: helpers: enterDigital, cleanSpelChar, WdatePicker · mensajes: El tamaño del archivo no puede exceder los 10M / Informacion Basica / Param Error / Seleccionar / Seleccione un archivo de gif, jpg, bmp, png, JPEG y otros formatos
- Endpoints: POST `StandardLoginAction_findArea.action`; POST `StandardLoginAction_editMark.action`; POST `StandardLoginAction_addMark.action`
- Payload leído de JS (`data.*=`): `areaId`, `areaType`, `color`, `creator`, `id`, `image`, `jingDu`, `mapType`, `markerType`, `name`, `param`, `parentId`, `radius`, `remark`, `share`, `type`, `userID`, `view`, `weiDu`
- Respuesta (campos leídos): `image`, `markId`, `marker`

### `whManagement/ChemicalHeatMap.html` · Heat map configuration (EN)

- Alcance: cadena estática ChemicalHeatMap.html <- ttxChemical.js <- ttxmap.html · doc 26/27: no
- Campos (flexPanel): 类型 `type`; 危化品 `chemical`; 途经点 `lineWay`
- Opciones: `loadPage`: 1=1-10, 11=11-20, 21=21-30, 31=31-40, 41=41-50, 51=51-60, 61=61-70, 71=71-80, 81=81-90, 91=91-100, 101=100以上
- Validación: mensajes: Informacion Basica
- Endpoints: GET `WHChemicalAction_findAllChemicalInfoLite.action`; GET `WHLocationAction_getHeatMapConfig.action`; GET `WHLocationAction_saveHeatMapConfig.action`
- Payload leído de JS (`data.*=`): `content`
- Respuesta (campos leídos): `config`, `infos`

### `whManagement/CompanyStatus.html` · Ver el estado de las empresas de logística

- Alcance: cadena estática CompanyStatus.html <- location_ztree.js <- Location.html · doc 26/27: no
- Columnas: 序号 `index`; 企业名称 `name`; 企业账号 `account`; 状态 `status`; 登录时间 `date`; 登录时长 `length`
- Opciones: `loadQuery`: name=condition, status=status
- Endpoints: ? `WHLocationAction_getCompanyStatusList.action`

### `whManagement/LineNavigation.html` · Navegación

- Alcance: cadena estática LineNavigation.html <- ttxChemical.js <- ttxmap.html · doc 26/27: no
- Campos (flexPanel): Iniciar `lineBegin`; Fin `lineEnd`; Tipo `navType`; 途经点 `lineWay`
- Opciones: `getLineTypes`: 0=Primeras carreteras, 1=Evite la congestión, 2=Evitar carreteras
- Validación: mensajes: Informacion Basica
- Payload leído de JS (`data.*=`): `begin`, `end`, `type`, `ways`

### `whManagement/LineNavigationDescription.html` · Resultado de navegación

- Alcance: cadena estática LineNavigationDescription.html <- ttxChemical.js <- ttxmap.html · doc 26/27: no
- Sin formulario ni endpoints propios (contenedor/visor)

### `whManagement/LocationMap.html` · 选择地理位置

- Alcance: sin referente estático (huérfano) · doc 26/27: no
- Respuesta (campos leídos): `lat`, `lng`
- Sin formulario ni endpoints propios (contenedor/visor)

### `whManagement/LogisticsEnterprises.html` · 审核生产仓储企业

- Alcance: sin referente estático (huérfano) · doc 26/27: no · args URL: `id, type`
- Campos (flexPanel): 物流企业 `name` (input/32); 账号名称 `accountName` (input/20); 登录密码 `password` (password/20); 确认密码 `confirmPWD` (password/20); 法人 `legal` (input/20); 联系电话 `linkPhone` (input/32); 行政区域 `company` (/20); 公司邮箱 `email` (input/20); 社会信用代码 `code` (input/20); 位置 `location` (input/30); 公司地址 `address` (input/40); 经营范围 `businessScope` (textArea/60); 营业执照 `image` (input); 简介 `introduction` (textArea/60); 备注 `remark` (textArea/60); 审核状态 `verify` (input/20);   `kong`; 原因 `reason` (textArea/60)
- Validación: helpers: cleanSpelChar · mensajes: El tamaño del archivo no puede exceder los 10M / Seleccionar imagen / Seleccione un archivo de gif, jpg, bmp, png, JPEG y otros formatos
- Endpoints: ? `WHCompanyAction_saveLogisticCompany.action`; GET `WHCompanyAction_findLogisticCompany.action` ?id; GET `WHAreaAction_loadAllAdministrativeArea.action`
- Payload leído de JS (`data.*=`): `accountName`, `address`, `businessScope`, `code`, `email`, `id`, `introduction`, `jingDu`, `legal`, `linkPhone`, `mapType`, `name`, `parentId`, `password`, `remark`, `weiDu`

### `whManagement/ProduceCompany.html` · 审核生产仓储企业

- Alcance: sin referente estático (huérfano) · doc 26/27: no · args URL: `id, type`
- Campos (flexPanel): 生产仓储企业 `name` (input/32); 账号名称 `accountName` (input/20); 登录密码 `password` (password/20); 确认密码 `confirmPWD` (password/20); 法人 `legal` (input/20); 联系电话 `linkPhone` (input/32); 行政区域 `company`; 类型 `type`; 是否有危废 `waste`; 公司邮箱 `email` (input/20); 社会信用代码 `code` (input/20); 位置 `location` (input/30); 公司地址 `address` (input/40); 经营范围 `businessScope` (textArea/60); 营业执照 `image` (input); 简介 `introduction` (textArea/60); 备注 `remark` (textArea/60); 审核状态 `verify` (input/20);   `kong`; 原因 `reason` (textArea/60)
- Validación: helpers: cleanSpelChar · mensajes: El tamaño del archivo no puede exceder los 10M / Seleccionar imagen / Seleccione un archivo de gif, jpg, bmp, png, JPEG y otros formatos / ¡No seleccione una región administrativa!
- Endpoints: ? `WHCompanyAction_saveProduceCompany.action`; GET `WHCompanyAction_findProduceCompany.action` ?id; GET `WHAreaAction_loadAllAdministrativeArea.action`
- Payload leído de JS (`data.*=`): `accountName`, `address`, `businessScope`, `code`, `email`, `id`, `introduction`, `jingDu`, `legal`, `linkPhone`, `mapType`, `name`, `parentId`, `password`, `remark`, `type`, `waste`, `weiDu`

### `whManagement/VehiclePrivilege_approval.html` · 拒绝&nbs

- Alcance: sin referente estático (huérfano) · doc 26/27: no · args URL: `id, sp`
- Campos (flexPanel): 车牌号： `Vehicle` (input/30); 申请的权限： `privilege`; 申请开始日期： `beginDate` (input); 申请结束日期： `endDate` (input); 申请描述： `applyDesc` (textArea); 审批说明 `spsm` (textArea)
- Opciones: `loadPage`: eId=id, sp=status, $.trim($('.hidden-privilege').val())=privilege, $.trim($('.textArea-spsm').val())=checkDesc
- Validación: helpers: WdatePicker · mensajes: Informacion Basica
- Endpoints: POST `WHVehiclePrivilegeAction_approvalVehilcePrivilege.action`; GET `WHVehiclePrivilegeAction_findVehiclePrivilege.action` ?id
- Respuesta (campos leídos): `privilege`

### `whManagement/VerifyList.html` · Review enterprise (EN)

- Alcance: sin referente estático (huérfano) · doc 26/27: no
- Campos (HTML): `vehiIdnos` (hidden)
- Columnas: 序号 `index`; 物流企业 `name`; 联系电话 `linkPhone`; 审核状态 `verify`; 行政区域 `parentId`; 审核操作 `operator1`; 序号 `index`; 生产仓储企业 `name`; 联系电话 `linkPhone`; 审核状态 `verify`; 行政区域 `parentId`; 审核操作 `operator2`
- Endpoints: ? `WHCompanyAction_findWaitVerifyLogisticCompany.action`; ? `WHCompanyAction_findWaitVerifyProduceCompany.action`

### `whManagement/WHCompanyInfo.html` · Information info (EN)

- Alcance: cadena estática WHCompanyInfo.html <- ttxChemical.js <- ttxmap.html · doc 26/27: no · args URL: `id`
- Campos (flexPanel): 名称 `name`; 法人 `legal`; 联系电话 `phone`; 地址 `address`; 信用等级 `credit`
- Columnas: 名称 `name`; 类项 `sortName`; 储量（吨） `capacity`
- Validación: mensajes: Informacion Basica
- Endpoints: GET `WHLocationAction_getProduceProductInfo.action` ?id
- Respuesta (campos leídos): `company`

### `whManagement/WHRescueCompanyInfo.html` · Emergency rescue information (EN)

- Alcance: cadena estática WHRescueCompanyInfo.html <- ttxChemical.js <- ttxmap.html · doc 26/27: no · args URL: `id, waybillNum`
- Campos (flexPanel): 公司名称 `companyName`; 负责人 `legal`; 联系方式 `linkPhone`; 公司地址 `companyAddress`; 救援能力 `rescueCapbility`; 救援等级 `rescueLevel`; 中心简介 `introduction`
- Columnas: 分类 `type`; 装备名称 `name`; 说明 `description`; 实际配备数量 `amount`; 品牌/型号  `brand`; 备注 `remark`
- Endpoints: GET `WHLocationAction_getProduceProductInfo.action` ?id
- Respuesta (campos leídos): `company`, `infos`

### `whManagement/WHVehicleWaybillInfo.html` · Waybill information (EN)

- Alcance: sin referente estático (huérfano) · doc 26/27: no · args URL: `waybillNum`
- Campos (flexPanel): 公司名称 `companyName`; 公司地址 `companyAddress`; 经营范围 `companyScope`; 安全负责人 `companyLegal`; 联系方式 `companyPhone`; 信用等级 `credit`; 车牌号 `vehiIdno`; 车架号 `chassisNum`; 挂车号 `trailerNum`; 车  型 `vehiType`; 下次年审日期 `annualReviewDate`; 下次罐检日期 `potInspectionDate`; 驾驶员姓名 `driver1`; . `driver2`; 联系电话 `driverContact1`; . `driverContact2`; 驾驶证号 `licenseNum1`; . `licenseNum2`; 资格证号 `qltNum1`; . `qltNum2`; 押运证号 `etQltNum1`; . `etQltNum2`; 信用等级 `credit1`; . `credit2`; 服务公司 `goodsCompany`; 联系方式 `goodsContact`; 货物名称 `goodsName`; 货物类别 `goodsSort`; 货物数量 `goodsAmount`; 运输路线 `goodsRoute`; 中文名称 `name`; 英文名称 `englishName`; 类项 `sortName`; 特别警示 `specialWarn`; 理化特性 `property`; 燃烧和爆炸危险性 `damage`; 活性反应 `reactivity`; 健康危害 `healthyDamage`; 一般要求 `generallySafety`; 特殊要求之操作安全 `operateSafety`; 特殊要求之储存安全 `storageSafety`; 特殊要求之运输安全 `transportSafety`; 急救措施 `process`; 灭火方法 `fireMethod`; 泄露应急处置 `leakProcess`
- Endpoints: GET `WHLocationAction_getWayBillCompanyInfo.action` ?waybillNum; GET `WHLocationAction_getWayBillVehicleInfo.action` ?waybillNum; GET `WHLocationAction_getWayBillDriverInfo.action` ?waybillNum; GET `WHLocationAction_getWayBillGoodsInfo.action` ?waybillNum; GET `WHLocationAction_getWayBillGoodsSortInfo.action` ?waybillNum; GET `WHLocationAction_getWayBillRemark.action` ?waybillNum
- Respuesta (campos leídos): `chemical`, `company`, `goods`, `lstDriver`, `remark`, `vehicle`

### `whManagement/WaitWaybillList.html` · Para agregar una guía de embarque

- Alcance: sin referente estático (huérfano) · doc 26/27: no
- Columnas: 序号 `index`; 出库时间 `changeTime`; 服务公司名称 `goodsCompanyName`; 服务公司联系方式 `goodsCompanyContact`; 运单号 `waybillNum`; 危废品 `chemicalName`; 类型 `sortName`; 容量（吨） `amount`; 危废处理中心 `receiveCompanyName`; 处理中心联系方式 `receiveCompanyContact`
- Opciones: `loadQuery`: $('#toolbar-search .search-input').val()=condition
- Endpoints: ? `WHWaybillAction_findInventory.action` ?status,productType

### `whManagement/check.html` · 审核

- Alcance: sin referente estático (huérfano) · doc 26/27: no · args URL: `id, type, verify, verifyReason`
- Campos (flexPanel): 是否通过 `verify` (/32); 原因 `reason` (textArea/60)
- Opciones: `loadPage`: getUrlParameter('id')=id, $('#textArea-reason').val()=reason, $.trim($('input[name="radiocheck"]:checked').val())=verify
- Validación: mensajes: Informacion Basica
- Endpoints: POST `WHCompanyAction_verifyCompany.action`

### `whManagement/selects.html` · Elegir punto personalizado

- Alcance: cadena estática selects.html <- LineNavigation.js <- LineNavigation.html · doc 26/27: no · args URL: `id, index, name, productType, selectAll, selectId, singleSelect, type`
- Opciones: `loadPage`: name=condition, name=name, name=name, name=name, name=name, name=condition, name=condition, name=name | `loadQuery`: $('#hidden-company').val()=companyId, $('#toolbar-search .search-input').val()=name, $('#toolbar-search .search-input').val()=condition, $('#toolbar-search .search-input').val()=name, $('#toolbar-search .search-input').val()=name, $('#toolbar-search .search-input').val()=name, $('#toolbar-search .search-input').val()=condition, $('#toolbar-search .search-input').val()=name, $('#toolbar-search .search-input').val()=condition
- Validación: mensajes: Sel All / Seleccionar / ¡No seleccioné grabar información!
- Endpoints: GET `WHWaybillAction_findDriver.action` ?transportStatus,perfectStatus,selectId; GET `WHWaybillAction_findVehicle.action` ?transportStatus,perfectStatus,selectId; GET `WHLocationAction_findReportChemical.action` ?productType; GET `StandardLoginAction_getPaginMarker.action` ?type; GET `WHWaybillAction_findLine.action`; GET `WHWaybillAction_findInventory.action` ?status,productType; GET `WHChemicalAction_findAllWasteInfo.action`; GET `WHVehiclePrivilegeAction_findTransportVehicle.action`
- Respuesta (campos leídos): `infos`

## ElectronicWaybillManagement  (15 pantallas/diálogos nuevos)

- **Qué es**: Hoja de ruta electrónica / solicitud, aprobación y despacho de vehículo (origen ZSY)
- **Alcanzable**: SI: menú `waybill` (privi 20); activo solo con flag `isZSYRoadList` (bit 16, vType=v0) según doc 26
- **China-específico**: No China en esencia (flota corporativa); texto con restos zh


### `ElectronicWaybillManagement/DispatchCar.html` · Agregar sent a car alone

- Alcance: cadena estática DispatchCar.html <- allotCar.js <- AllotCar.html · doc 26/27: SI · args URL: `driveType, id, sendType, type`
- Campos (flexPanel): sent a car to a single number `applyIdno`; Unit Name (EN) `companyName`; Fill Date (EN) `fillDate` (input); Dispatcher (EN) `dispatchingUser` (input/40); Medicine (EN) `takeMedicine` (/40); Health (EN) `physicalCondition` (/40); Affiliation (EN) `vehCompany` (/40); Placa `plateNumber` (/40); Complete Documents (EN) `certificate` (/40); Affiliation (EN) `driveCompany` (/40); Controlador `driver` (/40); Round Trip (EN) `return` (/40); Additional Information (EN) `reasons` (textArea/120); Kilometraje de conducción (KM) `runMile` (input/8); Select application form (EN) `applySelect`; Application Form Info. (EN) `applyManagement`; [line_info] `lineManagement`
- Opciones: `initializeType`: 0=NO, 1=SI | `physicalType`: 0=Healthy (EN), 1=General, 2=Poor (EN) | `loadVehicle`: selVeh.driverId=selVeh.driverName | `selectSuc`: 0=Iniciar, 1=Waypoint, 2=Fin
- Validación: helpers: enterDigital, WdatePicker · mensajes: Additional Information (EN) / No hay un valor correspondiente en la lista Departamento / Sel Emp. / Seleccionar / Seleccione terminal / Select application form (EN)
- Endpoints: GET `StandardSendCarAction_setSendIdno.action`; GET `StandardSendCarAction_changeMile.action` ?id; GET `StandardSendCarAction_loadCompanyList.action`; GET `StandardDepAction_loadDepartmentsCount.action`; GET `StandardSendCarAction_loadVehicles.action` ?companyId; GET `StandardSendCarAction_loadDrivers.action` ?companyId; GET `StandardSendCarAction_findSendCarInfo.action` ?id; POST `StandardSendCarAction_save.action`
- Payload leído de JS (`data.*=`): `an`, `cd`, `date`, `dg`, `di`, `dt`, `fd`, `id`, `ld`, `pc`, `pl`, `place`, `rk`, `rm`, `rt`, `si`, `st`, `type`, `vi`
- Respuesta (campos leídos): `appTime`, `comInfos`, `companyName`, `companys`, `depInfos`, `departmentId`, `drivers`, `resultTip`, `uuid`, `vehicles`

### `ElectronicWaybillManagement/LocationMap.html` · Seleccionar Ubicación

- Alcance: cadena estática LocationMap.html <- dispatchcar.js <- DispatchCar.html · doc 26/27: no · args URL: `id, latLon, type`
- Sin formulario ni endpoints propios (contenedor/visor)

### `ElectronicWaybillManagement/addLine.html` · Add Line (EN)

- Alcance: cadena estática addLine.html <- dispatchcar.js <- DispatchCar.html · doc 26/27: no · args URL: `id, type`
- Campos (flexPanel): ubicación `address` (input/40); [date] `date` (input/40)
- Validación: helpers: WdatePicker · mensajes: No puede estar vacio! / Seleccionar

### `ElectronicWaybillManagement/applyForm.html` · Ver Aplicación del vehículo

- Alcance: cadena estática applyForm.html <- ApplyForUseCar.js <- ApplyForUseCar.html · doc 26/27: SI · args URL: `id, name, type, wayBillId`
- Campos (flexPanel): Número de solicitud `applyIdno`; Unit Name (EN) `companyName`; Fill Date (EN) `fillDate`; Road Type (EN) `waybillType` (/40); User/person in charge (EN) `carOfPeople` (input/40); Phone(, split) (EN) `phoneNumber` (input/40); Pick Up Location (EN) `pickupLocations` (input/40); Passenger/Guardian (EN) `passenger` (input/40); Passenger/Guardian Number (EN) `passengerNumber` (input/2); Reasons for using car (EN) `reasons` (textArea/120); File Upload (EN) `file` (/120); [line_info] `lineManagement`; Approval Process (EN) `approvalManagement`; sent a car to a single number `applyIdno1`; Unit Name (EN) `companyName1`; Fill Date (EN) `fillDate1` (input); Dispatcher (EN) `dispatchingUser` (input/40); Medicine (EN) `takeMedicine` (/40); Health (EN) `physicalCondition` (/40); Affiliation (EN) `vehCompany` (/40); Placa `plateNumber` (/40); Complete Documents (EN) `certificate` (/40); Affiliation (EN) `driveCompany` (/40); Controlador `driver1` (/40); Round Trip (EN) `return` (/40); Additional Information (EN) `reasons1` (textArea/120); Kilometraje de conducción (KM) `runMile` (input); Journey Report (EN) `travelManagement`
- Opciones: `initializeType`: 0=NO, 1=SI | `physicalType`: 0=Healthy (EN), 1=General, 2=Poor (EN)
- Validación: helpers: enterDigital · mensajes: Additional Information (EN) / Error de formato de texto de teléfono. / No puede estar vacio! / Seleccionar
- Endpoints: GET `StandardDepAction_getWayBillType.action` ?id; GET `StandardWaybillAction_getWayBillInfo.action` ?id; GET `StandardWaybillAction_reDlPathEx.action` ?filePath; GET `StandardWaybillAction_saveOrUpdate.action` ?type
- Payload leído de JS (`data.*=`): `an`, `date`, `di`, `dt`, `fd`, `id`, `ld`, `pg`, `pl`, `place`, `pn`, `rs`, `st`, `tal`, `type`, `typeName`, `ul`, `up`, `wi`
- Respuesta (campos leídos): `appTime`, `approval`, `clock`, `phone`, `resultTip`, `sendForm`, `types`, `uuid`, `wayBillInfo`

### `ElectronicWaybillManagement/approvalInfo.html` · Approval Operation (EN)

- Alcance: cadena estática approvalInfo.html <- Examine.js <- Examine.html · doc 26/27: SI · args URL: `id, type`
- Campos (flexPanel): Número de solicitud `applyIdno`; Unit Name (EN) `companyName`; Fill Date (EN) `fillDate`; Road Type (EN) `waybillType` (/40); User/person in charge (EN) `carOfPeople` (/40); número de teléfono móvil `phoneNumber` (/40); Pick Up Location (EN) `pickupLocations` (/40); Passenger/Guardian (EN) `passenger` (/40); Passenger/Guardian Number (EN) `passengerNumber`; Reasons for using car (EN) `reasons` (textArea/120); File Upload (EN) `file` (/120); [line_info] `lineManagement`; Approval Process (EN) `approvalManagement`
- Endpoints: GET `StandardApprovalAction_findApprovalInfo.action` ?id; GET `StandardApprovalAction_reDlPathEx.action` ?filePath; POST `StandardApprovalAction_saveApprovalInfo.action`
- Payload leído de JS (`data.*=`): `appNum`, `desc`, `id`, `show`, `status`, `userId`
- Respuesta (campos leídos): `approval`, `wayBillInfo`

### `ElectronicWaybillManagement/approvalLeave_add.html` · Agregar Approval Process (EN)

- Alcance: cadena estática approvalLeave_add.html <- approvalProcessNew.js <- approvalProcessNew.html · doc 26/27: SI · args URL: `approvalId, departmentId, getCheckedId, upgrade`
- Campos (HTML): `newApprovalType` (text); `newApprovalType` (text)
- Validación: mensajes: Duplicate name (EN) / Repetir / The approval type cannot be empty! (EN) / ¡El usuario no tiene permiso!
- Endpoints: POST `StandardApprovalLeaveAction_deleteApprovalLeave.action` ?id; POST `StandardApprovalLeaveAction_saveApprovalLeave.action`
- Payload leído de JS (`data.*=`): `approvalId`, `departmentId`, `id`, `leave`, `name`
- Respuesta (campos leídos): `id`

### `ElectronicWaybillManagement/approvalType_add.html` · Agregar Approval Type (EN)

- Alcance: cadena estática approvalType_add.html <- approvalProcess.js <- approvalProcess.html · doc 26/27: SI · args URL: `departmentId, getCheckedId, newVersion`
- Campos (HTML): `newApprovalType` (text)
- Validación: mensajes: Repetir / The approval type cannot be empty! (EN)
- Endpoints: POST `StandardEleCirAction_deleteApprovalType.action` ?id; POST `StandardEleCirAction_saveApprovalType.action`
- Payload leído de JS (`data.*=`): `departmentId`, `id`, `name`, `newVersion`, `upgradeVersion`
- Respuesta (campos leídos): `id`

### `ElectronicWaybillManagement/department_info.html` · Add Department (EN)

- Alcance: cadena estática department_info.html <- department.js <- Department.html · doc 26/27: SI · args URL: `companyId, id, name, parent, parentId`
- Campos (HTML): `name` (text/32); `parent` (text/32)
- Validación: mensajes: No debe tener más de 32 caracteres / No puede estar vacío
- Endpoints: POST `StandardDepAction_add.action` ?id
- Payload leído de JS (`data.*=`): `companyId`, `id`, `name`, `parentId`
- Respuesta (campos leídos): `id`

### `ElectronicWaybillManagement/department_move.html` · Mobile Department (EN)

- Alcance: cadena estática department_move.html <- department.js <- Department.html · doc 26/27: no · args URL: `groupId, name`
- Campos (HTML): `name` (text/32)
- Validación: mensajes: Selected Department: (EN)
- Endpoints: POST `StandardDepAction_move.action` ?groupId
- Payload leído de JS (`data.*=`): `depParentId`, `groupId`

### `ElectronicWaybillManagement/pushInformation.html` · Push Approval Information (EN)

- Alcance: cadena estática pushInformation.html <- approvalProcess.js <- approvalProcess.html · doc 26/27: SI · args URL: `getCheckedId, pushData, pushId`
- Validación: mensajes: The approval type cannot be empty! (EN)
- Endpoints: POST `StandardEleCirAction_savePushInfo.action` ?pushId; POST `StandardEleCirAction_deleteApprovalInfo.action` ?id; POST `StandardEleCirAction_saveApprovalProcessInfo.action`
- Payload leído de JS (`data.*=`): `departmentId`, `name`

### `ElectronicWaybillManagement/pushInformationNew.html` · Push Approval Information (EN)

- Alcance: cadena estática pushInformationNew.html <- approvalProcessNew.js <- approvalProcessNew.html · doc 26/27: SI · args URL: `pushData, pushId`
- Endpoints: POST `StandardApprovalLeaveAction_savePushInfo.action` ?pushId

### `ElectronicWaybillManagement/select.html` · Fill in the requisition form (EN)

- Alcance: cadena estática select.html <- ApplyForUseCar.js <- ApplyForUseCar.html · doc 26/27: SI
- Campos (flexPanel): Nombre del departamento `company` (/20)
- Validación: mensajes: Please select a department (EN) / Please select the user's department or sub-department (EN) / Seleccione el departamento de la empresa / Select Department (EN) / ¡No seleccione una región administrativa!
- Endpoints: GET `StandardDepAction_loadDepartmentsCount.action`
- Respuesta (campos leídos): `comInfos`, `depInfos`, `departmentId`

### `ElectronicWaybillManagement/selectInfo.html` · Application form for not dispatching a car (EN)

- Alcance: cadena estática selectInfo.html <- allotCar.js <- AllotCar.html · doc 26/27: SI · args URL: `driveType, id, name, send, singleSelect, type`
- Opciones: `loadQuery`: $('#toolbar-search .search-input').val()=name
- Validación: mensajes: Application Form Number/Approval Code/Car User (EN)
- Endpoints: GET `StandardSendCarAction_loadWayBills.action` ?driveType; GET `StandardLineAction_searchStations.action` ?name
- Respuesta (campos leídos): `infos`

### `ElectronicWaybillManagement/selectInfoEx.html` · Upgrade Management (EN)

- Alcance: cadena estática selectInfoEx.html <- allotCar.js <- AllotCar.html · doc 26/27: SI · args URL: `companyId, deviceId, direct, id, name, pageType, sbType, selectAll, singleSelect, type`
- Opciones: `loadPage`: $('#hidden-status').val()=isAssign, $('#hidden-company').val()=companyId | `loadQuery`: $('#hidden-company').val()=companyId, $('#toolbar-search .search-input').val()=name, $('#hidden-status').val()=isAssign | `getStationDirect`: 0=Este, 1=Sur, 2=Oeste, 3=Norte
- Validación: mensajes: Elegir Estado / Sel Emp. / ¡No seleccioné grabar información!
- Endpoints: POST `StandardApprovalLeaveAction_loadAllApprovalType.action`; POST `StandardApprovalLeaveAction_saveUpgrade.action` ?type
- Payload leído de JS (`data.*=`): `permits`

### `ElectronicWaybillManagement/selectWaybillType.html` · Create a new dispatch order (EN)

- Alcance: cadena estática selectWaybillType.html <- allotCar.js <- AllotCar.html · doc 26/27: SI
- Campos (flexPanel): Type Selection (EN) `selectType` (/20)
- Opciones: `loadPage`: 0=Vehículo único, 1=Multiple Cars (EN)
- Validación: mensajes: Confirm selection (EN) / Please select the type (EN) / Type Selection (EN)

## DirtTruckManagement  (8 pantallas/diálogos nuevos)

- **Qué es**: Camiones de escombros: certificados, obras, sitios de consumo, aprobación de ingeniería
- **Alcanzable**: SI: menú `dirtTruck` (privi 55)
- **China-específico**: China (regulación de escombros); patrón de flujo de aprobación reutilizable


### `DirtTruckManagement/MuckVehiCertificate/MuckVehiCertificateInfo.html` · MuckVehiCertificateInfo

- Alcance: cadena estática MuckVehiCertificateInfo.html <- AllMuckVehiCertificateInfo.js <- AllMuckVehiCertificateInfo.html · doc 26/27: SI · args URL: `id, type`
- Validación: mensajes: El mismo registro existe, la selección no es válida / Informacion Basica / Sel Vehiculo / ¡No seleccione una región administrativa!
- Endpoints: GET `StandardLoginAction_loadCompanyList.action`
- Payload leído de JS (`data.*=`): `companyId`, `id`, `idToRemark`
- Respuesta (campos leídos): `companys`

### `DirtTruckManagement/approval_details.html` · Ver Archivo de proyecto

- Alcance: cadena estática approval_details.html <- engineering_approval.js <- engineering_approval.html · doc 26/27: SI · args URL: `id`
- Opciones: `queryComplaint`: id=id | `getExceptionType`: 0=Vehículo desguazado, 1=Vehículos sin revisión anual, 2=Otro
- Endpoints: ? `StandardRegulatoryAuthoritiesAction_approvalDetails.action`

### `DirtTruckManagement/approval_process_name.html` · Crear Approval Process (EN)

- Alcance: cadena estática approval_process_name.html <- approval_process_management.js <- approval_process_management.html · doc 26/27: SI · args URL: `id, type`
- Campos (flexPanel): Nombre del proceso de aprobación `name` (input/32)
- Obligatorios (inferido de checks `name==`): `name`
- Validación: mensajes: Informacion Basica / No puede estar vacio!
- Endpoints: GET `StandardRegulatoryAuthoritiesAction_findApprovalProcess.action` ?id; GET `StandardRegulatoryAuthoritiesAction_mergeApprovalProcess.action` ?id
- Payload leído de JS (`data.*=`): `name`

### `DirtTruckManagement/approval_process_node.html` · Agregar Nodo de aprobación

- Alcance: cadena estática approval_process_node.html <- approval_process_management.js <- approval_process_management.html · doc 26/27: SI · args URL: `id, type`
- Campos (flexPanel): Unidad de aprobación de nodo `authority` (/32)
- Obligatorios (inferido de checks `name==`): `authority`
- Validación: mensajes: Informacion Basica / No puede estar vacio! / Seleccionar autoridades reguladoras
- Endpoints: POST `StandardRegulatoryAuthoritiesAction_addNode.action` ?id

### `DirtTruckManagement/consumptionSiteManagement/info/consumptionSiteInfo.html` · Agregar Gestión del sitio de consumo

- Alcance: cadena estática consumptionSiteInfo.html <- consumptionSiteManagement.js <- consumptionSiteManagement.html · doc 26/27: SI · args URL: `id, type`
- Obligatorios (inferido de checks `name==`): `createTime`, `endTime`, `operator`, `startTime`, `updateTime`
- Validación: helpers: enterDigital, WdatePicker · regex: `/^\d+(\.)?\d{0,4}?$/` · mensajes: Informacion Basica / Ni mayor ni igual a / No puede estar vacio! / ¡No seleccioné grabar información!
- Endpoints: GET `consumptionSiteController_find.action` ?id; GET `consumptionSiteController_merge.action`
- Payload leído de JS (`data.*=`): `address`, `endTime`, `id`, `mapMarkerId`, `name`, `startTime`
- Respuesta (campos leídos): `consumptionSite`, `endTime`, `flag`, `param`, `startTime`

### `DirtTruckManagement/muckCertificateInfo.html` · muckCertificateInfo

- Alcance: cadena estática muckCertificateInfo.html <- muckCertificateManagement.js <- muckCertificateManagement.html · doc 26/27: SI · args URL: `id, type`
- Campos (flexPanel): Tipo `businessType`; [beginTime] `startTime` (input); Finalizo `endTime` (input); Transporte CO. `company`; Nombre del sitio `siteName`; Nombre del área de descarga `unloadArea` (input/64); Ruta Desc `routeDesc` (input/64); Aprobación Nº. `approvalNumber` (input/64); Nombre del proyecto `projectName` (input/64); Operator License Number `transportNumber` (input/64); Vehículo Nº. `vehiIdno` (input/20); Nombre del proyecto `projectName1` (input/64); Nombre del sitio `siteName1`; Unidad de construcción `buildUnit` (input/64); Unidad de construcción `constructionUnit` (input/64); Campo de consumidor `eliminationField`; Certificado de emisión Nº. `emissionNumber` (input/64); Ruta de transporte `transportationRoute`
- Opciones: `getBusinessTypes`: 0=Certificado de permiso de transporte, 1=Certificado de eliminación, 2=Aprobar certificado
- Obligatorios (inferido de checks `name==`): `businessType`, `endTime`, `startTime`
- Validación: helpers: WdatePicker · mensajes: Informacion Basica / No puede estar vacio! / Sel Emp. / Sel Vehiculo / ¡No seleccione una región administrativa!
- Endpoints: POST `CertificateController_merge.action`; GET `StandardDeviceAction_loadCompanyList.action`; POST `CertificateController_find.action` ?id
- Payload leído de JS (`data.*=`): `approvalNumber`, `buildUnit`, `companyId`, `constructionUnit`, `emissionNumber`, `endTimeStr`, `fieldId`, `id`, `mapMarkerId`, `projectName`, `routeDesc`, `siteId`, `startTimeStr`, `transportNumber`, `type`, `unloadArea`, `vehicleIdno`
- Respuesta (campos leídos): `companys`

### `DirtTruckManagement/project_filing_info.html` · Crear Archivo de proyecto

- Alcance: cadena estática project_filing_info.html <- engineering_approval.js <- engineering_approval.html · doc 26/27: SI · args URL: `id, type`
- Campos (flexPanel): Información de la región `company`; Número de solicitud `oddNumbers` (input); Approval Status (EN) `approvalStatus` (input); Nombre del proyecto `projectName` (input/32); lugar de construcción `constructionPlace` (input/32); Unidad de construcción `siteBuildUnit` (input/32); número de contrato de construcción `buildContractNumber` (input/32); Contacto de unidad de construcción `buildPrincipal` (input/32); parent.lang.siteBuildUnit + parent.lang.phoneNumber `builePhone` (input/32); Contratista general de construcción `generalContractor` (input/32); Número de contrato de construcción `constructionContractNumber` (input/32); Persona a cargo de la unidad de construcción `constructionPrincipal` (input/32); parent.lang.Construction_general_contractor + parent.lang.phoneNumber `constructionPhone` (input/32); Subcontratista de movimiento de tierras `earthworkSubcontractor` (input/32); Número de subcontrato `subcontractNumber` (input/32); Persona a cargo de la unidad de subcontratación `subcontractPrincipal` (input/32); parent.lang.Earthwork_subcontractor + parent.lang.phoneNumber `subcontractPhone` (input/32); Unidad de transporte `transportUnitName` (/32); Número de contrato de transporte `carriageContractNumber` (input/32); Jefe de unidad de transporte `carriagePrincipal` (input/32); parent.lang.Transport_unit + parent.lang.phoneNumber `carriagePhone` (input/32); Descripción general del proyecto `projectOverview` (input/32); Persona responsable de la aplicación `ResponsiblePerson` (input/32); parent.lang.Responsible_person_for_application + parent.lang.phoneNumber `applicationCarriagePhone` (input/32); Categoría Wasteland `wastelandCategory` (/20); Sitio de eliminación planificado `plannedDisposalSiteName`; parent.lang.Planned_shipping_volume + "(m³)" `plannedShippingVolume` (input/32); Fecha de inicio de envío planificada `plannedShippingStartDate` (input/32); Fecha de finalización de la entrega planificada `plannedDeliveryEndDate` (input/32); Período de transporte planificado `plannedTransportationPeriod`; Planificar ruta de transporte `planTransportationRouteId`; Descripción de la ruta de transporte planificada `routeDescription` (input/32); Área de transporte `transportArea` (input/32); Si es entre regiones `whetherCrossEegion`; Transregional `crossRegional` (/32); Iniciar `startPoint`; Fin `endPoint`; Punto de reparación de automóviles `carRepairPoint`; Punto de estacionamiento `trackParkPoint`; Aprobar ruta `approveRoute`; Descripción de la ruta de aprobación `approvalRouteDescription` (input_/32); parent.lang.vehicle_speed + parent.lang.labelKmPerHour `vehicleSpeed` (input_/8); Fecha de inicio del envío `shippingStartDate` (input_/32); Fecha de finalización del envío `shippingEndDate` (input_/32); Periodo de funcionamiento `operatingPeriod`; Opinión descartada `dismissedOpinion` (input_/32); Add_vehicle `addVehicle`
- Opciones: `getSelectStatus`: =[no_maturity], 1=No informado, 2=en revisión, 3=Rejected, 4=Revisión final aprobada
- Obligatorios (inferido de checks `name==`): `buildContractNumber`, `builePhone`, `carriageContractNumber`, `carriagePhone`, `company`, `constructionContractNumber`, `constructionPhone`, `constructionPlace`, `earthworkSubcontractor`, `endPoint`, `generalContractor`, `planTransportationRouteId`, `plannedDeliveryEndDate`, `plannedDisposalSiteName`, `plannedShippingStartDate`, `plannedShippingVolume`, `projectName`, `routeDescription`, `siteBuildUnit`, `startPoint`, `subcontractNumber`, `subcontractPhone`, `transportArea`, `transportUnitName`, `wastelandCategory`
- Validación: helpers: enterDigital, WdatePicker · mensajes: Area de seleccion / El mismo registro existe, la selección no es válida / Empresa / Empresa Elegida: / Informacion Basica / Información de aprobación
- Endpoints: POST `StandardRegulatoryAuthoritiesAction_approvedProjectFiling.action` ?id; POST `StandardRegulatoryAuthoritiesAction_backProjectFiling.action` ?id; POST `StandardRegulatoryAuthoritiesAction_findProjectFiling.action` ?id; POST `StandardRegulatoryAuthoritiesAction_mergeProjectFiling.action` ?id
- Payload leído de JS (`data.*=`): `ResponsiblePerson`, `applicationCarriagePhone`, `approvalRouteDescription`, `approvalStatus`, `approveRoute`, `buildContractNumber`, `buildPrincipal`, `builePhone`, `carRepairPoint`, `carriageContractNumber`, `carriagePhone`, `carriagePrincipal`, `constructionContractNumber`, `constructionPhone`, `constructionPlace`, `constructionPrincipal`, `crossRegional`, `dismissedOpinion`, `earthworkSubcontractor`, `endPoint`, `generalContractor`, `idToRemark`, `operatingPeriod`, `planTransportationRouteId`, `plannedDeliveryEndDate`, `plannedDisposalSiteId`, `plannedShippingStartDate`, `plannedShippingVolume`, `plannedTransportationPeriod`, `projectName`
- Respuesta (campos leídos): `companys`

### `DirtTruckManagement/siteManagement/info/siteInfo.html` · Agregar Gestión del sitio

- Alcance: cadena estática siteInfo.html <- siteManagement.js <- siteManagement.html · doc 26/27: SI · args URL: `id, type`
- Obligatorios (inferido de checks `name==`): `createTime`, `endTime`, `operator`, `startTime`, `updateTime`
- Validación: helpers: enterDigital, WdatePicker · regex: `/^\d+(\.)?\d{0,4}?$/` · mensajes: Area de seleccion / Informacion Basica / Información de la región / Ni mayor ni igual a / No puede estar vacio! / ¡No seleccioné grabar información!
- Endpoints: GET `StandardRegulatoryAuthoritiesAction_loadCompanyList.action`
- Payload leído de JS (`data.*=`): `address`, `companyId`, `endTime`, `id`, `mapMarkerId`, `name`, `startTime`
- Respuesta (campos leídos): `companys`, `endTime`, `flag`, `param`, `startTime`

## PoliceManagement  (5 pantallas/diálogos nuevos)

- **Qué es**: Variante policial: departamentos, dispositivos, control de personas/placas (alarma facial)
- **Alcanzable**: NO en navpages. Condicionado por `isPolice_`/`policeOperation` (login) ; diálogos incrustados en AllUserInfo, AllDeviceInfo y alarmas de Location
- **China-específico**: China (policía; `gbCode` GB)


### `PoliceManagement/DepartmentInfo.html` · DepartmentInfo

- Alcance: cadena estática DepartmentInfo.html <- UserInfoNew.js <- UserInfoNew.html · doc 26/27: no · args URL: `id, type`
- Campos (flexPanel): Nombre de Empresa `companyName` (input/32); Organization ID (EN) `departmentCode` (input/64); Cuenta Principal `abbreviation` (input/20); Ingreso de Contrasena `password` (password/20); Confirmar Contrasena `confirmPWD` (password/20); Validez `validity` (input); Departamento Superior `company`; Enlace al sitio web `website` (input/255); El código GB ya existe `gbCode` (input/20); Policía Agregar Quitar permisos `vehicleAddDelAuth`; Número de unidad `code` (input/20); Dirección de la unidad `address` (input/20); Contactos `linkMan` (input/20); Telefono `linkPhone` (input)
- Opciones: `getAccounts`: accounts[i].id=accounts[i].account
- Validación: helpers: cleanSpelChar, WdatePicker · mensajes: El código GB ya existe / El departamento actual no puede modificar el departamento superior / Informacion Basica / La longitud de la contraseña es de 4 a 16 dígitos / No hay un valor correspondiente en la lista Departamento / No puede estar vacio!
- Endpoints: POST `StandardCompanyAction_checkGbCodeUnquie.action` ?gbCode; POST `StandardCompanyAction_mergeCompany.action` ?police; GET `StandardCompanyAction_loadCompanyList.action` ?police,containArea; GET `StandardCompanyAction_findCompany.action` ?police,id
- Payload leído de JS (`data.*=`): `abbreviation`, `accountID`, `address`, `code`, `dispatcher`, `encryptPwd`, `gbCode`, `id`, `linkMan`, `linkPhone`, `name`, `parentId`, `validity`, `vehiAddDel`, `website`
- Respuesta (campos leídos): `accountList`, `company`, `companys`, `isExistChild`, `isOk`

### `PoliceManagement/DeviceInfoNew.html` · Agregar Info Dispositivo

- Alcance: cadena estática DeviceInfoNew.html <- AllDeviceInfo.js <- AllDeviceInfo.html · doc 26/27: no · args URL: `devIdno, id, removeReplenish, type`
- Campos (flexPanel): Número de equipo (IMEI) `devIDNO` (input); Empresa `company`; Formato de codificación de audio `audioCodec`; Tipo de protocolo `factoryDevType`; Tipo de Fabrica `factoryType`;   `netAttr`; El código GB ya existe `gbCode` (input/20); Intercomunicador `intercom`; Cuenta de Ingreso `loginAccount` (input/20); Ingreso de Contrasena `loginPwd` (input/20); Número de canal `chnParam` (/20); Param Canal `chnTabs`
- Opciones: `getAudioEncodingFormat`: 0=[unknow], 2=ADPCM, 16=ADPCM_IMA, 3=G726_MEDIA_40KBPS, 4=G726_MEDIA_32KBPS, 5=G726_MEDIA_24KBPS, 6=G726_MEDIA_16KBPS, 1=G726_40KBPS, 7=G726_32KBPS, 8=G726_24KBPS, 9=G726_16KBPS, 10=G711A | `getCount`: 0=0, 1=1, 2=2, 3=3, 4=4, 5=5, 6=6, 7=7, 8=8, 9=9, 10=10, 11=11 | `getUseStatus`: 0=[ic_used], 1=Inhabilitar | `getDeviceTypes`: 0=Cámara web, 1=Cámara analógica, 3=Dispositivo de sensor
- Validación: helpers: enterDigital, cleanSpelChar · mensajes: El código GB ya existe / Formato de codificación de audio / Informacion Basica / No hay un valor correspondiente en la lista Departamento / No puede estar vacio! / Not required, fill in 20 digits (EN)
- Endpoints: GET `StandardDeviceAction_loadCompanyList.action` ?police; GET `StandardDeviceAction_findDevice.action` ?police,id; POST `StandardDeviceAction_checkGbCodeUnquie.action` ?gbCode; GET `StandardDeviceAction_mergeDeviceNew.action` ?removeReplenish
- Payload leído de JS (`data.*=`): `audioCodec`, `company`, `devIDNO`, `devSubType`, `factoryDevType`, `factoryType`, `gbCode`, `id`, `idnobf`, `idnobg`, `loginAccount`, `loginPwd`, `lstDeviceChn`, `netAddrType`, `ptt`
- Respuesta (campos leídos): `companys`, `device`, `existDevIdno`, `isOk`

### `PoliceManagement/controlListPepole.html` · Control de alarma de reconocimiento facial

- Alcance: cadena estática controlListPepole.html <- monitorControlAlarm.js <- Location.html · doc 26/27: no
- Campos (HTML): `text_container` (textarea/240); `select_container` (select)
- Validación: helpers: cleanSpelChar · regex: `/^[a-zA-Z\s*]+$/` · mensajes: No válido
- Endpoints: ? `MobileAction_getAlarmStatus.action` ?begintime; ? `StandardPositionAction_saveAlarmHandle.action`; POST `StandardDriverAction_getControlListById.action` ?id; POST `StandardDriverAction_getPoliceNameByVehiId.action` ?vehiId; POST `StandardReportAlarmSuBiao_downLoad.action` ?isTure,path; POST `MobileAction_imageName.action` ?FLENGTH
- Payload leído de JS (`data.*=`): `alarmInfo`, `condiIdno`, `devIdnos`, `sourceIdno`, `typeIdno`, `vehiColor`, `vehiIdnos`
- Respuesta (campos leídos): `infos`

### `PoliceManagement/controlVehiDetail/controlVehiDetail.html` · Alarma de placa de distribución

- Alcance: cadena estática controlVehiDetail.html <- monitorControlAlarm.js <- Location.html · doc 26/27: no · args URL: `alarmData, ctype, id, jsession`
- Payload leído de JS (`data.*=`): `startPosition`, `vehciles`, `vehiName`
- Sin formulario ni endpoints propios (contenedor/visor)

### `PoliceManagement/controllistPepoleNew/controllistPepoleNew.html` · Face control alarm (EN)

- Alcance: cadena estática controllistPepoleNew.html <- monitorControlAlarm.js <- Location.html · doc 26/27: no · args URL: `alarmData, ctype, id, jsession`
- Endpoints: ? `StandardDriverAction_getControlListById.action` ?id
- Payload leído de JS (`data.*=`): `alarmTypeStr`, `list`, `p1`, `p2`, `sexStr`, `similarity`, `stType`, `startPosition`, `vehiName`
- Respuesta (campos leídos): `infos`

## HelpCenter  (4 pantallas/diálogos nuevos)

- **Qué es**: Portal de ayuda propio del proveedor: usuarios y vídeos tutoriales
- **Alcanzable**: NO en menú: pertenece a `helpcenter.html`/`login_help.html` (portal prelogin); `SafeProductManagement` se abre desde `videoTutorial.js`
- **China-específico**: Propio del proveedor; no clonar


### `HelpCenter/helpCenterUser/helpCenterUserInfo.html` · Crear Usuario

- Alcance: cadena estática helpCenterUserInfo.html <- helpCenter.js <- helpcenter.html · doc 26/27: SI
- Sin formulario ni endpoints propios (contenedor/visor)

### `HelpCenter/helpCenterVideo/appendix/videoAppendix.html` · videoAppendix

- Alcance: sin referente estático (huérfano) · doc 26/27: SI
- Validación: mensajes: File name cannot contain any of the following characters: @#,\|?<>\":*\\\/\$%\^&\* (EN) / Repetir / ¡Petición anormal!
- Sin formulario ni endpoints propios (contenedor/visor)

### `HelpCenter/helpCenterVideo/videoDirectory.html` · Add (EN) Catalogue (EN)

- Alcance: sin referente estático (huérfano) · doc 26/27: SI
- Sin formulario ni endpoints propios (contenedor/visor)

### `HelpCenter/helpCenterVideo/videoInfo.html` · videoInfo

- Alcance: sin referente estático (huérfano) · doc 26/27: SI
- Validación: mensajes: File name cannot contain any of the following characters: @#,\|?<>\":*\\\/\$%\^&\* (EN) / Repetir / ¡Petición anormal!
- Sin formulario ni endpoints propios (contenedor/visor)

## SafeProductManagement  (1 pantallas/diálogos nuevos)

- **Qué es**: Plantilla de producto de seguridad (ayuda)
- **Alcanzable**: NO en menú; solo `videoTutorial.js:569`
- **China-específico**: Proveedor


### `SafeProductManagement/SafeProductTemplateInfo.html` · SafeProductTemplateInfo

- Alcance: sin referente estático (huérfano) · doc 26/27: no · args URL: `templateName`
- Sin formulario ni endpoints propios (contenedor/visor)

## xtdManagement  (2 pantallas/diálogos nuevos)

- **Qué es**: XinTianDi (新天地): asignar personal y datos de personal por vehículo
- **Alcanzable**: NO en menú; solo con flag `isXinTianDi` (login); `AllVehicleInfo.js:1313`, menú contextual `staff_info`
- **China-específico**: Cliente específico (China)


### `xtdManagement/SelectInfo.html` · SelectInfo

- Alcance: cadena estática SelectInfo.html <- AllVehicleInfo.js <- AllVehicleInfo.html · doc 26/27: SI · args URL: `companyId, id, singleSelect, type`
- Opciones: `loadPage`: =name, $('#hidden-status').val()=type | `loadQuery`: $('#toolbar-search .search-input').val()=name, $('#hidden-status').val()=type
- Validación: mensajes: Elegir Estado / Personnel association already exists (EN)
- Endpoints: POST `StandardXTDStaffAction_loadVehicleStaff.action` ?vehiId; POST `StandardXTDStaffAction_assignStaff.action` ?id
- Payload leído de JS (`data.*=`): `permits`
- Respuesta (campos leídos): `count`

### `xtdManagement/VehicleStaffInfo.html` · VehicleStaffInfo

- Alcance: cadena estática VehicleStaffInfo.html <- monitorTreeMenu_ztree.js <- Location.html · doc 26/27: no · args URL: `vehiId`
- Campos (flexPanel): Número de trabajo `jobNum' + index + '`; Empresa `company' + index + '`; Nombre `name' + index + '`; Genero `sex' + index + '`; Tipo `staffType' + index + '`; Info de Contacto `contact' + index + '`; No. de Identificacion `cardNumber' + index + '`; Entry time (EN) `rushDate' + index + '`; Imagen `licenseSrc' + index + '`
- Validación: mensajes: No personnel information found. Please go to the vehicle management interface to associate personnel or try refreshing again! (EN)
- Endpoints: GET `StandardLoginAction_getVehicleStaffInfo.action` ?vehiId
- Respuesta (campos leídos): `staff`

## EduManagement  (1 pantallas/diálogos nuevos)

- **Qué es**: Ordenar cursos de un plan de formación
- **Alcanzable**: Cadena estática SelectInfo.js:3458 (selector genérico de OperationManagement); sin entrada de menú
- **China-específico**: Probable China/educación; módulo no habilitado


### `EduManagement/EduPlanManagement/BindCourseSort.html` · Ordenar

- Alcance: cadena estática BindCourseSort.html <- SelectInfo.js <- SelectInfo.html · doc 26/27: no · args URL: `id, type, vehiId, vehiIdno`
- Validación: mensajes: Please bind the course (EN)
- Payload leído de JS (`data.*=`): `ids`
- Sin formulario ni endpoints propios (contenedor/visor)

## CountryPage  (1 pantallas/diálogos nuevos)

- **Qué es**: Selector de código de país/teléfono
- **Alcanzable**: Diálogo de VehicleInfoNew.js:5211 (alta de vehículo)
- **China-específico**: Genérico, pequeño


### `CountryPage/index.html` · Lugar del vehículo

- Alcance: cadena estática index.html <- companySafetyReport.js <- companySafetyReport.html · doc 26/27: SI
- Campos (HTML): `handWrite` (text/6)

## SupervisionReportChengWei  (2 pantallas/diálogos nuevos)

- **Qué es**: Procesamiento de adjuntos de alarma y reporte exportable ChengWei
- **Alcanzable**: SI vía `supervision_chengwei_*` del menú; diálogos desde supervision_alarm.js y exportRptStep2
- **China-específico**: China (supervisión 809)


### `SupervisionReportChengWei/alarm_file_processing.html` · Attachment List (EN)

- Alcance: cadena estática alarm_file_processing.html <- supervision_alarm.js <- supervision_alarm.html · doc 26/27: no · args URL: `alarmType, bTimeStr, devIdno, factoryType, fileType, guid, isUpgrade, protocol, vehiIdno`
- Campos (HTML): `begintime` (text); `endtime` (text); `select-version` (text); `uploadFile` (file); `showFileName` (text)
- Opciones: `queryFileDetail`: guid=guid, parent.toMap=toMap, bTimeStr=beginTime, dateCurrentTimeString()=endTime
- Validación: mensajes: El tamaño del archivo no puede exceder los 10M / Seleccionar archivo / The uploaded file content is empty (EN)
- Endpoints: ? `StandardReportAlarmAction_getVehicleAnnexV2.action` ?guid; GET `StandardLoginAction_getGateStoServer.action`; ? `StandardReportAlarmAction_uploadAlarmFileyq.action`; POST `StandardReportAlarmAction_delMediaData.action`
- Respuesta (campos leídos): `cmsserver`, `gatewayServer`, `storageServer`, `userServer`

### `SupervisionReportChengWei/exportRpt_alarm.html` · Detalle de alarma

- Alcance: cadena estática exportRpt_alarm.html <- exportRptStep2.js <- exportRptStep2.html · doc 26/27: SI · args URL: `alarmLength, begintime, chuanbiao, companyId, endtime, handleStatus, pageType, type, vehiIdnos`
- Campos (HTML): `begintime` (text); `endtime` (text); `type` (hidden)
- Opciones: `getStatus`: 2=TODOS, 0=Dispositivo, 1=Plataforma | `queryAlarmDetail`: encodeURIComponent(JSON.stringify(searchOpt.requireParam))=json, query.begindate=begintime, query.enddate=endtime, 1=isKey, $('#hidden-handleStatus').val()=handleStatus, $("#hidden-handleWay").val()=handleWay, $('#hidden-reportStatus').val()=reportStatus, objectType=objectType, type=type, $("#hidden-status").val()=status, $('#combox-alarmLength').val()=alarmLengthValue, $('#combox-overspeedRatio').val()=overspeedRatio
- Obligatorios (inferido de checks `name==`): `armTimeEnd`, `armTimeStart`, `endLiCheng`, `endPosition`, `endSpeed`, `endtime`, `handleContent`, `handleStatus`, `handleStatusEx`, `liCheng`, `maxSpeed`, `operator`, `overspeedLimit`, `overspeedRatio`, `picId`, `plateType`, `startLiCheng`, `startPosition`, `startSpeed`
- Validación: mensajes: Empresa Elegida: / Porcentaje / Seleccionado: / Seleccionar el controlador / Valor límite de velocidad / ¡Falló la solicitud de envío!
- Endpoints: ? `StandardReportAlarmAction_detail.action` ?byId; ? `StandardReportAlarmAction_detailExcelModel.action`; POST `StandardReportAlarmAction_rocessingReport.action`; POST `StandardPositionAction_saveAlarmHandle.action`
- Payload leído de JS (`data.*=`): `begintime`, `condiIdno`, `devIdnoAlarm`, `devIdnos`, `endtime`, `exportType`, `handleStatus`, `handleWay`, `headMore`, `headerInfo`, `isKey`, `langKey`, `maxSpeed`, `objectType`, `pageType`, `selCompanyId`, `sourceIdno`, `toMap`, `typeIdno`, `vehiColor`, `vehiIdnos`, `vehicleType`, `xzOrPage`
- Respuesta (campos leídos): `LIST`, `cmsserver`

## open  (4 pantallas/diálogos nuevos)

- **Qué es**: Reproductor Web API: tarea de descarga FTP, selección de tiempo, aviso de intercom
- **Alcanzable**: Solo dentro de la API abierta (`open/webApi.html`, doc 19/19a); no es menú
- **China-específico**: Genérico (API)


### `open/player/downloadTaskFtp.html` · Subir tarea

- Alcance: cadena estática downloadTaskFtp.html <- PlayBackVideo.js <- PlayBackVideo.html · doc 26/27: no · args URL: `devIdno, jsession, vehiIdno`
- Campos (HTML): `begintime` (text); `endtime` (text)
- Columnas: Operador `operator`; Indice `index`; [device_idno] `devIDNO`; Número de canal lógico `chnMask`; Fecha de inicio del archivo `fileBegTime`; Hora de finalización del archivo `fileEndTime`; Tipo de alarma 1 `arm1`; Tipo de alarma 2 `arm2`; Tipo de audio y video `resourceType`; Tipo de secuencia de código `streamType`; Tipo de memoria `storeType`; Estado de carga `taskStatus`; DownLoad Addr `upLoadPath`; Secuencia `sequence`; Tamaño de archivo (MB) `fileSize`; Nombre de archivo `fileName`; Velocidad de subida `uploadSpeed`; Progreso de carga `uploadProgress`; Tamaño de archivo estimado `estimateFileSize`
- Opciones: `loadPage`: begintime=begintime, endtime=endtime | `loadQuery`: begintime=begintime, endtime=endtime, status=status, devIdno=devIdno, 1=loc
- Obligatorios (inferido de checks `name==`): `arm1`, `arm2`, `chnMask`, `devIDNO`, `estimateFileSize`, `fileBegTime`, `fileEndTime`, `fileSize`, `index`, `operator`, `resourceType`, `sequence`, `storeType`, `streamType`, `taskStatus`, `upLoadPath`, `uploadProgress`, `uploadSpeed`
- Validación: helpers: cleanSpelChar, WdatePicker · mensajes: Seleccionar / ¡El formato del tiempo de consulta no es correcto! / ¡El tiempo de inicio no será mayor que el tiempo de finalización!
- Endpoints: ? `StandardApiAction_queryDownLoadReplayEx.action` ?jsession; GET `StandardLoginAction_getGateStoServer.action`; POST `StandardTTSAction_deleteDownLoad.action` ?id
- Respuesta (campos leídos): `cmsserver`, `gatewayServer`

### `open/player/selectTime.html` · selectTime

- Alcance: cadena estática selectTime.html <- PlayBackVideo.js <- PlayBackVideo.html · doc 26/27: no · args URL: `id`
- Campos (HTML): `beginTime` (text); `endTime` (text)
- Validación: helpers: WdatePicker · regex: `/^([^[]+)(\[.*\])?$/` `/^\s*[0-9]+\s*$/` `/^\s*|\s*$/` `/^[+-]?[0-9]+\.[0-9]*$/`

### `open/player/selectVIdeoDownload.html` · Subir tarea

- Alcance: cadena estática selectVIdeoDownload.html <- PlayBackVideo.js <- PlayBackVideo.html · doc 26/27: no
- Campos (flexPanel): Placa `VehiIDNO` (input/200); Número de canal lógico `Chn` (input/200); [beginTime] `beginDate`; Finalizo `endDate`; Tipo de medio `Res` (input/200); Tipo de secuencia de código `Stream` (input/200); Tipo de memoria `Store` (input/200); Red de ejecución de tareas `NetMask`; Tipo de Alarma `armType`
- Validación: helpers: WdatePicker
- Endpoints: GET `StandardLoginAction_getGateStoServer.action`; ? `StandardApiAction_getVideoFileInfo.action` ?DevIDNO
- Respuesta (campos leídos): `cmsserver`, `files`, `gatewayServer`

### `open/player/talkbacktipSP.html` · Por favor active el micrófono FLASH plug

- Alcance: cadena estática talkbacktipSP.html <- RealPlayVideo.js <- RealPlayVideo.html · doc 26/27: no
- Sin formulario ni endpoints propios (contenedor/visor)

## mobile  (2 pantallas/diálogos nuevos)

- **Qué es**: Pantallas móviles de inspección/supervisión
- **Alcanzable**: CÓDIGO MUERTO: las 3 referencias (governmentVehicleAlarm.js:364/370, monitorSafetyAlarm.js:298/305) están comentadas; se usa `OperationManagement/governmentHandle.html`
- **China-específico**: China (gobierno)


### `mobile/alarmSupervision.html` · alarmSupervision

- Alcance: cadena estática alarmSupervision.html <- governmentVehicleAlarm.js <- Location.html · doc 26/27: no · args URL: `ArmGuid, ArmTime, handleStatus, jsession, userId, vehiIdno`
- Campos (HTML): `handle` (text)
- Validación: mensajes: Conexión de red anormal / La solicitud es tiempo de espera! / Param Error / Período de supervisión / Seleccionar resultado de manejo / ¡La sesión no existe!
- Endpoints: POST `MobileAction_querySuperVision.action` ?armInfo,begintime; POST `MobileAction_superVisionReply.action` ?serverId
- Payload leído de JS (`data.*=`): `AccountID`, `CenterID`, `DevIDNO`, `Guid`, `InfoID`, `Result`, `Time`

### `mobile/inspectMobile.html` · inspectMobile

- Alcance: cadena estática inspectMobile.html <- governmentVehicleAlarm.js <- Location.html · doc 26/27: no · args URL: `ArmGuid, ArmTime, center, content, handleStatus, jsession, objID, p1, p2, p3, serverId, srcSN, userId, vehiIdno`
- Campos (HTML): `replyContent` (textarea/128)
- Opciones: `getObjectType`: 1=Plataforma subordinada actualmente conectada, 2=La plataforma subordinada pertenece a una sola empresa, 3=Todas las plataformas subordinadas pertenecen a todos los hogares
- Validación: mensajes: Conexión de red anormal / La solicitud es tiempo de espera! / Param Error / ¡Inspeccionar contenido vacío! / ¡La sesión no existe! / ¡Los parámetros de solicitud no son correctos!
- Endpoints: POST `MobileAction_inspectReply.action` ?serverId
- Payload leído de JS (`data.*=`): `AccountID`, `CenterID`, `Content`, `Guid`, `InfoID`, `ObjID`, `ObjType`, `Time`, `isRight`, `srcSN`

## AlarmTrack  (1 pantallas/diálogos nuevos)

- **Qué es**: Reproducción de track desde una alarma
- **Alcanzable**: Via esmap (cadena estática); no menú propio
- **China-específico**: Genérico


### `AlarmTrack/Track.html` · Rastreo

- Alcance: cadena estática Track.html <- publicEsmap.js <- esmap.html · doc 26/27: no · args URL: `beginTime, devIdno, endTime, passXzCenter, vehiIdno`
- Campos (HTML): `filterParamSelect` (select); `filterParamValueMin` (text); `filterParamValueMax` (text); `filterParamSubmit` (submit); `setQidian` (radio); `setZhongdian` (radio)
- Columnas:  `gpsIndex`; Operador `operator`; Indice `trackindex`; Tiempo `gpsTime`; Current Road Type (EN) `limitRoadType`; lang.speed + gpsGetLabelSpeedUnit() `speed`; lang.drive_recorder_speed1 + gpsGetLabelSpeedUnit() `driveRecorderspeed`; lang.vehicle_current_speed_limit_value + gpsGetLabelSpeedUnit() `limitSpeed`; lang.current_road_speed_limit + gpsGetLabelSpeedUnit() `limitRoadSpeed`; lang.report_licheng_lichengTotal+'/'+lang.vehi_total_licheng + gpsGetLabelLiChengUnit() `lichengRun`; rootElement.lang.report_licheng_lichengTotal + gpsGetLabelLiChengUnit() `lichengRun`; Longitude/Latitude `positionRaw`; Posición actual `position`; Estado `status`; [Alarm] `alarm`; Aceite `youLiang`; Profundidad / nivel del agua `waterDepthLevel`; DriverInfo `driver`; Estado inverso hacia adelante `forwardOrReverse`; Estado pesado vacío `emptyOrHeavy`; Estado de recarga vacío `emptyOrHeavyLoad`; Suplemento `supplementStr`; Tiempo de recepción `acceptTime`;  `gpsIndex`; Operador `operator`; Indice `trackindex`; Hora de inicio `beginTime`; Hora de finalización `endTime`; Kilometraje `licheng`; Tiempo de Parqueo `parkTime`; [position] `position`;  `gpsIndex`; Indice `trackindex`; Tiempo `gpsTime`; [position] `position`; Estado `status`; [Alarm] `alarm`; Suplemento `supplementStr`
- Validación: mensajes: Estado de recarga vacío / Estado pesado vacío / Límite de velocidad actual en la carretera / Seleccione terminal / Valor límite de velocidad actual del vehículo
- Endpoints: ? `StandardTrackAction_gpstrackExcel.action`

## selectVehicle  (1 pantallas/diálogos nuevos)

- **Qué es**: Autorizar vehículos para tarea de actualización remota
- **Alcanzable**: `remoteUpgradeTask.html` (deviceSetting), no menú directo
- **China-específico**: Genérico


### `selectVehicle/remoteUpgradeVehicle.html` · Autorizacion de Vehiculo

- Alcance: cadena estática remoteUpgradeVehicle.html <- remoteUpgradeTask.js <- remoteUpgradeTask.html · doc 26/27: no · args URL: `companyId, id, name, selectAll, singleSelect, type`
- Opciones: `loadPage`: $('#hidden-status').val()=permit, $('#hidden-vehicleType').val()=vehicleType, id=taskId, defaultCompanyId=selVehicleDefaultCompanyId | `loadQuery`: $('#hidden-vehicleType').val()=vehicleType, $('#hidden-company').val()=selCompanyId, $('#toolbar-search .search-input').val()=nameLike, $('#hidden-status').val()=permit, defaultCompanyId=selVehicleDefaultCompanyId, id=taskId
- Validación: mensajes: Elegir Estado / Sel Emp. / Flota / ¡No seleccioné grabar información!
- Endpoints: GET `StandardLoginAction_loadCompanyList.action` ?team,own
- Payload leído de JS (`data.*=`): `nameLike`, `permit`, `selCompanyId`, `selVehicleDefaultCompanyId`, `taskId`, `vehiIds`, `vehicleType`
- Respuesta (campos leídos): `companys`, `ownCompanys`

## safety-monitor  (1 pantallas/diálogos nuevos)

- **Qué es**: Máscara (filtro) de ventanas emergentes de alarma
- **Alcanzable**: Diálogo de location_ztree.js; el menú tiene `safety_monitor`
- **China-específico**: Genérico


### `safety-monitor/safety-alarm-shield.html` · Máscara de ventanas emergentes de alarma AI

- Alcance: cadena estática safety-alarm-shield.html <- location_ztree.js <- Location.html · doc 26/27: no
- Opciones: `pushSafetyPlatformAlarm`: id=name
- Validación: mensajes: Fail All (EN) / Sel TODOS / Seleccionar / Selección secundaria / Success All (EN) / Todo un nivel de selección
- Endpoints: POST `StandardZHScreenAction_loadVehicleRiskScoreInfo.action`; POST `StandardZHScreenAction_loadDriverRiskScoreInfo.action`; POST `StandardPositionAction_saveAlarmShield.action` ?type; POST `StandardPositionAction_saveAlarmWinEnable.action`; POST `StandardPositionAction_saveAlarmSoundEnable.action`; POST `StandardZHScreenAction_loadSafetyMonitorInfo.action`
- Payload leído de JS (`data.*=`): `armString`, `enable`, `levels`, `name`, `occasion`
- Respuesta (campos leídos): `aiAlarmShield`, `aiAlarmSoundEnableString`, `aiAlarmWinEnableString`, `aiArmSoundEnable`, `aiArmWinEnable`, `aiArmWinOccasion`, `driverRiskList`, `protocol_`, `riskScoreList`

## zh-screen  (1 pantallas/diálogos nuevos)

- **Qué es**: Pantalla grande: configuración personalizada
- **Alcanzable**: Diálogo de zh-screen-3.js; pantallas grandes no están en el menú (doc 26 §7)
- **China-específico**: Genérico


### `zh-screen/personaliseConfig/personaliseConfigTip.html` · Personalise Configuration (EN)

- Alcance: cadena estática personaliseConfigTip.html <- zh-screen-3.js <- zh-screen-3.html · doc 26/27: no
- Campos (flexPanel): Top Content Item (EN) `topContainItem`; Right Content Item (EN) `rightContainItem`; The following content item (EN) `bottomContainItem`; Left Content Item (EN) `leftContainItem`; Content item in the lower left corner (EN) `leftBottomContainItem`
- Validación: mensajes: Sel TODOS
- Endpoints: POST `StandardWisdomScreenConfigAction_getEntityByAccountId.action`; POST `StandardWisdomScreenConfigAction_mergeInfo.action`
- Payload leído de JS (`data.*=`): `createTime`, `hideContent`, `id`

## TrackManagement  (5 pantallas/diálogos nuevos)

- **Qué es**: (solapa con bloque Track) opciones, estilo y foto de track
- **Alcanzable**: Via Track.html / Playback
- **China-específico**: Genérico


### `TrackManagement/searchParam.html` · Opciones de seguimiento

- Alcance: cadena estática searchParam.html <- Track.js <- Track.html · doc 26/27: no
- Validación: helpers: enterDigital · mensajes: Sel Alarm / ¡Seleccione el tipo de alarma!
- Payload leído de JS (`data.*=`): `alarmTypes`, `directionDistance`, `filterParam`, `parkTime`, `showType`
- Sin formulario ni endpoints propios (contenedor/visor)

### `TrackManagement/selectVehicle.html` · Sel Vehiculo

- Alcance: cadena estática selectVehicle.html <- riskLevelVehicle.js <- Location.html · doc 26/27: no · args URL: `companyId, online, selectVid, single`
- Campos (HTML): `searchName` (text); `searchName` (text); `searchName` (text)
- Opciones: `getVehicleStatus`: 0=Todos los estados, 7=Conduciendo, 1=En Linea, 3=Fuera de Linea, 2=[Alarm], 4=Parqueo Ignicion On, 5=Vehicle Parqueado, 4=Statico, 6=No dirigido, 8=Camión pesado
- Validación: mensajes: Seleccionar / Seleccione terminal

### `TrackManagement/showPicture.html` · Detalles de la instantánea

- Alcance: cadena estática showPicture.html <- trackplay.js <- Track.html · doc 26/27: SI · args URL: `index, trackSnapRow, vehiIdno`
- Sin formulario ni endpoints propios (contenedor/visor)

### `TrackManagement/trackSetting/setting.html` · Estilo de pista

- Alcance: cadena estática setting.html <- Track.js <- Track.html · doc 26/27: no · args URL: `value`
- Campos (HTML): `normalCheck` (checkbox); `supplementCheck` (checkbox); `Empty_car_track_Check` (checkbox); `Heavy_vehicle_track_Check` (checkbox)
- Validación: regex: `/^#[0-9A-F]{6}$/` `/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/` · mensajes: Different colors are displayed for empty vehicles (EN) / Empty car track (EN)

### `TrackManagement/trackSetting/settingPlus.html` · Track Playback Settings (EN)

- Alcance: cadena estática settingPlus.html <- Track.js <- Track.html · doc 26/27: no · args URL: `id, value`
- Campos (flexPanel): Color de pista: `lineColor`; Color suplementario: `lineSupplementColor`; parent.lang.Empty_car_track+ "：" `lineEmptyColor`; parent.lang.Heavy_vehicle_track+ "：" `lineHeavyColor`; none `resetColor`; Ancho de pista: `lineWidth`; none `filterSpeed`; none `filterLatLon`; none `filterGpsValid`; none `showSummaryTrack`; none `showMapPark`; none `showMapDirection`; none `showMapAlarm`; none `searchPicture`; none `showMapPicture`; none `showSpeedAndDirection`; none `selectAll`
- Validación: helpers: enterDigital · regex: `/^#[0-9A-F]{6}$/` `/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/` · mensajes: Different colors are displayed for empty vehicles (EN) / Empty car track (EN) / Sel Alarm / Sel TODOS / ¡Seleccione el tipo de alarma!
- Payload leído de JS (`data.*=`): `alarmTypes`, `directionDistance`, `filterParam`, `parkTime`, `showTrackSummary`, `showType`

## ttxvideo  (2 pantallas/diálogos nuevos)

- **Qué es**: (solapa con bloque Video) instalador de herramienta de captura y parámetros de sitio
- **Alcanzable**: Via Location
- **China-específico**: Genérico


### `ttxvideo/downLoader.html` · Instalación de herramientas de captura de audio

- Alcance: cadena estática downLoader.html <- dispatchToolNew.js <- Location.html · doc 26/27: SI
- Sin formulario ni endpoints propios (contenedor/visor)

### `ttxvideo/siteInfo.html` · Configuración de parámetros

- Alcance: cadena estática siteInfo.html <- location_ztree.js <- Location.html · doc 26/27: SI · args URL: `infoType`
- Opciones: `getStreamTypes`: 1=Sub-stream, 0=Transmisión principal | `getSpeakTimes`: 0=No cerrar automáticamente, 1=Después de 1 minuto de inactividad, 2=Después de 2 minutos de inactividad, 3=Después de 3 minutos de descanso, 4=Después de 4 minutos de inactividad, 5=Después de 5 minutos de inactividad, 6=Después de 6 minutos de inactividad, 7=Después de 7 minutos de inactividad, 8=Después de 8 minutos de inactividad, 9=Después de 9 minutos de inactividad, 10=Después de 10 minutos de inactividad, 15=Después de 15 minutos de inactividad | `getMaxPictures`: 0=Mostrar 16 imágenes, 1=Mostrar 25 imágenes, 2=Mostrar 36 imágenes, 3=Display 64 Screens (EN), 4=Display 100 Screens (EN), 5=Display 121 Screens (EN) | `getRefreshInterval`: 2=2s, 5=5s, 10=10s, 15=15s, 20=20s, 30=30s, 60=60s, 90=90s | `getGeocoderMapTypes`: 0=Predeterminado, 1=Google Map, 2=Mapa de Baidu, 3=Autonavi, 4=Barra de mapa
- Validación: helpers: enterDigital · mensajes: El tamaño mínimo del clúster no está dentro del alcance / Informacion Basica
- Endpoints: GET `StandardUserAction_setParamInfos.action`
- Payload leído de JS (`data.*=`): `p1`, `p3`
## Utilidades sin pantalla

`js/commonFile.js`, `js/vehicleTeamTree.js` (árbol empresa/vehículo), `js/ttx-upload/ttx-upload.js` (subida con progreso, usada por apelaciones de alarma), `CountryPage/areaCodes.js` (tabla de prefijos telefónicos por país). Genéricas; se reimplementan como componentes.

## (1) Contradicciones y correcciones a docs 26-27

1. Doc 26 §9.1 daba por no espejados (404) los diálogos de waybill, DirtTruck, HelpCenter y supuso rutas «`…_add/_save/_update/_approve`». Real: `StandardWaybillAction_saveOrUpdate`, `StandardApprovalAction_saveApprovalInfo`, `StandardApprovalLeaveAction_saveApprovalLeave`/`saveUpgrade`/`savePushInfo`, `StandardEleCirAction_saveApprovalType`/`saveApprovalProcessInfo`/`savePushInfo`, `StandardSendCarAction_save`/`setSendIdno`/`changeMile`, `StandardDepAction_add`; escombros: `StandardRegulatoryAuthoritiesAction_{mergeProjectFiling,approvedProjectFiling,backProjectFiling,findProjectFiling,mergeApprovalProcess,addNode,approvalDetails}`, `consumptionSiteController_merge`, `CertificateController_merge`; nada se llama `_add/_update/_approve` salvo `StandardDepAction_add`.
2. Doc 26 contó PoliceManagement = 2 pantallas; hay 10 archivos / 5 diálogos más (alta de departamento y dispositivo policial incrustados en AllUserInfo/AllDeviceInfo, alarma de control facial/placa) y la pantalla se condiciona por flags de login, no por menú (coherente con `getPolicePage {result}` vacío).
3. Doc 26 y 27 no mencionan `whManagement` (módulo de sustancias peligrosas, 17 pantallas, 29 rutas `WH*Action_*`): ausente del análisis y del menú; no es parte de la oferta general.
4. Doc 27 §11 listaba como no obtenidos `showResult.html`, `selectLocation.html`, `showPicture.html` y `exportRpt_alarm.html`: ahora existen (`wisdomCarManagement/showResult`, `TaxiPhoneOrderManagement/selectLocation`, `TrackManagement/showPicture`, `SupervisionReportChengWei/exportRpt_alarm`). Siguen sin espejo `taxiRegister`, `taxiWarehouse`, `taxi_register_record`, `taxi_warehouse_record`, `RulesManagement/auditArea` (otro bloque).
5. `mobile/inspectMobile.html` y `alarmSupervision.html` (rutas `MobileAction_*`) no son flujo activo: las llamadas están comentadas; el flujo vigente es `OperationManagement/governmentHandle.html?type=21|28|29`.
6. Doc 26 §0 etiquetó waybill con «12 pantallas»; con diálogos son 12 + 15 diálogos nuevos (departamentos, tipos/niveles de aprobación, push, despacho, línea, ubicación).

## (2) Recomendación (razonada)

| Clonar | Motivo |
|---|---|
| Waybill: solicitud → aprobación multinivel → despacho (`applyForm`, `approvalInfo`, `DispatchCar`, `selectWaybillType`, `department_*`, `approvalType_add`, `approvalLeave_add`, `pushInformation*`) como **módulo activable** | Flujo de flota corporativa reutilizable; formularios y endpoints ahora conocidos. Usar solo `approvalProcessNew` (la vieja es duplicada, doc 26 #9). Prioridad MEDIA |
| `safety-alarm-shield`, `CountryPage` (prefijo telefónico), `ttx-upload`, `vehicleTeamTree` | Genéricos, pequeños y ya usados por pantallas del menú |
| wisdomCar: solo el patrón CRUD de evaluación (versión → clase → elemento → nivel → ciclo → plan → resultado) y umbrales | Solo si hay demanda de gestión de conductores/taxis; BAJA |
| `open/player/*` | Solo si se clona la API abierta (doc 19/19a): descarga FTP y selección de tiempo |

| No clonar | Motivo |
|---|---|
| whManagement | 危化品 China, etiquetas zh incrustadas, mapa Baidu, flag `isChemicals`; 9 de 17 pantallas huérfanas |
| Police, xtd, Edu, ChengWei, DirtTruck, crédito/tarifas/estaciones/auditoría de wisdomCar | Regulación o clientes chinos; sin equivalente (BAJA, doc 26/27) |
| mobile | Código muerto |
| HelpCenter, SafeProduct | Ayuda propia del proveedor (Brontobyte debe tener la suya) |

Riesgos a no copiar: escrituras por GET (`reDlPathEx` descarga con ruta de archivo como parámetro `filePath`: posible path traversal si se replica) y validaciones solo en cliente (`req` es heurístico); nombres con errata.

## (3) Sin confirmar

- Verbo HTTP de 28 rutas marcadas `?` y formato real de respuesta (solo se sabe qué campos lee el JS).
- Obligatoriedad: inferida de comparaciones `name==` junto a `not_be_empty`; asterisco visual no extraído en todos los casos; `length` de flexPanel es posicional y a veces desalineado en el fuente.
- Opciones de combos cargadas por AJAX (empresa, departamento, tipos de aprobación, índices) no figuran; solo los combos construidos con `push({id,name})`.
- Etiquetas de whManagement: las del fuente son chino; las marcadas `(EN)` provienen de `lang_en.js` (no hay traducción es).
- Valores de los flags `isChemicals`, `isPolice`, `isXinTianDi`, `isZSYRoadList` en el tenant real y si `navpages.json` es el menú completo o filtrado por privilegio del usuario (se asumió filtrado).
- Referentes dinámicos (strings construidos) que el grafo estático no ve: las 9 huérfanas de whManagement podrían abrirse así; HelpCenter/SafeProduct se asumen solo de `helpcenter.html`.
- Permisos (privi) por diálogo: no aparecen en el cliente salvo `isZSY*`.
