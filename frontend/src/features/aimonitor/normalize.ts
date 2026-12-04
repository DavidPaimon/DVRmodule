import type { DriverInfo, RawAlarm, RiskEntry, SafetyAlarm, SafetyConfig } from './types'

const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const num = (v: unknown, d = 0): number => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN
  return Number.isFinite(n) ? n : d
}
const str = (v: unknown): string => (typeof v === 'string' ? v : v === null || v === undefined ? '' : String(v))

/** Lista `"1,2,3"` → números (ignora vacíos y no numéricos). */
export function parseCsv(v: unknown): number[] {
  if (Array.isArray(v)) return v.map((x) => num(x, NaN)).filter(Number.isFinite)
  return str(v).split(',').map((s) => s.trim()).filter(Boolean).map(Number).filter(Number.isFinite)
}

const flag = (v: unknown): boolean => v === 1 || v === '1' || v === true

/**
 * `loadSafetyMonitorInfo`: solo devuelve los campos presentes; `'?'` o ausente = conservar el valor previo.
 */
export function normalizeSafetyConfig(raw: unknown, prev?: SafetyConfig): SafetyConfig {
  const r = isRecord(raw) ? raw : {}
  const keep = (k: string) => r[k] === undefined || r[k] === null || r[k] === '?'
  const base: SafetyConfig = prev ?? { drivers: [], shield: [], soundTypes: [], soundEnabled: false, winTypes: [], winEnabled: false, winOccasion: 1, protocol: null }
  const protocolRaw = keep('protocol_') ? undefined : str(r.protocol_)
  return {
    drivers: Array.isArray(r.drivers) ? r.drivers.filter(isRecord).map(toDriver) : base.drivers,
    shield: keep('aiAlarmShield') ? base.shield : parseCsv(r.aiAlarmShield),
    soundTypes: keep('aiAlarmSoundEnableString') ? base.soundTypes : parseCsv(r.aiAlarmSoundEnableString),
    soundEnabled: keep('aiArmSoundEnable') ? base.soundEnabled : flag(r.aiArmSoundEnable),
    winTypes: keep('aiAlarmWinEnableString') ? base.winTypes : parseCsv(r.aiAlarmWinEnableString),
    winEnabled: keep('aiArmWinEnable') ? base.winEnabled : flag(r.aiArmWinEnable),
    winOccasion: keep('aiArmWinOccasion') ? base.winOccasion : flag(r.aiArmWinOccasion) ? 1 : 0,
    protocol: protocolRaw === undefined ? base.protocol : protocolRaw.split(',').map((s) => s.trim()).includes('-1') || protocolRaw.trim() === '' ? null : parseCsv(protocolRaw),
  }
}

function toDriver(d: Record<string, unknown>): DriverInfo {
  const company = isRecord(d.company) ? str(d.company.name) : ''
  return { id: num(d.id), name: str(d.name), contact: str(d.contact), licenseSrc: str(d.licenseSrc), company }
}

export function normalizeRisk(raw: unknown, kind: 'vehicle' | 'driver'): RiskEntry[] {
  if (!Array.isArray(raw)) return []
  const out: RiskEntry[] = []
  for (const it of raw) {
    if (!isRecord(it)) continue
    const id = num(kind === 'vehicle' ? it.vehiID : it.driverID, NaN)
    if (!Number.isFinite(id)) continue
    out.push({
      id,
      idno: str(it.vehiIdno),
      name: str(kind === 'vehicle' ? it.vehiIdno : it.driverName),
      level: num(it.riskLevelCur),
      maxLevel: num(it.riskLevelMax),
      score: num(it.riskScoreCur),
      company: str(it.companyName),
      lowCount: num(it.lowRiskLevelCountCur),
      midCount: num(it.midRiskLevelCountCur),
      highCount: num(it.highRiskLevelCountCur),
    })
  }
  return out
}

/** Hora de la alarma en ms: texto `yyyy-MM-dd HH:mm:ss` (hora local del navegador), epoch en s o en ms. */
export function parseAlarmTime(t: unknown): number | null {
  if (typeof t === 'number' && Number.isFinite(t)) return t < 1e11 ? t * 1000 : t
  if (typeof t === 'string' && t.trim()) {
    if (/^\d+$/.test(t.trim())) return parseAlarmTime(Number(t))
    const ms = Date.parse(t.trim().replace(' ', 'T'))
    return Number.isNaN(ms) ? null : ms
  }
  return null
}

/** El `guid` solo conserva `[\w./]` (como el original) y las coordenadas llegan en 1e-6 grados. */
export const cleanGuid = (g: unknown): string => str(g).replace(/[^\w./]/g, '')

export function alarmPosition(gps: RawAlarm['Gps']): string | null {
  if (!gps || typeof gps !== 'object') return null
  const lng = num(gps.jingDu ?? gps.jd, NaN)
  const lat = num(gps.weiDu ?? gps.wd, NaN)
  if (!Number.isFinite(lng) || !Number.isFinite(lat)) return null
  const f = (v: number) => (Math.abs(v) > 1000 ? v / 1e6 : v).toFixed(6)
  const s = `${f(lat)}, ${f(lng)}`
  return s === '0.000000, 0.000000' ? null : s
}

/** Velocidad de inicio en km/h (el servidor la entrega en 1/10 km/h). */
export function alarmSpeedKmh(gps: RawAlarm['Gps']): number | null {
  if (!gps || typeof gps !== 'object') return null
  const sp = num(gps.sp ?? gps.speed, NaN)
  return Number.isFinite(sp) ? sp / 10 : null
}

export function emptyAlarm(guid: string, raw: RawAlarm, vehicleId: number): SafetyAlarm {
  const type = num(raw.type)
  return {
    guid, type, kind: num(raw.stType) || type, vehicleId, devIdno: str(raw.DevIDNO),
    startAt: null, endAt: null, startPos: null, endPos: null, startSpeed: null,
    info: '', desc: str(raw.desc), mediaCount: 0, handled: null,
  }
}
