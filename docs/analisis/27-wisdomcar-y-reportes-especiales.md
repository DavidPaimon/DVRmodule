# 27 - wisdomCar (taxi/transporte inteligente) y reportes especiales de CMSV6

Complementa `24-reportes.md` (tabla de columnas/endpoints por página: NO se repite aquí). Este documento cubre lo no tabular o con gráficas/mapas/formularios/diálogos, los reportes que el script no pudo parsear y lo que 24 no puede ver (diálogos `*_info.html`, cuyos stubs del espejo son 404).
Fuentes: espejo `.analysis/mirror/808gps/{wisdomCarManagement,TaxiOperationDataAnalysis,wisdomMuck,StatisticalReports}`, `lang_es.js`, menú `00-menu-servidor.txt`, y descarga GET de los html/js estáticos de diálogos desde el servidor (no requieren login; guardados fuera del repo). Nada se implementó ni se escribió en el servidor.

Convenciones de prioridad (fuera de China): **PRIORIDAD ALTA / MEDIA / BAJA**. Marca **CHINA-ESPECÍFICO** cuando depende de normativa, mapas o servicios chinos.

---

## 0. Hallazgos transversales

**Menú y permisos**
- Raíz `wisdomCar` = `wisdomCarManagement/StatisticalReports.html`, `privi=60`. Los 100+ hijos tienen `privi` vacío en el menú: el control real es server-side por usuario (el menú llega ya filtrado). No hay códigos de privilegio por pantalla que clonar; el clon debe definir los suyos.
- Raíz `Personalizar OperationReport` (cycle) = daily_rpt / weekly_rpt / monthly_rpt (sección 9).

**Cuatro familias de backend** (el clon debe decidir cuáles replica):
1. `StandardXxxAction_*.action` (Struts, bajo `/808gps/`, devuelven `{result:0,...}` y listas como `{result,pagination:{currentPage,totalPages,pageRecords,totalRecords,startRecord,endRecord,hasNextPage,...},infos:[...]}`). Verificado en vivo (sin cifrado): `allBookinLlocations`, `loadIndicatorVersion`, `loadWarningThreshold`, `loadEvaluationCycle` devuelven `infos:[]` en este tenant (módulo sin datos).
2. `/taxiQueryCount/*`, `/taxi_supervision/*`, `/report/shift_management/*`, `/report/netSafeRpt/*`, `/vehicleDrivingSummaryController/*`: controladores REST (Spring) en raíz (no bajo `/808gps/`). Verificado: GET responde **405** (existen, solo POST; flexigrid hace POST). No se probó POST (regla: solo lecturas).
3. Servidor de gate/almacenamiento: comandos a terminal (`StandardLoginAction_getGateStoServer.action` devuelve ip/puerto; luego `3/5` = captura de foto, `2/5` = TTS/información, vía `$.myajax.postC(ip,port,...)`).
4. Rutas absolutas con errata: `/808gps/StanardTaxiOperationReportAction_*` ("Stanard") y `StanardTaxiOperationReportAction_*` en los reportes de operación.

**Patrones comunes**
- Listas: flexigrid -> POST con `page`, `rows`, `sortname/sortorder`, `query/qtype` y `params[]`; casi todo filtro viaja como `json=encodeURIComponent(JSON.stringify(searchOpt.requireParam))` + `begintime`, `endtime`, `toMap`, `selCompanyId`, `selCompanyLeave`, `vehiIdnos`.
- Exportación: `document.reportForm.action = "<endpoint>Excel...?exportType=&toMap=&begintime=&endtime=&selCompanyId=&vehiIdnos=&xzOrPage=1"` + `ajaxSubmit`; respuesta `{result:0}` o vacío = encolado en "centro de descargas" (`add_to_down_load_center`), no hay descarga directa.
- CRUD de catálogos: lista `loadX`, un registro `loadOneX?id=`, guardar `mergeX?id=` (POST, mismo endpoint crea/edita), borrar `delX?id=`, unicidad `checkXName?name=&id=` (GET previo al guardado).
- Selección de vehículo/conductor/empresa/pasajero: diálogo `StatisticalReports/selectInfo.html?type=selVehicle|selDriver|selCompany|selPassenger|selIndicatorVersion|selEvaluationCycle|selIndexClass&singleSelect=&selectAll=...` (genérico: un único componente "selector con búsqueda").
- Validación estándar de formularios: campo vacío -> "No puede estar vacio!"; nombre repetido -> `errNameExist` (check GET); fin <= inicio -> "Intervalo de tiempo no válido".
- Cifrado AES-ECB (clave `ttx123456Aes1234`): las respuestas inspeccionadas aquí NO vinieron cifradas; si el servidor habilita cifrado, el cliente las descifra en `myajax.js`. El clon no necesita reproducirlo.
- Seguridad a corregir en el clon: `jsession` viaja en query string (`StandardApiAction_*?jsession=`), comandos mutadores por GET (`delX`, `issuedVehicles`, `meterControl`, `warningReminder`), mapas Baidu con clave en cliente.

**Hecho clave de producto**: `Industry_data_analysis` es una maqueta estática con datos hardcodeados (sección 3.1). Varias pantallas (tarifas remotas, evaluación) solo tienen sentido con taxímetros/terminales chinos.

### Recomendación de clonación (resumen)

| Qué | Prioridad | Razón |
|---|---|---|
| Reportes de alarma filtrados por tipo (Anti_hijacking_alarm_report, 11 variantes) | MEDIA | Es el reporte de alarmas genérico con filtro fijo de tipo; clonar como vistas guardadas del reporte de alarmas (pageType -> lista de códigos). Tratamiento/lote de alarmas es valioso. |
| Estadísticas de flota: online rate, tiempo de operación, vehículos en operación (tendencia), excepciones por vehículo | MEDIA | KPIs de flota genéricos, simples (1 tabla o 1 línea). |
| Comparación taxi/ride-hailing (pie + 6 KPIs por vehículo) | BAJA | Concepto específico taxi vs plataforma. |
| Carga/vacío (load factor), distribución de distancias, ingresos pico/valle | BAJA | Dependen de taxímetro con estado vacío/pasajero (señal china GB). Útil solo si hay taxis con taxímetro. |
| Publicación de información a terminal (TTS/pantalla) y captura remota de fotos | MEDIA | Comandos genéricos a terminal, ya cubiertos por otros módulos (mensajes/foto); solo reutilizar. |
| Quejas (PQR) de servicio + objetos perdidos + fuera de la ciudad | MEDIA | CRUD simple útil para transporte público; objetos perdidos usa búsqueda de trayectoria por zona/hora (valor real). |
| Pedidos telefónicos (taxi despacho) + estaciones de llamada + lugares de cita | BAJA | Requiere app de pasajero, taxímetro y mapa Baidu; mercado LatAm usa otras plataformas. Si se hace: rediseñar sobre el mapa del proyecto. |
| Evaluación/crédito de conductores y empresas (versiones, clases, ítems, ciclos, planes, resultados, alertas, publicación XML) | BAJA (modelo) / MEDIA (idea) | Es un motor de scorecard completo; la publicación XML y "información crediticia" son regulatorias chinas. Idea reutilizable: score de conductor por ciclo con niveles y alertas. |
| Tarifas remotas / bloqueo de taxímetro / documentos de flete | BAJA | CHINA-ESPECÍFICO (taxímetro regulado, "freight plan" = tarifas del taxímetro). |
| Net/Safe RPT (reporte diario/semanal/mensual de control en red + seguridad activa) | BAJA el contenido, MEDIA el patrón | CHINA-ESPECÍFICO (联网联控, ranking regional). Patrón de calendario + asistente + descarga merece clonarse para reportes programados. |
| Industry_data_analysis, wisdomMuck, direction/muck-screen | BAJA | Maqueta estática / escombros (China). No clonar. |
| Auditoría de inspección (tareas, listas de vehículos, entradas anormales) | BAJA | Flujo de inspección de policía de tránsito china con app móvil. |

---

## 1. Pedidos telefónicos, citas, estaciones y pasajeros

### 1.1 TaxiPhoneOrderManagement/taxiPhoneOrder.html (Pedidos telefónicos CMS) - BAJA, CHINA-ESPECÍFICO (Baidu BMap)
- **propósito**: despacho manual de taxis por llamada: crear pedido (inicio/fin en mapa), elegir taxis cercanos y emitir la orden al terminal; ver/cancelar/reasignar pedidos.
- **layout**: mapa Baidu a pantalla completa (`#l-map`) + panel plegable izquierdo con 2 bloques: (a) consulta por teléfono del conductor (`driverPhone`, botón buscar -> traza la orden) y (b) "nuevo pedido"; panel inferior/derecho con 2 pestañas (tabla de pedidos en vivo + tabla de puntos de trayectoria de búsqueda) y botón exportar. Clics en la tabla pintan marcador/ruta en el mapa.
- **filtros**: teléfono del conductor (solo dígitos, maxlength 20). Histórico (diálogo `taxiPhoneOrderHistory.html`): fecha inicio/fin, estado, tipo, fuente, teléfono.
- **columnas** (`#trackPointTable`): operador, nº de pedido, tipo, fuente, hora de uso, tarifa, teléfono pasajero, **puntaje de crédito del pasajero**, inicio (link a mapa), fin (link a mapa), estado, vehículo y conductor asignados; acciones (emitir / cancelar / reasignar).
- **enums**: tipo `0` Llamada instantánea, `1` Libro de vehículo (cita); fuente `0` Plataforma, `1` APP de pasajeros; estado `0` No emitido, `1` Ya emitido, `2` Recibido por conductor, `3` En ejecución, `4` Completado, `5` Cancelado por centro, `6` Cancelado por conductor, `7` Cancelado por pasajero. Emitir solo si estado no en {2,3,4,5,7}; cancelar solo si no en {4,5,7}; reasignar solo si estado = 6.
- **formulario "nuevo pedido"** (validación en cliente, en este orden):
  | campo | tipo | oblig. | validación |
  |---|---|---|---|
  | inicio (marcador + buscador de dirección con autocompletar, o "lugares frecuentes") | mapa/texto | sí | "Inicio no puede estar vacío" |
  | fin (ídem) | mapa/texto | sí | idem |
  | tipo (`distance`) | combo | sí | 0 o 1; si 0 la hora = ahora |
  | hora de uso (`endtime`, visible solo si tipo=1) | fecha-hora | sí si tipo=1 | debe ser > hora actual ("El tiempo de uso no debe ser menor que el actual") |
  | tarifa (`orderFee`) | numérico | sí | maxlength 8; se recorta punto final |
  | teléfono del pasajero | numérico | sí | maxlength 13 |
  | nº de pasajeros | numérico | no | maxlength 2 |
  | descripción | textarea | no | maxlength 200 |
  Anti doble envío: flag `isSaving`. Coordenadas: BD09 (Baidu) -> GCJ02 -> WGS84 antes de enviar.
