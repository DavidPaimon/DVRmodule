import { useEffect, useRef } from 'react'
import { AlertCircle, Maximize2, Play, RotateCw, Square, WifiOff } from 'lucide-react'
import { Button } from '../../../../shared/ui/Button'
import { IconButton } from '../../../../shared/ui/IconButton'
import { Spinner } from '../../../../shared/ui/Spinner'
import { cn } from '../../../../shared/lib/cn'
import { openLive } from '../api/media'
import { useStream, type StreamState } from './useStream'

export interface LivePlayerCellProps {
  devIdno: string
  channel: number
  title: string
  /** 0 principal, 1 secundario. */
  stream: 0 | 1
  /** Estado en línea conocido del vehículo. */
  online: boolean
  active: boolean
  onActiveChange: (active: boolean) => void
  onStateChange?: (state: StreamState) => void
  focused?: boolean
  onFocus?: () => void
  /** Minutos sin actividad antes de cerrar (0 = no cerrar). Por defecto 5. */
  autoCloseMin?: number
  retryDelaysMs?: number[]
}

/** Una ventana de video en vivo. El `<video>` queda siempre montado; el reproductor se destruye al detener o salir. */
export function LivePlayerCell({ devIdno, channel, title, stream, online, active, onActiveChange, onStateChange, focused, onFocus, autoCloseMin = 5, retryDelaysMs }: LivePlayerCellProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  const s = useStream(videoRef, {
    enabled: active,
    deps: [devIdno, channel, stream],
    source: (format, signal) => openLive({ devIdno, channel, stream, format, signal }),
    autoCloseMs: autoCloseMin * 60_000,
    retryDelaysMs,
    onAutoClose: () => onActiveChange(false),
  })
  useEffect(() => onStateChange?.(s.state), [s.state]) // eslint-disable-line react-hooks/exhaustive-deps

  const fullscreen = () => {
    const el = boxRef.current
    if (!el) return
    if (document.fullscreenElement) void document.exitFullscreen()
    else void el.requestFullscreen?.()
  }

  const showOffline = !active && !online
  const status: Record<StreamState, string> = {
    idle: online ? 'Detenido' : 'Equipo fuera de línea',
    loading: s.message || 'Conectando…',
    playing: 'En vivo',
    offline: s.message,
    unavailable: s.message,
    limit: s.message,
    closed: s.message,
    error: s.message,
  }

  return (
    <div
      ref={boxRef}
      data-testid={`cell-${channel}`}
      onPointerDown={() => {
        s.touch()
        onFocus?.()
      }}
      onKeyDown={s.touch}
      className={cn('relative flex aspect-video flex-col overflow-hidden rounded border bg-black text-white', focused ? 'border-accent ring-2 ring-accent' : 'border-line')}
    >
      <video ref={videoRef} muted playsInline className={cn('h-full w-full object-contain', s.state === 'playing' ? '' : 'invisible')} aria-label={title} />

      {s.state !== 'playing' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-3 text-center text-sm">
          {s.state === 'loading' && <Spinner label="" className="h-6 w-6" />}
          {(s.state === 'offline' || showOffline) && <WifiOff aria-hidden className="h-6 w-6" />}
          {['unavailable', 'limit', 'error'].includes(s.state) && <AlertCircle aria-hidden className="h-6 w-6" />}
          <p role="status">{status[s.state]}</p>
          {!active && (
            <Button className="bg-white text-black hover:opacity-90" onClick={() => onActiveChange(true)} aria-label={`Ver ${title}`}>
              <Play aria-hidden className="h-4 w-4" /> {online ? 'Ver' : 'Intentar de todos modos'}
            </Button>
          )}
          {active && ['offline', 'unavailable', 'error'].includes(s.state) && (
            <Button className="bg-white text-black hover:opacity-90" onClick={s.retry}>
              <RotateCw aria-hidden className="h-4 w-4" /> Reintentar
            </Button>
          )}
          {active && s.state !== 'idle' && s.state !== 'loading' && (
            <Button variant="secondary" className="text-black" onClick={() => onActiveChange(false)}>
              Cerrar ventana
            </Button>
          )}
        </div>
      )}

      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between gap-2 bg-gradient-to-b from-black/70 to-transparent px-2 py-1 text-xs">
        <span className="truncate">{title}</span>
        <span>{s.state === 'playing' ? status.playing : ''}</span>
      </div>
      {s.state === 'playing' && (
        <div className="absolute inset-x-0 bottom-0 flex justify-end gap-1 bg-gradient-to-t from-black/70 to-transparent p-1 text-white">
          <IconButton label={`Pantalla completa ${title}`} className="text-white hover:bg-white/20" icon={<Maximize2 className="h-5 w-5" />} onClick={fullscreen} />
          <IconButton label={`Detener ${title}`} className="text-white hover:bg-white/20" icon={<Square className="h-5 w-5" />} onClick={() => onActiveChange(false)} />
        </div>
      )}
    </div>
  )
}
