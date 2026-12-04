import { create } from 'zustand'

export interface Capture {
  id: string
  vehicleKey: string
  devIdno: string
  channel: number
  /** ms epoch de la captura. */
  time: number
  path: string
  length: number | null
  offset: number
  name: string
}

export const MAX_CAPTURES = 100
export const MAX_CONCURRENT_PER_CHANNEL = 3
export const FAIL_LOCK_MS = 90_000

interface State {
  items: Capture[]
  add: (c: Omit<Capture, 'id'>) => void
  clear: (vehicleKey?: string) => void
}

let seq = 0
export const useCaptures = create<State>((set) => ({
  items: [],
  add: (c) => set((s) => ({ items: [{ ...c, id: `${Date.now()}-${++seq}` }, ...s.items].slice(0, MAX_CAPTURES) })),
  clear: (vehicleKey) => set((s) => ({ items: vehicleKey ? s.items.filter((i) => i.vehicleKey !== vehicleKey) : [] })),
}))

/** Reglas de UX del análisis 14 (6.2/6.8): máx. 3 capturas simultáneas por canal y bloqueo 90 s tras un fallo por tiempo. */
const inflight = new Map<string, number>()
const locked = new Map<string, number>()
const key = (dev: string, chn: number) => `${dev}:${chn}`

export function beginCapture(dev: string, chn: number, now = Date.now()): { ok: true; end: () => void } | { ok: false; reason: string } {
  const k = key(dev, chn)
  const until = locked.get(k) ?? 0
  if (until > now) return { ok: false, reason: `Este canal no respondió hace poco. Espera ${Math.ceil((until - now) / 1000)} s antes de volver a capturar.` }
  const n = inflight.get(k) ?? 0
  if (n >= MAX_CONCURRENT_PER_CHANNEL) return { ok: false, reason: 'Ya hay 3 capturas en curso para este canal. Espera a que terminen.' }
  inflight.set(k, n + 1)
  let done = false
  return {
    ok: true,
    end: () => {
      if (done) return
      done = true
      inflight.set(k, Math.max(0, (inflight.get(k) ?? 1) - 1))
    },
  }
}
export const lockChannel = (dev: string, chn: number, now = Date.now()) => locked.set(key(dev, chn), now + FAIL_LOCK_MS)
export function resetCaptureRules() {
  inflight.clear()
  locked.clear()
}
