import { useSyncExternalStore } from 'react'

/** El proxy admite 12 streams a la vez por sesión (`media_max_streams_per_session`); aquí se cuenta en el cliente. */
export const MAX_STREAMS = 12
let used = 0
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

/** Reserva un cupo; devuelve la función que lo libera (idempotente) o `null` si ya hay 12. */
export function acquireStream(): (() => void) | null {
  if (used >= MAX_STREAMS) return null
  used += 1
  emit()
  let released = false
  return () => {
    if (released) return
    released = true
    used = Math.max(0, used - 1)
    emit()
  }
}

export const activeStreams = () => used
export function useActiveStreams(): number {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => used,
    () => 0,
  )
}
export function resetStreamBudget() {
  used = 0
  emit()
}
