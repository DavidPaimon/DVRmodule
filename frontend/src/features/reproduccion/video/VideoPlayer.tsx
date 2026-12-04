import { useEffect, useRef, useState } from 'react'
import { AlertCircle } from 'lucide-react'
import { Button } from '../../../shared/ui/Button'
import { Spinner } from '../../../shared/ui/Spinner'
import { mediaUrl } from '../../../shared/api/mediaUrl'
import { durationSec, type MediaFile } from './files'

export interface PlaybackTarget {
  file: MediaFile
  /** Canal a reproducir (el archivo puede tener varios). */
  channel: number
  /** Segundos desde el inicio del archivo. */
  startSec: number
}

/** URL de reproducción por el proxy de medios (FLV con Range; sin jsession). */
export function playbackUrl(t: PlaybackTarget): string {
  const f = t.file
  return mediaUrl('playback', {
    devIdno: f.devIdno, file: f.file, loc: f.loc, svr: f.svr, chn: f.chn,
    beg: f.beg, end: f.end, playBeg: Math.max(0, Math.round(t.startSec * 1000)), playEnd: Math.round(durationSec(f) * 1000),
    playChn: String(t.channel), iframe: 0,
  })
}

interface MpegtsPlayer {
  attachMediaElement(el: HTMLMediaElement): void
  load(): void
  play(): Promise<void> | void
  destroy(): void
  on(ev: string, cb: (...a: unknown[]) => void): void
  unload(): void
  pause?(): void
  detachMediaElement(): void
}

export interface VideoPlayerProps {
  target: PlaybackTarget | null
  /** Segundos desde el inicio del archivo, aprox. cada segundo mientras reproduce. */
  onTime?: (sec: number, file: MediaFile) => void
  title: string
}

/** Reproductor de grabaciones (mpegts.js, no en vivo). Se destruye al cambiar de archivo y al salir de la vista. */
export function VideoPlayer({ target, onTime, title }: VideoPlayerProps) {
  const video = useRef<HTMLVideoElement>(null)
  const [state, setState] = useState<'idle' | 'loading' | 'playing' | 'error'>('idle')
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const onTimeRef = useRef(onTime)
  onTimeRef.current = onTime
  const key = target ? `${target.file.key}|${target.channel}|${target.startSec}` : ''

  useEffect(() => {
    const el = video.current
    if (!el || !target) {
      setState('idle')
      return
    }
    let player: MpegtsPlayer | null = null
    let cancelled = false
    setState('loading')
    setError('')
    const url = playbackUrl(target)
    void import('mpegts.js')
      .then((mod) => {
        if (cancelled) return
        const m = (mod.default ?? mod) as unknown as {
          isSupported(): boolean
          createPlayer(c: unknown, o?: unknown): MpegtsPlayer
          Events: { ERROR: string }
        }
        if (!m.isSupported()) {
          setState('error')
          setError('Este navegador no puede reproducir este formato de video. Prueba con Chrome, Edge o Firefox actualizados, o descarga el archivo.')
          return
        }
        player = m.createPlayer({ type: 'flv', isLive: false, url, hasAudio: true }, { enableWorker: true, lazyLoad: true })
        player.on(m.Events.ERROR, (...a: unknown[]) => {
          if (cancelled) return
          setState('error')
          setError(`No se pudo reproducir el video${typeof a[1] === 'string' ? ` (${a[1]})` : ''}. El equipo puede estar fuera de línea o el archivo ya no existe.`)
        })
        player.attachMediaElement(el)
        player.load()
        void Promise.resolve(player.play()).catch(() => undefined)
      })
      .catch(() => {
        if (!cancelled) {
          setState('error')
          setError('No se pudo cargar el reproductor.')
        }
      })
    return () => {
      cancelled = true
      try {
        player?.pause?.()
        player?.unload()
        player?.detachMediaElement()
        player?.destroy()
      } catch {
        // Ya liberado.
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt])

  return (
    <div className="relative aspect-video w-full overflow-hidden rounded bg-black">
      <video
        ref={video}
        controls
        playsInline
        aria-label={title}
        className="h-full w-full"
        onPlaying={() => setState('playing')}
        onTimeUpdate={(e) => target && onTimeRef.current?.(target.startSec + e.currentTarget.currentTime, target.file)}
      />
      {state === 'idle' && <p className="absolute inset-0 flex items-center justify-center p-4 text-center text-sm text-white/80">Elige una grabación de la lista o de la línea de tiempo para verla aquí.</p>}
      {state === 'loading' && <div className="absolute inset-0 flex items-center justify-center bg-black/40 text-white"><Spinner label="Cargando video" className="h-8 w-8" /></div>}
      {state === 'error' && (
        <div role="alert" className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/80 p-4 text-center text-sm text-white">
          <AlertCircle aria-hidden className="h-8 w-8" />
          <p className="max-w-md">{error}</p>
          <Button variant="secondary" onClick={() => setAttempt((a) => a + 1)}>Reintentar</Button>
        </div>
      )}
    </div>
  )
}
