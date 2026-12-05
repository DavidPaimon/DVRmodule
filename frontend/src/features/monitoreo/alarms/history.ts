import { cmsPost } from '../../../shared/api/cmsPost'
import { TO_MAP } from '../data/api'
import { CATALOG_ROWS } from './catalog/catalog.generated'

/**
 * Consulta histórica de alarmas (`vehicleAlarmList.js` del espejo autenticado): `POST StandardPositionAction_queryAlarmDetail`
 * con `begintime`, `endtime`, `toMap`, `json` (encodeURIComponent del filtro) y `pagin` (encodeURIComponent de la página).
 */
export interface AlarmHistoryQuery {
  /** Placas (`vehiIdnos`). */
  plates: string[]
  /** Ids numéricos (`vehiIds`). */
  vehicleIds: number[]
  /** `YYYY-MM-DD HH:mm:ss` (hora del servidor). */
  begin: string
  end: string
  /** Tipos de alarma; vacío = todos (el CMS manda la lista completa). */
  types: number[]
  /** `condiIdno`: '' todas, '0' sin atender, '1' atendidas. */
  handled: '' | '0' | '1'
  page: number
  pageRecords: number
}

export interface AlarmHistoryRow {
  guid: string
  devIdno: string
  plate: string
  company: string
  typeStr: string
  armType: number | null
  source: string
  start: string
  end: string
  durationSec: number | null
  startPosition: string
  endPosition: string
  info: string
  /** 0 = sin atender; otro valor = forma de atención. */
  handleStatus: number
  handleUser: string
  /** El CMS guarda `<datos>&<texto>`; se muestra solo el texto. */
  handleContent: string
  handleTime: string
}
export interface AlarmHistoryPage {
  rows: AlarmHistoryRow[]
  totalPages: number
  page: number
}

const asRec = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {})
const str = (v: unknown): string => (v === null || v === undefined ? '' : String(v))
const num = (v: unknown): number | null => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() ? Number(v) : NaN
  return Number.isFinite(n) ? n : null
}

/** Todos los tipos de inicio del catálogo (lo que el CMS envía cuando no se filtra por tipo). */
export const allAlarmTypes = (): number[] => [...new Set(CATALOG_ROWS.map((r) => r[0]))].sort((a, b) => a - b)

export function normalizeAlarmHistory(raw: unknown): AlarmHistoryPage {
  const r = asRec(raw)
  const infos = Array.isArray(r.infos) ? r.infos : []
  const pg = asRec(r.pagination)
  return {
    rows: infos.map(asRec).map((i) => {
      const content = str(i.handleContent)
      return {
        guid: str(i.guid ?? i.id),
        devIdno: str(i.devIdno ?? i.idno),
        plate: str(i.vehiIdno),
        company: str(i.companyName),
        typeStr: str(i.armTypeStr),
        armType: num(i.armType),
        source: str(i.alarmSource),
        start: str(i.bTimeStr ?? i.armTimeStart),
        end: str(i.eTimeStr ?? i.armTimeEnd),
        durationSec: num(i.timeLength),
        startPosition: str(i.startPosition),
        endPosition: str(i.endPosition),
        info: str(i.armInfoDesc),
        handleStatus: num(i.handleStatus) ?? 0,
        handleUser: str(i.handleuser),
        handleContent: content.includes('&') ? (content.split('&')[1] ?? '') : content,
        handleTime: str(i.handleTime),
      }
    }),
    totalPages: Math.max(1, num(pg.totalPages) ?? 1),
    page: num(pg.currentPage) ?? 1,
  }
}

export async function queryAlarmHistory(q: AlarmHistoryQuery, signal?: AbortSignal): Promise<AlarmHistoryPage> {
  const filter = {
    vehiIdnos: q.plates.join(','),
    ...(q.vehicleIds.length ? { vehiIds: q.vehicleIds.join(',') } : {}),
    typeIdno: (q.types.length ? q.types : allAlarmTypes()).join(','),
    condiIdno: q.handled,
    sourceIdno: '',
    reportStatus: '',
    handleWay: '',
    alarmLengthValue: '',
  }
  const raw = await cmsPost<unknown>(
    'StandardPositionAction_queryAlarmDetail',
    {
      begintime: q.begin,
      endtime: q.end,
      toMap: TO_MAP,
      json: encodeURIComponent(JSON.stringify(filter)),
      pagin: encodeURIComponent(JSON.stringify({ currentPage: q.page, pageRecords: q.pageRecords })),
    },
    { signal, timeoutMs: 60_000 },
  )
  return normalizeAlarmHistory(raw)
}
