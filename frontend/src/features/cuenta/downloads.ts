import { request } from '../../shared/api/client'

export interface DownloadItem {
  id: string
  fileName: string
  fileType: string
  finished: boolean
  abnormal: boolean
  createTime: string
  url: string | null
}

// HUECO: el BFF solo admite acciones `XxxAction_yyy`; estas rutas `/xz_center/*` necesitan una ruta en la pasarela.
const BASE = '/api/cms/xz_center'
type Raw = Record<string, unknown>
const str = (v: unknown) => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '')
const flag = (v: unknown) => v === 1 || v === '1' || v === true

/** `fileUrl` lleva prefijo `/report/` si es un reporte (`ifRpt`); solo se ofrece si terminó sin anomalías. */
export function normalizeDownloads(data: unknown): DownloadItem[] {
  const d = data as { data?: unknown; infos?: unknown } | null
  const rows = Array.isArray(d?.infos) ? d.infos : Array.isArray(d?.data) ? d.data : []
  const out: DownloadItem[] = []
  for (const r of rows as Raw[]) {
    if (!r || typeof r !== 'object' || r.id === undefined || r.id === null) continue
    const finished = flag(r.ifFinish)
    const abnormal = flag(r.ifAbnormal)
    const rawUrl = str(r.fileUrl)
    out.push({
      id: str(r.id),
      fileName: str(r.fileName) || 'Archivo sin nombre',
      fileType: str(r.fileTypeStr) || str(r.fileType),
      finished,
      abnormal,
      createTime: str(r.createTime),
      url: finished && !abnormal && rawUrl ? (flag(r.ifRpt) ? `/report/${rawUrl.replace(/^\//, '')}` : rawUrl) : null,
    })
  }
  return out
}

export async function loadDownloads(signal?: AbortSignal): Promise<DownloadItem[]> {
  return normalizeDownloads(await request(`${BASE}/dllist`, { method: 'POST', signal }))
}

export function deleteDownloads(ids: string[]) {
  return request<unknown>(`${BASE}/batchDelete`, { method: 'POST', query: { ids: ids.join(',') } })
}

export async function zipDownloads(ids: string[]): Promise<string | null> {
  const r = await request<{ data?: unknown }>(`${BASE}/downloadAllZip`, { method: 'POST', query: { ids: ids.join(',') } })
  return typeof r?.data === 'string' && r.data ? r.data : null
}
