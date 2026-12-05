import { request } from '../../../shared/api/client'
import { mediaUrl } from '../../../shared/api/mediaUrl'
import { cmsPost } from '../../../shared/api/cmsPost'
import { ApiError } from '../../../shared/api/ApiError'
import { normalizeMediaFiles, normalizeDownloadTasks, type DownloadTask, type MediaFile } from '../video/files'
import { normalizeMonthDays, type MonthDays } from '../track/normalize'
import { cmsResultMessage } from './errors'
import { toServerString } from '../lib/dates'

export interface FileSearch {
  devIdno: string
  year: number
  mon: number
  day: number
  beg: number
  end: number
  yearEnd?: number
  monEnd?: number
  dayEnd?: number
  loc: 1 | 2 | 4
  chn: number
  fileAttr: 1 | 2 | 4 | 5
  recType: -1 | 0 | 1
  arm1: number
  arm2: number
  jt1078: boolean
}

/** Búsqueda de grabaciones por el proxy de medios (`GET /api/media/files`, JSON tal cual del CMS). */
export async function searchMediaFiles(s: FileSearch, signal?: AbortSignal): Promise<MediaFile[]> {
  const url = mediaUrl('files', {
    devIdno: s.devIdno, year: s.year, mon: s.mon, day: s.day, beg: s.beg, end: s.end,
    yearEnd: s.yearEnd, monEnd: s.monEnd, dayEnd: s.dayEnd,
    loc: s.loc, chn: s.chn, fileAttr: s.fileAttr, recType: s.recType, arm1: s.arm1, arm2: s.arm2,
    jt1078: s.jt1078 ? true : undefined,
  })
  const raw = await request<{ result?: number; files?: unknown }>(url, { signal, timeoutMs: 60_000 })
  if (raw && typeof raw.result === 'number' && raw.result !== 0) throw new ApiError(422, 'cms_error', cmsResultMessage(raw.result))
  return normalizeMediaFiles(raw?.files, s.fileAttr)
}

/** Días con grabación en el servidor de almacenamiento (loc 2) o de descargas (loc 4). */
export async function fetchStorageMonthDays(plate: string, month: string, fileAttr: number, loc: number, signal?: AbortSignal): Promise<MonthDays> {
  const raw = await cmsPost<{ infos?: Record<string, number> }>('StandardVideoTrackAction_listMonthValidMediaDays', { vehiIdno: plate, month }, { signal })
  const i = raw?.infos ?? {}
  const key = loc === 4 ? (fileAttr === 1 ? 'downPicture' : fileAttr === 5 ? 'downAudio' : 'downRecord') : fileAttr === 1 ? 'storagePicture' : fileAttr === 5 ? 'storageAudio' : 'storageRecord'
  return normalizeMonthDays({ infos: { trackGps: i[key] ?? 0 } }, month)
}

export interface DownloadTaskInput {
  label: string
  rangeBegin: string
  rangeEnd: string
  fileBegin: string
  fileEnd: string
  direct: boolean
  devIdno: string
  path: string
  type: number
  length: number
  channel: number
}

/** ESCRIBE: crea una tarea de descarga en el servidor de almacenamiento (acción web del CMS). */
export async function addDownloadTask(t: DownloadTaskInput): Promise<void> {
  const r = await cmsPost<{ result?: number }>(
    'StandardVideoTrackAction_addDownloadTask',
    { lab: t.label, fbtm: t.rangeBegin, fetm: t.rangeEnd, sbtm: t.fileBegin, setm: t.fileEnd, dtp: t.direct ? 1 : 2, did: t.devIdno, ftp: 2, fph: t.path, vtp: t.type, len: t.length, chn: t.channel },
  )
  if (r?.result !== undefined && r.result !== 0) throw new ApiError(422, 'cms_error', cmsResultMessage(r.result))
}

export async function queryDownloadTasks(devIdnos: string[], signal?: AbortSignal): Promise<DownloadTask[]> {
  const r = await cmsPost<{ infos?: unknown }>('StandardVideoTrackAction_queryDownLoadReplayEx', { devIdno: devIdnos.join(',') }, { signal })
  return normalizeDownloadTasks(r?.infos)
}

/** BORRA una tarea terminada del listado de cargas. */
export async function deleteDownloadTask(id: number): Promise<void> {
  const r = await cmsPost<{ result?: number }>('StandardTTSAction_deleteDownLoad', { id })
  if (r?.result !== undefined && r.result !== 0) throw new ApiError(422, 'cms_error', cmsResultMessage(r.result))
}

/** ESCRIBE: etiqueta de un archivo. */
export async function updateMediaRemark(f: MediaFile, remark: string): Promise<void> {
  const r = await cmsPost<{ result?: number; isOk?: boolean }>(
    'StandardReportMediaAction_updateMediaRemark',
    { vehiId: f.devIdno, channel: f.chn, fileLocation: f.loc, fileType: f.fileAttr, fileSize: f.len, filePath: f.file, svrId: f.svr, mediaType: f.mediaType, fileTimeI: Math.floor(f.beginMs / 1000), sourceID: f.sourceId, remark },
  )
  if ((r?.result !== undefined && r.result !== 0) || r?.isOk === false) throw new ApiError(422, 'cms_error', 'No se pudo guardar la etiqueta.')
}