- **flujo emitir**: tras guardar se abre `selectInfo.html` (820x530): tabla de taxis candidatos con filtro **rango** (1/2/4/5 km, ilimitado) y **estado** (todos / vacío / pesado), columnas placa, empresa, flota, conductor, puntaje de crédito del conductor, operador; botón "Emitido". Reasignar usa el mismo diálogo con `reassignment=<vehiIdno>`.
- **endpoints**:
  | método | ruta | params | respuesta |
  |---|---|---|---|
  | POST | `StandardApiAction_savePhoneOrder.action?jsession=` | `sp=lat,lng` `ep=lat,lng` `time` `tp` `ph` `pn` `desc` `fee` `startAddress` `endAddress` | `{result,order:{id,orderStartPos,...}}` |
  | POST | `StandardApiAction_issueInstruction.action?jsession=` | `id` (pedido) `vehiIds` `type`(116 emitir / 118 cancelar) | `{result,data}` |
  | POST | `StandardApiAction_loadOrderVehicle.action?jsession=` | `orderStartPos` `reassignment` + filtros rango/estado | lista taxis (flexigrid) |
  | POST | `StandardApiAction_listPhoneOrderRefresh.action?jsession=` | `ids=<csv>` (sondeo periódico de estado) | `{infos:[{id,orderStatus,vehiIdno,driver}]}` |
  | POST | `StandardApiAction_listPhoneOrder.action?jsession=` | histórico: fechas, estado, tipo, fuente, teléfono | lista paginada |
  | GET | `PhoneOrderAction_queryOrderInfoByPhone.action?driverPhone=` | - | orden en curso del conductor |
  | POST | `PhoneOrderAction_loadScheduleVehicle.action` | - | taxis para despacho (select_delivery_vehicle) |
  | POST | `PhoneOrderAction_exportTrackVehicle.action?devProtocolType=1` | - | exportación a centro de descargas |
  - Códigos de error: 3 timeout, 5 sesión, 6 excepción, 7 parámetro, 13 sin permiso, **50001** pasajero con pedidos incompletos, **62000** (devuelve estado actual en `data`).
- **permisos**: menú `phoneOrder-detail` sin privi; el servidor valida (13).
- **notas**: mapa Baidu es dependencia dura (autocompletar, geocodificación, clave `initBaiduUserMapKey`). Un clon necesita proveedor de geocodificación propio. Pasajero "crédito" proviene del módulo de integridad (1.4).

### 1.2 common_car_appointment_locations.html (Ubicaciones de citas de autos comunes) - BAJA
- **propósito**: catálogo de lugares frecuentes de recogida/destino (hospital, estación...) para los pedidos telefónicos.
- **filtros**: búsqueda por nombre. **columnas**: operador, índice, nombre del lugar, ubicación (texto), tipo de ubicación, teléfono, notas.
- **diálogo** `common_car_appointment_locations_info.html` (crear/ver/editar): nombre* (texto), ubicación* (selector en mapa `selectLocation.html`, guarda `locationPosition` lat/lng + `locationDescription` texto), tipo (texto), teléfono (texto), notas (textarea). Validación: nombre vacío -> "No puede estar vacio!".
- **endpoints**: GET `StandardLocationInfoAction_allBookinLlocations.action?type=0` (lista, paginada), GET `StandardLocationInfoAction_singleLocationInfo.action?type=0&id=`, POST `StandardLocationInfoAction_mergeLocationInfo.action?id=` (`locationName`,`locationPosition`,`locationDescription`,`phone`,`locationType`,`remark`), GET `StandardLocationInfoAction_delLocationInfo.action?id=` (confirmación "No es posible restaurar después de borrar").

### 1.3 Smart_call_station.html (Estaciones de llamada inteligentes) - BAJA, CHINA-ESPECÍFICO
- **propósito**: puntos de espera/llamada de taxis ("estación de llamada") con ruta cercana.
- **columnas**: operador, índice, abreviatura, número de estación, ubicación, teléfono, ruta cercana, notas.
- **diálogo** `Smart_call_station_info.html`: abreviatura* (texto), número* (texto), ubicación* (mapa), teléfono (texto), ruta cercana* (texto), notas (textarea). Obligatorios: nombre, número, ruta cercana (según validación del JS).
- **endpoints**: mismos que 1.2 con `type=1`; guardar `StandardLocationInfoAction_mergeCallStationInfo.action?id=` (`locationName`,`num`,`locationPosition`,`locationDescription`,`phone`,`nearbyRoute`,`remark`).

### 1.4 passenger_info_management.html + passenger_integrity_management.html + passenger_bad_record.html (Pasajeros) - BAJA
- **propósito**: padrón de pasajeros con "puntaje de crédito/integridad" y registro de malas conductas (cancelar llamada, incumplir llamada).
- **diálogo pasajero** (`passenger_info.html`): nombre* (texto), teléfono (texto), género (radio: 1 hombre / 0 mujer / 3 desconocido, default 3), edad (num), discapacitado (radio sí=1/no=0), embarazada (radio), lugar frecuente (selector en mapa -> `commonLocations` + `locationDescription`), notas (textarea).
- **endpoints**: GET `StandardLocationInfoAction_loadPassengerInfo.action` (lista), GET `..._singlePassengerInfo.action?id=`, POST `..._mergePassengerInfo.action?id=` (`name`,`phone`,`age`,`sex`,`disabled`,`pregnantWoman`,`remark`,`commonLocations`,`locationDescription`), GET `..._delPassengerInfo.action?id=`.
- **integridad** (`passenger_integrity_management.html`): selector múltiple de pasajeros (con "todos") + exportar; GET `StandardLocationInfoAction_loadPassengerInfoById.action`; export `StandardLocationInfoAction_passengerIntegrityExcel.action?exportType=&passengers=&xzOrPage=1`. Conductor: `driver_integrity_management.html` análogo (`loadDriversIntegrity`, `driverIntegrityExcel?driverIds=`).
- **mala conducta** (`passenger_bad_record`, `driver_bad_record`): lista + diálogo con pasajero/conductor* (selector, deshabilitado al editar), operador (texto), hora de operación (fecha-hora), tipo (combo) y notas. Tipos pasajero: 0 Cancelación de llamada, 1 Incumplimiento de llamada. Tipos conductor: 0 No hay servicio tras pedido exitoso, 1 No informado tras completar el servicio. Endpoints: `StandardBadRecordAction_loadPassengerRecord|findPassengerRecord|mergePassengerRecord|delPassengerRecord` y `..._loadDriverRecord|findDriverRecord|mergeDriverRecord|delDriverRecord`.

### 1.5 taxiLostGoodsSearch.html (Búsqueda de propiedad perdida) - MEDIA
- **propósito**: encontrar taxis que estuvieron en una zona de recogida y otra de entrega en rangos de tiempo (objeto olvidado). Mapa + tabla + trayectoria.
- **filtros**: posición de embarque (dibujo de área en mapa con DrawingManager), hora inicio/fin de embarque, área de recogida; entrega: hora inicio/fin, área de entrega; atajos "vacío->pesado" y "pesado->vacío"; texto libre (ID, maxlength 64) para el registro.
- **validación**: inicio <= fin; embarque con fechas obligatorias; al menos una de área de recogida o entrega ("El área de recogida y de entrega no pueden estar vacías a la vez").
- **columnas**: índice, placa, conductor, empresa, tipo de región, hora de entrada (`bTm`), hora de salida (`eTm`).
- **acciones**: buscar, exportar Excel, "Registro de propiedad perdida" (diálogo `OperationManagement/taxiRegister.html`), "Almacenamiento" (`taxiWarehouse.html`), ver registros (`taxi_register_record.html`, `taxi_warehouse_record.html`).
- **endpoints**: POST `StandardApiAction_queryGoodsTrackVehicle.action?devProtocolType=1&jsession=` (`infos[]`), POST `PhoneOrderAction_exportTrackVehicle.action?devProtocolType=1` (-> centro de descargas).
- **notas**: valor real: consulta espacial-temporal sobre histórico GPS ("quién pasó por A entre t1-t2 y por B entre t3-t4"). Requiere estado vacío/pasajero del taxímetro para los atajos.

---

## 2. Reportes de pedido/operación taxi (con particularidades; columnas en 24)

Todos son hijos de `wisdomCarManagement/swtichVehiNetInPage.html?objectType=N` (despachador: 1 = vehículo, 2 = conductor/grupo; ver sección dispatchers de 24). BAJA, CHINA-ESPECÍFICO en general (dependen de taxímetro y pedido telefónico).

