import { create } from 'zustand'
import { emptyEngine, ingestAlarms, markHandled, removeAlarms, removeVehicleRows, type EngineState, type IngestContext, type IngestResult } from './engine'
import type { RiskEntry } from './types'

interface SafetyStore {
  engine: EngineState
  ingest: (raws: Parameters<typeof ingestAlarms>[1], ctx: IngestContext) => IngestResult
  seed: (vehicleRisk: RiskEntry[], driverRisk: RiskEntry[]) => void
  seen: (vehicleId: number) => void
  clearAlarms: (guids: string[]) => void
  clearVehicles: (ids: number[]) => void
  clearAll: () => void
  handled: (guids: string[], way: number, content: string) => void
}

const toMap = (list: RiskEntry[]) => Object.fromEntries(list.map((e) => [e.id, e]))

export const useSafetyStore = create<SafetyStore>((set, get) => ({
  engine: emptyEngine(),
  ingest: (raws, ctx) => {
    const res = ingestAlarms(get().engine, raws, ctx)
    set({ engine: res.state })
    return res
  },
  // Los puntajes del servidor reemplazan los locales (cada 5 min); las alarmas 113/70 entre refrescos los ajustan en vivo.
  seed: (vehicleRisk, driverRisk) => set((s) => ({ engine: { ...s.engine, riskVehicles: toMap(vehicleRisk), riskDrivers: toMap(driverRisk) } })),
  seen: (vehicleId) => set((s) => {
    const row = s.engine.rows[vehicleId]
    return row && row.fresh ? { engine: { ...s.engine, rows: { ...s.engine.rows, [vehicleId]: { ...row, fresh: false } } } } : s
  }),
  clearAlarms: (guids) => set((s) => ({ engine: removeAlarms(s.engine, guids) })),
  clearVehicles: (ids) => set((s) => ({ engine: removeVehicleRows(s.engine, ids) })),
  clearAll: () => set((s) => ({ engine: { ...s.engine, alarms: {}, rows: {}, pendingMedia: {} } })),
  handled: (guids, way, content) => set((s) => ({ engine: markHandled(s.engine, guids, way, content) })),
}))
