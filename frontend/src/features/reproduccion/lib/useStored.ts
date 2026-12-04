import { useCallback, useState } from 'react'

/** Valor recordado en localStorage por pantalla (solo preferencias sin datos sensibles). */
export function useStored<T>(key: string, initial: T, valid?: (v: unknown) => v is T): [T, (v: T) => void] {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(`dvr.reproduccion.${key}`)
      if (raw === null) return initial
      const parsed: unknown = JSON.parse(raw)
      return valid ? (valid(parsed) ? parsed : initial) : (parsed as T)
    } catch {
      return initial
    }
  })
  const set = useCallback(
    (v: T) => {
      setValue(v)
      try {
        localStorage.setItem(`dvr.reproduccion.${key}`, JSON.stringify(v))
      } catch {
        // Preferencia opcional.
      }
    },
    [key],
  )
  return [value, set]
}