| Menú | objectType | Endpoint (todos `Stanard...` salvo indicado) | Notas |
|---|---|---|---|
| Operaciones diarias | 1 | `StanardTaxiOperationReportAction_vehicleDaily.action` | export común `..._summaryExcelRemix.action` |
| Operaciones mensuales | 2 | `..._vehicleMonth.action` | idem |
| Turno RPT resumen / detalle | 3 / 4 | `..._onDutySummer.action` / `..._onDutyDetail.action` | |
| Pedido teléfono resumen / detalle | 5 / 8 | `..._phoneSummer.action` / `..._phoneDetail.action` | |
| Ingresos operativos detalle / resumen | 6 / 7 | `StandardReportTaxiSingleOperationAction_listDetail|listSummary.action` (+`detailExcel|summaryExcel`) | |
| Evaluación del servicio detalle / resumen | 9 / 10 | `StandardServiceQualityAction_serviceRating|serviceRatingSummary.action` | detalle permite crear queja desde fila (`OperationManagement/taxiComplaint.html?type=add&vehiId=...`) |
| Ingresos máx. empresa / noche blanca | - | `StandardTaxiOperationIncomeAction_listDetail.action?type=1` (tabla) y `?type=2` (gráfica); parámetros de franja: `getSystemParam.action?type=PeakPeriodHour` / `type=WhiteEveningTime` | ver 2.1 |
| Ranking de ingresos operativos | - | `OperatingIncomeRankingAction_summary.action?byId=1` (+`summaryExcel`) | selector de estadística: Vehículo / Conductor / Compañía; periodicidad Diaria... |
| Análisis al conducir | - | `StandardSigninAction_WorkingTimeAnalysis.action?objectType=41` (+`WorkingTimeExcel`) | por conductor |

### 2.1 taxi_company_operating_high_low_peak.html y taxi_white_evening_shift_income.html
- **propósito**: ingresos de la empresa en horas pico/valle y en turno de "noche blanca".
- **filtros**: rango de fechas, empresa (árbol, `selCompanyId`, `selCompanyLeave`).
- **gráfica**: línea con 4 series: Ingresos promedio, Ingreso promedio diario del vehículo, Ingreso máximo del vehículo, Valor de salida del kilómetro (RMB). Eje X = rango de fechas; datos de `type=2` (`result`, `infos[]`). Tabla con los mismos 4 valores por fecha (`type=1`).
- **notas**: las franjas pico/noche se parametrizan en el servidor (`getSystemParam`). Moneda hardcodeada RMB: parametrizar en el clon.

---

## 3. Estadísticas de operación (no tabulares)

### 3.1 Industry_data_analysis.html (Análisis de datos de la industria) - BAJA, **no clonar**
- **propósito declarado**: panorama sectorial (empresas, vehículos, conductores) con 3 bloques "tabla de atributos + gráfica".
- **hallazgo**: **maqueta con datos fijos**. No hace ninguna llamada de red. Series hardcodeadas: empresas `[10,9,7,4,5]`, vehículos `[500,450,350,50]`, conductores `[1000,500,700,200,500]` (X = 1..N).
- **bloques**: (1) Tendencia de nº de empresas: atributos naturaleza económica / total de vehículos / tamaño de plantilla / escala de capital / nivel de reputación; (2) Tendencia de vehículos: combustible / modelo (taxi vs ride-hailing) / vida útil; (3) Tendencia de conductores: edad / experiencia / reputación. Cada atributo es un combo (readonly) con rangos fijos (p. ej. 0-50/50-100/100-500/500-1000/>1000 unidades; combustible diesel/gasolina/eléctrico puro/LNG/ONG/LPG/otro; edad 20-30...>60).
- **gráficas**: 3 líneas (`type:'line'`), una serie cada una.
- **endpoints**: ninguno. **permisos**: menú `Industry_data_analysis`.

### 3.2 Working_vehicle_statistics.html (Vehículos en operación) - MEDIA
- **propósito**: promedio diario de vehículos en operación por empresa en un rango.
- **filtros**: empresa* (selector; "Porfavor Elegir Empresa!"), fecha inicio/fin (inicio <= fin; "no hoy" -> `cheackDate`, el día actual no se consulta).
- **gráfica**: línea suave `#7AA1FF`, 1 serie "Promedio de vehículos en operación por día"; eje X `interValDateString`; si `sameMonth` usa `dateWorkMap[d].vehiOnlieNum` (conteo del día) si no `averageNum.toFixed(2)`.
- **endpoint**: GET (vía `jsonGetEx`, base raíz) `/taxiQueryCount/workingVehicleStatistics?id=<empresas csv>&begintime=&endtime=` -> `{data:{sameMonth,interValDateString[],dateWorkMap:{fecha:{vehiOnlieNum,averageNum}}}}`.
- **notas**: la clave de "operación" (qué cuenta como vehículo trabajando) está en el backend; documentar al clonar.

### 3.3 transportDistanceDistribution (Distribución de la distancia del transporte) - BAJA
- **propósito**: cuántos viajes caen en cada rango de kilómetros (0-3, 3-5, 5-10, 10-20, >20, total).
- **estructura**: `transportDistanceDistribution.html?objectType=4` = contenedor con 3 pestañas (Vehículos / Controlador / Compañía) -> `statisticsReport.html?selectType=1|2|3`.
- **filtros**: fechas, selector de vehículo/conductor/empresa según pestaña (`selectId`), `velocityType` (unidad), `vehicleType`, `selCompanyId`, `selCompanyLeave`.
- **columnas**: índice, nombre del objeto (`selectName`), (placa color, empresa en vehículo), km 0-3, 3-5, 5-10, 10-20, >20, total (+ unidad). Selector de zonas/sitios con botones agregar / borrar por lote.
- **gráficas**: barras (6 barras: 5 rangos + total) y pie (5 rebanadas), alimentadas por `data.echarts.{kmFor0and3,...,kmForTotalCount}`.
- **endpoints**: POST `/808gps/StanardTaxiOperationReportAction_getHaulDistanceDistributed.action` (params anteriores + `json`) -> `{rows, echarts}`; export `StanardTaxiOperationReportAction_exportTransport.action?isInt=1&selectType=...`.

### 3.4 Group_operation_statistics.html y Group_operation_consolidation_statistics.html (Estadísticas de operación de grupo) - BAJA
- **propósito**: operación del grupo (flota/empresa): pedidos, km totales/ocupado/vacío, recargo combustible, espera, monto, recargo regional, ingreso promedio, valor de salida por km.
- **estructura**: layui con pestañas, cada una un iframe: `Group_operation_statistics.html` = diario / mensual / resumen; `Group_operation_consolidation_statistics.html` = mensual / resumen (consolidado, envía `consolidation`).
- **filtros**: empresa (árbol, `selCompanyId`/`selCompanyLeave`), rango de fechas, **umbral "cantidad menor que"** (`#lessThan`, numérico -> `quantity`). Límites: diario sin límite declarado; mensual **máx. 6 meses** ("Tiempo de Búsqueda no más de 6 meses"); resumen **máx. 31 días** (+ aviso "Estadísticas al día siguiente, se recomienda consultar hoy al día siguiente").
- **columnas** (iguales en las 3, cambia `gPSDate` = fecha / mes / franja): empresa, total pedidos (`totalNum`), km estimados terminal, km taxi (`haveAway`), km vacío (`nullAway`), recargo combustible (RMB), tiempo espera, monto (RMB), recargo regional (RMB), ingreso promedio, valor de salida del km.
- **endpoints** (POST, raíz): `/taxiQueryCount/groupOperationStatistics/{daily|month|summary}` y `.../export?subType=8&exportType=...`. Params: `json`, `begintime`, `endtime`, `toMap`, `selCompanyId`, `selCompanyLeave`, `quantity`, `consolidation` (mensual/resumen).

### 3.5 Vehicle_online_rate.html (Tasa online de vehículos) - MEDIA
- **filtros**: rango de fechas, vehículos/grupo (`selCompanyId`, `vehiIdnos`, `vehicleType`), `days` calculado = días del rango + 1. Nota explicativa `onlineRateSummaryExplain`.
- **columnas**: índice, placa, nombre, color de placa, empresa, tiempo en línea, duración fuera de línea, **tasa en línea**, recuento en línea.
- **endpoints**: POST `/taxiQueryCount/vehicleOnlineRate/list`, `.../export?excelType=1&exportType=`.
- Complementa (no duplica) los reportes genéricos de tasa online de `StatisticalReports`.

### 3.6 Vehicle_operation_time_statistics.html (Tiempo de operación por vehículo) - MEDIA
- **columnas**: índice, placa, empresa, fecha, duración de operación del día (h; `haveTime/3600` con 2 decimales). Aviso: estadística al día siguiente.
- **endpoints**: POST `/taxiQueryCount/vehicleOperationTimeStatistics/list` y `.../export?1` (versión alternativa comentada: `/vehicleDrivingSummaryController/vehicleDrivingSummary/list|export`).

### 3.7 Historical_load_factor.html (Factor de carga histórico) - BAJA
- **columnas**: empresa, franja horaria (`timeSlot`), nº vehículos pesados (con pasajero), nº vehículos vacíos, **factor de carga**. Aviso día siguiente.
- **endpoints**: POST `/taxiQueryCount/queryHistoricalLoadFactor/list|export?subType=8&exportType=`.

### 3.8 Exception_module_query.html (Consulta de módulo de excepciones) - MEDIA
- **propósito**: lista de vehículos por métrica de excepción (outliers por umbral).
- **filtros**: fechas, empresa/vehículo (`selCompanyId`, `vehicleType`), **tipo de excepción** (combo `queryType`: 1 Nº de operaciones, 2 Fotos de vehículo (`report_vehicle_photo`), 3 Pasajeros-km, 4 Duración de pasajeros; default 1) y **cantidad menor que** (`lessThan`, numérico).
- **columnas**: índice, placa, empresa, tipo de excepción (traducido), cantidad.
- **endpoints**: POST `/taxiQueryCount/exceptionModuleQuery/list`, `.../export?excelType=1&exportType=`.

