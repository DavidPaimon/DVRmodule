/**
 * Acceso al servidor de las alarmas en vivo. TODO lo que sale de la pantalla pasa por estas funciones:
 * si cambia una ruta, solo se toca este archivo. Rutas C++ por `gw()` (/api/gw/...), REST del CMS por `rest()` (/api/rest/...).
 */
import { gw } from '../../../shared/api/gw'
import { rest } from '../../../shared/api/rest'
import { cms } from '../../../shared/api/cms'
import { TO_MAP } from '../data/api'
import { normalizeAlarmResponse } from './normalize'

const NOTIFY_TOKEN = '@@NOTIFY_EVENT@@'

export interface AlarmPollResult {
  /** Mensajes crudos (`alarmlist[]`). */
  alarms: unknown[]
  /** > 0: quedan más en el servidor, se vuelve a pedir de inmediato. */
  more: number
}

/**
 * Lee la cola de alarmas del usuario: `POST /66/11` del User Server (`gw('user', 66, 11)`) con TODOS los dispositivos
 * + `@@NOTIFY_EVENT@@` (el jsession lo inyecta el BFF). RIESGO: es una lectura que CONSUME la cola de alarmas del servidor
 * (un mensaje entregado no se reentrega); nunca se llama contra el CMS real en pruebas (solo MSW).
 */
export async function fetchAlarms(account: string, devIdnos: string[], signal?: AbortSignal): Promise<AlarmPollResult> {
  const raw = await gw<unknown>('user', 66, 11, undefined, { ACCOUNT: account, toMap: TO_MAP, DevIDNO: [...devIdnos, NOTIFY_TOKEN] })
  void signal
  return normalizeAlarmResponse(raw)
}

/* ---------- Evidencia (adjuntos) ---------- */

export interface EvidenceFile {
  /** URL del archivo en el servidor de archivos del CMS (se traduce al proxy con `attachmentSource`). */
  url: string
  /** URL alternativa H5 (solo video). */
  altUrl: string
}
export interface Evidence {
  driverName: string
  driverPhone: string
  images: EvidenceFile[]
  videos: EvidenceFile[]
  /** Archivos binarios (estado de contenedores, etc.). */
  bins: number
  /** true: no volver a consultar. */
  cache: boolean
}

const asArr = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])
const asRec = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {})
const asStr = (v: unknown): string => (typeof v === 'string' ? v : '')

export function normalizeEvidence(raw: unknown): Evidence {
  const r = asRec(raw)
  const infos = asRec(r.infos)
  const file = (x: unknown): EvidenceFile => ({ url: asStr(asRec(x).fsl), altUrl: asStr(asRec(x).wfsl) })
  return {
    driverName: asStr(infos.dn),
    driverPhone: asStr(infos.dp),
    images: asArr(r.images).map(file).filter((f) => f.url),
    videos: asArr(r.vedios ?? r.videos).map(file).filter((f) => f.url),
    bins: asArr(r.bins).length,
    cache: r.cache === true,
  }
}

export async function fetchEvidence(p: { guid: string; beginTime: string; alarmType: number }, signal?: AbortSignal): Promise<Evidence> {
  void signal
  const raw = await rest<unknown>('report/StandardReportAlarmSuBiao_alarmEvidence.action', { guid: p.guid, begintime: p.beginTime, alarmType: p.alarmType, toMap: TO_MAP }, {})
  return normalizeEvidence(raw)
}

/* ---------- Atención de alarma (ESCRITURA) ---------- */

export interface HandleItem {
  Guid: string
  DevIDNO: string
  InfoID: number
  ArmType: number
  ArmDesc: string
  AccountID: number
  Time: number
}
export interface HandlePayload {
  HandleFlag: number
  TtsFlag: number
  AccountID: number
  HandleInfo: string
  HandleWay: number
  FalseArmReason?: string
  Result: number
  LIST: HandleItem[]
  Types: string
  HmHandle?: 1
}

/** Guarda la atención. `result != 0` del User Server llega como error de la pasarela. */
export async function submitHandle(payload: HandlePayload, signal?: AbortSignal): Promise<void> {
  await gw<unknown>('user', 2, 124, undefined, payload)
  void signal
}

