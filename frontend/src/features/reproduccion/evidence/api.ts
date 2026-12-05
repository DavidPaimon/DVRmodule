import { actionPath, cmsPost } from '../../../shared/api/cmsPost'
import { ApiError } from '../../../shared/api/ApiError'
import { mediaUrl } from '../../../shared/api/mediaUrl'
import { cmsResultMessage } from '../api/errors'
import { fetchBlob } from '../lib/download'
import { gw } from '../../../shared/api/gw'
import { toServerString } from '../lib/dates'

type Raw = Record<string, unknown>
const str = (v: unknown): string => (v === null || v === undefined ? '' : String(v))
const num = (v: unknown): number | null => {
  const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : typeof v === 'number' ? v : NaN
  return Number.isFinite(n) ? n : null
}

export type EvidenceKind = 'driver' | 'operation' | 'equipment'
/** `objectType` de swtichVehiNetInPage: 15 identificación de conductor, 16 operación del vehículo, 17 fallas de equipos. */
export const OBJECT_TYPE: Record<EvidenceKind, number> = { driver: 15, operation: 16, equipment: 17 }

export interface Identification {
  /** -2 comparación fallida, -1 no identificado, 0 fallo, 1 éxito */
  result: number
  /** 0-100 */
  similarity: number | null
  reasonCode: number | null
  captureImage: string
  referenceImage: string
  /** 0 sin tramitar, otro tramitado */
  status: number
  handleUser: string
  handleTime: string
  handleContent: string
}

export interface EvidenceItem {
  guid: string
  plate: string
  devIdno: string
  company: string
  alarmType: string
  alarmTypeName: string
  time: string
  /** Fin de la alarma (hora del servidor). */
  endTime?: string
  speed: number | null
  address: string
  lat: number | null
  lng: number | null
  driverId: string
  driverName: string
  hasVideo: boolean
  hasImage: boolean
  handled: boolean
  identification: Identification | null
}

export interface EvidenceQuery {
  kind: EvidenceKind
  vehicleIds: number[]
  begin: Date
  end: Date
  page: number
  pageSize: number
}

export interface EvidencePage {
  items: EvidenceItem[]
  total: number
}

/**
 * `armType` por página (public.js `alarmClassification`, tipos con `protocolValue = -1`): bit 7 identificación de
 * conductor, bit 8 supervisión de la operación, bit 9 fallas de equipos.
 */
export const ARM_TYPES: Record<EvidenceKind, string[]> = {
  driver: ['510', '511', '699', '643', '697', '698', '636', '686', '646', '647', '648', '649', '696', '664'],
  operation: ['512', '513', '514', '515', '523', '524'],
  equipment: ['516', '517', '518', '519', '520', '521', '522'],
}
/** Alarmas de identificación cuyo `imgInfo` es una ruta de imagen y no un conteo (driver_identification_subiao.js). */
export const isIdentityAlarm = (t: string): boolean => ['646', '647', '648', '649'].includes(t)

const deg = (v: number | null): number | null => (v === null || v === 0 ? null : Math.abs(v) > 1000 ? v / 1e6 : v)

/** Fila de `StandardReportAlarmSuBiao_detail` -> evidencia. Tolerante a nulos; descarta filas sin guid. */
export function normalizeEvidenceRow(r: Raw, kind: EvidenceKind): EvidenceItem | null {
  const guid = str(r.guid)
  const time = str(r.bTimeStr)
  if (!guid || !time) return null
  const armType = str(r.armType)
  const imgInfo = str(r.imgInfo)
  const sp = num(r.startSpeed)
  const st1 = num(r.startStatus1) ?? 0
  const hs = num(r.handleStatus) ?? 0
  const identity = kind === 'driver' && armType !== '' && (isIdentityAlarm(armType) || num(r.armInfo) !== null)
  return {
    guid, plate: str(r.vehiIdno), devIdno: str(r.devIdno), company: str(r.companyName), alarmType: armType, alarmTypeName: str(r.armTypeStr) || armType,
    time, endTime: str(r.eTimeStr) || time, speed: sp !== null && st1 % 2 === 1 ? sp / 10 : null, address: str(r.startPosition),
    lat: deg(num(r.startWeiDu)), lng: deg(num(r.startJingDu)), driverId: str(r.driverId ?? r.param4), driverName: str(r.driverInfo),
    hasVideo: false, hasImage: isIdentityAlarm(armType) ? imgInfo !== '' : (num(r.imgInfo) ?? 0) > 0,
    handled: hs !== 0,
    identification: identity ? {
      result: num(r.armInfo) ?? 0, similarity: num(r.param1) !== null ? num(r.param1)! / 100 : null, reasonCode: num(r.param3),
      captureImage: imgInfo.split(';')[0] ?? '', referenceImage: faceImage(imgInfo), status: hs,
      handleUser: str(r.handleuser), handleTime: str(r.handleTime), handleContent: str(r.handleContent),
    } : null,
  }
}

