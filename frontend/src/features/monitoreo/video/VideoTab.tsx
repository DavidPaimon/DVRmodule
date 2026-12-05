import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Maximize2, Play, RefreshCw, Settings2, Square, VideoOff } from 'lucide-react'
import { Button } from '../../../shared/ui/Button'
import { EmptyState } from '../../../shared/ui/EmptyState'
import { cn } from '../../../shared/lib/cn'
import type { MonitorVehicle } from '../types'
import { ListenControl, IntercomControl } from './components/AudioControls'
import { MediaFiles } from './components/MediaFiles'
import { MediaReport } from './components/MediaReport'
import { PollDialog } from './components/PollDialog'
import { VideoSettingsDialog } from './components/VideoSettingsDialog'
import { parseChnMap, resolveChannel } from './chnParse'
import { useVideoPrefs } from './prefs'
import { PtzPanel } from './components/PtzPanel'
import { channelCount, channelLabel, videoDevice } from './components/devices'
import { LivePlayerCell } from './player/LivePlayerCell'
import { MAX_STREAMS, useActiveStreams } from './player/streamBudget'
import type { StreamState } from './player/useStream'
import { PRIV, useCan } from './privileges'
import { LAYOUTS, type Layout } from './constants'

const COLS: Record<Layout, string> = { 1: 'grid-cols-1', 4: 'grid-cols-1 min-[480px]:grid-cols-2', 9: 'grid-cols-2 min-[640px]:grid-cols-3', 16: 'grid-cols-2 min-[640px]:grid-cols-4' }
const KEY = 'monitoreo.video.layout'

function savedLayout(): Layout {
  try {
    const v = Number(localStorage.getItem(KEY))
    return (LAYOUTS as readonly number[]).includes(v) ? (v as Layout) : 4
  } catch {
    return 4
  }
}