/* ---------- Tareas guardadas (downloadTask.js) ---------- */
type Raw = Record<string, unknown>
const n0 = (v: unknown): number | null => { const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : typeof v === 'number' ? v : NaN; return Number.isFinite(n) ? n : null }
const s0 = (v: unknown): string => (v === null || v === undefined ? '' : String(v))

/** Estado de la tarea: 1 sin descargar, 2 descargando, 3 falló, 4 descargada. */
export const SAVED_STATUS: Record<number, string> = { 1: 'Sin descargar', 2: 'Descargando', 3: 'Falló la descarga', 4: 'Descargada' }
export interface SavedTask {
  id: number
  devIdno: string
  status: number
  label: string
  /** 0 normal, otro alarma. */
  videoType: number
  /** 1 archivo completo, otro por tramos. */
  downloadType: number
  channel: number | null
  sizeBytes: number
  path: string
  submitted: number | null
  fileBegin: string
  fileEnd: string
  downBegin: string
  downEnd: string
  fileBeginMs: number | null
  fileEndMs: number | null
}
export interface SavedTaskPage { rows: SavedTask[]; total: number; totalPages: number }

/** Fila de `StandardVideoTrackAction_downloadTasklist`: id, did, stu, lab, vtp, dtp, chn, len, dph, ctm, fbtm/fbtmStr… */
export function normalizeSavedTasks(infos: unknown): SavedTask[] {
  const out: SavedTask[] = []
  for (const x of Array.isArray(infos) ? infos : []) {
    const r = (x && typeof x === 'object' ? x : {}) as Raw
    const id = n0(r.id)
    if (id === null) continue
    out.push({
      id, devIdno: s0(r.did), status: n0(r.stu) ?? 1, label: s0(r.lab), videoType: n0(r.vtp) ?? 0, downloadType: n0(r.dtp) ?? 2, channel: n0(r.chn),
      sizeBytes: n0(r.len) ?? 0, path: s0(r.dph), submitted: n0(r.ctm), fileBegin: s0(r.fbtmStr), fileEnd: s0(r.fetmStr), downBegin: s0(r.dbtmStr), downEnd: s0(r.detmStr),
      fileBeginMs: n0(r.fbtm), fileEndMs: n0(r.fetm),
    })
  }
  return out
}

export interface SavedTaskQuery { begin: Date; end: Date; status: number; devIdnos: string[]; tag: string; page: number }
export const SAVED_PAGE = 15

export async function listSavedTasks(q: SavedTaskQuery, signal?: AbortSignal): Promise<SavedTaskPage> {
  const r = await cmsPost<{ result?: number; infos?: unknown; rows?: unknown; pagination?: Raw }>(
    'StandardVideoTrackAction_downloadTasklist',
    { begintime: toServerString(q.begin), endtime: toServerString(q.end), status: q.status, devIdno: q.devIdnos.join(','), taskTag: q.tag, currentPage: q.page, pageRecords: SAVED_PAGE },
    { signal },
  )
  const res = n0(r?.result) ?? 0
  if (res !== 0) throw new ApiError(422, 'cms_error', cmsResultMessage(res))
  const rows = normalizeSavedTasks(r?.infos ?? r?.rows)
  return { rows, total: n0(r?.pagination?.totalRecords) ?? rows.length, totalPages: Math.max(1, n0(r?.pagination?.totalPages) ?? 1) }
}

/** Etiqueta de una tarea o archivo del servidor (`getVideoTag?id=<fid>` -> `{label}`). */
export async function getVideoTag(id: number | string, signal?: AbortSignal): Promise<string> {
  const r = await cmsPost<{ result?: number; label?: unknown }>('StandardVideoTrackAction_getVideoTag', { id }, { signal })
  return s0(r?.label)
}

export const MAX_TAG = 240
/** ESCRIBE la etiqueta (`setVideoTag`: lab, svr = ubicación, id). Obligatoria y de hasta 240 caracteres. */
export async function setVideoTag(p: { id: number | string; loc: number; label: string }): Promise<void> {
  const lab = p.label.trim()
  if (!lab) throw new ApiError(400, 'validation', 'La etiqueta no puede estar vacía.')
  if (lab.length > MAX_TAG) throw new ApiError(400, 'validation', `La etiqueta admite hasta ${MAX_TAG} caracteres.`)
  const r = await cmsPost<{ result?: number }>('StandardVideoTrackAction_setVideoTag', { lab, svr: p.loc, id: p.id })
  if (r?.result !== undefined && r.result !== 0) throw new ApiError(422, 'cms_error', cmsResultMessage(r.result))
}
