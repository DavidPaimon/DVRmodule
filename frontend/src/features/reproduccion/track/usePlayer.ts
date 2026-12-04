import { useCallback, useEffect, useRef, useState } from 'react'

export const MIN_LEVEL = 1
export const MAX_LEVEL = 7
export const DEFAULT_LEVEL = 4

/** Intervalo entre pasos (ms) = 10000 / 2^(nivel-1); en los niveles 6 y 7 se avanzan 2 y 4 puntos por paso. */
export function stepTiming(level: number): { intervalMs: number; stride: number } {
  const l = Math.max(MIN_LEVEL, Math.min(MAX_LEVEL, level))
  return { intervalMs: Math.max(16, 10000 / 2 ** (l - 1)), stride: l >= 6 ? 2 ** (l - 5) : 1 }
}

export type PlayDir = 1 | -1

/** Controlador de reproducción animada de un recorrido de `count` puntos. */
export function usePlayer(count: number, opts: { autoPlayKey?: unknown; autoPlay?: boolean } = {}) {
  const [index, setIndex] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [dir, setDir] = useState<PlayDir>(1)
  const [level, setLevel] = useState(DEFAULT_LEVEL)
  const countRef = useRef(count)
  countRef.current = count

  useEffect(() => {
    setIndex(0)
    setPlaying(false)
    setDir(1)
  }, [opts.autoPlayKey])

  useEffect(() => {
    if (!playing || count <= 1) return
    const { intervalMs, stride } = stepTiming(level)
    const t = setTimeout(() => {
      setIndex((i) => {
        const next = i + dir * stride
        const max = countRef.current - 1
        if (next >= max && dir === 1) {
          setPlaying(false)
          return max
        }
        if (next <= 0 && dir === -1) {
          setPlaying(false)
          return 0
        }
        return next
      })
    }, intervalMs)
    return () => clearTimeout(t)
  }, [playing, index, dir, level, count])

  const seek = useCallback((i: number) => setIndex(Math.max(0, Math.min(countRef.current - 1, Math.round(i)))), [])
  const play = useCallback((d: PlayDir = 1) => {
    if (countRef.current <= 1) return
    setDir(d)
    setIndex((i) => (d === 1 && i >= countRef.current - 1 ? 0 : d === -1 && i <= 0 ? countRef.current - 1 : i))
    setPlaying(true)
  }, [])
  const pause = useCallback(() => setPlaying(false), [])
  const stop = useCallback(() => {
    setPlaying(false)
    setIndex(0)
    setDir(1)
  }, [])

  return { index: Math.min(index, Math.max(0, count - 1)), playing, dir, level, setLevel, seek, play, pause, stop }
}