### 3.9 Capacity_Statistics_of_Key_Regions.html (Capacidad por zonas clave) - BAJA, CHINA-ESPECÍFICO
- **propósito**: serie horaria de vehículos en línea / pesados / vacíos dentro de una zona clave (regiones administrativas o tipos de región).
- **filtros**: modo de búsqueda (combo: 1 Región, 2 Tipo de región, 3 Ciudad regional), caja de búsqueda aproximada (`find_area`), **árbol de regiones/empresas** (`companyTree`), fecha única (`gpsDate`, "no hoy").
- **gráfica**: línea con 3 series `Vehículos en línea`, `Nº de vehículos pesados`, `Nº de vehículos vacíos`; eje X `times` (horas). Datos llegan como strings CSV: `data.vehiOnlieNum`, `data.vehiWeightNum`, `data.vehiEmptyNum` (`split(",")`).
- **endpoints**: GET `StandardRegulatoryAuthoritiesAction_loadCompanyList.action` (empresas/flotas; verificado en vivo: `{result,companys:[{id,name,parentId,level,companyId,actName,organizationCode,vehiAddDel,quasiTransport}]}`), POST `/taxiQueryCount/loadArea?name=&type=` (regiones por modo 1/2), GET `/taxiQueryCount/Capacity_Statistics?id=<regionId>&gpsDate=`.
- **notas**: las "regiones" son marcas de mapa del módulo de regiones administrativas (`mapMarkManager`), de ahí que pida "abrir primero la gestión de región administrativa" en pantallas relacionadas.

### 3.10 Comparison_of_hailing_and_cruise_cars.html (Comparación taxi de calle vs ride-hailing) - BAJA, CHINA-ESPECÍFICO
- **filtros**: empresa* (selector), rango de fechas (**máx. 31 días**).
- **gráficas**: línea de 2 series (ride-hailing vs cruiser) por fecha (`getLineData(param1,param2,dates)`) y pie de proporción de vehículos (`onlineCarNumber` vs `txaiNumber`).
- **KPIs por vehículo** (tabla comparativa, columnas A/B/diferencia %): ingresos (`Amount/10/N`), km con pasajero, nº de pedidos, infracciones, quejas; diferencia = `(mayor-menor)/menor`.
- **endpoints**: GET `/taxiQueryCount/queryContrast?id=&begintime=&endtime=` -> `{data:{companyName,onlineCarNumber,txaiNumber,onlineAmount,taxiAmount,onlineHaveAway,taxiHaveAway,onlineTotalNum,taxiTotalNum,onlineViolationNumber,taxiViolationNumber,onlineComplaintsNumber,...}}`; export `/taxiQueryCount/queryContrast/export?id=&begintime=&endtime=&exportType=`.

---

## 4. Supervisión de la industria y alarmas

### 4.1 Anti_hijacking_alarm_report.html?rtype=2&pageType=N (Estadísticas de alarma) - MEDIA
- **propósito**: un único reporte de detalle de alarmas parametrizado por `pageType`, que fija el filtro de tipos de alarma:
  | pageType | Menú | códigos de alarma (`focusAlarmTypes`) |
  |---|---|---|
  | 1 | Anti-secuestro | 36 |
  | 2 | Anti-robo de vehículo | 217 (Vehículos robados) |
  | 3 | Alarma de pasajero | 1015 |
  | 4 | Pasajeros sin mascarilla | 1014 |
  | 5 | Temperatura anormal del conductor | 1002 (+ columna temperatura del conductor) |
  | 6 | Temperatura anormal del pasajero | 1013 (+ columna temperatura corporal) |
  | 7 | Conductor sin mascarilla | 1429 |
  | 8 | Pasajero no activa el taxímetro | 848 |
  | 9 | Corte de energía | 206 (Fallo del suministro principal) |
  | 10 | Cinturón sin abrochar | 404 (Sin cinturones de seguridad) |
  | 11 | Subida/bajada ilegal | 1348,1349 (combo de subtipo `getArmTypes`: todos / 1348 / 1349; muestra "Info de alarma") |
- **filtros**: fechas, vehículos/empresa (obligatorio "Seleccione un grupo de colaboración"), estado de procesamiento (todos/dispositivo/plataforma/...), método de procesamiento (`handleWay`), estado de informe (`reportStatus`, default 5), duración de alarma (segundos, solo dígitos), tipo (solo pageType 11).
- **columnas**: ver 24 (27 columnas); extra relevante: estado, usuario, contenido y tiempo de manejo, estado del informe (foto/evidencia adjunta, `picId`).
- **acciones**: tratar alarma individual (diálogo `EvidenceManagement/alarmHandleNew.html?guid=&alarmType=&armStartTime=`) y **tratamiento por lote** (`btnBatchHandle`: selecciona filas -> `alarmHandleNew.html?isBatch=1&handle=`); tras guardar la fila pasa a "Procesado". Ver informe de procesamiento (`StatisticalReports/processingReport.html?alarmId=`).
- **endpoints**: POST `/report/StandardReportAlarmAction_detail.action?byId=1` (params: `type`=códigos CSV, fechas, `handleStatus`, `handleWay`, `reportStatus`, `alarmLength`, `json`), `/report/StandardReportAlarmAction_detailExcelModel.action`, `/report/StandardReportAlarmAction_rocessingReport.action` (errata del backend), POST `StandardPositionAction_saveAlarmHandle.action` (`typeIdno`, `handleStatus`, `handleContent`, guid, etc.).
- **notas**: los nombres de varios códigos (36, 1002, 1013-1015, 1429, 848, 1348/1349) no están en `lang_es.js`; hay que mapearlos al catálogo de alarmas del proyecto. Recomendación: implementar como "vistas guardadas" del reporte de alarmas existente.

### 4.2 hot_area.html / gather_alarm_detail.html / Cross_regional_operation_schedule.html - BAJA, CHINA-ESPECÍFICO
- **propósito**: detalle de alarmas de plataforma generadas por geocercas de taxi: punto caliente (alarmas 341 Advertencia / 342 Alarma de punto de acceso), agrupación (`type=340`), y operación entre regiones.
- **filtros**: fechas (preset: personalizado/ahora/ayer/2 días/7 días/mes), empresa (árbol), tipo de alarma (solo hot_area: combo 341,342 / 341 / 342), nivel.
- **columnas**: ver 24; clave: región (`param2` = id de marca de mapa), inicio, fin, duración, info de alarma, acción "detalles del vehículo".
- **acciones**: "Detalles del vehículo" -> GET `StandardTaxiSupervisionAction_detailVehicle.action?markId=&begintime=&guid=` (vehículos dentro del hotspot en ese instante) y abre mapa `ttxmap2.0.html?...&globalMarkerId=` con la región; cross-regional abre `...&isSystem=taxiArea`.
- **endpoints**: POST `StandardTaxiSupervisionAction_detail.action` (param `type`: 340 gather, 341/342 hot, otros para cross; `subType` en export: 6 hot, 5 gather, 8 cross-regional), POST `StandardTaxiSupervisionAction_detailExcel.action?subType=&exportType=&toMap=...`.
- **notas**: depende de que existan "marcas de mapa" tipo región/zona (módulo de zonas). Si el proyecto ya tiene geocercas con alarmas de entrada/salida, esto es un reporte más.

### 4.3 Despacho de emergencia: taxi_emergency_plan / emergency_dispatch_execution / emergency_dispatch_records - BAJA, CHINA-ESPECÍFICO
- **propósito**: plan de despacho de emergencia (texto a enviar a un grupo de taxis, inmediato o programado) y su historial.
- **plan** (`taxi_emergency_plan` + diálogo `OperationManagement/taxiEmergencyPlan.html`): nombre* (texto, único `checkNameExist`), motivo (textarea), plan de emergencia (textarea), mensaje a enviar* (textarea, **máx. 240 caracteres**; "¡El contenido del mensaje entregado no puede estar vacío!"). Endpoints: POST `StandardTaxiSupervisionAction_listTaxiEmergency.action`, GET `..._findTaxiEmergency.action?id=`, POST `..._mergeTaxiEmergency.action` (`id`,`name`,`emergencyReason`,`emergencyPlan`,`emergencySend`,`deleted=0`), GET `..._deleteTaxiEmergency.action?id=`, GET `..._checkNameExist.action?name=&id=`, export `detailExcel?subType=4`.
- **ejecución** (`emergency_dispatch_execution.html`): elegir plan, tabla de vehículos candidatos (placa, empresa, estado operativo, última hora GPS) con "agregar vehículo"/"borrar lote", y dos botones: **emitir ahora** o **cita** (diálogo `Appointment_distribution.html`: hora de emisión, validación "hora de cita incorrecta" si <= ahora). Tabla de resultados por vehículo (estado de entrega, hora de recepción, reenviar). Envío por gate server (`getGateStoServer` + comando de texto/TTS, máx. 1023 caracteres, comillas y saltos se sanean).
- **registros** (`emergency_dispatch_records.html`): filtro por nombre de plan y tipo de entrega (todos / 0 inmediata / 1 cita pendiente), columnas operador, hora de programación, tipo, nombre, motivo, plan, mensaje, método; detalle (`schedule_record_details.html`: placa, empresa, mensaje, hora de emisión, estados de entrega y de **evaluación** del conductor, hora de recepción, comentario); borrar registro; export.
- **endpoints**: POST `/taxi_supervision/loadScheduleRecordPage`, `/taxi_supervision/loadScheduleRecordDetails`, `/taxi_supervision/mergerScheduleRecord?deliveryType=&scheduleTime=&schedulingId=&deliveryMethod=...`, `/taxi_supervision/mergerScheduleRecordDetail?ststus=&issueTime=...`, GET `/taxi_supervision/deleteAppointmentRecord?id=`, `/taxi_supervision/exportScheduleRecord?subType=2&exportType=`.

