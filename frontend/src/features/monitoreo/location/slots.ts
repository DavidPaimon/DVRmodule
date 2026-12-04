import { createContext, useContext, useSyncExternalStore, type ReactNode } from 'react'
import type { MonitorVehicle } from '../types'

/**
 * Puntos de extensión de la pantalla de monitoreo (`weizhi`). Otras features (alarmas, video, comandos)
 * se enchufan SIN editar LocationPage: llaman a `registerLocationSlot` desde su propio módulo (basta con
 * importarlo desde su `registry.ts`, que se carga al arrancar) o pasan `slots` como props a `LocationPage`.
 * Registrar un `id` ya existente lo reemplaza (así se sustituye el placeholder de "Alarmas").
 */
export interface LocationContextValue {
  /** Vehículos que ven el mapa y la tabla (ya filtrados). */
  vehicles: MonitorVehicle[]
  /** Toda la flota con su estado, sin filtrar. */
  allVehicles: MonitorVehicle[]
  /** Vehículo seleccionado en el árbol, mapa o tabla. */
  selected: MonitorVehicle | null
  select: (id: number | null) => void
  /** true en pantallas < 768 px (el diseño pasa a cajón y hoja inferior). */
  isMobile: boolean
}

export interface LocationBottomTab {
  id: string
  label: string
  /** Menor primero. "Estados" es 0. Por defecto 100. */
  order?: number
  render: (ctx: LocationContextValue) => ReactNode
}

export interface LocationDetailTab {
  id: string
  label: string
  order?: number
  render: (vehicle: MonitorVehicle, ctx: LocationContextValue) => ReactNode
}

export interface LocationDetailAction {
  id: string
  order?: number
  render: (vehicle: MonitorVehicle, ctx: LocationContextValue) => ReactNode
}

export interface LocationMapOverlay {
  id: string
  order?: number
  /** Se pinta arriba a la izquierda del mapa, junto al botón de vehículos. */
  render: (ctx: LocationContextValue) => ReactNode
}

export interface LocationSlots {
  bottomTabs: LocationBottomTab[]
  detailTabs: LocationDetailTab[]
  detailActions: LocationDetailAction[]
  mapOverlays: LocationMapOverlay[]
}

export type SlotKind = keyof LocationSlots
export const EMPTY_SLOTS: LocationSlots = { bottomTabs: [], detailTabs: [], detailActions: [], mapOverlays: [] }

let registered: LocationSlots = EMPTY_SLOTS
let defaults: LocationSlots = EMPTY_SLOTS
let merged: LocationSlots = EMPTY_SLOTS
const listeners = new Set<() => void>()
const byOrder = <T extends { order?: number }>(a: T, b: T) => (a.order ?? 100) - (b.order ?? 100)

function recompute() {
  const m = { ...EMPTY_SLOTS }
  for (const kind of Object.keys(EMPTY_SLOTS) as SlotKind[]) {
    const own = registered[kind] as Array<{ id: string; order?: number }>
    const ids = new Set(own.map((x) => x.id))
    ;(m[kind] as unknown[]) = [...own, ...(defaults[kind] as Array<{ id: string; order?: number }>).filter((x) => !ids.has(x.id))].sort(byOrder)
  }
  merged = m
  listeners.forEach((l) => l())
}

/** Registra (o reemplaza por `id`) un elemento en un punto de extensión. Devuelve la función que lo quita. */
export function registerLocationSlot<K extends SlotKind>(kind: K, item: LocationSlots[K][number]): () => void {
  const list = registered[kind] as Array<{ id: string }>
  registered = { ...registered, [kind]: [...list.filter((x) => x.id !== item.id), item] }
  recompute()
  return () => {
    const cur = registered[kind] as Array<{ id: string }>
    if (!cur.includes(item as never)) return
    registered = { ...registered, [kind]: cur.filter((x) => x !== (item as never)) }
    recompute()
  }
}

/** Valor por defecto de un `id`: lo usa solo si nadie registró ese `id` (en cualquier orden de carga). */
export function registerDefaultLocationSlot<K extends SlotKind>(kind: K, item: LocationSlots[K][number]): void {
  const list = defaults[kind] as Array<{ id: string }>
  defaults = { ...defaults, [kind]: [...list.filter((x) => x.id !== item.id), item] }
  recompute()
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

/** Elementos registrados (reactivo: si algo se registra tarde, la pantalla se actualiza). */
export function useLocationSlots(): LocationSlots {
  return useSyncExternalStore(subscribe, () => merged, () => merged)
}

export const LocationContext = createContext<LocationContextValue | null>(null)

/** Para componentes dentro de un slot: estado vivo de la pantalla de monitoreo. */
export function useLocationContext(): LocationContextValue {
  const ctx = useContext(LocationContext)
  if (!ctx) throw new Error('useLocationContext debe usarse dentro de LocationPage.')
  return ctx
}

export { byOrder as sortByOrder }
