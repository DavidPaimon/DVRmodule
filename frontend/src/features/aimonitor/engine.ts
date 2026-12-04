import type { MonitorVehicle } from '../monitoreo/types'
import { MEDIA_NOTICE_TYPES, RISK_CHANGE_TYPE } from './alarmCatalog'
import { alarmPosition, alarmSpeedKmh, cleanGuid, emptyAlarm, parseAlarmTime } from './normalize'
import type { RawAlarm, RiskEntry, SafetyAlarm, VehicleRow } from './types'

/** La tabla guarda como máximo 50 vehículos, los de última alarma más reciente. */
export const MAX_ROWS = 50

export interface EngineState {
  alarms: Record<string, SafetyAlarm>
  rows: Record<number, VehicleRow>
  /** Avisos de adjunto que llegaron antes que su alarma. */
  pendingMedia: Record<string, number>
  riskVehicles: Record<number, RiskEntry>
  riskDrivers: Record<number, RiskEntry>
}

export const emptyEngine = (): EngineState => ({ alarms: {}, rows: {}, pendingMedia: {}, riskVehicles: {}, riskDrivers: {} })

export interface IngestContext {
  /** devIdno → vehículo. */
  vehicleByDev: ReadonlyMap<string, MonitorVehicle>
  shield: ReadonlySet<number>
  /** null = todos los tipos habilitados. */
  protocol: ReadonlySet<number> | null
  soundEnabled: boolean
  soundTypes: ReadonlySet<number>
  now?: number
}

export interface IngestResult {
  state: EngineState
  /** Niveles de riesgo (1-3) a sonar, en orden. */
  sounds: number[]
  /** Alarmas de inicio nuevas (para el aviso emergente). */
  started: SafetyAlarm[]
  /** Avisos de adjunto recibidos. */
  mediaNotices: SafetyAlarm[]
  /** Alarmas que no se aceptaron (vehículo desconocido, inhabilitado, fuera de servicio o bloqueadas). */
  dropped: number
}

/** `type 149`: inicio si el bit 4 de p1 está apagado; el resto: inicio si `stType == type` o `stType == 0`. */
export function isStart(type: number, stType: number, p1: number): boolean {
  if (type === 149) return (p1 & 4) === 0
  return stType === type || stType === 0
}

const inService = (v: MonitorVehicle, now: number) => v.usageStatus === 0 && (v.serviceEnd === null || v.serviceEnd > now)
export const isRiskCounted = inService

function bumpRisk(map: Record<number, RiskEntry>, id: number, level: number, score: number, name: string): Record<number, RiskEntry> {
  const prev = map[id]
  const next: RiskEntry = prev
    ? { ...prev }
    : { id, idno: name, name, level: 0, maxLevel: 0, score: 0, company: '', lowCount: 0, midCount: 0, highCount: 0 }
  next.level = level
  next.score = score
  next.maxLevel = Math.max(next.maxLevel, level)
  if (level === 1) next.lowCount += 1
  else if (level === 2) next.midCount += 1
  else if (level === 3) next.highCount += 1
  return { ...map, [id]: next }
}

/** Procesa un lote de alarmas del servidor (análisis 15, 2.2). Puro: no toca red, almacenamiento ni sonido. */
export function ingestAlarms(prev: EngineState, raws: RawAlarm[], ctx: IngestContext): IngestResult {
  const now = ctx.now ?? Date.now()
  let state: EngineState = { ...prev, alarms: { ...prev.alarms }, rows: { ...prev.rows }, pendingMedia: { ...prev.pendingMedia } }
  const sounds: number[] = []
  const started: SafetyAlarm[] = []
  const mediaNotices: SafetyAlarm[] = []
  let dropped = 0

  const ordered = [...raws].sort((a, b) => (parseAlarmTime(a.time) ?? 0) - (parseAlarmTime(b.time) ?? 0))
  for (const raw of ordered) {
    const type = Number(raw.type) || 0
    const stType = Number(raw.stType) || 0
    const kind = stType || type
    const guid = cleanGuid(raw.guid)

    if (MEDIA_NOTICE_TYPES.has(type)) {
      // El `desc` de un aviso de adjunto lleva el guid de la alarma a la que pertenece.
      const target = cleanGuid(raw.desc)
      if (!target) continue
      const alarm = state.alarms[target]
      if (alarm) {
        const updated = { ...alarm, mediaCount: alarm.mediaCount + 1 }
        state.alarms[target] = updated
        mediaNotices.push(updated)
      } else state.pendingMedia[target] = (state.pendingMedia[target] ?? 0) + 1
      continue
    }

    const vehicle = ctx.vehicleByDev.get(String(raw.DevIDNO ?? ''))
    if (!vehicle || !inService(vehicle, now) || ctx.shield.has(kind) || ctx.shield.has(type)) {
      dropped += 1
      continue
    }

    if (type === RISK_CHANGE_TYPE) {
      const info = Number(raw.info)
      const level = Number(raw.p2) || 0
      const score = Number(raw.p3) || 0
      if (info === 70) state = { ...state, riskVehicles: bumpRisk(state.riskVehicles, Number(raw.p1) || vehicle.id, level, score, vehicle.plate) }
      else if (info === 71) state = { ...state, riskDrivers: bumpRisk(state.riskDrivers, Number(raw.p1), level, score, '') }
      continue
    }
    if (!guid) {
      dropped += 1
      continue
    }

    const start = isStart(type, stType, Number(raw.p1) || 0)
    let alarm = state.alarms[guid] ?? { ...emptyAlarm(guid, raw, vehicle.id), mediaCount: state.pendingMedia[guid] ?? 0 }
    delete state.pendingMedia[guid]
    const at = parseAlarmTime(raw.time)
    const pos = alarmPosition(raw.Gps)
    alarm = start
      ? { ...alarm, startAt: at, startPos: pos, startSpeed: alarmSpeedKmh(raw.Gps), info: String(raw.info ?? alarm.info), desc: String(raw.desc ?? alarm.desc) }
      : { ...alarm, endAt: at, endPos: pos, info: alarm.info || String(raw.info ?? '') }
    const isNew = !state.alarms[guid]
    state.alarms[guid] = alarm

    const row = state.rows[vehicle.id]
    const guids = row ? (row.guids.includes(guid) ? row.guids : [...row.guids, guid]) : [guid]
    state.rows[vehicle.id] = { vehicleId: vehicle.id, lastAt: at ?? now, fresh: true, guids }

    if (start && isNew) {
      started.push(alarm)
      const level = state.riskVehicles[vehicle.id]?.level ?? 0
      if (ctx.soundEnabled && ctx.soundTypes.has(kind) && level > 0 && (ctx.protocol === null || ctx.protocol.has(type) || ctx.protocol.has(kind))) sounds.push(level)
    }
  }

  // Máximo 50 vehículos: se retiran los de alarma más antigua y sus alarmas.
  const ids = Object.keys(state.rows).map(Number)
  if (ids.length > MAX_ROWS) {
    const drop = ids.sort((a, b) => state.rows[b]!.lastAt - state.rows[a]!.lastAt).slice(MAX_ROWS)
    for (const id of drop) {
      for (const g of state.rows[id]!.guids) delete state.alarms[g]
      delete state.rows[id]
    }
  }
  return { state, sounds, started, mediaNotices, dropped }
}

