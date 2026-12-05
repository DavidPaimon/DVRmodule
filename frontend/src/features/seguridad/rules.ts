import type { Row } from './api'
import { hoursSince } from '../../shared/lib/datetime'

export const str = (r: Row, k: string): string => (r[k] == null ? '' : String(r[k]))
export const num = (r: Row, k: string): number | undefined => {
  const v = r[k]
  if (v === null || v === undefined || v === '') return undefined
  const n = Number(v)
  return Number.isFinite(n) ? n : undefined
}

export const HANDLE_WAYS: Array<{ value: string; label: string }> = [
  { value: '2', label: 'Aviso de audio al conductor' },
  { value: '3', label: 'Notificar por teléfono' },
  { value: '4', label: 'Advertencia al conductor' },
  { value: '5', label: 'Falso positivo' },
  { value: '6', label: 'Otro' },
  { value: '8', label: 'Confirmar alarma' },
  { value: '9', label: 'El conductor corrigió a tiempo' },
  { value: '10', label: 'Recordatorio y liberación' },
  { value: '11', label: 'Recordatorio e informe a la empresa' },
  { value: '12', label: 'Recordatorio e informe a la policía' },
  { value: '13', label: 'Personalizado' },
]

export const FALSE_REASONS: Array<{ value: string; label: string }> = [
  { value: 'verified', label: 'Falso positivo verificado' },
  { value: 'equipmentfailure', label: 'Fallo de equipo' },
  { value: 'badweather', label: 'Mal clima' },
  { value: 'sensitivityHigh', label: 'Sensibilidad demasiado alta' },
  { value: 'other', label: 'Otro motivo' },
]

export const APPEAL_STATUS: Record<number, string> = {
  1: 'Devuelta al apelante',
  2: 'Pendiente de revisión',
  3: 'Rechazada',
  4: 'Aprobada',
  5: 'Revisión vencida',
}

export const wayLabel = (way: unknown): string => HANDLE_WAYS.find((w) => w.value === String(way))?.label ?? ''
export const falseReasonLabel = (key: string): string => FALSE_REASONS.find((r) => r.value === key)?.label ?? key

export const isFalsePositive = (r: Row): boolean => num(r, 'handleStatus') === 5 || num(r, 'handleWay') === 5

/** Texto del manejo: el CMS guarda `<método>&<texto>`. */
export function handleText(r: Row): string {
  const raw = str(r, 'handleContent')
  const i = raw.indexOf('&')
  const text = i >= 0 ? raw.slice(i + 1) : raw
  return isFalsePositive(r) ? falseReasonLabel(text) : text
}

export function handleStateText(r: Row): string {
  if (isFalsePositive(r)) return 'Falso positivo'
  const hs = num(r, 'handleStatus')
  return hs !== undefined && hs !== 0 ? 'Procesada' : 'Sin procesar'
}

export function canHandle(r: Row): boolean {
  const hs = num(r, 'handleStatus') ?? 0
  const approval = num(r, 'approvalStatus')
  if (approval && approval !== 3) return false
  return hs === 0 || (hs < 0 && approval === 3)
}

export function canAppeal(r: Row, now = Date.now()): boolean {
  if ((num(r, 'handleStatus') ?? 0) !== 0) return false
  if (num(r, 'approvalStatus')) return false
  const h = hoursSince(r.createTime, now)
  return h === undefined || h <= 48
}

export function appealBlockReason(r: Row, now = Date.now()): string | undefined {
  if ((num(r, 'handleStatus') ?? 0) !== 0) return 'La alarma ya fue procesada'
  if (num(r, 'approvalStatus')) return 'Ya existe una apelación'
  const h = hoursSince(r.createTime, now)
  if (h !== undefined && h > 48) return 'Pasaron más de 48 horas'
  return undefined
}

export function canTicket(r: Row): boolean {
  return num(r, 'isGenerateTicket') !== 1 && !isFalsePositive(r)
}

export const canAudit = (r: Row): boolean => [2, 5].includes(num(r, 'approvalStatus') ?? 0)
export const canEditAppeal = (r: Row): boolean => num(r, 'approvalStatus') === 1

export function speedText(v: unknown): string {
  const n = Number(v)
  return v == null || v === '' || !Number.isFinite(n) ? '—' : `${Math.round(n) / 10} km/h`
}

export function coord(v: unknown): number | undefined {
  const n = Number(v)
  return v == null || v === '' || !Number.isFinite(n) ? undefined : n / 1e6
}

/** Problema que impide generar un ticket con estas alarmas (mismas comprobaciones que el CMS), o undefined. */
export function ticketProblem(rows: Row[]): string | undefined {
  const first = rows[0]
  if (first && rows.some((r) => str(r, 'vehiId') !== str(first, 'vehiId'))) return 'Un ticket agrupa alarmas de una sola placa. Selecciona alarmas del mismo vehículo.'
  if (rows.some((r) => num(r, 'isGenerateTicket') === 1)) return 'Alguna alarma ya tiene ticket.'
  if (rows.some((r) => isFalsePositive(r))) return 'Los falsos positivos no generan ticket.'
  return undefined
}
