# Acciones REST pendientes (no casan con ACTION_RE)

No van en `allowed_actions.txt`; se sirven por la pasarela REST (`/api/rest`, prefijos en `allowed_rest_prefixes.txt`).
Origen: docs/acciones-pendientes-seguridad.txt (feature/seguridad-activa).

| Nombre del front | Ruta REST en el CMS |
|---|---|
| StandardAlarmAppeal_audit | /report/alarm_appeal/audit (HUECO análisis 25: {id, result 4|1|3, comment}) |
| StandardAlarmAppeal_loadAppealPage | /report/alarm_appeal/loadAppealPage |
| StandardAlarmAppeal_save | /report/alarm_appeal/save (HUECO análisis 25: {guid|id, reason}) |
| StandardChuanBiaoVehicleTypeAlarm_list | sin ruta indicada en el origen |
| StandardLastSafetyAlarm_list | /LastSafetyAlarm/list (params por confirmar) |
| StandardReportAlarmSuBiao_alarmEvidence | /report/StandardReportAlarmSuBiao_alarmEvidence.action |
| StandardReportAlarmSuBiao_detail | /report/StandardReportAlarmSuBiao_detail.action |
| StandardReportAlarmSuBiao_driverDetail | /report/StandardReportAlarmSuBiao_driverDetail.action |
| StandardReportAlarmSuBiao_getCompanyArmAnalyze | /report/StandardReportAlarmSuBiao_getCompanyArmAnalyze.action |
| StandardReportAlarmSuBiao_getCompanyComplexReportEx | /report/StandardReportAlarmSuBiao_getCompanyComplexReportEx.action |
| StandardReportAlarmSuBiao_getCompanyPortrait | /report/StandardReportAlarmSuBiao_getCompanyPortrait.action |
| StandardReportAlarmSuBiao_getCompanyReportEx | /report/StandardReportAlarmSuBiao_getCompanyReportEx.action |
| StandardReportAlarmSuBiao_getCompanySafetyReportEx | /report/StandardReportAlarmSuBiao_getCompanySafetyReportEx.action |
| StandardReportAlarmSuBiao_getDriverArmAnalyze | /report/StandardReportAlarmSuBiao_getDriverArmAnalyze.action |
| StandardReportAlarmSuBiao_getDriverGrade | /report/StandardReportAlarmSuBiao_getDriverGrade.action |
| StandardReportAlarmSuBiao_getDriverScore | /report/StandardReportAlarmSuBiao_getDriverScore.action |
| StandardReportAlarmSuBiao_getGradeStandard | /report/StandardReportAlarmSuBiao_getGradeStandard.action |
| StandardReportAlarmSuBiao_getVehiSafetyReportEx | /report/StandardReportAlarmSuBiao_getVehiSafetyReportEx.action |
| StandardReportAlarmSuBiao_getVehicleArmAnalyze | /report/StandardReportAlarmSuBiao_getVehicleArmAnalyze.action |
| StandardReportAlarmSuBiao_getVehicleScore | /report/StandardReportAlarmSuBiao_getVehicleScore.action |
| StandardReportAlarmSuBiao_saveGradeStandard | /report/StandardReportAlarmSuBiao_saveGradeStandard.action |
