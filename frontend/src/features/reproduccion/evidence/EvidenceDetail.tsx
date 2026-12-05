import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight, Download, ExternalLink, Images, Video } from 'lucide-react'
import { Button } from '../../../shared/ui/Button'
import { ErrorState } from '../../../shared/ui/ErrorState'
import { Skeleton } from '../../../shared/ui/Skeleton'
import { toast } from '../../../shared/ui/toastStore'
import { friendlyError } from '../api/errors'
import { formatServer, parseServerDate } from '../lib/dates'
import { safeFileName, saveBlob } from '../lib/download'
import { AlarmTrackButton } from '../track/AlarmTrack'
import { DriverIdentification } from './DriverIdentification'
import { AlarmHandleDialog } from './AlarmHandle'
import { TicketButton } from './Ticket'
import { StatusData } from './StatusData'
import { exportEvidenceZip, fetchEvidence, type EvidenceItem, type EvidenceMedia } from './api'

export interface EvidenceRef {
  guid: string
  alarmType: string
  time: string
  item?: EvidenceItem | null
}

/** Reintento mientras el servidor sube medios (indexHandle.js: cada 8 s, durante 60 s desde que se abrió). */
export const RETRY_EVERY_MS = 8000
export const RETRY_WINDOW_MS = 60000
export const mediaPending = (d: { expectedMedia: number; receivedMedia: number } | undefined, openedAt: number, now = Date.now()): boolean =>
  !!d && d.expectedMedia > d.receivedMedia && now - openedAt < RETRY_WINDOW_MS

export function EvidenceDetail({ ev, isDriver }: { ev: EvidenceRef; isDriver: boolean }) {
  const [openedAt] = useState(() => Date.now())
  const q = useQuery({ queryKey: ['reproduccion', 'evidence', ev.guid, ev.alarmType, ev.time], queryFn: ({ signal }) => fetchEvidence({ ...ev, devIdno: ev.item?.devIdno }, signal), retry: false, refetchInterval: (query) => (mediaPending(query.state.data, openedAt) ? RETRY_EVERY_MS : false), refetchIntervalInBackground: false })
  const zip = useMutation({
    mutationFn: () => exportEvidenceZip(ev),
    onSuccess: (blob) => {
      saveBlob(blob, safeFileName(`evidencia-${q.data?.plate || ev.guid}.zip`))
      toast.success('Se descargó el paquete de la evidencia (ZIP).')
    },
    onError: (e) => toast.error(`No se pudo descargar la evidencia. ${friendlyError(e)}`),
  })
  const [media, setMedia] = useState<'video' | 'image'>('video')
  const d = q.data
  const [handleOpen, setHandleOpen] = useState(false)
  useEffect(() => {
    if (d && d.videos.length === 0 && d.images.length > 0) setMedia('image')
  }, [d])

  if (q.isLoading) return <div role="status" aria-label="Cargando evidencia" className="flex flex-col gap-3"><Skeleton className="h-6 w-48" /><Skeleton className="aspect-video w-full" /></div>
  if (q.isError || !d) return <ErrorState title="No se pudo cargar la evidencia" message={friendlyError(q.error, 'La evidencia no está disponible.')} onRetry={() => void q.refetch()} />
  const mapHref = d.lat !== null && d.lng !== null ? `https://www.openstreetmap.org/?mlat=${d.lat}&mlon=${d.lng}#map=17/${d.lat}/${d.lng}` : null
  return (
    <div className="flex flex-col gap-4">
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
        <dt className="text-muted">Vehículo</dt><dd className="font-medium">{d.plate || '-'}</dd>
        <dt className="text-muted">Alarma</dt><dd>{ev.item?.alarmTypeName || d.alarmType}</dd>
        <dt className="text-muted">Hora</dt><dd>{formatServer(d.time, true)}</dd>
        <dt className="text-muted">Velocidad</dt><dd>{d.speed !== null ? `${d.speed.toFixed(0)} km/h` : '-'}</dd>
        <dt className="text-muted">Empresa</dt><dd>{d.company || '-'}</dd>
        <dt className="text-muted">Dirección</dt><dd className="break-words">{d.address || '-'}</dd>
        <dt className="text-muted">Conductor</dt><dd>{d.driverName ? `${d.driverName}${d.driverContact ? ` · ${d.driverContact}` : ''}${d.driverLicense ? ` · Licencia ${d.driverLicense}` : ''}` : 'Sin identificar'}</dd>
      </dl>

      {isDriver && ev.item?.identification && <DriverIdentification item={ev.item} />}

      <div>
        <div role="tablist" aria-label="Medios de la evidencia" className="flex gap-1 border-b border-line">
          <button role="tab" aria-selected={media === 'video'} onClick={() => setMedia('video')} className={`min-h-touch px-4 text-sm font-medium border-b-2 ${media === 'video' ? 'border-accent' : 'border-transparent text-muted'}`}><Video aria-hidden className="mr-1.5 inline h-4 w-4" />Video ({d.videos.length})</button>
          <button role="tab" aria-selected={media === 'image'} onClick={() => setMedia('image')} className={`min-h-touch px-4 text-sm font-medium border-b-2 ${media === 'image' ? 'border-accent' : 'border-transparent text-muted'}`}><Images aria-hidden className="mr-1.5 inline h-4 w-4" />Imágenes ({d.images.length})</button>
        </div>
        <div className="pt-3">{media === 'video' ? <VideoViewer items={d.videos} /> : <ImageViewer items={d.images} />}</div>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => zip.mutate()} loading={zip.isPending}><Download aria-hidden className="h-4 w-4" />Descargar evidencia (ZIP)</Button>
        <Button variant="secondary" onClick={() => setHandleOpen(true)}>Tramitar alarma</Button>
        <TicketButton guid={ev.guid} alarmType={ev.alarmType} alarmTypeName={ev.item?.alarmTypeName || d.alarmType} time={ev.time} />
        {d.plate && <AlarmTrackButton plate={d.plate} devIdno={ev.item?.devIdno} time={ev.time} endTime={ev.item?.endTime} />}
        {mapHref && <a href={mapHref} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-touch items-center gap-2 rounded border border-line px-4 text-sm font-medium hover:bg-subtle"><ExternalLink aria-hidden className="h-4 w-4" />Ver ubicación en el mapa</a>}
      </div>
      <AlarmHandleDialog open={handleOpen} plate={d.plate} onClose={() => setHandleOpen(false)} onDone={() => void q.refetch()} target={{ guid: ev.guid, devIdno: ev.item?.devIdno ?? '', recId: d.recId, alarmType: ev.alarmType, desc: ev.item?.alarmTypeName || d.alarmType, timeMs: (parseServerDate(ev.time) ?? new Date()).getTime() }} />
      {mediaPending(d, openedAt) && <p role="status" className="text-xs text-muted">El equipo aún está subiendo medios ({d.receivedMedia} de {d.expectedMedia}). Se actualiza solo cada 8 segundos durante un minuto.</p>}
      {d.statusFile && <StatusData did={ev.item?.devIdno ?? ''} file={d.statusFile} />}
    </div>
  )
}