/** Quita alarmas (borrado local, sin llamada al servidor, como CMSV6). */
export function removeAlarms(prev: EngineState, guids: readonly string[]): EngineState {
  const drop = new Set(guids)
  const alarms = { ...prev.alarms }
  const rows = { ...prev.rows }
  for (const g of guids) delete alarms[g]
  for (const [k, row] of Object.entries(rows)) {
    const left = row.guids.filter((g) => !drop.has(g))
    if (left.length === 0) delete rows[Number(k)]
    else if (left.length !== row.guids.length) rows[Number(k)] = { ...row, guids: left }
  }
  return { ...prev, alarms, rows }
}

export const removeVehicleRows = (prev: EngineState, vehicleIds: readonly number[]): EngineState =>
  removeAlarms(prev, vehicleIds.flatMap((id) => prev.rows[id]?.guids ?? []))

export function markHandled(prev: EngineState, guids: readonly string[], way: number, content: string): EngineState {
  const alarms = { ...prev.alarms }
  for (const g of guids) if (alarms[g]) alarms[g] = { ...alarms[g]!, handled: { way, content } }
  return { ...prev, alarms }
}

/** Filas ordenadas por última alarma, más reciente primero. */
export function sortedRows(state: EngineState): VehicleRow[] {
  return Object.values(state.rows).sort((a, b) => b.lastAt - a.lastAt)
}

// ---------- Contadores de riesgo (tarjetas superiores) ----------

export type RiskCardId = 'r1' | 'r2' | 'r3' | 'r4' | 'r5' | 'r6' | 'r7'

export interface RiskCounts {
  current: number
  today: number
}

/** Cuenta solo vehículos en servicio (`use==0`). `r7` usa los vehículos con puntaje de riesgo como «vehículos de seguridad activa». */
export function computeRiskCounts(state: EngineState, vehicles: ReadonlyMap<number, MonitorVehicle>, now = Date.now()): Record<RiskCardId, RiskCounts> {
  const out = { r1: { current: 0, today: 0 }, r2: { current: 0, today: 0 }, r3: { current: 0, today: 0 }, r4: { current: 0, today: 0 }, r5: { current: 0, today: 0 }, r6: { current: 0, today: 0 }, r7: { current: 0, today: 0 } }
  const byLevel = { 3: 'r1', 2: 'r2', 1: 'r3' } as const
  const byLevelDriver = { 3: 'r4', 2: 'r5', 1: 'r6' } as const
  for (const e of Object.values(state.riskVehicles)) {
    const v = vehicles.get(e.id)
    if (!v || !inService(v, now)) continue
    const lvl = e.level as 1 | 2 | 3
    if (byLevel[lvl]) out[byLevel[lvl]].current += 1
    if (e.highCount > 0) out.r1.today += 1
    if (e.midCount > 0) out.r2.today += 1
    if (e.lowCount > 0) out.r3.today += 1
    out.r7.today += 1
    if (v.live.online) out.r7.current += 1
  }
  for (const e of Object.values(state.riskDrivers)) {
    const lvl = e.level as 1 | 2 | 3
    if (byLevelDriver[lvl]) out[byLevelDriver[lvl]].current += 1
    if (e.highCount > 0) out.r4.today += 1
    if (e.midCount > 0) out.r5.today += 1
    if (e.lowCount > 0) out.r6.today += 1
  }
  return out
}