/** Pestaña «Video» del detalle del vehículo: rejilla multicanal 1/4/9/16, calidad, escucha, cámara y archivos. */
export function VideoTab({ vehicle }: { vehicle: MonitorVehicle }) {
  const can = useCan(PRIV.video)
  const canPtz = useCan(PRIV.ptz)
  const dev = videoDevice(vehicle)
  const total = channelCount(vehicle)
  const [layout, setLayout] = useState<Layout>(savedLayout)
  const [page, setPage] = useState(0)
  const prefs = useVideoPrefs((st) => st.prefs)
  const [stream, setStream] = useState<0 | 1>(prefs.stream)
  const [poll, setPoll] = useState(false)
  const [settings, setSettings] = useState(false)
  const chnMap = useMemo(() => parseChnMap((vehicle as { remark?: string }).remark), [vehicle])
  const [running, setRunning] = useState<ReadonlySet<number>>(new Set())
  const [states, setStates] = useState<Record<number, StreamState>>({})
  const [focus, setFocus] = useState(0)
  const gridRef = useRef<HTMLDivElement>(null)
  const used = useActiveStreams()

  // al cambiar de vehículo se cierra todo (los reproductores se destruyen al desmontar cada celda)
  useEffect(() => {
    setRunning(new Set())
    setPage(0)
    setFocus(0)
    setStates({})
  }, [vehicle.id])

  const pages = Math.max(1, Math.ceil(total / layout))
  const safePage = Math.min(page, pages - 1)
  const visible = useMemo(() => Array.from({ length: Math.min(layout, Math.max(0, total - safePage * layout)) }, (_, i) => safePage * layout + i), [layout, safePage, total])

  const changeLayout = (l: Layout) => {
    setLayout(l)
    setPage(0)
    setRunning(new Set())
    try {
      localStorage.setItem(KEY, String(l))
    } catch {
      /* sin almacenamiento */
    }
  }
  const setActive = (ch: number, on: boolean) =>
    setRunning((cur) => {
      const n = new Set(cur)
      if (on) n.add(ch)
      else n.delete(ch)
      return n
    })

  if (!can) return <EmptyState icon={<VideoOff className="h-8 w-8" />} title="Sin permiso de video" description="Tu rol no incluye la vista de video en vivo. Pídelo a un administrador." />
  if (!dev || total === 0) return <EmptyState icon={<VideoOff className="h-8 w-8" />} title="Sin cámaras" description="Este vehículo no tiene un equipo de video con canales configurados." />

  const fullscreen = () => {
    const el = gridRef.current
    if (!el) return
    if (document.fullscreenElement) void document.exitFullscreen()
    else {
      if (prefs.mainStreamOnBigScreen) setStream(0)
      void el.requestFullscreen?.()
    }
  }
  const online = vehicle.live.online
  const focusPlaying = states[focus] === 'playing'

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-2">
        <div role="radiogroup" aria-label="Ventanas por pantalla" className="flex overflow-hidden rounded border border-line">
          {LAYOUTS.map((l) => (
            <button key={l} type="button" role="radio" aria-checked={layout === l} onClick={() => changeLayout(l)} className={cn('min-h-touch min-w-11 px-3 text-sm', layout === l ? 'bg-accent text-accent-fg' : 'bg-surface hover:bg-subtle')}>
              {l}
            </button>
          ))}
        </div>
        <div role="radiogroup" aria-label="Calidad" className="flex overflow-hidden rounded border border-line">
          {([[1, 'Secundaria (ahorra datos)'], [0, 'Principal (más nitidez)']] as const).map(([v, label]) => (
            <button key={v} type="button" role="radio" aria-checked={stream === v} onClick={() => setStream(v)} className={cn('min-h-touch px-3 text-sm', stream === v ? 'bg-accent text-accent-fg' : 'bg-surface hover:bg-subtle')}>
              {label}
            </button>
          ))}
        </div>
        <Button variant="secondary" onClick={() => setRunning(new Set(visible))}><Play aria-hidden className="h-4 w-4" /> Ver todos</Button>
        <Button variant="secondary" onClick={() => setRunning(new Set())} disabled={running.size === 0}><Square aria-hidden className="h-4 w-4" /> Detener todos</Button>
        <Button variant="secondary" onClick={fullscreen}><Maximize2 aria-hidden className="h-4 w-4" /> Pantalla completa</Button>
        <Button variant="secondary" onClick={() => setPoll(true)}><RefreshCw aria-hidden className="h-4 w-4" /> Encuesta de video</Button>
        <Button variant="secondary" onClick={() => setSettings(true)}><Settings2 aria-hidden className="h-4 w-4" /> Parámetros de video</Button>
      </div>
      <p className="text-sm text-muted" role="status">
        Videos abiertos: {used} de {MAX_STREAMS}. {prefs.videoMin > 0 ? `Se cierran solos tras ${prefs.videoMin} minutos sin actividad.` : 'No se cierran solos.'}
        {!online && ' El equipo figura fuera de línea; puedes intentar abrirlo de todos modos.'}
        {online && vehicle.live.acc === false && prefs.accOffTip && ' El ACC está apagado: es posible que el equipo no entregue video.'}
      </p>

      <div ref={gridRef} className={cn('grid gap-2 bg-surface', COLS[layout])}>
        {visible.map((ch) => {
          const target = resolveChannel(chnMap, dev.id, ch)
          return (
          <LivePlayerCell
            key={`${target.devIdno}-${ch}`}
            devIdno={target.devIdno}
            channel={target.chn}
            title={channelLabel(vehicle, ch)}
            stream={stream}
            online={online}
            active={running.has(ch)}
            onActiveChange={(on) => setActive(ch, on)}
            onStateChange={(s) => setStates((cur) => (cur[ch] === s ? cur : { ...cur, [ch]: s }))}
            focused={focus === ch}
            onFocus={() => setFocus(ch)}
            autoCloseMin={prefs.videoMin}
          />
          )
        })}
      </div>

      {pages > 1 && (
        <nav aria-label="Páginas de canales" className="flex items-center justify-center gap-2">
          <Button variant="secondary" onClick={() => setPage(safePage - 1)} disabled={safePage === 0} aria-label="Canales anteriores"><ChevronLeft aria-hidden className="h-4 w-4" /></Button>
          <span className="text-sm">Canales {visible[0]! + 1} a {visible[visible.length - 1]! + 1} de {total}</span>
          <Button variant="secondary" onClick={() => setPage(safePage + 1)} disabled={safePage >= pages - 1} aria-label="Canales siguientes"><ChevronRight aria-hidden className="h-4 w-4" /></Button>
        </nav>
      )}

      <div className="flex flex-col gap-2 border-t border-line pt-4">
        <h3 className="text-sm font-semibold">Audio</h3>
        <ListenControl vehicle={vehicle} autoCloseMin={prefs.speakMin} />
        <IntercomControl />
      </div>

      {canPtz && (
        <div className="flex flex-col gap-2 border-t border-line pt-4">
          <h3 className="text-sm font-semibold">Cámara del canal seleccionado: {channelLabel(vehicle, focus)}</h3>
          <PtzPanel vehicle={vehicle} devIdno={dev.id} channel={focus} channelLabel={channelLabel(vehicle, focus)} playing={focusPlaying} />
        </div>
      )}

      <div className="border-t border-line pt-4">
        <MediaFiles vehicle={vehicle} />
      </div>
      <div className="border-t border-line pt-4">
        <MediaReport vehicle={vehicle} />
      </div>
      {poll && <PollDialog open onClose={() => setPoll(false)} initialIds={[vehicle.id]} />}
      {settings && <VideoSettingsDialog open onClose={() => setSettings(false)} />}
    </div>
  )
}
