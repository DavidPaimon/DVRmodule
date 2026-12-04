import type { AlarmCategory, MainCategory } from '../types'
import { CATALOG_ROWS, CLASS_LABELS, INTERNAL_CODES, NOTIFY_INFO_TEXT } from './catalog.generated'

export interface TypeInfo {
  start: number
  end: number
  cls: string
  text: string
  /** El texto solo existe en inglés en el CMS. */
  en: boolean
}

const byStart = new Map<number, TypeInfo>()
const endToStart = new Map<number, number>()
for (const [start, end, cls, text, en] of CATALOG_ROWS) {
  // El mismo código puede estar en varias clases del catálogo: gana el primero con texto en español.
  const prev = byStart.get(start)
  if (!prev || (prev.en && !en)) byStart.set(start, { start, end, cls, text, en: en === 1 })
  if (end > 0 && end !== start && !endToStart.has(end)) endToStart.set(end, start)
}
const internal = new Map<number, string>(INTERNAL_CODES)

/** Información del tipo de INICIO (null si no está en el catálogo). */
export function typeInfo(startType: number): TypeInfo | null {
  return byStart.get(startType) ?? null
}

/** Tipo de inicio de un código que puede ser de fin (inicio + 50 en la mayoría). */
export function startTypeOf(type: number): number {
  if (byStart.has(type)) return type
  return endToStart.get(type) ?? type
}

export interface AlarmText {
  text: string
  /** true si el texto está en inglés o es genérico (se avisa en la interfaz). */
  en: boolean
}

/** Nombre en español del tipo de alarma (por tipo de inicio). */
export function alarmTypeText(startType: number, info = 0): AlarmText {
  if (startType === 113 && NOTIFY_INFO_TEXT[info]) return { text: NOTIFY_INFO_TEXT[info], en: /Recognition$/.test(NOTIFY_INFO_TEXT[info]) }
  const t = byStart.get(startType)
  if (t) return { text: t.text, en: t.en }
  const i = internal.get(startType)
  if (i) return { text: i, en: true }
  return { text: `Alarma tipo ${startType}`, en: true }
}

export const CLASS_NAME = (cls: string): string => CLASS_LABELS[cls] ?? cls

/* ---------- Clasificación de la tabla (doc 13, 9.2) ---------- */

export const MAIN_LABELS: Record<MainCategory, string> = {
  safety: 'Seguridad activa',
  speed: 'Exceso de velocidad',
  fatigue: 'Fatiga',
  displacement: 'Desplazamiento',
  fence: 'Geocercas',
  other: 'Otras',
  clock: 'Relojes del conductor',
}
export const MAIN_ORDER: MainCategory[] = ['safety', 'speed', 'fatigue', 'displacement', 'fence', 'other', 'clock']

export const SUB_LABELS: Record<string, string> = {
  // seguridad
  adas: 'ADAS',
  dsm: 'DSM',
  tpms: 'TPMS',
  bsd: 'BSD',
  fd: 'FD',
  sp: 'SP',
  id: 'ID',
  driverId: 'Identificación del conductor',
  vehicleOp: 'Operación del vehículo',
  equipment: 'Fallo del equipo',
  platform: 'Plataforma',
  aebs: 'AEBS',
  safetyOther: 'Otras de seguridad',
  // velocidad
  overSpeedBase: 'Básico',
  overSpeedArea: 'Área',
  overSpeedLine: 'Línea',
  overSpeedTime: 'Por horario',
  overSpeedRoad: 'Carretera',
  // fatiga
  fatigueAlarm: 'Conducción con fatiga',
  fatigueWarning: 'Advertencia de fatiga',
  // desplazamiento
  offlineDisconnect: 'Posicionamiento anormal',
  nightAlarm: 'Operación de madrugada',
  // geocerca
  fenceIn: 'Entrada',
  fenceOut: 'Salida',
  fenceLineDeviate: 'Desvío de ruta',
  fenceOther: 'Otras de geocerca',
}

