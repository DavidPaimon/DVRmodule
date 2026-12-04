import { ApiError } from '../../../../shared/api/ApiError'
import { request } from '../../../../shared/api/client'
import { mediaUrl } from '../../../../shared/api/mediaUrl'

/** Proxy de medios del BFF (docs/media-proxy.md). */
export type StreamFormat = 'hls' | 'flv'
export interface LiveSource {
  url: string
  type: StreamFormat
}

export interface LiveParams {
  devIdno: string
  channel: number
  /** 0 principal, 1 secundario. */
  stream: 0 | 1
  format?: StreamFormat
  signal?: AbortSignal
}

export async function openLive({ devIdno, channel, stream, format = 'flv', signal }: LiveParams): Promise<LiveSource> {
  const r = await request<Partial<LiveSource> | undefined>('/api/media/live', {
    query: { devIdno, channel, stream, format, check: true },
    signal,
    timeoutMs: 20_000,
  })
  if (!r?.url || (r.type !== 'hls' && r.type !== 'flv')) throw new ApiError(502, 'upstream_invalid_response', 'El servidor de video devolvió una respuesta no válida.')
  return { url: r.url, type: r.type }
}

/** Escucha (audio del equipo): FLV de solo audio. `channel -1` = todos. */
export const listenUrl = (devIdno: string, channel: number) => mediaUrl('flv', { devIdno, channel: channel < 0 ? -1 : channel, avType: 2 })

export interface MediaFile {
  /** Ruta en el servidor. */
  path: string
  name: string
  channel: number | null
  size: number | null
  offset: number
  /** Inicio en ms epoch (hora local al mostrar). */
  begin: number | null
  loc: number | null
  kind: 'photo' | 'video' | 'audio' | 'other'
}

const baseName = (p: string) => p.split(/[\\/]/).filter(Boolean).pop() ?? p
const toNum = (v: unknown): number | null => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() ? Number(v) : NaN
  return Number.isFinite(n) ? n : null
}

/** Normaliza `files[]` del CMS (forma inferida del análisis: se tolera cualquier campo ausente). */
export function normalizeMediaFiles(raw: unknown, kind: MediaFile['kind']): MediaFile[] {
  const files = (raw as { files?: unknown } | null | undefined)?.files
  if (!Array.isArray(files)) return []
  const out: MediaFile[] = []
  for (const f of files as Array<Record<string, unknown>>) {
    const path = typeof f?.file === 'string' ? f.file : typeof f?.FPATH === 'string' ? f.FPATH : ''
    if (!path) continue
    const beg = toNum(f.beg ?? f.fileSTime)
    out.push({
      path,
      name: baseName(path),
      channel: toNum(f.chn ?? f.channel),
      size: toNum(f.len ?? f.FLENGTH ?? f.fileSize),
      offset: toNum(f.off ?? f.FOFFSET) ?? 0,
      begin: beg === null ? null : beg < 1e11 ? beg * 1000 : beg,
      loc: toNum(f.loc),
      kind,
    })
  }
  return out
}

export interface FileSearch {
  devIdno: string
  /** `yyyy-mm-dd` (hora local). */
  date: string
  kind: 'photo' | 'video'
  signal?: AbortSignal
}

export async function searchMediaFiles({ devIdno, date, kind, signal }: FileSearch): Promise<MediaFile[]> {
  const [y, m, d] = date.split('-').map(Number)
  if (!y || !m || !d) throw new ApiError(400, 'invalid_input', 'Elige una fecha válida.')
  const raw = await request<unknown>('/api/media/files', {
    query: { devIdno, year: y % 100, mon: m, day: d, beg: 0, end: 86399, loc: 1, chn: -1, fileAttr: kind === 'photo' ? 1 : 2, recType: -1, arm1: 0, arm2: 0 },
    signal,
    timeoutMs: 60_000,
  })
  return normalizeMediaFiles(raw, kind)
}

export const imageUrl = (f: { devIdno: string; path: string; length: number | null; offset: number; name: string }) =>
  mediaUrl('image', { devIdno: f.devIdno, path: f.path, length: f.length ?? undefined, offset: f.offset, mtype: 1, name: f.name })

export const downloadUrl = (f: { devIdno: string; path: string; length: number | null; offset: number; name: string; storage?: boolean }) =>
  mediaUrl('download', { devIdno: f.devIdno, path: f.path, length: f.length ?? undefined, offset: f.offset, mtype: 1, name: f.name, storage: f.storage || undefined })

/** Descarga por fetch + blob (nunca por navegación directa). */
export async function downloadBlob(url: string, filename: string): Promise<void> {
  const res = await fetch(url, { credentials: 'include' })
  if (!res.ok) throw new ApiError(res.status, 'download_failed', 'No se pudo descargar el archivo.')
  const blob = await res.blob()
  const href = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = href
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(href), 10_000)
}
