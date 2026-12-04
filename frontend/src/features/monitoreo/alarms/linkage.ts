import type { AlarmMotion } from './api'
import type { IngestResult } from './engine'

export interface LinkageOutcome {
  sound: boolean
  /** Vehículo a seguir en el mapa (el de la última alarma con `sam`). */
  followVehicleId: number | null
  /** Pedidos de vista previa de video para quien gestione video (tarea C2). */
  videos: Array<{ devIdno: string; vehicleId: number | null; channels: number; recordSec: number; type: number }>
}

const secondsOfDay = (d: Date) => d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds()

/**
 * Aplica el linkage configurado (doc 13, sección 6): sonido, seguir en el mapa y video, solo si la regla está
 * habilitada y la hora actual cae en su ventana. Solo cuentan alarmas nuevas de inicio.
 */
export function evaluateLinkage(fresh: IngestResult['fresh'], motions: AlarmMotion[], now: Date = new Date()): LinkageOutcome {
  const out: LinkageOutcome = { sound: false, followVehicleId: null, videos: [] }
  if (motions.length === 0) return out
  const byType = new Map(motions.map((m) => [m.type, m]))
  const sec = secondsOfDay(now)
  for (const { alarm, row } of fresh) {
    const m = byType.get(alarm.stType)
    if (!m || !m.enabled || sec < m.beginSec || sec > m.endSec) continue
    if (m.sound) out.sound = true
    if (m.followVehicle) out.followVehicleId = row.vehicleId
    if (m.previewVideo) out.videos.push({ devIdno: alarm.devIdno, vehicleId: row.vehicleId, channels: m.channels, recordSec: m.recordSec, type: alarm.stType })
  }
  return out
}

type VideoListener = (req: LinkageOutcome['videos'][number]) => void
const videoListeners = new Set<VideoListener>()
/** Punto de enganche para el módulo de video: recibe las vistas previas pedidas por el linkage. */
export function onAlarmVideoRequest(listener: VideoListener): () => void {
  videoListeners.add(listener)
  return () => videoListeners.delete(listener)
}
export function emitAlarmVideoRequests(list: LinkageOutcome['videos']): void {
  for (const r of list) videoListeners.forEach((l) => l(r))
}
