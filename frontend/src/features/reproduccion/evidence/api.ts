import { cmsPost } from '../../../shared/api/cmsPost'
import { ApiError } from '../../../shared/api/ApiError'
import { mediaUrl } from '../../../shared/api/mediaUrl'
import { cmsResultMessage } from '../api/errors'
import { fetchBlob } from '../lib/download'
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
 * Lista de evidencias: `StandardApiAction_queryAlarmDetail` (la usa EvidenceManagement/indexHandle.js) con
 * `devIdno`, `begintime`, `endtime`, `armType` y `noPage=1` (devuelve todo; se pagina en cliente).
 * `alarms[]`: guid, stm/etm (ms), ss1, ssp (0.1 km/h), atp, atpStr, did, vid, img.
 */
const ARM_TYPES: Partial<Record<EvidenceKind, string>> = { driver: '510,511,699,643' }

export async function listEvidence(q: EvidenceQuery & { devIdnos: string[] }, signal?: AbortSignal): Promise<EvidencePage> {
  const all: EvidenceItem[] = []
  for (const dev of q.devIdnos.slice(0, 20)) {
    const r = await cmsPost<{ result?: number; alarms?: unknown }>(
      'StandardApiAction_queryAlarmDetail',
      { begintime: toServerString(q.begin), endtime: toServerString(q.end), toMap: 10, devIdno: dev, armType: ARM_TYPES[q.kind], noSession: 1, noPage: 1, language: 'es' },
      { signal },
    )
    const res = num(r?.result) ?? 0
    if (res !== 0) throw new ApiError(422, 'cms_error', cmsResultMessage(res))
    for (const a of Array.isArray(r?.alarms) ? (r.alarms as Raw[]) : []) {
      const ms = num(a.stm) ?? num(a.etm)
      const ss1 = num(a.ss1) ?? 0
      const sp = num(a.ssp)
      const guid = str(a.guid)
      if (!guid || ms === null) continue
      all.push({
        guid, plate: str(a.vid), devIdno: str(a.did) || dev, company: '', alarmType: str(a.atp), alarmTypeName: str(a.atpStr) || str(a.atp),
        time: toServerString(new Date(ms)), speed: ss1 % 2 === 1 && sp !== null ? sp / 10 : null, address: '', lat: null, lng: null, driverId: '', driverName: '',
        hasVideo: false, hasImage: (num(a.img) ?? 0) > 0, handled: false, identification: null,
      })
    }
  }
  all.sort((x, y) => (x.time < y.time ? 1 : -1))
  const from = (q.page - 1) * q.pageSize
  return { items: all.slice(from, from + q.pageSize), total: all.length }
}

export interface EvidenceMedia {
  url: string
  /** Texto accesible. */
  name: string
}

export interface EvidenceDetailData {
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
    hasStatusData: Array.isArray(raw?.bins) && (raw.bins as unknown[]).length > 0,
  }
}

/** Descarga de la evidencia en ZIP (fetch + blob). */
export function exportEvidenceZip(p: { guid: string; time: string; alarmType: string }, signal?: AbortSignal): Promise<Blob> {
  const qs = new URLSearchParams({ background_export: 'true', guid: p.guid, begintime: p.time, alarmType: p.alarmType, toMap: '10', language: 'es' })
  return fetchBlob(`/api/cms/StandardReportAlarmSuBiao_zipdownload?${qs}`, { method: 'POST', signal })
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
  return { name: str(d.name), contact: str(d.contact), licenseImage: safeMediaUrl(d.licenseImageUrl) ?? '', company: str(r?.company) }
}

/**
 * ESCRIBE: corrige a mano el resultado de la identificación. El CMS reutiliza campos con nombres engañosos
 * (`vehiIdnos` = guid, `condiIdno` = texto, `sourceIdno`/`vehiColor` = hora, `alarmInfo` 1 éxito / 0 fallo).
 * Código 112 = alarma apelada, no editable.
 */
export async function saveIdentification(p: { guid: string; text: string; time: string; success: boolean }): Promise<void> {
  const r = await cmsPost<Raw>('StandardPositionAction_saveAlarmHandle', { vehiIdnos: p.guid, condiIdno: p.text, typeIdno: 636, sourceIdno: p.time, vehiColor: p.time, alarmInfo: p.success ? 1 : 0 })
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
