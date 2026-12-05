import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { CalendarDays } from 'lucide-react'
import { Button } from '../../../shared/ui/Button'
import { Checkbox } from '../../../shared/ui/Checkbox'
import { Input } from '../../../shared/ui/Input'
import { Select } from '../../../shared/ui/Select'
import { VehicleTreeSelect } from '../../monitoreo/fleet/VehicleTreeSelect'
import { useMonitorVehicles } from '../../monitoreo/data/useMonitorVehicles'
import { fetchTrackMonthDays } from '../api/track'
import { NO_TRACK_PERMISSION, supportsTrack } from '../lib/vehicleRules'
import { endOfDay, formatLocal, fromInputValue, QUICK_RANGES, quickRange, startOfDay, toInputValue, type QuickRange } from '../lib/dates'
import { MonthCalendar, useMonth } from '../lib/MonthCalendar'
import type { TrackMode, TrackQuery } from './types'

export interface TrackFormValues {
  vehicleIds: number[]
  devIdno: string
  begin: string
  end: string
  distanceKm: string
  parkTime: string
  autoPlay: boolean
  showInvalid: boolean
}

export function defaultTrackForm(now = new Date()): TrackFormValues {
  return { vehicleIds: [], devIdno: '', begin: toInputValue(startOfDay(now)), end: toInputValue(now), distanceKm: '0', parkTime: '0', autoPlay: true, showInvalid: true }
}

const DISTANCES = [
  { value: '0', label: 'Todos los puntos' },
  { value: '0.01', label: 'Cada 10 m' },
  { value: '0.1', label: 'Cada 100 m' },
  { value: '0.5', label: 'Cada 500 m' },
  { value: '1', label: 'Cada 1 km' },
  { value: '3', label: 'Cada 3 km' },
  { value: '5', label: 'Cada 5 km' },
  { value: '10', label: 'Cada 10 km' },
  { value: '30', label: 'Cada 30 km' },
]

export type FormErrors = Partial<Record<'vehicle' | 'begin' | 'end' | 'parkTime', string>>

export function validateTrackForm(v: TrackFormValues, now = new Date()): { errors: FormErrors; begin: Date | null; end: Date | null } {
  const errors: FormErrors = {}
  const begin = fromInputValue(v.begin)
  const end = fromInputValue(v.end)
  if (v.vehicleIds.length !== 1) errors.vehicle = 'Elige un vehículo.'
  if (!begin) errors.begin = 'Indica la fecha y hora de inicio.'
  if (!end) errors.end = 'Indica la fecha y hora de fin.'
  if (begin && end && begin.getTime() > end.getTime()) errors.end = 'El fin no puede ser anterior al inicio.'
  if (begin && begin.getTime() > now.getTime() + 60_000) errors.begin = 'El inicio no puede estar en el futuro.'
  if (!/^\d{0,4}$/.test(v.parkTime.trim())) errors.parkTime = 'Usa solo números, máximo 9999 segundos.'
  return { errors, begin, end }
}

export interface SearchFormProps {
  values: TrackFormValues
  onChange: (v: TrackFormValues) => void
  mode: TrackMode
  searching: boolean
  /** true si ya hay resultados: el botón principal dice «Buscar de nuevo». */
  hasResults: boolean
  onSearch: (q: TrackQuery) => void
  onStop: () => void
}

