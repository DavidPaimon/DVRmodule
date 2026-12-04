import type { HandleItem, HandlePayload } from './api'
import { toEpochSeconds } from './time'
import type { AlarmEvent } from './types'

/** Bits de `HandleFlag` (módulos de procesamiento, doc 13 5.3). */
export const SIGN = { message: 1, handle: 2, report: 4, clear: 8, rereport: 16 } as const

export const TTS_OPTIONS = [
  { bit: 1, label: 'Urgencia' },
  { bit: 4, label: 'Pantalla de terminal' },
  { bit: 8, label: 'TTS (voz)' },
  { bit: 16, label: 'Pantalla de visualización' },
] as const

export const WAY_OPTIONS = [
  { value: 2, label: 'Entrega de voz' },
  { value: 3, label: 'Notificación por teléfono' },
  { value: 4, label: 'Recordatorio de advertencia' },
  { value: 5, label: 'Falso positivo' },
  { value: 6, label: 'Otro' },
  { value: 8, label: 'Confirmar' },
  { value: 9, label: 'El conductor corrige a tiempo' },
  { value: 10, label: 'Se emitió recordatorio de corrección y luego se borra la alarma' },
  { value: 11, label: 'Se informa a la gestión de seguridad de la empresa y se libera la alarma' },
  { value: 12, label: 'No se corrigió: se informa a tránsito' },
  { value: 13, label: 'Personalizado' },
  { value: 14, label: 'Aviso por WeChat' },
] as const

export const FALSE_REASONS = [
  { value: 'verified', label: 'Falso positivo verificado' },
  { value: 'equipmentfailure', label: 'Fallo del equipo' },
  { value: 'badweather', label: 'Mal clima' },
  { value: 'sensitivityHigh', label: 'Sensibilidad demasiado alta' },
  { value: 'other', label: 'Otro' },
] as const

export const REPORT_OPTIONS = [
  { value: 2, label: 'Procesamiento completado' },
  { value: 3, label: 'No procesado' },
  { value: 4, label: 'Procesamiento futuro' },
] as const

export interface HandleForm {
  /** Suma de bits de `TTS_OPTIONS`. */
  tts: number
  content: string
  way: number
  falseReason: string
  report: number
  /** Suma de bits de `SIGN`. */
  sign: number
}

export const EMPTY_FORM: HandleForm = { tts: 0, content: '', way: 0, falseReason: '', report: 0, sign: 0 }

export const MAX_CONTENT = 240
const FORBIDDEN = /[@#,|?<>\\]/

/** Mensaje de error de validación o null si el formulario es válido (textos del original, doc 13 5.3). */
export function validateHandle(f: HandleForm, count: number): string | null {
  if (count === 0) return 'Selecciona al menos una alarma para atender.'
  if (f.sign === 0) return 'Elige qué quieres hacer: enviar mensaje, registrar la atención, informar o limpiar.'
  if ((f.sign & (SIGN.message | SIGN.handle)) !== 0) {
    if (f.content.trim() === '') return 'El contenido no puede estar vacío.'
    if (f.content.length > MAX_CONTENT) return `El mensaje no puede superar ${MAX_CONTENT} caracteres.`
    if (FORBIDDEN.test(f.content)) return 'El contenido no puede incluir los caracteres @ # , | ? < > \\.'
  }
  if ((f.sign & SIGN.handle) !== 0) {
    if (!f.way) return 'Elige el método de atención.'
    if (f.way === 5 && !f.falseReason) return 'Elige el motivo del falso positivo.'
  }
  if ((f.sign & SIGN.report) !== 0 && !f.report) return 'Elige el resultado del informe.'
  return null
}

/** Ítem de la lista de atención; null si no hay hora (se descarta, igual que el original). */
export function toHandleItem(e: AlarmEvent, accountId: number): HandleItem | null {
  const a = e.start ?? e.end
  if (!a) return null
  const time = toEpochSeconds(e.start?.time ?? e.end?.time)
  if (time === null) return null
  return { Guid: e.guid, DevIDNO: e.devIdno, InfoID: a.gps.recId, ArmType: e.stType, ArmDesc: a.desc, AccountID: accountId, Time: time }
}

export interface BuiltHandle {
  payload: HandlePayload
  /** Guid incluidos y descartados por falta de hora. */
  guids: string[]
  skipped: number
}

export function buildHandlePayload(f: HandleForm, events: AlarmEvent[], accountId: number, repeatProcessing = false): BuiltHandle {
  const items = events.map((e) => toHandleItem(e, accountId))
  const list = items.filter((i): i is HandleItem => i !== null)
  const way = (f.sign & SIGN.handle) !== 0 ? f.way : 0
  const result = (f.sign & SIGN.report) !== 0 ? f.report : 0
  const falsePos = way === 5 ? f.falseReason : ''
  const payload: HandlePayload = {
    HandleFlag: f.sign,
    TtsFlag: f.tts,
    AccountID: accountId,
    HandleInfo: f.content.trim(),
    HandleWay: way,
    Result: result,
    LIST: list,
    Types: `${f.tts}|${way}|${result}|${f.sign}|${falsePos}`,
  }
  if (falsePos) payload.FalseArmReason = falsePos
  if (repeatProcessing) payload.HmHandle = 1
  return { payload, guids: list.map((i) => i.Guid), skipped: events.length - list.length }
}
