import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Eye, Play, Square, X, ExternalLink } from 'lucide-react'
import { Button } from '../../../shared/ui/Button'
import { EmptyState } from '../../../shared/ui/EmptyState'
import { ErrorState } from '../../../shared/ui/ErrorState'
import { IconButton } from '../../../shared/ui/IconButton'
import { PageHeader } from '../../../shared/ui/PageHeader'
import { Skeleton } from '../../../shared/ui/Skeleton'
import { toast } from '../../../shared/ui/toastStore'
import { ApiError } from '../../../shared/api/ApiError'
import { useMonitorVehicles } from '../../monitoreo/data/useMonitorVehicles'
import { VehicleTreeSelect } from '../../monitoreo/fleet/VehicleTreeSelect'
import { displayName } from '../../monitoreo/data/normalize'
import type { Vehicle } from '../../monitoreo/types'
import { TrackMap, type TrackMapHandle } from '../map/TrackMap'
import { fetchVehicleTrack } from './api'
import { CONCURRENCY, MAX_VEHICLES, decimate, defaultRange, distanceBands, runPool, toServerTime, trackDistanceKm, validateQuery, type TrackPoint } from './multiTrack'

type Status = 'queued' | 'loading' | 'done' | 'error' | 'stopped'
interface Item {
  status: Status
  points: TrackPoint[]
  km: number
  truncated: boolean
  error?: string
}

const PREF = 'dvr.multitrack.range'
const readRange = () => {
  try {
    const r = JSON.parse(localStorage.getItem(PREF) ?? 'null') as { start?: string; end?: string } | null
    if (r?.start && r?.end) return { start: r.start, end: r.end }
  } catch { /* sin preferencias */ }
  return defaultRange()
}

const sizeClass = (n: number) => (n <= 1 ? 'md:grid-cols-1' : n === 2 ? 'md:grid-cols-2' : n === 3 ? 'md:grid-cols-3' : 'md:grid-cols-4')

function TrackWindow({ vehicle, item, onClose, onOpenPlayback }: { vehicle: Vehicle; item: Item; onClose: () => void; onOpenPlayback: () => void }) {
  const ref = useRef<TrackMapHandle>(null)
  const drawn = useMemo(() => decimate(item.points).map((p) => [p.lat, p.lng] as [number, number]), [item.points])
  const lines = useMemo(() => [{ id: String(vehicle.id), points: drawn }], [drawn, vehicle.id])
  const endpoints = useMemo(() => ({ start: drawn[0] ?? null, end: drawn.length > 1 ? drawn[drawn.length - 1]! : null }), [drawn])
  useEffect(() => {
    if (item.status === 'done') ref.current?.fitAll()
  }, [item.status])
  const name = displayName(vehicle)
  const statusText = { queued: 'En cola', loading: 'Consultando…', done: `${item.km.toLocaleString('es-CO', { maximumFractionDigits: 1 })} km`, error: 'Falló la consulta', stopped: 'Detenida' }[item.status]
  return (
    <section aria-label={`Recorrido de ${name}`} className="flex h-72 min-h-0 flex-col overflow-hidden rounded-lg border border-line bg-surface md:h-full">
      <div className="flex items-center gap-1 border-b border-line px-2 py-1">
        <h2 className="min-w-0 flex-1 truncate text-sm font-medium">{name} <span className="font-normal text-muted">· {statusText}</span></h2>
        <IconButton label={`Ver ${name} en Reproducción`} icon={<ExternalLink className="h-4 w-4" />} onClick={onOpenPlayback} />
        <IconButton label="Mejor vista" icon={<Eye className="h-4 w-4" />} onClick={() => ref.current?.fitAll()} />
        <IconButton label={`Quitar ${name}`} icon={<X className="h-4 w-4" />} onClick={onClose} />
      </div>
      <div className="relative min-h-0 flex-1">
        <TrackMap ref={ref} lines={lines} endpoints={endpoints} label={`Mapa del recorrido de ${name}`} />
        {(item.status === 'error' || (item.status === 'done' && item.points.length === 0) || item.truncated) && (
          <p role="status" className="absolute inset-x-2 bottom-2 z-[500] rounded bg-surface px-2 py-1 text-xs shadow-pop">
            {item.status === 'error' ? item.error : item.points.length === 0 ? 'Sin puntos con GPS válido en el rango.' : 'Recorrido muy largo: se muestra solo la primera parte.'}
          </p>
        )}
        {(item.status === 'queued' || item.status === 'loading') && (
          <div className="absolute inset-0 z-[500] flex items-center justify-center bg-surface/70 text-sm" role="status">{item.status === 'queued' ? 'En cola…' : 'Consultando recorrido…'}</div>
        )}
      </div>
    </section>
  )
}