export function SearchForm({ values, onChange, mode, searching, hasResults, onSearch, onStop }: SearchFormProps) {
  const { vehicles } = useMonitorVehicles({ poll: false, fleet: { refresh: false } })
  const vehicle = useMemo(() => vehicles.find((x) => x.id === values.vehicleIds[0]), [vehicles, values.vehicleIds])
  const [errors, setErrors] = useState<FormErrors>({})
  const [more, setMore] = useState(false)
  const [calOpen, setCalOpen] = useState(false)
  const [month, setMonth] = useMonth(new Date())
  const set = (p: Partial<TrackFormValues>) => onChange({ ...values, ...p })

  const monthKey = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}`
  const days = useQuery({
    queryKey: ['reproduccion', 'trackDays', vehicle?.plate, monthKey],
    queryFn: ({ signal }) => fetchTrackMonthDays(vehicle!.plate, monthKey, signal),
    enabled: calOpen && !!vehicle,
    staleTime: 5 * 60_000,
  })

  const submit = () => {
    const { errors: errs, begin, end } = validateTrackForm(values)
    setErrors(errs)
    if (vehicle && !supportsTrack(vehicle)) errs.vehicle = NO_TRACK_PERMISSION
    setErrors(errs)
    if (Object.keys(errs).length > 0 || !vehicle || !begin || !end) return
    const devs = vehicle.devIdnos
    onSearch({
      vehicleId: vehicle.id,
      plate: vehicle.plate,
      devIdno: devs.length > 1 ? values.devIdno || devs[0]! : '',
      begin,
      end,
      parkTimeSec: Number(values.parkTime) || 0,
      distanceKm: Number(values.distanceKm) || 0,
      showInvalid: values.showInvalid,
      mode,
    })
  }

  const pickQuick = (id: QuickRange) => {
    if (!id) return
    const r = quickRange(id)
    set({ begin: toInputValue(r.begin), end: toInputValue(r.end) })
  }

  return (
    <form
      className="flex flex-col gap-4"
      aria-label="Consulta de recorrido"
      onSubmit={(e) => {
        e.preventDefault()
        if (!searching) submit()
      }}
    >
      <VehicleTreeSelect label="Vehículo" multiple={false} title="Seleccionar vehículo" placeholder="Elegir vehículo" value={values.vehicleIds} onChange={(ids) => set({ vehicleIds: ids, devIdno: '' })} error={errors.vehicle} />
      {vehicle && vehicle.devIdnos.length > 1 && (
        <Select label="Dispositivo" value={values.devIdno || vehicle.devIdnos[0]!} onChange={(e) => set({ devIdno: e.target.value })} options={vehicle.devIdnos.map((d) => ({ value: d, label: d }))} />
      )}
      <Select label="Rango rápido" value="" onChange={(e) => pickQuick(e.target.value as QuickRange)} options={[{ value: '', label: 'Elegir rango…' }, ...QUICK_RANGES.map((r) => ({ value: r.id, label: r.label }))]} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
        <Input label="Desde" type="datetime-local" value={values.begin} max={toInputValue(new Date())} onChange={(e) => set({ begin: e.target.value })} error={errors.begin} />
        <Input label="Hasta" type="datetime-local" value={values.end} onChange={(e) => set({ end: e.target.value })} error={errors.end} hint={values.end ? `Se mostrará en hora local: ${formatLocal(fromInputValue(values.end))}` : undefined} />
      </div>
      <div className="flex flex-col gap-2">
        <Button variant="secondary" onClick={() => setCalOpen((o) => !o)} aria-expanded={calOpen}>
          <CalendarDays aria-hidden className="h-4 w-4" />
          {calOpen ? 'Ocultar calendario' : 'Elegir un día del calendario'}
        </Button>
        {calOpen && (
          <div className="rounded border border-line p-2">
            {!vehicle ? (
              <p className="p-2 text-sm text-muted">Elige primero un vehículo para ver sus días con datos.</p>
            ) : (
              <>
                <MonthCalendar
                  month={month}
                  onMonthChange={setMonth}
                  marks={days.data?.days}
                  km={days.data?.km}
                  loading={days.isFetching}
                  onPick={(d) => set({ begin: toInputValue(startOfDay(d)), end: toInputValue(endOfDay(d)) })}
                />
                {days.isError && <p role="alert" className="mt-1 text-sm text-danger">No se pudieron cargar los días con datos. Puedes elegir el día igualmente.</p>}
              </>
            )}
          </div>
        )}
      </div>
      <Checkbox label="Reproducir al terminar la búsqueda" checked={values.autoPlay} onChange={(e) => set({ autoPlay: e.target.checked })} />
      <div>
        <button type="button" className="min-h-touch text-sm font-medium text-accent underline" onClick={() => setMore((m) => !m)} aria-expanded={more}>
          {more ? 'Menos opciones' : 'Más opciones'}
        </button>
        {more && (
          <div className="mt-2 flex flex-col gap-4">
            <Select label="Densidad de puntos" value={values.distanceKm} onChange={(e) => set({ distanceKm: e.target.value })} options={DISTANCES} />
            <Input label="Parada mínima (segundos)" inputMode="numeric" value={values.parkTime} onChange={(e) => set({ parkTime: e.target.value.replace(/\D/g, '').slice(0, 4) })} error={errors.parkTime} hint="Solo se listan las paradas de esta duración o más. 0 muestra todas." />
            <Checkbox label="Incluir puntos sin posición válida en la lista" checked={values.showInvalid} onChange={(e) => set({ showInvalid: e.target.checked })} />
          </div>
        )}
      </div>
      {searching ? (
        <Button variant="secondary" onClick={onStop}>Detener búsqueda</Button>
      ) : (
        <Button type="submit">{hasResults ? 'Buscar de nuevo' : 'Buscar recorrido'}</Button>
      )}
    </form>
  )
}