/** Segunda imagen de `imgInfo` («captura;referencia»): si no tiene extensión, el CMS le añade `_face.jpg`. */
export function faceImage(imgInfo: string): string {
  const second = imgInfo.split(';')[1] ?? ''
  if (!second) return ''
  return second.includes('.') ? second : `${second}_face.jpg`
}

/**
 * Lista de evidencias: `StandardReportAlarmSuBiao_detail` (la usan las páginas *_subiao del CMS; `objectType=1`
 * vehículo), con `json={vehiIdnos}` y paginación del servidor (`pagination.totalRecords`).
 */
export async function listEvidence(q: EvidenceQuery & { devIdnos: string[]; plates?: string[] }, signal?: AbortSignal): Promise<EvidencePage> {
  const r = await cmsPost<{ result?: number; infos?: unknown; pagination?: Raw }>(
    'StandardReportAlarmSuBiao_detail',
    {
      json: JSON.stringify({ vehiIdnos: (q.plates && q.plates.length ? q.plates.join(',') : '*') }),
      begintime: toServerString(q.begin), endtime: toServerString(q.end), handleStatus: -1, handleWay: -1, type: ARM_TYPES[q.kind].join(','),
      objectType: 1, excelType: 4, isInt: 1, toMap: 10, selCompanyId: '', vehicleType: '', currentPage: q.page, pageRecords: q.pageSize,
    },
    { signal },
  )
  const res = num(r?.result) ?? 0
  if (res !== 0) throw new ApiError(422, 'cms_error', cmsResultMessage(res))
  const items: EvidenceItem[] = []
  for (const row of Array.isArray(r?.infos) ? (r.infos as Raw[]) : []) {
    const it = row && typeof row === 'object' ? normalizeEvidenceRow(row, q.kind) : null
    if (it) items.push(it)
  }
  return { items, total: num(r?.pagination?.totalRecords) ?? items.length }
}

export interface EvidenceMedia {
  url: string
  /** Texto accesible. */
  name: string
}

export interface EvidenceDetailData {
  /** `infos.rec`: id de la alarma en el servidor (InfoID al tramitar). */
  recId: string
  plate: string
  alarmType: string
  time: string
  speed: number | null
  company: string
  address: string
  lat: number | null
  lng: number | null
  driverName: string
  driverContact: string
  driverLicense: string
  videos: EvidenceMedia[]
  images: EvidenceMedia[]
  hasStatusData: boolean
  /** Medios que el servidor espera (`infos.im`) y los que ya llegaron: mientras falten se reintenta. */
  expectedMedia: number
  receivedMedia: number
  /** Archivo de datos de estado (`bins[0].fl` / `fsl`) para binExport. */
  statusFile: { path: string; down: string } | null
  handleContent: string
}

/** Solo se aceptan URLs del propio proxy; una URL de un servidor C++ no se usa nunca (ni lleva jsession). */
export function safeMediaUrl(u: unknown): string | null {
  const s = str(u)
  return s.startsWith('/api/media/') && !s.includes('jsession') ? s : null
}