/** Alarmas con apelación en curso (no se pueden atender): devuelve los guid bloqueados. */
export async function fetchBlockedByAppeal(guids: string[], signal?: AbortSignal): Promise<string[]> {
  if (guids.length === 0) return []
  const raw = await rest<unknown>('report/alarm_appeal/getAlarmAppealByGuidStr', undefined, { guidStr: guids.join(',') })
  void signal
  const data = asArr(asRec(raw).data)
  return data
    .map(asRec)
    .filter((d) => Number(d.approvalStatus) !== 3 && typeof d.guid === 'string' && d.approvalStatus !== undefined && d.approvalStatus !== null)
    .map((d) => d.guid as string)
}

/* ---------- Configuración de usuario ---------- */

export async function fetchVehicleShield(accountId: number, signal?: AbortSignal): Promise<number[]> {
  const raw = await cms<unknown>('StandardVehicleAlarmShieldAction_getVehicleAlarmShield', { accountId }, { signal })
  return asArr(asRec(raw).info)
    .map((i) => Number(asRec(i).vehiId))
    .filter((n) => Number.isFinite(n))
}

export interface AlarmMotion {
  type: number
  enabled: boolean
  /** Segundos del día. */
  beginSec: number
  endSec: number
  sound: boolean
  soundName: string
  followVehicle: boolean
  previewVideo: boolean
  /** Máscara de canales (-1 = todos). */
  channels: number
  recordSec: number
}

const firstSec = (v: unknown): number => {
  const n = parseInt(String(v ?? '').split(',')[0] ?? '', 10)
  return Number.isFinite(n) ? n : 0
}

/** Linkage de alarmas (sonido, seguir en el mapa, video). Solo con el permiso 661. */
export async function fetchAlarmMotions(signal?: AbortSignal): Promise<AlarmMotion[]> {
  const raw = await cms<unknown>('StandardAlarmMotionAction_findAlarmMotion', undefined, { signal })
  return asArr(asRec(raw).motions)
    .map(asRec)
    .map((m) => ({
      type: Number(m.atp),
      enabled: Number(m.enb) === 1 || m.enb === true,
      beginSec: firstSec(m.btm),
      endSec: m.etm === undefined ? 86399 : firstSec(m.etm),
      sound: Number(m.sd) === 1,
      soundName: asStr(m.sds),
      followVehicle: Number(m.sam) === 1,
      previewVideo: Number(m.ird) === 1,
      channels: Number.isFinite(Number(m.rch)) ? Number(m.rch) : -1,
      recordSec: Number(m.rtm) || 0,
    }))
    .filter((m) => Number.isFinite(m.type))
}

export interface FixedPhrase {
  id: number
  content: string
}
/** Frases comunes de TTS (`getLastMsg`): `listTTs[]` con `type==1`. */
export async function fetchPhrases(signal?: AbortSignal): Promise<{ lastTypes: string; phrases: FixedPhrase[] }> {
  const raw = asRec(await cms<unknown>('StandardTTSAction_getLastMsg', undefined, { signal }))
  const phrases = asArr(raw.listTTs)
    .map(asRec)
    .filter((p) => Number(p.type) === 1 && typeof p.content === 'string')
    .map((p) => ({ id: Number(p.id), content: p.content as string }))
  const last = asRec(asArr(raw.infos)[0])
  return { lastTypes: asStr(last.types), phrases }
}

/* ---------- Nivel de riesgo ---------- */

export interface RiskInfo {
  level: number
  carNo: string
  carType: string
  enterprise: string
  chemicalName: string
  mass: string
  poisonous: string
  inflammable: string
  explosive: string
  weather: string
}

/** Pese al nombre, `setRiskLevel` es una consulta (doc 13, 7.3). */
export async function fetchRiskLevel(plate: string, signal?: AbortSignal): Promise<RiskInfo | null> {
  const raw = asRec(await cms<unknown>('StandardHttpSendAction_setRiskLevel', { vehiIdno: plate }, { signal }))
  const data = asRec(raw.data)
  if (Object.keys(data).length === 0) return null
  const doc = asRec(data.transportDocument)
  const s = (v: unknown) => (v === undefined || v === null ? '' : String(v))
  return {
    level: Number(data.level) || 0,
    carNo: s(doc.carNo),
    carType: s(doc.carType),
    enterprise: s(doc.enterprise),
    chemicalName: s(doc.chemicalName),
    mass: s(doc.mass),
    poisonous: s(doc.chemicalPoisonous),
    inflammable: s(doc.chemicalInflammable),
    explosive: s(doc.chemicalExplosive),
    weather: s(data.weatherNow),
  }
}
