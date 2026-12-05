import { cms } from '../../../../shared/api/cms'
import { TO_MAP } from '../../data/api'

/**
 * «Lista de información de medios» (`vehicleMediaFiles.js` del espejo autenticado): informe del servidor de fotos, audios y
 * videos de un vehículo por rango de fechas, 8 por página. Acciones: `StandardReportMediaAction_photoList|audioList|videoList`.
 */
export type MediaKind = 'photo' | 'audio' | 'video'
/** `filetype` del CMS: 2 todos, 0 normales, 1 de alarma. */
export type MediaOrigin = 0 | 1 | 2

export const MEDIA_PAGE = 8
const ACTION: Record<MediaKind, string> = {
  photo: 'StandardReportMediaAction_photoList',
  audio: 'StandardReportMediaAction_audioList',
  video: 'StandardReportMediaAction_videoList',
}

export interface MediaReportQuery {
  plate: string
  vehicleId: number
  kind: MediaKind
  origin: MediaOrigin
  /** `YYYY-MM-DD HH:mm:ss` (hora del servidor). */
  begin: string
  end: string
  page: number
}

export interface MediaReportItem {
  /** URL del archivo en el servidor de archivos del CMS (se traduce al proxy al mostrar). */
  url: string
  devIdno: string
  plate: string
  /** Canal desde 1 (el CMS entrega `channel`; se muestra `CH<n>`). */
  channel: number | null
  /** 0 normal, otro = de alarma. */
  fileType: number
  time: string
  alarmType: number | null
  alarmParam: number | null
}
export interface MediaReportPage {
  items: MediaReportItem[]
  totalPages: number
  page: number
}

const asRec = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {})
const num = (v: unknown): number | null => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() ? Number(v) : NaN
  return Number.isFinite(n) ? n : null
}
const str = (v: unknown): string => (typeof v === 'string' ? v : '')

export function normalizeMediaReport(raw: unknown): MediaReportPage {
  const r = asRec(raw)
  const infos = Array.isArray(r.infos) ? r.infos : []
  const pg = asRec(r.pagination)
  return {
    items: infos.map(asRec).map((f) => ({
      url: str(f.fileUrl),
      devIdno: str(f.devIdno),
      plate: str(f.vehiIdno),
      channel: num(f.channel),
      fileType: num(f.fileType) ?? 0,
      time: str(f.fileTimeStr),
      alarmType: num(f.alarmType),
      alarmParam: num(f.alarmParam),
    })),
    totalPages: Math.max(1, num(pg.totalPages) ?? 1),
    page: num(pg.currentPage) ?? 1,
  }
}

export async function queryMediaReport(q: MediaReportQuery, signal?: AbortSignal): Promise<MediaReportPage> {
  const params: Record<string, string | number> = {
    begintime: q.begin,
    endtime: q.end,
    filetype: q.origin,
    vehiIdnos: q.plate,
    vehiIds: q.vehicleId,
    // «todos» no filtra; «alarmas» (1) manda todos los tipos y «normal» (0) solo el 0 (el CMS arma alarmType así)
    alarmType: q.origin === 0 ? '0' : '',
    vehicleType: '',
    currentPage: q.page,
    pageRecords: MEDIA_PAGE,
  }
  if (q.kind === 'photo') {
    params.noPosition = 1
    params.toMap = TO_MAP
  }
  return normalizeMediaReport(await cms<unknown>(ACTION[q.kind], params, { signal }))
}
