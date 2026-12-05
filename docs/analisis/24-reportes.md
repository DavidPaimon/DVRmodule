# 24 · Reportes (StatisticalReports, safeStatisticalReports, wisdomCar, DirtTruck, SupervisionReportChengWei)

> Generado por script determinista `.analysis/tools/gen_reports_md.py` (parsea menú 00-menu-servidor.txt + html/js espejados: cols flexigrid/layui, URLs .action, exportaciones, filtros por id, charts). Columnas: `etiqueta es[campo]`. Etiqueta = clave lang_es resuelta; `[th]` = cabecera HTML; `[]` = campo no detectable estáticamente. `CHINA?` = heurística por nombre/ruta (taxi, escombros, 809, supervisión, Su-Biao); validar a mano los marcados.

Respuestas de endpoints `/report/...` : JSON paginado flexigrid (`page`,`total`,`rows`/`infos`,`pagination`) — ver 20/21 para el contrato; export vía form POST a `*Excel*`/`*Csv*`/`*Pdf*` action.

## Contrato común de reportes (verificado en search_option.js + online_job_inspection_response_rate_report.js; confirmar por reporte)
- Filtro común (`StatisticalReports/js/search_option.js`, `getQueryDataNew`): `begintime`/`endtime` (valida rango; avisos `report_timeRangOver7Day` = máx. 7 días en modo hora larga), selector de vehículos/grupos/empresas (`hidden-queryIdnos`, `*` = todos; diálogo `StatisticalReports/selectInfo.html?type=selCompany|…&singleSelect&selectAll&level`), `requireParam.vehiIdnos`.
- Consulta: flexigrid `dataType json`, `usePager`, `rp:15` (filas/página, `useRp`), `autoload:false`; params POST: `json=encodeURIComponent(JSON(requireParam))`, `queryIdnos`, `begintime`, `type`(=objectType) + flexigrid `page`/`rp`/`sortname`. Endpoints bajo `/report/Standard*Action_*.action`.
- Exportación: form `reportForm` ajaxSubmit a `/report/Standard…_export…action?exportType=1|2|3` (1=Excel, 2=CSV, 3=PDF) + `excelType`; el servidor encola y responde `result==0` → «añadido al centro de descargas» (`add_to_down_load_center`), no devuelve el fichero directo (descarga posterior vía downloadPage.html).
- Columnas con clave lang (`display:rootElement.lang.X`) → texto es en lang_es.js; fila JSON accede por `name`.


## DirtTruckManagement (10 páginas)

### DirtTruckManagement/MuckVehiCertificate/AllMuckVehiCertificateInfo.html
- menú: dirtTruck>dirtTruckBase>muckVehiCertificateManagement (privi=-) «Vehicle Certificate Management» ?objectType=7
- CHINA? · paginación: n/d · charts: -
- js: AllMuckVehiCertificateInfo.js
- columnas (13): Indice[index]; Numero[code]; Unidad de construcción[constructUnit]; Unidad de construcción[companyName]; project_name[projectName]; transport_route[transportRoute]; Número de vehículo[vehicleNumber]; beginTime[startTime]; Finalizo[endTime]; Agregar[]; Borrar Lote[]; EXP Excel[]; Operador[]
- endpoints: StandardLoginAction_loadCompanyList.action
- exportación: —
- filtros(ids): —
### DirtTruckManagement/StatisticalReports.html
- menú: dirtTruck (privi=55) «» ?
- CHINA? · paginación: n/d · charts: -
- js: StatisticalReports.js
- columnas (0): —
- endpoints: StandardLoginAction_getDirtTruckPage.action
- exportación: —
- filtros(ids): —
### DirtTruckManagement/approval_process_management.html
- menú: dirtTruck>approvalManagement>approval_process_management (privi=-) «gestión del proceso de aprobación» ?rtype=2&objectType=1
- CHINA? · paginación: sí · charts: -
- js: approval_process_management.js
- columnas (6): Agregar[]; approval_process[]; Indice[]; Nombre del proceso de aprobación[]; Nodo de aprobación[]; Operador[]
- endpoints: StandardRegulatoryAuthoritiesAction_delApprovalProcess.action, StandardRegulatoryAuthoritiesAction_loadApprovalProcess.action
- exportación: —
- filtros(ids): —
### DirtTruckManagement/blackVehicleAlarm.html
- menú: (no en menú: detalle/popup/dispatch)
- CHINA? · paginación: sí · charts: -
- js: blackVehicleAlarm.js
- columnas (33): TODOS[handleStatus]; TODOS[handleWay]; TODOS[status]; Todos[queryIdnos]; Indice[index]; Operador[operator]; Adjuntos Nº.[imgInfo]; Placa[vehiIdno]; Controlador[driverInfo]; Empresa[companyName]; Color de Placa[plateType]; Tipo de Alarma[armTypeStr]; Nivel de alarma[alramLeave]; Fuente de Alarma[alarmSource]; Inicio[armTimeStart]; Finalizo[armTimeEnd]; Duracion de Alarma[timeLength]; Velocidad Inicial[startSpeed]; Velocidad Final[endSpeed]; Altura inicial (m)[startGaodu]; Altura final (m)[endGaodu]; Iniciar latitud y longitud[startJingWei]; End Lat And Lon[endJingWei]; Posicion Inicial[startPosition]; Posición final[endPosition]; Info de Alarma[armInfoDesc]; Estado del informe[picId]; Estado[handleStatus]; Usuario[handleuser]; Contenido[handleContent]; Método de procesamiento[handleWay]; Tiempo de Manejo[handleTime]; Manejo de Lote[]
- endpoints: /report/StandardReportAlarmAction_rocessingReport.action, /report/StandardReportAlarmSuBiao_detail.action, /report/StandardReportAlarmSuBiao_detailExcel.action, StandardLoginAction_getGateStoServer.action, StandardPositionAction_saveAlarmHandle.action, StandardReportAlarmAction_rocessingReport.action, StandardReportAlarmSuBiao_detail.action, StandardReportAlarmSuBiao_detailExcel.action, reportForm.action
- exportación: StandardReportAlarmSuBiao_detailExcel.action
- filtros(ids): alarmDetailTable, alarmTypeTree, begintime, endtime, labelBegintime, labelEndtime, labelSelectVel, labelSelecttime, labelStatus, labelVehicle, labelarmType, selectQuery, selectVehName, selecttime, sysuserLogDate
### DirtTruckManagement/blackVehicleListReportEvidence.html
- menú: dirtTruck>blackVehicleListReport>blackVehicleListReportEvidence (privi=-) «Informe de evidencia de alarma en la lista negra» ?objectType=blackVehicle
- CHINA? · paginación: n/d · charts: -
- js: safeAlarm_performance.js, blackVehicleListReportEvidence.js
- columnas (2): TODOS[]; Todos[]
- endpoints: StandardReportMediaAction_performanceReportPhotoListSafe.action
- exportación: —
- filtros(ids): alarmTypeTree, begintime, endtime, labelBegintime, labelEndtime, labelSelectVehicle, labelSelecttime, labelStatus, labelarmType, nFileType, selectName, selecttime, sysuserLogDate, vehicleList, vehiclePhotos
### DirtTruckManagement/consumptionSiteManagement/consumptionSiteManagement.html
- menú: dirtTruck>dirtTruckCity>consumptionSiteManagement (privi=-) «Gestión del sitio de consumo» ?
- CHINA? · paginación: sí · charts: -
- js: dirtyTruckService.js, consumptionSiteManagement.js
- columnas (11): Guardar[]; Cerrar[]; Agregar[]; Borrar Lote[]; Operador[]; Indice[]; Nombre del sitio de consumo[]; Abreviatura del sitio de consumo[]; Domicilio[]; Hora de inicio[]; Fin de validez[]
- endpoints: consumptionSiteController_delete.action, consumptionSiteController_list.action
- exportación: —
- filtros(ids): —
### DirtTruckManagement/engineering_approval.html
- menú: dirtTruck>approvalManagement>Engineering_approval (privi=-) «Aprobación de ingeniería» ?rtype=2&objectType=1
- CHINA? · paginación: sí · charts: -
- js: engineering_approval.js
- columnas (14): Nombre de búsqueda[]; approval_status[]; Operador[]; Indice[]; Nombre del proyecto[]; Zona[]; Número de solicitud[]; Compañía de transporte[]; Fecha de inicio del envío[]; Fecha de finalización del envío[]; Si es entre regiones[]; Categoría Wasteland[]; Personal informante[]; Fecha del informe[]
- endpoints: StandardRegulatoryAuthoritiesAction_excel.action, StandardRegulatoryAuthoritiesAction_loadCompanyList.action, StandardRegulatoryAuthoritiesAction_loadEngineeringApproval.action, reportForm.action
- exportación: —
- filtros(ids): driverInfoTable, labelSelectStatus, selectStatus
### DirtTruckManagement/muckCertificateManagement/muckCertificateManagement.html
- menú: dirtTruck>dirtTruckBase>muckCertificateManagement (privi=-) «Muck Certificate Management» ?objectType=7
- CHINA? · paginación: sí · charts: -
- js: muckCertificateManagement.js
- columnas (8): Agregar[]; Borrar Lote[]; Indice[]; Operador[]; Tipo[]; beginTime[]; Finalizo[]; Contenido[]
- endpoints: CertificateController_delete.action, CertificateController_listMuckCertificates.action
- exportación: —
- filtros(ids): labelSelecttime, selecttime
### DirtTruckManagement/project_filing.html
- menú: dirtTruck>EngineeringManagement>Project_filing (privi=-) «Archivo de proyecto» ?rtype=2&objectType=1
- CHINA? · paginación: sí · charts: -
- js: project_filing.js
- columnas (16): Agregar[]; EXP Excel[]; Nombre de búsqueda[]; approval_status[]; Operador[]; Indice[]; Nombre del proyecto[]; Zona[]; Número de solicitud[]; Compañía de transporte[]; Fecha de inicio del envío[]; Fecha de finalización del envío[]; Si es entre regiones[]; Categoría Wasteland[]; Personal informante[]; Fecha del informe[]
- endpoints: StandardRegulatoryAuthoritiesAction_delProjectFiling.action, StandardRegulatoryAuthoritiesAction_excel.action, StandardRegulatoryAuthoritiesAction_loadProjectFiling.action, StandardRegulatoryAuthoritiesAction_submitApproval.action, StandardRegulatoryAuthoritiesAction_withdrawApproval.action, reportForm.action
- exportación: —
- filtros(ids): driverInfoTable, labelSelectStatus, selectStatus
### DirtTruckManagement/siteManagement/siteManagement.html
- menú: dirtTruck>dirtTruckCity>siteManagement (privi=-) «Gestión del sitio» ?objectType=7
- CHINA? · paginación: sí · charts: -
- js: dirtyTruckService.js, siteManagement.js
- columnas (12): Guardar[]; Cerrar[]; Agregar[]; Borrar Lote[]; Nombre del sitio[]; Operador[]; Indice[]; Id[]; Abreviatura del sitio de construcción[]; Domicilio[]; Hora de inicio[]; Fin de validez[]
- endpoints: —
- exportación: —
- filtros(ids): —

## EvidenceManagement (4 páginas)

### EvidenceManagement/alarmHandleNew.html
- menú: (no en menú: detalle/popup/dispatch)
- - · paginación: n/d · charts: -
- js: alarmHandleNew.js
- columnas (0): —
- etiquetas usadas (sin colModel; gráfica/layout propio): es; Enviar texto; Tipo de mensaje:; Urgencia; Pantalla de terminal; TTS; Pantalla de visualización; Contenido del mensaje; Enviar mensaje; Procesamiento e informes de alarmas; Método de procesamiento; Entrega de voz; Notificación por teléfono; Recordatorio de advertencia; Falso positivo; Otro; Error de juicio; confirmar; El controlador corrige a tiempo; Personalizar; Seleccionar; Fallo del equipo; Msg / Procesando contenido; Procesando RPT; no; Procesando; Procesamiento completado; No procesado; Procesamiento futuro; Manejo de Alarma; Módulo de procesamiento; Un procesamiento; Limpiar Alarma; Sel TODOS; Re-informe de alarma; El contenido no puede estar en blanco; Subir con éxito; Error al cargar; El tamaño del archivo no puede exceder los 10M; Seleccione un módulo de procesamiento
- endpoints: StandardLoginAction_getGateStoServer.action, StandardReportAlarmAction_uploadAlarmHandlingFileuq.action, StandardTTSAction_addFixedTtsInfo.action, StandardTTSAction_delFixedTtsInfo.action, StandardTTSAction_getLastMsg.action
- exportación: —
- filtros(ids): clearAlarm, falsePositiveReasonSelect, messageType, msgType, reReportAlarm, selectHandleMsg
### EvidenceManagement/driver_identification.html
- menú: (no en menú: detalle/popup/dispatch)
- - · paginación: n/d · charts: -
- js: jquery.js, driver.js
- columnas (1): [th]
- endpoints: /report/StandardDriverAction_findDriverEx.action, /report/StandardReportAlarmSuBiao_downLoad.action, MobileAction_imageName.action, StandardApiAction_alarmEvidence.action, StandardDriverAction_findDriverEx.action, StandardPositionAction_saveAlarmHandle.action, StandardReportAlarmSuBiao_downLoad.action, StandardReportMediaAction_reOffsetImg.action
- exportación: —
- filtros(ids): key_name, select_container, select_container_fail, select_container_ok, select_div, value_name
### EvidenceManagement/new-ie.html
- menú: (no en menú: detalle/popup/dispatch)
- - · paginación: n/d · charts: -
- js: jquery.SuperSlide.2.1.1.js, hashtable.js, swfobject.js, new.js
- columnas (0): —
- páginas referenciadas (dispatcher): EvidenceManagement/alarmHandleNew.html?handle=
- etiquetas usadas (sin colModel; gráfica/layout propio): Manejo de Alarma; Generar ticket; Mango de seguridad activa; Guardando ...; Guardado Exitosamente!; StatusData; Nombre de Conductor; Info de Contacto; No. Licencia; Exportar; Video; JPEG de alarma; Cargando ...; No llegó a los datos; ¡La información no existe!; Tiempo; Velocidad; Controlador; AlarmStatus; Esta alarma no abre la carga de archivos
- endpoints: /report/StandardReportAlarmSuBiao_alarmEvidence.action, /report/StandardReportAlarmSuBiao_zipdownload.action, /report/StandardReportTicketHandleAction_judgmentTicketExist.action, StandardReportAlarmSuBiao_alarmEvidence.action, StandardReportAlarmSuBiao_zipdownload.action, StandardReportTicketHandleAction_judgmentTicketExist.action, reportForm.action
- exportación: —
- filtros(ids): driver_info, img_driver, spanAlarmPicture, spanAlarmVideo, span_alarmType, span_date, span_driverName, span_driverName_key, span_groupName, vehicle_info
### EvidenceManagement/new.html
- menú: (no en menú: detalle/popup/dispatch)
- - · paginación: n/d · charts: -
- js: jquery.SuperSlide.2.1.1.js, hashtable.js, new.js
- columnas (0): —
- páginas referenciadas (dispatcher): EvidenceManagement/alarmHandleNew.html?handle=, new-ie.html, new.html
- etiquetas usadas (sin colModel; gráfica/layout propio): Manejo de Alarma; Generar ticket; Mango de seguridad activa; Guardando ...; Guardado Exitosamente!; StatusData; Nombre de Conductor; Info de Contacto; No. Licencia; Exportar; Video; JPEG de alarma; Cargando ...; No llegó a los datos; ¡La información no existe!; Tiempo; Velocidad; Controlador; AlarmStatus; Esta alarma no abre la carga de archivos
- endpoints: /report/StandardReportAlarmSuBiao_alarmEvidence.action, /report/StandardReportAlarmSuBiao_zipdownload.action, /report/StandardReportTicketHandleAction_judgmentTicketExist.action, StandardReportAlarmSuBiao_alarmEvidence.action, StandardReportAlarmSuBiao_zipdownload.action, StandardReportTicketHandleAction_judgmentTicketExist.action, reportForm.action
- exportación: —
- filtros(ids): driver_info, img_driver, spanAlarmPicture, spanAlarmVideo, span_alarmType, span_date, span_driverName, span_driverName_key, span_groupName, vehicle_info

## StatisticalReports (150 páginas)

### StatisticalReports/AccIgnitionDayStatistics/AccIgnitionDayStatistics.html
- menú: tongji>park>Acc_ignition_day_statistics (privi=-) «ACC ignition day statistics» ?
- - · paginación: sí · charts: -
- js: AccIgnitionDayStatistics.js
- columnas (8): Todos[]; Indice[]; Placa[]; date[]; Color de Placa[]; Empresa[]; Tiempos de ignición de ACC[]; Tiempo total[]
- endpoints: reportForm.action
- exportación: —
- filtros(ids): alarmDetailTable, begintime, endtime, labelBegintime, labelEndtime, labelSelectVehicle, labelSelecttime, selName, selectName, selecttime, sysuserLogDate, vehiIdnos, vehicleList
### StatisticalReports/Enterprise_online_rate_monitoring.html
- menú: wisdomCar>taxiSupervisionReport>Enterprise_online_rate_monitoring (privi=-) «Enterprise online rate monitoring» ?version=7.33.0.7_20240508
- - · paginación: n/d · charts: echarts
- js: layuiEx.js, safetyReportUtil.js, Enterprise_online_rate_monitoring.js
- columnas (7): Indice[id]; Nombre de Empresa[companyName]; Total de vehículos[vehiCount]; Total de vehículos en línea[onlineVehicles]; Number_of_heavy_vehicles[weightVehi]; Number_of_empty_cars[emptyVehi]; Número de alarmas[huanbi]
- endpoints: /report/StandardReportAlarmSuBiao_queryCompaniesOnlineRate.action, StandardReportAlarmSuBiao_queryCompaniesOnlineRate.action
- exportación: —
- filtros(ids): EmptyLoadedVehiclePieChart, alarmEventVehiDistribution, alarmTable, companyName, nomalAlarmTrendPieChart, sysuserLogDate, total_empty_vehicles, total_heavy_vehicles, vedate, vehi, vehiCount, vehiCountSummary, vehi_sum, vehicleLable
### StatisticalReports/Monthly_report_on_online_rate.html
- menú: (no en menú: detalle/popup/dispatch)
- - · paginación: sí · charts: -
- js: Monthly_report_on_online_rate.js
- columnas (8): Indice[index]; Placa[vehiIDNO]; Color de Placa[plateType]; Tipo de Vehiculo[vehicleType]; Empresa[companyName]; Nombre de Empresa[companyName]; Flota[fleetName]; Total[total]
- endpoints: /report/StandardReportLoginAction_monthlyOnlineRateExcel.action, /report/StandardReportLoginAction_summaryMonthlyOnlineRate.action, StandardReportLoginAction_monthlyOnlineRateExcel.action, StandardReportLoginAction_summaryMonthlyOnlineRate.action, reportForm.action
- exportación: StandardReportLoginAction_monthlyOnlineRateExcel.action
- filtros(ids): endtime, labelSelectVel, labelVehicle, selectMonth, selectQuery, selectVehName, sysuserLogDate
### StatisticalReports/Online_rate_month_report.html
- menú: (no en menú: detalle/popup/dispatch)
- - · paginación: sí · charts: -
- js: Online_rate_month_report.js
- columnas (8): Indice[index]; Placa[vehiIdno]; Color de Placa[plateType]; Tipo de Vehiculo[vehiType]; Empresa[companyName]; Nombre de Empresa[companyName]; operate_days[operateDays]; Total[sum]
- endpoints: /report/StandardReportGPSOnlineAction_detailQuery.action, /report/StandardReportGPSOnlineAction_monthlyOnlineRateExcel.action, StandardReportGPSOnlineAction_detailQuery.action, StandardReportGPSOnlineAction_monthlyOnlineRateExcel.action, reportForm.action
- exportación: StandardReportGPSOnlineAction_monthlyOnlineRateExcel.action
- filtros(ids): endtime, labelSelectVel, labelVehicle, selectMonth, selectQuery, selectVehName, sysuserLogDate
### StatisticalReports/StatisticalReports.html
- menú: tongji (privi=2) «» ?
- - · paginación: n/d · charts: -
- js: StatisticalReports.js
- columnas (0): —
- páginas referenciadas (dispatcher): StatisticalReports/navigation_search.html
- etiquetas usadas (sin colModel; gráfica/layout propio): TODOS; Navegación
- endpoints: StandardLoginAction_editCollect.action, StandardLoginAction_getCollectionReportPage.action, StandardLoginAction_getReportPage.action
- exportación: —
- filtros(ids): —
### StatisticalReports/UnalarmedMileageAnalysis/UnalarmedMileageAnalysis.html
- menú: safety>subiaoarmSummary>Unalarmed_mileage_analysis (privi=-) «Unalarmed mileage analysis» ?
- - · paginación: sí · charts: -
- js: UnalarmedMileageAnalysis.js
- columnas (14): TODOS[]; Todos[]; Indice[]; Placa[]; Empresa[]; Color de Placa[]; search_dev1[]; En línea[]; Last_GPS_time[]; Last_alarm_time[]; Recent_alarm_type[]; Current_mileage[]; Mileage_at_the_latest_alarm[]; Mileage_without_alarm_generated[]
- endpoints: reportForm.action
- exportación: —
- filtros(ids): alarmDetailTable, labelUnalarmedMileage, labelVehicle, labelarmType, selectQuery, sysuserLogDate
### StatisticalReports/abnormal_detail_shubiao.html
- menú: (no en menú: detalle/popup/dispatch)
- CHINA? · paginación: sí · charts: -
- js: abnormal_detail_shubiao.js
- columnas (34): TODOS[handleStatus]; TODOS[handleWay]; TODOS[status]; Todos[queryIdnos]; TODOS[reportStatus]; Unidad Segundos[alarmLength]; Indice[index]; Operador[operator]; Adjuntos Nº.[imgInfo]; Placa[vehiIdno]; Controlador[driverInfo]; Empresa[companyName]; Color de Placa[plateType]; Tipo de Alarma[armTypeStr]; Nivel de alarma[alramLeave]; Fuente de Alarma[alarmSource]; beginTime[armTimeStart]; Finalizo[armTimeEnd]; Duracion de Alarma[timeLength]; Altura inicial (m)[startGaodu]; Altura final (m)[endGaodu]; Iniciar latitud y longitud[startJingWei]; End Lat And Lon[endJingWei]; Posicion Inicial[startPosition]; Posición final[endPosition]; Velocidad Inicial[startSpeed]; Velocidad Final[endSpeed]; Info de Alarma[armInfoDesc]; Estado del informe[picId]; Estado[handleStatus]; Usuario[handleuser]; Contenido[handleContent]; Método de procesamiento[handleWay]; Tiempo de Manejo[handleTime]
- endpoints: /report/StandardReportAlarmSuBiao_detail.action, /report/StandardReportAlarmSuBiao_detailExcel.action, StandardReportAlarmSuBiao_detail.action, StandardReportAlarmSuBiao_detailExcel.action, reportForm.action
- exportación: StandardReportAlarmSuBiao_detailExcel.action
- filtros(ids): alarmDetailTable, begintime, endtime, labelAlarmStatus, labelBegintime, labelEndtime, labelSelectVel, labelSelecttime, labelStatus, labelVehicle, labelarmType, selectQuery, selectVehName, selecttime, sysuserLogDate
### StatisticalReports/acc_detail.html
- menú: tongji>park>acc-detail (privi=-) «ACC Ignition Query RPT» ?rtype=2&objectType=1
- - · paginación: sí · charts: -
- js: acc_detail.js
- columnas (10): Todos[]; Indice[]; Placa[]; Empresa[]; Color de Placa[]; beginTime[]; Finalizo[]; Duracion[]; Posicion Inicial[]; Posición final[]
- endpoints: /report/StandardReportAlarmAction_detail.action, /report/StandardReportAlarmAction_detailExcelModel.action, StandardReportAlarmAction_detail.action, StandardReportAlarmAction_detailExcelModel.action
- exportación: StandardReportAlarmAction_detailExcelModel.action
- filtros(ids): alarmDetailTable, begintime, endtime, labelBegintime, labelEndtime, labelSelectVehicle, labelSelecttime, selName, selectName, selecttime, sysuserLogDate, vehiIdnos, vehicleList
### StatisticalReports/acc_summary.html
- menú: tongji>park>acc-summary (privi=-) «ACC Ignition Statistics RPT» ?rtype=2&objectType=1
- - · paginación: sí · charts: Echarts,echarts
- js: acc_summary.js
- columnas (11): Todos[]; Indice[]; Placa[]; Empresa[]; Color de Placa[]; beginTime[]; Finalizo[]; Tiempos de ignición de ACC[]; Tiempo total[]; Posicion Inicial[]; Posición final[]
- endpoints: /report/StandardReportAlarmAction_accSummaryEcharts.action, /report/StandardReportAlarmAction_summary.action, /report/StandardReportAlarmAction_summaryExcel.action, StandardReportAlarmAction_accSummaryEcharts.action, StandardReportAlarmAction_summary.action, StandardReportAlarmAction_summaryExcel.action, reportForm.action
- exportación: StandardReportAlarmAction_summaryExcel.action
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelSelectVehicle, labelSelecttime, selName, selectName, selecttime, sysuserLogDate, vehiIdnos, vehicleList
### StatisticalReports/alarmAppeal/safeAlarmAppeal.html
- menú: safety>subiaoAlarmHandle>safeAlarmAppeal (privi=-) «Active Safety Alarm Appeal» ?pageType=1; safety>subiaoAlarmHandle>safeAlarmAppealAudit (privi=-) «Active Safety Alarm Appeal Audit» ?pageType=2
- - · paginación: sí · charts: -
- js: safeAlarmAppeal.js
- columnas (37): Todos[queryIdnos]; TODOS[approvalStatus]; Indice[index]; Operador[operator]; Placa[vehiIdno]; process_time[processTime]; approval_status[approvalStatusStr]; new_appeal_time[newAppealTime]; new_audit_user[newAuditUserName]; new_audit_time[newAuditTime]; Controlador[driverInfo]; Empresa[companyName]; Color de Placa[plateType]; Tipo de Vehiculo[vehicleType]; Estado del vehículo[vehiStatus]; Tipo de Alarma[armTypeStr]; Nivel de alarma[alramLeave]; Fuente de Alarma[alarmSource]; Inicio[armTimeStart]; Finalizo[armTimeEnd]; Duracion de Alarma[timeLength]; Velocidad Inicial[startSpeed]; Velocidad Final[endSpeed]; Altura inicial (m)[startGaodu]; Altura final (m)[endGaodu]; Iniciar latitud y longitud[startJingWei]; End Lat And Lon[endJingWei]; Posicion Inicial[startPosition]; Posición final[endPosition]; Id[vehiId]; Tipo de Alarma[armType]; Id[isGenerateTicket]; Id[startJingDu]; Id[startWeiDu]; Id[endJingDu]; Id[endWeiDu]; EXPORTAR[]
- endpoints: StandardLoginAction_getGateStoServer.action
- exportación: —
- filtros(ids): alarmDetailTable, alarmTypeTree, begintime, endtime, labelApprovalStatus, labelBegintime, labelEndtime, labelSelectVel, labelSelecttime, labelVehicle, labelarmType, selectQuery, selectVehName, selecttime, sysuserLogDate
### StatisticalReports/alarmFalsePositiveQuery/alarmFalsePositiveQuery.html
- menú: safety>subiaoAlarmHandle>alarmFalsePositiveQuery (privi=-) «Alarm false positive query» ?
- - · paginación: sí · charts: -
- js: alarmFalsePositiveQuery.js
- columnas (36): TODOS[status]; Todos[queryIdnos]; Indice[index]; Operador[operator]; Adjuntos Nº.[imgInfo]; Placa[vehiIdno]; Controlador[driverInfo]; Empresa[companyName]; Color de Placa[plateType]; Tipo de Alarma[armTypeStr]; Nivel de alarma[alramLeave]; Fuente de Alarma[alarmSource]; beginTime[armTimeStart]; Finalizo[armTimeEnd]; Duracion de Alarma[timeLength]; Velocidad Inicial[startSpeed]; Velocidad Final[endSpeed]; Altura inicial (m)[startGaodu]; Altura final (m)[endGaodu]; Iniciar latitud y longitud[startJingWei]; End Lat And Lon[endJingWei]; Posicion Inicial[startPosition]; Posición final[endPosition]; Info de Alarma[armInfoDesc]; Estado del informe[picId]; Estado[handleStatus]; Usuario[handleuser]; false_positive_reason[handleContent]; Tiempo de Manejo[handleTime]; Id[vehiId]; Tipo de Alarma[armType]; Id[isGenerateTicket]; Id[startJingDu]; Id[startWeiDu]; Id[endJingDu]; Id[endWeiDu]
- endpoints: /report/StandardReportAlarmAction_rocessingReport.action, /report/StandardReportAlarmSuBiao_detail.action, /report/StandardReportAlarmSuBiao_detailExcel2.action, StandardLoginAction_getGateStoServer.action, StandardPositionAction_saveAlarmHandle.action, StandardReportAlarmAction_rocessingReport.action, StandardReportAlarmSuBiao_detail.action, StandardReportAlarmSuBiao_detailExcel2.action, reportForm.action
- exportación: StandardReportAlarmSuBiao_detailExcel2.action
- filtros(ids): alarmDetailTable, alarmTypeTree, begintime, endtime, labelBegintime, labelEndtime, labelSelectVel, labelSelecttime, labelStatus, labelVehicle, labelarmType, selectQuery, selectVehName, selecttime, sysuserLogDate
### StatisticalReports/alarm_detail.html
- menú: tongji>alarm>alarm-detail (privi=-) «Consulta» ?rtype=2&objectType=1
- - · paginación: sí · charts: -
- js: alarm_detail.js
- columnas (27): Flota[fleetName]; TODOS[]; Manejo de Lote[]; Unidad Segundos[]; Indice[]; Operador[]; Nombre[]; Empresa[]; Color de Placa[]; Contactos[]; Telefono[]; Tipo de Alarma[]; Fuente de Alarma[]; Inicio[]; Finalizo[]; Duracion de Alarma[]; Velocidad Inicial[]; Velocidad Final[]; Posicion Inicial[]; Posición final[]; Info de Alarma[]; Estado del informe[]; Estado[]; Usuario[]; Contenido[]; Método de procesamiento[]; Tiempo de Manejo[]
- endpoints: /report/StandardReportAlarmAction_detail.action, /report/StandardReportAlarmAction_detailExcel2.action, /report/StandardReportAlarmAction_rocessingReport.action, StandardPositionAction_saveAlarmHandle.action, StandardReportAlarmAction_detail.action, StandardReportAlarmAction_detailExcel2.action, StandardReportAlarmAction_rocessingReport.action, reportForm.action
- exportación: StandardReportAlarmAction_detailExcel2.action
- filtros(ids): alarmDetailTable, alarmTypeTree, begintime, endtime, labelAlarmLength, labelAlarmStatus, labelBegintime, labelEndtime, labelSelectVehicle, labelSelectVel, labelSelecttime, labelStatus, labelVehicle, labelarmType, selName, selectDevice, selectName, selectVehName, selecttime, sysuserLogDate, type, vehiIdnos, vehicleList
### StatisticalReports/alarm_detail_shubiao.html
- menú: (no en menú: detalle/popup/dispatch)
- CHINA? · paginación: sí · charts: -
- js: alarm_detail_shubiao.js
- columnas (35): TODOS[type]; TODOS[handleStatus]; TODOS[handleWay]; TODOS[status]; Todos[queryIdnos]; TODOS[reportStatus]; Indice[index]; Operador[operator]; Adjuntos Nº.[imgInfo]; Placa[vehiIdno]; Controlador[driverInfo]; Empresa[companyName]; Color de Placa[plateType]; Tipo de Alarma[armTypeStr]; Nivel de alarma[alramLeave]; Fuente de Alarma[alarmSource]; beginTime[armTimeStart]; Finalizo[armTimeEnd]; Duracion de Alarma[timeLength]; Altura inicial (m)[startGaodu]; Altura final (m)[endGaodu]; Iniciar latitud y longitud[startJingWei]; End Lat And Lon[endJingWei]; Posicion Inicial[startPosition]; Posición final[endPosition]; Velocidad Inicial[startSpeed]; Velocidad Final[endSpeed]; Info de Alarma[armInfoDesc]; Estado del informe[picId]; Estado[handleStatus]; Usuario[handleuser]; Contenido[handleContent]; Método de procesamiento[handleWay]; Tiempo de Manejo[handleTime]; Unidad Segundos[]
- endpoints: /report/StandardReportAlarmSuBiao_detail.action, /report/StandardReportAlarmSuBiao_detailExcel.action, StandardReportAlarmSuBiao_detail.action, StandardReportAlarmSuBiao_detailExcel.action, reportForm.action
- exportación: StandardReportAlarmSuBiao_detailExcel.action
- filtros(ids): alarmDetailTable, begintime, endtime, labelAlarmStatus, labelBegintime, labelEndtime, labelSelectVel, labelSelecttime, labelStatus, labelVehicle, labelarmType, selectQuery, selectVehName, selecttime, sysuserLogDate
### StatisticalReports/check_post_info_detail.html
- menú: (no en menú: detalle/popup/dispatch)
- CHINA? · paginación: sí · charts: -
- js: check_post_info_detail.js
- columnas (16): TODOS[type]; TODOS[handleStatus]; Todos[userId]; Indice[index]; check_company[companyName]; the_operator_to_which_the_enterprise_belongs[operatorName]; Licencia de Negocio[companyNumber]; Nombre de búsqueda[userName]; Buscar cuenta[userAccount]; Hora de búsqueda[checkTime]; Verificar el tipo de puerto[checkTypeStr]; Verificar el contenido del puerto[question]; Respuesta correcta[answer]; Estado de respuesta[replyStatusStr]; Tiempo de respuesta[replyTime]; Contenido de respuesta[replyanswer]
- endpoints: —
- exportación: —
- filtros(ids): alarmDetailTable, begintime, endtime, labelBegintime, labelEndtime, labelSelecttime, labelarmType, selectDevice, selecttime, sysuserLogDate
### StatisticalReports/check_post_info_summary.html
- menú: (no en menú: detalle/popup/dispatch)
- CHINA? · paginación: sí · charts: -
- js: check_post_info_summary.js
- columnas (12): Todos[userId]; Indice[index]; check_company[companyName]; the_operator_to_which_the_enterprise_belongs[operatorName]; Licencia de Negocio[companyNumber]; Búsqueda total[checkTotalNum]; Sin respuesta[unansweredNum]; Respuesta normal[normalAnsweredNum]; Tiempo de respuesta agotado[answeredTimeoutNum]; Respuesta incorrecta[answeredErrorNum]; Horas extras sin respuesta[unansweredTimeoutNum]; Tasa de respuesta[rate]
- endpoints: —
- exportación: —
- filtros(ids): alarmDetailTable, begintime, endtime, labelBegintime, labelEndtime, labelSelecttime, selectDevice, selecttime, sysuserLogDate
### StatisticalReports/companyArmSummary_subiao.html
- menú: safety>subiaoarmSummary>subiao-companyArm-report (privi=-) «Análisis de alarmas empresariales» ?
- CHINA? · paginación: sí · charts: echarts
- js: companyArmSummary_subiao.js
- columnas (6): Todos[]; Indice[]; Nombre de Empresa[]; Número de alarma / 100KM[]; Alarma total[]; Distancia total[]
- endpoints: /report/StandardReportAlarmSuBiao_companyArmAnalyzeExcelNew.action, /report/StandardReportAlarmSuBiao_getCompanyArmAnalyze.action, /report/StandardReportAlarmSuBiao_getCompanyArmAnalyzeForCharts.action, StandardReportAlarmSuBiao_companyArmAnalyzeExcelNew.action, StandardReportAlarmSuBiao_getCompanyArmAnalyze.action, StandardReportAlarmSuBiao_getCompanyArmAnalyzeForCharts.action, reportForm.action
- exportación: StandardReportAlarmSuBiao_companyArmAnalyzeExcelNew.action
- filtros(ids): alarmTypeTree, begintime, chatType, endtime, labelBegintime, labelEndtime, labelSelectCompany, labelSelecttime, labelarmType, selName, selectName, selecttime, sysuserLogDate, vehiIdnos, vehicleList
### StatisticalReports/companyComplexReport.html
- menú: safety>subiaoarmReport>subiao-companyComplexReport (privi=-) «CO. ComplexRpt» ?
- - · paginación: n/d · charts: echarts
- js: layuiEx.js, safetyReportUtil.js, companyComplexReport.js
- columnas (17): Clasificación actual[id]; Placa[vehiIdno]; Distancia total[licheng]; Pérdida de la distancia[nonLicheng]; Tasa de integridad de la trayectoria[lichengRate]; Clasificación anterior[rank]; MoM[mom]; Deriva Nº.[data]; Indice[id]; Nombre de alarma[name]; Datos de la última alarma[lastData]; Número de alarmas[data]; Número de procesamiento de alarma[data1]; Número de alarmas[huanbi]; Valor de deducción[data]; Número de alarmas[data1]; Kilometraje[data2]
- endpoints: /report/StandardReportAlarmSuBiao_getCompanyComplexReportEx.action, StandardReportAlarmSuBiao_getCompanyComplexReportEx.action
- exportación: —
- filtros(ids): alarmEventAnalysisLabel, alarmEventVehiDistribution, alarmTotalCount, begintime, companyName, driftVehiLabel, keyAlarm, keyAlarmDetail, keyAlarmDistribution, keyAlarmDistributionDetail, labelBeginTime, nomalAlarmTrendChart, nomalAlarmTrendPieChart, offLineVehiLabel, reportType, safetyAlarmTrendChart, safetyAlarmTrendPieChart, sysuserLogDate, trackRateVehiLabel, vedate, vehi, vehiAvgLicheng, vehiAvgLichengLabel, vehiCount, vehiTypes
### StatisticalReports/companyConReport.html
- menú: safety>subiaoarmReport>subiao-companyConReport (privi=-) «Co.Control Rpt» ?
- - · paginación: n/d · charts: echarts
- js: layuiEx.js, safetyReportUtil.js, companyConReport.js
- columnas (8): Indice[id]; Placa[vehiIdno]; Distancia total[licheng]; Pérdida de la distancia[nonLicheng]; Tasa de integridad de la trayectoria[lichengRate]; Deriva Nº.[data]; Tiempo de conducción por fatiga[data]; Tiempo de ejecución de la mañana[data]
- endpoints: /report/StandardReportAlarmSuBiao_getCompanyReportEx.action, StandardReportAlarmSuBiao_getCompanyReportEx.action
- exportación: —
- filtros(ids): alarmEventAnalysisLabel, alarmEventVehiDistribution, begintime, companyName, driftVehiLabel, keyAlarm, keyAlarmDetail, keyAlarmDistribution, keyAlarmDistributionDetail, labelBeginTime, offLineVehiLabel, reportType, sysuserLogDate, trackRateVehiLabel, vedate, vehi, vehiCount, vehi_sum, vehicleLable
### StatisticalReports/companyPortrait.html
- menú: safety>subiaoarmPortrait>subiao-corporateRiskPortrait (privi=-) «Riesgo corporativo» ?
- - · paginación: n/d · charts: echarts
- js: layuiEx.js, safetyReportUtil.js, companyPortrait.js
- columnas (0): —
- etiquetas usadas (sin colModel; gráfica/layout propio): Tiempo Personalizado; Ayer; Ultimos 7 dias; Ultimo Mes; Condición de búsqueda; Sel Time; Finalizo; Sel Vehiculo; Seleccionar; Sel Emp.; Seleccionar el controlador; Consulta; Exportar; es; yyyy - M; ¡El formato del tiempo de consulta no es correcto!; ¡El sistema es anormal!; ¡La sesión ha expirado!; La solicitud es tiempo de espera!; ¡Petición anormal!; ¡Red anómala!; ¡Los parámetros de solicitud no son correctos!; ¡La información del servidor no existe!; ¡El tipo de servidor no es correcto!; IDNO. ha sido usado!; ¡La información del dispositivo no existe!; ¡Se ha usado la cuenta!; ¡El cliente no existe!; ¡El cliente incluye usuarios! ¡No se puede eliminar!; ¡La contraseña anterior es incorrecta!; ¡La información del usuario no existe!; La información del rol no existe; ¡Se ha usado el nombre del rol!; ¡El usuario no tiene permiso!; ¡El vehículo no existe!; ¡El grupo no existe!; ¡Ocurrió la excepción de conexión a la base de datos!; ¡Nombre ha sido usado!; ¡La información no existe!; ¡Se ha utilizado el SSID del sitio de descarga!
- endpoints: /report/StandardReportAlarmSuBiao_getCompanyPortrait.action, StandardReportAlarmSuBiao_getCompanyPortrait.action
- exportación: —
- filtros(ids): alarmChart, begintime, companyName, date, dayAlarmCountAnalysisLe, dayAvgWorkTime, dayVehiAvgLicheng, dayVehiAvgWorkTime, driverLicheng, endTimeDiv, endtime, labelBeginTime, labelEndTime, labelSelectTime, reportType, selectTimeDiv, sysuserLogDate, timeIcon, totalWorkTime, vedate, vehi, vehiCount, vehiCountRankLeg, vehi_sum, vehicleLable
### StatisticalReports/companySafetyReport.html
- menú: safety>subiaoarmReport>subiao-companySafetyReport (privi=-) «Co.Safety Rpt» ?
- - · paginación: n/d · charts: echarts
- js: layuiEx.js, safetyReportUtil.js, companySafetyReport.js
- columnas (5): Indice[id]; Nombre de alarma[name]; Número de alarmas[data]; Número de procesamiento de alarma[data1]; Número de alarmas[huanbi]
- endpoints: /report/StandardReportAlarmSuBiao_getCompanySafetyReportEx.action, StandardReportAlarmSuBiao_getCompanySafetyReportEx.action
- exportación: —
- filtros(ids): alarmEventVehiDistribution, alarmTable, begintime, companyName, date, endTimeDiv, endtime, labelBeginTime, labelEndTime, labelSelectTime, reportType, selectTimeDiv, sysuserLogDate, vedate, vehi, vehiCount, vehi_sum, vehicleLable
### StatisticalReports/company_drift_rate_sum.html
- menú: tongji>pos_analy>company-drift-rate (privi=-) «Company Drift Rate Statistics Table» ?rtype=2&objectType=1
- - · paginación: sí · charts: -
- js: newSearchOption.js, company_drift_rate_sum.js
- columnas (8): TODOS[type]; Por favor Elegir Usuario[]; Indice[]; Empresa[]; date[]; Deriva Nº.[]; Total GPS[]; Tasa de deriva[]
- endpoints: StandardReportMediaAction_reOffsetImg.action, newOption.action, reportForm.action, this.action
- exportación: —
- filtros(ids): labelSelectVehicle, labelSelecttime, selectName, selecttime, sysuserLogDate
### StatisticalReports/construction_unearthed.html
- menú: dirtTruck>dirtTruckOperation>Report-Site-Excavation (privi=-) «Informe de excavación del sitio» ?rtype=2&objectType=1
- CHINA? · paginación: sí · charts: -
- js: construction_unearthed.js
- columnas (8): Todos[]; Diario[]; Indice[]; Sitio de construcción[]; date[]; Desenterrado[]; Volumen cuadrado[]; Viajes Nº.[]
- endpoints: /report/StandardUnearthedQuantityAction_constructionSummary.action, StandardUnearthedQuantityAction_constructionExcel.action, StandardUnearthedQuantityAction_constructionSummary.action, reportForm.action
- exportación: StandardUnearthedQuantityAction_constructionExcel.action
- filtros(ids): begintime, endtime, inputtime, labelBegintime, labelEndtime, labelSelecttime, labelType, selecttime, sysuserLogDate
### StatisticalReports/dataAnalysisMonthReport/data_analysis_month_report.html
- menú: tongji>pos_analy>data_analysis_month_report (privi=-) «Data Analysis Monthly Report» ?rtype=2&objectType=1
- - · paginación: sí · charts: -
- js: data_analysis_month_report1.js
- columnas (22): Indice[index]; Placa[vehiIDNO]; Color de Placa[plateType]; Empresa[companyName]; is_online[checkOnline]; is_enternetwork[enterNetwork]; Error alto Nº.[gpsAltitudeErrNum]; Error Nº. de latitud y longitud[gpsLatLngErrNum]; total_errnum[totalErrNum]; position_totalnum[gpsTotal]; correct_total[qualifiedGpsTotal]; Error de velocidad Nº.[gpsSpeedErrNum]; Error de dirección Nº.[gpsDirectionErrNum]; mobile_alarmnum[mobileAlarmnum]; alarm_totalnum[alarmTotal]; month_totallicheng[trackGPSLiCheng]; month_reallicheng[realGPSLiCheng]; Número de exceso de velocidad[vehicleSpeedTimes]; total_fatigue_time[fatigueDrivingTime]; drifts_num[gpsDriftNum]; Tasa de transferencia de datos[qualifiedRateLabel]; Tasa de integridad de la trayectoria[trackRateLabel]
- endpoints: —
- exportación: —
- filtros(ids): endtime, labelSelectVel, labelVehicle, selectMonth, selectQuery, selectVehName, sysuserLogDate
### StatisticalReports/data_detail.html
- menú: tongji>data>data-detail (privi=-) «Consulta de data Reportada» ?rtype=2&objectType=1
- - · paginación: sí · charts: -
- js: data_detail.js
- columnas (10): TODOS[]; Todos[]; Indice[]; Operador[]; Placa[]; Color de Placa[]; Empresa[]; Tipo[]; Tiempo[]; Contenido[]
- endpoints: /report/StandardReportAlarmAction_detail.action, /report/StandardReportAlarmAction_detailExcelModel.action, StandardReportAlarmAction_detail.action, StandardReportAlarmAction_detailExcelModel.action
- exportación: StandardReportAlarmAction_detailExcelModel.action
- filtros(ids): alarmDetailTable, begintime, endtime, labelBegintime, labelEndtime, labelSelectVehicle, labelSelecttime, labelarmType, selName, selectName, selecttime, sysuserLogDate, vehiIdnos, vehicleList
### StatisticalReports/deviceModify_detail.html
- menú: tongji>online>deviceModify-detail (privi=-) «Informe de cambio de dispositivo» ?
- - · paginación: sí · charts: -
- js: newSearchOption.js, deviceModify_detail.js
- columnas (10): TODOS[type]; Por favor Elegir Usuario[]; Indice[]; device_idno[]; Empresa[]; Vehiculo Pertenece[]; Cambiar contenido[]; Cambiar hora[]; Cambiar persona[]; Cambiar Detalle[]
- endpoints: /report/StandardReportDeviceModifyAction_detail.action, /report/StandardReportDeviceModifyAction_detailExcel.action, StandardReportDeviceModifyAction_detail.action, StandardReportDeviceModifyAction_detailExcel.action, StandardReportMediaAction_reOffsetImg.action, newOption.action, reportForm.action, this.action
- exportación: StandardReportDeviceModifyAction_detailExcel.action
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelSelectVehicle, labelSelecttime, labelType, selectName, selecttime, sysuserLogDate
### StatisticalReports/device_data_repair_detail.html
- menú: (no en menú: detalle/popup/dispatch)
- - · paginación: sí · charts: -
- js: device_data_repair_detail.js
- columnas (21): TODOS[type]; TODOS[handleStatus]; TODOS[handleWay]; Todos[vehiIdnos]; Indice[index]; Operador[operator]; Estado del informe[repairUp]; Placa[vehiIdno]; Controlador[driverInfo]; Empresa[companyName]; Color de Placa[plateType]; Tipo de falla[armInfoDesc]; Hora de Alarma[armTimeStart]; Altura (m)[startGaodu]; Longitude/Latitude[startJingWei]; Posicion Actual[startPosition]; Estado[handleStatus]; Usuario[handleuser]; Contenido[handleContent]; Método de procesamiento[handleWay]; Tiempo de Manejo[handleTime]
- endpoints: /report/StandardReportManagementHeiLongJiangAction_detail.action, /report/StandardReportManagementHeiLongJiangAction_detailExcel.action, StandardReportManagementHeiLongJiangAction_detail.action, StandardReportManagementHeiLongJiangAction_detailExcel.action, StandardReportManagementHeiLongJiangAction_doRepairReport.action, reportForm.action
- exportación: StandardReportManagementHeiLongJiangAction_detailExcel.action
- filtros(ids): alarmDetailTable, begintime, endtime, labelBegintime, labelEndtime, labelSelecttime, labelVehicle, labelarmType, selectQuery, selecttime, sysuserLogDate
### StatisticalReports/doorMagnetic/door_magnetic_detail.html
- menú: tongji>doorMagnetic>door_magnetic_detail (privi=-) «Door Magnetic Status Alarm Detail» ?rtype=2&objectType=1
- - · paginación: sí · charts: -
- js: door_magnetic_detail.js
- columnas (22): TODOS[]; Todos[]; Indice[]; Placa[]; Empresa[]; Color de Placa[]; Tipo de Alarma[]; Fuente de Alarma[]; Inicio[]; Finalizo[]; Duracion de Alarma[]; Velocidad Inicial[]; Velocidad Final[]; Posicion Inicial[]; Posición final[]; Info de Alarma[]; Estado del informe[]; Estado[]; Usuario[]; Contenido[]; Método de procesamiento[]; Tiempo de Manejo[]
- endpoints: /report/StandardReportAlarmAction_detail.action, /report/StandardReportAlarmAction_detailExcelModel.action, StandardReportAlarmAction_detail.action, StandardReportAlarmAction_detailExcelModel.action
- exportación: StandardReportAlarmAction_detailExcelModel.action
- filtros(ids): alarmDetailTable, begintime, endtime, labelBegintime, labelEndtime, labelSelectVehicle, labelSelecttime, labelarmType, selName, selectName, selecttime, sysuserLogDate, vehiIdnos, vehicleList
### StatisticalReports/doorMagnetic/door_magnetic_summary.html
- menú: tongji>doorMagnetic>door_magnetic_summary (privi=-) «Door Magnetic Status Alarm Summary» ?rtype=2&objectType=1
- - · paginación: sí · charts: -
- js: door_magnetic_summary.js
- columnas (12): DOOR_1[countStr0]; DOOR_2[countStr1]; DOOR_3[countStr2]; DOOR_4[countStr3]; DOOR_5[countStr4]; Todos[]; Indice[]; Placa[]; Empresa[]; Color de Placa[]; beginTime[]; Finalizo[]
- endpoints: —
- exportación: —
- filtros(ids): alarmSummaryTable, begintime, endtime, labelBegintime, labelEndtime, labelSelectVehicle, labelSelecttime, selectName, selecttime, sysuserLogDate, vehicleList
### StatisticalReports/driveRecorderQuery2.html
- menú: tongji>data>driveRecorderQuery (privi=-) «Drive Recorder RPT» ?rtype=2&objectType=1
- - · paginación: sí · charts: -
- js: driveRecorderQuery2.js
- columnas (9): GB/T 19056-2012[handleStatus]; Todos[]; collect_all_information[]; Indice[]; Operador[]; Placa[]; report_query_time[]; report_query_type[]; report_run_protocol[]
- endpoints: /report/StandardReportAlarmAction_queryTachographInfo.action, /report/StandardReportAlarmAction_vehicleTachographInfoExcel.action, StandardReportAlarmAction_queryTachographInfo.action, StandardReportAlarmAction_vehicleTachographInfoExcel.action, reportForm.action
- exportación: StandardReportAlarmAction_vehicleTachographInfoExcel.action
- filtros(ids): alarmDetailTable, begintime, endtime, labelBegintime, labelEndtime, labelInfoType, labelSelectVehicle, labelSelecttime, selName, selectName, selecttime, sysuserLogDate, vehiIdnos, vehicleList
### StatisticalReports/driverArmSummary_subiao.html
- menú: safety>subiaoarmSummary>subiao-driverArm-report (privi=-) «Análisis de alarma del controlador» ?
- CHINA? · paginación: sí · charts: echarts
- js: driverArmSummary_subiao.js
- columnas (18): TODOS[]; Todos[]; Indice[]; Controlador[]; Número de alarma / 100KM[]; Alarma total[]; Distancia total[]; Empresa[]; Grado[]; Hora de Alarma[]; Placa[]; Velocidad[]; Tipo de Alarma[]; Altura (m)[]; Longitud[]; Latitud[]; Domicilio[]; Estado[]
- endpoints: /report/StandardReportAlarmSuBiao_driverArmAnalyzeExcelNew.action, /report/StandardReportAlarmSuBiao_driverArmDetailExcel.action, /report/StandardReportAlarmSuBiao_getDriverArmAnalyze.action, /report/StandardReportAlarmSuBiao_getDriverArmAnalyzeForCharts.action, /report/StandardReportAlarmSuBiao_getDriverArmDetail.action, StandardDriverAction_loadDrivers.action, StandardReportAlarmSuBiao_driverArmAnalyzeExcelNew.action, StandardReportAlarmSuBiao_driverArmDetailExcel.action, StandardReportAlarmSuBiao_getDriverArmAnalyze.action, StandardReportAlarmSuBiao_getDriverArmAnalyzeForCharts.action, StandardReportAlarmSuBiao_getDriverArmDetail.action, reportForm.action
- exportación: StandardReportAlarmSuBiao_driverArmAnalyzeExcelNew.action, StandardReportAlarmSuBiao_driverArmDetailExcel.action
- filtros(ids): alarmTypeTree, begintime, chatType, driverArmDetailTable, driverArmSummaryTable, driver_tree, endtime, labelBegintime, labelEndtime, labelSelectDriver, labelSelecttime, labelarmType, selName, selectName, selecttime, sysuserLogDate, vehiIdnos, vehicleList
### StatisticalReports/driverGradeSummary_subiao.html
- menú: safety>subiaoarmPortrait>subiao-driverGrade-report (privi=-) «Calificación del controlador RPT» ?; safety>subiaoarmPortrait>subiao-vehicleGrade-report (privi=-) «Calificación del vehículo RPT» ?objectType=1; safety>subiaoarmPortrait>subiao-companyGrade-report (privi=-) «Informe de puntuación empresarial» ?objectType=2
- CHINA? · paginación: sí · charts: echarts
- js: driverGradeArmSummary_subiao.js
- columnas (3): Rango[]; Empresa[]; Puntuación de síntesis[]
- endpoints: /report/StandardReportAlarmSuBiao_driverGradeExcel.action, /report/StandardReportAlarmSuBiao_getDriverGrade.action, StandardDriverAction_loadDrivers.action, StandardReportAlarmSuBiao_driverGradeExcel.action, StandardReportAlarmSuBiao_getDriverGrade.action, reportForm.action
- exportación: StandardReportAlarmSuBiao_driverGradeExcel.action
- filtros(ids): begintime, driverArmSummaryTable, driver_tree, endtime, labelBegintime, labelEndtime, labelSelectDriver, labelSelecttime, labelSelecttype, labelSelecttypeValue, selectName, selecttime, selecttype, selecttypeValue, sysuserLogDate, vehicleList
### StatisticalReports/driverInfoCollection.html
- menú: tongji>driverReport>identityCollectionRpt (privi=-) «Colección de identidades RPT» ?rtype=2
- - · paginación: sí · charts: -
- js: driverInfoCollection.js
- columnas (40): Tipo de coincidencia[condition_type]; Ingrese una consulta aproximada[conditionSearch]; TODOS[]; Todos[]; Indice[]; Placa[]; Color de Placa[]; Empresa[]; Tipo[]; Tiempo[]; Contenido[]; sign_in_type[]; read_card_fail_reason[]; Resultado del reconocimiento[]; Nombre del controlador[]; ID del controlador[]; Nombre de los certificados emitidos[]; ID del certificado de calificación del conductor[]; Validez de los documentos[]; Licencia comercial Nº.[]; Hora de arranque[]; if_supplementary_data[]; Valor K del dispositivo de cálculo de impuestos[]; Tiempo de servicio[]; Hora de apagado en servicio[]; Kilometraje en servicio[]; Kilometraje de trabajo en servicio[]; Horarios del tren[]; Tiempo de cronometraje[]; Importe total[]; Ingresos no monetarios[]; Cargos no monetarios[]; Kilometraje nocturno[]; Kilometraje total[]; Kilometraje operativo total[]; Precio unitario[]; Operaciones totales[]; check_out_method[]; line_name[]; Número de trabajo del conductor[]
- endpoints: /report/StandardReportAlarmAction_driverInfoCollection.action, /report/StandardReportAlarmAction_driverInfoCollectionExcel.action, StandardReportAlarmAction_driverInfoCollection.action, StandardReportAlarmAction_driverInfoCollectionExcel.action, reportForm.action
- exportación: StandardReportAlarmAction_driverInfoCollectionExcel.action
- filtros(ids): alarmDetailTable, begintime, conditionTypes, endtime, labelBegintime, labelEndtime, labelSelectVehicle, labelSelecttime, labelarmType, selName, selectName, selecttime, sysuserLogDate, vehiIdnos, vehicleList
### StatisticalReports/driverPortrait.html
- menú: safety>subiaoarmPortrait>subiao-driverRiskPortrait (privi=-) «Riesgo del conductor» ?
- - · paginación: n/d · charts: echarts
- js: layuiEx.js, safetyReportUtil.js, driverPortrait.js
- columnas (0): —
- etiquetas usadas (sin colModel; gráfica/layout propio): Tiempo Personalizado; Ayer; Ultimos 7 dias; Ultimo Mes; Condición de búsqueda; Sel Time; Finalizo; Sel Vehiculo; Seleccionar; Sel Emp.; Seleccionar el controlador; Consulta; Exportar; es; yyyy - M; ¡El formato del tiempo de consulta no es correcto!; ¡El sistema es anormal!; ¡La sesión ha expirado!; La solicitud es tiempo de espera!; ¡Petición anormal!; ¡Red anómala!; ¡Los parámetros de solicitud no son correctos!; ¡La información del servidor no existe!; ¡El tipo de servidor no es correcto!; IDNO. ha sido usado!; ¡La información del dispositivo no existe!; ¡Se ha usado la cuenta!; ¡El cliente no existe!; ¡El cliente incluye usuarios! ¡No se puede eliminar!; ¡La contraseña anterior es incorrecta!; ¡La información del usuario no existe!; La información del rol no existe; ¡Se ha usado el nombre del rol!; ¡El usuario no tiene permiso!; ¡El vehículo no existe!; ¡El grupo no existe!; ¡Ocurrió la excepción de conexión a la base de datos!; ¡Nombre ha sido usado!; ¡La información no existe!; ¡Se ha utilizado el SSID del sitio de descarga!
- endpoints: /report/StandardReportAlarmSuBiao_getDriverScore.action, StandardReportAlarmSuBiao_getDriverScore.action
- exportación: —
- filtros(ids): alarmChart, alarmRankLeg, alarmsKm, begintime, date, dayAlarmLeg, driverLicheng, driverName, endTimeDiv, endtime, labelBeginTime, labelDriver, labelEndTime, labelSelectTime, reportType, selectTimeDiv, sysuserLogDate, vedate, vehi, vehiRankMom, vehi_sum, workTime
### StatisticalReports/driver_identification_subiao.html
- menú: (no en menú: detalle/popup/dispatch)
- CHINA? · paginación: sí · charts: -
- js: driver_identification_subiao.js
- columnas (33): TODOS[type]; TODOS[handleStatus]; TODOS[handleWay]; Todos[queryIdnos]; TODOS[reportStatus]; Unidad Segundos[alarmLength]; Indice[index]; Operador[operator]; Adjuntos Nº.[imgInfo]; Placa[vehiIdno]; Controlador[driverInfo]; Empresa[companyName]; Color de Placa[plateType]; Tipo de Alarma[armTypeStr]; Fuente de Alarma[alarmSource]; beginTime[armTimeStart]; Finalizo[armTimeEnd]; Duracion de Alarma[timeLength]; Altura inicial (m)[startGaodu]; Altura final (m)[endGaodu]; Iniciar latitud y longitud[startJingWei]; End Lat And Lon[endJingWei]; Posicion Inicial[startPosition]; Posición final[endPosition]; Velocidad Inicial[startSpeed]; Velocidad Final[endSpeed]; Info de Alarma[armInfoDesc]; Estado del informe[picId]; Estado[handleStatus]; Usuario[handleuser]; Contenido[handleContent]; Método de procesamiento[handleWay]; Tiempo de Manejo[handleTime]
- endpoints: /report/StandardReportAlarmSuBiao_detail.action, /report/StandardReportAlarmSuBiao_detailExcel.action, StandardReportAlarmSuBiao_detail.action, StandardReportAlarmSuBiao_detailExcel.action, reportForm.action
- exportación: StandardReportAlarmSuBiao_detailExcel.action
- filtros(ids): alarmDetailTable, begintime, endtime, labelAlarmStatus, labelBegintime, labelEndtime, labelSelecttime, labelVehicle, labelarmType, selectQuery, selecttime, sysuserLogDate
### StatisticalReports/driver_report_detail.html
- menú: (no en menú: detalle/popup/dispatch)
- - · paginación: sí · charts: -
- js: driver_report_detail.js
- columnas (16): TODOS[handleStatus]; TODOS[status]; Todos[vehiIdnos]; Indice[index]; Placa[vehiIdno]; Controlador[driverName]; Empresa[companyName]; Color de Placa[plateType]; beginTime[armTimeStart]; Finalizo[armTimeEnd]; Duración del trabajo[timeLength]; Velocidad Inicial[startSpeed]; Velocidad Final[endSpeed]; Posicion Inicial[startPosition]; Posición final[endPosition]; Deslizar INFO.[armInfoDesc]
- endpoints: /report/StandardReportAlarmSuBiao_detail.action, /report/StandardReportAlarmSuBiao_detailExcel.action, StandardReportAlarmSuBiao_detail.action, StandardReportAlarmSuBiao_detailExcel.action, reportForm.action
- exportación: StandardReportAlarmSuBiao_detailExcel.action
- filtros(ids): alarmDetailTable, begintime, endtime, labelBegintime, labelEndtime, labelSelecttime, labelVehicle, labelarmType, selectQuery, selecttime, sysuserLogDate
### StatisticalReports/driver_report_summary.html
- menú: (no en menú: detalle/popup/dispatch)
- - · paginación: sí · charts: -
- js: driver_report_summary.js
- columnas (9): Todos[vehiIdnos]; Indice[index]; Placa[vehiIdno_]; Controlador[driverInfo_]; Empresa[name]; Color de Placa[plateType]; date[date]; Total Count[count]; Tiempo total[time]
- endpoints: /report/StandardReportAlarmAction_summary.action, /report/StandardReportAlarmAction_summaryExcel.action, StandardReportAlarmAction_summary.action, StandardReportAlarmAction_summaryExcel.action, reportForm.action
- exportación: StandardReportAlarmAction_summaryExcel.action
- filtros(ids): alarmDetailTable, begintime, endtime, labelBegintime, labelEndtime, labelSelecttime, labelVehicle, labelarmType, selectQuery, selecttime, sysuserLogDate
### StatisticalReports/drivingBehavior_detail.html
- menú: tongji>driving>drivingBehavior-detail (privi=-) «Driving Behavior Query RPT» ?rtype=2&objectType=1
- - · paginación: sí · charts: -
- js: drivingBehavior_detail.js
- columnas (24): selection state[useType]; TODOS[]; Unidad Segundos[]; Todos[]; Indice[]; Placa[]; Empresa[]; Color de Placa[]; Tipo de Alarma[]; Fuente de Alarma[]; beginTime[]; Finalizo[]; Duracion de Alarma[]; Velocidad Inicial[]; Velocidad Final[]; Posicion Inicial[]; Posición final[]; Info de Alarma[]; Estado del informe[]; Estado[]; Usuario[]; Contenido[]; Método de procesamiento[]; Tiempo de Manejo[]
- endpoints: /report/StandardReportAlarmAction_detail.action, /report/StandardReportAlarmAction_detailExcelModel.action, StandardReportAlarmAction_detail.action, StandardReportAlarmAction_detailExcelModel.action
- exportación: StandardReportAlarmAction_detailExcelModel.action
- filtros(ids): alarmDetailTable, begintime, endtime, labelAlarmLength, labelBegintime, labelEndtime, labelSelectVehicle, labelSelecttime, labelarmType, selName, selectName, selecttime, sysuserLogDate, vehiIdnos, vehicleList
### StatisticalReports/drivingBehavior_summary.html
- menú: tongji>driving>drivingBehavior-summary (privi=-) «Driving Driving Behavior Statistics RPT» ?rtype=2&objectType=1
- - · paginación: sí · charts: Highcharts,highcharts
- js: drivingBehavior_summary.js
- columnas (27): Consulta por Vehiculo[]; Resumen[]; Unidad Segundos[]; Todos[]; Indice[]; Placa[]; Color de Placa[]; Empresa[]; date[]; Inicio[]; Finalizo[]; Alarma de exceso de velocidad[]; Alarma de exceso de velocidad de período (plataforma)[]; Periodo de alarma de baja velocidad (plataforma)[]; Estacionamiento en horas extras (plataforma)[]; Conducción por fatiga (plataforma)[]; Operación por la mañana temprano (plataforma)[]; Se agotó el tiempo de conducción acumulativo del día[]; Alarma de exceso de velocidad de clase de carretera (plataforma)[]; Aceleración rápida[]; Desaceleración rápida[]; Alarma de exceso de velocidad nocturna (plataforma)[]; Conducir por fatiga[]; alarm_name_1333[]; Advertencia de exceso de velocidad[]; Advertencia de conducción por fatiga[]; Advertencia de conducción por fatiga (plataforma)[]
- endpoints: /report/StandardReportAlarmAction_summary.action, /report/StandardReportAlarmAction_summaryExcel.action, StandardReportAlarmAction_summary.action, StandardReportAlarmAction_summaryExcel.action, reportForm.action
- exportación: StandardReportAlarmAction_summaryExcel.action
- filtros(ids): begintime, endtime, inputtime, labelAlarmLength, labelBegintime, labelEndtime, labelSelectVehicle, labelSelecttime, labelType, selName, selectName, selecttime, sysuserLogDate, vehiIdnos
### StatisticalReports/drivingBehavior_unknow.html
- menú: safety>driverAbnormal>drivingBehavior-unknow (privi=-) «Identificación del controlador RPT» ?pageType=0; safety>driverAbnormal>safeAlarm-performance-driver (privi=-) «Consulta de evidencia de identificación del conductor» ?pageType=3; dirtTruck>dirtTruckTrips>Statistics-trip-statistics (privi=-) «Tabla estadística de viajes» ?pageType=4; tongji>driverReport>driverReport-summary (privi=-) «Resumen de la tarjeta perforada del controlador» ?pageType=1; tongji>driverReport>driverReport-detail (privi=-) «Detalle de la tarjeta perforada del controlador» ?pageType=2
- - · paginación: n/d · charts: -
- js: drivingBehavior_unknow.js
- columnas (0): —
- páginas referenciadas (dispatcher): driver_report_detail.html?objectType=2, driver_report_detail.html?rtype=2&objectType=1, driver_report_summary.html?objectType=2, driver_report_summary.html?rtype=2&objectType=1, drivingBehavior_unknow_detail.html?objectType=1, drivingBehavior_unknow_detail.html?objectType=2, joint_control_online_rate_report.html?objectType=1, joint_control_online_rate_report.html?objectType=2, network_access_rate.html?objectType=1, network_access_rate.html?objectType=2, network_not_speeding_table.html?objectType=1, network_not_speeding_table.html?objectType=2, network_track_integrity_rate_report.html?objectType=1, network_track_integrity_rate_report.html?objectType=2, online_data_pass_rate_report.html?objectType=1, online_data_pass_rate_report.html?objectType=2, online_job_inspection_response_rate_report.html?objectType=1, online_job_inspection_response_rate_report.html?objectType=2, safeAlarm_performance_driver.html?objectType=1, safeAlarm_performance_driver.html?objectType=2, trip_statistics_detailed_report.html?objectType=1, trip_statistics_detailed_report.html?objectType=2
- etiquetas usadas (sin colModel; gráfica/layout propio): Vehículo; Controlador; Diario; Mensual
- endpoints: —
- exportación: —
- filtros(ids): —
### StatisticalReports/drivingBehavior_unknow_detail.html
- menú: (no en menú: detalle/popup/dispatch)
- - · paginación: sí · charts: -
- js: drivingBehavior_unknow_detail.js
- columnas (25): TODOS[type]; TODOS[typeStatus]; TODOS[handleStatus]; TODOS[handleWay]; Todos[queryIdnos]; Unidad Segundos[alarmLength]; Indice[index]; Operador[operator]; Placa[vehiIdno]; Controlador[driverInfo]; Empresa[companyName]; Color de Placa[plateType]; Tipo de Alarma[armTypeStr]; Fuente de Alarma[alarmSource]; Hora de Alarma[armTimeStart]; Altura (m)[startGaodu]; position[startPosition]; Velocidad[startSpeed]; Info de Alarma[armInfoDesc]; Estado del informe[picId]; Estado[handleStatus]; Usuario[handleuser]; Contenido[handleContent]; Método de procesamiento[handleWay]; Tiempo de Manejo[handleTime]
- endpoints: /report/StandardReportAlarmSuBiao_detailExcel.action, /report/StandardReportAlarmSuBiao_driverDetail.action, StandardReportAlarmSuBiao_detailExcel.action, StandardReportAlarmSuBiao_driverDetail.action, reportForm.action
- exportación: StandardReportAlarmSuBiao_detailExcel.action
- filtros(ids): alarmDetailTable, begintime, endtime, labelBegintime, labelEndtime, labelSelecttime, labelVehicle, labelarmType, labelarmTypeStatus, selectQuery, selecttime, sysuserLogDate
### StatisticalReports/email_push_record.html
- menú: tongji>online>emailPushRecord (privi=-) «Registro de envío de correo» ?rtype=2&objectType=1
- - · paginación: sí · charts: -
- js: email_push_record.js
- columnas (11): SI[]; Cuenta del destinatario[]; Todos[]; Indice[]; Nombre del destinatario[]; Empresa[]; Título[]; accept_email[]; Enviado Exitosamente[]; Enviar hora[]; Vista de adjuntos[]
- endpoints: /report/StandardReportEmailPushRecordAction_detail.action, /report/StandardReportEmailPushRecordAction_detailExcel.action, StandardReportEmailPushRecordAction_detail.action, StandardReportEmailPushRecordAction_detailExcel.action, reportForm.action
- exportación: StandardReportEmailPushRecordAction_detailExcel.action
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelSelectUser, labelSelecttime, selName, selectName, selecttime, sendStatus, sysuserLogDate, vehicleList
### StatisticalReports/equipment_failure_monitoring_subiao.html
- menú: (no en menú: detalle/popup/dispatch)
- CHINA? · paginación: sí · charts: -
- js: equipment_failure_monitoring_subiao.js
- columnas (33): TODOS[type]; TODOS[handleStatus]; TODOS[handleWay]; Todos[queryIdnos]; TODOS[reportStatus]; Unidad Segundos[alarmLength]; Indice[index]; Operador[operator]; Adjuntos Nº.[imgInfo]; Placa[vehiIdno]; Controlador[driverInfo]; Empresa[companyName]; Color de Placa[plateType]; Tipo de Alarma[armTypeStr]; Fuente de Alarma[alarmSource]; beginTime[armTimeStart]; Finalizo[armTimeEnd]; Duracion de Alarma[timeLength]; Altura inicial (m)[startGaodu]; Altura final (m)[endGaodu]; Iniciar latitud y longitud[startJingWei]; End Lat And Lon[endJingWei]; Posicion Inicial[startPosition]; Posición final[endPosition]; Velocidad Inicial[startSpeed]; Velocidad Final[endSpeed]; Info de Alarma[armInfoDesc]; Estado del informe[picId]; Estado[handleStatus]; Usuario[handleuser]; Contenido[handleContent]; Método de procesamiento[handleWay]; Tiempo de Manejo[handleTime]
- endpoints: /report/StandardReportAlarmSuBiao_detail.action, /report/StandardReportAlarmSuBiao_detailExcel.action, StandardReportAlarmSuBiao_detail.action, StandardReportAlarmSuBiao_detailExcel.action, reportForm.action
- exportación: StandardReportAlarmSuBiao_detailExcel.action
- filtros(ids): alarmDetailTable, begintime, endtime, labelAlarmStatus, labelBegintime, labelEndtime, labelSelecttime, labelVehicle, labelarmType, selectQuery, selecttime, sysuserLogDate
### StatisticalReports/exportDailyRpt.html
- menú: safety>cycle>daily_rpt (privi=-) «Personalizar RPT diario» ?
- - · paginación: n/d · charts: -
- js: exportDailyRpt.js
- columnas (0): —
- etiquetas usadas (sin colModel; gráfica/layout propio): es; Ver; Descargar; confirmar; Cancelar
- endpoints: —
- exportación: —
- filtros(ids): —
### StatisticalReports/exportMonthlyRpt.html
- menú: safety>cycle>monthly_rpt (privi=-) «Personalizar RPT mensual» ?
- - · paginación: n/d · charts: -
- js: exportMonthlyRpt.js
- columnas (0): —
- etiquetas usadas (sin colModel; gráfica/layout propio): es; Ver; Descargar; confirmar; Cancelar
- endpoints: —
- exportación: —
- filtros(ids): —
### StatisticalReports/exportRptStep1.html
- menú: (no en menú: detalle/popup/dispatch)
- - · paginación: n/d · charts: -
- js: exportRptStep1.js
- columnas (1): Todos[]
- endpoints: /report/StandardReportAlarmSuBiao_getUserKeyAlarm.action, StandardReportAlarmSuBiao_getUserKeyAlarm.action
- exportación: —
- filtros(ids): alarmTree, selectArm, selectContent
### StatisticalReports/exportRptStep2.html
- menú: (no en menú: detalle/popup/dispatch)
- - · paginación: n/d · charts: Chart.js,echarts
- js: exportRptStep2.js
- columnas (34): Indice[id]; Id[vehiId]; Empresa[companyName]; Flota[fleetName]; Placa[name]; Número de alarmas[alarm]; Número de procesamiento de alarma[alarmHandle]; Nombre del índice[name]; valor[value]; last_period[lastValue]; MoM[mom]; regionEx_name[name]; Tarifa en línea del vehículo[onlineRate]; Tasa de integridad de la trayectoria[trackRate]; Tasa de transferencia de datos[qualifiedRate]; Velocidad del vehículo a la deriva[driftNumRate]; Tasa de manejo de alarmas clave[handleRate]; Puntuación[score]; last_period[lastScore]; Comparación de puntuación[mom]; Nombre de Empresa[name]; Id[companyId]; Cien KM de alarmas[alarmCount]; Comparación de puntuación[scoreMom]; number_of_road_level_overspeed_alarms[overspeedAlarm]; number_of_road_level_overspeed_alarm_processing[processingOverspeedAlarm]; number_of_other_alarms[alarm]; number_of_other_alarm_processing[alarmHandle]; Id[alarmType]; last_period[lastAlarm]; Número de alarmas[alarmMom]; last_period[lastAlarmHandle]; Comparación de bucle del número de procesamiento de alarma[alarmHandleMom]; Nombre de alarma[alarmName]
- endpoints: —
- exportación: —
- filtros(ids): NetAlarmChart, NetCompanyTotalAlarmRank, NetVehiRank, SafeCompanyTotalAlarmRank, SafeVehiRank, netAlarmTable, safeAlarmChart, safeAlarmChartTable
### StatisticalReports/exportWeeklyRpt.html
- menú: safety>cycle>weekly_rpt (privi=-) «Personalizar el RPT semanal» ?
- - · paginación: n/d · charts: -
- js: exportWeeklyRpt.js
- columnas (0): —
- etiquetas usadas (sin colModel; gráfica/layout propio): es; Ver; Descargar; confirmar; Cancelar
- endpoints: —
- exportación: —
- filtros(ids): —
### StatisticalReports/fence_detail.html
- menú: tongji>fence>fence-detail (privi=-) «Geocerca Tiempos» ?rtype=2&objectType=1
- - · paginación: sí · charts: -
- js: fence_detail.js
- columnas (26): Ingrese una consulta aproximada[mapname]; selection state[useType]; TODOS[]; Unidad Segundos[]; Seleccionar[]; Indice[]; Nombre[]; Empresa[]; Color de Placa[]; Tipo de Alarma[]; Fuente de Alarma[]; Región[]; beginTime[]; Finalizo[]; Duracion de Alarma[]; Velocidad Inicial[]; Velocidad Final[]; Posicion Inicial[]; Posición final[]; Info de Alarma[]; Estado del informe[]; Estado[]; Usuario[]; Contenido[]; Método de procesamiento[]; Tiempo de Manejo[]
- endpoints: /report/StandardReportAlarmAction_detail.action, /report/StandardReportAlarmAction_detailExcelModel.action, StandardReportAlarmAction_detail.action, StandardReportAlarmAction_detailExcelModel.action
- exportación: StandardReportAlarmAction_detailExcelModel.action
- filtros(ids): alarmDetailTable, begintime, endtime, labelAlarmLength, labelBegintime, labelEndtime, labelSelectVel, labelSelecttime, labelVehicle, labelarmType, labelmapname, labelmapname1, selectDevice, selectVehName, selecttime, sysuserLogDate
### StatisticalReports/fence_detail_plus.html
- menú: tongji>fence>fence-detail-plus (privi=-) «Entry and Exit Area Detail» ?rtype=2&objectType=1
- - · paginación: sí · charts: -
- js: fence_detail_plus.js
- columnas (11): Ingrese una consulta aproximada[mapname]; selection state[useType]; TODOS[]; Unidad Segundos[]; Indice[]; Placa[]; Empresa[]; Región[]; Hora de Ingreso[]; Hora de Salida[]; Tiempo Recorrido[]
- endpoints: /report/StandardReportAlarmAction_detail.action, /report/StandardReportAlarmAction_detailExcelModel.action, StandardReportAlarmAction_detail.action, StandardReportAlarmAction_detailExcelModel.action
- exportación: StandardReportAlarmAction_detailExcelModel.action
- filtros(ids): alarmDetailTable, begintime, endtime, labelAlarmLength, labelBegintime, labelEndtime, labelSelectVel, labelSelecttime, labelVehicle, labelarmType, labelmapname, labelmapname1, selectDevice, selectVehName, selecttime, sysuserLogDate
### StatisticalReports/fence_summary.html
- menú: tongji>fence>fence-summary (privi=-) «Geocerca Stadisticas» ?rtype=2&objectType=1
- - · paginación: sí · charts: -
- js: fence_summary.js
- columnas (22): Unidad Segundos[]; Seleccionar[]; Indice[]; Empresa[]; Color de Placa[]; Inicio[]; Finalizo[]; Alarma transfronteriza[]; Alarma regional de exceso de velocidad[]; Alarma fuera del área[]; Fuera de línea[]; Carreteras y falta de tiempo o demasiado largo[]; Desviación de ruta[]; Alarma de exceso de velocidad regional (plataforma)[]; Alarma regional de baja velocidad (plataforma)[]; Área de entrada y salida (plataforma)[]; Desplazamiento de línea (plataforma)[]; La alarma de monitoreo de punto clave (plataforma)[]; Alarma de exceso de velocidad de línea (plataforma)[]; Alarma de exceso de velocidad de línea baja (plataforma)[]; alarm_name_1312[]; Nombre[]
- endpoints: /report/StandardReportAlarmAction_summary.action, /report/StandardReportAlarmAction_summaryExcel.action, StandardReportAlarmAction_summary.action, StandardReportAlarmAction_summaryExcel.action, reportForm.action
- exportación: StandardReportAlarmAction_summaryExcel.action
- filtros(ids): alarmSummaryTable, begintime, endtime, labelAlarmLength, labelBegintime, labelEndtime, labelSelectVehicle, labelSelectVel, labelSelecttime, labelVehicle, selName, selectDevice, selectName, selectVehName, selecttime, sysuserLogDate, vehiIdnos, vehicleList
### StatisticalReports/fierce_driving_shubiao.html
- menú: (no en menú: detalle/popup/dispatch)
- CHINA? · paginación: sí · charts: -
- js: fierce_driving_shubiao.js
- columnas (33): TODOS[type]; TODOS[handleStatus]; TODOS[handleWay]; Todos[queryIdnos]; TODOS[reportStatus]; Unidad Segundos[alarmLength]; Indice[index]; Operador[operator]; Adjuntos Nº.[imgInfo]; Placa[vehiIdno]; Controlador[driverInfo]; Empresa[companyName]; Color de Placa[plateType]; Tipo de Alarma[armTypeStr]; Fuente de Alarma[alarmSource]; Inicio[armTimeStart]; Finalizo[armTimeEnd]; Duracion de Alarma[timeLength]; Altura inicial (m)[startGaodu]; Altura final (m)[endGaodu]; Iniciar latitud y longitud[startJingWei]; End Lat And Lon[endJingWei]; Posicion Inicial[startPosition]; Posición final[endPosition]; Velocidad Inicial[startSpeed]; Velocidad Final[endSpeed]; Info de Alarma[armInfoDesc]; Estado del informe[picId]; Estado[handleStatus]; Usuario[handleuser]; Contenido[handleContent]; Método de procesamiento[handleWay]; Tiempo de Manejo[handleTime]
- endpoints: /report/StandardReportAlarmSuBiao_detail.action, /report/StandardReportAlarmSuBiao_detailExcel.action, StandardReportAlarmSuBiao_detail.action, StandardReportAlarmSuBiao_detailExcel.action, reportForm.action
- exportación: StandardReportAlarmSuBiao_detailExcel.action
- filtros(ids): alarmDetailTable, begintime, endtime, labelAlarmStatus, labelBegintime, labelEndtime, labelSelecttime, labelVehicle, labelarmType, selectQuery, selecttime, sysuserLogDate
### StatisticalReports/focus_alarm_detail.html
- menú: tongji>alarm>key-alarm-detail (privi=-) «Consulta de alarma de clave» ?rtype=2&objectType=1
- - · paginación: n/d · charts: -
- js: -
- columnas (0): —
- endpoints: —
- exportación: —
- filtros(ids): alarmDetailTable, alarmTypeTree, begintime, endtime, labelAlarmLength, labelAlarmStatus, labelBegintime, labelEndtime, labelSelectVehicle, labelSelectVel, labelSelecttime, labelStatus, labelVehicle, labelarmType, selName, selectDevice, selectName, selectVehName, selecttime, sysuserLogDate, type, vehiIdnos, vehicleList
### StatisticalReports/forwardReverseAlarmDetail.html
- menú: tongji>forwardReverse>forwardReverseDetail (privi=-) «Detalle hacia adelante y hacia atrás» ?rtype=2
- - · paginación: sí · charts: -
- js: forwardReverseAlarmDetail.js
- columnas (11): TODOS[]; Todos[]; Indice[]; Placa[]; Empresa[]; Tipo[]; Inicio[]; Finalizo[]; Duración[]; Posicion Inicial[]; Posición final[]
- endpoints: /report/StandardReportAlarmAction_detail.action, /report/StandardReportAlarmAction_detailExcelModel.action, StandardReportAlarmAction_detail.action, StandardReportAlarmAction_detailExcelModel.action
- exportación: StandardReportAlarmAction_detailExcelModel.action
- filtros(ids): alarmDetailTable, begintime, endtime, labelBegintime, labelEndtime, labelSelectVehicle, labelSelecttime, labelarmType, selName, selectName, selecttime, sysuserLogDate, vehiIdnos, vehicleList
### StatisticalReports/forwardReverseAlarmSummary.html
- menú: tongji>forwardReverse>forwardReverseSummary (privi=-) «Resumen inverso hacia adelante» ?rtype=2
- - · paginación: sí · charts: -
- js: forwardReverseAlarmSummary.js
- columnas (11): Todos[]; Indice[]; Placa[]; Empresa[]; Color de Placa[]; Inicio[]; Finalizo[]; Tiempo de rotación hacia adelante[]; Tiempo de rotación inversa[]; Recuento hacia adelante[]; Recuento inverso[]
- endpoints: /report/StandardReportAlarmAction_summary.action, /report/StandardReportAlarmAction_summaryExcel.action, StandardReportAlarmAction_summary.action, StandardReportAlarmAction_summaryExcel.action, reportForm.action
- exportación: StandardReportAlarmAction_summaryExcel.action
- filtros(ids): alarmSummaryTable, begintime, endtime, inputtime, labelBegintime, labelEndtime, labelSelectVehicle, labelSelecttime, selectName, selecttime, sysuserLogDate
### StatisticalReports/forwardReverseTrackDetail.html
- menú: tongji>forwardReverse>forwardReverseTrackDetail (privi=-) «Detalle de la pista hacia adelante y hacia atrás» ?
- - · paginación: sí · charts: echarts
- js: forwardReverseTrackDetail.js
- columnas (10): Seleccionar[]; Indice[]; Placa[]; Color de Placa[]; Empresa[]; Tiempo[]; Estado[]; Kilometraje[]; Posicion Actual[]; Velocidad[]
- endpoints: /report/StandardReportLiChengAction_gpstrackExcel.action, /report/StandardReportLiChengAction_track.action, StandardReportLiChengAction_gpstrackExcel.action, StandardReportLiChengAction_track.action, reportForm.action
- exportación: StandardReportLiChengAction_gpstrackExcel.action
- filtros(ids): alarmDetailTable, begintime, endtime, labelBegintime, labelEndtime, labelSelectVehicle, labelSelecttime, labelTime, labelarmType, selName, selectName, selecttime, statusChart, sysuserLogDate, vehiIdnos, vehicleList
### StatisticalReports/g_sensor_Alarm_detail.html
- menú: tongji>gSensor>g_sensor-detail (privi=-) «Detalle de alarma del sensor G» ?rtype=2&objectType=1
- - · paginación: sí · charts: -
- js: g_sensor_Alarm_detail.js
- columnas (24): selection state[useType]; TODOS[]; Unidad Segundos[]; Todos[]; Indice[]; Placa[]; Empresa[]; Color de Placa[]; Tipo de Alarma[]; Fuente de Alarma[]; beginTime[]; Finalizo[]; Duracion de Alarma[]; Velocidad Inicial[]; Velocidad Final[]; Posicion Inicial[]; Posición final[]; Info de Alarma[]; Estado del informe[]; Estado[]; Usuario[]; Contenido[]; Método de procesamiento[]; Tiempo de Manejo[]
- endpoints: /report/StandardReportAlarmAction_detail.action, /report/StandardReportAlarmAction_detailExcelModel.action, StandardReportAlarmAction_detail.action, StandardReportAlarmAction_detailExcelModel.action
- exportación: StandardReportAlarmAction_detailExcelModel.action
- filtros(ids): alarmDetailTable, begintime, endtime, labelAlarmLength, labelBegintime, labelEndtime, labelSelectVehicle, labelSelecttime, labelarmType, selName, selectName, selecttime, sysuserLogDate, vehiIdnos, vehicleList
### StatisticalReports/g_sensor_Alarm_summary.html
- menú: tongji>gSensor>g_sensor-summary (privi=-) «Estadísticas de alarma del sensor G» ?rtype=2&objectType=1
- - · paginación: sí · charts: -
- js: g_sensor_Alarm_summary.js
- columnas (15): TODOS[]; Todos[]; Indice[]; Placa[]; Empresa[]; Color de Placa[]; Inicio[]; Finalizo[]; GSensor Start[]; GSensor Stop[]; Aceleración rápida[]; Desaceleración rápida[]; Giro cerrado[]; Alarma de vuelco de colisión[]; GSensor RollOver[]
- endpoints: /report/StandardReportAlarmAction_summary.action, /report/StandardReportAlarmAction_summaryExcel.action, StandardReportAlarmAction_summary.action, StandardReportAlarmAction_summaryExcel.action, reportForm.action
- exportación: StandardReportAlarmAction_summaryExcel.action
- filtros(ids): alarmSummaryTable, alarmType, begintime, endtime, inputtime, labelBegintime, labelEndtime, labelSelectVehicle, labelSelecttime, selectName, selecttime, sysuserLogDate
### StatisticalReports/gradeDesciption.html
- menú: safety>subiaoarmPortrait>subiao-gradeStandard (privi=-) «Calificación» ?
- - · paginación: n/d · charts: -
- js: gradeDesciption.js
- columnas (0): —
- etiquetas usadas (sin colModel; gráfica/layout propio): Calificación; Dimensionality; Equipo; Deducción de puntos por cada alarma durante 100 km; Pesos (puntuación total 100); Vigilancia; Conciencia; Stationarity; Concentración; Maniobrabilidad; EXP Excel; Guardar; Guardado Exitosamente!
- endpoints: /report/StandardReportAlarmSuBiao_getGradeStandard.action, /report/StandardReportAlarmSuBiao_saveGradeStandard.action, StandardReportAlarmSuBiao_getGradeStandard.action, StandardReportAlarmSuBiao_saveGradeStandard.action
- exportación: —
- filtros(ids): sysuserLogDate
### StatisticalReports/inspection_detail.html
- menú: (no en menú: detalle/popup/dispatch)
- CHINA? · paginación: sí · charts: -
- js: newSearchOption.js, inspection_detail.js
- columnas (21): TODOS[type]; Indice[index]; Placa[vehiIdno]; Nombre de Conductor[driver]; Empresa[companyName]; Color de Placa[plateType]; Tipo[armType]; beginTime[armTimeStart]; Finalizo[armTimeEnd]; Duracion de Alarma[timeLength]; position[startPosition]; Estado del informe[picId]; Estado[handleStatus]; Usuario[handleuser]; Contenido[handleContent]; Método de procesamiento[handleWay]; Tiempo de Manejo[handleTime]; TODOS[handleStatus]; TODOS[handleWay]; Por favor Elegir Usuario[]; Fotos[]
- endpoints: /report/StandardReportInspectionAction_detail.action, /report/StandardReportInspectionAction_detailExcel.action, StandardReportInspectionAction_detail.action, StandardReportInspectionAction_detailExcel.action, StandardReportMediaAction_reOffsetImg.action, newOption.action, reportForm.action, this.action
- exportación: StandardReportInspectionAction_detailExcel.action
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelSelectDriver, labelSelectVehicle, labelSelecttime, labelarmType, selectDriver, selectName, selecttime, sysuserLogDate
### StatisticalReports/intelligent_detection_shubiao.html
- menú: (no en menú: detalle/popup/dispatch)
- CHINA? · paginación: sí · charts: -
- js: intelligent_detection_shubiao.js
- columnas (35): TODOS[type]; TODOS[handleStatus]; TODOS[handleWay]; TODOS[status]; Todos[queryIdnos]; TODOS[reportStatus]; Unidad Segundos[alarmLength]; Indice[index]; Operador[operator]; Adjuntos Nº.[imgInfo]; Placa[vehiIdno]; Controlador[driverInfo]; Empresa[companyName]; Color de Placa[plateType]; Tipo de Alarma[armTypeStr]; Nivel de alarma[alramLeave]; Fuente de Alarma[alarmSource]; Inicio[armTimeStart]; Finalizo[armTimeEnd]; Duracion de Alarma[timeLength]; Altura inicial (m)[startGaodu]; Altura final (m)[endGaodu]; Iniciar latitud y longitud[startJingWei]; End Lat And Lon[endJingWei]; Posicion Inicial[startPosition]; Posición final[endPosition]; Velocidad Inicial[startSpeed]; Velocidad Final[endSpeed]; Info de Alarma[armInfoDesc]; Estado del informe[picId]; Estado[handleStatus]; Usuario[handleuser]; Contenido[handleContent]; Método de procesamiento[handleWay]; Tiempo de Manejo[handleTime]
- endpoints: /report/StandardReportAlarmSuBiao_detail.action, /report/StandardReportAlarmSuBiao_detailExcel.action, StandardReportAlarmSuBiao_detail.action, StandardReportAlarmSuBiao_detailExcel.action, reportForm.action
- exportación: StandardReportAlarmSuBiao_detailExcel.action
- filtros(ids): alarmDetailTable, begintime, endtime, labelAlarmStatus, labelBegintime, labelEndtime, labelSelectVel, labelSelecttime, labelStatus, labelVehicle, labelarmType, selectQuery, selectVehName, selecttime, sysuserLogDate
### StatisticalReports/io_detail.html
- menú: tongji>io>io-detail (privi=-) «IO Alarm Query RPT» ?rtype=2&objectType=1
- - · paginación: sí · charts: -
- js: io_detail.js
- columnas (23): selection state[useType]; TODOS[]; Todos[]; Indice[]; Placa[]; Empresa[]; Color de Placa[]; Tipo de Alarma[]; Fuente de Alarma[]; Inicio[]; Finalizo[]; Duracion de Alarma[]; Velocidad Inicial[]; Velocidad Final[]; Posicion Inicial[]; Posición final[]; Info de Alarma[]; Estado del informe[]; Estado[]; Usuario[]; Contenido[]; Método de procesamiento[]; Tiempo de Manejo[]
- endpoints: /report/StandardReportAlarmAction_detail.action, /report/StandardReportAlarmAction_detailExcelModel.action, StandardReportAlarmAction_detail.action, StandardReportAlarmAction_detailExcelModel.action
- exportación: StandardReportAlarmAction_detailExcelModel.action
- filtros(ids): alarmDetailTable, begintime, endtime, labelBegintime, labelEndtime, labelSelectVehicle, labelSelecttime, labelarmType, selName, selectName, selecttime, sysuserLogDate, vehiIdnos, vehicleList
### StatisticalReports/io_summary.html
- menú: tongji>io>io-summary (privi=-) «IO Alarm Statistics RPT» ?rtype=2&objectType=1
- - · paginación: sí · charts: -
- js: io_summary.js
- columnas (19): Todos[]; Indice[]; Placa[]; Empresa[]; Color de Placa[]; beginTime[]; Finalizo[]; IO_1[]; IO_2[]; IO_3[]; IO_4[]; IO_5[]; IO_6[]; IO_7[]; IO_8[]; IO_9[]; IO_10[]; IO_11[]; IO_12[]
- endpoints: /report/StandardReportAlarmAction_summary.action, /report/StandardReportAlarmAction_summaryExcel.action, StandardReportAlarmAction_summary.action, StandardReportAlarmAction_summaryExcel.action, reportForm.action
- exportación: StandardReportAlarmAction_summaryExcel.action
- filtros(ids): alarmSummaryTable, begintime, endtime, labelBegintime, labelEndtime, labelSelectVehicle, labelSelecttime, selName, selectName, selecttime, sysuserLogDate, vehiIdnos, vehicleList
### StatisticalReports/joint_control_online_rate_report.html
- menú: (no en menú: detalle/popup/dispatch)
- CHINA? · paginación: sí · charts: -
- js: joint_control_online_rate_report.js
- columnas (24): Todos[queryIdnos]; Indice[index]; Rango[range]; nombre del área administrativa[cn]; date[gpsDate]; Mes[monthDate]; Número de pasajeros que ingresan a la red[Number_of_passengers_entering_the_network]; Número de líneas de pasajeros[Number_of_passenger_lines]; Tarifa de transporte de pasajeros en línea[Passenger_transport_online_rate]; Número de coches fletados para turistas[Number_of_tourist_chartered_cars]; Número de autobuses turísticos charter en línea[Number_of_tour_charter_buses_on_line]; Tarifa de acceso a la red de viajes charter[Travel_charter_network_access_rate]; Número de mercancías peligrosas que entran en la red[Number_of_dangerous_goods_entering_the_network]; Mercancías peligrosas en línea[Dangerous_goods_online]; Tarifa en línea de mercancías peligrosas[Dangerous_goods__rate]; Número de carga en la red[Number_of_freight_into_the_network]; Carga en línea[Freight_online]; Tarifa de carga en línea[Freight_online_rate]; Otro acceso a la red[Total_other_transportation]; Otros números en línea[Other_online_numbers]; Otras tarifas en línea[Other_online_rates]; Acceso a la red[vehiEnterNetworkTotal]; online_vehicle_count[vehiOnlieNum]; Ingresos[report_login_rate]
- endpoints: /report/StandardAccessControlAction_exportNetworkedControl.action, /report/StandardAccessControlAction_standardAccessControl.action, StandardAccessControlAction_exportNetworkedControl.action, StandardAccessControlAction_standardAccessControl.action, reportForm.action
- exportación: StandardAccessControlAction_exportNetworkedControl.action
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelSelectVel, labelSelecttime, labelVehicle, selectQuery, selectVehName, selecttime, sysuserLogDate
### StatisticalReports/licheng_detail.html
- menú: tongji>licheng>licheng-dayMonth-detail (privi=-) «Millaje día / mes RPT» ?rtype=2&objectType=1
- - · paginación: sí · charts: -
- js: licheng_detail.js
- columnas (17): Diario[]; Todos[]; Indice[]; Operador[]; Placa[]; Color de Placa[]; Empresa[]; Flota[]; date[]; Kilometraje[]; Días de funcionamiento[]; beginTime[]; Kilometraje Inicial[]; Posicion Inicial[]; Finalizo[]; Kilometraje Final[]; Posición final[]
- endpoints: /report/StandardReportLiChengAction_detail.action, /report/StandardReportLiChengAction_detailExcel2.action, /report/StandardReportLiChengAction_getEditAuthority.action, StandardReportLiChengAction_detail.action, StandardReportLiChengAction_detailExcel2.action, StandardReportLiChengAction_getEditAuthority.action, reportForm.action
- exportación: StandardReportLiChengAction_detailExcel2.action
- filtros(ids): begintime, endtime, inputtime, labelBegintime, labelEndtime, labelSelectVehicle, labelSelecttime, labelType, selName, selectName, selecttime, sysuserLogDate, vehiIdnos, vehicleList
### StatisticalReports/licheng_driver_summary.html
- menú: (no en menú: detalle/popup/dispatch)
- - · paginación: sí · charts: -
- js: licheng_driver_summary.js
- columnas (10): Todos[vehiIdnos]; Indice[index]; driverNameLabel[driver]; Empresa[companyName]; Días de salida[clockCount]; Kilometraje[liCheng]; beginTime[startTime]; Posicion Inicial[startPosition]; Finalizo[endTime]; Posición final[endPosition]
- endpoints: /report/StandardReportLiChengAction_summary.action, /report/StandardReportLiChengAction_summaryExcelNew.action, StandardReportLiChengAction_summary.action, StandardReportLiChengAction_summaryExcelNew.action, reportForm.action
- exportación: StandardReportLiChengAction_summaryExcelNew.action
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelSelectDriver, labelSelecttime, selectName, selecttime, sysuserLogDate, vehicleList
### StatisticalReports/licheng_summary.html
- menú: wisdomCar>Operation_statistics>Mileage_summary_statistics (privi=-) «Mileage summary statistics» ?objectType=0&rtype=2&report_905=1
- - · paginación: sí · charts: -
- js: licheng_summary.js
- columnas (21): Todos[vehiIdnos]; Indice[index]; Placa[vehiIdno]; Controlador[driver]; Color de Placa[plateType]; Empresa[companyName]; Flota[fleetName]; Kilometraje[liCheng]; Heavy_vehicle_mileage[haveAway]; Empty_vehicle_mileage[nullAway]; Días de funcionamiento[operatingDays]; Consumo total (Litros)[youLiang]; Kilometraje[lichengLong]; beginTime[startTime]; Kilometraje Inicial[startLiCheng]; Posicion Inicial[startPosition]; Finalizo[endTime]; Kilometraje Final[endLiCheng]; Posición final[endPosition]; Número de vehículo[vehiCount]; Importar y modificar por lotes[]
- endpoints: /report/StandardReportLiChengAction_summary.action, /report/StandardReportLiChengAction_summaryExcelNew.action, StandardReportLiChengAction_summary.action, StandardReportLiChengAction_summaryExcelNew.action, reportForm.action
- exportación: StandardReportLiChengAction_summaryExcelNew.action
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelSelectVehicle, labelSelecttime, selectName, selecttime, sysuserLogDate, vehicleList
### StatisticalReports/loadException_detail.html
- menú: tongji>load>loadException-detail (privi=-) «Load change schedule» ?rtype=3&objectType=1
- - · paginación: sí · charts: -
- js: loadException_detail.js
- columnas (11): TODOS[]; Todos[]; Indice[]; Placa[]; Empresa[]; Color de Placa[]; Tiempo[]; report_load_change[]; pre_alarm_load[]; Kilometraje[]; Posicion Actual[]
- endpoints: /report/StandardReportOilAction_detailExcel.action, /report/StandardReportOilAction_exceptionDetail.action, StandardReportOilAction_detailExcel.action, StandardReportOilAction_exceptionDetail.action, reportForm.action
- exportación: StandardReportOilAction_detailExcel.action
- filtros(ids): begintime, endtime, labeOilType, labelBegintime, labelEndtime, labelSelectVehicle, labelSelecttime, selName, selectName, selecttime, sysuserLogDate, vehiIdnos, vehicleList
### StatisticalReports/loadTrack_detail.html
- menú: tongji>load>loadTrack-detail (privi=-) «Dynamic Load Track Detail» ?rtype=3&objectType=1
- - · paginación: sí · charts: -
- js: loadTrack_detail.js
- columnas (9): Seleccionar[]; Indice[]; Placa[]; Color de Placa[]; Empresa[]; Tiempo[]; report_loadCurrent[]; Kilometraje[]; Posicion Actual[]
- endpoints: /report/StandardReportOilAction_gpstrackExcel.action, /report/StandardReportOilAction_trackDetail.action, StandardReportOilAction_gpstrackExcel.action, StandardReportOilAction_trackDetail.action, reportForm.action
- exportación: StandardReportOilAction_gpstrackExcel.action
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelSelectVehicle, labelSelecttime, selName, selectName, selecttime, sysuserLogDate, vehiIdnos, vehicleList
### StatisticalReports/loginRate.html
- menú: (no en menú: detalle/popup/dispatch)
- - · paginación: sí · charts: -
- js: loginRate.js
- columnas (10): Indice[index]; Placa[vehiIDNO]; Nombre[vehiName]; Nombre de Empresa[companyName]; Color de Placa[plateType]; date[gpsDate]; Tiempo en línea[loginLength]; Ingresos[loginRate]; Recuento en línea[onlineStatus]; Kilometraje[liCheng]
- endpoints: /report/StandardReportLoginAction_loginRateExcel.action, /report/StandardReportLoginAction_loginSummary.action, StandardReportLoginAction_loginRateExcel.action, StandardReportLoginAction_loginSummary.action, reportForm.action
- exportación: StandardReportLoginAction_loginRateExcel.action
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelSelectVel, labelSelecttime, labelVehicle, selectQuery, selectVehName, selecttime, sysuserLogDate
### StatisticalReports/loginRateSummary.html
- menú: tongji>login>loginRate_summary (privi=-) «Tabla resumen de tarifas en línea» ?rtype=2&objectType=1
- - · paginación: sí · charts: -
- js: loginRateSummary.js
- columnas (7): Indice[index]; Placa[vehiIDNO]; Nombre[vehiName]; Color de Placa[plateType]; Empresa[companyName]; Total de días en línea[loginDays]; Ingresos[loginRates]
- endpoints: /report/StandardLoginRateSummaryAcction_loginRateExcel.action, /report/StandardLoginRateSummaryAcction_summary.action, StandardLoginRateSummaryAcction_loginRateExcel.action, StandardLoginRateSummaryAcction_summary.action, reportForm.action
- exportación: StandardLoginRateSummaryAcction_loginRateExcel.action
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelSelectVel, labelSelecttime, labelVehicle, selectQuery, selectVehName, selecttime, sysuserLogDate
### StatisticalReports/loginStatisticsSwitch.html
- menú: tongji>login>login_report_Statistics (privi=-) «Informe estadístico» ?rtype=2&objectType=1
- - · paginación: n/d · charts: -
- js: -
- columnas (0): —
- endpoints: —
- exportación: —
- filtros(ids): —
### StatisticalReports/login_Statistics.html
- menú: (no en menú: detalle/popup/dispatch)
- - · paginación: sí · charts: -
- js: login_Statistics.js
- columnas (9): Diario[]; Indice[]; Nombre[]; Empresa[]; Color de Placa[]; Tiempo en línea[]; Total de días en línea[]; Ingresos[]; Kilometraje[]
- endpoints: /report/StandardLoginStatisticsAction_summary.action, /report/StandardLoginStatisticsAction_summaryExcelRemix.action, StandardLoginStatisticsAction_summary.action, StandardLoginStatisticsAction_summaryExcelRemix.action, reportForm.action
- exportación: StandardLoginStatisticsAction_summaryExcelRemix.action
- filtros(ids): begintime, endtime, inputtime, labelBegintime, labelEndtime, labelSelectVehicle, labelSelectVel, labelSelecttime, labelType, labelVehicle, selName, selectDevice, selectMonth, selectName, selectVehName, selecttime, sysuserLogDate, vehiIdnos, vehicleList
### StatisticalReports/login_detail.html
- menú: tongji>login>login-detail (privi=-) «Detalle» ?rtype=2&objectType=1
- - · paginación: sí · charts: -
- js: login_detail.js
- columnas (10): TODOS[]; Seleccionar[]; Indice[]; Nombre[]; device_idno[]; Empresa[]; Color de Placa[]; En Linea[]; Desconectado[]; Direccion de Red[]
- endpoints: /report/StandardReportLoginAction_detail.action, /report/StandardReportLoginAction_loginDetailExcel.action, StandardReportLoginAction_detail.action, StandardReportLoginAction_detailExcel.action, StandardReportLoginAction_loginDetailExcel.action, reportForm.action
- exportación: StandardReportLoginAction_detailExcel.action, StandardReportLoginAction_loginDetailExcel.action
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelSelectVehicle, labelSelectVel, labelSelecttime, labelVehicle, selName, selectDevice, selectName, selectVehName, selecttime, sysuserLogDate, vehiIdnos, vehicleList
### StatisticalReports/login_summary.html
- menú: tongji>login>login-summary (privi=-) «Resumen» ?rtype=2&objectType=1
- - · paginación: sí · charts: -
- js: login_summary.js
- columnas (9): Seleccionar[]; Indice[]; Nombre[]; Empresa[]; Color de Placa[]; beginTime[]; Finalizo[]; Total EL[]; Total FL[]
- endpoints: /report/StandardReportLoginAction_summary.action, /report/StandardReportLoginAction_summaryExcel.action, StandardReportLoginAction_summary.action, StandardReportLoginAction_summaryExcel.action, reportForm.action
- exportación: StandardReportLoginAction_summaryExcel.action
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelSelectVehicle, labelSelectVel, labelSelecttime, labelVehicle, selName, selectDevice, selectName, selectVehName, selecttime, sysuserLogDate, vehiIdnos, vehicleList
### StatisticalReports/message_post_info_detail.html
- menú: (no en menú: detalle/popup/dispatch)
- - · paginación: sí · charts: -
- js: message_post_info_detail.js
- columnas (14): TODOS[type]; TODOS[handleStatus]; Todos[userId]; Indice[index]; Message_Company[companyName]; the_operator_to_which_the_enterprise_belongs[operatorName]; vehicleOperatingLicense[companyNumber]; Message_Name[userName]; Message_account[userAccount]; Message_time[infoTime]; haiju_message_type[checkTypeStr]; haiju_message_content[question]; Estado de respuesta[replyStatusStr]; Tiempo de respuesta[replyTime]
- endpoints: —
- exportación: —
- filtros(ids): alarmDetailTable, begintime, endtime, labelBegintime, labelEndtime, labelSelecttime, labelarmType, selectDevice, selecttime, sysuserLogDate
### StatisticalReports/message_post_info_summary.html
- menú: (no en menú: detalle/popup/dispatch)
- - · paginación: sí · charts: -
- js: message_post_info_summary.js
- columnas (11): Todos[userId]; Indice[index]; Message_Company[companyName]; the_operator_to_which_the_enterprise_belongs[operatorName]; vehicleOperatingLicense[companyNumber]; Total_number_of_messages[checkTotalNum]; Sin respuesta[unansweredNum]; Respuesta normal[normalAnsweredNum]; Tiempo de respuesta agotado[answeredTimeoutNum]; Horas extras sin respuesta[unansweredTimeoutNum]; Tasa de respuesta[rate]
- endpoints: —
- exportación: —
- filtros(ids): alarmDetailTable, begintime, endtime, labelBegintime, labelEndtime, labelSelecttime, selectDevice, selecttime, sysuserLogDate
### StatisticalReports/muckTruckReport/field_unearthed_volume_report.html
- menú: dirtTruck>dirtTruckTrips>field_unearthed_volume_report (privi=-) «Field Unearthed Volume RPT» ?
- CHINA? · paginación: n/d · charts: echarts
- js: field_unearthed_volume_report.js
- columnas (18): Indice[index]; Campo de consumidor[filedName]; filed_weight[weight]; Placa[vn]; Empresa[cn]; Tipo de Vehiculo[vehicleType]; Color de Placa[plateColor]; muck_loading_time[btimeStr]; Nombre del sitio[siteName]; muck_unloading_time[etimeStr]; Nombre del sitio de consumo[filedName]; Peso (toneladas)[weight]; Consumidor de tiempo[length]; Distancia de transporte (km)[mile]; Consulta[]; EXPORTAR[]; Todos[]; Elegir campo de consumidor[]
- endpoints: —
- exportación: —
- filtros(ids): —
### StatisticalReports/muckTruckReport/site_unearthed_volume_report.html
- menú: dirtTruck>dirtTruckTrips>site_unearthed_volume_report (privi=-) «Site Unearthed Volume RPT» ?
- CHINA? · paginación: n/d · charts: echarts
- js: site_unearthed_volume_report.js
- columnas (18): Indice[index]; Sitio de construcción[siteName]; site_weight[weight]; Placa[vn]; Empresa[cn]; Tipo de Vehiculo[vehicleType]; Color de Placa[plateColor]; muck_loading_time[btimeStr]; Nombre del sitio[siteName]; muck_unloading_time[etimeStr]; Nombre del sitio de consumo[filedName]; Peso (toneladas)[weight]; Consumidor de tiempo[length]; Distancia de transporte (km)[mile]; Consulta[]; EXPORTAR[]; Todos[]; Elegir sitio[]
- endpoints: —
- exportación: —
- filtros(ids): —
### StatisticalReports/muck_alarm_detail.html
- menú: dirtTruck>dirtTruckViolation>muck-truck-alarm-detail (privi=-) «Detalle de alarma» ?rtype=2&objectType=1
- CHINA? · paginación: sí · charts: -
- js: muck_alarm_detail.js
- columnas (28): TODOS[]; Manejo de Lote[]; Unidad Segundos[]; Porcentaje[]; Indice[]; Operador[]; Nombre[]; Placa[]; Empresa[]; Color de Placa[]; Contactos[]; Telefono[]; Tipo de Alarma[]; Fuente de Alarma[]; beginTime[]; Finalizo[]; Duracion de Alarma[]; Velocidad Inicial[]; Velocidad Final[]; Posicion Inicial[]; Posición final[]; Info de Alarma[]; Estado del informe[]; Estado[]; Usuario[]; Contenido[]; Método de procesamiento[]; Tiempo de Manejo[]
- endpoints: /report/StandardReportAlarmAction_detail.action, /report/StandardReportAlarmAction_detailExcelModel.action, /report/StandardReportAlarmAction_rocessingReport.action, StandardPositionAction_saveAlarmHandle.action, StandardReportAlarmAction_detail.action, StandardReportAlarmAction_detailExcelModel.action, StandardReportAlarmAction_rocessingReport.action
- exportación: StandardReportAlarmAction_detailExcelModel.action
- filtros(ids): alarmDetailTable, alarmTypeTree, begintime, endtime, labelAlarmLength, labelAlarmStatus, labelBegintime, labelEndtime, labelSelectVel, labelSelecttime, labelStatus, labelVehicle, labelarmType, selectDevice, selectVehName, selecttime, sysuserLogDate, type
### StatisticalReports/muck_certificate_record.html
- menú: dirtTruck>dirtTruckOperation>report-certificate-record (privi=-) «Certificado emitido / Eliminar registro» ?rtype=2&objectType=1
- CHINA? · paginación: sí · charts: -
- js: muck_certificate_record.js
- columnas (24): Certificado de permiso de transporte[]; TODOS[]; Todos[]; Indice[]; Placa[]; device_idno[]; Empresa[]; Tipo[]; Estado[]; Hora de emisión[]; Eliminar hora[]; Contenido[]; Nombre del sitio[]; Nombre del área de descarga[]; Ruta Desc[]; Aprobación Nº.[]; Nombre del proyecto[]; Transporte CO.[]; Operator License Number[]; Vehículo Nº.[]; Unidad de construcción[]; Campo de consumidor[]; Certificado de emisión Nº.[]; Ruta de transporte[]
- endpoints: CertificateController_certificateDetail.action, CertificateController_exportExcel.action, reportForm.action
- exportación: —
- filtros(ids): alarmDetailTable, begintime, endtime, labelBegintime, labelEndtime, labelSelectVehicle, labelSelecttime, labelarmType, selName, selectName, selecttime, sysuserLogDate, vehiIdnos, vehicleList
### StatisticalReports/muck_cover_detail.html
- menú: dirtTruck>dirtTruckViolation>muck-truck-cover-detail (privi=-) «Detalle de apertura ilegal del área» ?rtype=2&objectType=1
- CHINA? · paginación: sí · charts: -
- js: muck_cover_detail.js
- columnas (23): selection state[useType]; TODOS[]; Todos[]; Indice[]; Placa[]; Empresa[]; Color de Placa[]; Tipo de Alarma[]; Fuente de Alarma[]; beginTime[]; Finalizo[]; Duracion de Alarma[]; Velocidad Inicial[]; Velocidad Final[]; Posicion Inicial[]; Posición final[]; Info de Alarma[]; Estado del informe[]; Estado[]; Usuario[]; Contenido[]; Método de procesamiento[]; Tiempo de Manejo[]
- endpoints: StandardReportMuckAction_detail.action, StandardReportMuckAction_detailExcel.action, reportForm.action
- exportación: StandardReportMuckAction_detailExcel.action
- filtros(ids): alarmDetailTable, begintime, endtime, labelBegintime, labelEndtime, labelSelectVehicle, labelSelecttime, labelarmType, selName, selectName, selecttime, sysuserLogDate, vehiIdnos, vehicleList
### StatisticalReports/muck_cover_summary.html
- menú: dirtTruck>dirtTruckViolation>muck-truck-cover-summary (privi=-) «Resumen de apertura ilegal del área» ?rtype=2&objectType=1
- CHINA? · paginación: sí · charts: -
- js: muck_cover_summary.js
- columnas (8): Todos[]; Indice[]; Placa[]; Empresa[]; Color de Placa[]; Inicio[]; Finalizo[]; Área de apertura ilegal (plataforma)[]
- endpoints: /report/StandardReportMuckAction_summary.action, /report/StandardReportMuckAction_summaryExcel.action, StandardReportMuckAction_summary.action, StandardReportMuckAction_summaryExcel.action, reportForm.action
- exportación: StandardReportMuckAction_summaryExcel.action
- filtros(ids): alarmSummaryTable, begintime, endtime, labelBegintime, labelEndtime, labelSelectVehicle, labelSelecttime, selName, selectName, selecttime, sysuserLogDate, vehiIdnos, vehicleList
### StatisticalReports/muck_lift_detail.html
- menú: dirtTruck>dirtTruckViolation>muck-truck-lift-detail (privi=-) «Detalle de levantamiento ilegal regional» ?rtype=2&objectType=1
- CHINA? · paginación: sí · charts: -
- js: muck_lift_detail.js
- columnas (23): selection state[useType]; TODOS[]; Todos[]; Indice[]; Placa[]; Empresa[]; Color de Placa[]; Tipo de Alarma[]; Fuente de Alarma[]; Inicio[]; Finalizo[]; Duracion de Alarma[]; Velocidad Inicial[]; Velocidad Final[]; Posicion Inicial[]; Posición final[]; Info de Alarma[]; Estado del informe[]; Estado[]; Usuario[]; Contenido[]; Método de procesamiento[]; Tiempo de Manejo[]
- endpoints: StandardReportMuckAction_detail.action, StandardReportMuckAction_detailExcel.action, reportForm.action
- exportación: StandardReportMuckAction_detailExcel.action
- filtros(ids): alarmDetailTable, begintime, endtime, labelBegintime, labelEndtime, labelSelectVehicle, labelSelecttime, labelarmType, selName, selectName, selecttime, sysuserLogDate, vehiIdnos, vehicleList
### StatisticalReports/muck_lift_summary.html
- menú: dirtTruck>dirtTruckViolation>muck-truck-lift-summary (privi=-) «Resumen regional de levantamiento ilegal» ?rtype=2&objectType=1
- CHINA? · paginación: sí · charts: -
- js: muck_lift_summary.js
- columnas (8): Todos[]; Indice[]; Placa[]; Empresa[]; Color de Placa[]; beginTime[]; Finalizo[]; Levantamiento ilegal regional (plataforma)[]
- endpoints: /report/StandardReportMuckAction_summary.action, /report/StandardReportMuckAction_summaryExcel.action, StandardReportMuckAction_summary.action, StandardReportMuckAction_summaryExcel.action, reportForm.action
- exportación: StandardReportMuckAction_summaryExcel.action
- filtros(ids): alarmSummaryTable, begintime, endtime, labelBegintime, labelEndtime, labelSelectVehicle, labelSelecttime, selName, selectName, selecttime, sysuserLogDate, vehiIdnos, vehicleList
### StatisticalReports/muck_overload_detail.html
- menú: dirtTruck>dirtTruckViolation>muck-truck-overload-detail (privi=-) «Detalle de alarma de sobrecarga de carga» ?rtype=2&objectType=1
- CHINA? · paginación: sí · charts: -
- js: muck_overload_detail.js
- columnas (23): selection state[useType]; TODOS[]; Todos[]; Indice[]; Placa[]; Empresa[]; Color de Placa[]; Tipo de Alarma[]; Fuente de Alarma[]; beginTime[]; Finalizo[]; Duracion de Alarma[]; Velocidad Inicial[]; Velocidad Final[]; Posicion Inicial[]; Posición final[]; Info de Alarma[]; Estado del informe[]; Estado[]; Usuario[]; Contenido[]; Método de procesamiento[]; Tiempo de Manejo[]
- endpoints: StandardReportMuckAction_detail.action, StandardReportMuckAction_detailExcel.action, reportForm.action
- exportación: StandardReportMuckAction_detailExcel.action
- filtros(ids): alarmDetailTable, begintime, endtime, labelBegintime, labelEndtime, labelSelectVehicle, labelSelecttime, labelarmType, selName, selectName, selecttime, sysuserLogDate, vehiIdnos, vehicleList
### StatisticalReports/muck_overload_summary.html
- menú: dirtTruck>dirtTruckViolation>muck-truck-overload-summary (privi=-) «Resumen de alarma de sobrecarga de carga» ?rtype=2&objectType=1
- CHINA? · paginación: sí · charts: -
- js: muck_overload_summary.js
- columnas (8): Todos[]; Indice[]; Placa[]; Empresa[]; Color de Placa[]; Inicio[]; Finalizo[]; Sobrecarga de carga (plataforma)[]
- endpoints: StandardReportMuckAction_summary.action, StandardReportMuckAction_summaryExcel.action, reportForm.action
- exportación: StandardReportMuckAction_summaryExcel.action
- filtros(ids): alarmSummaryTable, begintime, endtime, labelBegintime, labelEndtime, labelSelectVehicle, labelSelecttime, selName, selectName, selecttime, sysuserLogDate, vehiIdnos, vehicleList
### StatisticalReports/muck_track.html
- menú: dirtTruck>dirtTruckOperation>muck-truck-track (privi=-) «Detalle del estado operativo» ?rtype=3&objectType=1
- CHINA? · paginación: sí · charts: -
- js: muck_track.js
- columnas (15): Seleccionar[]; Indice[]; Placa[]; Color de Placa[]; Empresa[]; Tiempo[]; Combustible[]; Kilometraje[]; Posicion Actual[]; Peso (toneladas)[]; muck_lift_lay_flat[]; Abrir / Cerrar[]; Porcentaje de carga[]; Sobrecarga[]; Velocidad[]
- endpoints: StandardReportMuckAction_gpstrackExcel.action, StandardReportMuckAction_trackDetail.action, reportForm.action
- exportación: StandardReportMuckAction_gpstrackExcel.action
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelSelectVehicle, labelSelecttime, selName, selectName, selecttime, sysuserLogDate, vehiIdnos, vehicleList
### StatisticalReports/navigation_search.html
- menú: (no en menú: detalle/popup/dispatch)
- - · paginación: n/d · charts: echarts
- js: navigation_search.js
- columnas (0): —
- endpoints: StandardLoginAction_editCollect.action
- exportación: —
- filtros(ids): —
### StatisticalReports/network_access_rate.html
- menú: (no en menú: detalle/popup/dispatch)
- CHINA? · paginación: sí · charts: -
- js: network_access_rate.js
- columnas (24): Todos[queryIdnos]; Indice[index]; Rango[range]; nombre del área administrativa[cn]; date[gpsDate]; Mes[monthDate]; Número total de políticas de transporte de pasajeros[Total_number_of_passenger_transport_policies]; Número de pasajeros que ingresan a la red[Number_of_passengers_entering_the_network]; Tasa de acceso de pasajeros[Passenger_access_rate]; Número total de vehículos fletados por turismo[Total_tourism_chartered_vehicles]; Número de coches fletados para turistas[Number_of_tourist_chartered_cars]; Tarifa de acceso a la red de viajes charter[Travel_charter_network_access_rate]; Número total de políticas de transporte de mercancías peligrosas[Total_number_of_dangerous_goods_transportation_policies]; Número de mercancías peligrosas que entran en la red[Number_of_dangerous_goods_entering_the_network]; Tasa de acceso a mercancías peligrosas[Dangerous_goods_access_rate]; Transporte de carga total[Total_freight_transportation]; Número de carga en la red[Number_of_freight_into_the_network]; Tarifa de acceso de carga[Freight_access_rate]; Total de otros transportes[Total_other_transportation]; Otro acceso a la red[Other_network_access]; Otras tarifas de acceso[Other_access_rates]; Política de transporte total[vehiTotal]; Acceso a la red[vehiEnterNetworkTotal]; Tasa de acceso a la red[Network_access_rate]
- endpoints: /report/StandardAccessControlAction_exportNetworkedControl.action, /report/StandardAccessControlAction_standardAccessControl.action, StandardAccessControlAction_exportNetworkedControl.action, StandardAccessControlAction_standardAccessControl.action, reportForm.action
- exportación: StandardAccessControlAction_exportNetworkedControl.action
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelSelectVel, labelSelecttime, labelVehicle, selectQuery, selectVehName, selecttime, sysuserLogDate
### StatisticalReports/network_not_speeding_table.html
- menú: (no en menú: detalle/popup/dispatch)
- CHINA? · paginación: sí · charts: -
- js: network_not_speeding_table.js
- columnas (24): Todos[queryIdnos]; Indice[index]; Rango[range]; nombre del área administrativa[cn]; date[gpsDate]; Mes[monthDate]; Número de vehículos de pasajeros que ingresan a la red[Number_of_passenger_vehicles_entering_the_network]; Número de vehículos de pasajeros sin exceso de velocidad[Number_of_passenger_vehicles_without_speeding]; Tasa de tráfico de pasajeros de vehículos sin exceso de velocidad[Passenger_traffic_rate_of_non_speeding_vehicles]; Número de vehículos turísticos fletados conectados a la red[Number_of_tourist_chartered_vehicles_connected_to_the_network]; Número de vehículos sin exceso de velocidad[Number_of_non_speeding_vehicles]; Tasa de vehículos fletados para turistas sin exceso de velocidad[Rate_of_non_speeding_tourist_chartered_vehicles]; Número de vehículos con mercancías peligrosas que ingresan a la red[Number_of_vehicles_with_dangerous_goods_entering_the_network]; Número de mercancías peligrosas sin vehículos a alta velocidad[Number_of_dangerous_goods_not_speeding_vehicles]; Mercancías peligrosas que no superan la velocidad del vehículo[Dangerous_goods_not_speeding_vehicle_rate]; Número de vehículos de carga que ingresan a la red[Number_of_freight_vehicles_entering_the_network]; Número de vehículos de carga sin exceso de velocidad[Number_of_freight_vehicles_not_speeding]; Tarifa de flete de vehículos que no aceleran[Freight_rate_of_not_speeding_vehicles]; Número de otros vehículos conectados[Number_of_other_connected_vehicles]; Otros vehículos que no aceleran[Other_not_speeding_vehicles]; Tasa de otros vehículos que no aceleran[Rate_of_other_not_speeding_vehicles]; Número de vehículos que ingresan a la red[vehiEnterNetworkTotal]; Número de vehículos sin exceso de velocidad[totalNotOverSpeed]; Velocidad de vehículo sin exceso de velocidad[Not_speeding_vehicle_rate]
- endpoints: /report/StandardAccessControlAction_exportNetworkedControl.action, /report/StandardAccessControlAction_standardAccessControl.action, StandardAccessControlAction_exportNetworkedControl.action, StandardAccessControlAction_standardAccessControl.action, reportForm.action
- exportación: StandardAccessControlAction_exportNetworkedControl.action
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelSelectVel, labelSelecttime, labelVehicle, selectQuery, selectVehName, selecttime, sysuserLogDate
### StatisticalReports/network_track_integrity_rate_report.html
- menú: (no en menú: detalle/popup/dispatch)
- CHINA? · paginación: sí · charts: -
- js: network_track_integrity_rate_report.js
- columnas (24): Todos[queryIdnos]; Indice[index]; Rango[range]; nombre del área administrativa[cn]; date[gpsDate]; Mes[monthDate]; Millaje total del pasajero[Total_Passenger_Mileage]; Millaje total de pasajeros[Full_Passenger_Mileage]; Completitud de la trayectoria del pasajero[Passenger_Trajectory_Completeness]; Kilometraje total del autobús chárter turístico[Total_mileage_of_tour_charter_bus]; Campo de prácticas completo de Tour Charter[Tour_Charter_Full_Driving_Range]; Completitud de la ruta de alquiler de viajes[Tour_Charter_Track_Completeness]; Kilometraje total de mercancías peligrosas[Total_dangerous_goods_mileage]; Gama completa de mercancías peligrosas[Full_mileage_for_dangerous_goods]; Completitud de la pista de mercancías peligrosas[Hazardous_Goods_Track_Completeness]; Kilometraje total de flete[Total_freight_mileage]; Kilometraje de conducción completo de carga[Freight_Full_Driving_Mileage]; Completitud de la vía de carga[Freight_Track_Completeness]; Otro kilometraje total de conducción[Other_total__mileage]; Otras millas de recorrido completo[Other_Full_Drive_Miles]; Integridad de otras pistas[Other_Track_Integrity]; Kilometraje[trackGpsLiCheng]; Kilometraje completo[trackConLiCheng]; Tasa de integridad de la trayectoria[Track_Completeness]
- endpoints: /report/StandardAccessControlAction_exportNetworkedControl.action, /report/StandardAccessControlAction_standardAccessControl.action, StandardAccessControlAction_exportNetworkedControl.action, StandardAccessControlAction_standardAccessControl.action, reportForm.action
- exportación: StandardAccessControlAction_exportNetworkedControl.action
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelSelectVel, labelSelecttime, labelVehicle, selectQuery, selectVehName, selecttime, sysuserLogDate
### StatisticalReports/noAttachmentAlarmDetail/noAttachmentAlarmDetail.html
- menú: safety>subiaoarmSummary>Unreported_attachment_alarm (privi=-) «Unreported attachment alarm analysis» ?
- - · paginación: sí · charts: -
- js: noAttachmentAlarmDetail.js
- columnas (28): Todos[queryIdnos]; Indice[index]; Operador[operator]; Adjuntos Nº.[imgInfo]; Placa[vehiIdno]; Controlador[driverInfo]; Empresa[companyName]; Color de Placa[plateType]; Tipo de Alarma[armTypeStr]; Nivel de alarma[alramLeave]; Fuente de Alarma[alarmSource]; beginTime[armTimeStart]; Finalizo[armTimeEnd]; Duracion de Alarma[timeLength]; Velocidad Inicial[startSpeed]; Velocidad Final[endSpeed]; Iniciar latitud y longitud[startJingWei]; End Lat And Lon[endJingWei]; Posicion Inicial[startPosition]; Posición final[endPosition]; Info de Alarma[armInfoDesc]; Id[vehiId]; Tipo de Alarma[armType]; Id[isGenerateTicket]; Id[startJingDu]; Id[startWeiDu]; Id[endJingDu]; Id[endWeiDu]
- endpoints: StandardLoginAction_getGateStoServer.action, StandardReportAlarmSuBiao_detail.action, StandardReportAlarmSuBiao_detailExcel2.action, StandardReportTicketHandleAction_judgmentTicketExist.action, reportForm.action
- exportación: StandardReportAlarmSuBiao_detailExcel2.action
- filtros(ids): alarmDetailTable, alarmTypeTree, begintime, endtime, labelBegintime, labelEndtime, labelSelectVel, labelSelecttime, labelVehicle, labelarmType, selectQuery, selectVehName, selecttime, sysuserLogDate
### StatisticalReports/offline_detail.html
- menú: tongji>pos_analy>offline-detail (privi=-) «RPT detallado del vehículo sin conexión» ?rtype=2&objectType=1
- - · paginación: sí · charts: -
- js: newSearchOption.js, offline_detail.js
- columnas (9): TODOS[type]; Por favor Elegir Usuario[]; Indice[]; Placa[]; Empresa[]; Color de Placa[]; Tiempo sin conexión[]; Tiempo Fuera de Linea[]; Posicion Fuera de Linea[]
- endpoints: /report/StandardReportOfflineAction_detail.action, /report/StandardReportOfflineAction_detailExcel.action, StandardReportMediaAction_reOffsetImg.action, StandardReportOfflineAction_detail.action, StandardReportOfflineAction_detailExcel.action, newOption.action, reportForm.action, this.action
- exportación: StandardReportOfflineAction_detailExcel.action
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelSelectVehicle, labelSelecttime, selectName, selecttime, sysuserLogDate
### StatisticalReports/oilException_detail.html
- menú: tongji>oil>oilException-detail (privi=-) «Combustible Abnormal» ?rtype=3&objectType=1
- - · paginación: sí · charts: -
- js: oilException_detail.js
- columnas (16): id[guid]; eTimeStr[eTimeStr]; TODOS[]; Todos[]; Indice[]; Operador[]; Placa[]; Empresa[]; Color de Placa[]; Tiempo[]; Cambio de Combustible[]; Cambio del tanque de aceite principal[]; Cambio de aceite del tanque auxiliar[]; Kilometraje[]; Posicion Actual[]; Edición por lotes[]
- endpoints: /report/StandardReportOilAction_detailExcel.action, /report/StandardReportOilAction_exceptionDetail.action, StandardReportOilAction_detailExcel.action, StandardReportOilAction_exceptionDetail.action, reportForm.action
- exportación: StandardReportOilAction_detailExcel.action
- filtros(ids): begintime, endtime, labeOilType, labelBegintime, labelEndtime, labelSelectVehicle, labelSelecttime, selName, selectName, selecttime, sysuserLogDate, vehiIdnos, vehicleList
### StatisticalReports/oilFuelDetail-page.html
- menú: tongji>oil>oilTrack-dayMonth-detail (privi=-) «Combustible diario / mensual RPT» ?rtype=2&objectType=1
- - · paginación: sí · charts: -
- js: oilFuel_detail.js
- columnas (17): id[vid]; Indice[]; Operador[]; Placa[]; Color de Placa[]; Empresa[]; date[]; Kilometraje[]; Consumo de combustible[]; Número de exceso de velocidad[]; Número de estacionamiento de horas extras[]; Cantidad de combustible[]; Fuga de aceite[]; Consumo de combustible de 100 KM[]; Diario[]; Todos[]; Edición por lotes[]
- endpoints: /report/StandardReportOilAction_queryOildayMonth.action, /report/StandardReportOilAction_queryOildayMonthExcel.action, StandardReportOilAction_queryOildayMonth.action, StandardReportOilAction_queryOildayMonthExcel.action, reportForm.action
- exportación: StandardReportOilAction_queryOildayMonthExcel.action
- filtros(ids): begintime, endtime, inputtime, labelBegintime, labelEndtime, labelSelectVehicle, labelSelecttime, labelType, selName, selectName, selecttime, setdatetext1, sysuserLogDate, vehiIdnos, vehicleList
### StatisticalReports/oilTrackCurve-page.html
- menú: tongji>oil>oilTrack-curve (privi=-) «Curva de consumo de combustible RPT» ?rtype=3&objectType=1
- - · paginación: sí · charts: Chart.js,echarts
- js: oilTrackCurve.js
- columnas (13): 20L[oil]; Seleccionar[]; Indice[]; Placa[]; Color de Placa[]; Empresa[]; Tiempo[]; Aceite total[]; Main Tank[]; Tanque auxiliar[]; Kilometraje[]; Velocidad[]; Posicion Actual[]
- endpoints: /report/StandardReportOilAction_gpstrackExcel.action, /report/StandardReportOilAction_trackDetail.action, StandardReportOilAction_gpstrackExcel.action, StandardReportOilAction_trackDetail.action, reportForm.action
- exportación: StandardReportOilAction_gpstrackExcel.action
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelSelectVehicle, labelSelecttime, selectName, selecttime, sysuserLogDate, vehicleList
### StatisticalReports/oilTrack_detail.html
- menú: tongji>oil>oilTrack-detail (privi=-) «Detalle de Combustible» ?rtype=3&objectType=1
- - · paginación: sí · charts: -
- js: oilTrack_detail.js
- columnas (9): Seleccionar[]; Indice[]; Placa[]; Color de Placa[]; Empresa[]; Tiempo[]; Combustible[]; Kilometraje[]; Posicion Actual[]
- endpoints: /report/StandardReportOilAction_gpstrackExcel.action, /report/StandardReportOilAction_trackDetail.action, StandardReportOilAction_gpstrackExcel.action, StandardReportOilAction_trackDetail.action, reportForm.action
- exportación: StandardReportOilAction_gpstrackExcel.action
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelSelectVehicle, labelSelecttime, selName, selectName, selecttime, sysuserLogDate, vehiIdnos, vehicleList
### StatisticalReports/oil_summary.html
- menú: tongji>oil>oil-summary (privi=-) «Resumen de Combustible» ?rtype=3&objectType=1
- - · paginación: sí · charts: -
- js: oil_summary.js
- columnas (15): Todos[]; Indice[]; Nombre de Conductor[]; Placa[]; Empresa[]; Color de Placa[]; beginTime[]; Finalizo[]; Hora de inicio del aceite (litros)[]; Fin de la cantidad de petróleo (litros)[]; Kilometraje total (KM)[]; Consumo total (Litros)[]; Cantidad de combustible (Litros)[]; 100 KM Consumo de combustible (Litros)[]; Duración[]
- endpoints: /report/StandardReportOilAction_summary.action, /report/StandardReportOilAction_summaryExcel.action, StandardReportOilAction_summary.action, StandardReportOilAction_summaryExcel.action, reportForm.action
- exportación: StandardReportOilAction_summaryExcel.action
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelSelectVehicle, labelSelecttime, selName, selectName, selecttime, sysuserLogDate, vehiIdnos, vehicleList
### StatisticalReports/online_data_pass_rate_report.html
- menú: (no en menú: detalle/popup/dispatch)
- CHINA? · paginación: sí · charts: -
- js: online_data_pass_rate_report.js
- columnas (24): Todos[queryIdnos]; Indice[index]; Rango[range]; nombre del área administrativa[cn]; date[gpsDate]; Mes[monthDate]; Número total de barras de datos de pasajeros[Total_number_of_passenger_data_bars]; Barras calificadas de datos de pasajeros[Passenger_Data_Qualified_Bars]; Tasa de calificación de datos de pasajeros[Passenger_Data_Qualification_Rate]; Número total de datos de vehículos chárter[Total_number_of_charter_car_data]; Número de inscripciones calificadas para datos de vehículos chárter[Number_of_qualified_entries_for_charter_car_data]; Tasa de calificación de los datos de la carta turística[Qualification_Rate_of_Tour_Charter_Data]; Datos totales de mercancías peligrosas[Total_Hazardous_Goods_Data]; Barras calificadas de datos de mercancías peligrosas[Hazardous_Goods_Data_Qualified_Bars]; Tasa de calificación de datos de mercancías peligrosas[Hazardous_Goods_Data_Qualification_Rate]; Número total de barras de datos de carga[Total_number_of_freight_data_bars]; Número de barras elegibles para datos de carga[Number_of_eligible_bars_for_freight_data]; Tasa calificada de datos de flete[Qualified_rate_of_freight_data]; Número total de otros datos[Total_number_of_other_data]; Número de barras elegibles para otros datos[Number_of_Eligible_Bars_for_Other_Data]; Tasa de calificación de otros datos[Other_Data_Qualification_Rate]; Número total de datos[gpsTotal]; Número de barras de datos elegibles[qualifiedGpsTotal]; Tasa de transferencia de datos[Data_Qualification_Rate]
- endpoints: /report/StandardAccessControlAction_exportNetworkedControl.action, /report/StandardAccessControlAction_standardAccessControl.action, StandardAccessControlAction_exportNetworkedControl.action, StandardAccessControlAction_standardAccessControl.action, reportForm.action
- exportación: StandardAccessControlAction_exportNetworkedControl.action
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelSelectVel, labelSelecttime, labelVehicle, selectQuery, selectVehName, selecttime, sysuserLogDate
### StatisticalReports/online_job_inspection_response_rate_report.html
- menú: (no en menú: detalle/popup/dispatch)
- CHINA? · paginación: sí · charts: -
- js: online_job_inspection_response_rate_report.js
- columnas (12): Todos[queryIdnos]; Indice[index]; Rango[range]; nombre del área administrativa[cn]; date[gpsDate]; Mes[monthDate]; Número de comprobaciones posteriores[inspectTotal]; Número de respuestas[inspectAnswerTotal]; Tiempos correctos[inspectAnswerCorrectTotal]; Tiempos incorrectos[Incorrect_times]; Número de no contestados[Number_of_unanswered]; Tasa de respuesta correcta[Correct_response_rate]
- endpoints: /report/StandardAccessControlAction_exportNetworkedControl.action, /report/StandardAccessControlAction_standardAccessControl.action, StandardAccessControlAction_exportNetworkedControl.action, StandardAccessControlAction_standardAccessControl.action, reportForm.action
- exportación: StandardAccessControlAction_exportNetworkedControl.action
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelSelectVel, labelSelecttime, labelVehicle, selectQuery, selectVehName, selecttime, sysuserLogDate
### StatisticalReports/other_detail_shubiao.html
- menú: (no en menú: detalle/popup/dispatch)
- CHINA? · paginación: sí · charts: -
- js: other_detail_shubiao.js
- columnas (33): TODOS[type]; TODOS[handleStatus]; TODOS[handleWay]; Todos[queryIdnos]; TODOS[reportStatus]; Unidad Segundos[alarmLength]; Indice[index]; Operador[operator]; Adjuntos Nº.[imgInfo]; Placa[vehiIdno]; Controlador[driverInfo]; Empresa[companyName]; Color de Placa[plateType]; Tipo de Alarma[armTypeStr]; Fuente de Alarma[alarmSource]; beginTime[armTimeStart]; Finalizo[armTimeEnd]; Duracion de Alarma[timeLength]; Altura inicial (m)[startGaodu]; Altura final (m)[endGaodu]; Iniciar latitud y longitud[startJingWei]; End Lat And Lon[endJingWei]; Posicion Inicial[startPosition]; Posición final[endPosition]; Velocidad Inicial[startSpeed]; Velocidad Final[endSpeed]; Info de Alarma[armInfoDesc]; Estado del informe[picId]; Estado[handleStatus]; Usuario[handleuser]; Contenido[handleContent]; Método de procesamiento[handleWay]; Tiempo de Manejo[handleTime]
- endpoints: /report/StandardReportAlarmSuBiao_detail.action, /report/StandardReportAlarmSuBiao_detailExcel.action, StandardReportAlarmSuBiao_detail.action, StandardReportAlarmSuBiao_detailExcel.action, reportForm.action
- exportación: StandardReportAlarmSuBiao_detailExcel.action
- filtros(ids): alarmDetailTable, begintime, endtime, labelAlarmStatus, labelBegintime, labelEndtime, labelSelecttime, labelVehicle, labelarmType, selectQuery, selecttime, sysuserLogDate
### StatisticalReports/park_detail.html
- menú: tongji>park>park-detail (privi=-) «Detalle de Parqueo» ?rtype=2&objectType=1
- - · paginación: sí · charts: -
- js: park_detail.js
- columnas (14): selection state[useType]; Todos[]; TODOS[]; Indice[]; Placa[]; Empresa[]; Color de Placa[]; Tipo[]; beginTime[]; Finalizo[]; Duración[]; Posicion de Parqueo[]; Kilometraje[]; Cambio de Combustible[]
- endpoints: /report/StandardReportParkAction_detail.action, StandardReportParkAction_detail.action, StandardReportParkAction_detailExcel.action, reportForm.action
- exportación: StandardReportParkAction_detailExcel.action
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelParkTime, labelSelectVehicle, labelSelecttime, parkTime, selName, selectName, selecttime, sysuserLogDate, vehiIdnos, vehicleList
### StatisticalReports/park_summary.html
- menú: tongji>park>park-summary (privi=-) «Resumen de Parqueo» ?rtype=2&objectType=1
- - · paginación: sí · charts: -
- js: park_summary.js
- columnas (12): Todos[]; Indice[]; Placa[]; Empresa[]; Color de Placa[]; Inicio[]; Finalizo[]; Conteo de Parqueo[]; Total Time of Parking[]; Conteo de Paro[]; TIempo total parado[]; Tiempo total[]
- endpoints: /report/StandardReportParkAction_summary.action, StandardReportParkAction_summary.action, StandardReportParkAction_summaryExcel.action, reportForm.action
- exportación: StandardReportParkAction_summaryExcel.action
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelSelectVehicle, labelSelecttime, selName, selectName, selecttime, sysuserLogDate, vehiIdnos, vehicleList
### StatisticalReports/passenger_detail.html
- menú: tongji>passenger>passenger-detail (privi=-) «Passenger Statistics Details (1078)» ?objectType=1
- - · paginación: sí · charts: -
- js: newSearchOption.js, passenger_detail.js
- columnas (11): TODOS[type]; Por favor Elegir Usuario[]; Indice[]; Placa[]; Color de Placa[]; Empresa[]; beginTime[]; Finalizo[]; Posicion Actual[]; El número total de personas en el tren[]; El número total de personas para bajar[]
- endpoints: /report/StandardReportPassengerAction_detail.action, /report/StandardReportPassengerAction_detailExcel.action, StandardReportMediaAction_reOffsetImg.action, StandardReportPassengerAction_detail.action, StandardReportPassengerAction_detailExcel.action, newOption.action, reportForm.action, this.action
- exportación: StandardReportPassengerAction_detailExcel.action
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelSelectVehicle, labelSelecttime, labelarmType, selectName, selecttime, sysuserLogDate
### StatisticalReports/passenger_summary.html
- menú: tongji>passenger>passenger_summary (privi=-) «Passenger Statistics Summary Table (1078)» ?objectType=2
- - · paginación: sí · charts: highcharts
- js: newSearchOption.js, passenger_summary.js
- columnas (10): TODOS[type]; Por favor Elegir Usuario[]; Indice[]; Placa[]; Color de Placa[]; Empresa[]; beginTime[]; Finalizo[]; El número total de personas en el tren[]; El número total de personas para bajar[]
- endpoints: /report/StandardReportPassengerAction_summary.action, /report/StandardReportPassengerAction_summaryExcel.action, StandardReportMediaAction_reOffsetImg.action, StandardReportPassengerAction_summary.action, StandardReportPassengerAction_summaryExcel.action, newOption.action, reportForm.action, this.action
- exportación: StandardReportPassengerAction_summaryExcel.action
- filtros(ids): begintime, endtime, inputtime, labelBegintime, labelEndtime, labelSelectVehicle, labelSelecttime, selectName, selecttime, sysuserLogDate
### StatisticalReports/people_detail.html
- menú: tongji>passenger>people-detail (privi=-) «Consulta de Estadísticas de Pasajeros» ?rtype=3&objectType=1
- - · paginación: sí · charts: -
- js: people_detail.js
- columnas (15): Todos[]; Indice[]; Placa[]; Color de Placa[]; Empresa[]; Tiempo[]; Posicion Actual[]; El número en la puerta del automóvil[]; El número de la puerta frontal desactivada[]; Embarque intermedio[]; Medio bajándose[]; Puerta trasera en el número de automóvil[]; El número de puerta trasera apagada[]; Número de pasajeros[]; Personal incremental[]
- endpoints: /report/StandardReportPeopleAction_detail.action, /report/StandardReportPeopleAction_detailExcel.action, StandardReportPeopleAction_detail.action, StandardReportPeopleAction_detailExcel.action, reportForm.action
- exportación: StandardReportPeopleAction_detailExcel.action
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelSelectVehicle, labelSelecttime, selName, selectName, selecttime, sysuserLogDate, vehiIdnos, vehicleList
### StatisticalReports/people_summary.html
- menú: tongji>passenger>people-summary (privi=-) «Resumen de estadísticas de pasajeros» ?rtype=3&objectType=1
- - · paginación: sí · charts: -
- js: people_summary.js
- columnas (10): Todos[]; Indice[]; Placa[]; Color de Placa[]; Empresa[]; beginTime[]; Finalizo[]; El número total de personas en el tren[]; El número total de personas para bajar[]; Personal incremental[]
- endpoints: /report/StandardReportPeopleAction_summary.action, /report/StandardReportPeopleAction_summaryExcel.action, StandardReportPeopleAction_summary.action, StandardReportPeopleAction_summaryExcel.action, reportForm.action
- exportación: StandardReportPeopleAction_summaryExcel.action
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelSelectVehicle, labelSelecttime, selName, selectName, selecttime, sysuserLogDate, vehiIdnos, vehicleList
### StatisticalReports/pos_analy_unknow.html
- menú: tongji>licheng>report_liCheng_detail_monthly (privi=-) «Kilometraje Mensual» ?pageType=3; tongji>pos_analy>gps-online-rate-range (privi=-) «Online Rate Report» ?rtype=2&objectType=1&pageType=5; tongji>pos_analy>gps-online-rate (privi=-) «report_login_rate_detail» ?rtype=2&objectType=1&pageType=2; tongji>pos_analy>Monthly_report_on_online_rate (privi=-) «Informe mensual sobre la tarifa online» ?pageType=1; tongji>pos_analy>Online_rate_month_report (privi=-) «Informe mensual de tarifas en línea» ?pageType=4
- - · paginación: n/d · charts: -
- js: pos_analy_unknow.js
- columnas (0): —
- páginas referenciadas (dispatcher): Monthly_report_on_online_rate.html?objectType=1, Monthly_report_on_online_rate.html?objectType=2, Online_rate_month_report.html?objectType=1, Online_rate_month_report.html?objectType=2, report_liCheng_detail_monthly.html?objectType=1, report_liCheng_detail_monthly.html?objectType=2, report_liCheng_detail_monthly.html?objectType=3, safeAlarm_performance_driver.html?objectType=1, safeAlarm_performance_driver.html?objectType=2, vehi_gps_online_rate.html?objectType=1&rtype=2, vehi_gps_online_rate.html?objectType=2, vehi_gps_online_rate_range.html?objectType=1&rtype=2, vehi_gps_online_rate_range.html?objectType=2
- etiquetas usadas (sin colModel; gráfica/layout propio): Vehículo; Compañía; Controlador
- endpoints: —
- exportación: —
- filtros(ids): —
### StatisticalReports/receiving_unearthed.html
- menú: dirtTruck>dirtTruckOperation>report-amount-soil-collected-consumer-site (privi=-) «Informe del campo del consumidor» ?rtype=2&objectType=1
- CHINA? · paginación: sí · charts: -
- js: receiving_unearthed.js
- columnas (8): Todos[]; Diario[]; Indice[]; Campo de consumidor[]; date[]; Colección de suelos[]; Volumen cuadrado[]; Viajes Nº.[]
- endpoints: StandardUnearthedQuantityAction_receiveSummary.action, StandardUnearthedQuantityAction_recevieExcel.action, reportForm.action
- exportación: StandardUnearthedQuantityAction_recevieExcel.action
- filtros(ids): begintime, endtime, inputtime, labelBegintime, labelEndtime, labelSelecttime, labelType, selecttime, sysuserLogDate
### StatisticalReports/report_liCheng_detail_monthly.html
- menú: (no en menú: detalle/popup/dispatch)
- - · paginación: sí · charts: -
- js: report_liCheng_detail_monthly.js
- columnas (10): Indice[index]; Placa[vehiIdno]; Color de Placa[plateType]; Tipo de Vehiculo[vehiType]; Nombre de Empresa[companyName]; Flota[fleetName]; Nombre del controlador[driverName]; No. Trabajo[jobNumber]; mileageIsGreaterThan0Days[hasMileageDay]; Distancia total[sum]
- endpoints: /report/StandardReportLiChengAction_detailQuery.action, /report/StandardReportLiChengAction_summaryLiChengMonthlyExcel.action, StandardReportLiChengAction_detailQuery.action, StandardReportLiChengAction_summaryLiChengMonthlyExcel.action, reportForm.action
- exportación: StandardReportLiChengAction_summaryLiChengMonthlyExcel.action
- filtros(ids): driverName, endtime, labelDriverName, labelSelectVel, labelVehicle, selectMonth, selectQuery, selectVehName, sysuserLogDate
### StatisticalReports/safeAlarmHandle.html
- menú: (no en menú: detalle/popup/dispatch)
- - · paginación: sí · charts: -
- js: safeAlarmHandle.js
- columnas (45): TODOS[handleStatus]; TODOS[reportStatus]; TODOS[status]; Todos[queryIdnos]; Indice[index]; Operador[operator]; Adjuntos Nº.[imgInfo]; Placa[vehiIdno]; device_idno[devIdno]; Controlador[driverInfo]; Empresa[companyName]; Flota[fleetName]; Color de Placa[plateType]; Tipo de Vehiculo[vehicleType]; Estado del vehículo[vehiStatus]; Tipo de Alarma[armTypeStr]; Nivel de alarma[alramLeave]; Fuente de Alarma[alarmSource]; beginTime[armTimeStart]; Finalizo[armTimeEnd]; Duracion de Alarma[timeLength]; Velocidad Inicial[startSpeed]; Velocidad Final[endSpeed]; Altura inicial (m)[startGaodu]; Altura final (m)[endGaodu]; Iniciar latitud y longitud[startJingWei]; End Lat And Lon[endJingWei]; Posicion Inicial[startPosition]; Posición final[endPosition]; Info de Alarma[armInfoDesc]; Estado del informe[picId]; Estado[handleStatus]; Usuario[handleuser]; Contenido[handleContent]; Método de procesamiento[handleWay]; Tiempo de Manejo[handleTime]; Id[vehiId]; Tipo de Alarma[armType]; Id[isGenerateTicket]; Id[startJingDu]; Id[startWeiDu]; Id[endJingDu]; Id[endWeiDu]; Manejo de Lote[]; Generar ticket[]
- endpoints: /report/StandardReportAlarmAction_rocessingReport.action, /report/StandardReportAlarmSuBiao_detail.action, /report/StandardReportAlarmSuBiao_detailExcel2.action, StandardLoginAction_getGateStoServer.action, StandardPositionAction_saveAlarmHandle.action, StandardReportAlarmAction_rocessingReport.action, StandardReportAlarmSuBiao_detail.action, StandardReportAlarmSuBiao_detailExcel2.action, StandardReportTicketHandleAction_judgmentTicketExist.action, reportForm.action
- exportación: StandardReportAlarmSuBiao_detailExcel2.action
- filtros(ids): alarmDetailTable, alarmTypeTree, begintime, endtime, labelAlarmStatus, labelBegintime, labelEndtime, labelSelectVel, labelSelecttime, labelStatus, labelVehicle, labelarmType, selectQuery, selectVehName, selecttime, sysuserLogDate
### StatisticalReports/safeAlarm_performance.html
- menú: safety>subiaoAlarmHandle>safeAlarm_performance (privi=-) «Consulta de seguridad activa» ?
- - · paginación: n/d · charts: -
- js: safeAlarm_performance.js
- columnas (2): TODOS[]; Todos[]
- endpoints: StandardReportMediaAction_performanceReportPhotoListSafe.action
- exportación: —
- filtros(ids): alarmTypeTree, begintime, endtime, labelBegintime, labelEndtime, labelSelectVehicle, labelSelecttime, labelStatus, labelarmType, nFileType, selName, selectName, selecttime, sysuserLogDate, vehiIdnos, vehicleList, vehiclePhotos
### StatisticalReports/safeAlarm_performance_driver.html
- menú: (no en menú: detalle/popup/dispatch)
- - · paginación: sí · charts: -
- js: safeAlarm_performance_driver.js
- columnas (5): TODOS[type]; TODOS[typeStatus]; TODOS[handleStatus]; Todos[queryIdnos]; Unidad Segundos[alarmLength]
- endpoints: /report/StandardReportAlarmSuBiao_detailExcel.action, /report/StandardReportAlarmSuBiao_driverDetail.action, /report/StandardReportAlarmSuBiao_driverDetailPhoto.action, MobileAction_imageName.action, StandardReportAlarmSuBiao_detailExcel.action, StandardReportAlarmSuBiao_downLoad.action, StandardReportAlarmSuBiao_driverDetail.action, StandardReportAlarmSuBiao_driverDetailPhoto.action, StandardReportMediaAction_reOffsetImg.action, reportForm.action
- exportación: StandardReportAlarmSuBiao_detailExcel.action
- filtros(ids): alarmTypeTree, begintime, endtime, labelBegintime, labelEndtime, labelSelecttime, labelVehicle, labelarmType, labelarmTypeStatus, selectQuery, selecttime, sysuserLogDate, vehiclePhotos
### StatisticalReports/safePlatromAlarmHandle.html
- menú: (no en menú: detalle/popup/dispatch)
- - · paginación: sí · charts: -
- js: safePlatformAlarmHandle.js
- columnas (30): TODOS[handleStatus]; TODOS[handleWay]; Todos[queryIdnos]; Indice[index]; Operador[operator]; Adjuntos Nº.[imgInfo]; Placa[vehiIdno]; Controlador[driverInfo]; Empresa[companyName]; Color de Placa[plateType]; Tipo de Alarma[armTypeStr]; beginTime[armTimeStart]; Finalizo[armTimeEnd]; Duracion de Alarma[timeLength]; Altura inicial (m)[startGaodu]; Altura final (m)[endGaodu]; Iniciar latitud y longitud[startJingWei]; End Lat And Lon[endJingWei]; Posicion Inicial[startPosition]; Posición final[endPosition]; Info de Alarma[armInfoDesc]; Estado del informe[picId]; Estado[handleStatus]; Usuario[handleuser]; Contenido[handleContent]; Método de procesamiento[handleWay]; Tiempo de Manejo[handleTime]; Manejo de Lote[]; Nivel de alarma[]; Fuente de Alarma[]
- endpoints: /report/StandardReportAlarmAction_rocessingReport.action, /report/StandardReportAlarmSuBiao_detail.action, /report/StandardReportAlarmSuBiao_detailExcel.action, StandardLoginAction_getGateStoServer.action, StandardPositionAction_saveAlarmHandle.action, StandardReportAlarmAction_rocessingReport.action, StandardReportAlarmSuBiao_detail.action, StandardReportAlarmSuBiao_detailExcel.action, reportForm.action
- exportación: StandardReportAlarmSuBiao_detailExcel.action
- filtros(ids): alarmDetailTable, alarmTypeTree, begintime, endtime, labelBegintime, labelEndtime, labelSelectVel, labelSelecttime, labelVehicle, labelarmType, selectQuery, selectVehName, selecttime, sysuserLogDate
### StatisticalReports/satellite_position_shubiao.html
- menú: (no en menú: detalle/popup/dispatch)
- CHINA? · paginación: sí · charts: -
- js: satellite_position_shubiao.js
- columnas (33): TODOS[type]; TODOS[handleStatus]; TODOS[handleWay]; Todos[queryIdnos]; TODOS[reportStatus]; Unidad Segundos[alarmLength]; Indice[index]; Operador[operator]; Adjuntos Nº.[imgInfo]; Placa[vehiIdno]; Controlador[driverInfo]; Empresa[companyName]; Color de Placa[plateType]; Tipo de Alarma[armTypeStr]; Fuente de Alarma[alarmSource]; beginTime[armTimeStart]; Finalizo[armTimeEnd]; Duracion de Alarma[timeLength]; Altura inicial (m)[startGaodu]; Altura final (m)[endGaodu]; Iniciar latitud y longitud[startJingWei]; End Lat And Lon[endJingWei]; Posicion Inicial[startPosition]; Posición final[endPosition]; Velocidad Inicial[startSpeed]; Velocidad Final[endSpeed]; Info de Alarma[armInfoDesc]; Estado del informe[picId]; Estado[handleStatus]; Usuario[handleuser]; Contenido[handleContent]; Método de procesamiento[handleWay]; Tiempo de Manejo[handleTime]
- endpoints: /report/StandardReportAlarmSuBiao_detail.action, /report/StandardReportAlarmSuBiao_detailExcel.action, StandardReportAlarmSuBiao_detail.action, StandardReportAlarmSuBiao_detailExcel.action, reportForm.action
- exportación: StandardReportAlarmSuBiao_detailExcel.action
- filtros(ids): alarmDetailTable, begintime, endtime, labelAlarmStatus, labelBegintime, labelEndtime, labelSelecttime, labelVehicle, labelarmType, selectQuery, selecttime, sysuserLogDate
### StatisticalReports/sms_detail.html
- menú: tongji>data>sms-detail (privi=-) «Detalle de Info. Emitida» ?rtype=2&objectType=1
- - · paginación: sí · charts: -
- js: newSearchOption.js, sms_detail.js
- columnas (12): TODOS[type]; Flota[fleetName]; Por favor Elegir Usuario[]; Indice[]; Placa[]; Color de Placa[]; Controlador[]; Empresa[]; Usuario[]; Tiempo[]; Tipo[]; Comando[]
- endpoints: /report/StandardReportTtsAction_detail.action, /report/StandardReportTtsAction_detailExcel.action, StandardReportMediaAction_reOffsetImg.action, StandardReportTtsAction_detail.action, StandardReportTtsAction_detailExcel.action, newOption.action, reportForm.action, this.action
- exportación: StandardReportTtsAction_detailExcel.action
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelSelectVehicle, labelSelecttime, labelarmType, selName, selectName, selecttime, sysuserLogDate, vehiIdnos, vehicleList
### StatisticalReports/sms_detail_new.html
- menú: tongji>data>sms-detail-new (privi=-) «Issued Info Detail RPT» ?rtype=2&objectType=1
- - · paginación: sí · charts: -
- js: newSearchOption.js, sms_detail_new.js
- columnas (15): TODOS[type]; Flota[fleetName]; TODOS[status]; Por favor Elegir Usuario[]; Indice[]; Placa[]; Color de Placa[]; device_idno[]; Controlador[]; Empresa[]; Usuario[]; Tiempo[]; Tipo[]; send_status[]; Comando[]
- endpoints: StandardReportMediaAction_reOffsetImg.action, newOption.action, reportForm.action, this.action
- exportación: —
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelSelectVehicle, labelSelecttime, labelStatus, labelarmType, selectName, selecttime, sysuserLogDate, vehicleList
### StatisticalReports/swtichVehiNetInPage.html
- menú: safety>subiaoAlarmHandle>safeAlarmHandle (privi=-) «Mango de seguridad activa» ?objectType=7; safety>subiaoSafety>subiao-abnormality-report (privi=-) «Evidencia de conducción anormal» ?objectType=2; safety>subiaoSafety>subiao-tire-report (privi=-) «Evidencia de alarma de presión de neumáticos» ?objectType=3; safety>subiaoSafety>subiao-rear-report (privi=-) «Evidencia de vigilancia de puntos ciegos» ?objectType=4; safety>subiaoSafety>fierce-driving-report (privi=-) «Centro de pruebas de conducción intensa» ?objectType=11; safety>subiaoSafety>satellite-position-report (privi=-) «Centro de pruebas de posicionamiento de satélites» ?objectType=12; safety>subiaoSafety>intelligent-testing-report (privi=-) «Centro de pruebas de pruebas inteligentes» ?objectType=13; safety>subiaoSafety>driver-identification-evidence (privi=-) «Centro de pruebas de identificación de conductores» ?objectType=15; safety>subiaoSafety>vehicle-operation-monitoring-evidence (privi=-) «Centro de pruebas de supervisión de la operación del vehículo» ?objectType=16; safety>subiaoSafety>equipment-failure-monitoring-evidence (privi=-) «Centro de evidencia de monitoreo de fallas de equipos» ?objectType=17; safety>subiaoSafety>fierce-driving-io-report (privi=-) «IO Alarm Evidence Center» ?objectType=fierceDrivingIo; dirtTruck>dirtTruckTrips>Trip-statistics-summary-table (privi=-) «Tabla de resumen de estadísticas de viaje» ?rtype=2&objectType=23; dirtTruck>blackVehicleListReport>blackVehicleListReportAlarm (privi=-) «Informe de acuerdo de alarma en la lista negra» ?objectType=blackVehicle; tongji>licheng>licheng-summary (privi=-) «Resumen de Kilometraje» ?rtype=2&objectType=10; tongji>supervisionReportChengWei>supervision_chengwei_alarm (privi=-) «Procesamiento de alarma de clave» ?objectType=chengweiAlarm; tongji>login>loginRate-detail (privi=-) «Estadísticas de tarifas en línea RPT diario» ?objectType=6; tongji>online>user-log (privi=-) «Registro de Acciones Usuario» ?rtype=2&objectType=8; tongji>online>userMedia-log (privi=-) «Detalles de los medios del usuario» ?rtype=2&objectType=9
- CHINA? · paginación: n/d · charts: -
- js: swtichPage.js
- columnas (0): —
- páginas referenciadas (dispatcher): /808gps/DirtTruckManagement/blackVehicleAlarm.html?objectType=1, /808gps/DirtTruckManagement/blackVehicleAlarm.html?objectType=2, /808gps/SupervisionReportChengWei/supervision_alarm.html?rtype=2&pageType=1&objectType=1, /808gps/SupervisionReportChengWei/supervision_alarm.html?rtype=2&pageType=1&objectType=2, abnormal_detail_shubiao.html?objectType=1, abnormal_detail_shubiao.html?objectType=2, alarm_detail_shubiao.html?objectType=1, alarm_detail_shubiao.html?objectType=2, device_data_repair_detail.html?objectType=2, device_data_repair_detail.html?rtype=2&objectType=1, driver_identification_subiao.html?objectType=1, driver_identification_subiao.html?objectType=2, equipment_failure_monitoring_subiao.html?objectType=1, equipment_failure_monitoring_subiao.html?objectType=2, fierce_driving_shubiao.html?objectType=1, fierce_driving_shubiao.html?objectType=2, fierce_driving_shubiao.html?type=io&objectType=1, fierce_driving_shubiao.html?type=io&objectType=2, inspection_detail.html?objectType=1, inspection_detail.html?objectType=7, intelligent_detection_shubiao.html?objectType=1, intelligent_detection_shubiao.html?objectType=2, licheng_driver_summary.html, licheng_summary.html?objectType=0&rtype=2, licheng_summary.html?objectType=1, loginRate.html?objectType=2, loginRate.html?rtype=2&objectType=1, other_detail_shubiao.html?objectType=1, other_detail_shubiao.html?objectType=2, safeAlarmHandle.html?objectType=1
- etiquetas usadas (sin colModel; gráfica/layout propio): Vehículo; Controlador; Compañía; Usuario
- endpoints: —
- exportación: —
- filtros(ids): —
- despacho objectType→páginas: 10→licheng_driver_summary.html,licheng_summary.html?objectType=0&rtype=2,licheng_summary.html?objectType=1; 11→fierce_driving_shubiao.html?objectType=1,fierce_driving_shubiao.html?objectType=2; 12→satellite_position_shubiao.html?objectType=1,satellite_position_shubiao.html?objectType=2; 13→intelligent_detection_shubiao.html?objectType=1,intelligent_detection_shubiao.html?objectType=2; 15→driver_identification_subiao.html?objectType=1,driver_identification_subiao.html?objectType=2; 16→vehicle_operation_monitoring_subiao.html?objectType=1,vehicle_operation_monitoring_subiao.html?objectType=2; 17→equipment_failure_monitoring_subiao.html?objectType=1,equipment_failure_monitoring_subiao.html?objectType=2; 2→abnormal_detail_shubiao.html?objectType=1,abnormal_detail_shubiao.html?objectType=2; 23→trip_statistics_summary_report.html?objectType=0&rtype=2,trip_statistics_summary_report.html?objectType=1&rtype=2,trip_statistics_summary_report.html?objectType=2; 3→tire_detail_shubiao.html?objectType=1,tire_detail_shubiao.html?objectType=2; 4→other_detail_shubiao.html?objectType=1,other_detail_shubiao.html?objectType=2; 6→loginRate.html?objectType=2,loginRate.html?rtype=2&objectType=1; 7→safeAlarmHandle.html?objectType=1,safeAlarmHandle.html?objectType=2; 8→user_log.html?objectType=0,user_log.html?objectType=0&rtype=2,user_log.html?objectType=1&rtype=2; 9→userMedia_log.html?objectType=0&rtype=2,userMedia_log.html?objectType=1&rtype=2; blackVehicle→/808gps/DirtTruckManagement/blackVehicleAlarm.html?objectType=1,/808gps/DirtTruckManagement/blackVehicleAlarm.html?objectType=2; chengweiAlarm→/808gps/SupervisionReportChengWei/supervision_alarm.html?rtype=2&pageType=1&objectType=1,/808gps/SupervisionReportChengWei/supervision_alarm.html?rtype=2&pageType=1&objectType=2; fierceDrivingIo→fierce_driving_shubiao.html?type=io&objectType=1,fierce_driving_shubiao.html?type=io&objectType=2
### StatisticalReports/tempException_detail.html
- menú: tongji>temp>tempException-detail (privi=-) «Detalles de sobretemperatura de temperatura» ?rtype=3&objectType=1
- - · paginación: sí · charts: -
- js: tempException_detail.js
- columnas (21): selection state[useType]; TODOS[]; Todos[]; Indice[]; Placa[]; Empresa[]; Color de Placa[]; Tipo de Alarma[]; Nombre de la sonda[]; beginTime[]; Finalizo[]; Duracion de Alarma[]; Posicion Inicial[]; Posición final[]; Info de Alarma[]; Estado del informe[]; Estado[]; Usuario[]; Contenido[]; Método de procesamiento[]; Tiempo de Manejo[]
- endpoints: /report/StandardReportTempAction_detail.action, /report/StandardReportTempAction_detailExcel.action, StandardReportTempAction_detail.action, StandardReportTempAction_detailExcel.action, reportForm.action
- exportación: StandardReportTempAction_detailExcel.action
- filtros(ids): alarmDetailTable, begintime, endtime, labelBegintime, labelEndtime, labelSelectVehicle, labelSelecttime, labelarmType, selName, selectName, selecttime, sysuserLogDate, vehiIdnos, vehicleList
### StatisticalReports/tempTrack_detail.html
- menú: tongji>temp>tempTrack-detail (privi=-) «Programa de temperatura dinámica» ?rtype=3&objectType=1
- - · paginación: sí · charts: -
- js: tempTrack_detail.js
- columnas (9): Seleccionar[]; Indice[]; Placa[]; Empresa[]; Color de Placa[]; Tiempo[]; Temperatura actual (Grados)[]; Posicion Actual[]; Kilometraje[]
- endpoints: /report/StandardReportTempAction_gpstrackExcel.action, /report/StandardReportTempAction_trackDetail.action, StandardReportTempAction_gpstrackExcel.action, StandardReportTempAction_trackDetail.action, reportForm.action
- exportación: StandardReportTempAction_gpstrackExcel.action
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelSelectVehicle, labelSelecttime, labelTime, selName, selectName, selecttime, sysuserLogDate, vehiIdnos, vehicleList
### StatisticalReports/temp_summary.html
- menú: tongji>temp>temp-summary (privi=-) «Estadísticas de alarma de temperatura» ?rtype=3&objectType=1
- - · paginación: sí · charts: highcharts
- js: temp_summary.js
- columnas (12): Todos[]; Indice[]; Placa[]; Empresa[]; Color de Placa[]; Inicio[]; Finalizo[]; Nombre de la sonda[]; Tiempos UHT[]; UHT Long Time[]; El número de temperatura ultrabaja[]; Ultra-Low Temperature Long Time[]
- endpoints: /report/StandardReportTempAction_summary.action, /report/StandardReportTempAction_summaryExcel.action, StandardReportTempAction_summary.action, StandardReportTempAction_summaryExcel.action, reportForm.action
- exportación: StandardReportTempAction_summaryExcel.action
- filtros(ids): alarmSummaryTable, begintime, endtime, inputtime, labelBegintime, labelEndtime, labelSelectVehicle, labelSelecttime, selName, selectName, selecttime, sysuserLogDate, vehiIdnos, vehicleList
### StatisticalReports/ticketFile/ticketFile.html
- menú: safety>subiaoAlarmHandle>ticketFile (privi=-) «Ticket File» ?
- - · paginación: sí · charts: -
- js: ticketFile.js
- columnas (13): Ingrese una consulta aproximada[ticketCode]; Ingrese una consulta aproximada[vehino]; Todos[companys]; Indice[index]; Operador[operator]; Estado[handle]; ticket_code[id]; Placa[vehiIdno]; Empresa[companyName]; Número de alarmas[alarmCount]; Handler[handleUserName]; Tiempo de Manejo[handleTime]; ticket_create_time[createTime]
- endpoints: /report/StandardReportTicketHandleAction_detailExcel.action, /report/StandardReportTicketHandleAction_loadTickePage.action, /report/StandardReportTicketHandleAction_loadTickeRelationPage.action, StandardReportTicketHandleAction_detailExcel.action, StandardReportTicketHandleAction_loadTickePage.action, StandardReportTicketHandleAction_loadTickeRelationPage.action, reportForm.action
- exportación: StandardReportTicketHandleAction_detailExcel.action
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelSelecttime, selectName, selecttime, sysuserLogDate, vehinoid
### StatisticalReports/ticketHandle/ticketHandle.html
- menú: safety>subiaoAlarmHandle>ticketHandle (privi=-) «Ticket Handling» ?
- - · paginación: sí · charts: -
- js: ticketHandle.js
- columnas (18): Ingrese una consulta aproximada[ticketCode]; Ingrese una consulta aproximada[vehino]; Todos[companys]; Indice[index]; Operador[operator]; Estado[handle]; ticket_code[id]; Placa[vehiIdno]; Empresa[companyName]; Número de alarmas[alarmCount]; Fecha de inicio de alarma[armTimeStart]; Fecha de finalización de la alarma[armTimeEnd]; ticket_create_time[createTime]; ID de alarma[guid]; Tipo de Alarma[armType]; Tipo de Alarma[armTypeStr]; position_speed[speed]; alarm_address[startAddressStr]
- endpoints: /report/StandardReportTicketHandleAction_detailExcel.action, /report/StandardReportTicketHandleAction_loadTickePage.action, /report/StandardReportTicketHandleAction_loadTickeRelationPage.action, StandardReportTicketHandleAction_detailExcel.action, StandardReportTicketHandleAction_loadTickePage.action, StandardReportTicketHandleAction_loadTickeRelationPage.action, reportForm.action
- exportación: StandardReportTicketHandleAction_detailExcel.action
- filtros(ids): alarmDetailTable, alarmDetailTitle, begintime, endtime, labelBegintime, labelEndtime, labelSelecttime, selectName, selecttime, sysuserLogDate, vehinoid
### StatisticalReports/tire_detail_shubiao.html
- menú: (no en menú: detalle/popup/dispatch)
- CHINA? · paginación: sí · charts: -
- js: tire_detail_shubiao.js
- columnas (34): TODOS[type]; TODOS[handleStatus]; TODOS[handleWay]; TODOS[status]; Todos[queryIdnos]; TODOS[reportStatus]; Unidad Segundos[alarmLength]; Indice[index]; Operador[operator]; Adjuntos Nº.[imgInfo]; Placa[vehiIdno]; Controlador[driverInfo]; Empresa[companyName]; Color de Placa[plateType]; Tipo de Alarma[armTypeStr]; Fuente de Alarma[alarmSource]; beginTime[armTimeStart]; Finalizo[armTimeEnd]; Duracion de Alarma[timeLength]; Altura inicial (m)[startGaodu]; Altura final (m)[endGaodu]; Iniciar latitud y longitud[startJingWei]; End Lat And Lon[endJingWei]; Posicion Inicial[startPosition]; Posición final[endPosition]; Velocidad Inicial[startSpeed]; Velocidad Final[endSpeed]; Info de Alarma[armInfoDesc]; Estado del informe[picId]; Estado[handleStatus]; Usuario[handleuser]; Contenido[handleContent]; Método de procesamiento[handleWay]; Tiempo de Manejo[handleTime]
- endpoints: /report/StandardReportAlarmSuBiao_detail.action, /report/StandardReportAlarmSuBiao_detailExcel.action, StandardReportAlarmSuBiao_detail.action, StandardReportAlarmSuBiao_detailExcel.action, reportForm.action
- exportación: StandardReportAlarmSuBiao_detailExcel.action
- filtros(ids): alarmDetailTable, begintime, endtime, labelAlarmStatus, labelBegintime, labelEndtime, labelSelecttime, labelVehicle, labelarmType, selectQuery, selecttime, sysuserLogDate
### StatisticalReports/trackAccrossSky/trackAccrossSky.html
- menú: tongji>pos_analy>track-accross-sky (privi=-) «Incomplete Report Of Cross Sky Trajectory RPT» ?
- - · paginación: n/d · charts: -
- js: trackAccrossSky.js
- columnas (11): Indice[index]; Nombre de CO[companyName]; Placa[vehiIdno]; Color de Placa[plateType]; date[date]; previous_date[preDate]; Pérdida de la distancia[licheng]; discontinuous_duration[param3]; Consulta[]; EXPORTAR[]; Todos[]
- endpoints: —
- exportación: —
- filtros(ids): —
### StatisticalReports/trip_statistics_detailed_report.html
- menú: (no en menú: detalle/popup/dispatch)
- - · paginación: sí · charts: -
- js: trip_statistics_detailed_report.js
- columnas (15): No seleccionado[vehiIdnos]; Indice[index]; Placa[vehiIdno]; Controlador[driverInfo]; Empresa[companyName]; Color de Placa[plateType]; Tiempo de carga[armTimeStart]; Tiempo de descarga[armTimeEnd]; Consumidor de tiempo[Loading_ti1mea]; Nombre del punto de carga[loadPointName]; Nombre del punto de descarga[unLoadPointName]; Distancia de transporte (km)[haulDistance]; Viajes actuales[trips]; Peso (toneladas)[weight]; Volumen cuadrado[squareVolume]
- endpoints: StandardTripDetailedAction_details.action, StandardTripDetailedAction_detailsExcel.action, reportForm.action
- exportación: StandardTripDetailedAction_detailsExcel.action
- filtros(ids): alarmDetailTable, begintime, endtime, labelBegintime, labelEndtime, labelSelecttime, labelVehicle, labelarmType, selectQuery, selecttime, sysuserLogDate
### StatisticalReports/trip_statistics_summary_report.html
- menú: (no en menú: detalle/popup/dispatch)
- - · paginación: sí · charts: -
- js: trip_statistics_summary_report.js
- columnas (12): Todos[vehiIdnos]; Indice[index]; Placa[vehiIdno]; Color de Placa[plateType]; Controlador[driverInfo]; Empresa[companyName]; Compañía[companyName]; Tiempo total[timeConsuming]; Distancia total (km)[haulDistance]; Peso total (toneladas)[weightl]; Volumen total (m³)[squareVolume]; Viajes Nº.[trips]
- endpoints: StandardTripDetailedAction_summary.action, StandardTripDetailedAction_summaryExcel2.action, reportForm.action
- exportación: StandardTripDetailedAction_summaryExcel2.action
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelSelectVehicle, labelSelecttime, selName, selectName, selecttime, sysuserLogDate, vehiIdnos, vehicleList
### StatisticalReports/userMedia_log.html
- menú: (no en menú: detalle/popup/dispatch)
- - · paginación: sí · charts: -
- js: newSearchOption.js, userMedia_log.js
- columnas (15): TODOS[type]; Indice[index]; Cuenta[account]; Nombre[name]; Empresa[company]; Tipo[type]; Color de Placa[plateType]; device_idno[devIdno]; beginTime[beginTime]; Finalizo[endTime]; Duración[duration]; Estadística de tráfico de red[flowUsed]; download_log_desc[downloadDesc]; Por favor Elegir Usuario[]; Usuario[]
- endpoints: /report/StandardUserMediaAction_detail.action, /report/StandardUserMediaAction_detailExcel.action, StandardCheckDutyAction_detailExcel.action, StandardReportMediaAction_reOffsetImg.action, StandardUserMediaAction_detail.action, StandardUserMediaAction_detailExcel.action, newOption.action, reportForm.action, this.action
- exportación: StandardCheckDutyAction_detailExcel.action, StandardUserMediaAction_detailExcel.action
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelSelectUser, labelSelectVeh, labelSelecttime, labelType, selectResponse, selectUserName, selectVehName, selecttime, sysuserLogDate
### StatisticalReports/userMedia_summary.html
- menú: tongji>online>userMedia-summary (privi=-) «Resumen de medios del usuario» ?
- - · paginación: sí · charts: -
- js: newSearchOption.js, userMedia_summary.js
- columnas (12): TODOS[type]; Por favor Elegir Usuario[]; Indice[]; Cuenta[]; Nombre[]; Empresa[]; Color de Placa[]; beginTime[]; Finalizo[]; Duración[]; Estadística de tráfico de red[]; Usuario[]
- endpoints: /report/StandardUserMediaAction_summary.action, /report/StandardUserMediaAction_summaryExcel.action, StandardCheckDutyAction_detailExcel.action, StandardReportMediaAction_reOffsetImg.action, StandardUserMediaAction_detail.action, StandardUserMediaAction_summary.action, StandardUserMediaAction_summaryExcel.action, newOption.action, reportForm.action, this.action
- exportación: StandardCheckDutyAction_detailExcel.action, StandardUserMediaAction_summaryExcel.action
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelSeachType, labelSelectUser, labelSelectVeh, labelSelecttime, labelType, selectResponse, selectUserName, selectVehName, selecttime, sysuserLogDate
### StatisticalReports/userOnline_detail.html
- menú: tongji>online>userOnline-detail (privi=-) «User Login Query RPT» ?rtype=2&objectType=1
- - · paginación: sí · charts: -
- js: userOnline_detail.js
- columnas (11): Todos[]; Indice[]; Cuenta[]; Nombre[]; Empresa[]; Información de inicio de sesión[]; IP de inicio de sesión[]; beginTime[]; Finalizo[]; Duración[]; Notas[]
- endpoints: /report/StandardReportUserOnlineAction_detail.action, /report/StandardReportUserOnlineAction_detailExcel.action, StandardReportUserOnlineAction_detail.action, StandardReportUserOnlineAction_detailExcel.action, reportForm.action
- exportación: StandardReportUserOnlineAction_detailExcel.action
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelSelectUser, labelSelecttime, selName, selectName, selecttime, sysuserLogDate, vehicleList
### StatisticalReports/userOnline_summary.html
- menú: tongji>online>userOnline-summary (privi=-) «OL Time Statistics RPT» ?rtype=2&objectType=1
- - · paginación: sí · charts: -
- js: userOnline_summary.js
- columnas (9): Todos[]; Indice[]; Cuenta[]; Nombre[]; Empresa[]; Inicio[]; Finalizo[]; Total Count[]; Tiempo total[]
- endpoints: /report/StandardReportUserOnlineAction_summaryExcel.action, /report/StandardReportUserOnlineAction_summaryStatistics.action, StandardReportUserOnlineAction_summaryExcel.action, StandardReportUserOnlineAction_summaryStatistics.action, reportForm.action
- exportación: StandardReportUserOnlineAction_summaryExcel.action
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelSelectUser, labelSelecttime, selName, selectName, selecttime, sysuserLogDate, vehicleList
### StatisticalReports/userOperation_summary.html
- menú: tongji>online>userOperation-summary (privi=-) «Resumen de acciones del usuario» ?
- - · paginación: sí · charts: -
- js: userOperation_summary.js
- columnas (8): Todos[]; Indice[]; Cuenta de Ingreso[]; Nombre[]; Empresa[]; Inicio[]; Finalizo[]; Total Count[]
- endpoints: /report/StandardUserLogAction_queryCount.action, /report/StandardUserLogAction_summaryExcel.action, StandardUserLogAction_queryCount.action, StandardUserLogAction_summaryExcel.action, reportForm.action
- exportación: StandardUserLogAction_summaryExcel.action
- filtros(ids): alarmTime, begintime, endtime, labelBegintime, labelEndtime, labelSelectVehicle, labelSelecttime, selectAlarmTime, selectName, selectSpeed, selecttime, sysuserLogDate, vehicleList
### StatisticalReports/user_log.html
- menú: (no en menú: detalle/popup/dispatch)
- - · paginación: sí · charts: -
- js: user_log.js
- columnas (12): Todos[userId]; Todos[vehiIdnos]; Indice[index]; Cuenta[account]; Nombre[name]; Empresa[company]; Tipo[type]; Placa[vehiIdno]; Color de Placa[plateType]; device_idno[devIdno]; Tiempo[logtime]; Descripcion[content]
- endpoints: /report/StandardUserLogAction_detailExcel.action, /report/StandardUserLogAction_query.action, StandardUserLogAction_detailExcel.action, StandardUserLogAction_query.action, reportForm.action
- exportación: StandardUserLogAction_detailExcel.action
- filtros(ids): alarmTypeTree, begintime, endtime, labelBegintime, labelEndtime, labelSeachType, labelSelectUser, labelSelectVel, labelSelecttime, labelarmType, selectName, selectType, selectVehName, selecttime, sysuserLogDate, vehicleList
### StatisticalReports/vehi_drift_detail.html
- menú: tongji>pos_analy>drift-rate-detail (privi=-) «Medidor de desviación del vehículo» ?rtype=2&objectType=1
- - · paginación: sí · charts: -
- js: newSearchOption.js, vehi_drift_detail.js
- columnas (11): TODOS[type]; Por favor Elegir Usuario[]; Indice[]; Placa[]; Empresa[]; Color de Placa[]; Fecha de inicio de alarma[]; Fecha de finalización de la alarma[]; Hora de Alarma[]; Área de inicio de alarma[]; Área final de alarma[]
- endpoints: /report/StandardReportInspectionAction_detail.action, /report/StandardReportInspectionAction_detailExcel.action, StandardReportInspectionAction_detail.action, StandardReportInspectionAction_detailExcel.action, StandardReportMediaAction_reOffsetImg.action, newOption.action, reportForm.action, this.action
- exportación: StandardReportInspectionAction_detailExcel.action
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelSelectVehicle, labelSelecttime, labelarmType, selectName, selecttime, sysuserLogDate
### StatisticalReports/vehi_drift_sum.html
- menú: tongji>pos_analy>drift-rate (privi=-) «Tabla de estadísticas de deriva del vehículo» ?rtype=2&objectType=1
- - · paginación: sí · charts: -
- js: newSearchOption.js, vehi_drift_sum.js
- columnas (10): TODOS[type]; Por favor Elegir Usuario[]; Indice[]; Placa[]; Empresa[]; Color de Placa[]; date[]; Deriva Nº.[]; Total GPS[]; Tasa de deriva[]
- endpoints: /report/StandardReportDriftAction_summary.action, StandardReportDriftAction_summary.action, StandardReportDriftAction_summaryExcel.action, StandardReportMediaAction_reOffsetImg.action, newOption.action, reportForm.action, this.action
- exportación: StandardReportDriftAction_summaryExcel.action
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelSelectVehicle, labelSelecttime, labelarmType, selectName, selecttime, sysuserLogDate
### StatisticalReports/vehi_gps_online_rate.html
- menú: (no en menú: detalle/popup/dispatch)
- - · paginación: sí · charts: -
- js: vehi_gps_online_rate.js
- columnas (8): Indice[index]; Placa[vehiIdno]; Empresa[companyName]; Color de Placa[plateType]; date[gpsDate]; Ingresos[driftRate]; Nombre de Empresa[companyName]; Flota[fleetName]
- endpoints: /report/StandardReportGPSOnlineAction_summary.action, /report/StandardReportGPSOnlineAction_summaryExcel.action, StandardReportGPSOnlineAction_summary.action, StandardReportGPSOnlineAction_summaryExcel.action, reportForm.action
- exportación: StandardReportGPSOnlineAction_summaryExcel.action
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelSelectVehicle, labelSelecttime, labelarmType, selectName, selecttime, sysuserLogDate
### StatisticalReports/vehi_gps_online_rate_range.html
- menú: (no en menú: detalle/popup/dispatch)
- - · paginación: sí · charts: -
- js: vehi_gps_online_rate_range.js
- columnas (13): Indice[index]; Placa[vehiIdno]; Empresa[companyName]; Color de Placa[plateType]; Inicio[startTimeStr]; Finalizo[endTimeStr]; Ingresos[driftRate]; Nombre de Empresa[companyName]; Flota[fleetName]; Industria[industryType]; Total de vehículos[vehiCount]; En Linea[onlineVehiCount]; TODOS[onlineRate]
- endpoints: /report/StandardReportGPSOnlineAction_summary.action, /report/StandardReportGPSOnlineAction_summaryExcel.action, StandardReportGPSOnlineAction_summary.action, StandardReportGPSOnlineAction_summaryExcel.action, reportForm.action
- exportación: StandardReportGPSOnlineAction_summaryExcel.action
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelSelectVehicle, labelSelecttime, labelarmType, selectName, selecttime, sysuserLogDate
### StatisticalReports/vehi_integrity_rate_detail.html
- menú: tongji>pos_analy>integrity-rate-detail (privi=-) «Detalle de pérdida de trayectoria del vehículo» ?rtype=2&objectType=1
- - · paginación: sí · charts: -
- js: newSearchOption.js, vehi_integrity_rate_detail.js
- columnas (16): TODOS[type]; Operador[operator]; Por favor Elegir Usuario[]; Indice[]; Placa[]; Empresa[]; Color de Placa[]; Fecha de inicio de alarma[]; Fecha de finalización de la alarma[]; Hora de Alarma[]; Área de inicio de alarma[]; Área final de alarma[]; Pérdida de la distancia[]; Método de procesamiento[]; Contenido[]; Manejo de Lote[]
- endpoints: /report/StandardReportInspectionAction_detail.action, /report/StandardReportInspectionAction_detailExcel.action, StandardReportInspectionAction_detail.action, StandardReportInspectionAction_detailExcel.action, StandardReportMediaAction_reOffsetImg.action, newOption.action, reportForm.action, this.action
- exportación: StandardReportInspectionAction_detailExcel.action
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelSelectVehicle, labelSelecttime, labelarmType, selectName, selecttime, sysuserLogDate, vehiIrDetailTable
### StatisticalReports/vehi_integrity_rate_sum.html
- menú: tongji>pos_analy>integrity-rate-sum (privi=-) «RPT de integridad de la pista del vehículo» ?rtype=2&objectType=1
- - · paginación: sí · charts: -
- js: newSearchOption.js, vehi_integrity_rate_sum.js
- columnas (12): TODOS[type]; Por favor Elegir Usuario[]; Indice[]; Placa[]; Empresa[]; Color de Placa[]; date[]; Tiempos de pérdida[]; Total GPS[]; Pérdida de la distancia[]; Distancia total[]; Tasa de integridad de la trayectoria[]
- endpoints: /report/StandardReportTraceIntegrityAction_getTotalIntegrityRate.action, /report/StandardReportTraceIntegrityAction_summary.action, /report/StandardReportTraceIntegrityAction_summaryExcel.action, StandardReportMediaAction_reOffsetImg.action, StandardReportTraceIntegrityAction_getTotalIntegrityRate.action, StandardReportTraceIntegrityAction_summary.action, StandardReportTraceIntegrityAction_summaryExcel.action, newOption.action, reportForm.action, this.action
- exportación: StandardReportTraceIntegrityAction_summaryExcel.action
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelSelectVehicle, labelSelecttime, labelarmType, selectName, selecttime, sysuserLogDate
### StatisticalReports/vehi_pos_passrate.html
- menú: tongji>pos_analy>pos-passrate (privi=-) «RPT de velocidad de posicionamiento del vehículo» ?rtype=2&objectType=1
- - · paginación: sí · charts: -
- js: newSearchOption.js, vehi_pos_passrate.js
- columnas (15): TODOS[type]; Por favor Elegir Usuario[]; Indice[]; Placa[]; Empresa[]; Color de Placa[]; date[]; NO indeterminado[]; Error Nº. de latitud y longitud[]; Error de velocidad Nº.[]; Error alto Nº.[]; Error de dirección Nº.[]; Number_of_time_errors[]; Total GPS[]; Tasa de posicionamiento[]
- endpoints: /report/StandardReportPasRateAction_detail.action, /report/StandardReportPasRateAction_detailExcel.action, /report/StandardReportPasRateAction_getTotalPosPassrateRate.action, StandardReportMediaAction_reOffsetImg.action, StandardReportPasRateAction_detail.action, StandardReportPasRateAction_detailExcel.action, StandardReportPasRateAction_getTotalPosPassrateRate.action, newOption.action, reportForm.action, this.action
- exportación: StandardReportPasRateAction_detailExcel.action
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelSelectVehicle, labelSelecttime, labelarmType, selectName, selecttime, sysuserLogDate
### StatisticalReports/vehicleArmSummary_subiao.html
- menú: safety>subiaoarmSummary>subiao-vehicleArm-report (privi=-) «Análisis de alarma del vehículo» ?
- CHINA? · paginación: sí · charts: echarts
- js: vehicleArmSummary_subiao.js
- columnas (16): Todos[]; Indice[]; Placa[]; Número de alarma / 100KM[]; Alarma total[]; Distancia total[]; Empresa[]; Hora de Alarma[]; Controlador[]; Velocidad[]; Tipo de Alarma[]; Altura (m)[]; Longitud[]; Latitud[]; Domicilio[]; Estado[]
- endpoints: /report/StandardReportAlarmSuBiao_getVehicleArmAnalyze.action, /report/StandardReportAlarmSuBiao_getVehicleArmAnalyzeForCharts.action, /report/StandardReportAlarmSuBiao_getVehicleArmDetail.action, /report/StandardReportAlarmSuBiao_vehicleArmAnalyzeExcelNew.action, /report/StandardReportAlarmSuBiao_vehicleArmDetailExcel.action, StandardReportAlarmSuBiao_getVehicleArmAnalyze.action, StandardReportAlarmSuBiao_getVehicleArmAnalyzeForCharts.action, StandardReportAlarmSuBiao_getVehicleArmDetail.action, StandardReportAlarmSuBiao_vehicleArmAnalyzeExcelNew.action, StandardReportAlarmSuBiao_vehicleArmDetailExcel.action, reportForm.action
- exportación: StandardReportAlarmSuBiao_vehicleArmAnalyzeExcelNew.action, StandardReportAlarmSuBiao_vehicleArmDetailExcel.action
- filtros(ids): alarmTypeTree, begintime, chatType, endtime, labelBegintime, labelEndtime, labelSelectVehicle, labelSelecttime, labelarmType, selName, selectName, selecttime, sysuserLogDate, vehiIdnos, vehicleArmDetailTable, vehicleArmSummaryTable, vehicleList, vehicle_tree
### StatisticalReports/vehicleAudio_detail.html
- menú: tongji>media>vehicleAudio-detail (privi=-) «Audio (new)» ?rtype=1&objectType=1
- - · paginación: n/d · charts: -
- js: vehicleAudios_detail.js
- columnas (3): Exportar zip[]; TODOS[]; Seleccionar[]
- endpoints: StandardReportMediaAction_audioList.action, StandardReportMediaAction_getMedia.action, StandardReportMediaAction_zipdownload.action, reportForm.action
- exportación: —
- filtros(ids): alarmTypeTree, armTypeTree, begintime, endtime, labelBegintime, labelEndtime, labelSelectVehicle, labelSelecttime, labelarmType, nFileType, selName, selectName, selecttime, sysuserLogDate, vehiIdnos, vehicleList, vehiclePhotos
### StatisticalReports/vehicleModify_detail.html
- menú: tongji>online>vehicleModify-detail (privi=-) «Mantenimiento del vehículo y registros de cambio» ?rtype=2
- - · paginación: sí · charts: -
- js: newSearchOption.js, vehicleModify_detail.js
- columnas (13): TODOS[type]; Por favor Elegir Usuario[]; Indice[]; Placa[]; Color de Placa[]; Empresa[]; Flota[]; device_idno[]; Cambiar contenido[]; Cambiar hora[]; report_deviceModify_change_account[]; Cambiar persona[]; Cambiar Detalle[]
- endpoints: /report/StandardReportVehicleModifyAction_detail.action, /report/StandardReportVehicleModifyAction_detailExcel.action, StandardReportMediaAction_reOffsetImg.action, StandardReportVehicleModifyAction_detail.action, StandardReportVehicleModifyAction_detailExcel.action, newOption.action, reportForm.action, this.action
- exportación: StandardReportVehicleModifyAction_detailExcel.action
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelSelectVehicle, labelSelecttime, labelType, selectName, selecttime, sysuserLogDate, vehicleModifyDetailTable
### StatisticalReports/vehicleOffline/vehicle_offline.html
- menú: tongji>login>vehicle_offline (privi=-) «Vehicle Offline Report» ?
- - · paginación: n/d · charts: -
- js: vehicle_offline.js
- columnas (14): Indice[index]; Placa[vehIdno]; Empresa[companyName]; Tiempo sin conexión[lastTime]; Tiempo Fuera de Linea[offlineTime]; Ubicación[stationByPosition]; Velocidad[speed]; Estado[status]; Consulta[]; Exportar zip[]; Exportar Excel[]; EXPORTAR[]; Todos[]; Hora[]
- endpoints: —
- exportación: —
- filtros(ids): —
### StatisticalReports/vehiclePhotos_detail.html
- menú: tongji>media>vehiclePhotos-detail (privi=-) «Photos (new)» ?rtype=2&objectType=1
- - · paginación: sí · charts: -
- js: vehiclePhotos_detail.js
- columnas (7): Exportar zip[]; Informar INFO de infracción[]; TODOS[]; Todos[]; Indice[]; Placa[]; photoCount[]
- endpoints: StandardReportMediaAction_photoList.action, StandardReportMediaAction_zipdownload.action, reportForm.action
- exportación: —
- filtros(ids): alarmDetailTable, alarmTypeTree, armTypeTree, begintime, endtime, labelBegintime, labelEndtime, labelSelectVehicle, labelSelecttime, labelarmType, nFileType, selName, selectName, selecttime, sysuserLogDate, vehiIdnos, vehicleList, vehiclePhotos
### StatisticalReports/vehiclePortrait.html
- menú: safety>subiaoarmPortrait>subiao-vehicleRiskPortrait (privi=-) «Riesgo del vehículo» ?
- - · paginación: n/d · charts: echarts
- js: layuiEx.js, safetyReportUtil.js, vehiclePortrait.js
- columnas (0): —
- etiquetas usadas (sin colModel; gráfica/layout propio): Tiempo Personalizado; Ayer; Ultimos 7 dias; Ultimo Mes; Condición de búsqueda; Sel Time; Finalizo; Sel Vehiculo; Seleccionar; Sel Emp.; Seleccionar el controlador; Consulta; Exportar; es; yyyy - M; ¡El formato del tiempo de consulta no es correcto!; ¡El sistema es anormal!; ¡La sesión ha expirado!; La solicitud es tiempo de espera!; ¡Petición anormal!; ¡Red anómala!; ¡Los parámetros de solicitud no son correctos!; ¡La información del servidor no existe!; ¡El tipo de servidor no es correcto!; IDNO. ha sido usado!; ¡La información del dispositivo no existe!; ¡Se ha usado la cuenta!; ¡El cliente no existe!; ¡El cliente incluye usuarios! ¡No se puede eliminar!; ¡La contraseña anterior es incorrecta!; ¡La información del usuario no existe!; La información del rol no existe; ¡Se ha usado el nombre del rol!; ¡El usuario no tiene permiso!; ¡El vehículo no existe!; ¡El grupo no existe!; ¡Ocurrió la excepción de conexión a la base de datos!; ¡Nombre ha sido usado!; ¡La información no existe!; ¡Se ha utilizado el SSID del sitio de descarga!
- endpoints: /report/StandardReportAlarmSuBiao_getVehicleScore.action, StandardReportAlarmSuBiao_getVehicleScore.action
- exportación: —
- filtros(ids): alarmChart, alarmRankLeg, alarmsKm, begintime, date, dayAlarmLeg, driverLicheng, endTimeDiv, endtime, labelBeginTime, labelEndTime, labelSelectTime, labelVehicle, reportType, selectTimeDiv, sysuserLogDate, vedate, vehi, vehiName, vehiRankMom, vehi_sum, workTime
### StatisticalReports/vehicleSafetyReport.html
- menú: safety>subiaoarmReport>subiao-vehicleSafetyReport (privi=-) «Vehicle Safety Rpt» ?
- - · paginación: n/d · charts: echarts
- js: layuiEx.js, safetyReportUtil.js, vehicleSafetyReport.js
- columnas (5): Indice[id]; Nombre de alarma[name]; Número de alarmas[data]; Número de procesamiento de alarma[data1]; Número de alarmas[huanbi]
- endpoints: /report/StandardReportAlarmSuBiao_getVehiSafetyReportEx.action, StandardReportAlarmSuBiao_getVehiSafetyReportEx.action
- exportación: —
- filtros(ids): alarmEventVehiDistribution, alarmTable, begintime, date, endTimeDiv, endtime, kilometersOfAlarms, labelBeginTime, labelEndTime, labelSelectTime, labelVehicle, reportType, selectTimeDiv, sysuserLogDate, vedate, vehi, vehiName, vehi_sum, vehicleIndexChart, vehicleIndexLabel, vehicleIndexTrendLabel, vehicleScoreChart, vehicleScoreTrendLabel
### StatisticalReports/vehicleTypeSummary_subiao.html
- menú: safety>subiaoarmSummary>subiao-vehicleType-report (privi=-) «Vehicle Types Analysis» ?
- CHINA? · paginación: n/d · charts: -
- js: vehicleTypeSummary_subiao.js
- columnas (11): Indice[index]; Tipo de Vehiculo[vt]; Número de vehículo[vehiTotal]; Total de alarmas[alarmSum]; Número de procesamiento de alarma[alarmHandleSum]; Tasa de procesamiento de alarmas[handleRate]; average_response_time[handleTimeRate]; Consulta[]; EXPORTAR[]; Todos[]; TODOS[]
- endpoints: —
- exportación: —
- filtros(ids): alarmTypeTree
### StatisticalReports/vehicleVideo_detail.html
- menú: tongji>media>vehicleVideo-detail (privi=-) «Video (New)» ?rtype=1&objectType=1
- - · paginación: n/d · charts: -
- js: vehicleVideos_detail.js
- columnas (3): Exportar zip[]; TODOS[]; Seleccionar[]
- endpoints: StandardReportMediaAction_getMedia.action, StandardReportMediaAction_videoList.action, StandardReportMediaAction_zipdownload.action, reportForm.action
- exportación: —
- filtros(ids): alarmTypeTree, armTypeTree, begintime, endtime, labelBegintime, labelEndtime, labelSelectVehicle, labelSelecttime, labelarmType, nFileType, selName, selectName, selecttime, sysuserLogDate, vehiIdnos, vehicleList, vehiclePhotos, vehicleVideos
### StatisticalReports/vehicle_operation_monitoring_subiao.html
- menú: (no en menú: detalle/popup/dispatch)
- CHINA? · paginación: sí · charts: -
- js: vehicle_operation_monitoring_subiao.js
- columnas (33): TODOS[type]; TODOS[handleStatus]; TODOS[handleWay]; Todos[queryIdnos]; TODOS[reportStatus]; Unidad Segundos[alarmLength]; Indice[index]; Operador[operator]; Adjuntos Nº.[imgInfo]; Placa[vehiIdno]; Controlador[driverInfo]; Empresa[companyName]; Color de Placa[plateType]; Tipo de Alarma[armTypeStr]; Fuente de Alarma[alarmSource]; beginTime[armTimeStart]; Finalizo[armTimeEnd]; Duracion de Alarma[timeLength]; Altura inicial (m)[startGaodu]; Altura final (m)[endGaodu]; Iniciar latitud y longitud[startJingWei]; End Lat And Lon[endJingWei]; Posicion Inicial[startPosition]; Posición final[endPosition]; Velocidad Inicial[startSpeed]; Velocidad Final[endSpeed]; Info de Alarma[armInfoDesc]; Estado del informe[picId]; Estado[handleStatus]; Usuario[handleuser]; Contenido[handleContent]; Método de procesamiento[handleWay]; Tiempo de Manejo[handleTime]
- endpoints: /report/StandardReportAlarmSuBiao_detail.action, /report/StandardReportAlarmSuBiao_detailExcel.action, StandardReportAlarmSuBiao_detail.action, StandardReportAlarmSuBiao_detailExcel.action, reportForm.action
- exportación: StandardReportAlarmSuBiao_detailExcel.action
- filtros(ids): alarmDetailTable, begintime, endtime, labelAlarmStatus, labelBegintime, labelEndtime, labelSelecttime, labelVehicle, labelarmType, selectQuery, selecttime, sysuserLogDate

## SupervisionReportChengWei (7 páginas)

### SupervisionReportChengWei/supervision_alarm.html
- menú: tongji>supervisionReportChengWei>supervision_chengwei_offline (privi=-) «Procesamiento de desplazamiento sin conexión» ?rtype=2&pageType=2; tongji>supervisionReportChengWei>supervision_chengwei_tired (privi=-) «Procesamiento de conducción por fatiga» ?rtype=2&pageType=3; tongji>supervisionReportChengWei>supervision_chengwei_night (privi=-) «Procesamiento de operaciones matutinas» ?rtype=2&pageType=4
- CHINA? · paginación: sí · charts: -
- js: supervision_alarm.js
- columnas (39): TODOS[handleStatus]; TODOS[handleWay]; TODOS[reportStatus]; Unidad Segundos[alarmLength]; Porcentaje[overspeedRatio]; Indice[index]; Operador[operator]; Nombre[vehiName]; Controlador[driverInfo]; Empresa[companyName]; Flota[fleetName]; Color de Placa[plateType]; Tipo de Alarma[armTypeStr]; Fuente de Alarma[alarmSource]; Inicio[armTimeStart]; Finalizo[armTimeEnd]; Velocidad máxima[maxSpeed]; Valor límite de velocidad[overspeedLimit]; speed_ratio[overspeedRatio]; Sobrevelocidad larga[timeLength]; Duracion de Alarma[timeLength]; Velocidad Inicial[startSpeed]; Velocidad Final[endSpeed]; huaBaoHead_avgSpeed[avgSpeed]; report_startDriveRecorderSpeed[startDriveRecorderSpeed]; report_endDriveRecorderSpeed[endDriveRecorderSpeed]; Kilometraje Inicial[startLiCheng]; Kilometraje Final[endLiCheng]; Kilometraje[liCheng]; Posicion Inicial[startPosition]; Posición final[endPosition]; Info de Alarma[armInfoDesc]; Estado del informe[picId]; Estado[handleStatus]; Usuario[handleuser]; Contenido[handleContent]; Método de procesamiento[handleWay]; Tiempo de Manejo[handleTime]; Manejo de Lote[]
- endpoints: /report/StandardReportAlarmAction_detail.action, /report/StandardReportAlarmAction_detailExcelModel.action, /report/StandardReportAlarmAction_getKeyAlarmConfigEx.action, /report/StandardReportAlarmAction_rocessingReport.action, StandardPositionAction_saveAlarmHandle.action, StandardReportAlarmAction_detail.action, StandardReportAlarmAction_detailExcelModel.action, StandardReportAlarmAction_getKeyAlarmConfigEx.action, StandardReportAlarmAction_rocessingReport.action
- exportación: StandardReportAlarmAction_detailExcelModel.action
- filtros(ids): alarmDetailTable, alarmTypeTree, begintime, endtime, labelAlarmLength, labelAlarmStatus, labelBegintime, labelEndtime, labelSelectVel, labelSelecttime, labelStatus, labelVehicle, labelarmType, selectDevice, selectVehName, selecttime, sysuserLogDate, type
### SupervisionReportChengWei/supervision_alarmEx.html
- menú: tongji>supervisionReportChengWei>supervision_chengwei_speed (privi=-) «Procesamiento de exceso de velocidad» ?rtype=2&pageType=5
- CHINA? · paginación: sí · charts: -
- js: supervision_alarm.js
- columnas (39): TODOS[handleStatus]; TODOS[handleWay]; TODOS[reportStatus]; Unidad Segundos[alarmLength]; Porcentaje[overspeedRatio]; Indice[index]; Operador[operator]; Nombre[vehiName]; Controlador[driverInfo]; Empresa[companyName]; Flota[fleetName]; Color de Placa[plateType]; Tipo de Alarma[armTypeStr]; Fuente de Alarma[alarmSource]; Inicio[armTimeStart]; Finalizo[armTimeEnd]; Velocidad máxima[maxSpeed]; Valor límite de velocidad[overspeedLimit]; speed_ratio[overspeedRatio]; Sobrevelocidad larga[timeLength]; Duracion de Alarma[timeLength]; Velocidad Inicial[startSpeed]; Velocidad Final[endSpeed]; huaBaoHead_avgSpeed[avgSpeed]; report_startDriveRecorderSpeed[startDriveRecorderSpeed]; report_endDriveRecorderSpeed[endDriveRecorderSpeed]; Kilometraje Inicial[startLiCheng]; Kilometraje Final[endLiCheng]; Kilometraje[liCheng]; Posicion Inicial[startPosition]; Posición final[endPosition]; Info de Alarma[armInfoDesc]; Estado del informe[picId]; Estado[handleStatus]; Usuario[handleuser]; Contenido[handleContent]; Método de procesamiento[handleWay]; Tiempo de Manejo[handleTime]; Manejo de Lote[]
- endpoints: /report/StandardReportAlarmAction_detail.action, /report/StandardReportAlarmAction_detailExcelModel.action, /report/StandardReportAlarmAction_getKeyAlarmConfigEx.action, /report/StandardReportAlarmAction_rocessingReport.action, StandardPositionAction_saveAlarmHandle.action, StandardReportAlarmAction_detail.action, StandardReportAlarmAction_detailExcelModel.action, StandardReportAlarmAction_getKeyAlarmConfigEx.action, StandardReportAlarmAction_rocessingReport.action
- exportación: StandardReportAlarmAction_detailExcelModel.action
- filtros(ids): alarmDetailTable, alarmTypeTree, begintime, endtime, labelAlarmLength, labelAlarmStatus, labelBegintime, labelEndtime, labelSelectVel, labelSelecttime, labelVehicle, labelarmType, selectDevice, selectVehName, selecttime, sysuserLogDate, type
### SupervisionReportChengWei/supervision_overSpeed_summary.html
- menú: tongji>supervisionReportChengWei>supervision_chengwei_speed_summary (privi=-) «Resumen de exceso de velocidad del vehículo» ?rtype=2
- CHINA? · paginación: sí · charts: echarts
- js: supervision_overSpeed_summary.js
- columnas (6): Unidad Segundos[]; Porcentaje[]; Indice[]; Placa[]; Empresa[]; Color de Placa[]
- endpoints: /report/StandardSupervisionReportChengWeiAction_listDailySummaryAlarm2.action, StandardSupervisionReportChengWeiAction_listDailySummaryAlarm2.action, StandardSupervisionReportChengWeiAction_vehicleSpeedExcel.action, reportForm.action
- exportación: StandardSupervisionReportChengWeiAction_vehicleSpeedExcel.action
- filtros(ids): alarmDetailTable, begintime, endtime, labelAlarmLength, labelBegintime, labelEndtime, labelSelecttime, labelVehicle, selectDevice, selecttime, sysuserLogDate
### SupervisionReportChengWei/supervision_overSpeed_summary_company.html
- menú: tongji>supervisionReportChengWei>supervision_chengwei_speed_summary_com (privi=-) «Resumen de exceso de velocidad de la empresa» ?
- CHINA? · paginación: sí · charts: echarts
- js: supervision_overSpeed_summary_company.js
- columnas (3): Indice[]; Empresa[]; Total de vehículos[]
- endpoints: /report/StandardSupervisionReportChengWeiAction_exportExcel.action, /report/StandardSupervisionReportChengWeiAction_listDailySummaryAlarm.action, StandardSupervisionReportChengWeiAction_exportExcel.action, StandardSupervisionReportChengWeiAction_listDailySummaryAlarm.action, reportForm.action
- exportación: StandardSupervisionReportChengWeiAction_exportExcel.action
- filtros(ids): alarmDetailTable, begintime, endtime, labelBegintime, labelEndtime, labelSelecttime, labelVehicle, selectDevice, selecttime, sysuserLogDate
### SupervisionReportChengWei/supervision_unonline.html
- menú: tongji>supervisionReportChengWei>supervision_chengwei_unline (privi=-) «Vehículos fuera de línea» ?
- CHINA? · paginación: sí · charts: -
- js: supervision_unonline.js
- columnas (10): Todos[]; Unidad Segundos[]; Indice[]; Placa[]; Empresa[]; Color de Placa[]; Hora de inicio[]; Última vez[]; Tiempo sin conexión[]; Última ubicación[]
- endpoints: /report/StandardSupervisionReportChengWeiAction_exportExcel.action, /report/StandardSupervisionReportChengWeiAction_listVehicleUnonlineSummary.action, StandardSupervisionReportChengWeiAction_exportExcel.action, StandardSupervisionReportChengWeiAction_listVehicleUnonlineSummary.action, reportForm.action
- exportación: StandardSupervisionReportChengWeiAction_exportExcel.action
- filtros(ids): labelSelectDriver, labellasttime, labeltime, selectName, selectdate, sysuserLogDate, vehicleList
### SupervisionReportChengWei/supervision_violation.html
- menú: tongji>supervisionReportChengWei>supervision_chengwei_violation (privi=-) «Resumen de infracciones de vehículos» ?rtype=2
- CHINA? · paginación: sí · charts: -
- js: supervision_violation.js
- columnas (4): Indice[]; Placa[]; Empresa[]; Color de Placa[]
- endpoints: /report/StandardSupervisionReportChengWeiAction_exportExcel.action, /report/StandardSupervisionReportChengWeiAction_listDailySummaryAlarm.action, StandardSupervisionReportChengWeiAction_exportExcel.action, StandardSupervisionReportChengWeiAction_listDailySummaryAlarm.action, reportForm.action
- exportación: StandardSupervisionReportChengWeiAction_exportExcel.action
- filtros(ids): alarmDetailTable, alarmTypeTree, begintime, endtime, labelBegintime, labelEndtime, labelSelecttime, labelVehicle, labelarmType, selectDevice, selecttime, sysuserLogDate, type
### SupervisionReportChengWei/supervision_violation_company.html
- menú: tongji>supervisionReportChengWei>supervision_chengwei_violation_com (privi=-) «Resumen de infracciones de la empresa» ?
- CHINA? · paginación: sí · charts: -
- js: supervision_violation_company.js
- columnas (3): Indice[]; Empresa[]; Total de vehículos[]
- endpoints: /report/StandardSupervisionReportChengWeiAction_exportExcel.action, /report/StandardSupervisionReportChengWeiAction_listDailySummaryAlarm.action, StandardSupervisionReportChengWeiAction_exportExcel.action, StandardSupervisionReportChengWeiAction_listDailySummaryAlarm.action, reportForm.action
- exportación: StandardSupervisionReportChengWeiAction_exportExcel.action
- filtros(ids): alarmDetailTable, alarmTypeTree, begintime, endtime, labelBegintime, labelEndtime, labelSelecttime, labelVehicle, labelarmType, selectDevice, selecttime, sysuserLogDate, type

## safeStatisticalReports (1 páginas)

### safeStatisticalReports/comprehensiveKeyAlarm/comprehensiveSafeKeyAlarmReport.html
- menú: safety>subiaoAlarmHandle>comprehensiveSafeKeyAlarmReport (privi=-) «Comprehensive Key Alarm RPT» ?
- - · paginación: sí · charts: -
- js: comprehensiveKeyAlarmReport.js
- columnas (26): TODOS[handleStatus]; TODOS[reportStatus]; Todos[queryIdnos]; Indice[index]; Placa[vehiIdno]; Controlador[driverInfo]; Empresa[companyName]; Color de Placa[plateType]; Tipo de Vehiculo[vehicleType]; Tipo de Alarma[armTypeStr]; Nivel de alarma[alramLeave]; Inicio[armTimeStart]; Finalizo[armTimeEnd]; Duracion de Alarma[timeLength]; Velocidad Inicial[startSpeed]; Velocidad Final[endSpeed]; Posicion Inicial[startPosition]; Posición final[endPosition]; Estado[handleStatus]; Usuario[handleuser]; Contenido[handleContent]; Método de procesamiento[handleWay]; Tiempo de Manejo[handleTime]; Manejo de Lote[]; Generar ticket[]; Operador[]
- endpoints: /report/StandardReportAlarmSuBiao_detail.action, /report/StandardReportAlarmSuBiao_detailExcelHuanQi.action, StandardReportAlarmSuBiao_detail.action, StandardReportAlarmSuBiao_detailExcelHuanQi.action, StandardServerAction_getComprehenKeyAlarmConfig.action, reportForm.action
- exportación: StandardReportAlarmSuBiao_detailExcelHuanQi.action
- filtros(ids): alarmDetailTable, alarmTypeTree, begintime, endtime, labelAlarmStatus, labelBegintime, labelEndtime, labelSelectVel, labelSelecttime, labelVehicle, labelarmType, selectQuery, selectVehName, selecttime, sysuserLogDate

## wisdomCarManagement (104 páginas)

### wisdomCarManagement/Agent_working_status_monitoring.html
- menú: wisdomCar>Order_monitoring>Agent_working_status_monitoring (privi=-) «Agent working status monitoring» ?
- CHINA? · paginación: sí · charts: -
- js: Agent_working_status_monitoring.js
- columnas (9): Operador[]; Indice[]; Cuenta de Ingreso[]; Situación en línea[]; Nombre[]; Tipo de cuenta[]; Validez[]; Estado[]; Actualizar Hora[]
- endpoints: StandardUserAction_excel.action, StandardUserAction_loadUsers.action, StandardUserAction_savePermitNew.action
- exportación: —
- filtros(ids): —
### wisdomCarManagement/Anti_hijacking_alarm_report.html
- menú: wisdomCar>alarmStatistics>Anti_hijacking_alarm_report (privi=-) «Anti-hijacking alarm report» ?rtype=2&pageType=1; wisdomCar>alarmStatistics>Vehicle_anti_theft_alarm_report (privi=-) «Vehicle anti-theft alarm report» ?rtype=2&pageType=2; wisdomCar>alarmStatistics>Passenger_Alarm_Report (privi=-) «Passenger Alarm Report» ?rtype=2&pageType=3; wisdomCar>alarmStatistics>Passengers_not_wearing_masks_alarm_report (privi=-) «Passengers not wearing masks alarm report» ?rtype=2&pageType=4; wisdomCar>alarmStatistics>Driver_not_wearing_a_mask_alarm_report (privi=-) «Driver not wearing a mask alarm report» ?rtype=2&pageType=7; wisdomCar>alarmStatistics>Driver_temperature_abnormality_alarm_report (privi=-) «Driver's temperature abnormality alarm report» ?rtype=2&pageType=5; wisdomCar>alarmStatistics>Passenger_temperature_abnormality_alarm_report (privi=-) «Passenger temperature abnormality alarm report» ?rtype=2&pageType=6; wisdomCar>alarmStatistics>Passenger_does_not_hit_the_meter_alarm_report (privi=-) «Passenger does not hit the meter alarm report» ?rtype=2&pageType=8; wisdomCar>alarmStatistics>Power_outage_alarm_report (privi=-) «Power outage alarm report» ?rtype=2&pageType=9; wisdomCar>alarmStatistics>Alarm_report_of_unbuckled_safety_belt (privi=-) «Alarm report of unbuckled safety belt» ?rtype=2&pageType=10; wisdomCar>alarmStatistics>Illegal_boarding_and_alighting_alarm_report (privi=-) «Illegal boarding and alighting alarm report» ?rtype=2&pageType=11
- CHINA? · paginación: sí · charts: -
- js: Anti_hijacking_alarm_report.js
- columnas (27): TODOS[handleStatus]; TODOS[handleWay]; TODOS[reportStatus]; Unidad Segundos[alarmLength]; Indice[index]; Operador[operator]; Nombre[vehiName]; Controlador[driverInfo]; Empresa[companyName]; Color de Placa[plateType]; Tipo de Alarma[armTypeStr]; driver_temperature[driver_temperature]; Passenger_body_temperature[Passenger_body_temperature]; Fuente de Alarma[alarmSource]; Inicio[armTimeStart]; Finalizo[armTimeEnd]; Duracion de Alarma[timeLength]; Posicion Inicial[startPosition]; Posición final[endPosition]; Info de Alarma[armInfoDesc]; Estado del informe[picId]; Estado[handleStatus]; Usuario[handleuser]; Contenido[handleContent]; Método de procesamiento[handleWay]; Tiempo de Manejo[handleTime]; Manejo de Lote[]
- endpoints: /report/StandardReportAlarmAction_detail.action, /report/StandardReportAlarmAction_detailExcelModel.action, /report/StandardReportAlarmAction_rocessingReport.action, StandardPositionAction_saveAlarmHandle.action, StandardReportAlarmAction_detail.action, StandardReportAlarmAction_detailExcelModel.action, StandardReportAlarmAction_rocessingReport.action
- exportación: StandardReportAlarmAction_detailExcelModel.action
- filtros(ids): alarmDetailTable, armTypeDiv, begintime, endtime, labelAlarmLength, labelAlarmStatus, labelBegintime, labelEndtime, labelSelectVel, labelSelecttime, labelStatus, labelVehicle, labelarmType, selectDevice, selectVehName, selecttime, sysuserLogDate
### wisdomCarManagement/Assessment_score_monthly_statistics.html
- menú: wisdomCar>Driver_credit_assessment>Assessment_score_monthly_statistics (privi=-) «Monthly statistics of driver evaluation scores» ?
- CHINA? · paginación: sí · charts: -
- js: Assessment_score_monthly_statistics.js
- columnas (8): Indice[]; Nombre de Conductor[]; assessment_month[]; Versión del indicador[]; Points_deducted_in_the_current_month[]; Bonus_points_for_the_month[]; Score_of_the_month[]; Seleccionar[]
- endpoints: StandardDriverEvaluationAction_driverMonthlyStatistics.action, StandardDriverEvaluationAction_driverMonthlyStatisticsExcel.action, StandardDriverEvaluationAction_loadAllIndicatorVersion.action, reportForm.action
- exportación: StandardDriverEvaluationAction_driverMonthlyStatisticsExcel.action
- filtros(ids): alarmDetailTable, begintime, endtime, labelBegintime, labelEndtime, labelSelecttime, labelVehicle, selectDevice, selecttime, sysuserLogDate
### wisdomCarManagement/Capacity_Statistics_of_Key_Regions.html
- menú: wisdomCar>query_count>Capacity_Statistics_of_Key_Regions (privi=-) «Capacity Statistics of Key Regions» ?
- CHINA? · paginación: n/d · charts: echarts
- js: Capacity_Statistics_of_Key_Regions.js
- columnas (3): selection state[useType]; Región[]; Ingrese una consulta aproximada[]
- endpoints: StandardRegulatoryAuthoritiesAction_loadCompanyList.action
- exportación: —
- filtros(ids): begintime, groupTitle, name
### wisdomCarManagement/Capture_pictures.html
- menú: wisdomCar>Multimedia_management>Capture_pictures (privi=-) «Capture pictures» ?
- CHINA? · paginación: n/d · charts: -
- js: Capture_pictures.js
- columnas (8): Take_photos_immediately[]; Operador[]; Indice[]; Placa[]; captureTime[]; Canal[]; Estado[]; Capture_pictures[]
- endpoints: StandardLoginAction_getGateStoServer.action
- exportación: —
- filtros(ids): searchVehi, vehiTeamTree, vehicleTree
### wisdomCarManagement/Changes_in_corporate_reputation_over_the_years.html
- menú: wisdomCar>reputation_query_statistics>Changes_in_corporate_reputation_over_the_years (privi=-) «Cambios en la reputación corporativa a lo largo de los años» ?
- CHINA? · paginación: sí · charts: -
- js: Changes_in_corporate_reputation_over_the_years.js
- columnas (5): Todos[]; Indice[]; Operador[]; Nombre de Empresa[]; Seleccionar[]
- endpoints: StandardDriverEvaluationAction_loadAllIndicatorVersion.action, StandardIndexManageAction_creditFileExcel.action, StandardIndexManageAction_queryDrivers.action, reportForm.action
- exportación: StandardIndexManageAction_creditFileExcel.action
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelSelectDriver, labelSelecttime, selectName, selecttime, sysuserLogDate, vehicleList
### wisdomCarManagement/Changes_in_driver_credibility_over_years.html
- menú: wisdomCar>reputation_query_statistics>Changes_in_driver_credibility_over_the_years (privi=-) «Cambios en la credibilidad del conductor a lo largo de los años» ?
- CHINA? · paginación: sí · charts: -
- js: Changes_in_driver_credibility_over_years.js
- columnas (7): Todos[]; Indice[]; Operador[]; Nombre de Conductor[]; Info de Contacto[]; Empresa[]; Seleccionar[]
- endpoints: StandardDriverEvaluationAction_loadAllIndicatorVersion.action, StandardIndexManageAction_creditFileExcel.action, StandardIndexManageAction_queryDrivers.action, reportForm.action
- exportación: StandardIndexManageAction_creditFileExcel.action
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelSelectDriver, labelSelecttime, selectName, selecttime, sysuserLogDate, vehicleList
### wisdomCarManagement/Comparison_of_hailing_and_cruise_cars.html
- menú: wisdomCar>query_count>Comparison_of_hailing_and_cruise_cars (privi=-) «Comparison of car-hailing and cruise cars» ?
- CHINA? · paginación: n/d · charts: echarts
- js: layuiEx.js, Comparison_of_hailing_and_cruise_cars.js
- columnas (1): [th]
- endpoints: reportForm.action
- exportación: —
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelSelecttime, labelVehicle, selectDevice, selecttime, sysuserLogDate
### wisdomCarManagement/Corporate_annual_reputation_distribution.html
- menú: wisdomCar>reputation_query_statistics>Corporate_annual_reputation_distribution (privi=-) «Distribución de reputación anual corporativa» ?
- CHINA? · paginación: sí · charts: -
- js: Corporate_annual_reputation_distribution.js
- columnas (7): Todos[]; Indice[]; Nombre del ciclo[]; Nombre del rango de puntuación[]; Operador[]; Indefinido[]; Seleccionar[]
- endpoints: StandardDriverEvaluationAction_loadAllEvaluationCycle.action, StandardDriverEvaluationAction_loadAllIndicatorVersion.action, StandardIndexManageAction_creditFileExcel.action, StandardIndexManageAction_loadReputationDistribution.action, StandardIndexManageAction_queryDrivers.action, reportForm.action
- exportación: StandardIndexManageAction_creditFileExcel.action
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelSelectDriver, labelSelecttime, selectName, selecttime, sysuserLogDate, vehicleList
### wisdomCarManagement/Cross_regional_operation_schedule.html
- menú: wisdomCar>taxiSupervisionReport>Cross_regional_operation_schedule (privi=-) «Cross-regional operation schedule» ?
- CHINA? · paginación: sí · charts: -
- js: Cross_regional_operation_schedule.js
- columnas (10): Indice[]; Detalles del vehículo[]; Empresa[]; Tipo de Alarma[]; Fuente de Alarma[]; Región[]; Inicio[]; Finalizo[]; Duracion de Alarma[]; Info de Alarma[]
- endpoints: StandardTaxiSupervisionAction_detail.action, StandardTaxiSupervisionAction_detailExcel.action, StandardTaxiSupervisionAction_detailVehicle.action, reportForm.action
- exportación: StandardTaxiSupervisionAction_detailExcel.action
- filtros(ids): alarmDetailTable, begintime, endtime, labelBegintime, labelEndtime, labelSelecttime, labelVehicle, selectDevice, selecttime, sysuserLogDate
### wisdomCarManagement/Driver_Credit_File.html
- menú: wisdomCar>reputation_query_statistics>Driver_Credit_File (privi=-) «Archivo de crédito del conductor» ?
- CHINA? · paginación: sí · charts: -
- js: Driver_Credit_File.js
- columnas (13): Todos[]; Indice[]; Operador[]; Nombre de Conductor[]; Plan de evaluación[]; Ciclo de evaluación[]; Versión del indicador[]; Puntuación inicial[]; Puntaje de evaluación[]; Nivel de evaluación[]; Hora de evaluación[]; Hora de archivo[]; Seleccionar[]
- endpoints: StandardDriverEvaluationAction_loadAllEvaluationCycle.action, StandardIndexManageAction_creditFileExcel.action, StandardIndexManageAction_queryCreditFile.action, reportForm.action
- exportación: StandardIndexManageAction_creditFileExcel.action
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelSelectDriver, labelSelecttime, selectName, selecttime, sysuserLogDate, vehicleList
### wisdomCarManagement/Driver_annual_reputation_distribution.html
- menú: wisdomCar>reputation_query_statistics>Driver_annual_reputation_distribution (privi=-) «Distribución de la reputación anual del conductor» ?
- CHINA? · paginación: sí · charts: -
- js: Driver_annual_reputation_distribution.js
- columnas (7): Todos[]; Indice[]; Nombre del ciclo[]; Nombre del rango de puntuación[]; Operador[]; Indefinido[]; Seleccionar[]
- endpoints: StandardDriverEvaluationAction_loadAllEvaluationCycle.action, StandardDriverEvaluationAction_loadAllIndicatorVersion.action, StandardIndexManageAction_creditFileExcel.action, StandardIndexManageAction_loadReputationDistribution.action, StandardIndexManageAction_queryDrivers.action, reportForm.action
- exportación: StandardIndexManageAction_creditFileExcel.action
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelSelectDriver, labelSelecttime, selectName, selecttime, sysuserLogDate, vehicleList
### wisdomCarManagement/Driver_credit_information_release.html
- menú: wisdomCar>Credit_information_release>Driver_credit_information_release (privi=-) «Liberación de información crediticia del conductor» ?
- CHINA? · paginación: sí · charts: -
- js: Driver_credit_information_release.js
- columnas (9): Exportar XML[]; Agregar[]; Operador[]; Indice[]; Nombre de Conductor[]; Título[]; Tipo[]; Descripción[]; Resultados de la evaluación[]
- endpoints: StandardIndexManageAction_creditInformationExcel.action, StandardIndexManageAction_creditInformationXml.action, StandardIndexManageAction_delEvaluationItems.action, StandardIndexManageAction_queryCreditInformation.action, reportForm.action
- exportación: StandardIndexManageAction_creditInformationExcel.action
- filtros(ids): alarmSummaryTable, begintime, endtime, labelBegintime, labelEndtime, labelSelectDriver, labelSelecttime, selectDevice, selecttime, sysuserLogDate
### wisdomCarManagement/Driver_evaluation_cycle.html
- menú: wisdomCar>Driver_credit_assessment>Driver_evaluation_cycle (privi=-) «Ciclo de evaluación del controlador» ?
- CHINA? · paginación: sí · charts: -
- js: Driver_evaluation_cycle.js
- columnas (8): Agregar[]; Nombre de búsqueda[]; Operador[]; Indice[]; Nombre del ciclo[]; Descripcion[]; Hora de inicio de la evaluación[]; Hora de finalización de la evaluación[]
- endpoints: StandardDriverEvaluationAction_delEvaluationCycle.action, StandardDriverEvaluationAction_loadEvaluationCycle.action
- exportación: —
- filtros(ids): driverInfoTable
### wisdomCarManagement/Driver_evaluation_plan_management.html
- menú: wisdomCar>Driver_credit_assessment>Driver_evaluation_plan_management (privi=-) «Gestión del plan de evaluación del conductor» ?
- CHINA? · paginación: sí · charts: -
- js: Driver_evaluation_plan_management.js
- columnas (11): Agregar[]; Nombre de búsqueda[]; Operador[]; Indice[]; Nombre del plan de evaluación[]; Versión del indicador[]; Ciclo de evaluación[]; Si ejecutar[]; Fundador[]; create_time[]; Notas[]
- endpoints: StandardDriverEvaluationAction_delEvaluationPlan.action, StandardDriverEvaluationAction_implementationPlan.action, StandardDriverEvaluationAction_loadEvaluationPlan.action
- exportación: —
- filtros(ids): driverInfoTable
### wisdomCarManagement/Driver_evaluation_result_management.html
- menú: wisdomCar>Driver_credit_assessment>Driver_evaluation_result_management (privi=-) «Gestión de resultados de la evaluación del conductor» ?
- CHINA? · paginación: sí · charts: -
- js: Driver_evaluation_result_management.js
- columnas (11): Todos[]; Operador[]; Indice[]; Plan de evaluación[]; Ciclo de evaluación[]; Versión del indicador[]; Controlador[]; Puntuación inicial[]; Puntaje de evaluación[]; Nivel de evaluación[]; Hora de evaluación[]
- endpoints: StandardDriverEvaluationAction_archive.action, StandardDriverEvaluationAction_evaluationResultsExcel.action, StandardDriverEvaluationAction_queryEvaluationResults.action, StandardDriverEvaluationAction_reevaluation.action, reportForm.action
- exportación: StandardDriverEvaluationAction_evaluationResultsExcel.action
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelSelectDriver, labelSelecttime, selName, selectName, selecttime, sysuserLogDate, vehiIdnos, vehicleList
### wisdomCarManagement/Driver_index_classification_management.html
- menú: wisdomCar>taxiDriverEvaluationReport>Driver_index_classification_management (privi=-) «Gestión de clasificación de índices de controladores» ?
- CHINA? · paginación: sí · charts: -
- js: Driver_index_classification_management.js
- columnas (10): Agregar[]; Nombre de búsqueda[]; Operador[]; Indice[]; Nombre de clase de indicador[]; Tipo[]; Versión del indicador[]; Total_score_number[]; Puntuación asignada[]; Notas[]
- endpoints: StandardDriverEvaluationAction_delIndexClassification.action, StandardDriverEvaluationAction_loadIndexClassification.action
- exportación: —
- filtros(ids): driverInfoTable
### wisdomCarManagement/Driver_index_item_management.html
- menú: wisdomCar>taxiDriverEvaluationReport>Driver_index_item_management (privi=-) «Gestión de elementos del índice del controlador» ?
- CHINA? · paginación: sí · charts: -
- js: Driver_index_item_management.js
- columnas (12): Agregar[]; Nombre de búsqueda[]; Operador[]; Indice[]; Nombre del elemento de índice[]; Tipo[]; Clasificación de índice[]; Total_score_number[]; Atributos de puntuación[]; Método de medición[]; Valor de puntuación[]; Descripción de la calificación[]
- endpoints: StandardDriverEvaluationAction_delIndexItemName.action, StandardDriverEvaluationAction_loadIndexItem.action
- exportación: —
- filtros(ids): driverInfoTable
### wisdomCarManagement/Driver_indicator_version_management.html
- menú: wisdomCar>taxiDriverEvaluationReport>Driver_indicator_version_management (privi=-) «Gestión de versiones del índice de evaluación del controlador» ?
- CHINA? · paginación: sí · charts: -
- js: Driver_indicator_version_management.js
- columnas (9): Agregar[]; Nombre de búsqueda[]; Operador[]; Indice[]; Nombre de Version[]; Puntuación inicial[]; Puntuación asignada[]; Tipo de versión[]; Notas[]
- endpoints: StandardDriverEvaluationAction_delIndicatorVersion.action, StandardDriverEvaluationAction_loadIndicatorVersion.action
- exportación: —
- filtros(ids): driverInfoTable
### wisdomCarManagement/Driver_warning_analysis.html
- menú: wisdomCar>Driver_credit_abnormal_warning>Driver_warning_analysis (privi=-) «Análisis de advertencias del conductor» ?
- CHINA? · paginación: sí · charts: -
- js: Driver_warning_analysis.js
- columnas (9): Todos[]; Indice[]; Nombre de Conductor[]; Versión del indicador[]; Clasificación de índice[]; Número de eventos de advertencia[]; Puntuación media de los eventos de alerta temprana[]; Puntuación total de los eventos de alerta temprana[]; Seleccionar[]
- endpoints: StandardDriverEvaluationAction_loadAllEvaluationCycle.action, StandardIndexManageAction_warningAnalysis.action, StandardIndexManageAction_warningAnalysisExcel.action, reportForm.action
- exportación: StandardIndexManageAction_warningAnalysisExcel.action
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelSelectDriver, labelSelecttime, selectName, selecttime, sysuserLogDate, vehicleList
### wisdomCarManagement/Driver_warning_monitoring.html
- menú: wisdomCar>Driver_credit_abnormal_warning>Driver_warning_monitoring (privi=-) «Supervisión de advertencias del conductor» ?
- CHINA? · paginación: sí · charts: -
- js: Driver_warning_monitoring.js
- columnas (11): Todos[]; Operador[]; Indice[]; Nombre de Conductor[]; Nombre del umbral de alerta temprana[]; Versión del indicador[]; Clasificación de índice[]; Total_score_number[]; Puntuación de alerta temprana[]; Total Add Score[]; Deducción total de la categoría del índice[]
- endpoints: StandardIndexManageAction_queryWarningMonitoring.action, StandardIndexManageAction_warningMonitoringExcel.action, StandardIndexManageAction_warningReminder.action, reportForm.action
- exportación: StandardIndexManageAction_warningMonitoringExcel.action
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelSelectDriver, labelSelecttime, selName, selectName, selecttime, sysuserLogDate, vehiIdnos, vehicleList
### wisdomCarManagement/Driver_warning_threshold_setting.html
- menú: wisdomCar>Driver_credit_abnormal_warning>Driver_warning_threshold_setting (privi=-) «Configuración del umbral de advertencia del conductor» ?
- CHINA? · paginación: sí · charts: -
- js: Driver_warning_threshold_setting.js
- columnas (11): Agregar[]; Nombre de búsqueda[]; Operador[]; Indice[]; Nombre del umbral de alerta temprana[]; Puntuación de alerta temprana[]; Versión del indicador[]; Clasificación de índice[]; Tipo de recordatorio[]; Fundador[]; Notas[]
- endpoints: StandardIndexManageAction_delWarningThreshold.action, StandardIndexManageAction_loadWarningThreshold.action
- exportación: —
- filtros(ids): driverInfoTable
### wisdomCarManagement/Enterprise_Violation_Statistics_905.html
- menú: wisdomCar>Enterprise_violation_management>Enterprise_Violation_Statistics (privi=-) «Estadísticas de infracciones empresariales» ?
- CHINA? · paginación: sí · charts: -
- js: Enterprise_Violation_Statistics_905.js
- columnas (9): Indice[]; Nombre de Empresa[]; Violating_traffic_line_signs[]; Violating_traffic_lights[]; overcrowding_overspeeding[]; License_is_not_compliant[]; Vehicle_not_compliant[]; Operational_services_are_not_compliant[]; Otro[]
- endpoints: reportForm.action
- exportación: —
- filtros(ids): alarmSummaryTable, begintime, endtime, labelBegintime, labelEndtime, labelSelectCompany, labelSelecttime, selectDevice, selecttime, sysuserLogDate
### wisdomCarManagement/Enterprise_credit_file.html
- menú: wisdomCar>reputation_query_statistics>Enterprise_credit_file (privi=-) «Archivo de crédito empresarial» ?
- CHINA? · paginación: sí · charts: -
- js: Enterprise_credit_file.js
- columnas (13): Todos[]; Indice[]; Operador[]; Compañía[]; Plan de evaluación[]; Ciclo de evaluación[]; Versión del indicador[]; Puntuación inicial[]; Puntaje de evaluación[]; Nivel de evaluación[]; Hora de evaluación[]; Hora de archivo[]; Seleccionar[]
- endpoints: StandardDriverEvaluationAction_loadAllEvaluationCycle.action, StandardIndexManageAction_creditFileExcel.action, StandardIndexManageAction_queryCreditFile.action, reportForm.action
- exportación: StandardIndexManageAction_creditFileExcel.action
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelSelectDriver, labelSelecttime, selectName, selecttime, sysuserLogDate, vehicleList
### wisdomCarManagement/Enterprise_credit_information_release.html
- menú: wisdomCar>Credit_information_release>Enterprise_credit_information_release (privi=-) «Publicación de información crediticia empresarial» ?
- CHINA? · paginación: sí · charts: -
- js: Enterprise_credit_information_release.js
- columnas (9): Exportar XML[]; Agregar[]; Operador[]; Indice[]; Compañía[]; Título[]; Tipo[]; Descripción[]; Resultados de la evaluación[]
- endpoints: StandardIndexManageAction_creditInformationExcel.action, StandardIndexManageAction_creditInformationXml.action, StandardIndexManageAction_delEvaluationItems.action, StandardIndexManageAction_queryCreditInformation.action, reportForm.action
- exportación: StandardIndexManageAction_creditInformationExcel.action
- filtros(ids): alarmSummaryTable, begintime, endtime, labelBegintime, labelEndtime, labelSelectDriver, labelSelecttime, selectDevice, selecttime, sysuserLogDate
### wisdomCarManagement/Enterprise_early_warning_monitoring.html
- menú: wisdomCar>Enterprise_credit_abnormal_warning>Enterprise_early_warning_monitoring (privi=-) «Monitoreo de alerta temprana empresarial» ?
- CHINA? · paginación: sí · charts: -
- js: Enterprise_early_warning_monitoring.js
- columnas (11): Todos[]; Operador[]; Indice[]; Compañía[]; Nombre del umbral de alerta temprana[]; Versión del indicador[]; Clasificación de índice[]; Total_score_number[]; Puntuación de alerta temprana[]; Total Add Score[]; Deducción total de la categoría del índice[]
- endpoints: StandardIndexManageAction_queryWarningMonitoring.action, StandardIndexManageAction_warningMonitoringExcel.action, StandardIndexManageAction_warningReminder.action, reportForm.action
- exportación: StandardIndexManageAction_warningMonitoringExcel.action
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelSelectDriver, labelSelecttime, selName, selectName, selecttime, sysuserLogDate, vehiIdnos, vehicleList
### wisdomCarManagement/Enterprise_evaluation_cycle.html
- menú: wisdomCar>Corporate_reputation_assessment>Enterprise_evaluation_cycle (privi=-) «Ciclo de evaluación empresarial» ?
- CHINA? · paginación: sí · charts: -
- js: Enterprise_evaluation_cycle.js
- columnas (8): Agregar[]; Nombre de búsqueda[]; Operador[]; Indice[]; Nombre del ciclo[]; Descripcion[]; Hora de inicio de la evaluación[]; Hora de finalización de la evaluación[]
- endpoints: StandardDriverEvaluationAction_delEvaluationCycle.action, StandardDriverEvaluationAction_loadEvaluationCycle.action
- exportación: —
- filtros(ids): driverInfoTable
### wisdomCarManagement/Enterprise_evaluation_plan_management.html
- menú: wisdomCar>Corporate_reputation_assessment>Enterprise_evaluation_plan_management (privi=-) «Gestión del plan de evaluación empresarial» ?
- CHINA? · paginación: sí · charts: -
- js: Enterprise_evaluation_plan_management.js
- columnas (11): Agregar[]; Nombre de búsqueda[]; Operador[]; Indice[]; Nombre del plan de evaluación[]; Versión del indicador[]; Ciclo de evaluación[]; Si ejecutar[]; Fundador[]; create_time[]; Notas[]
- endpoints: StandardDriverEvaluationAction_delEvaluationPlan.action, StandardDriverEvaluationAction_implementationPlan.action, StandardDriverEvaluationAction_loadEvaluationPlan.action
- exportación: —
- filtros(ids): driverInfoTable
### wisdomCarManagement/Enterprise_evaluation_result_management.html
- menú: wisdomCar>Corporate_reputation_assessment>Enterprise_evaluation_result_management (privi=-) «Gestión de resultados de evaluación empresarial» ?
- CHINA? · paginación: sí · charts: -
- js: Enterprise_evaluation_result_management.js
- columnas (11): Todos[]; Operador[]; Indice[]; Plan de evaluación[]; Ciclo de evaluación[]; Versión del indicador[]; Compañía[]; Puntuación inicial[]; Puntaje de evaluación[]; Nivel de evaluación[]; Hora de evaluación[]
- endpoints: StandardDriverEvaluationAction_archive.action, StandardDriverEvaluationAction_evaluationResultsExcel.action, StandardDriverEvaluationAction_queryEvaluationResults.action, StandardDriverEvaluationAction_reevaluation.action, reportForm.action
- exportación: StandardDriverEvaluationAction_evaluationResultsExcel.action
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelSelectDriver, labelSelecttime, selName, selectName, selecttime, sysuserLogDate, vehiIdnos, vehicleList
### wisdomCarManagement/Enterprise_index_classification_management.html
- menú: wisdomCar>Enterprise_evaluation_index_management>Enterprise_index_classification_management (privi=-) «Gestión de clasificación de índice empresarial» ?
- CHINA? · paginación: sí · charts: -
- js: Enterprise_index_classification_management.js
- columnas (10): Agregar[]; Nombre de búsqueda[]; Operador[]; Indice[]; Nombre de clase de indicador[]; Tipo[]; Versión del indicador[]; Total_score_number[]; Puntuación asignada[]; Notas[]
- endpoints: StandardDriverEvaluationAction_delIndexClassification.action, StandardDriverEvaluationAction_loadIndexClassification.action
- exportación: —
- filtros(ids): driverInfoTable
### wisdomCarManagement/Enterprise_index_item_management.html
- menú: wisdomCar>Enterprise_evaluation_index_management>Enterprise_index_item_management (privi=-) «Gestión de elementos de índice empresarial» ?
- CHINA? · paginación: sí · charts: -
- js: Enterprise_index_item_management.js
- columnas (12): Agregar[]; Nombre de búsqueda[]; Operador[]; Indice[]; Nombre del elemento de índice[]; Tipo[]; Clasificación de índice[]; Total_score_number[]; Atributos de puntuación[]; Método de medición[]; Valor de puntuación[]; Descripción de la calificación[]
- endpoints: StandardDriverEvaluationAction_delIndexItemName.action, StandardDriverEvaluationAction_loadIndexItem.action
- exportación: —
- filtros(ids): driverInfoTable
### wisdomCarManagement/Enterprise_index_version_management.html
- menú: wisdomCar>Enterprise_evaluation_index_management>Enterprise_index_version_management (privi=-) «Gestión de versiones del índice de evaluación empresarial» ?
- CHINA? · paginación: sí · charts: -
- js: Enterprise_index_version_management.js
- columnas (9): Agregar[]; Nombre de búsqueda[]; Operador[]; Indice[]; Nombre de Version[]; Puntuación inicial[]; Puntuación asignada[]; Tipo de versión[]; Notas[]
- endpoints: StandardDriverEvaluationAction_delIndicatorVersion.action, StandardDriverEvaluationAction_loadIndicatorVersion.action
- exportación: —
- filtros(ids): driverInfoTable
### wisdomCarManagement/Enterprise_violation_records.html
- menú: wisdomCar>Enterprise_violation_management>Enterprise_violation_records (privi=-) «Enterprise violation records» ?
- CHINA? · paginación: sí · charts: -
- js: Enterprise_violation_records.js
- columnas (13): Agregar[]; TODOS[]; Operador[]; Indice[]; Placa[]; Violator[]; Empresa[]; Violation_category[]; Violation_details[]; Tiempo de infracción[]; illegal_location[]; Entry_Time[]; Notas[]
- endpoints: reportForm.action
- exportación: —
- filtros(ids): alarmSummaryTable, begintime, endtime, labelBegintime, labelEndtime, labelSelectCompany, labelSelecttime, labelStatus, selectDevice, selecttime, sysuserLogDate
### wisdomCarManagement/Enterprise_warning_analysis.html
- menú: wisdomCar>Enterprise_credit_abnormal_warning>Enterprise_warning_analysis (privi=-) «Análisis de alerta temprana empresarial» ?
- CHINA? · paginación: sí · charts: -
- js: Enterprise_warning_analysis.js
- columnas (9): Todos[]; Indice[]; Compañía[]; Versión del indicador[]; Clasificación de índice[]; Número de eventos de advertencia[]; Puntuación media de los eventos de alerta temprana[]; Puntuación total de los eventos de alerta temprana[]; Seleccionar[]
- endpoints: StandardDriverEvaluationAction_loadAllEvaluationCycle.action, StandardIndexManageAction_warningAnalysis.action, StandardIndexManageAction_warningAnalysisExcel.action, reportForm.action
- exportación: StandardIndexManageAction_warningAnalysisExcel.action
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelSelectDriver, labelSelecttime, selectName, selecttime, sysuserLogDate, vehicleList
### wisdomCarManagement/Enterprise_warning_threshold_setting.html
- menú: wisdomCar>Enterprise_credit_abnormal_warning>Enterprise_warning_threshold_setting (privi=-) «Configuración del umbral de advertencia empresarial» ?
- CHINA? · paginación: sí · charts: -
- js: Enterprise_warning_threshold_setting.js
- columnas (11): Agregar[]; Nombre de búsqueda[]; Operador[]; Indice[]; Nombre del umbral de alerta temprana[]; Puntuación de alerta temprana[]; Versión del indicador[]; Clasificación de índice[]; Tipo de recordatorio[]; Fundador[]; Notas[]
- endpoints: StandardIndexManageAction_delWarningThreshold.action, StandardIndexManageAction_loadWarningThreshold.action
- exportación: —
- filtros(ids): driverInfoTable
### wisdomCarManagement/Exception_module_query/Exception_module_query.html
- menú: wisdomCar>Operation_statistics>Exception_module_query (privi=-) «Exception module query» ?
- CHINA? · paginación: sí · charts: -
- js: Exception_module_query.js
- columnas (6): Number_of_operations[queryType]; Indice[index]; Placa[vehiIdno]; Empresa[companyName]; Tipo de excepción[queryType]; quantity[quantity]
- endpoints: reportForm.action
- exportación: —
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelQueryType, labelSelectVel, labelSelecttime, labelVehicle, selectQuery, selectVehName, selecttime, sysuserLogDate
### wisdomCarManagement/Freight_plan_management.html
- menú: wisdomCar>Cruise_car_freight_management>Freight_plan_management (privi=-) «Gestión del plan de transporte» ?
- CHINA? · paginación: sí · charts: -
- js: Freight_plan_management.js
- columnas (11): Agregar[]; Nombre del proyecto[]; Operador[]; Indice[]; Información de la región[]; Tiempo de activación del parámetro[]; Precio inicial durante el día[]; Precio de inicio nocturno[]; Kilometraje inicial[]; Desde la noche[]; Parada nocturna[]
- endpoints: StandardFreightManageAction_delFreightPlan.action, StandardFreightManageAction_issuedVehicles.action, StandardFreightManageAction_loadFreightPlan.action
- exportación: —
- filtros(ids): driverInfoTable
### wisdomCarManagement/Group_operation_statistics/Group_operation_consolidation_statistics.html
- menú: wisdomCar>Operation_statistics>Group_operation_consolidation_statistics (privi=-) «Group operation consolidation statistics» ?
- CHINA? · paginación: n/d · charts: -
- js: layuiEx.js, Group_operation_statistics.js
- columnas (0): —
- páginas referenciadas (dispatcher): /808gps/wisdomCarManagement/Group_operation_statistics/Group_operation_statistics_month.html?consolidation=1, /808gps/wisdomCarManagement/Group_operation_statistics/Group_operation_statistics_summary.html?consolidation=1
- etiquetas usadas (sin colModel; gráfica/layout propio): Tiempo Personalizado; Ayer; Ultimos 7 dias; Ultimo Mes; Condición de búsqueda; Sel Time; Finalizo; Sel Vehiculo; Seleccionar; Sel Emp.; Seleccionar el controlador; Consulta; Exportar; es; yyyy - M; ¡El formato del tiempo de consulta no es correcto!; ¡El sistema es anormal!; ¡La sesión ha expirado!; La solicitud es tiempo de espera!; ¡Petición anormal!; ¡Red anómala!; ¡Los parámetros de solicitud no son correctos!; ¡La información del servidor no existe!; ¡El tipo de servidor no es correcto!; IDNO. ha sido usado!; ¡La información del dispositivo no existe!; ¡Se ha usado la cuenta!; ¡El cliente no existe!; ¡El cliente incluye usuarios! ¡No se puede eliminar!; ¡La contraseña anterior es incorrecta!; ¡La información del usuario no existe!; La información del rol no existe; ¡Se ha usado el nombre del rol!; ¡El usuario no tiene permiso!; ¡El vehículo no existe!; ¡El grupo no existe!; ¡Ocurrió la excepción de conexión a la base de datos!; ¡Nombre ha sido usado!; ¡La información no existe!; ¡Se ha utilizado el SSID del sitio de descarga!
- endpoints: —
- exportación: —
- filtros(ids): vehicle
### wisdomCarManagement/Group_operation_statistics/Group_operation_statistics.html
- menú: wisdomCar>Operation_statistics>Group_operation_statistics (privi=-) «Group operation statistics» ?
- CHINA? · paginación: n/d · charts: -
- js: layuiEx.js, Group_operation_statistics.js
- columnas (0): —
- páginas referenciadas (dispatcher): /808gps/wisdomCarManagement/Group_operation_statistics/Group_operation_statistics_daily.html, /808gps/wisdomCarManagement/Group_operation_statistics/Group_operation_statistics_month.html, /808gps/wisdomCarManagement/Group_operation_statistics/Group_operation_statistics_summary.html
- etiquetas usadas (sin colModel; gráfica/layout propio): Tiempo Personalizado; Ayer; Ultimos 7 dias; Ultimo Mes; Condición de búsqueda; Sel Time; Finalizo; Sel Vehiculo; Seleccionar; Sel Emp.; Seleccionar el controlador; Consulta; Exportar; es; yyyy - M; ¡El formato del tiempo de consulta no es correcto!; ¡El sistema es anormal!; ¡La sesión ha expirado!; La solicitud es tiempo de espera!; ¡Petición anormal!; ¡Red anómala!; ¡Los parámetros de solicitud no son correctos!; ¡La información del servidor no existe!; ¡El tipo de servidor no es correcto!; IDNO. ha sido usado!; ¡La información del dispositivo no existe!; ¡Se ha usado la cuenta!; ¡El cliente no existe!; ¡El cliente incluye usuarios! ¡No se puede eliminar!; ¡La contraseña anterior es incorrecta!; ¡La información del usuario no existe!; La información del rol no existe; ¡Se ha usado el nombre del rol!; ¡El usuario no tiene permiso!; ¡El vehículo no existe!; ¡El grupo no existe!; ¡Ocurrió la excepción de conexión a la base de datos!; ¡Nombre ha sido usado!; ¡La información no existe!; ¡Se ha utilizado el SSID del sitio de descarga!
- endpoints: —
- exportación: —
- filtros(ids): vehicle
### wisdomCarManagement/Group_operation_statistics/Group_operation_statistics_daily.html
- menú: (no en menú: detalle/popup/dispatch)
- CHINA? · paginación: sí · charts: -
- js: Group_operation_statistics_daily.js
- columnas (13): Indice[index]; Nombre de Empresa[companyName]; date[gPSDate]; Total de pedidos[totalNum]; Millaje estimado de la terminal[estimateAway]; Kilómetros de taxi[haveAway]; Millaje aéreo[nullAway]; Recargo por combustible[fuelSurcharge]; Tiempo de espera[waitTime]; Monto de la transacción[amount]; Recargo regional[regionalSurcharge]; Ingresos promedio[averageRevenue]; Valor de salida del kilómetro[kilometerOutputValue]
- endpoints: reportForm.action
- exportación: —
- filtros(ids): alarmDetailTable, begintime, endtime, labelBegintime, labelEndtime, labelSelecttime, labelVehicle, selectDevice, selecttime, sysuserLogDate
### wisdomCarManagement/Group_operation_statistics/Group_operation_statistics_month.html
- menú: (no en menú: detalle/popup/dispatch)
- CHINA? · paginación: sí · charts: -
- js: Group_operation_statistics_month.js
- columnas (13): Indice[index]; Nombre de Empresa[companyName]; Mes[gPSDate]; Total de pedidos[totalNum]; Millaje estimado de la terminal[estimateAway]; Kilómetros de taxi[haveAway]; Millaje aéreo[nullAway]; Recargo por combustible[fuelSurcharge]; Tiempo de espera[waitTime]; Monto de la transacción[amount]; Recargo regional[regionalSurcharge]; Ingresos promedio[averageRevenue]; Valor de salida del kilómetro[kilometerOutputValue]
- endpoints: reportForm.action
- exportación: —
- filtros(ids): alarmDetailTable, begintime, endtime, labelBegintime, labelEndtime, labelSelecttime, labelVehicle, selectDevice, selecttime, sysuserLogDate
### wisdomCarManagement/Group_operation_statistics/Group_operation_statistics_summary.html
- menú: (no en menú: detalle/popup/dispatch)
- CHINA? · paginación: sí · charts: -
- js: Group_operation_statistics_summary.js
- columnas (13): Indice[index]; Nombre de Empresa[companyName]; time_slot[gPSDate]; Total de pedidos[totalNum]; Millaje estimado de la terminal[estimateAway]; Kilómetros de taxi[haveAway]; Millaje aéreo[nullAway]; Recargo por combustible[fuelSurcharge]; Tiempo de espera[waitTime]; Monto de la transacción[amount]; Recargo regional[regionalSurcharge]; Ingresos promedio[averageRevenue]; Valor de salida del kilómetro[kilometerOutputValue]
- endpoints: reportForm.action
- exportación: —
- filtros(ids): alarmDetailTable, begintime, endtime, labelBegintime, labelEndtime, labelSelecttime, labelVehicle, selectDevice, selecttime, sysuserLogDate
### wisdomCarManagement/Historical_load_factor/Historical_load_factor.html
- menú: wisdomCar>Operation_statistics>Historical_load_factor_statistics (privi=-) «Historical load factor statistics» ?
- CHINA? · paginación: sí · charts: -
- js: Historical_load_factor.js
- columnas (6): Indice[]; Nombre de Empresa[]; time_slot[]; Number_of_heavy_vehicles[]; Number_of_empty_cars[]; Load_factor[]
- endpoints: reportForm.action
- exportación: —
- filtros(ids): alarmDetailTable, begintime, endtime, labelBegintime, labelEndtime, labelSelecttime, labelVehicle, selectDevice, selecttime, sysuserLogDate
### wisdomCarManagement/Industry_data_analysis/Industry_data_analysis.html
- menú: wisdomCar>taxiSupervisionReport>Industry_data_analysis (privi=-) «Industry data analysis» ?
- CHINA? · paginación: n/d · charts: echarts
- js: Industry_data_analysis.js
- columnas (0): —
- etiquetas usadas (sin colModel; gráfica/layout propio): edad; Unidad; Otro; Taxi; Año
- endpoints: —
- exportación: —
- filtros(ids): groupTitle
### wisdomCarManagement/Information_Release.html
- menú: wisdomCar>taxiSupervisionReport>Information_Release (privi=-) «Publicación de información» ?
- CHINA? · paginación: n/d · charts: -
- js: Information_Release.js
- columnas (6): Ingresar[]; Placa[]; Tiempo[]; Estado[]; Contenido[]; Operador[]
- endpoints: StandardLoginAction_getGateStoServer.action, StandardTTSAction_getInformationReleaseData.action
- exportación: —
- filtros(ids): searchVehi, type, typeContent, typeLabel, vehiTeamTree, vehicleTree
### wisdomCarManagement/Issuing_remote_freight_documents.html
- menú: wisdomCar>Cruise_car_freight_management>Issuing_remote_freight_documents (privi=-) «Emitir documentos de transporte a distancia» ?
- CHINA? · paginación: sí · charts: -
- js: Issuing_remote_freight_documents.js
- columnas (5): Enviar[]; Placa[]; Tiempo[]; Estado[]; Nombre de archivo[]
- endpoints: StandardFreightManageAction_sendFreightFile.action
- exportación: —
- filtros(ids): searchVehi, vehiTeamTree, vehicleTree
### wisdomCarManagement/Multimedia_retrieval.html
- menú: wisdomCar>Multimedia_management>Multimedia_retrieval (privi=-) «Multimedia retrieval» ?
- CHINA? · paginación: sí · charts: -
- js: Multimedia_retrieval.js
- columnas (9): TODOS[]; Operador[]; Indice[]; Placa[]; captureTime[]; Canal[]; data_sources[]; Estado del vehículo[]; Multimedia_files[]
- endpoints: StandardApiAction_queryPhotoTaxi.action, StandardTaxiSupervisionAction_mergeTaxiComplaint.action, reportForm.action
- exportación: —
- filtros(ids): alarmSummaryTable, begintime, endtime, labelBegintime, labelEndtime, labelSelecttime, labelStatus, labelVehicle, selectDevice, selecttime, sysuserLogDate
### wisdomCarManagement/Remote_price_adjustment.html
- menú: wisdomCar>Cruise_car_freight_management>Remote_price_adjustment_management (privi=-) «Gestión remota del ajuste de precios» ?
- CHINA? · paginación: sí · charts: -
- js: Remote_price_adjustment.js
- columnas (6): Emitido[]; Placa[]; Tiempo[]; Estado[]; Plan de transporte[]; Seleccionar[]
- endpoints: StandardFreightManageAction_issuedVehicles.action, StandardFreightManageAction_loadFreightPlan.action
- exportación: —
- filtros(ids): searchVehi, vehiTeamTree, vehicleTree
### wisdomCarManagement/Shift_time_configuration.html
- menú: wisdomCar>handOverManage>Shift_time_configuration (privi=-) «Shift time configuration» ?
- CHINA? · paginación: sí · charts: -
- js: Shift_time_configuration.js
- columnas (7): Agregar[]; Placa[]; Operador[]; Indice[]; Empresa[]; beginTime[]; Finalizo[]
- endpoints: —
- exportación: —
- filtros(ids): driverInfoTable
### wisdomCarManagement/StatisticalReports.html
- menú: wisdomCar (privi=60) «» ?
- CHINA? · paginación: n/d · charts: -
- js: StatisticalReports.js
- columnas (0): —
- endpoints: StandardLoginAction_getWisDomCarPage.action
- exportación: —
- filtros(ids): —
### wisdomCarManagement/Statistics_of_corporate_bad_behavior.html
- menú: wisdomCar>reputation_query_statistics>Statistics_of_corporate_bad_behavior (privi=-) «Estadísticas de mal comportamiento empresarial» ?
- CHINA? · paginación: sí · charts: -
- js: Statistics_of_corporate_bad_behavior.js
- columnas (9): Todos[]; Operador[]; Indice[]; Compañía[]; Plan de evaluación[]; Versión del indicador[]; Clasificación de índice[]; Elemento de índice[]; Deducción total[]
- endpoints: StandardIndexManageAction_badBehaviorExcel.action, StandardIndexManageAction_queryBadBehavior.action, reportForm.action
- exportación: StandardIndexManageAction_badBehaviorExcel.action
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelSelectDriver, labelSelecttime, selName, selectName, selecttime, sysuserLogDate, vehiIdnos, vehicleList
### wisdomCarManagement/Statistics_on_bad_behavior_of_drivers.html
- menú: wisdomCar>reputation_query_statistics>Statistics_on_bad_behavior_of_drivers (privi=-) «Estadísticas sobre el mal comportamiento de los conductores» ?
- CHINA? · paginación: sí · charts: -
- js: Statistics_on_bad_behavior_of_drivers.js
- columnas (10): Todos[]; Operador[]; Indice[]; Nombre de Conductor[]; Empresa[]; Plan de evaluación[]; Versión del indicador[]; Clasificación de índice[]; Elemento de índice[]; Deducción total[]
- endpoints: StandardIndexManageAction_badBehaviorExcel.action, StandardIndexManageAction_queryBadBehavior.action, reportForm.action
- exportación: StandardIndexManageAction_badBehaviorExcel.action
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelSelectDriver, labelSelecttime, selName, selectName, selecttime, sysuserLogDate, vehiIdnos, vehicleList
### wisdomCarManagement/Tariff_plan_lock.html
- menú: wisdomCar>Cruise_car_freight_management>Tariff_plan_lock (privi=-) «Bloqueo del plan de tarifas» ?
- CHINA? · paginación: sí · charts: -
- js: Tariff_plan_lock.js
- columnas (6): Desbloquear el medidor[]; Bloqueo del medidor[]; Placa[]; Tiempo[]; Estado[]; Contenido[]
- endpoints: StandardFreightManageAction_meterControl.action
- exportación: —
- filtros(ids): searchVehi, vehiTeamTree, vehicleTree
### wisdomCarManagement/TaxiPhoneOrderManagement/Smart_call_station.html
- menú: wisdomCar>phoneOrder>Smart_call_station_management (privi=-) «Gestión inteligente de la estación de llamada» ?isWeb=1
- CHINA? · paginación: sí · charts: -
- js: ttxmapapi.js, Smart_call_station.js
- columnas (10): Agregar[]; Nombre de búsqueda[]; Operador[]; Indice[]; Abreviatura de la estación de llamada[]; Número de estación de llamada[]; Ubicación de la estación de llamada[]; Teléfono de la estación de llamada[]; Ruta cercana[]; Notas[]
- endpoints: StandardLocationInfoAction_allBookinLlocations.action, StandardLocationInfoAction_delLocationInfo.action
- exportación: —
- filtros(ids): driverInfoTable
### wisdomCarManagement/TaxiPhoneOrderManagement/common_car_appointment_locations.html
- menú: wisdomCar>phoneOrder>Common_car_appointment_locations (privi=-) «Ubicaciones de citas de autos comunes» ?isWeb=1
- CHINA? · paginación: n/d · charts: -
- js: ttxmapapi.js
- columnas (0): —
- endpoints: —
- exportación: —
- filtros(ids): driverInfoTable
### wisdomCarManagement/TaxiPhoneOrderManagement/taxiLostGoodsSearch.html
- menú: wisdomCar>taxiSupervisionReport>taxi-supervision-lost (privi=-) «Búsqueda de propiedad perdida» ?isWeb=1
- CHINA? · paginación: sí · charts: -
- js: taxiLostGoodsTrackSearch.js
- columnas (15): Placa[vehiIdno]; Controlador[driverInfo]; Empresa[companyName]; Tipo de región[t]; Conducir a tiempo[bTm]; Exit_time[eTm]; Hora de embarque[upTimeStr]; Hora de entrega[downTimeStr]; Posición de embarque[startPosition]; Posición de embarque[startPositionStr]; Entrega[endPosition]; Entrega[endPositionStr]; Boarding position[orderStartPos]; Get off position[orderEndPos]; Indice[]
- endpoints: PhoneOrderAction_exportTrackVehicle.action, StandardApiAction_queryGoodsTrackVehicle.action
- exportación: —
- filtros(ids): endtime, endtime1, labelEndtime, labelStarttime, labelStarttime1, lbEndTime, lbEndTime1, lbStartTime, lbStartTime1, starttime, starttime1
### wisdomCarManagement/TaxiPhoneOrderManagement/taxiPhoneOrder.html
- menú: wisdomCar>phoneOrder>phoneOrder-detail (privi=-) «CMS» ?isWeb=1
- CHINA? · paginación: sí · charts: -
- js: taxiPhoneOrder.js
- columnas (14): Operador[operator]; order_number[orderNo]; Tipo[orderType]; Hora[useCarTimeStr]; Tarifa[orderFee]; Teléfono[passengerPhone]; Puntaje de crédito del pasajero[creditScore]; Número[passengerNumber]; Inicio[orderStartPos]; Fin[orderEndPos]; Estado del pedido[orderStatus]; Vehículo de pedido en mano[vehiIdno]; Controlador de pedido en mano[dirver]; Fuente[]
- endpoints: PhoneOrderAction_queryOrderInfoByPhone.action, StandardApiAction_issueInstruction.action, StandardApiAction_listPhoneOrderRefresh.action, StandardApiAction_savePhoneOrder.action
- exportación: —
- filtros(ids): driverPhone, driverPhoneLabel, endtime, labelEndtime, lbEndTime, lbSearchVehicle
### wisdomCarManagement/Vehicle_online_rate/Vehicle_online_rate.html
- menú: wisdomCar>Operation_statistics>Vehicle_online_rate_statistics (privi=-) «Vehicle online rate statistics» ?
- CHINA? · paginación: sí · charts: -
- js: loginRateSummary.js, Vehicle_online_rate.js
- columnas (11): Indice[index]; Placa[vehiIDNO]; Nombre[vehiName]; Color de Placa[plateType]; Empresa[companyName]; Total de días en línea[loginDays]; Ingresos[loginRates]; Tiempo en línea[workTime]; Off_line_duration[notWorkTime]; Tarifa en línea[loginRates]; Recuento en línea[onlineStatus]
- endpoints: /report/StandardLoginRateSummaryAcction_loginRateExcel.action, /report/StandardLoginRateSummaryAcction_summary.action, StandardLoginRateSummaryAcction_loginRateExcel.action, StandardLoginRateSummaryAcction_summary.action, reportForm.action
- exportación: StandardLoginRateSummaryAcction_loginRateExcel.action
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelSelectVel, labelSelecttime, labelVehicle, selectQuery, selectVehName, selecttime, sysuserLogDate
### wisdomCarManagement/Vehicle_operation_time_statistics/Vehicle_operation_time_statistics.html
- menú: wisdomCar>Operation_statistics>Vehicle_operation_time_statistics (privi=-) «Vehicle operation time statistics» ?
- CHINA? · paginación: n/d · charts: -
- js: Vehicle_operation_time_statistics.js
- columnas (8): Indice[index]; Placa[vehiIdno]; Empresa[company]; date[gpsTime]; Operation_duration_of_the_day[haveTime]; Todos[]; Consulta[]; EXPORTAR[]
- endpoints: —
- exportación: —
- filtros(ids): —
### wisdomCarManagement/Working_vehicle_statistics/Working_vehicle_statistics.html
- menú: wisdomCar>Operation_statistics>Working_vehicle_statistics (privi=-) «Working vehicle statistics» ?
- CHINA? · paginación: n/d · charts: echarts
- js: Working_vehicle_statistics.js
- columnas (0): —
- etiquetas usadas (sin colModel; gráfica/layout propio): Empresa:; Empresa Elegida:; Seleccionado:; Todos los vehiculos; Porfavor Elegir Empresa!; Cargando ...
- endpoints: —
- exportación: —
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelSelecttime, labelVehicle, selectDevice, selecttime, sysuserLogDate
### wisdomCarManagement/abnormalVehicleReminderRecord.html
- menú: wisdomCar>Dynamic_audit_system>Abnormal_vehicle_reminder_record (privi=-) «Registro de recordatorio de vehículo anormal» ?
- CHINA? · paginación: sí · charts: -
- js: abnormalVehicleReminderRecord.js
- columnas (10): Ingrese una consulta aproximada[]; Indice[]; Audit_task[]; inspector[]; número de teléfono móvil[]; Placa[]; Color de Placa[]; Color de Vehiculo[]; Tipo de Vehiculo[]; Hora de emisión[]
- endpoints: StandardAuditSystemAction_delAuditTask.action, StandardAuditSystemAction_queryReminderRecord.action, StandardTaxiSupervisionAction_detailExcel.action, reportForm.action
- exportación: StandardTaxiSupervisionAction_detailExcel.action
- filtros(ids): alarmSummaryTable, begintime, endtime, labelBegintime, labelEndtime, labelSelect, labelSelecttime, selecttime, sysuserLogDate, taskName
### wisdomCarManagement/abnormal_vehicle_info_record.html
- menú: wisdomCar>Dynamic_audit_system>Abnormal_vehicle_info_record (privi=-) «Registro de información del vehículo anormal» ?
- CHINA? · paginación: sí · charts: -
- js: abnormal_vehicle_info_record.js
- columnas (11): Indice[]; Placa[]; Controlador[]; Número de licencia de conducir[]; Audit_task[]; Tipo de excepción[]; position[]; Velocidad de conducción[]; Dirección de conducción[]; Hora de inspección[]; Estado[]
- endpoints: StandardAuditSystemAction_delAuditTask.action, StandardAuditSystemAction_queryAbnormalInfo.action, StandardTaxiSupervisionAction_detailExcel.action, reportForm.action
- exportación: StandardTaxiSupervisionAction_detailExcel.action
- filtros(ids): alarmSummaryTable, begintime, endtime, labelBegintime, labelEndtime, labelSelecttime, labelVehicle, selectDevice, selecttime, sysuserLogDate
### wisdomCarManagement/auditListManagement.html
- menú: wisdomCar>Dynamic_audit_system>Audit_list_management (privi=-) «Gestión de listas de auditoría» ?
- CHINA? · paginación: sí · charts: -
- js: auditListManagement.js
- columnas (6): Agregar[]; Placa[]; Operador[]; Indice[]; Nombre de CO[]; Tipo de vehículo de inspección[]
- endpoints: StandardAuditSystemAction_delAuditList.action, StandardAuditSystemAction_loadAuditList.action
- exportación: —
- filtros(ids): driverInfoTable
### wisdomCarManagement/audit_task_account.html
- menú: wisdomCar>Dynamic_audit_system>Audit_task_account (privi=-) «Cuenta de tareas de auditoría» ?
- CHINA? · paginación: sí · charts: -
- js: audit_task_account.js
- columnas (11): Nombre de la tarea[]; Operador[]; Indice[]; inspector[]; número de teléfono móvil[]; Security_code[]; Tipo de auditoría[]; Área de auditoría[]; beginTime[]; Finalizo[]; Descripción de la tarea[]
- endpoints: StandardAuditSystemAction_auditTaskAccount.action, StandardAuditSystemAction_delAuditTask.action, StandardTaxiSupervisionAction_detailExcel.action, reportForm.action
- exportación: StandardTaxiSupervisionAction_detailExcel.action
- filtros(ids): alarmSummaryTable, begintime, endtime, labelBegintime, labelEndtime, labelSelect, labelSelecttime, selecttime, sysuserLogDate, taskName
### wisdomCarManagement/audit_task_management.html
- menú: wisdomCar>Dynamic_audit_system>Audit_task_management (privi=-) «Gestión de tareas de auditoría» ?
- CHINA? · paginación: sí · charts: -
- js: audit_task_management.js
- columnas (13): Agregar tarea[]; Introduzca contenido[]; Operador[]; Indice[]; Nombre de la tarea[]; inspector[]; número de teléfono móvil[]; Security_code[]; Tipo de auditoría[]; Área de auditoría[]; beginTime[]; Finalizo[]; Descripción de la tarea[]
- endpoints: StandardAuditSystemAction_auditTaskDetails.action, StandardAuditSystemAction_delAuditTask.action, StandardAuditSystemAction_sendMessages.action, StandardTaxiSupervisionAction_detailExcel.action, reportForm.action
- exportación: StandardTaxiSupervisionAction_detailExcel.action
- filtros(ids): alarmSummaryTable, begintime, endtime, labelBegintime, labelEndtime, labelSelect, labelSelecttime, selecttime, sysuserLogDate, taskName
### wisdomCarManagement/direction-screen.html
- menú: (no en menú: detalle/popup/dispatch)
- CHINA? · paginación: n/d · charts: Chart.js,echarts
- js: mapv.js, bmap.js, mapv.js, direction-screen.js
- columnas (0): —
- etiquetas usadas (sin colModel; gráfica/layout propio): Sin datos; Ranking de sitios de hoy; Ranking de consumidores de hoy; Tendencias de alarma clave; Flujo hacia la pantalla grande; Ayer; Últimos 7 días; Últimos 30 días; es; ¡La sesión ha expirado!; Viaje; Ranking de sitios de construcción desenterrados; valor; Clasificación del campo del consumidor descubierto; Desenterrado; Colección de suelos
- endpoints: StandardLoginAction_loadAlarmNameData.action, StandardTripDetailedAction_loadDirectionScreenInfo.action, StandardTripDetailedAction_loadMuckVehiStatus.action
- exportación: —
- filtros(ids): consumAlarmCount, muckAlarmCount, time
### wisdomCarManagement/driverViolationComplaints.html
- menú: wisdomCar>taxiQualityServiceReport>Driver_Complaint_Statistics (privi=-) «Driver Complaint Statistics» ?
- CHINA? · paginación: sí · charts: -
- js: driverViolationComplaints.js
- columnas (8): Todos[]; Indice[]; Placa[]; driverNameLabel[]; No. Trabajo[]; Empresa[]; Número de quejas[]; Número de veces procesadas[]
- endpoints: StandardServiceQualityAction_serviceQuality.action, StandardServiceQualityAction_serviceQualityExcel.action, reportForm.action
- exportación: StandardServiceQualityAction_serviceQualityExcel.action
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelSelectDriver, labelSelecttime, selName, selectName, selecttime, sysuserLogDate, vehiIdnos, vehicleList
### wisdomCarManagement/driver_bad_record.html
- menú: wisdomCar>IntegrityManagement>Driver_bad_record (privi=-) «Registro incorrecto del conductor» ?
- CHINA? · paginación: sí · charts: -
- js: driver_bad_record.js
- columnas (10): Agregar[]; Nombre de búsqueda[]; Operador[]; Indice[]; Nombre de Conductor[]; No. Trabajo[]; operador[]; Tiempo de funcionamiento[]; Tipo de registro incorrecto[]; Notas[]
- endpoints: StandardBadRecordAction_delDriverRecord.action, StandardBadRecordAction_loadDriverRecord.action
- exportación: —
- filtros(ids): driverInfoTable
### wisdomCarManagement/driver_evaluation_score_record.html
- menú: wisdomCar>Driver_credit_assessment>Driver_evaluation_score_record (privi=-) «Registro de puntuación de evaluación del conductor» ?
- CHINA? · paginación: sí · charts: -
- js: driver_evaluation_score_record.js
- columnas (8): Agregar[]; Operador[]; Indice[]; Nombre de Conductor[]; Elemento de índice[]; Valor en puntos[]; Hora de evaluación[]; Descripcion[]
- endpoints: StandardDriverEvaluationAction_delScoreRecord.action, StandardDriverEvaluationAction_queryScoreRecord.action, StandardTaxiSupervisionAction_detailExcel.action, reportForm.action
- exportación: StandardTaxiSupervisionAction_detailExcel.action
- filtros(ids): alarmSummaryTable, begintime, endtime, labelBegintime, labelEndtime, labelSelectDriver, labelSelecttime, selectDevice, selecttime, sysuserLogDate
### wisdomCarManagement/driver_hours_analysis.html
- menú: wisdomCar>taxiOperationReport>analysis_when_driving_employees (privi=-) «Análisis al conducir» ?objectType=6
- CHINA? · paginación: sí · charts: -
- js: driver_hours_analysis.js
- columnas (5): Todos[]; Indice[]; driverNameLabel[]; sch_dvrjobnum[]; Promedio de horas de trabajo por mes[]
- endpoints: StandardSigninAction_WorkingTimeAnalysis.action, StandardSigninAction_WorkingTimeExcel.action, reportForm.action
- exportación: StandardSigninAction_WorkingTimeExcel.action
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelSelectDriver, selectName, sysuserLogDate, vehicleList
### wisdomCarManagement/driver_integrity_management.html
- menú: wisdomCar>IntegrityManagement>Driver_integrity_file (privi=-) «Archivo de integridad del controlador» ?
- CHINA? · paginación: sí · charts: -
- js: driver_integrity_management.js
- columnas (9): Todos[]; Indice[]; Nombre de Conductor[]; No. Trabajo[]; Número total de llamadas[]; Número de llamadas exitosas[]; Número de cancelaciones[]; El número de veces que el servicio no pudo informar[]; Puntaje de crédito[]
- endpoints: StandardLocationInfoAction_driverIntegrityExcel.action, StandardLocationInfoAction_loadDriversIntegrity.action, reportForm.action
- exportación: StandardLocationInfoAction_driverIntegrityExcel.action
- filtros(ids): labelSelectDriver, selectName, sysuserLogDate, vehicleList
### wisdomCarManagement/emergency_dispatch_execution.html
- menú: wisdomCar>taxiSupervisionReport>taxi-emergency_dispatch_execution (privi=-) «Emergency dispatch execution» ?
- CHINA? · paginación: sí · charts: -
- js: emergency_dispatch_execution.js
- columnas (16): TtsFlagData[TtsFlagData]; dateId[dateId]; scheduleRecordId[scheduleRecordId]; Choose_scheduling_plan[]; Issue_immediately[]; Appointment_distribution[]; Add_vehicle[]; Borrar Lote[]; Reenviar[]; Placa[]; Empresa[]; operating_status[]; Last_GPS_time[]; Delivery_status[]; Tiempo de recepción[]; Contenido[]
- endpoints: StandardLoginAction_getGateStoServer.action
- exportación: —
- filtros(ids): mapSelect, maptoolname, messageType, msg_type_content, overVehicleAddress, rect_searchname, selectSearchbox
### wisdomCarManagement/emergency_dispatch_records.html
- menú: wisdomCar>taxiSupervisionReport>taxi-Emergency_dispatch_records (privi=-) «Emergency dispatch records» ?
- CHINA? · paginación: sí · charts: -
- js: emergency_dispatch_records.js
- columnas (10): TODOS[deliveryType]; Operador[]; Indice[]; Schedule_time[]; Delivery_type[]; Scheduling_plan_name[]; Scheduling_reason[]; Plan de despacho de emergencia[]; Enviar INFO[]; Delivery_method[]
- endpoints: StandardTaxiSupervisionAction_mergeTaxiComplaint.action, reportForm.action
- exportación: —
- filtros(ids): alarmSummaryTable, begintime, endtime, labelAlarmLength, labelBegintime, labelDeliveryType, labelEndtime, labelSelecttime, selecttime, sysuserLogDate
### wisdomCarManagement/enterpriseEvaluationRankManagement.html
- menú: wisdomCar>Enterprise_evaluation_index_management>Enterprise_Evaluation_Score_Management (privi=-) «Gestión del puntaje de evaluación empresarial» ?
- CHINA? · paginación: sí · charts: -
- js: enterpriseEvaluationRankManagement.js
- columnas (11): Agregar[]; Buscar nombre / código de calificación[]; Operador[]; Indice[]; Nombre del rango de puntuación[]; Versión del indicador[]; Código de escala de calificación[]; Puntaje más bajo[]; Puntaje más alto[]; Descripción de la escala de calificación[]; Notas[]
- endpoints: StandardDriverEvaluationAction_LoadScoreGrade.action, StandardDriverEvaluationAction_delScoreGrade.action
- exportación: —
- filtros(ids): driverInfoTable
### wisdomCarManagement/enterprise_evaluation_score_record.html
- menú: wisdomCar>Corporate_reputation_assessment>Enterprise_evaluation_score_record (privi=-) «Registro de puntuación de evaluación empresarial» ?
- CHINA? · paginación: sí · charts: -
- js: enterprise_evaluation_score_record.js
- columnas (8): Agregar[]; Operador[]; Indice[]; Nombre de Empresa[]; Elemento de índice[]; Valor en puntos[]; Hora de evaluación[]; Descripcion[]
- endpoints: StandardDriverEvaluationAction_delScoreRecord.action, StandardDriverEvaluationAction_queryScoreRecord.action, StandardTaxiSupervisionAction_detailExcel.action, reportForm.action
- exportación: StandardTaxiSupervisionAction_detailExcel.action
- filtros(ids): alarmSummaryTable, begintime, endtime, labelBegintime, labelEndtime, labelSelectDriver, labelSelecttime, selectDevice, selecttime, sysuserLogDate
### wisdomCarManagement/evaluationRankManagement.html
- menú: wisdomCar>taxiDriverEvaluationReport>Driver_evaluation_score_level_management (privi=-) «Gestión del nivel de puntuación de la evaluación del conductor» ?
- CHINA? · paginación: sí · charts: -
- js: evaluationRankManagement.js
- columnas (11): Agregar[]; Buscar nombre / código de calificación[]; Operador[]; Indice[]; Nombre del rango de puntuación[]; Versión del indicador[]; Código de escala de calificación[]; Puntaje más bajo[]; Puntaje más alto[]; Descripción de la escala de calificación[]; Notas[]
- endpoints: StandardDriverEvaluationAction_LoadScoreGrade.action, StandardDriverEvaluationAction_delScoreGrade.action
- exportación: —
- filtros(ids): driverInfoTable
### wisdomCarManagement/gather_alarm_detail.html
- menú: wisdomCar>taxiSupervisionReport>taxi-gather-alarm (privi=-) «Recopilar detalles de alarma» ?
- CHINA? · paginación: sí · charts: -
- js: gather_alarm_detail.js
- columnas (10): Indice[]; Detalles del vehículo[]; Empresa[]; Tipo de Alarma[]; Fuente de Alarma[]; Región[]; Inicio[]; Finalizo[]; Duracion de Alarma[]; Info de Alarma[]
- endpoints: StandardTaxiSupervisionAction_detail.action, StandardTaxiSupervisionAction_detailExcel.action, StandardTaxiSupervisionAction_detailVehicle.action, reportForm.action
- exportación: StandardTaxiSupervisionAction_detailExcel.action
- filtros(ids): alarmDetailTable, begintime, endtime, labelBegintime, labelEndtime, labelSelecttime, labelVehicle, selectDevice, selecttime, sysuserLogDate
### wisdomCarManagement/hot_area.html
- menú: wisdomCar>taxiSupervisionReport>taxi-hot-area (privi=-) «Detalle del punto de acceso» ?
- CHINA? · paginación: sí · charts: -
- js: hot_area.js
- columnas (12): TODOS[]; Indice[]; Detalles del vehículo[]; Empresa[]; Tipo de Alarma[]; Fuente de Alarma[]; nivel[]; Región[]; Inicio[]; Finalizo[]; Duracion de Alarma[]; Info de Alarma[]
- endpoints: StandardTaxiSupervisionAction_detail.action, StandardTaxiSupervisionAction_detailExcel.action, StandardTaxiSupervisionAction_detailVehicle.action, reportForm.action
- exportación: StandardTaxiSupervisionAction_detailExcel.action
- filtros(ids): alarmDetailTable, begintime, endtime, labelBegintime, labelEndtime, labelSelecttime, labelVehicle, labelarmType, selectDevice, selecttime, sysuserLogDate
### wisdomCarManagement/muck-screen.html
- menú: (no en menú: detalle/popup/dispatch)
- CHINA? · paginación: n/d · charts: Chart.js,Echarts,echarts
- js: mapv.js, bigScreen.js, mapv.js, muck-screen.js
- columnas (0): —
- páginas referenciadas (dispatcher): /808gps/index.html?lang=
- etiquetas usadas (sin colModel; gráfica/layout propio): ¡La sesión ha expirado!; es; GPS Invalido; Sin datos; Tendencias de alarma clave; Muck Wisdom Cloud Screen; Pantalla de nube de DirtTruck; Tiempo; Velocidad; Velocidad desconocida
- endpoints: StandardH5Action_getMapHttpsPort.action, StandardLoginAction_getLoginServer.action, StandardLoginAction_getUserVehicleExForIndex.action, StandardLoginAction_loadAlarmNameData.action, StandardLoginAction_loadIndexCommData.action, StandardPositionAction_alarm.action, StandardPositionAction_statusEx.action, StandardTripDetailedAction_loadMuckScreenInfo.action, StandardTripDetailedAction_loadMuckVehiStatus.action
- exportación: —
- filtros(ids): consumAlarmCount, focusAlarmDistributeChart, focusAlarmThrendChart, muckAlarmCount, totalVehi
### wisdomCarManagement/muckScreenNew/index.html
- menú: (no en menú: detalle/popup/dispatch)
- CHINA? · paginación: n/d · charts: Echarts,echarts
- js: vue.js, data.js, index.js
- columnas (0): —
- páginas referenciadas (dispatcher): /808gps/SafeDashboardManagement/safeBigScreen.html?userSession=, /808gps/TaxiOperationDataAnalysis/index.html?userSession=, /808gps/home.html?lang=, /808gps/index.html?lang=, /808gps/wisdomCarManagement/direction-screen.html?lang=, /808gps/wisdomCarManagement/muck-screen.html?userSession=, /808gps/zh-screen/supervision-screen.html?lang=, /808gps/zh-screen/zh-screen-3.html?userSession=
- etiquetas usadas (sin colModel; gráfica/layout propio): Centro de monitoreo; Seguridad activa; Gestión de aprobación; Análisis de datos; RPT de datos; Gestión de la plataforma; Pantalla de nube de visualización; Pantalla de nube inteligente; Pantalla de nube de DirtTruck; Controlador desconocido; Velocidad desconocida; es; Número de vehículos
- endpoints: /report/StandardZHScreenAction_loadMuckRegionMapInfo.action, StandardLoginAction_getNavPage.action, StandardLoginAction_getUserVehicleExForIndex.action, StandardPositionAction_alarm.action, StandardTripDetailedAction_loadDirectionScreenInfo.action, StandardTripDetailedAction_loadMuckScreenSystemInfo.action, StandardTripDetailedAction_loadMuckVehiStatus.action, StandardZHScreenAction_loadMuckRegionMapInfo.action
- exportación: —
- filtros(ids): —
### wisdomCarManagement/online_info_query.html
- menú: wisdomCar>Dynamic_audit_system>Online_info_query (privi=-) «Consulta de información en línea» ?
- CHINA? · paginación: sí · charts: -
- js: online_info_query.js
- columnas (12): Placa[]; Operador[]; Indice[]; Nombre del controlador[]; Empresa[]; Color de Placa[]; Color de Vehiculo[]; Driving License Number[]; Operator License Number[]; Tipo de Licencia[]; No. Licencia[]; No. de Identificacion[]
- endpoints: StandardAuditSystemAction_loadVehicles.action
- exportación: —
- filtros(ids): —
### wisdomCarManagement/operating_income_ranking.html
- menú: wisdomCar>taxiOperationReport>operating_income_ranking (privi=-) «Clasificación de ingresos operativos» ?rtype=2&objectType=1
- CHINA? · paginación: sí · charts: -
- js: operating_income_ranking.js
- columnas (6): Diario[type]; Vehículo[areaName]; Indice[index]; Vehículo[name]; date[date]; Cantidad de ingresos[amount]
- endpoints: OperatingIncomeRankingAction_summary.action, OperatingIncomeRankingAction_summaryExcel.action, reportForm.action
- exportación: —
- filtros(ids): begintime, endtime, inputtime, labelBegintime, labelEndtime, labelSelecttime, labelStatisticType, labelType, selecttime, sysuserLogDate
### wisdomCarManagement/passenger_bad_record.html
- menú: wisdomCar>IntegrityManagement>Passenger_bad_record (privi=-) «Registro incorrecto del pasajero» ?
- CHINA? · paginación: sí · charts: -
- js: Passenger_bad_record.js
- columnas (10): Agregar[]; Nombre de búsqueda[]; Operador[]; Indice[]; nombre del pasajero[]; número de teléfono móvil[]; operador[]; Tiempo de funcionamiento[]; Tipo de registro incorrecto[]; Notas[]
- endpoints: StandardBadRecordAction_delPassengerRecord.action, StandardBadRecordAction_loadPassengerRecord.action
- exportación: —
- filtros(ids): driverInfoTable
### wisdomCarManagement/passenger_info_management.html
- menú: wisdomCar>phoneOrder>Passenger_information_management (privi=-) «Gestión de información de pasajeros» ?
- CHINA? · paginación: sí · charts: -
- js: passenger_info_management.js
- columnas (11): Agregar[]; Nombre[]; Operador[]; Indice[]; número de teléfono móvil[]; Genero[]; edad[]; Frequently_used_bus_locations[]; Si está desactivado[]; Si está embarazada[]; Notas[]
- endpoints: StandardLocationInfoAction_delPassengerInfo.action, StandardLocationInfoAction_loadPassengerInfo.action
- exportación: —
- filtros(ids): driverInfoTable
### wisdomCarManagement/passenger_integrity_management.html
- menú: wisdomCar>IntegrityManagement>Passenger_integrity_management (privi=-) «Archivo de integridad del pasajero» ?
- CHINA? · paginación: sí · charts: -
- js: passenger_integrity_management.js
- columnas (9): Todos[]; Indice[]; Nombre[]; número de teléfono móvil[]; Número total de llamadas[]; Número de llamadas exitosas[]; Tiempos de cancelación de llamadas[]; Número de infracciones por llamada[]; Puntaje de crédito[]
- endpoints: StandardLocationInfoAction_loadPassengerInfoById.action, StandardLocationInfoAction_passengerIntegrityExcel.action, reportForm.action
- exportación: StandardLocationInfoAction_passengerIntegrityExcel.action
- filtros(ids): labelSelectDriver, selectName, sysuserLogDate, vehicleList
### wisdomCarManagement/serviceEvaluationDetailsReport.html
- menú: (no en menú: detalle/popup/dispatch)
- CHINA? · paginación: sí · charts: -
- js: serviceEvaluationDetailsReport.js
- columnas (20): TODOS[type]; Indice[index]; Operador[operator]; Placa[vehiIdno]; Controlador[driverInfo]; Empresa[companyName]; Color de Placa[plateType]; Telefono[contact]; Tiempo de espera[waitTime]; Kilómetros de taxi[haveAway]; Millaje aéreo[nullAway]; Hora de embarque[upTime]; Hora de entrega[dowmTime]; Monto de la transacción[amount]; Evaluación[evaluation]; Tiempo de evaluación[evaluationTime]; Estado[intParam2]; Usuario[strParam3]; Contenido[strParam1]; Tiempo de Manejo[strParam2]
- endpoints: StandardServiceQualityAction_mergeServiceDetails.action, StandardServiceQualityAction_serviceRating.action, StandardServiceQualityAction_serviceRatingExcel.action, reportForm.action
- exportación: StandardServiceQualityAction_serviceRatingExcel.action
- filtros(ids): alarmDetailTable, begintime, endtime, labelBegintime, labelBusinessType, labelEndtime, labelSelecttime, labelVehicle, selectQuery, selecttime, sysuserLogDate
### wisdomCarManagement/serviceEvaluationSummaryReport.html
- menú: (no en menú: detalle/popup/dispatch)
- CHINA? · paginación: sí · charts: -
- js: serviceEvaluationSummaryReport.js
- columnas (15): Indice[index]; Placa[vehiIdno]; Controlador[driverInfo]; Empresa[companyName]; Color de Placa[plateType]; Telefono[contact]; Tiempo de espera[waitTime]; Kilómetros de taxi[haveAway]; Millaje aéreo[nullAway]; Monto de la transacción[amount]; Satisfacción[satisfaction]; General[general]; Disgusto[displeasure]; Queja[complaint]; Sin evaluación[noEvaluation]
- endpoints: StandardServiceQualityAction_serviceRatingSummary.action, StandardServiceQualityAction_serviceRatingSummaryExcel.action, reportForm.action
- exportación: StandardServiceQualityAction_serviceRatingSummaryExcel.action
- filtros(ids): alarmDetailTable, begintime, endtime, labelBegintime, labelEndtime, labelSelecttime, labelVehicle, selectQuery, selecttime, sysuserLogDate
### wisdomCarManagement/shift_record.html
- menú: wisdomCar>handOverManage>Shift_record (privi=-) «Shift record» ?
- CHINA? · paginación: sí · charts: -
- js: shift_record.js
- columnas (11): Todos[]; Indice[]; Placa[]; Empresa[]; Color de Placa[]; Tiempo de transferencia[]; Hora de finalización[]; Tipo[]; Shift_driver[]; Successor_driver[]; Planned_shift_time_range[]
- endpoints: reportForm.action
- exportación: —
- filtros(ids): alarmDetailTable, begintime, endtime, labelBegintime, labelEndtime, labelSelectVehicle, labelSelecttime, labeltripType, selectName, selecttime, sysuserLogDate, vehicleList
### wisdomCarManagement/swtichVehiNetInPage.html
- menú: wisdomCar>taxiOperationReport>daily-operation (privi=-) «Estadísticas de operaciones diarias» ?objectType=1; wisdomCar>taxiOperationReport>monthly_operating (privi=-) «Estadísticas de operaciones mensuales» ?objectType=2; wisdomCar>taxiOperationReport>taxi_operation_data_summary (privi=-) «Resumen de datos de ingresos operativos» ?objectType=7; wisdomCar>taxiOperationReport>taxi_operation_data_detail (privi=-) «Detalle de datos de ingresos operativos» ?objectType=6; wisdomCar>taxiOrder>phone_Summer (privi=-) «Resumen de pedido de teléfono RPT» ?objectType=5; wisdomCar>taxiOrder>phone_Detail (privi=-) «Detalle de pedido telefónico RPT» ?objectType=8; wisdomCar>taxiOrder>OnDuty_Summer (privi=-) «Turno de verano RPT» ?objectType=3; wisdomCar>taxiOrder>OnDuty_Detail (privi=-) «Detalle de turno RPT» ?objectType=4; wisdomCar>taxiQualityServiceReport>service_Evaluation_Details_Report (privi=-) «Detalles de la evaluación del servicio RPT» ?objectType=9; wisdomCar>taxiQualityServiceReport>service_evaluation_summary_report (privi=-) «Resumen de evaluación del servicio RPT» ?objectType=10
- CHINA? · paginación: n/d · charts: -
- js: swtichPage.js
- columnas (0): —
- páginas referenciadas (dispatcher): serviceEvaluationDetailsReport.html?objectType=1, serviceEvaluationDetailsReport.html?objectType=2, serviceEvaluationSummaryReport.html?objectType=1, serviceEvaluationSummaryReport.html?objectType=2, taxi_day_operation_report.html?objectType=1, taxi_day_operation_report.html?objectType=2, taxi_month_operation_report.html?objectType=1, taxi_month_operation_report.html?objectType=2, taxi_onDuty_detail_report.html?objectType=1, taxi_onDuty_detail_report.html?objectType=2, taxi_onDuty_summer_report.html?objectType=1, taxi_onDuty_summer_report.html?objectType=2, taxi_operation_data_detail.html?objectType=1, taxi_operation_data_detail.html?objectType=2, taxi_operation_data_summary.html?objectType=1, taxi_operation_data_summary.html?objectType=2, taxi_phone_detail_report.html?objectType=1, taxi_phone_detail_report.html?objectType=2, taxi_phone_summer_report.html?objectType=1, taxi_phone_summer_report.html?objectType=2
- etiquetas usadas (sin colModel; gráfica/layout propio): Vehículo; Controlador
- endpoints: —
- exportación: —
- filtros(ids): —
- despacho objectType→páginas: 1→taxi_day_operation_report.html?objectType=1,taxi_day_operation_report.html?objectType=2; 10→serviceEvaluationSummaryReport.html?objectType=1,serviceEvaluationSummaryReport.html?objectType=2; 2→taxi_month_operation_report.html?objectType=1,taxi_month_operation_report.html?objectType=2; 3→taxi_onDuty_summer_report.html?objectType=1,taxi_onDuty_summer_report.html?objectType=2; 4→taxi_onDuty_detail_report.html?objectType=1,taxi_onDuty_detail_report.html?objectType=2; 5→taxi_phone_summer_report.html?objectType=1,taxi_phone_summer_report.html?objectType=2; 6→taxi_operation_data_detail.html?objectType=1,taxi_operation_data_detail.html?objectType=2; 7→taxi_operation_data_summary.html?objectType=1,taxi_operation_data_summary.html?objectType=2; 8→taxi_phone_detail_report.html?objectType=1,taxi_phone_detail_report.html?objectType=2; 9→serviceEvaluationDetailsReport.html?objectType=1,serviceEvaluationDetailsReport.html?objectType=2
### wisdomCarManagement/taxi_company_operating_high_low_peak.html
- menú: wisdomCar>taxiOperationReport>company_operating_high_low_peak (privi=-) «Ingresos máximos de la empresa» ?
- CHINA? · paginación: sí · charts: echarts
- js: taxi_company_operating_high_low_peak.js
- columnas (9): Indice[]; Empresa[]; date[]; Ingresos promedio[]; Ingreso promedio en horas pico[]; Ingreso promedio de tiempo promedio[]; Ingreso promedio diario del vehículo[]; Ingreso máximo del vehículo[]; Valor de salida del kilómetro[]
- endpoints: StandardTaxiOperationIncomeAction_detailExcel.action, StandardTaxiOperationIncomeAction_getSystemParam.action, StandardTaxiOperationIncomeAction_listDetail.action, reportForm.action
- exportación: StandardTaxiOperationIncomeAction_detailExcel.action
- filtros(ids): alarmDetailTable, begintime, endtime, labelBegintime, labelEndtime, labelSelecttime, labelVehicle, selectDevice, selecttime, sysuserLogDate
### wisdomCarManagement/taxi_complaint.html
- menú: wisdomCar>taxiQualityServiceReport>taxi-complaint (privi=-) «Gestión de quejas» ?
- CHINA? · paginación: sí · charts: -
- js: taxi_complaint.js
- columnas (20): Agregar[]; TODOS[]; Nombre / TEL[]; order_number[]; Operador[]; Indice[]; Placa[]; Controlador[]; Empresa[]; Color de Placa[]; Denunciante[]; Teléfono del demandante[]; Hora de la queja[]; Tipo de queja[]; Motivo de la queja[]; Notas[]; Estado[]; Usuario[]; Contenido[]; Tiempo de Manejo[]
- endpoints: StandardTaxiSupervisionAction_deleteTaxiComplaint.action, StandardTaxiSupervisionAction_detailExcel.action, StandardTaxiSupervisionAction_listTaxiComplaint.action, StandardTaxiSupervisionAction_mergeTaxiComplaint.action, reportForm.action
- exportación: StandardTaxiSupervisionAction_detailExcel.action
- filtros(ids): alarmSummaryTable, begintime, endtime, labelAlarmLength, labelBegintime, labelEndtime, labelSelecttime, labelStatus, labelVehicle, selectDevice, selecttime, sysuserLogDate
### wisdomCarManagement/taxi_day_operation_report.html
- menú: (no en menú: detalle/popup/dispatch)
- CHINA? · paginación: sí · charts: -
- js: taxi_day_operation_report.js
- columnas (20): TODOS[type]; TODOS[handleStatus]; TODOS[status]; Unidad Segundos[alarmLength]; Indice[index]; Placa[vehiIdno]; Controlador[driverInfo]; Empresa[companyName]; Color de Placa[plateType]; Tiempo[gPSDate]; Total de pedidos[totalNum]; Millaje estimado de la terminal[estimateAway]; Kilómetros de taxi[haveAway]; Millaje aéreo[nullAway]; Recargo por combustible[fuelSurcharge]; Tiempo de espera[waitTime]; Monto de la transacción[amount]; Recargo regional[regionalSurcharge]; Ingresos promedio[averageRevenue]; Valor de salida del kilómetro[kilometerOutputValue]
- endpoints: StanardTaxiOperationReportAction_summaryExcelRemix.action, StanardTaxiOperationReportAction_vehicleDaily.action, reportForm.action
- exportación: —
- filtros(ids): alarmDetailTable, begintime, endtime, labelBegintime, labelEndtime, labelSelecttime, labelVehicle, selectQuery, selecttime, sysuserLogDate
### wisdomCarManagement/taxi_emergency_plan.html
- menú: wisdomCar>taxiSupervisionReport>taxi-emergency-plan (privi=-) «Emergency dispatch plan management» ?
- CHINA? · paginación: sí · charts: -
- js: taxi_emergency_plan.js
- columnas (9): Agregar[]; Scheduling_plan_name[]; Operador[]; Indice[]; Creador[]; create_time[]; Scheduling_reason[]; Plan de despacho de emergencia[]; Enviar INFO[]
- endpoints: StandardLoginAction_getGateStoServer.action, StandardTaxiSupervisionAction_deleteTaxiEmergency.action, StandardTaxiSupervisionAction_detailExcel.action, StandardTaxiSupervisionAction_listTaxiEmergency.action, reportForm.action
- exportación: StandardTaxiSupervisionAction_detailExcel.action
- filtros(ids): alarmSummaryTable, sysuserLogDate
### wisdomCarManagement/taxi_month_operation_report.html
- menú: (no en menú: detalle/popup/dispatch)
- CHINA? · paginación: sí · charts: -
- js: taxi_month_operation_report.js
- columnas (20): TODOS[type]; TODOS[handleStatus]; TODOS[status]; Unidad Segundos[alarmLength]; Indice[index]; Placa[vehiIdno]; Controlador[driverInfo]; Empresa[companyName]; Color de Placa[plateType]; Tiempo[gPSDate]; Total de pedidos[totalNum]; Millaje estimado de la terminal[estimateAway]; Kilómetros de taxi[haveAway]; Millaje aéreo[nullAway]; Recargo por combustible[fuelSurcharge]; Tiempo de espera[waitTime]; Monto de la transacción[amount]; Recargo regional[regionalSurcharge]; Ingresos promedio[averageRevenue]; Valor de salida del kilómetro[kilometerOutputValue]
- endpoints: StanardTaxiOperationReportAction_summaryExcelRemix.action, StanardTaxiOperationReportAction_vehicleMonth.action, reportForm.action
- exportación: —
- filtros(ids): alarmDetailTable, begintime, endtime, labelBegintime, labelEndtime, labelSelecttime, labelVehicle, selectQuery, selecttime, sysuserLogDate
### wisdomCarManagement/taxi_onDuty_detail_report.html
- menú: (no en menú: detalle/popup/dispatch)
- CHINA? · paginación: sí · charts: -
- js: taxi_onDuty_detail_report.js
- columnas (28): TODOS[type]; TODOS[handleStatus]; TODOS[status]; Unidad Segundos[alarmLength]; Indice[index]; Placa[vehiIdno]; Controlador[driverInfo]; Empresa[companyName]; Color de Placa[plateType]; Hora del informe[gPSDate]; Ubicación del informe[gPSStatus]; Tiempo de servicio[startTime]; Hora de apagado en servicio[closeTime]; Valor K del dispositivo de cálculo de impuestos[kVal]; Kilometraje en servicio[workAway]; Kilometraje de trabajo en servicio[workOperationAway]; Horarios del tren[taxiTimes]; Tiempo de cronometraje[timingTime]; Importe total[totalAmount]; Ingresos no monetarios[noncashIncome]; Cargos no monetarios[noncashCharges]; Kilometraje nocturno[notWorkAraw]; Kilometraje total[totalAway]; Kilometraje operativo total[totalOperationAway]; Precio unitario[unitPrice]; Operaciones totales[totalOperationNum]; check_out_method[signOffType]; Tiempo de ejecución de la tarea[]
- endpoints: StanardTaxiOperationReportAction_onDutyDetail.action, StanardTaxiOperationReportAction_summaryExcelRemix.action, reportForm.action
- exportación: —
- filtros(ids): begintime, endtime, labelBegintime, labelEndtime, labelSelecttime, labelVehicle, labelsignOffType, selectQuery, selecttime, sysuserLogDate
### wisdomCarManagement/taxi_onDuty_summer_report.html
- menú: (no en menú: detalle/popup/dispatch)
- CHINA? · paginación: sí · charts: -
- js: taxi_onDuty_summer_report.js
- columnas (22): TODOS[type]; TODOS[handleStatus]; TODOS[status]; Unidad Segundos[alarmLength]; Indice[index]; Placa[vehiIdno]; Controlador[driverInfo]; Empresa[companyName]; Color de Placa[plateType]; Tiempo mínimo de estadísticas[minimumTime]; Tiempo estadístico máximo[maximumTime]; Tiempo de turno acumulativo[cumulativeTime]; Kilometraje en servicio[workAway]; Kilometraje de trabajo en servicio[workOperationAway]; Tiempo de cronometraje[timingTime]; Importe total[totalAmount]; Ingresos no monetarios[noncashIncome]; Cargos no monetarios[noncashCharges]; Kilometraje nocturno[notWorkAraw]; Kilometraje total[totalAway]; Kilometraje operativo total[totalOperationAway]; Operaciones totales[totalOperationNum]
- endpoints: StanardTaxiOperationReportAction_onDutySummer.action, StanardTaxiOperationReportAction_summaryExcelRemix.action, reportForm.action
- exportación: —
- filtros(ids): alarmDetailTable, begintime, endtime, labelBegintime, labelEndtime, labelSelecttime, labelVehicle, selectQuery, selecttime, sysuserLogDate
### wisdomCarManagement/taxi_operation_data_detail.html
- menú: (no en menú: detalle/popup/dispatch)
- CHINA? · paginación: sí · charts: -
- js: taxi_operation_data_detail.js
- columnas (27): TODOS[type]; TODOS[status]; Indice[index]; Operador[operator]; Placa[vehiIdno]; Controlador[driver]; Empresa[company]; Color de Placa[plateType]; Evaluación[evaluation]; Tipo de transacción[transactionType]; Monto de la transacción[amount]; Hora de embarque[upTimeStr]; Hora de entrega[downTimeStr]; Posición de embarque[startPosition]; Entrega[endPosition]; Número de invitados[people]; Millaje estimado de la terminal[estimateAway]; Kilómetros de taxi[haveAway]; Millaje aéreo[nullAway]; Tarifa adicional[surcharge]; Tarifa de pedido[intParam3]; Recargo por combustible[fuelSurcharge]; Recargo regional[regionalSurcharge]; Relación flotante de precio[priceFloatingRatio]; Tiempo de espera[waitTime]; Viajes actuales[times]; Passenger_body_temperature[strParam3]
- endpoints: StandardReportTaxiSingleOperationAction_detailExcel.action, StandardReportTaxiSingleOperationAction_listDetail.action, reportForm.action
- exportación: StandardReportTaxiSingleOperationAction_detailExcel.action
- filtros(ids): alarmDetailTable, begintime, endtime, labelBegintime, labelEndtime, labelSelecttime, labelType, labelVehicle, selectQuery, selecttime, sysuserLogDate
### wisdomCarManagement/taxi_operation_data_summary.html
- menú: (no en menú: detalle/popup/dispatch)
- CHINA? · paginación: sí · charts: -
- js: taxi_operation_data_summary.js
- columnas (17): Indice[index]; Placa[vehiIdno]; Controlador[driver]; Empresa[company]; Color de Placa[plateType]; Inicio[beginDateStr]; Finalizo[endDateStr]; Transacciones Nº.[totalNum]; Monto de la transacción[amount]; Millaje estimado de la terminal[estimateAway]; Kilómetros de taxi[haveAway]; Millaje aéreo[nullAway]; Tarifa adicional[surcharge]; Recargo por combustible[fuelSurcharge]; Recargo regional[regionalSurcharge]; Tiempo de taxi[haveTime]; Tiempo de espera[waitTime]
- endpoints: StandardReportTaxiSingleOperationAction_listSummary.action, StandardReportTaxiSingleOperationAction_summaryExcel.action, reportForm.action
- exportación: StandardReportTaxiSingleOperationAction_summaryExcel.action
- filtros(ids): alarmDetailTable, begintime, endtime, labelBegintime, labelEndtime, labelSelecttime, labelVehicle, selectQuery, selecttime, sysuserLogDate
### wisdomCarManagement/taxi_out_town.html
- menú: wisdomCar>taxiSupervisionReport>taxi-out-town (privi=-) «Gestión de fuera de la ciudad» ?
- CHINA? · paginación: sí · charts: -
- js: taxi_out_town.js
- columnas (10): Agregar[]; Operador[]; Indice[]; Placa[]; Controlador[]; Empresa[]; Color de Placa[]; Tiempo fuera de la ciudad[]; Tiempo de retorno estimado[]; Notas[]
- endpoints: StandardTaxiSupervisionAction_deleteTaxiOutTown.action, StandardTaxiSupervisionAction_detailExcel.action, StandardTaxiSupervisionAction_listTaxiOutTown.action, reportForm.action
- exportación: StandardTaxiSupervisionAction_detailExcel.action
- filtros(ids): alarmSummaryTable, begintime, endtime, labelAlarmLength, labelBegintime, labelEndtime, labelSelecttime, labelStatus, labelVehicle, selectDevice, selecttime, sysuserLogDate
### wisdomCarManagement/taxi_phone_detail_report.html
- menú: (no en menú: detalle/popup/dispatch)
- CHINA? · paginación: sí · charts: -
- js: taxi_phone_detail_report.js
- columnas (25): TODOS[type]; TODOS[source]; TODOS[status]; TODOS[handleStatus]; Unidad Segundos[alarmLength]; Indice[index]; Placa[vehiIdno]; Controlador[driverInfo]; order_number[orderNo]; Vehículo[companyName]; Color de Placa[plateType]; Creador de pedidos[create_user_id]; Tipo[order_type]; Fuente[order_source]; Estado del pedido[order_status]; Hora de creación del pedido[create_time]; Teléfono[passenger_phone]; Número[passenger_number]; Inicio[order_start_pos]; Fin[order_end_pos]; Descripción[order_desc]; Hora del pedido[obtain_time]; Ubicación de la misión[run_pos]; Tiempo de ejecución de la tarea[run_time]; Motivo de la cancelación[cancel_reason]
- endpoints: StanardTaxiOperationReportAction_phoneDetail.action, StanardTaxiOperationReportAction_summaryExcelRemix.action, reportForm.action
- exportación: —
- filtros(ids): begintime, endtime, labelBegintime, labelBusinessType, labelEndtime, labelOrderStatus, labelSelecttime, labelVehicle, selectQuery, selecttime, sysuserLogDate
### wisdomCarManagement/taxi_phone_summer_report.html
- menú: (no en menú: detalle/popup/dispatch)
- CHINA? · paginación: sí · charts: -
- js: taxi_phone_summer_report.js
- columnas (15): TODOS[type]; TODOS[source]; completed[status]; TODOS[handleStatus]; Unidad Segundos[alarmLength]; Indice[index]; Placa[vehiIdno]; Controlador[driverInfo]; Empresa[companyName]; Color de Placa[plateType]; Fecha mínima de pedido[minimum_order_date]; Fecha máxima de pedido[maximum_order_date]; Total de pedidos[ordersNumber]; Tarifa de pedido[order_fee]; Monto de la transacción[transaction_amount]
- endpoints: StanardTaxiOperationReportAction_phoneSummer.action, StanardTaxiOperationReportAction_summaryExcelRemix.action, reportForm.action
- exportación: —
- filtros(ids): alarmDetailTable, begintime, endtime, labelBegintime, labelBusinessType, labelEndtime, labelOrderStatus, labelSelecttime, labelVehicle, selectQuery, selecttime, sysuserLogDate
### wisdomCarManagement/taxi_white_evening_shift_income.html
- menú: wisdomCar>taxiOperationReport>white_evening_shift_income (privi=-) «Ingresos de la noche blanca» ?
- CHINA? · paginación: sí · charts: echarts
- js: taxi_white_evening_shift_income.js
- columnas (9): Indice[]; Empresa[]; date[]; Ingresos promedio[]; Ingreso promedio del turno de blancos[]; Ingreso promedio del turno de noche[]; Ingreso promedio diario del vehículo[]; Ingreso máximo del vehículo[]; Valor de salida del kilómetro[]
- endpoints: StandardTaxiOperationIncomeAction_detailExcel.action, StandardTaxiOperationIncomeAction_getSystemParam.action, StandardTaxiOperationIncomeAction_listDetail.action, reportForm.action
- exportación: StandardTaxiOperationIncomeAction_detailExcel.action
- filtros(ids): alarmDetailTable, begintime, endtime, labelBegintime, labelEndtime, labelSelecttime, labelVehicle, selectDevice, selecttime, sysuserLogDate
### wisdomCarManagement/transportDistanceDistribution/statisticsReport.html
- menú: (no en menú: detalle/popup/dispatch)
- CHINA? · paginación: sí · charts: echarts,highcharts
- js: statisticsReport.js
- columnas (0): —
- etiquetas usadas (sin colModel; gráfica/layout propio): Guardando ...; Guardar fallo!
- endpoints: StanardTaxiOperationReportAction_exportTransport.action, StanardTaxiOperationReportAction_getHaulDistanceDistributed.action, reportForm.action
- exportación: —
- filtros(ids): begintime, endtime, inputtime, labelBegintime, labelEndtime, labelSelecttime, selectCompany, selectDriver, selectName, selectVehicle, selecttime, sysuserLogDate
### wisdomCarManagement/transportDistanceDistribution/transportDistanceDistribution.html
- menú: wisdomCar>taxiOperationReport>transportDistanceDistribution (privi=-) «Distribución de la distancia del transporte» ?objectType=4
- CHINA? · paginación: n/d · charts: -
- js: transportDistanceDistribution.js
- columnas (0): —
- páginas referenciadas (dispatcher): statisticsReport.html?selectType=1, statisticsReport.html?selectType=2, statisticsReport.html?selectType=3
- etiquetas usadas (sin colModel; gráfica/layout propio): Vehículo; Controlador; Compañía
- endpoints: —
- exportación: —
- filtros(ids): —

---
Total páginas listadas: 276. Excluidos 75 stubs de 488 bytes (404/duplicados del espejo, rutas relativas rotas). Sin columnas ni endpoint detectados (revisar a mano): 15
- 808gps/StatisticalReports/drivingBehavior_unknow.html
- 808gps/StatisticalReports/exportDailyRpt.html
- 808gps/StatisticalReports/exportMonthlyRpt.html
- 808gps/StatisticalReports/exportWeeklyRpt.html
- 808gps/StatisticalReports/focus_alarm_detail.html
- 808gps/StatisticalReports/loginStatisticsSwitch.html
- 808gps/StatisticalReports/pos_analy_unknow.html
- 808gps/StatisticalReports/swtichVehiNetInPage.html
- 808gps/wisdomCarManagement/Group_operation_statistics/Group_operation_consolidation_statistics.html
- 808gps/wisdomCarManagement/Group_operation_statistics/Group_operation_statistics.html
- 808gps/wisdomCarManagement/Industry_data_analysis/Industry_data_analysis.html
- 808gps/wisdomCarManagement/TaxiPhoneOrderManagement/common_car_appointment_locations.html
- 808gps/wisdomCarManagement/Working_vehicle_statistics/Working_vehicle_statistics.html
- 808gps/wisdomCarManagement/swtichVehiNetInPage.html
- 808gps/wisdomCarManagement/transportDistanceDistribution/transportDistanceDistribution.html

## Despachadores (menú → parámetro → página real; cada página real tiene 2 vistas objectType=1 vehículo / 2 conductor-grupo salvo indicación)

### swtichVehiNetInPage.html (objectType)
- objectType=1 → alarm_detail_shubiao.html?objectType=1, alarm_detail_shubiao.html?objectType=2  ← menú: (no en menú)
- objectType=2 → abnormal_detail_shubiao.html?objectType=1, abnormal_detail_shubiao.html?objectType=2  ← menú: Evidencia de conducción anormal (subiao-abnormality-report)
- objectType=3 → tire_detail_shubiao.html?objectType=1, tire_detail_shubiao.html?objectType=2  ← menú: Evidencia de alarma de presión de neumáticos (subiao-tire-report)
- objectType=4 → other_detail_shubiao.html?objectType=1, other_detail_shubiao.html?objectType=2  ← menú: Evidencia de vigilancia de puntos ciegos (subiao-rear-report)
- objectType=5 → inspection_detail.html?objectType=1, inspection_detail.html?objectType=7  ← menú: (no en menú)
- objectType=6 → loginRate.html?objectType=2, loginRate.html?rtype=2&objectType=1  ← menú: Estadísticas de tarifas en línea RPT diario (loginRate-detail)
- objectType=7 → safeAlarmHandle.html?objectType=1, safeAlarmHandle.html?objectType=2  ← menú: Mango de seguridad activa (safeAlarmHandle)
- objectType=8 → user_log.html?objectType=0, user_log.html?objectType=0&rtype=2, user_log.html?objectType=1&rtype=2  ← menú: Registro de Acciones Usuario (user-log)
- objectType=9 → userMedia_log.html?objectType=0&rtype=2, userMedia_log.html?objectType=1&rtype=2  ← menú: Detalles de los medios del usuario (userMedia-log)
- objectType=10 → licheng_driver_summary.html, licheng_summary.html?objectType=0&rtype=2, licheng_summary.html?objectType=1  ← menú: Resumen de Kilometraje (licheng-summary)
- objectType=11 → fierce_driving_shubiao.html?objectType=1, fierce_driving_shubiao.html?objectType=2  ← menú: Centro de pruebas de conducción intensa (fierce-driving-report)
- objectType=12 → satellite_position_shubiao.html?objectType=1, satellite_position_shubiao.html?objectType=2  ← menú: Centro de pruebas de posicionamiento de satélites (satellite-position-report)
- objectType=13 → intelligent_detection_shubiao.html?objectType=1, intelligent_detection_shubiao.html?objectType=2  ← menú: Centro de pruebas de pruebas inteligentes (intelligent-testing-report)
- objectType=14 → safePlatromAlarmHandle.html?objectType=1, safePlatromAlarmHandle.html?objectType=2  ← menú: (no en menú)
- objectType=15 → driver_identification_subiao.html?objectType=1, driver_identification_subiao.html?objectType=2  ← menú: Centro de pruebas de identificación de conductores (driver-identification-evidence)
- objectType=16 → vehicle_operation_monitoring_subiao.html?objectType=1, vehicle_operation_monitoring_subiao.html?objectType=2  ← menú: Centro de pruebas de supervisión de la operación del vehículo (vehicle-operation-monitoring-evidence)
- objectType=17 → equipment_failure_monitoring_subiao.html?objectType=1, equipment_failure_monitoring_subiao.html?objectType=2  ← menú: Centro de evidencia de monitoreo de fallas de equipos (equipment-failure-monitoring-evidence)
- objectType=18 → device_data_repair_detail.html?objectType=2, device_data_repair_detail.html?rtype=2&objectType=1  ← menú: (no en menú)
- objectType=23 → trip_statistics_summary_report.html?objectType=0&rtype=2, trip_statistics_summary_report.html?objectType=1&rtype=2, trip_statistics_summary_report.html?objectType=2  ← menú: Tabla de resumen de estadísticas de viaje (Trip-statistics-summary-table)
- objectType=blackVehicle → /808gps/DirtTruckManagement/blackVehicleAlarm.html?objectType=1, /808gps/DirtTruckManagement/blackVehicleAlarm.html?objectType=2  ← menú: Informe de acuerdo de alarma en la lista negra (blackVehicleListReportAlarm)
- objectType=fierceDrivingIo → fierce_driving_shubiao.html?type=io&objectType=1, fierce_driving_shubiao.html?type=io&objectType=2  ← menú: IO Alarm Evidence Center (fierce-driving-io-report)
- objectType=chengweiAlarm → /808gps/SupervisionReportChengWei/supervision_alarm.html?rtype=2&pageType=1&objectType=1, /808gps/SupervisionReportChengWei/supervision_alarm.html?rtype=2&pageType=1&objectType=2  ← menú: Procesamiento de alarma de clave (supervision_chengwei_alarm)
### wisdomCarManagement/swtichVehiNetInPage.html (objectType)
- objectType=1 → taxi_day_operation_report.html?objectType=1, taxi_day_operation_report.html?objectType=2  ← menú: Estadísticas de operaciones diarias (daily-operation)
- objectType=2 → taxi_month_operation_report.html?objectType=1, taxi_month_operation_report.html?objectType=2  ← menú: Estadísticas de operaciones mensuales (monthly_operating)
- objectType=3 → taxi_onDuty_summer_report.html?objectType=1, taxi_onDuty_summer_report.html?objectType=2  ← menú: Turno de verano RPT (OnDuty_Summer)
- objectType=4 → taxi_onDuty_detail_report.html?objectType=1, taxi_onDuty_detail_report.html?objectType=2  ← menú: Detalle de turno RPT (OnDuty_Detail)
- objectType=5 → taxi_phone_summer_report.html?objectType=1, taxi_phone_summer_report.html?objectType=2  ← menú: Resumen de pedido de teléfono RPT (phone_Summer)
- objectType=6 → taxi_operation_data_detail.html?objectType=1, taxi_operation_data_detail.html?objectType=2  ← menú: Detalle de datos de ingresos operativos (taxi_operation_data_detail)
- objectType=7 → taxi_operation_data_summary.html?objectType=1, taxi_operation_data_summary.html?objectType=2  ← menú: Resumen de datos de ingresos operativos (taxi_operation_data_summary)
- objectType=8 → taxi_phone_detail_report.html?objectType=1, taxi_phone_detail_report.html?objectType=2  ← menú: Detalle de pedido telefónico RPT (phone_Detail)
- objectType=9 → serviceEvaluationDetailsReport.html?objectType=1, serviceEvaluationDetailsReport.html?objectType=2  ← menú: Detalles de la evaluación del servicio RPT (service_Evaluation_Details_Report)
- objectType=10 → serviceEvaluationSummaryReport.html?objectType=1, serviceEvaluationSummaryReport.html?objectType=2  ← menú: Resumen de evaluación del servicio RPT (service_evaluation_summary_report)
### drivingBehavior_unknow.html (pageType)
- pageType=1 → driver_report_summary.html?objectType=2, driver_report_summary.html?rtype=2&objectType=1  ← menú: Resumen de la tarjeta perforada del controlador (driverReport-summary)
- pageType=2 → driver_report_detail.html?objectType=2, driver_report_detail.html?rtype=2&objectType=1  ← menú: Detalle de la tarjeta perforada del controlador (driverReport-detail)
- pageType=3 → safeAlarm_performance_driver.html?objectType=1, safeAlarm_performance_driver.html?objectType=2  ← menú: Consulta de evidencia de identificación del conductor (safeAlarm-performance-driver)
- pageType=4 → trip_statistics_detailed_report.html?objectType=1, trip_statistics_detailed_report.html?objectType=2  ← menú: Tabla estadística de viajes (Statistics-trip-statistics)
- pageType=6 → network_access_rate.html?objectType=1, network_access_rate.html?objectType=2  ← menú: (no en menú)
- pageType=7 → joint_control_online_rate_report.html?objectType=1, joint_control_online_rate_report.html?objectType=2  ← menú: (no en menú)
- pageType=8 → network_track_integrity_rate_report.html?objectType=1, network_track_integrity_rate_report.html?objectType=2  ← menú: (no en menú)
- pageType=9 → online_data_pass_rate_report.html?objectType=1, online_data_pass_rate_report.html?objectType=2  ← menú: (no en menú)
- pageType=10 → online_job_inspection_response_rate_report.html?objectType=1, online_job_inspection_response_rate_report.html?objectType=2  ← menú: (no en menú)
- pageType=11 → drivingBehavior_unknow_detail.html?objectType=1, drivingBehavior_unknow_detail.html?objectType=2, network_not_speeding_table.html?objectType=1, network_not_speeding_table.html?objectType=2  ← menú: (no en menú)
### pos_analy_unknow.html (pageType)
- pageType=1 → Monthly_report_on_online_rate.html?objectType=1, Monthly_report_on_online_rate.html?objectType=2  ← menú: Informe mensual sobre la tarifa online (Monthly_report_on_online_rate)
- pageType=2 → vehi_gps_online_rate.html?objectType=1&rtype=2, vehi_gps_online_rate.html?objectType=2  ← menú: report_login_rate_detail (gps-online-rate)
- pageType=3 → report_liCheng_detail_monthly.html?objectType=1, report_liCheng_detail_monthly.html?objectType=2, report_liCheng_detail_monthly.html?objectType=3  ← menú: Kilometraje Mensual (report_liCheng_detail_monthly)
- pageType=4 → Online_rate_month_report.html?objectType=1, Online_rate_month_report.html?objectType=2  ← menú: Informe mensual de tarifas en línea (Online_rate_month_report)
- pageType=5 → safeAlarm_performance_driver.html?objectType=1, safeAlarm_performance_driver.html?objectType=2, vehi_gps_online_rate_range.html?objectType=1&rtype=2, vehi_gps_online_rate_range.html?objectType=2  ← menú: Online Rate Report (gps-online-rate-range)
### loginStatisticsSwitch.html (objectType)
- objectType=1 → ?  ← menú: Informe estadístico (login_report_Statistics)