/** Imagen de alarma a partir de un registro `images[]`: `url` ya proxificada, o `FPATH/FLENGTH/FOFFSET` de `fsl`. */
function imageOf(r: Raw, plate: string, i: number): EvidenceMedia | null {
  const direct = safeMediaUrl(r.url)
  const name = `Imagen ${i + 1} de la alarma de ${plate}`
  if (direct) return { url: direct, name }
  try {
    const u = new URL(str(r.fsl), 'http://x')
    const path = u.searchParams.get('FPATH')
    if (!path) return null
    return { url: mediaUrl('alarm-image', { path, length: u.searchParams.get('FLENGTH') ?? 0, offset: u.searchParams.get('FOFFSET') ?? 0, name: 'evidencia.jpg' }), name }
  } catch {
    return null
  }
}

/** `alarmEvidence`: 1 llamada por guid + hora de inicio + tipo (sin paginación). */
export async function fetchEvidence(p: { guid: string; time: string; alarmType: string; devIdno?: string }, signal?: AbortSignal): Promise<EvidenceDetailData> {
  const raw = await cmsPost<Raw>('StandardApiAction_alarmEvidence', { guid: p.guid, begintime: p.time, alarmType: p.alarmType, toMap: 10, language: 'es', noSession: 1, devIdno: p.devIdno || undefined }, { signal })
  const result = num(raw?.result) ?? 0
  if (result !== 0) throw new ApiError(422, 'cms_error', cmsResultMessage(result, str(raw?.resultTip)))
  const info = (raw?.infos && typeof raw.infos === 'object' ? raw.infos : null) as Raw | null
  const gps = (raw?.gpsValue && typeof raw.gpsValue === 'object' ? raw.gpsValue : {}) as Raw
  const vids = Array.isArray(raw?.vedios) ? (raw.vedios as Raw[]) : []
  const imgs = Array.isArray(raw?.images) ? (raw.images as Raw[]) : []
  if (!info && vids.length === 0 && imgs.length === 0) throw new ApiError(404, 'not_found', 'La información de esta evidencia ya no existe.')
  const plate = str(info?.vn ?? info?.pl)
  const binsArr = Array.isArray(raw?.bins) ? (raw.bins as Raw[]) : []
  const othersArr = Array.isArray(raw?.others) ? (raw.others as unknown[]) : []
  const b0 = binsArr[0]
  const statusFile = b0 && str(b0.fl) ? { path: str(b0.fl), down: str(b0.fsl) } : null
  return {
    plate,
    alarmType: str(info?.tp ?? p.alarmType),
    time: str(info?.dtStr ?? p.time),
    speed: num(info?.sp) !== null ? num(info?.sp)! / 10 : null,
    company: str(info?.cn),
    address: str(info?.lc),
    lat: num(gps.mapWeiDu ?? info?.wd),
    lng: num(gps.mapJingDu ?? info?.jd),
    driverName: str(info?.dn),
    driverContact: str(info?.dp),
    driverLicense: str(info?.dc),
    videos: vids.flatMap((v, i) => {
      const u = safeMediaUrl(v.url ?? v.wfsl)
      return u ? [{ url: u, name: `Video ${i + 1} de la alarma de ${plate}` }] : []
    }),
    images: imgs.flatMap((im, i) => {
      const m = imageOf(im, plate, i)
      return m ? [m] : []
    }),
    hasStatusData: statusFile !== null,
    expectedMedia: num(info?.im) ?? 0,
    receivedMedia: vids.length + imgs.length + binsArr.length + othersArr.length,
    statusFile,
    handleContent: str(info?.hc),
    recId: str(info?.rec),
  }
}

/** Descarga de la evidencia en ZIP (fetch + blob). */
export function exportEvidenceZip(p: { guid: string; time: string; alarmType: string }, signal?: AbortSignal): Promise<Blob> {
  const qs = new URLSearchParams({ background_export: 'true', guid: p.guid, begintime: p.time, alarmType: p.alarmType, toMap: '10', language: 'es' })
  return fetchBlob(`${actionPath('StandardReportAlarmSuBiao_zipdownload')}?${qs}`, { method: 'POST', signal })
}

