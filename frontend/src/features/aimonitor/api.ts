import { assertResultOk, cmsPost } from '../../shared/api/cmsPost'
import { readCsrfToken } from '../../shared/api/client'
import { ApiError } from '../../shared/api/ApiError'
import { normalizeRisk, normalizeSafetyConfig } from './normalize'
import type { RiskEntry, SafetyConfig } from './types'

/** Mismo sistema de coordenadas que el resto de Monitoreo (10 = OSM/WGS84). */
export const TO_MAP = 10
const json = (o: unknown) => JSON.stringify(o)

// ---------- Lecturas ----------

/** Configuración del monitor, conductores y riesgos. Cada 5 min (y tras guardar ajustes). */
export async function fetchSafetyInfo(prev?: SafetyConfig, signal?: AbortSignal): Promise<{ config: SafetyConfig; vehicleRisk: RiskEntry[]; driverRisk: RiskEntry[] }> {
  const raw = assertResultOk(await cmsPost<Record<string, unknown>>('StandardZHScreenAction_loadSafetyMonitorInfo', { json: '{}' }, { signal, timeoutMs: 30_000 }))
  return { config: normalizeSafetyConfig(raw, prev), vehicleRisk: normalizeRisk(raw.riskScoreList, 'vehicle'), driverRisk: normalizeRisk(raw.driverRiskList, 'driver') }
}

export async function fetchVehicleRanking(signal?: AbortSignal): Promise<RiskEntry[]> {
  const raw = assertResultOk(await cmsPost<Record<string, unknown>>('StandardZHScreenAction_loadVehicleRiskScoreInfo', { json: '{}' }, { signal }))
  return normalizeRisk(raw.riskScoreList, 'vehicle')
}

export async function fetchDriverRanking(signal?: AbortSignal): Promise<RiskEntry[]> {
  const raw = assertResultOk(await cmsPost<Record<string, unknown>>('StandardZHScreenAction_loadDriverRiskScoreInfo', { json: '{}' }, { signal }))
  return normalizeRisk(raw.driverRiskList, 'driver')
}

export interface Evidence {
  images: string[]
  videos: string[]
}

const urlOf = (x: unknown): string | null => (x && typeof x === 'object' && typeof (x as { fsl?: unknown }).fsl === 'string' ? (x as { fsl: string }).fsl : null)

/** Evidencias de una alarma. Lanza si el servidor no tiene información (`errNoExist`). */
export async function fetchEvidence(guid: string, beginTime: string, alarmType: number, signal?: AbortSignal): Promise<Evidence> {
  const raw = assertResultOk(await cmsPost<Record<string, unknown>>('StandardReportAlarmSuBiao_alarmEvidence', { guid, begintime: beginTime, alarmType, toMap: TO_MAP }, { signal, timeoutMs: 30_000 }))
  if (!('infos' in raw) && !('vedios' in raw) && !('images' in raw)) throw new Error('La información de esta alarma ya no existe en el servidor.')
  const list = (v: unknown) => (Array.isArray(v) ? v : [])
  return {
    images: list(raw.images).map(urlOf).filter((x): x is string => !!x),
    // `wfsl` (web) tiene prioridad sobre `fsl`, como en CMSV6.
    videos: list(raw.vedios).map((x) => (x && typeof x === 'object' && typeof (x as { wfsl?: unknown }).wfsl === 'string' && (x as { wfsl: string }).wfsl ? (x as { wfsl: string }).wfsl : urlOf(x))).filter((x): x is string => !!x),
  }
}

/** Descarga el ZIP de la alarma por `fetch` + blob (el token CSRF va en cabecera; nunca navegación directa). */
export async function downloadAlarmZip(guid: string, beginTime: string, alarmType: number): Promise<Blob> {
  const qs = new URLSearchParams({ guid, begintime: beginTime, alarmType: String(alarmType), toMap: String(TO_MAP) })
  const csrf = readCsrfToken()
  const res = await fetch(`/api/rest/report/StandardReportAlarmSuBiao_zipdownload.action?${qs}`, { method: 'POST', credentials: 'include', headers: csrf ? { 'X-CSRF-Token': csrf } : {} })
  if (!res.ok) throw new ApiError(res.status, 'download_failed', 'No se pudo descargar el paquete de la alarma.')
  return res.blob()
}

// ---------- Escrituras (preferencias del usuario; solo con confirmación o botón Guardar y anti doble envío en la UI) ----------

export interface SaveResult {
  ok: true
}

export async function saveAlarmShield(types: number[]): Promise<void> {
  assertResultOk(await cmsPost('StandardPositionAction_saveAlarmShield', { type: 1, json: json({ armString: types.join(',') }) }))
}

export async function saveAlarmWinEnable(types: number[], enable: boolean, occasion: 0 | 1): Promise<void> {
  assertResultOk(await cmsPost('StandardPositionAction_saveAlarmWinEnable', { json: json({ armString: types.join(','), enable: enable ? 1 : 0, occasion }) }))
}

export async function saveAlarmSoundEnable(types: number[], enable: boolean): Promise<void> {
  assertResultOk(await cmsPost('StandardPositionAction_saveAlarmSoundEnable', { json: json({ armString: types.join(','), enable: enable ? 1 : 0 }) }))
}

export interface HandleAlarmInput {
  guids: string[]
  /** Suma de bits elegidos (8 = falso positivo; 128 = otro por defecto). */
  way: number
  content: string
  types: number[]
  devIdnos: string[]
  /** Hora de inicio más antigua (ms). */
  startMs: number
}

const fmt = (ms: number) => {
  const d = new Date(ms)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
}

/** ESCRITURA: marca alarmas como procesadas en el servidor. */
export async function saveAlarmHandle(i: HandleAlarmInput, now = Date.now()): Promise<void> {
  assertResultOk(
    await cmsPost('StandardPositionAction_saveAlarmHandle', {
      json: json({ vehiIdnos: i.guids.join(','), condiIdno: `${i.way}&${i.content}`, typeIdno: i.types.join(','), sourceIdno: fmt(now - 86_400_000), vehiColor: fmt(now), devIdnos: i.devIdnos.join(','), handleStatus: i.way }),
    }),
  )
}