### 4.4 taxi_complaint.html (Gestión de quejas) - MEDIA
- **filtros**: denunciante (nombre/TEL), nº de pedido, tipo de queja, estado (Todos=2 / No resuelta=0 / Procesado=1), fechas.
- **diálogo crear** (`OperationManagement/taxiComplaint.html`): denunciante, teléfono, tipo*, hora, nº de pedido (al escribirlo consulta `PhoneOrderAction_queryOrderInfoByNo.action?orderNo=`; si ya existe queja -> "información de queja ya existe"), placa, conductor... Tipos: 1 (no), 2 Rechazo, 3 Sobrecarga, 4 Desvío, 5 Mala actitud, 6 Problema con el taxímetro, 7 Uso incorrecto del taxímetro, 8 Sin taxímetro, 9 Negociación (regateo), 10 No llevó al destino, 11 Sin certificado, 12 Carpool.
- **acción procesar**: POST `StandardTaxiSupervisionAction_mergeTaxiComplaint.action?handle=1` (`id`, `handleDesc`).
- **endpoints**: POST `..._listTaxiComplaint.action`, GET `..._findTaxiComplaint.action?id=`, POST `..._mergeTaxiComplaint.action`, GET `..._deleteTaxiComplaint.action?id=`, export `detailExcel`.
- **notas**: patrón PQR; sin SLA ni adjuntos. Útil para transporte público.

### 4.5 taxi_out_town.html (Gestión de fuera de la ciudad) - BAJA
- **diálogo** `OperationManagement/taxiOutTown.html`: placa*, conductor* (selectores), fecha salida*, fecha regreso estimada* (regreso > salida: "El tiempo fuera de la ciudad no debe ser mayor que el tiempo para regresar"), notas. POST `StandardTaxiSupervisionAction_mergeTaxiOutTown.action` (`id`,`vehiId`,`driverId`,`outDate`,`backDate`,`driverName`,`remark`); lista `listTaxiOutTown`, find `findTaxiOutTown`, delete `deleteTaxiOutTown`, export `detailExcel?subType=3`.

### 4.6 Information_Release.html (Publicación de información) - MEDIA
- **propósito**: enviar texto a terminales (pantalla, TTS, publicidad) con historial de envíos y reenvío.
- **campos**: tipo de información* (radio: 1 Estado de carreteras, 2 Pronóstico del tiempo, 3 Emergencia, 4 Utilidad pública, 5 Info crediticia de empresa, 6 Info crediticia de conductor), formulario/vías de entrega (checkboxes: pantalla de terminal, TTS del terminal, pantalla de publicidad -> `InfoForm`), texto* (textarea, **máx. 1023**), vehículos* (árbol "Porfavor seleccionar vehiculo!"), "enviar a pasajeros".
- **endpoints**: GET `StandardLoginAction_getGateStoServer.action`; POST gate `2/5` con `{DevIDNO, Text, vehiIdnos, infoType, InfoForm, jsession, id}`; GET `StandardTTSAction_getInformationReleaseData.action?infoType=&vehiIdnos=` (historial).
- **notas**: tipos 5/6 se alimentan del módulo de crédito (sección 6.9).

### 4.7 Capture_pictures.html (Captura de fotos) y Multimedia_retrieval.html - MEDIA
- **captura**: campos con rango: canal (0~15), brillo (0~255), resolución (1=320x240, 2=640x480, 3=800x600...), nº de fotos (1~5), intervalo (0~5), contraste (0~127), calidad (1~10), saturación (0~127), guardar signo (radio); error "<campo> Param Error" si fuera de rango; vehículos* ("Porfavor seleccionar vehiculo!"). Envío al gate `3/5?Type=1&jsession&DevIDNO&Chn...`; resultado en tabla con foto (`LocationManagement/showPicture.html?id=`).
- **recuperación**: filtros estado/estatus del vehículo (múltiples tipos de foto: pesado, evaluación, alarma, central, ACC, cara, hora, vacío, fuera, velocidad, violación, dinámica, fatiga, distracción, conducir, llamada, pasajero), canal (todos / CH1..CHn), fuente de datos (base de datos). Endpoints: POST `/taxiQueryCount/photoList/list|export`, POST `StandardApiAction_queryPhotoTaxi.action?jsession=&devIdno=` (`MDID[]`, `Item[]`), `StandardTaxiSupervisionAction_mergeTaxiComplaint.action` (adjuntar a queja).