export interface DriverInfo {
  name: string
  contact: string
  licenseImage: string
  company: string
}

/** Datos del conductor de la identificación. `result` 30 = conductor no existe (no es error: se sigue). */
export async function findDriver(driverId: string, devIdno: string, signal?: AbortSignal): Promise<DriverInfo | null> {
  if (!driverId || driverId === '0' || driverId === '-1') return null
  const r = await cmsPost<Raw>('StandardDriverAction_findDriverEx', { id: driverId, devIdno: devIdno || undefined }, { signal })
  const result = num(r?.result) ?? 0
  if (result === 30) return null
  if (result !== 0) throw new ApiError(422, 'cms_error', cmsResultMessage(result))
  const d = (r?.driver && typeof r.driver === 'object' ? r.driver : {}) as Raw
  return { name: str(d.name), contact: str(d.contact), licenseImage: str(d.licenseSrc), company: str(r?.company) }
}

/**
 * ESCRIBE: corrige a mano el resultado de la identificación. El CMS reutiliza campos con nombres engañosos
 * (`vehiIdnos` = guid, `condiIdno` = texto, `sourceIdno`/`vehiColor` = hora, `alarmInfo` 1 éxito / 0 fallo).
 * Código 112 = alarma apelada, no editable.
 */
export async function saveIdentification(p: { guid: string; text: string; time: string; success: boolean }): Promise<void> {
  const r = await cmsPost<Raw>('StandardPositionAction_saveAlarmHandle', { json: JSON.stringify({ vehiIdnos: p.guid, condiIdno: p.text, typeIdno: 636, sourceIdno: p.time, vehiColor: p.time, alarmInfo: p.success ? 1 : 0 }) })
  const result = num(r?.result) ?? 0
  if (result === 112) throw new ApiError(409, 'appealed', 'Esta alarma fue apelada y ya no se puede modificar.')
  if (result !== 0) throw new ApiError(422, 'cms_error', cmsResultMessage(result))
}

export const REASON_TEXT: Record<number, string> = {
  0: 'No válido', 2: 'No reconocido', 3: 'Falló la comparación', 10: 'Coincidencia correcta', 11: 'Coincidencia fallida', 12: 'Tiempo agotado',
  13: 'La función no está habilitada', 14: 'Conexión anormal', 15: 'Sin imagen de rostro indicada', 16: 'Biblioteca de rostros vacía',
  21: 'La persona y el carnet no coinciden', 22: 'Tiempo agotado en la coincidencia', 23: 'Sin información de rostro',
}
export const RESULT_TEXT: Record<number, string> = { [-2]: 'Comparación fallida', [-1]: 'No identificado', 0: 'Identificación fallida', 1: 'Identificación exitosa' }

/* ---------- Datos de estado (binExport.js) ---------- */
export const BIN_COLUMNS: Array<[string, string]> = [
  ['currentIndex', 'N.º'], ['dateTime', 'Hora'], ['alarmStr', 'Alarma'], ['vehiStatusStr', 'Estado'], ['weidu', 'Latitud'], ['jingdu', 'Longitud'], ['gaoCheng', 'Altitud'],
  ['speed', 'Velocidad'], ['directionStr', 'Dirección'], ['xAcceleration', 'Aceleración X'], ['yAcceleration', 'Aceleración Y'], ['zAcceleration', 'Aceleración Z'],
  ['xAngularVelocity', 'Giro X'], ['yAngularVelocity', 'Giro Y'], ['zAngularVelocity', 'Giro Z'], ['speedRaw', 'Velocidad (equipo)'], ['pulseSpeed', 'Velocidad por pulsos'],
  ['obdSpeed', 'Velocidad OBD'], ['gearStatusStr', 'Marcha'], ['acceleratorPedal', 'Acelerador'], ['brakePedalStroke', 'Recorrido del freno'], ['brakeStateStr', 'Freno'],
  ['transmitterSpeed', 'Revoluciones'], ['steeringWheelAngle', 'Ángulo del volante'], ['turnSignalStatusStr', 'Direccionales'], ['highBeamStatusStr', 'Luz alta'],
  ['lowBeamStatusStr', 'Luz baja'], ['airConditionerStatusStr', 'Aire acondicionado'], ['heaterStatusStr', 'Calefacción'], ['clutchStatusStr', 'Embrague'],
  ['absStatusStr', 'ABS'], ['markerLightStatusStr', 'Luces de posición'],
]
export const BIN_PAGE = 15
export interface BinPage { rows: Array<Record<string, string>>; total: number; totalPages: number }

