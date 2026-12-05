import { useEffect, useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronsLeft, ChevronsRight, Flag, Search, Settings2, TriangleAlert } from 'lucide-react'
import { cn } from '../../../shared/lib/cn'
import { Button } from '../../../shared/ui/Button'
import { Dialog } from '../../../shared/ui/Dialog'
import { EmptyState } from '../../../shared/ui/EmptyState'
import { ErrorState } from '../../../shared/ui/ErrorState'
import { Input } from '../../../shared/ui/Input'
import { Skeleton } from '../../../shared/ui/Skeleton'
import { formatDuration, formatLocal } from '../lib/dates'
import { useStored } from '../lib/useStored'
import { SAFETY_EXCLUDED_ALARMS, analyzeMileage, computeSummary, deriveStops } from './analysis'
import { PlayBar } from './PlayBar'
import { SearchForm, defaultTrackForm, type TrackFormValues } from './SearchForm'
import { TrackMap, type FocusMode } from './TrackMap'
import { TrackTabs } from './TrackTabs'
import { SettingsDialog } from './SettingsDialog'
import { ViolationDialog } from './ViolationDialog'
import { EMPTY_RANGE, lineOptions, markPoint, rangeError, type LineRange } from './lineRange'
import { DEFAULT_SETTINGS, loadSettings, saveSettings, type TrackSettings } from './trackSettings'
import type { TrackMode } from './types'
import { useTrackSearch } from './useTrackSearch'
import { usePlayer } from './usePlayer'

const f2 = (n: number) => n.toFixed(2).replace('.', ',')

