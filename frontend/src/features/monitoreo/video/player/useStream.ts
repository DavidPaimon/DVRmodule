import { useEffect, useRef, useState, type RefObject } from 'react'
import { ApiError } from '../../../../shared/api/ApiError'
import type { LiveSource, StreamFormat } from '../api/media'
import { createEngine, type Engine } from './engines'
import { acquireStream } from './streamBudget'

export type StreamState = 'idle' | 'loading' | 'playing' | 'offline' | 'unavailable' | 'limit' | 'closed' | 'error'

export interface UseStreamOptions {
  enabled: boolean
  /** Cambiar cualquiera de estas claves reinicia el stream. */
  deps: ReadonlyArray<string | number>
  hasVideo?: boolean
  /** Pide la URL al proxy (recibe el formato preferido). */
  source: (format: StreamFormat, signal: AbortSignal) => Promise<LiveSource>
  /** Cierre por inactividad (ms); 0 = sin cierre. */
  autoCloseMs?: number
  /** Esperas entre reintentos (ms); su longitud es el número de reintentos. */
  retryDelaysMs?: number[]
  onAutoClose?: () => void
}

export const DEFAULT_RETRY_MS = [1000, 2000, 4000]
const other = (f: StreamFormat): StreamFormat => (f === 'flv' ? 'hls' : 'flv')

export function errorToState(e: unknown): { state: StreamState; retry: boolean; message: string } {
  if (e instanceof ApiError) {
    if (e.code === 'device_unavailable') return { state: 'offline', retry: false, message: 'El equipo está fuera de línea o no responde.' }
    if (e.code === 'too_many_streams') return { state: 'limit', retry: false, message: 'Ya hay 12 videos abiertos. Cierra alguno para ver este.' }
    if (e.status === 401 || e.status === 403) return { state: 'error', retry: false, message: e.status === 403 ? 'No tienes permiso para ver este video.' : 'Tu sesión venció.' }
    if (e.code === 'invalid_input' || e.status === 404) return { state: 'unavailable', retry: false, message: 'Este canal no está disponible.' }
    return { state: 'unavailable', retry: true, message: e.isNetwork ? e.message : 'No se pudo abrir el video.' }
  }
  return { state: 'unavailable', retry: true, message: 'No se pudo abrir el video.' }
}

/** Ciclo de vida de un stream: lookup en el proxy, reproductor, reintentos, cierre por inactividad y `destroy()` al salir. */
export function useStream(mediaRef: RefObject<HTMLMediaElement | null>, o: UseStreamOptions) {
  const [state, setState] = useState<StreamState>('idle')
  const [message, setMessage] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [nonce, setNonce] = useState(0)
  const last = useRef(Date.now())
  const opts = useRef(o)
  opts.current = o

  useEffect(() => {
    if (!o.enabled) {
      setState('idle')
      setMessage('')
      setAttempt(0)
      return
    }
    let cancelled = false
    let engine: Engine | undefined
    let release: (() => void) | null = null
    let retryTimer: ReturnType<typeof setTimeout> | undefined
    let idleTimer: ReturnType<typeof setTimeout> | undefined
    let tries = 0
    let format: StreamFormat = 'flv'
    const ac = new AbortController()
    last.current = Date.now()

    const teardown = () => {
      clearTimeout(idleTimer)
      try {
        engine?.destroy()
      } catch {
        /* el reproductor ya estaba cerrado */
      }
      engine = undefined
      release?.()
      release = null
    }

    const armIdle = () => {
      const limit = opts.current.autoCloseMs ?? 0
      if (!limit) return
      clearTimeout(idleTimer)
      const wait = Math.max(50, limit - (Date.now() - last.current))
      idleTimer = setTimeout(() => {
        if (cancelled) return
        if (Date.now() - last.current >= limit) {
          teardown()
          setState('closed')
          setMessage('Se cerró por inactividad para ahorrar datos.')
          opts.current.onAutoClose?.()
        } else armIdle()
      }, wait)
    }
    const fail = (info: { state: StreamState; retry: boolean; message: string }) => {
      teardown()
      if (cancelled) return
      const delays = opts.current.retryDelaysMs ?? DEFAULT_RETRY_MS
      if (info.retry && tries < delays.length) {
        const wait = delays[tries] ?? 1000
        tries += 1
        if (tries === delays.length) format = other(format) // último intento con el otro formato
        setAttempt(tries)
        setState('loading')
        setMessage(`Reintentando (${tries} de ${delays.length})…`)
        retryTimer = setTimeout(run, wait)
      } else {
        setState(info.state)
        setMessage(info.message)
      }
    }

    async function run() {
      if (cancelled) return
      const slot = acquireStream()
      if (!slot) return fail({ state: 'limit', retry: false, message: 'Ya hay 12 videos abiertos. Cierra alguno para ver este.' })
      release = slot
      setState('loading')
      try {
        const src = await opts.current.source(format, ac.signal)
        const el = mediaRef.current
        if (cancelled) return
        if (!el) throw new Error('sin elemento')
        engine = await createEngine(
          src.type,
          el,
          src.url,
          {
            onPlaying: () => {
              if (cancelled) return
              tries = 0
              setAttempt(0)
              setState('playing')
              setMessage('')
              last.current = Date.now()
              armIdle()
            },
            onFatal: () => {
              if (!cancelled) fail({ state: 'unavailable', retry: true, message: 'Se perdió la conexión con el video.' })
            },
          },
          { hasVideo: opts.current.hasVideo },
        )
        if (cancelled) teardown()
      } catch (e) {
        if (cancelled || ac.signal.aborted) return
        fail(errorToState(e))
      }
    }

    void run()
    return () => {
      cancelled = true
      ac.abort()
      clearTimeout(retryTimer)
      teardown()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [o.enabled, nonce, ...o.deps])

  return {
    state,
    message,
    attempt,
    /** Marca actividad del usuario (reinicia el reloj de inactividad). */
    touch: () => {
      last.current = Date.now()
    },
    /** Vuelve a intentar tras un error. */
    retry: () => setNonce((n) => n + 1),
  }
}
