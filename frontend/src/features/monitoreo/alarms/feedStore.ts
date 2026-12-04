import { create } from 'zustand'
import type { MonitorVehicle } from '../types'
import type { VehicleRef } from './types'

export const ALARM_POLL_MS = 10_000
/** Tope de reentregas inmediatas por ciclo (`more > 0`) para no encadenar peticiones sin fin. */
export const MAX_DRAIN = 20

/* ---------- estado del sondeo y popups ---------- */

export const useFeedStatus = create<{ error: string | null; lastOkAt: number | null; setOk: () => void; setError: (m: string) => void }>((set) => ({
  error: null,
  lastOkAt: null,
  setOk: () => set({ error: null, lastOkAt: Date.now() }),
  setError: (error) => set({ error }),
}))

export interface PopupItem {
  guid: string
  plate: string
  text: string
  time: string
  address: string | null
  devIdno: string
}
export const usePopups = create<{
  items: PopupItem[]
  index: number
  push: (p: PopupItem[]) => void
  go: (i: number) => void
  close: () => void
}>((set) => ({
  items: [],
  index: 0,
  push: (p) => set((s) => ({ items: [...s.items, ...p].slice(-50), index: s.items.length === 0 ? 0 : s.index })),
  go: (i) => set((s) => ({ index: Math.max(0, Math.min(i, s.items.length - 1)) })),
  close: () => set({ items: [], index: 0 }),
}))


export function toVehicleRef(v: MonitorVehicle, now = Date.now()): VehicleRef {
  return { id: v.id, plate: v.plate, company: v.companyName, driver: v.live.driverName ?? undefined, disabled: v.usageStatus === 2, outOfService: v.serviceEnd !== null && v.serviceEnd < now }
}