const SAFETY_CLASS_SUB: Record<string, string> = {
  activeSafetyAdas: 'adas',
  activeSafetyDsm: 'dsm',
  activeSafetyTmps: 'tpms',
  activeSafetyProximity: 'bsd',
  activeSafetyFierce: 'fd',
  activeSatellite: 'sp',
  activeSafetySatellite: 'sp',
  activeSafetyZnjc: 'id',
  activeSafetyDriverIdentification: 'driverId',
  activeSafetyVehicleOperationMonitoring: 'vehicleOp',
  activeSafetyEquipmentFailureMonitoring: 'equipment',
  safetyPlatformAlarm: 'platform',
  activeSafetyActiveBraking: 'aebs',
  activeSafetyOther: 'safetyOther',
}

const SUB_BY_CODE = new Map<number, [MainCategory, string]>()
const put = (codes: Array<number | [number, number]>, main: MainCategory, sub: string) => {
  for (const c of codes) {
    if (typeof c === 'number') SUB_BY_CODE.set(c, [main, sub])
    else for (let i = c[0]; i <= c[1]; i++) SUB_BY_CODE.set(i, [main, sub])
  }
}
put([11, 1315, 1316, 1317, 1318, 1346], 'speed', 'overSpeedBase')
put([200, 300], 'speed', 'overSpeedArea')
put([309], 'speed', 'overSpeedLine')
put([304, 314], 'speed', 'overSpeedTime')
put([311, 1333, 1508, 1514], 'speed', 'overSpeedRoad')
put([136, [1502, 1506]], 'displacement', 'offlineDisconnect')
put([151, 1334, 1335, 1336, 1500, 1501], 'displacement', 'nightAlarm')
put([49, 306, 210, 1121, [1126, 1129], [1319, 1323]], 'fatigue', 'fatigueAlarm')
put([429, 1109], 'fatigue', 'fatigueWarning')
put([27], 'fence', 'fenceIn')
put([28], 'fence', 'fenceOut')
put([214], 'fence', 'fenceLineDeviate')
put([29, 30, 31, 32, 33, 34, 12, 211, 212, 213, 302, 823, 1312], 'fence', 'fenceOther')
put([442], 'clock', 'driverClock')
put([1429], 'safety', 'dsm')
put([1428, 1433, 1436, 1437, 1438, 1446], 'safety', 'safetyOther')
put([1441, 1442], 'safety', 'platform')

/** Tipos que no entran en la tabla de seguridad activa (doc 13, 9.3). */
const NOT_SAFETY = new Set<number>([664, 696, 1234, 1235, 1236, 1334, 1412, 1413, 1603, 1604, 1605, 6321, 6322, 6323, 1500, 1501, 1502, 1503, 1504, 1505, 1506])

/** Categoría de la tabla por tipo de INICIO. */
export function categoryOf(startType: number): AlarmCategory {
  const fixed = SUB_BY_CODE.get(startType)
  if (fixed) return { main: fixed[0], sub: fixed[1] }
  if (!NOT_SAFETY.has(startType)) {
    const t = byStart.get(startType)
    const sub = t ? SAFETY_CLASS_SUB[t.cls] : undefined
    if (sub) return { main: 'safety', sub }
  }
  return { main: 'other', sub: 'all' }
}

/** Códigos con tratamiento propio fuera de la tabla. */
export const ONLINE_TYPES = new Set([17, 67])
export const HIDDEN_TYPES = new Set([109])
export const IGNORED_TYPES = new Set([143])
export const REMOVED_TYPES = new Set([638])
export const MESSAGE_TYPES = new Set([638, 688])
export const CONTROL_TYPES = new Set([100, 144, 150])
export const FACE_RECOGNITION_TYPES = new Set([636, 646, 647, 648, 649, 664, 686, 696, 697, 698])
/** Para usuarios que no son de policía (1024-1027). */
export const NON_POLICE_HIDDEN = new Set([1024, 1025, 1026, 1027])