function ImageViewer({ items }: { items: EvidenceMedia[] }) {
  const [i, setI] = useState(0)
  const [failed, setFailed] = useState<Set<string>>(new Set())
  if (items.length === 0) return <p className="py-6 text-center text-sm text-muted">Esta alarma no tiene imágenes asociadas.</p>
  const cur = items[Math.min(i, items.length - 1)]!
  return (
    <div className="flex flex-col gap-2">
      <div className="relative flex aspect-video items-center justify-center overflow-hidden rounded bg-subtle">
        {failed.has(cur.url) ? <p role="alert" className="p-4 text-center text-sm">No se pudo cargar la imagen. Puede que ya no exista en el servidor.</p> : <img key={cur.url} src={cur.url} alt={cur.name} className="h-full w-full object-contain" onError={() => setFailed((s) => new Set(s).add(cur.url))} />}
      </div>
      {items.length > 1 && (
        <div className="flex items-center justify-between gap-2">
          <Button variant="secondary" onClick={() => setI((i - 1 + items.length) % items.length)} aria-label="Imagen anterior"><ChevronLeft aria-hidden className="h-4 w-4" />Anterior</Button>
          <span className="text-sm tabular-nums" aria-live="polite">{Math.min(i, items.length - 1) + 1} de {items.length}</span>
          <Button variant="secondary" onClick={() => setI((i + 1) % items.length)} aria-label="Imagen siguiente">Siguiente<ChevronRight aria-hidden className="h-4 w-4" /></Button>
        </div>
      )}
    </div>
  )
}

function VideoViewer({ items }: { items: EvidenceMedia[] }) {
  const [i, setI] = useState(0)
  const ref = useRef<HTMLVideoElement>(null)
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading')
  const cur = items[Math.min(i, Math.max(0, items.length - 1))]
  useEffect(() => {
    const el = ref.current
    if (!el || !cur) return
    let player: { destroy(): void; attachMediaElement(e: HTMLMediaElement): void; load(): void; play(): unknown } | null = null
    let dead = false
    setState('loading')
    void import('mpegts.js').then((mod) => {
      if (dead) return
      const m = (mod.default ?? mod) as unknown as { isSupported(): boolean; createPlayer(c: unknown): typeof player; Events: { ERROR: string } }
      if (!m.isSupported()) return setState('error')
      player = m.createPlayer({ type: 'flv', isLive: false, url: cur.url })
      ;(player as unknown as { on(e: string, f: () => void): void }).on(m.Events.ERROR, () => !dead && setState('error'))
      player!.attachMediaElement(el)
      player!.load()
      void Promise.resolve(player!.play()).catch(() => undefined)
    }).catch(() => !dead && setState('error'))
    return () => {
      dead = true
      try { player?.destroy() } catch { /* ya liberado */ }
    }
  }, [cur])
  if (items.length === 0) return <p className="py-6 text-center text-sm text-muted">Esta alarma no tiene video asociado, o el servidor aún no lo entrega.</p>
  return (
    <div className="flex flex-col gap-2">
      <div className="relative aspect-video overflow-hidden rounded bg-black">
        <video ref={ref} controls playsInline aria-label={cur?.name} className="h-full w-full" onPlaying={() => setState('ok')} />
        {state === 'error' && <p role="alert" className="absolute inset-0 flex items-center justify-center bg-black/80 p-4 text-center text-sm text-white">No se pudo reproducir este video.</p>}
      </div>
      {items.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {items.map((m, k) => <Button key={m.url} variant={k === i ? 'primary' : 'secondary'} onClick={() => setI(k)} aria-pressed={k === i}>Video {k + 1}</Button>)}
        </div>
      )}
    </div>
  )
}
