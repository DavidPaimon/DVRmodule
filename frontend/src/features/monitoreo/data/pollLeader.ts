import { useCallback, useEffect, useId, useSyncExternalStore } from 'react'

/**
 * Varios componentes pueden usar los mismos hooks de datos a la vez (p. ej. la pantalla y un
 * selector en diálogo); solo uno por canal ("líder") programa el sondeo para no multiplicar peticiones.
 */
const leaders = new Map<string, string[]>()
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function useIsPollLeader(channel: string, wanted: boolean): boolean {
  const id = useId()
  useEffect(() => {
    if (!wanted) return
    leaders.set(channel, [...(leaders.get(channel) ?? []), id])
    emit()
    return () => {
      leaders.set(channel, (leaders.get(channel) ?? []).filter((x) => x !== id))
      emit()
    }
  }, [channel, wanted, id])
  const snapshot = useCallback(() => wanted && leaders.get(channel)?.[0] === id, [channel, wanted, id])
  return useSyncExternalStore(subscribe, snapshot, () => false)
}