### 4.8 Shift_time_configuration / shift_record (Traspaso de turno) - BAJA, CHINA-ESPECÍFICO
- **config** (`Shift_configuration_details.html`): placa* (selector 1 vehículo), hora inicio* y fin* (fin > inicio: "La hora de inicio no puede ser mayor que la de finalización"); acciones crear/ver/editar/**copiar** (a otros vehículos, `selVehicle` multi)/borrar. Endpoints: POST `/report/shift_management/list_shift_configuration`, `one_shift_configuration`, `merge_shift_configuration`, GET `del_shift_configuration?id=`, `copy_shift_configuration?id=&vehiId=`.
- **registro** (`shift_record.html`): filtro tipo (`*` todos, `1113` traspaso normal, `1114` traspaso a hora incorrecta), vehículos*, fechas; POST `/report/shift_management/shift_record`, export `/report/shift_management/export`. Tipos 1113/1114 son eventos de terminal.

### 4.9 Calidad de servicio: driverViolationComplaints / serviceEvaluation*Report - BAJA
- Estadísticas de quejas por infracción (`StandardServiceQualityAction_serviceQuality.action` + `serviceQualityExcel`), detalle y resumen de evaluación del servicio (sección 2). Todo tabular; el detalle permite abrir el diálogo de queja.

---

## 5. Tarifas remotas, taxímetro y documentos de flete - BAJA, CHINA-ESPECÍFICO

### 5.1 Freight_plan_management.html + Freight_plan_infoEx.html (Plan de tarifas)
- **propósito**: perfil de tarifa del taxímetro (día/noche/pico) que se envía al taxímetro del vehículo.
- **lista**: nombre del proyecto; acciones ver/editar/borrar y **emitir a vehículos** (`StandardFreightManageAction_issuedVehicles.action?id=&devIDNO=`, GET con efecto: mutador).
- **formulario** (`Freight_plan_infoEx.html`, 3 bloques, todos obligatorios excepto radios; unicidad `checkProjectName`):
  - Bloque 1: `projectName`, nivel de ingresos residente (`residentIncomeLevel`), nivel de ingresos conductor (`driversIncomeLevel`), condición del tráfico (`trafficCondition`), calidad de servicio (`serviceQuality`), tiempo de activación del parámetro (`validPeriod`), inicio y fin de noche (`nightTimeStart/End`), km inicial (`startMileage`), km adicionales continuos (`markUpKilometers`), km de ida (`oneWayKilometer`), km "air sticker" secundario (`secondaryAirPostedKilometers`). Los campos de km **no pueden superar 99.99**.
  - Bloque 2 (precios, 16 campos): `dayTripPrice`, `nightTripPrice`, `peakTripPrice`, `dayOneWayPrice`, `nightOneWayPrice`, `peakOneWayPrice`, `daySecondTimePrice`, `nightSecondTimePrice`, `peakSecondTimePrice`, `dayStartPrice`, `nightStartPrice`, `peakStartPrice`, `dayWaitingTimePrice`, `nightWaitingTimePrice`, `peakWaitingTimePrice`, `fuelSurcharge`.
  - Bloque 3: `freeWaitingTime`, `markupTime`, `cancelMilesWithoutWaiting`, `unitTimeUsedForStroke`, `markupTimeConvertedIntoMileage`, `switchingSpeed`, método de impresión (radio auto/manual), configuración ida (auto/manual), configuración de tiempo (auto/manual), configuración de trazo (con/sin), `peakOneStartTime/EndTime`, `peakTwoStartTime/EndTime`.
- **endpoints**: GET `StandardFreightManageAction_loadFreightPlan.action?type=0`, `..._loadOneFreightPlan.action?id=`, POST `..._mergeFreightPlan.action`, GET `..._delFreightPlan.action?type=0&id=`, `..._checkProjectName.action?id=&projectName=`.

### 5.2 Remote_price_adjustment / Tariff_plan_lock / Issuing_remote_freight_documents
- **ajuste remoto**: elegir plan de tarifas* + vehículos* -> POST `StandardFreightManageAction_issuedVehicles.action?devIDNO=&id=` (`json=` con la lista). Lista de enviados con estado.
- **bloqueo de taxímetro**: botones "Bloquear/Desbloquear taxímetro" por vehículo -> `StandardFreightManageAction_meterControl.action?devIDNO=&type=` (type bloquear/desbloquear).
- **documentos**: subir archivo (**máx. 1 MB**, "Seleccione el archivo") + vehículos -> `StandardFreightManageAction_sendFreightFile.action?devIDNO=` (multipart).
- **notas**: comandos de alto impacto (bloquear taxímetro) sin confirmación visible en el JS: el clon debe exigir confirmación y registro de auditoría.

---

## 6. Evaluación y crédito de conductores y empresas (CHINA-ESPECÍFICO en regulación; BAJA clonar tal cual)

Dos módulos espejo: **conductor** (`type=0`/`versionType=0`, archivos `Driver_*`) y **empresa** (`type=1`, `Enterprise_*`); mismas pantallas, mismos endpoints `StandardDriverEvaluationAction_*` / `StandardIndexManageAction_*`, solo cambia `type`. Para empresa el objeto evaluado es empresa en lugar de conductor.

**Modelo de datos inferido** (de los formularios):
`Versión de indicadores` (puntaje inicial) -> `Clase de indicadores` (puntaje total, puntaje asignado) -> `Elemento de índice` (puntaje total, atributo +/-, método, valor) ; `Nivel de puntuación` (rangos min-max por versión) ; `Ciclo` (inicio-fin) ; `Plan` (versión + ciclo) -> `Resultados` por conductor ; `Registro de puntaje` manual ; `Umbral de alerta` por clase -> `Monitoreo` -> `Análisis` ; `Información crediticia` (publicación).

Reglas de integridad: suma de `totalScore` de ítems de una clase <= puntaje inicial de la clase; suma de `totalScore` de clases <= puntaje inicial de la versión; al editar se descuenta el propio valor anterior. Mensajes: "La suma de la puntuación total de los elementos del índice no puede superar la puntuación inicial de la clasificación".

### 6.1 Driver_indicator_version_management / Enterprise_index_version_management (Versiones) 
- **diálogo** `Indicator_version_details.html`: nombre de versión* (único `checkVersionName`), puntuación inicial* (num; >= asignada: "No puede ser menor que los puntos asignados"), puntuación asignada (solo lectura/calculada), notas.
- **endpoints**: GET `loadIndicatorVersion?type=`, `LoadOneIndicatorVersion?id=`, POST `mergeIndicatorVersion?id=` (`versionName`,`initialScore`,`assignedScore`,`remark`,`versionType`), GET `delIndicatorVersion`, `checkVersionName?versionName=&versionType=&id=`; selector `loadAllIndicatorVersion?type=`.

### 6.2 *_index_classification_management (Clases de índice)
- **diálogo** `Driver_index_classification_info.html` (empresa análoga): nombre de clase* (único por versión `checkClassificationName`), versión* (selector `selIndicatorVersion`), puntuación total* (num), puntuación asignada (calculada), notas. Reglas: total de la clase <= (inicial de versión - asignada); si cambia de versión revalida contra la nueva.
- **endpoints**: `loadIndexClassification`, `loadOneIndexClassification?id=`, POST `mergeIndexClassification` (`indicatorVersionId`,`indicatorClassName`,`totalScore`,`assignedScore`,`remark`), `delIndexClassification`.

### 6.3 *_index_item_management (Elementos de índice)
- **diálogo** `Index_item_info.html`: nombre* (único `checkIndexItemName`), clase* (selector `selIndexClass`), puntuación total* (cota: <= total clase - asignado), **atributo** (radio `0` Agregar puntos / `1` Deducción), **método de medición** (radio `0` Tiempos / `1` Tasa), valor de puntuación (si método Tiempos <= puntuación total; si Tasa <= 100: "La relación de puntos no puede exceder los 100"; etiqueta cambia entre "Valor de puntuación" y "Proporción de puntos"), descripción de la calificación (textarea).
- **endpoints**: `loadIndexItem`, `loadOneIndexItemName?id=`, POST `mergeIndexItemName` (`indexItemName`,`indexClassificationId`,`totalScore`,`scoringAttributes`,`measurementMethod`,`scoringValue`,`ratingDescription`), `delIndexItemName`.

### 6.4 evaluationRankManagement / enterpriseEvaluationRankManagement (Niveles de puntuación)
- **diálogo** `evaluationRankInfo.html`: nombre del rango*, código*, puntaje mínimo*, máximo* (máx. <= puntaje inicial de la versión; mín <= máx), versión* (selector), indicaciones, notas. Unicidad por versión `checkLevelName`.
- **endpoints**: `LoadScoreGrade`, `LoadOneScoreGrade?id=`, POST `mergeScoreGrade` (`name`,`code`,`minScore`,`maxScore`,`indicatorVersionId`,`directions`,`remark`,`versionType`,`initialScore`), `delScoreGrade`.

### 6.5 *_evaluation_cycle (Ciclos)
- **diálogo** `Evaluation_cycle_info.html`: nombre* (único `checkCycleName`), descripción, inicio* y fin* (fin > inicio: "Intervalo de tiempo no válido"). Endpoints: `loadEvaluationCycle?type=`, `loadOneEvaluationCycle?id=`, POST `mergeEvaluationCycle?id=` (`cycleName`,`description`,`startTime`,`endTime`), `delEvaluationCycle?type=&id=`; selector `loadAllEvaluationCycle?type=`.

### 6.6 *_evaluation_plan_management (Planes)
- **lista**: nombre, versión, ciclo, **ejecutado** (sí/no), fundador, fecha de creación, notas. Acciones: ver índice (`Evaluation_index.html`: árbol de la versión con clases/ítems/puntajes, `loadEvaluationIndex?type=&id=`), editar/borrar, **ejecutar plan** (selector múltiple de conductores `selDriver` -> GET `implementationPlan?type=&id=<plan>&did=<driverIds csv>`).
- **diálogo** `evaluation_plan_info.html`: nombre* (único `checkEvaluationPlan`), versión* (selector), ciclo* (selector), fundador (texto), notas. POST `mergeEvaluationPlan` (`indicatorVersionId`,`cycleId`,`planName`,`founder`,`remark`).

### 6.7 *_evaluation_result_management (Resultados)
- **filtros**: fechas, conductor (selector múltiple/todos).
- **columnas**: operador, plan, ciclo, versión, conductor, puntuación inicial, puntaje, nivel, hora de evaluación.
- **acciones**: ver desglose (`Score_breakdown.html`: tabla layui índice / puntuación total / puntaje / descripción, `loadScoreBreakdown?type=&id=`), **reevaluar** (GET `reevaluation?type=&id=<plan>&did=&resultId=`), **archivar** (GET `archive?type=&id=`; mensaje "Archivado correctamente"), exportar (`evaluationResultsExcel`). Lista: `queryEvaluationResults?type=`.

### 6.8 *_evaluation_score_record (Registro de puntaje manual) y Assessment_score_monthly_statistics
- **registro** (`Score_details.html`): conductor/empresa* (selector), versión*/clase*/ítem* (3 combos encadenados), hora de evaluación*, valor en puntos*, descripción. `loadOneScoreRecord?id=&type=`, POST `mergeScoreRecord`, `queryScoreRecord`, `delScoreRecord`.
- **estadística mensual de puntaje** (solo conductor): filtros conductor, versión*, rango de puntaje (de..a; "Rango de puntuación" `mistake` si min>max), fechas (presets). Columnas: conductor, mes, versión, puntos deducidos del mes, puntos sumados, puntaje del mes. POST `driverMonthlyStatistics` / `driverMonthlyStatisticsExcel`.

### 6.9 Alerta temprana: *_warning_threshold_setting / *_warning_monitoring / *_warning_analysis
- **umbral** (`Driver_warning_threshold_info.html`): nombre* (único `checkWarningThresholdName`), clase de indicadores* (selector con `warningThreshold=true`), puntuación de alerta* (<= puntaje asignado de la clase), tipo de recordatorio (combo; opción SMS), fundador, descripción. POST `mergeWarningThreshold` (`thresholdName`,`indexClassificationId`,`warningScore`,`reminderType`,`founder`,`description`). Lista `loadWarningThreshold?type=`, `loadOneWarningThreshold`, `delWarningThreshold`.
- **monitoreo**: filtros conductor + fechas; columnas conductor, umbral, versión, clase, total, puntuación de alerta, total sumado, deducción total de la clase; acción **enviar recordatorio** (GET `warningReminder?type=&driverName=&begintime=&endtime=&driverId=` -> "Enviado Exitosamente"; mutador por GET). `queryWarningMonitoring`, export `warningMonitoringExcel`.
- **análisis**: filtros conductor, ciclo*; columnas conductor, versión, clasificación, nº de eventos, puntuación media y total de eventos. `warningAnalysis`, `warningAnalysisExcel`.

### 6.10 Publicación de información crediticia (*_credit_information_release)
- **lista**: conductor/empresa, título, tipo, descripción, resultado de evaluación (link `showResult.html`). Acciones crear/ver/editar/borrar, exportar Excel y **Exportar XML** (`creditInformationXml`).
- **diálogo** `Credit_information.html`: sujeto* (selector), título*, tipo (`infoType`: 0 = vinculado a un resultado de evaluación `resultId`, otros = libre), descripción (textarea). `LoadOneEvaluationItems?id=`, POST `mergeEvaluationItems`, `queryCreditInformation?type=`, `delEvaluationItems?id=`. Consulta pública: `wechat/module/creditInfor/Driver|Enterprise_credit_information_inquiry.html` (mini-programa WeChat, CHINA-ESPECÍFICO).

### 6.11 Archivos y gráficas de reputación
- **Driver_Credit_File / Enterprise_credit_file**: filtros ciclo*, conductor; `queryCreditFile`, export `creditFileExcel`.
- **Driver_annual_reputation_distribution / Corporate_annual_reputation_distribution**: filtros versión* y ciclo* ("No se seleccionó ningún período de evaluación"); tabla pivote dinámica (una columna por nivel + "Indefinido") y, por fila, diálogo `Grade_distribution.html` con **pie** de distribución por nivel. `loadReputationDistribution?type=&cycleId=&versionId=` -> `{levelNames[], serie[]}`.
- **Changes_in_driver_credibility_over_years / Changes_in_corporate_reputation_over_the_years**: filtros conductor (selector, lista `queryDrivers?type=`), versión*; por fila diálogo `Changes_over_the_years.html` con **barras agrupadas por año y nivel** (`ChangesOverYears?type=&id=&versionId=` -> años x niveles; "sin datos" si vacío).
- **Enterprise_violation_records / Enterprise_Violation_Statistics_905** (`/taxiQueryCount/loadViolationRecordPage|delViolationRecord|exportViolationRecord`, `enterpriseViolationStatistics|exportEnterpriseViolation`) y **Statistics_on(_corporate)_bad_behavior** (`StandardIndexManageAction_queryBadBehavior|badBehaviorExcel`): tabulares (ver 24).

---

## 7. Auditoría / inspección - BAJA, CHINA-ESPECÍFICO