/** Recorrido histórico (TrackManagement): consulta, mapa animado, tablas, filtros y exportación. */
export default function TrackView({ mode = 'normal' }: { mode?: TrackMode }) {
  const s = useTrackSearch()
  // Se recuerda solo lo no sensible (vehículo y opciones); el rango vuelve a «hoy» en cada visita.
  const [saved, saveForm] = useStored<Partial<TrackFormValues>>(`track.${mode}`, {}, (v): v is Partial<TrackFormValues> => !!v && typeof v === 'object')
  const [form, setForm] = useState<TrackFormValues>(() => ({ ...defaultTrackForm(), ...pickOptions(saved) }))
  const [formOpen, setFormOpen] = useState(true)
  const [focusMode, setFocusMode] = useStored<FocusMode>('track.focus', 'vehicle', (v): v is FocusMode => v === 'vehicle' || v === 'map')
  const [showStops, setShowStops] = useState(true)
  const [showAlarms, setShowAlarms] = useState(true)
  const [showDrift, setShowDrift] = useState(false)
  const [highlight, setHighlight] = useState<number | null>(null)
  const [summaryOpen, setSummaryOpen] = useState(false)
  const [mileageOpen, setMileageOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [violationOpen, setViolationOpen] = useState(false)
  const [range, setRange] = useState<LineRange>(EMPTY_RANGE)
  const qc = useQueryClient()
  const settingsQ = useQuery({ queryKey: ['reproduccion', 'trackSettings'], queryFn: ({ signal }) => loadSettings(signal), staleTime: Infinity, retry: false })
  const settings: TrackSettings = settingsQ.data ?? DEFAULT_SETTINGS

  const points = s.points
  const query = s.query
  const stops = useMemo(() => deriveStops(points, query?.parkTimeSec ?? 0), [points, query?.parkTimeSec])
  const summary = useMemo(() => computeSummary(points, stops), [points, stops])
  const searching = s.status === 'searching'
  const player = usePlayer(points.length, { autoPlayKey: query })

  // Reproducción automática al terminar la carga (si el usuario la pidió).
  const [autoDone, setAutoDone] = useState<unknown>(null)
  useEffect(() => {
    if (s.status === 'done' && form.autoPlay && points.length > 1 && autoDone !== query) {
      setAutoDone(query)
      player.play(1)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.status])

  const onSearch = (q: NonNullable<typeof query>) => {
    saveForm({ vehicleIds: form.vehicleIds, autoPlay: form.autoPlay, showInvalid: form.showInvalid, distanceKm: form.distanceKm, parkTime: form.parkTime })
    setFormOpen(false)
    setHighlight(null)
    setRange(EMPTY_RANGE)
    void s.search({ ...q, filterGps: mode === 'normal' ? settings.filterParam : undefined })
  }

  const safetyAlarms = useMemo(
    () => (mode === 'safety' ? points.filter((p) => p.alarmTypes.some((a) => !SAFETY_EXCLUDED_ALARMS.includes(a))) : []),
    [mode, points],
  )

  const hasData = points.length > 0
  const showResults = s.status !== 'idle'

  return (
    <div className={cn('grid gap-4', formOpen ? 'lg:grid-cols-[20rem_minmax(0,1fr)]' : '')}>
      <section aria-label="Consulta" className={cn('rounded border border-line bg-surface p-4', !formOpen && 'hidden')}>
        <SearchForm values={form} onChange={setForm} mode={mode} searching={searching} hasResults={showResults} onSearch={onSearch} onStop={s.stop} />
      </section>

      <div className="flex min-w-0 flex-col gap-4">
        {!formOpen && (
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" onClick={() => setFormOpen(true)}><ChevronsRight aria-hidden className="h-4 w-4" />Cambiar consulta</Button>
            {query && <p className="text-sm text-muted"><strong className="text-fg">{query.plate}</strong> · {formatLocal(query.begin)} a {formatLocal(query.end)}</p>}
          </div>
        )}
        {formOpen && showResults && (
          <div className="lg:hidden"><Button variant="secondary" onClick={() => setFormOpen(false)}><ChevronsLeft aria-hidden className="h-4 w-4" />Ocultar consulta</Button></div>
        )}

        {s.status === 'idle' && (
          <EmptyState icon={<Search className="h-8 w-8" />} title="Elige un vehículo y un rango" description={`Consulta el recorrido ${mode === 'safety' ? 'de seguridad activa ' : ''}de un vehículo y reprodúcelo sobre el mapa. Por defecto se consulta el día de hoy.`} />
        )}

        {s.status === 'error' && !hasData && <ErrorState title="No se pudo consultar el recorrido" message={s.error ?? ''} onRetry={query ? () => void s.search(query) : undefined} />}

        {showResults && query && !(s.status === 'error' && !hasData) && (
          <>
            {searching && (
              <div role="status" className="flex items-center gap-3 rounded border border-line p-3 text-sm">
                {hasData ? `Cargando recorrido: página ${s.page} de ${s.totalPages || '?'} (${points.length} puntos)` : <Skeleton className="h-4 w-48" />}
                <Button variant="secondary" onClick={s.stop}>Detener</Button>
              </div>
            )}
            {s.status === 'stopped' && <p role="status" className="rounded border border-line p-3 text-sm">Búsqueda detenida. Se muestran los {points.length} puntos cargados hasta ahora.</p>}
            {s.status === 'error' && hasData && <p role="alert" className="rounded border border-danger p-3 text-sm text-danger">La carga se interrumpió: {s.error} Se muestran los {points.length} puntos recibidos.</p>}
            {s.status === 'done' && !hasData && (
              <EmptyState title="Sin datos de recorrido" description="El vehículo no reportó posiciones en ese rango. Prueba otro día; el calendario marca los días con datos." />
            )}

            {(hasData || searching) && (
              <>
                {hasData && (
                  <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
                    <Stat label="Distancia" value={`${f2(summary.km)} km`} />
                    <Stat label="Duración" value={formatDuration(summary.durationSec)} />
                    <Stat label="Velocidad máxima" value={`${summary.maxSpeed.toFixed(0)} km/h`} />
                    <Stat label="Paradas" value={String(stops.length)} />
                    <Stat label="Tiempo detenido" value={formatDuration(summary.parkedSec)} />
                    <Stat label="Puntos con alarma" value={String(summary.alarmCount)} />
                  </dl>
                )}
                <div className="flex flex-wrap gap-2">
                  <Button variant="secondary" onClick={() => setSummaryOpen(true)} disabled={!hasData}>Resumen completo</Button>
                  <Button variant="secondary" onClick={() => setMileageOpen(true)} disabled={points.length < 2}>Analizar kilometraje</Button>
                  <Button variant="secondary" onClick={() => setSettingsOpen(true)}><Settings2 aria-hidden className="h-4 w-4" />Más ajustes</Button>
                  {mode === 'normal' && <Button variant="secondary" onClick={() => setViolationOpen(true)} disabled={!hasData}><TriangleAlert aria-hidden className="h-4 w-4" />Informe de infracción</Button>}
                  <label className="flex min-h-touch items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5 accent-[rgb(var(--accent))]" checked={showStops} onChange={(e) => setShowStops(e.target.checked)} />Paradas en el mapa</label>
                  <label className="flex min-h-touch items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5 accent-[rgb(var(--accent))]" checked={showAlarms} onChange={(e) => setShowAlarms(e.target.checked)} />Alarmas en el mapa</label>
                  <label className="flex min-h-touch items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5 accent-[rgb(var(--accent))]" checked={showDrift} onChange={(e) => setShowDrift(e.target.checked)} />Puntos con deriva</label>
                </div>

                <div className={cn('grid gap-4', mode === 'safety' && 'xl:grid-cols-[minmax(0,1fr)_18rem]')}>
                  <div className="overflow-hidden rounded border border-line">
                    <TrackMap points={points} stops={stops} index={player.index} plate={query.plate} focusMode={focusMode} showStops={showStops} showAlarms={showAlarms} showDrift={showDrift} highlight={highlight} onPointClick={(i) => player.seek(i)} lineWeight={settings.lines.normal.weight} alarmFilter={settings.showType & 4 ? settings.alarmTypes : undefined} segment={range} className="h-[55vh] sm:h-[60vh]" />
                    <LineRangeBar range={range} index={player.index} points={points} onChange={setRange} />
                    <PlayBar player={player} points={points} searching={searching} focusMode={focusMode} onFocusMode={setFocusMode} />
                  </div>
                  {mode === 'safety' && (
                    <aside aria-label="Alarmas de seguridad activa" className="rounded border border-line p-3">
                      <h2 className="mb-2 text-base font-semibold">Alarmas de seguridad activa ({safetyAlarms.length})</h2>
                      {safetyAlarms.length === 0 ? (
                        <p className="text-sm text-muted">No hubo alarmas de seguridad activa en este recorrido.</p>
                      ) : (
                        <ul className="flex max-h-[60vh] flex-col gap-1 overflow-y-auto">
                          {safetyAlarms.map((p) => (
                            <li key={p.index}>
                              <button type="button" onClick={() => player.seek(p.index)} className="min-h-touch w-full rounded px-2 text-left text-sm hover:bg-subtle">
                                <span className="block font-medium">Alarma {p.alarmTypes.filter((a) => !SAFETY_EXCLUDED_ALARMS.includes(a)).join(', ')}</span>
                                <span className="text-muted">{formatLocal(new Date(p.timeMs), true)} · {p.speed.toFixed(0)} km/h</span>
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </aside>
                  )}
                </div>

                {hasData && (
                  <TrackTabs points={points} stops={stops} query={query} cacheKey={s.cacheKey} searching={searching} currentIndex={player.index} onSelectIndex={(i) => player.seek(i)} onFocusStop={(i) => setHighlight(i)} />
                )}
              </>
            )}
          </>
        )}
      </div>

      <Dialog open={summaryOpen} onClose={() => setSummaryOpen(false)} title="Resumen del recorrido">
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
          <Row k="Inicio" v={`${formatLocal(summary.begin ? new Date(summary.begin) : null, true)}${summary.startAddress ? ` · ${summary.startAddress}` : ''}`} />
          <Row k="Fin" v={`${formatLocal(summary.end ? new Date(summary.end) : null, true)}${summary.endAddress ? ` · ${summary.endAddress}` : ''}`} />
          <Row k="Duración" v={formatDuration(summary.durationSec)} />
          <Row k="En movimiento" v={formatDuration(summary.drivingSec)} />
          <Row k="Detenido" v={formatDuration(summary.parkedSec)} />
          <Row k="Distancia (equipo)" v={`${f2(summary.km)} km`} />
          <Row k="Distancia (GPS)" v={`${f2(summary.kmGps)} km`} />
          <Row k="Velocidad máxima" v={`${summary.maxSpeed.toFixed(0)} km/h`} />
          <Row k="Velocidad media" v={`${summary.avgSpeed.toFixed(0)} km/h`} />
          <Row k="Velocidad media en movimiento" v={`${summary.avgDrivingSpeed.toFixed(0)} km/h`} />
          <Row k="Puntos" v={`${summary.count} (válidos ${summary.validCount}, sin posición ${summary.invalidCount}, reenviados ${summary.resendCount})`} />
          <Row k="Puntos con alarma" v={String(summary.alarmCount)} />
        </dl>
      </Dialog>
      <SettingsDialog open={settingsOpen} value={settings} onClose={() => setSettingsOpen(false)} onSave={async (v) => { const r = await saveSettings(v); qc.setQueryData(['reproduccion', 'trackSettings'], v); return r }} />
      {query && <ViolationDialog open={violationOpen} vehicleId={query.vehicleId} plate={query.plate} onClose={() => setViolationOpen(false)} />}
      <MileageDialog open={mileageOpen} onClose={() => setMileageOpen(false)} total={points.length} compute={(a, b) => analyzeMileage(points, a, b)} />
    </div>
  )
}

/** Marcar el tramo desde el punto actual (sustituye al menú contextual del mapa, que en táctil no existe). */
function LineRangeBar({ range, index, points, onChange }: { range: LineRange; index: number; points: Array<{ index: number }>; onChange: (r: LineRange) => void }) {
  const opt = lineOptions(range, index, points.length)
  const err = rangeError(range)
  const done = range.start !== null && range.end !== null && !err
  return (
    <div className="flex flex-wrap items-center gap-2 border-t border-line p-2 text-sm" aria-label="Tramo del recorrido">
      <Flag aria-hidden className="h-4 w-4" />
      <span>Punto {index + 1}</span>
      <Button variant="secondary" disabled={!opt.start} onClick={() => onChange(markPoint(range, 'start', index))}>Tramo desde aquí</Button>
      <Button variant="secondary" disabled={!opt.end} onClick={() => onChange(markPoint(range, 'end', index))}>Tramo hasta aquí</Button>
      {(range.start !== null || range.end !== null) && <Button variant="secondary" onClick={() => onChange(EMPTY_RANGE)}>Quitar tramo</Button>}
      <span role={err ? 'alert' : 'status'} className={err ? 'text-danger' : 'text-muted'}>
        {err ?? (done ? `Tramo del punto ${range.start! + 1} al ${range.end! + 1}` : range.start !== null ? `Inicio en el punto ${range.start + 1}; falta el final.` : range.end !== null ? `Final en el punto ${range.end + 1}; falta el inicio.` : '')}
      </span>
    </div>
  )
}

function pickOptions(v: Partial<TrackFormValues>): Partial<TrackFormValues> {
  const out: Partial<TrackFormValues> = {}
  if (Array.isArray(v.vehicleIds)) out.vehicleIds = v.vehicleIds.filter((x) => typeof x === 'number')
  if (typeof v.autoPlay === 'boolean') out.autoPlay = v.autoPlay
  if (typeof v.showInvalid === 'boolean') out.showInvalid = v.showInvalid
  if (typeof v.distanceKm === 'string') out.distanceKm = v.distanceKm
  if (typeof v.parkTime === 'string') out.parkTime = v.parkTime
  return out
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded border border-line px-3 py-2">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="text-base font-semibold tabular-nums">{value}</dd>
    </div>
  )
}
const Row = ({ k, v }: { k: string; v: string }) => (
  <>
    <dt className="text-muted">{k}</dt>
    <dd className="min-w-0 break-words">{v}</dd>
  </>
)

function MileageDialog({ open, onClose, total, compute }: { open: boolean; onClose: () => void; total: number; compute: (a: number, b: number) => { km: number; kmGps: number; seconds: number } | null }) {
  const [a, setA] = useState('1')
  const [b, setB] = useState(String(total))
  const [res, setRes] = useState<{ km: number; kmGps: number; seconds: number } | null>(null)
  const [err, setErr] = useState('')
  useEffect(() => {
    if (open) {
      setB(String(total))
      setRes(null)
      setErr('')
    }
  }, [open, total])
  return (
    <Dialog open={open} onClose={onClose} title="Analizar kilometraje" footer={<><Button variant="secondary" onClick={onClose}>Cerrar</Button><Button onClick={() => { const r = compute(Number(a), Number(b)); setErr(r ? '' : `Indica un punto inicial menor que el final, entre 1 y ${total}.`); setRes(r) }}>Calcular kilometraje</Button></>}>
      <div className="flex flex-col gap-4">
        <p className="text-sm text-muted">Calcula la distancia entre dos puntos del recorrido (número de punto, desde 1).</p>
        <Input label="Punto inicial" inputMode="numeric" value={a} onChange={(e) => setA(e.target.value.replace(/\D/g, ''))} />
        <Input label="Punto final" inputMode="numeric" value={b} onChange={(e) => setB(e.target.value.replace(/\D/g, ''))} error={err || undefined} />
        {res && (
          <p role="status" className="text-sm">Distancia del equipo: <strong>{f2(res.km)} km</strong> · GPS: <strong>{f2(res.kmGps)} km</strong> · Duración: <strong>{formatDuration(res.seconds)}</strong></p>
        )}
      </div>
    </Dialog>
  )
}