/** Datos de estado del equipo guardados con la alarma. `weidu`/`jingdu` = '0' significa sin posición válida. */
export async function parseBinFile(p: { did: string; path: string; down: string; page: number }, signal?: AbortSignal): Promise<BinPage> {
  const r = await cmsPost<{ result?: number; infos?: unknown; pagination?: Raw }>('StandardTrackAction_parsingBinFile', { did: p.did, path: p.path, pathdown: p.down, currentPage: p.page, pageRecords: BIN_PAGE }, { signal })
  const res = num(r?.result) ?? 0
  if (res !== 0) throw new ApiError(422, 'cms_error', cmsResultMessage(res))
  const rows = (Array.isArray(r?.infos) ? (r.infos as Raw[]) : []).map((x) => Object.fromEntries(BIN_COLUMNS.map(([k]) => [k, str(x?.[k])])))
  return { rows, total: num(r?.pagination?.totalRecords) ?? rows.length, totalPages: num(r?.pagination?.totalPages) ?? 1 }
}

/** Excel de los datos de estado (descarga por fetch + blob). */
export function exportBinExcel(p: { did: string; path: string; down: string }, signal?: AbortSignal): Promise<Blob> {
  const qs = new URLSearchParams({ did: p.did, exportType: '1', type: '2', path: p.path, pathdown: p.down })
  return fetchBlob(`${actionPath('StandardTrackAction_binFileExcel')}?${qs}`, { method: 'POST', signal })
}

/* ---------- Tramitar alarma (alarmHandleNew.js) ---------- */
export const HANDLE_WAYS: Array<{ value: number; label: string }> = [
  { value: 2, label: 'Entrega de voz' }, { value: 3, label: 'Notificación por teléfono' }, { value: 4, label: 'Recordatorio de advertencia' },
  { value: 5, label: 'Falso positivo' }, { value: 6, label: 'Otro' }, { value: 8, label: 'Confirmada' },
]
/** Motivo de falso positivo: valor del selector -> texto que espera el servidor (`FalseArmReason`). */
export const FALSE_REASONS: Array<{ value: string; label: string; code: string }> = [
  { value: '7', label: 'Verificado como falso positivo', code: 'verified' }, { value: '2', label: 'Falla del equipo', code: 'equipmentfailure' },
  { value: '3', label: 'Mal clima', code: 'badweather' }, { value: '5', label: 'Sensibilidad demasiado alta', code: 'sensitivityHigh' }, { value: '4', label: 'Otro', code: 'other' },
]
/** Estado del informe (`Result`): 2 tramitada, 3 sin tramitar, 4 tramitación futura. */
export const REPORT_RESULTS: Array<{ value: number; label: string }> = [{ value: 2, label: 'Tramitada' }, { value: 3, label: 'Sin tramitar' }, { value: 4, label: 'Tramitación futura' }]
/** Tipos de mensaje al terminal (suma de binarios: 1 urgencia, 100 -> 4 pantalla, 1000 -> 8 voz, 10000 -> 16 publicidad). */
export const TTS_FLAGS: Array<{ value: number; label: string }> = [{ value: 1, label: 'Urgencia' }, { value: 4, label: 'Pantalla del terminal' }, { value: 8, label: 'Voz del terminal' }, { value: 16, label: 'Pantalla publicitaria' }]
export const HANDLE_MODULES: Array<{ bit: number; label: string }> = [{ bit: 0, label: 'Enviar mensaje al terminal' }, { bit: 1, label: 'Tramitar la alarma' }, { bit: 2, label: 'Informar la tramitación' }, { bit: 3, label: 'Cerrar la alarma' }]
export const MAX_HANDLE_INFO = 240