- **audit_task_management / audit_task_account / auditListManagement / online_info_query / abnormal_vehicle_info_record / abnormalVehicleReminderRecord / orderIssuanceEecord**: flujo de tarea de inspección (policía) con app móvil.
- **tarea** (`audit_task_management_info.html`): nombre* (único `checkTaskNameUnique`, maxlength 9 en búsqueda), inspector*, teléfono*, código de seguridad, tipo de auditoría (combo: 0 Vehículo desguazado, 1 Vehículos sin revisión anual, 2 Otro), área de inspección (polígono en mapa, `RulesManagement/auditArea.html`), inicio/fin, descripción. Acciones: **alerta de vehículo anormal** (envía mensajes `StandardAuditSystemAction_sendMessages.action`), entrada anormal (`audit_abnormal_entry.html`: placa*, conductor*, nº licencia, tipo de excepción*, velocidad, dirección, posición (mapa), hora de inspección, tratamiento -> POST `auditAbnormalEntry`).
- **lista de vehículos auditados** (`auditListInfo.html`): placa*, tipo de vehículo de inspección (1 desguazado / 2 sin revisión); `loadAuditList|loadOneAuditList|mergeAuditList|delAuditList`.
- **endpoints**: `StandardAuditSystemAction_{auditTaskDetails,auditTaskAccount,loadOneAuditTask,mergeAuditTask,delAuditTask,queryAbnormalInfo,queryReminderRecord,queryOrderIssuanceEecord,loadVehicles}.action`.

---

## 8. Dashboards y pantallas grandes

### 8.1 TaxiOperationDataAnalysis/index.html (Análisis de datos de operación de taxi) - BAJA
- **propósito**: pantalla grande (KPIs + 4 gráficas) con selector de días (`searchDays`).
- **KPIs**: total de vehículos, total de empresas, total de pedidos, ingresos totales (RMB, `totalFee/10`).
- **gráficas**: (1) barras "Resumen de kilometraje" (km vacío acumulado vs km con pasajero, `totalEmpty/10`, `totalWeight/10`); (2) línea "Tendencias de vehículos operativos"; (3) línea "Tendencia del nº de pedidos"; (4) línea "Tendencia de ingresos"; (5) pie de proporción y tendencia de km vacío (type=5). `rangeDate`/`rangeData` alimentan las líneas; `type` 2 ingresos, 3 pedidos, 4 vehículos operativos, 5 km vacío.
- **endpoints**: POST `StandardApiAction_getBaseData.action?jsession=&searchDays=` -> `{result,totalVehicle,totalCompany,totalOrder,totalFee,totalEmpty,totalWeight}`; POST `StandardApiAction_getMileageUtilizationData.action?type=&jsession=&searchDays=` -> `{rangeDate[],rangeData[]}`.

### 8.2 wisdomMuck/index.html, muckScreenNew, direction-screen, muck-screen, SafeDashboardManagement/dataWisdomMuckBoard - BAJA, CHINA-ESPECÍFICO
- Pantallas de gestión de escombros ("muck": camiones de tierra/obras): mapa de China (`type:'map'`) con sitios/obras, alarmas, ranking de evaluación y vehículos, pie de estados. Endpoints: `StandardTripDetailedAction_loadMuckScreenSystemInfo|loadMuckScreenInfo|loadDirectionScreenInfo|loadMuckVehiStatus`, `StandardPositionAction_alarm?isMuckSystem=T&toMap=2`, `StandardLoginAction_getNavPage|loadAlarmNameData|getUserVehicleExForIndex`, `/report/StandardZHScreenAction_loadMuckRegionMapInfo`, `StandardApiAction_getWisdomMuckBoardData`. Geocodificación inversa vía API Baidu. No clonar.

---

## 9. StatisticalReports: reportes especiales

### 9.1 exportDailyRpt / exportWeeklyRpt / exportMonthlyRpt (Personalizar RPT diario/semanal/mensual) - CHINA-ESPECÍFICO (contenido); patrón MEDIA
- **propósito**: generar y descargar informes periódicos de "control en red" (联网联控: tasa online, integridad de trayectoria, transferencia de datos, vehículos a la deriva, atención de alarmas clave, puntuación) y de "seguridad activa" (alarmas ADAS/DSM) por empresa, con ranking regional/empresas/vehículos.
- **layout**: calendario (`evDate`, plugin propio): diario = mes con un día por celda; semanal/mensual = año con semanas/meses. Cada celda con informe muestra "Fecha de generación: <upDate>" y acciones **Ver**, **Regenerar**, **Descargar**; celda sin informe ofrece "Crear". No hay programación ni envío por email en esta pantalla: la generación es **manual por periodo**.
- **tipos**: `type` = 0 diario, 1 semanal, 2 mensual (mismo endpoint de creación para los 3).
- **asistente de 3 pasos** (SweetAlert con pasos 1-2-3):
  1. `exportRptStep1.html` ("Informe personalizado"): empresa (selector `selCompany`, una empresa, o todas = `*`), jerarquía (`validityChildren`: 0 todas las subordinadas / 1 solo hijas), pestaña 1 = árbol de **alarmas** (grupos "Alarma normal" `nomal` y "seguridad activa" `safe`, vienen de `StandardReportAlarmSuBiao_getUserKeyAlarm.action`; **máx. 20 alarmas en total**; mensaje "seleccione hasta 20 alarmas"; ninguna -> "no_select_alarmType"), pestaña 2 = árbol de **contenido del informe** (obligatorio al menos uno).
  2. `exportRptStep2.html` ("Vista previa de datos"): genera con `queryDailyRpt`, muestra tablas layui y gráficas capturadas como imagen (`nomalImage`, `safeImage`).
  3. Éxito -> botón "Descargar informe".
- **ids de contenido (`rptId`)**: 1 resumen de indicadores de control en red, 2 ranking regional red, 3 ranking de empresas red, 4 ranking de alarmas totales de empresas red, 5 ranking de alarmas de vehículos red; 10 resumen de indicadores de seguridad activa, 11 ranking regional, 12 ranking de empresas, 13 alarmas totales de empresas, 14 ranking de vehículos.
- **contenido de la vista previa**: indicadores (valor, valor del periodo anterior, variación MoM): tasa online del vehículo, tasa de integridad de trayectoria, tasa de transferencia de datos, velocidad del vehículo a la deriva, tasa de manejo de alarmas clave, puntuación media (+ puntuación del periodo anterior y comparación); ranking por región/empresa: nº alarmas, nº procesadas, alarmas por 100 km, excesos de velocidad por nivel de vía, otras; ranking de vehículos (placa, empresa, flota, alarmas, procesadas); detalle de alarma (`SupervisionReportChengWei/exportRpt_alarm.html?companyId=&vehiIdnos=&type=`). Mapa "beacon" `loadXinJiangFengHuoTai(mapData)` (CHINA-ESPECÍFICO, Xinjiang).
- **endpoints** (raíz, POST salvo descarga):
  | método | ruta | params | respuesta |
  |---|---|---|---|
  | POST | `/report/netSafeRpt/queryReportTask` | `type` | lista de informes existentes por fecha (`upDate`) |
  | POST | `/report/netSafeRpt/queryDailyRpt` | `date`, `armTypes[]`, `type`, `view`, `companyId`, `validityChildren`, `lang` | `{data:{rpt,mapData,...tablas}}` |
  | POST | `/report/netSafeRpt/createDailyRpt` | `date`, `downData` (JSON de la vista previa), `nomalImage`, `safeImage`, `type`, `rpt` (csv de ids), `lang`, `validityChildren`, `companyId` | `{result}` (errores `showDialogErrorMessage`) |
  | GET | `/report/netSafeRpt/download?date=&type=&lang=&jsession=` | - | archivo (formato no visible en el JS; típico Word/PDF) |
  | GET | `/808gps/StandardReportAlarmSuBiao_getUserKeyAlarm.action` | - | verificado: `{result:0,nomal:[ids],safe:[ids]}` |
  | GET | `/report/StandardReportAlarmAction_getKeyAlarmConfigEx.action` | - | verificado: `{result:0,info:{dataValue:"id,id,..."}}` (alarmas clave configuradas) |
- **notas**: `jsession` en query de descarga; la vista previa genera imágenes en cliente (html2canvas) y las sube: patrón frágil. **Qué clonar**: el patrón calendario + asistente + regenerar + descargar para informes periódicos de flota (con contenido propio), no los indicadores regulatorios.

### 9.2 email_push_record.html (Registro de envío de correo) - MEDIA
- **propósito**: bitácora de correos enviados por el sistema (informes/alarma) con adjunto consultable.
- **filtros**: fechas, usuario destinatario (selector, `selName`), estado de envío (`sendStatus`: exitoso / fallido / todos).
- **columnas** (11): selección, cuenta del destinatario, nombre, empresa, título, correo destino (`accept_email`), estado, hora de envío, vista de adjuntos. Búsqueda por "cuenta/empresa/título/correo".
- **endpoints**: POST `/report/StandardReportEmailPushRecordAction_detail.action` (verificado GET -> `{"result":8}` = parámetro inválido; endpoint existe), export `.../detailExcel.action?exportType=...`.
- **notas**: **no hay en el espejo la pantalla de configuración de destinatarios ni la programación del envío** (se asume en ajustes de usuario/servidor). No hay constructor de columnas ni ciclo en estas páginas: la personalización es de **alarmas y contenido** (9.1), no de columnas.

