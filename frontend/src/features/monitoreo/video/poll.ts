/**
 * Encuesta de video (`ttxvideoPage.js` del espejo autenticado): recorre una cola de (vehículo, canal) mostrando N ventanas a
 * la vez; cada `seconds` limpia las ventanas y carga las siguientes; con «bucle» vuelve a empezar; si la cola se vacía
 * (sin bucle) termina; se detiene sola tras `idleMinutes` sin que el usuario mueva el ratón.
 */
export interface PollTarget {
  vehicleId: number
  devIdno: string
  channel: number
  title: string
}

export interface PollConfig {
  /** Segundos que dura cada tanda. Mínimo 10 (el CMS: «La duración mínima no es inferior a 10 segundos»). */
  seconds: number
  /** Minutos sin actividad del usuario antes de detener (defecto 5). */
  idleMinutes: number
  loop: boolean
  /** Solo vehículos con ACC encendido. */
  accOnly: boolean
  /** Canales (0..15) a recorrer de cada vehículo. */
  channels: number[]
}

export const POLL_DEFAULTS: PollConfig = { seconds: 60, idleMinutes: 5, loop: false, accOnly: false, channels: [0] }
export const POLL_MIN_SECONDS = 10

export function validatePoll(c: PollConfig, vehicles: number): string | null {
  if (c.channels.length === 0) return 'Elige al menos un canal.'
  if (vehicles === 0) return 'Elige al menos un vehículo.'
  if (!Number.isFinite(c.seconds) || c.seconds <= 0 || !Number.isFinite(c.idleMinutes) || c.idleMinutes <= 0) return 'La duración y el tiempo de inactividad no pueden estar vacíos ni ser 0.'
  if (c.seconds < POLL_MIN_SECONDS) return `La duración mínima es de ${POLL_MIN_SECONDS} segundos.`
  return null
}

/** Cola completa: cada vehículo con cada canal elegido que exista en él (canales ≥ total se omiten). */
export function buildQueue(vehicles: Array<{ id: number; devIdno: string; title: string; channels: number }>, channels: number[]): PollTarget[] {
  const out: PollTarget[] = []
  for (const v of vehicles) for (const c of channels) if (c < Math.max(1, v.channels)) out.push({ vehicleId: v.id, devIdno: v.devIdno, channel: c, title: `${v.title} · CH${c + 1}` })
  return out
}

/** Tanda `index` de `size` ventanas; con bucle da la vuelta, sin bucle devuelve [] al terminar. */
export function batchAt(queue: readonly PollTarget[], size: number, index: number, loop: boolean): PollTarget[] {
  if (queue.length === 0 || size <= 0) return []
  const start = index * size
  if (start >= queue.length) return loop ? queue.slice(0, size) : []
  return queue.slice(start, start + size)
}

/** Siguiente número de tanda, o null si la encuesta termina. */
export function nextBatchIndex(queueLen: number, size: number, index: number, loop: boolean): number | null {
  const batches = Math.max(1, Math.ceil(queueLen / Math.max(1, size)))
  const next = index + 1
  if (next < batches) return next
  return loop ? 0 : null
}
