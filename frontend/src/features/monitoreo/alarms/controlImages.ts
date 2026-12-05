import { rest } from '../../../shared/api/rest'

/**
 * Imágenes de rostros/placas de las alarmas de lista de control (100, 144, 150): el CMS las pide por lotes a
 * `POST /media/queryMeidaImg` (sic) con `{guids:[...]}` y recibe `{data:[{label (guid), downloadUrl, alarmType}]}`
 * (`monitorControlAlarm.js`, `commonHandle.js`). Se reintenta en un segundo lote mientras la imagen no exista.
 */
export interface ControlImage {
  guid: string
  url: string
  alarmType: number
}

export const MAX_BATCH = 10

export function normalizeControlImages(raw: unknown): ControlImage[] {
  const data = (raw as { data?: unknown } | null | undefined)?.data
  if (!Array.isArray(data)) return []
  const out: ControlImage[] = []
  for (const d of data as Array<Record<string, unknown>>) {
    if (typeof d?.label !== 'string' || typeof d.downloadUrl !== 'string' || !d.downloadUrl) continue
    out.push({ guid: d.label, url: d.downloadUrl, alarmType: Number(d.alarmType) || 0 })
  }
  return out
}

export async function fetchControlImages(guids: string[]): Promise<ControlImage[]> {
  if (guids.length === 0) return []
  const out: ControlImage[] = []
  for (let i = 0; i < guids.length; i += MAX_BATCH) {
    out.push(...normalizeControlImages(await rest<unknown>('media/queryMeidaImg', undefined, { guids: guids.slice(i, i + MAX_BATCH) })))
  }
  return out
}