### 9.3 focus_alarm_detail.html (Detalle de alarmas clave) - MEDIA
- **propósito**: lista de alarmas filtrada automáticamente por los **tipos de alarma clave configurados por el administrador**.
- **carga previa**: GET `/report/StandardReportAlarmAction_getKeyAlarmConfigEx.action` -> `info.dataValue` (csv de códigos; en este tenant `428,11,49,429,151,306,311,314,136`); si vacío: "Sin datos". El combo de tipos se limita a esos códigos.
- **filtros**: fechas, vehículo/grupo, estado de procesamiento (todos 2 / dispositivo 0 / plataforma 1), método y estado de informe, duración (segundos).
- **acciones**: tratamiento individual y por lote (`alarmHandleNew.html`), export `/report/StandardReportAlarmAction_detailExcel2.action?showFleetName=&headMore=1&...`.
- **endpoints**: POST `/report/StandardReportAlarmAction_detail.action?byId=1`, `StandardPositionAction_saveAlarmHandle.action`, `/report/StandardReportAlarmAction_rocessingReport.action`.

### 9.4 loginStatisticsSwitch.html (Estadística de inicios de sesión)
- Solo contenedor con una pestaña ("Vehículos") que carga `login_Statistics.html?rtype=2&objectType=1` en un iframe (la pestaña por empresa está comentada). La pantalla real está en 24. Nada que clonar.

### 9.5 Otros sin columnas en 24
- **drivingBehavior_unknow.html** (pageType 1-11) y **pos_analy_unknow.html** (pageType 1-5) y **swtichVehiNetInPage.html** (StatisticalReports y wisdomCar): despachadores por parámetro hacia reportes reales (mapeo ya listado en 24, sección "Despachadores"). No tienen UI propia.
- **common_car_appointment_locations.html**, **Group_operation_*.html**, **Industry_data_analysis.html**, **Working_vehicle_statistics.html**, **transportDistanceDistribution.html**: cubiertos en secciones 1.2, 3.1-3.4.

---

## 10. Tabla resumen de endpoints (nuevos respecto a 24)

| Familia | Ruta | Método | Uso |
|---|---|---|---|
| Struts | `StandardApiAction_savePhoneOrder|issueInstruction|loadOrderVehicle|listPhoneOrder|listPhoneOrderRefresh|queryGoodsTrackVehicle|queryPhotoTaxi|getBaseData|getMileageUtilizationData.action` | POST (jsession en query) | pedidos, taxis, trayectorias, dashboard |
| Struts | `PhoneOrderAction_queryOrderInfoByPhone|queryOrderInfoByNo|loadScheduleVehicle|exportTrackVehicle.action` | GET/POST | pedidos / búsqueda por número |
| Struts | `StandardLocationInfoAction_{allBookinLlocations,singleLocationInfo,mergeLocationInfo,mergeCallStationInfo,delLocationInfo,loadPassengerInfo,loadPassengerInfoById,singlePassengerInfo,mergePassengerInfo,delPassengerInfo,loadDriversIntegrity,passengerIntegrityExcel,driverIntegrityExcel}.action` | GET/POST | lugares, estaciones, pasajeros, integridad |
| Struts | `StandardBadRecordAction_{load,find,merge,del}{Passenger,Driver}Record.action` | GET/POST | malas conductas |
| Struts | `StandardDriverEvaluationAction_*` (load/loadOne/merge/del/check de Version, Classification, Item, ScoreGrade, Cycle, Plan, ScoreRecord; queryEvaluationResults, reevaluation, archive, implementationPlan, loadScoreBreakdown, loadEvaluationIndex, driverMonthlyStatistics, loadAll*) | GET/POST | motor de evaluación |
| Struts | `StandardIndexManageAction_{queryDrivers,queryCreditFile,creditFileExcel,loadReputationDistribution,ChangesOverYears,queryCreditInformation,LoadOneEvaluationItems,mergeEvaluationItems,delEvaluationItems,creditInformationExcel,creditInformationXml,loadWarningThreshold,loadOneWarningThreshold,mergeWarningThreshold,delWarningThreshold,checkWarningThresholdName,queryWarningMonitoring,warningReminder,warningMonitoringExcel,warningAnalysis,warningAnalysisExcel,queryBadBehavior,badBehaviorExcel}.action` | GET/POST | crédito y alertas |
| Struts | `StandardTaxiSupervisionAction_{detail,detailVehicle,detailExcel,list/find/merge/delete TaxiComplaint|TaxiOutTown|TaxiEmergency,checkNameExist}.action` | GET/POST | supervisión taxi |
| Struts | `StandardTaxiOperationIncomeAction_{listDetail,getSystemParam,detailExcel}`, `StandardReportTaxiSingleOperationAction_*`, `OperatingIncomeRankingAction_*`, `StandardServiceQualityAction_*`, `StandardSigninAction_WorkingTime*`, `Stanard/StanardTaxiOperationReportAction_*` | POST | reportes de ingresos/operación |
| Struts | `StandardFreightManageAction_{load,loadOne,merge,del}FreightPlan,issuedVehicles,meterControl,sendFreightFile,checkProjectName.action` | GET/POST (mutadores por GET) | tarifas remotas |
| Struts | `StandardAuditSystemAction_*` | GET/POST | auditoría |
| Struts | `StandardLoginAction_getGateStoServer|getWisDomCarPage|getNavPage|loadAlarmNameData|getUserVehicleExForIndex.action` | GET | configuración/gate |
| Struts (`/report/`) | `StandardReportAlarmAction_{detail,detailExcelModel,detailExcel2,rocessingReport,getKeyAlarmConfigEx}.action`, `StandardReportAlarmSuBiao_getUserKeyAlarm.action`, `StandardReportEmailPushRecordAction_{detail,detailExcel}.action`, `StandardPositionAction_saveAlarmHandle.action` | POST/GET | alarmas, email |
| REST | `/taxiQueryCount/{workingVehicleStatistics,groupOperationStatistics/{daily,month,summary}(+/export),exceptionModuleQuery/{list,export},vehicleOnlineRate/{list,export},vehicleOperationTimeStatistics/{list,export},queryHistoricalLoadFactor/{list,export},queryContrast(+/export),Capacity_Statistics,loadArea,photoList/{list,export},loadViolationRecordPage,delViolationRecord,exportViolationRecord,enterpriseViolationStatistics,exportEnterpriseViolation}` | POST (GET=405 verificado) | estadísticas |
| REST | `/taxi_supervision/{loadScheduleRecordPage,loadScheduleRecordDetails,mergerScheduleRecord,mergerScheduleRecordDetail,deleteAppointmentRecord,exportScheduleRecord}` | POST/GET | despacho de emergencia |
| REST | `/report/shift_management/{list_shift_configuration,one_shift_configuration,merge_shift_configuration,del_shift_configuration,copy_shift_configuration,shift_record,export}` | POST/GET | turnos |
| REST | `/report/netSafeRpt/{queryReportTask,queryDailyRpt,createDailyRpt,download}` | POST/GET | informes periódicos |
| REST | `/vehicleDrivingSummaryController/vehicleDrivingSummary/{list,export}` | POST | alternativa comentada |
| Gate | `<ip:puerto>/3/5` (foto), `/2/5` (TTS/info) | POST | comandos a terminal |

---

## 11. Riesgos y huecos

**Huecos de la fuente (no documentado)**
- Los diálogos `*_info.html` del espejo son 404; se descargaron del servidor en vivo (campos y validaciones de esta sección salen de ellos). **No obtenidos**: `OperationManagement/taxiRegister.html`, `taxiWarehouse.html`, `taxi_register_record.html`, `taxi_warehouse_record.html`, `RulesManagement/auditArea.html`, `selectLocation.html`, `showResult.html`, `showPicture.html` (solo referenciados), ni los HTML de `StatisticalReports/exportRpt_alarm.html`.
- Respuestas reales de `/taxiQueryCount/*`, `/taxi_supervision/*`, `/report/netSafeRpt/*`, `/report/shift_management/*`: solo se verificó que existen (405 a GET); la forma exacta de `rows`/`data` se infirió del JS. Probarlas requeriría POST (fuera de la regla de solo lectura GET).
- Los módulos de evaluación/taxi no tienen datos en el tenant consultado (`infos:[]`), no se pudo verificar la forma de un registro real.
- Formato del archivo de `/report/netSafeRpt/download` y mecanismo de **programación/destinatarios del email**: no están en el espejo.
- Códigos de alarma sin nombre en `lang_es.js` (36, 1002, 1013-1015, 1348/1349, 1429, 848).
- Privilegios por pantalla: solo `privi=60` en la raíz; el resto lo resuelve el servidor (código 13).

**Riesgos de clonado**
- Dependencia de **mapa Baidu** (autocompletar, geocodificación, BD09/GCJ02) en pedidos telefónicos, objetos perdidos, zonas y pantallas de escombros.
- Señal de **taxímetro** (vacío/pesado, tarifas, bloqueo) y estado `emptyOrHeavy`: sin esa telemetría, 3.5-3.10 y 5 no tienen datos.
- Mutadores por GET y `jsession` en query string (`delX`, `issuedVehicles`, `meterControl`, `warningReminder`, `/download`): CSRF/filtración en logs; el clon debe usar POST/DELETE, cabecera de sesión y confirmación + auditoría para acciones destructivas.
- Monedas/unidades hardcodeadas (RMB, `/10` en montos, km): parametrizar.
- Estadísticas "día siguiente" y límites de rango (6 meses / 31 días / 20 alarmas / 240 y 1023 caracteres / 1 MB): decisión de producto, no técnica.
- Informes periódicos generados con imágenes de gráficas tomadas en cliente: frágil; renderizar en servidor en el clon.
- Errata en rutas (`Stanard...`, `rocessingReport`) y `listPhoneOrder` mezclados con `jsession`: no replicar nombres.
- Cifrado AES-ECB (`ttx123456Aes1234`) puede activarse por servidor; en este tenant no se observó en las respuestas probadas.

**Verificación de este informe**: GET a catálogos/listados con 1 página y filas vacías (sin datos de clientes); no se documentan credenciales ni sesión; nombres de empresas del tenant no se reproducen.
