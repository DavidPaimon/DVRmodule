import { create } from 'zustand'
import { DEFAULT_FILTERS } from './filters'
import type { VehicleFilters } from '../types'

interface MonitorState {
  selectedId: number | null
  followId: number | null
  filters: VehicleFilters
  select: (id: number | null) => void
  follow: (id: number | null) => void
  setFilters: (patch: Partial<VehicleFilters>) => void
  resetFilters: () => void
}

/** Selección, seguimiento y filtros compartidos entre árbol, mapa, tabla y detalle de la pantalla de monitoreo. */
export const useMonitorStore = create<MonitorState>((set) => ({
  selectedId: null,
  followId: null,
  filters: DEFAULT_FILTERS,
  select: (id) => set((s) => ({ selectedId: id, followId: id === null ? null : s.followId })),
  follow: (id) => set({ followId: id }),
  setFilters: (patch) => set((s) => ({ filters: { ...s.filters, ...patch } })),
  resetFilters: () => set({ filters: DEFAULT_FILTERS }),
}))
