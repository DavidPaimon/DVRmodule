import { alarmTypeText } from './catalog/catalog'
import { formatDateTime, formatDuration, parseServerTime } from './time'
import type { AlarmEvent } from './types'

/** Prefijos que identifican el protocolo de adjuntos en `desc` (doc 13, sección 3). */
const ATTACH_PREFIX = /^(SBAC|CBVB|HBAC|YBAC|JBAC|CB21AC)=/

export function typeLabel(e: AlarmEvent): { text: string; en: boolean } {
  return alarmTypeText(e.stType, (e.start ?? e.end)?.info ?? 0)
}

export function infoText(e: AlarmEvent): string {
  const a = e.start ?? e.end
  if (!a || !a.desc || ATTACH_PREFIX.test(a.desc)) return ''
  return a.desc
}

/** Se pueden subir adjuntos si hay adjuntos y `desc` trae un prefijo de protocolo (hoy solo informativo). */
export function supportsAttachmentProtocol(e: AlarmEvent): boolean {
  const a = e.start
  return Boolean(a && a.mediaNum > 0 && ATTACH_PREFIX.test(a.desc))
}

export const startTime = (e: AlarmEvent): string => formatDateTime(e.start?.time ?? null)
export const endTime = (e: AlarmEvent): string => formatDateTime(e.end?.time ?? null)
export const duration = (e: AlarmEvent): string => formatDuration(parseServerTime(e.start?.time ?? null), parseServerTime(e.end?.time ?? null))

/** `límite/velocidad` con un decimal (km/h); vacío si no hay velocidad. */
export function limitAndSpeed(e: AlarmEvent): string {
  const a = e.start ?? e.end
  if (!a || a.gps.speedKmh === null) return ''
  const limit = e.stType === 11 && a.p3 > 0 ? String(a.p3) : '—'
  return `${limit}/${a.gps.speedKmh.toFixed(1)}`
}

export function position(e: AlarmEvent, which: 'start' | 'end'): string {
  const a = which === 'start' ? (e.start ?? null) : (e.end ?? null)
  if (!a) return ''
  if (!a.gps.valid) return 'GPS no válido'
  return a.gps.address ?? `${a.gps.lat?.toFixed(5)}, ${a.gps.lng?.toFixed(5)}`
}

export function statusLabel(e: AlarmEvent): string {
  return e.handled ? 'Atendida' : 'Sin atender'
}

/** Texto de búsqueda de una fila: placa, empresa y tipo (doc 13, 5.2). */
export function rowSearchText(plate: string, company: string, e: AlarmEvent): string {
  return `${plate} ${company} ${typeLabel(e).text}`
}