export default function MultiTrackPage() {
  const { vehicles, isLoading, isError, error, refetchFleet } = useMonitorVehicles({ poll: false, fleet: { refresh: false } })
  const navigate = useNavigate()
  const [ids, setIds] = useState<number[]>([])
  const [range, setRange] = useState(readRange)
  const [items, setItems] = useState<Record<number, Item>>({})
  const [running, setRunning] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [bandSel, setBandSel] = useState<string[]>([])
  const abortRef = useRef<AbortController | null>(null)
  const byId = useMemo(() => new Map(vehicles.map((v) => [v.id, v])), [vehicles])

  useEffect(() => () => abortRef.current?.abort(), [])
  useEffect(() => {
    try { localStorage.setItem(PREF, JSON.stringify(range)) } catch { /* sin almacenamiento */ }
  }, [range])

  const patch = useCallback((id: number, p: Partial<Item>) => setItems((m) => ({ ...m, [id]: { status: 'queued', points: [], km: 0, truncated: false, ...m[id], ...p } })), [])

  const onPick = (picked: number[]) => {
    if (picked.length > MAX_VEHICLES) toast.info(`Se tomaron los primeros ${MAX_VEHICLES} vehículos (máximo permitido).`)
    setIds(picked.slice(0, MAX_VEHICLES))
    setFormError(null)
  }

  const run = async () => {
    const problem = validateQuery(ids.length, range.start, range.end)
    setFormError(problem)
    if (problem || running) return
    const begin = toServerTime(new Date(range.start))
    const end = toServerTime(new Date(range.end))
    const ctl = new AbortController()
    abortRef.current = ctl
    setRunning(true)
    setBandSel([])
    setItems(Object.fromEntries(ids.map((id) => [id, { status: 'queued' as Status, points: [], km: 0, truncated: false }])))
    await runPool(ids, CONCURRENCY, async (id) => {
      const v = byId.get(id)
      if (!v) return patch(id, { status: 'error', error: 'El vehículo ya no está disponible.' })
      if (ctl.signal.aborted) return
      patch(id, { status: 'loading' })
      try {
        const r = await fetchVehicleTrack(v, begin, end, ctl.signal)
        patch(id, { status: 'done', points: r.points, km: trackDistanceKm(r.points), truncated: r.truncated })
      } catch (e) {
        if (ctl.signal.aborted) return patch(id, { status: 'stopped' })
        patch(id, { status: 'error', error: e instanceof ApiError ? e.message : e instanceof Error ? e.message : 'No se pudo consultar el recorrido.' })
      }
    }, ctl.signal)
    setItems((m) => Object.fromEntries(Object.entries(m).map(([k, it]) => [k, it.status === 'queued' || it.status === 'loading' ? { ...it, status: 'stopped' as Status } : it])))
    setRunning(false)
  }
  const stop = () => abortRef.current?.abort()

  const shownIds = ids.filter((id) => items[id])
  const done = shownIds.filter((id) => ['done', 'error', 'stopped'].includes(items[id]!.status)).length
  const bands = useMemo(() => distanceBands(shownIds.map((id) => items[id]!).filter((i) => i.status === 'done').map((i) => i.km)), [shownIds, items])
  const visibleIds = bandSel.length === 0 ? shownIds : shownIds.filter((id) => {
    const it = items[id]!
    return it.status !== 'done' || bands.some((b) => bandSel.includes(b.id) && it.km >= b.min && it.km < b.max)
  })

  if (isLoading) return <div><PageHeader title="Multi-seguimiento" /><Skeleton className="h-64 w-full" /></div>
  if (isError) return <ErrorState title="No se pudo cargar la flota" message={error instanceof Error ? error.message : 'Intenta de nuevo.'} onRetry={refetchFleet} />
  if (vehicles.length === 0) return <EmptyState title="Sin vehículos" description="Tu cuenta no tiene vehículos asignados." />

  return (
    <div className="flex flex-col gap-3">
      <PageHeader title="Multi-seguimiento" description={`Recorridos de hasta ${MAX_VEHICLES} vehículos a la vez, en un rango de máximo 7 días.`} />
      <form className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.2fr_auto]" onSubmit={(e) => { e.preventDefault(); void run() }} aria-label="Consulta de recorridos">
        <label className="flex flex-col gap-1.5 text-sm font-medium">Desde
          <input type="datetime-local" className="min-h-touch rounded border border-line bg-surface px-3 text-base font-normal" value={range.start} onChange={(e) => setRange((r) => ({ ...r, start: e.target.value }))} />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">Hasta
          <input type="datetime-local" className="min-h-touch rounded border border-line bg-surface px-3 text-base font-normal" value={range.end} onChange={(e) => setRange((r) => ({ ...r, end: e.target.value }))} />
        </label>
        <VehicleTreeSelect label="Vehículos" title="Vehículos a consultar" value={ids} onChange={onPick} placeholder="Elegir vehículos" />
        <div className="flex gap-2">
          <Button type="submit" loading={running}><Play className="h-5 w-5" aria-hidden />{running ? `Consultando ${done}/${shownIds.length}` : 'Consultar recorridos'}</Button>
          {running && <Button variant="secondary" onClick={stop}><Square className="h-5 w-5" aria-hidden />Parar</Button>}
        </div>
      </form>
      {formError && <p role="alert" className="text-sm text-danger">{formError}</p>}

      {bands.length > 0 && (
        <fieldset className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <legend className="mb-1 text-sm font-medium">Filtrar por distancia recorrida (km)</legend>
          {bands.map((b) => (
            <label key={b.id} className="flex min-h-touch items-center gap-2 text-sm">
              <input type="checkbox" className="h-5 w-5 accent-[rgb(var(--accent))]" checked={bandSel.includes(b.id)} onChange={(e) => setBandSel((s) => (e.target.checked ? [...s, b.id] : s.filter((x) => x !== b.id)))} />
              {b.label} ({b.count})
            </label>
          ))}
          {bandSel.length > 0 && <button className="min-h-touch text-sm underline" type="button" onClick={() => setBandSel([])}>Mostrar todos</button>}
        </fieldset>
      )}

      {shownIds.length === 0 ? (
        <EmptyState title="Elige vehículos y consulta" description="Los recorridos aparecen aquí, uno por ventana, con el inicio y el fin marcados." />
      ) : (
        <div className={`grid grid-cols-1 gap-2 md:h-[calc(100dvh-20rem)] md:min-h-[420px] ${sizeClass(visibleIds.length)} ${visibleIds.length > 4 ? 'md:auto-rows-[minmax(16rem,calc(50%-4px))] md:overflow-y-auto' : ''}`}>
          {visibleIds.map((id) => {
            const v = byId.get(id)
            return v ? (
              <TrackWindow
                key={id}
                vehicle={v}
                item={items[id]!}
                onClose={() => { setIds((s) => s.filter((x) => x !== id)); setItems((m) => Object.fromEntries(Object.entries(m).filter(([k]) => Number(k) !== id))) }}
                onOpenPlayback={() => navigate(`/s/reproduccion/playback?vehicle=${v.id}&begin=${encodeURIComponent(toServerTime(new Date(range.start)))}&end=${encodeURIComponent(toServerTime(new Date(range.end)))}`)}
              />
            ) : null
          })}
        </div>
      )}
    </div>
  )
}
