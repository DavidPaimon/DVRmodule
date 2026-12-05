import { useEffect, useMemo, useState } from 'react'
import { Route } from 'lucide-react'
import { Button } from '../../../shared/ui/Button'
import { Dialog } from '../../../shared/ui/Dialog'
import { EmptyState } from '../../../shared/ui/EmptyState'
import { ErrorState } from '../../../shared/ui/ErrorState'
import { Skeleton } from '../../../shared/ui/Skeleton'
import { useMonitorVehicles } from '../../monitoreo/data/useMonitorVehicles'
import { parseServerDate } from '../lib/dates'
import { NO_TRACK_PERMISSION, supportsTrack } from '../lib/vehicleRules'
import { PlayBar } from './PlayBar'
import { TrackMap, type FocusMode } from './TrackMap'
import { deriveStops } from './analysis'
import { usePlayer } from './usePlayer'
import { useTrackSearch } from './useTrackSearch'

/** AlarmTrack: el recorrido se consulta 30 s antes y 30 s después de la alarma (public.js `showAlarmLine`). */
export const ALARM_TRACK_MARGIN_MS = 30_000
export function alarmWindow(begin: string | Date | null, end: string | Date | null): { begin: Date; end: Date } | null {
  const b = begin instanceof Date ? begin : parseServerDate(begin)
  const e = end instanceof Date ? end : parseServerDate(end)
  const s = b ?? e
  const f = e ?? b
  if (!s || !f) return null
  return { begin: new Date(s.getTime() - ALARM_TRACK_MARGIN_MS), end: new Date(f.getTime() + ALARM_TRACK_MARGIN_MS) }
}

/** Botón + diálogo con el recorrido de una alarma. `plate` identifica el vehículo; `time`/`endTime` en hora del servidor. */
export function AlarmTrackButton({ plate, devIdno, time, endTime }: { plate: string; devIdno?: string; time: string; endTime?: string }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)} disabled={!plate}><Route aria-hidden className="h-4 w-4" />Ver recorrido de la alarma</Button>
      {open && <AlarmTrackDialog plate={plate} devIdno={devIdno} time={time} endTime={endTime ?? time} onClose={() => setOpen(false)} />}
    </>
  )
}

export function AlarmTrackDialog({ plate, devIdno, time, endTime, onClose }: { plate: string; devIdno?: string; time: string; endTime: string; onClose: () => void }) {
  const { vehicles } = useMonitorVehicles({ poll: false, fleet: { refresh: false } })
  const vehicle = useMemo(() => vehicles.find((v) => v.plate === plate), [vehicles, plate])
  const win = useMemo(() => alarmWindow(time, endTime), [time, endTime])
  const s = useTrackSearch()
  const { search } = s
  const [focus, setFocus] = useState<FocusMode>('vehicle')
  const denied = vehicle ? !supportsTrack(vehicle) : false
  useEffect(() => {
    if (!vehicle || !win || denied) return
    void search({ vehicleId: vehicle.id, plate: vehicle.plate, devIdno: devIdno ?? '', begin: win.begin, end: win.end, parkTimeSec: 0, distanceKm: 0, showInvalid: false, mode: 'normal' })
  }, [vehicle, win, denied, devIdno, search])
  const player = usePlayer(s.points.length, { autoPlayKey: s.query })
  const stops = useMemo(() => deriveStops(s.points, 0), [s.points])
  let body
  if (!win) body = <EmptyState title="Sin hora de alarma" description="La alarma no trae una hora válida." />
  else if (!vehicle) body = <EmptyState title="Vehículo no disponible" description={`No se encontró ${plate} entre tus vehículos.`} />
  else if (denied) body = <ErrorState title="Sin permiso" message={NO_TRACK_PERMISSION} />
  else if (s.status === 'error' && s.points.length === 0) body = <ErrorState title="No se pudo consultar el recorrido" message={s.error ?? ''} onRetry={() => s.query && void search(s.query)} />
  else if (s.status === 'searching' && s.points.length === 0) body = <div role="status" aria-label="Cargando recorrido"><Skeleton className="h-64 w-full" /></div>
  else if (s.points.length === 0) body = <EmptyState title="Sin posiciones" description="El vehículo no reportó posiciones durante la alarma (30 s antes y después)." />
  else body = (
    <div className="overflow-hidden rounded border border-line">
      <TrackMap points={s.points} stops={stops} index={player.index} plate={plate} focusMode={focus} showStops={false} showAlarms showDrift={false} onPointClick={(i) => player.seek(i)} className="h-[50vh]" />
      <PlayBar player={player} points={s.points} searching={s.status === 'searching'} focusMode={focus} onFocusMode={setFocus} />
    </div>
  )
  return <Dialog open onClose={onClose} title={`Recorrido de la alarma · ${plate}`}>{body}</Dialog>
}
