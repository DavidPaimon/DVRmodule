import { assertResultOk, cmsPost } from '../../shared/api/cmsPost'
import {
  normalizeAlarmTrend, normalizeBasicPanel, normalizeDataBoard, normalizeHandleRate, normalizeInstrument, normalizeOnlineWindow, normalizeSummary, normalizeSupervision, normalizeTop, parseKeyAlarms,
} from './normalize'

/** Días que consulta el CMS: 0 = ayer/último día, 6 = 7 días, 29 = 30 días (significado exacto de 0 sin verificar). */
export type SearchDays = 0 | 6 | 29
const R = 'StandardReportAlarmSuBiao_'
const post = async (action: string, params: Record<string, string | number | undefined>, signal?: AbortSignal): Promise<unknown> => assertResultOk(await cmsPost<unknown>(action, params, { signal, timeoutMs: 30_000 }))

// Todas son lecturas (POST sin cuerpo, como CMSV6).
export const fetchSummary = async (d: SearchDays, s?: AbortSignal) => normalizeSummary(await post(`${R}getBoardSummary`, { searchDays: d }, s))
export const fetchBasicPanel = async (d: SearchDays, s?: AbortSignal) => normalizeBasicPanel(await post(`${R}getV6BasicPanelData`, { searchDays: d }, s))
export const fetchVehicleAlarmTop = async (d: SearchDays, status: 0 | 1, s?: AbortSignal) => normalizeTop(((await post(`${R}getV6VehicleAlarmTop`, { searchDays: d, status }, s)) as { infos?: unknown }).infos, 'vehiIdno', 'totalAlarmCount')
export const fetchMileageTop = async (d: SearchDays, status: 0 | 1, s?: AbortSignal) => normalizeTop(((await post(`${R}getV6VehicleLichengTop`, { searchDays: d, status }, s)) as { lichengTop?: unknown }).lichengTop, 'vehiIdno', 'licheng')
export const fetchWorkTimeTop = async (d: SearchDays, status: 0 | 1, s?: AbortSignal) => normalizeTop(((await post(`${R}getV6VehicleWorkTimeTop`, { searchDays: d, status }, s)) as { workTimeTop?: unknown }).workTimeTop, 'vehiIdno', 'workTime', 3600)

export const fetchInstrument = async (d: SearchDays, s?: AbortSignal) => normalizeInstrument(await post(`${R}getInstrumentPanel`, { searchDays: d }, s))
/** `value`: categoría 0 todas, 1 ADAS, 2 DSM, 3 BSD, 4 conducción feroz, 5 posicionamiento, 7 detección inteligente. */
export const fetchAlarmTrend = async (d: SearchDays, value: number, s?: AbortSignal) => normalizeAlarmTrend(await post(`${R}getInstrumentPanelAlarm`, { searchDays: d, value }, s))
export const fetchVehicleArmTop = async (d: SearchDays, status: 0 | 1, s?: AbortSignal) => normalizeTop(((await post(`${R}getVehicleArmTop`, { searchDays: d, status }, s)) as { vehicleChartsData?: unknown }).vehicleChartsData, 'vehiIdno', 'armKilometers')
export const fetchDriverScoreTop = async (d: SearchDays, status: 0 | 1, s?: AbortSignal) => normalizeTop(((await post(`${R}getDriverScoreTop`, { searchDays: d, status }, s)) as { driverChartsData?: unknown }).driverChartsData, 'driverName', 'totalScore')
export const fetchCompanyArmTop = async (d: SearchDays, status: 0 | 1, s?: AbortSignal) => normalizeTop(((await post(`${R}getCompanyArmTop`, { searchDays: d, status }, s)) as { companyChartsData?: unknown }).companyChartsData, 'companyName', 'armKilometers')
export const fetchHandleRate = async (d: SearchDays, status: 0 | 1 | 2, s?: AbortSignal) => normalizeHandleRate(await post(`${R}getInstrumentPanelAlarmHandleRate`, { searchDays: d, status }, s))

export const fetchDataBoard = async (s?: AbortSignal) => normalizeDataBoard(await post(`${R}getDataMainBoard`, {}, s))
export const fetchOnlineWindow = async (day: number, s?: AbortSignal) => normalizeOnlineWindow(await post(`${R}getChoiceVehiOnlineDate`, { day }, s))
export const fetchSupervision = async (d: SearchDays, s?: AbortSignal) => normalizeSupervision(await post('StandardApiAction_getSupervisionBoardData', { searchDays: d }, s))
export const fetchKeyAlarms = async (s?: AbortSignal) => parseKeyAlarms(await post(`${R}getKeyAlarmConfig`, {}, s))
