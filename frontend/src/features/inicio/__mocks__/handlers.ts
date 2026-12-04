import { http, HttpResponse } from 'msw'

const R = '/api/rest/report/StandardReportAlarmSuBiao_'
const days = [1764547200000, 1764633600000, 1764720000000]

/** Handlers MSW del tablero (formas inferidas del código de CMSV6). `fail` hace fallar esas acciones con error del CMS. */
export function inicioHandlers(opts: { fail?: string[]; empty?: boolean } = {}) {
  const calls: Record<string, number> = {}
  const route = (name: string, body: Record<string, unknown>, path = R) =>
    http.post(`${path}${name}${path.startsWith('/api/rest/') ? '.action' : ''}`, () => {
      calls[name] = (calls[name] ?? 0) + 1
      if (opts.fail?.includes(name)) return HttpResponse.json({ result: 111002 })
      return HttpResponse.json(opts.empty ? { result: 0 } : body)
    })
  const handlers = [
    route('getBoardSummary', { result: 0, infos: { vehiCount: 912, onlineVehiCount: 400, licheng: 120.5, workTime: 7200, companyCount: 3, driverCount: 80, todayOnlineVehiCount: 500, alarmVehiCount: 12 } }),
    route('getV6BasicPanelData', { result: 0, infos: { vehiStatus: [800, 50, 40, 22], alarmCount: [5, 4, 3, 2, 1, 0, 0, 0], vehicleOnlineConditions: days.map((d, i) => ({ gpsDate: d, count: 300 + i * 20 })), alarmThrends: days.map((d, i) => ({ gpsDate: d, totalAlarmCount: 10 + i })) } }),
    route('getV6VehicleAlarmTop', { result: 0, infos: [{ vehiIdno: 'AAA100', totalAlarmCount: 30 }, { vehiIdno: 'BBB200', totalAlarmCount: 12 }] }),
    route('getV6VehicleLichengTop', { result: 0, lichengTop: [{ vehiIdno: 'CCC300', licheng: 410.256 }] }),
    route('getV6VehicleWorkTimeTop', { result: 0, workTimeTop: [{ vehiIdno: 'DDD400', workTime: 36000 }] }),
    route('getInstrumentPanel', { result: 0, info: { adasCount: 10, dsmCount: 5, bsdCount: 2, fdCount: 1, spCount: 0, idcount: 3, driverCount: 4, expiryCount: 2, handleRate: 87.5, unHandleCount: 9, vehiCount: 300 } }),
    route('getInstrumentPanelAlarm', { result: 0, interValDate: days, chartsData: days.map((_, i) => [{ licheng: 100, arm101_count: 5 + i, arm102_count: 2, arm103_count: 1, arm104_count: 1, arm105_count: 1, arm106_count: 3 }]) }),
    route('getVehicleArmTop', { result: 0, vehicleChartsData: [{ vehiIdno: 'AAA100', armKilometers: 3.5 }] }),
    route('getDriverScoreTop', { result: 0, driverChartsData: [{ driverName: 'Ana Pérez', totalScore: 91 }] }),
    route('getCompanyArmTop', { result: 0, companyChartsData: [{ companyName: 'COPETRAN', armKilometers: 2.1 }] }),
    route('getInstrumentPanelAlarmHandleRate', { result: 0, chartsData: { '2026-12-01': { alarmCount: 10, alarmHandle: 8, alarmNormalHandle: 6, alarmTimeOutHandle: 2, unHandleCount: 2, alarmHandleRate: 80 }, '2026-12-02': { alarmCount: 5, alarmHandle: 5, alarmNormalHandle: 5, alarmTimeOutHandle: 0, unHandleCount: 0, alarmHandleRate: 100 } } }),
    route('getDataMainBoard', { result: 0, infos: { count: 400, vehiCount: 912, onlineUsers: 3, users: 20, devices: 900, gpsError: 30 } }),
    route('getChoiceVehiOnlineDate', { result: 0, info: { count: 700, vehiCount: 912 } }),
    route('getKeyAlarmConfig', { result: 0, info: { dataValue: '11,49' } }),
    http.post('/api/cms/StandardApiAction_getSupervisionBoardData', () => HttpResponse.json(opts.empty ? { result: 0 } : { result: 0, totalCompany: 2, isAdmin: 1, lowerPlatformTotal: 4, info: [{ rn: 'Santander', coms: [{ cn: 'COPETRAN', vehSum: 100, vehOl: 60, vehPt: 80, vehDt: 0, vehFt: 20, vehOt: 0, alarm: '11_5,49_2,99_100', alarmHandle: '11_3' }, { cn: 'OTRA', vehSum: 10, vehOl: 5, alarm: '49_1' }] }] })),
  ]
  return { handlers, calls }
}
