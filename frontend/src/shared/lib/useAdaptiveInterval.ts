import { useEffect, useRef } from 'react'

export interface AdaptiveIntervalOptions {
  /** Periodo base en ms. Con 0 o negativo no se programa nada. */
  intervalMs: number
  enabled?: boolean
  /** Pausa el sondeo con la pestaña oculta (por defecto sí). */
  pauseWhenHidden?: boolean
  /** Al volver a mostrar la pestaña ejecuta ya si venció el periodo (por defecto sí). */
  runOnResume?: boolean
  /** Ejecuta una vez al montar en vez de esperar el primer periodo. */
  immediate?: boolean
  /** Tras cada fallo consecutivo el periodo se duplica hasta este factor (por defecto 6). */
  maxBackoff?: number
  /** Si devuelve true para un error, el sondeo se detiene (p. ej. sesión vencida). */
  stopOnError?: (error: unknown) => boolean
}

/**
 * Sondeo con temporizadores encadenados (nunca solapa ejecuciones), pausa con la pestaña
 * oculta y retroceso exponencial ante fallos. `callback` puede ser asíncrono; si rechaza
 * cuenta como fallo.
 */
export function useAdaptiveInterval(callback: () => unknown, options: AdaptiveIntervalOptions): void {
  const { intervalMs, enabled = true, pauseWhenHidden = true, runOnResume = true, immediate = false, maxBackoff = 6 } = options
  const callbackRef = useRef(callback)
  callbackRef.current = callback
  const stopRef = useRef(options.stopOnError)
  stopRef.current = options.stopOnError

  useEffect(() => {
    if (!enabled || !(intervalMs > 0)) return
    let timer: ReturnType<typeof setTimeout> | undefined
    let stopped = false
    let running = false
    let failures = 0
    let lastRun = Date.now()

    const hidden = () => pauseWhenHidden && typeof document !== 'undefined' && document.visibilityState === 'hidden'
    const delay = () => intervalMs * Math.min(2 ** failures, maxBackoff)
    const schedule = () => {
      clearTimeout(timer)
      if (stopped || hidden()) return
      timer = setTimeout(() => void tick(), delay())
    }
    const tick = async () => {
      if (stopped || hidden()) return
      if (running) {
        schedule()
        return
      }
      running = true
      lastRun = Date.now()
      try {
        await callbackRef.current()
        failures = 0
      } catch (e) {
        failures += 1
        if (stopRef.current?.(e)) stopped = true
      } finally {
        running = false
        schedule()
      }
    }
    const onVisibility = () => {
      if (stopped) return
      if (hidden()) clearTimeout(timer)
      else if (runOnResume && Date.now() - lastRun >= delay()) void tick()
      else schedule()
    }

    document.addEventListener('visibilitychange', onVisibility)
    if (immediate) void tick()
    else schedule()
    return () => {
      stopped = true
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [intervalMs, enabled, pauseWhenHidden, runOnResume, immediate, maxBackoff])
}
