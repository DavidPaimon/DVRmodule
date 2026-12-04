import { request } from '../../../shared/api/client'
import { mediaUrl } from '../../../shared/api/mediaUrl'
import { cmsPost } from '../../../shared/api/cmsPost'
import { ApiError } from '../../../shared/api/ApiError'
import { normalizeMediaFiles, normalizeDownloadTasks, type DownloadTask, type MediaFile } from '../video/files'
import { normalizeMonthDays, type MonthDays } from '../track/normalize'
import { cmsResultMessage } from './errors'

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