export interface HandleForm { modules: number[]; tts: number[]; info: string; way: number | null; falseReason: string; result: number | null }
export interface HandleTarget { guid: string; devIdno: string; recId: string; alarmType: string; desc: string; timeMs: number }

/** Valida el diálogo de tramitación; devuelve mensajes por campo. */
export function validateHandle(f: HandleForm): Record<string, string> {
  const e: Record<string, string> = {}
  if (f.modules.length === 0) e.modules = 'Elige qué quieres hacer.'
  const send = f.modules.includes(0)
  const handle = f.modules.includes(1)
  const report = f.modules.includes(2)
  if ((send || handle) && !f.info.trim()) e.info = 'Escribe el contenido del mensaje o de la tramitación.'
  if (f.info.length > MAX_HANDLE_INFO) e.info = `Máximo ${MAX_HANDLE_INFO} caracteres.`
  if (handle && f.way === null) e.way = 'Elige la forma de tramitar.'
  if (handle && f.way === 5 && !f.falseReason) e.falseReason = 'Elige el motivo del falso positivo.'
  if (report && f.result === null) e.result = 'Elige el estado del informe.'
  return e
}

/** Cuerpo exacto que envía el CMS al servidor de usuario (`2/124`). */
export function buildHandlePayload(f: HandleForm, targets: HandleTarget[], accountId: number | null): Record<string, unknown> {
  const sign = f.modules.reduce((a, b) => a | (1 << b), 0)
  const tts = f.tts.reduce((a, b) => a + b, 0)
  const way = f.way ?? 0
  const result = f.result ?? 0
  const reason = FALSE_REASONS.find((r) => r.value === f.falseReason)
  return {
    HandleFlag: sign, TtsFlag: tts, HandleInfo: f.info, HandleWay: way, Result: result,
    ...(way === 5 ? { FalseArmReason: reason?.code ?? 'other' } : {}),
    ...(accountId ? { AccountID: accountId } : {}),
    LIST: targets.map((t) => ({ Guid: t.guid, DevIDNO: t.devIdno, InfoID: t.recId, ArmType: t.alarmType, ArmDesc: t.desc, Time: Math.floor(t.timeMs / 1000), ...(accountId ? { AccountID: accountId } : {}) })),
    Types: `${tts}|${way}|${result}|${sign}|${f.falseReason}`,
  }
}

/** ESCRIBE (servidor C++ de usuario, 2/124). Solo con confirmación previa; en pruebas, mocks. */
export async function submitAlarmHandle(payload: Record<string, unknown>): Promise<void> {
  const r = await gw<{ result?: number }>('user', 2, 124, undefined, payload)
  const res = num(r?.result) ?? 0
  if (res !== 0) throw new ApiError(422, 'cms_error', cmsResultMessage(res))
}

/* ---------- Multa / ticket (generateTicket.js) ---------- */
export interface TicketRow { guid: string; armType: string; armTypeStr: string; armTimeStart: string; handleType: number; hangleContent: string }

/** Devuelve el mensaje si ya hay un ticket generado para la alarma (`message`), o null si se puede generar. */
export async function ticketExists(guid: string, signal?: AbortSignal): Promise<string | null> {
  const r = await cmsPost<{ result?: number; message?: string }>('StandardReportTicketHandleAction_judgmentTicketExist', { json: JSON.stringify({ guids: [guid] }) }, { signal })
  const res = num(r?.result) ?? 0
  if (res !== 0) throw new ApiError(422, 'cms_error', cmsResultMessage(res))
  return r?.message ? str(r.message) : null
}

/** ESCRIBE: genera el ticket. Confirmar antes. */
export async function generateTicket(rows: TicketRow[]): Promise<void> {
  const r = await cmsPost<{ result?: number }>('StandardReportTicketHandleAction_generateTicket', { json: JSON.stringify({ ticketRelation: rows }) })
  const res = num(r?.result) ?? 0
  if (res !== 0) throw new ApiError(422, 'cms_error', cmsResultMessage(res))
}
