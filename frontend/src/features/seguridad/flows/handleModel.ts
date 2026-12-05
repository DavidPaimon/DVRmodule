import { toGwAlarms } from './alarmList'

export const MAX_TEXT = 240

/** Mensajes al equipo: valores que el CMS suma como binario («1», «100», «1000», «10000»). */
export const MESSAGE_TYPES = [
  { key: 'msg1', bit: 1, label: 'Urgente' },
  { key: 'msg100', bit: 4, label: 'Pantalla del equipo' },
  { key: 'msg1000', bit: 8, label: 'Audio del equipo' },
  { key: 'msg10000', bit: 16, label: 'Pantalla publicitaria' },
] as const

/** Código que el CMS espera como `falsePositiveReason` y su texto en `FalseArmReason`. */
export const FALSE_REASON_CODE: Record<string, { code: string; label: string }> = {
  verified: { code: '7', label: 'Falso positivo verificado' },
  equipmentfailure: { code: '2', label: 'Fallo de equipo' },
  badweather: { code: '3', label: 'Mal clima' },
  sensitivityHigh: { code: '5', label: 'Sensibilidad demasiado alta' },
  other: { code: '4', label: 'Otro motivo' },
}

export const REPORT_RESULTS = [
  { value: '2', label: 'Procesada' },
  { value: '3', label: 'No procesada' },
  { value: '4', label: 'Procesamiento futuro' },
]

export interface HandleBody {
  HandleFlag: number
  TtsFlag: number
  AccountID: string
  HandleWay: number
  FalseArmReason?: string
  HandleInfo: string
  Result: number
  Types: string
  LIST: ReturnType<typeof toGwAlarms>
}

export function buildHandleBody(i: {
  m1: boolean
  m2: boolean
  m3: boolean
  tts: number
  way: string
  reason: string
  content: string
  report: string
  accountId: string
  list: ReturnType<typeof toGwAlarms>
}): HandleBody {
  const sign = (i.m1 ? 1 : 0) | (i.m2 ? 2 : 0) | (i.m3 ? 4 : 0)
  const way = Number(i.way || 0)
  const result = Number(i.report || 0)
  const body: HandleBody = {
    HandleFlag: sign,
    TtsFlag: i.tts,
    AccountID: i.accountId,
    HandleWay: i.m2 ? way : 0,
    HandleInfo: i.content,
    Result: i.m3 ? result : 0,
    Types: `${i.tts}|${way}|${result}|${sign}|${i.reason ? (FALSE_REASON_CODE[i.reason]?.code ?? '') : ''}`,
    LIST: i.list,
  }
  if (way === 5 && i.reason) body.FalseArmReason = i.reason
  return body
}

