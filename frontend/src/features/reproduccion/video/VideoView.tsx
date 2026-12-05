import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Download as DownloadIcon, Film, Grid2x2, ListChecks, Map as MapIcon, Play, Save, Scissors, Tag, Trash2 } from 'lucide-react'
import { ApiError } from '../../../shared/api/ApiError'
import { mediaUrl } from '../../../shared/api/mediaUrl'
import { cn } from '../../../shared/lib/cn'
import { Button } from '../../../shared/ui/Button'
import { Checkbox } from '../../../shared/ui/Checkbox'
import { DataTable, type Column } from '../../../shared/ui/DataTable'
import { EmptyState } from '../../../shared/ui/EmptyState'
import { ErrorState } from '../../../shared/ui/ErrorState'
import { Input } from '../../../shared/ui/Input'
import { Select } from '../../../shared/ui/Select'
import { Skeleton } from '../../../shared/ui/Skeleton'
import { useAuth } from '../../auth/store'
import { useMonitorVehicles } from '../../monitoreo/data/useMonitorVehicles'
import { VehicleTreeSelect } from '../../monitoreo/fleet/VehicleTreeSelect'
import { fetchStorageMonthDays, searchMediaFiles, type FileSearch } from '../api/media'
import { fetchDeviceMonthDays } from '../api/cpp'
import { friendlyError, isAbort } from '../api/errors'
import { endOfDay, formatLocal, fromInputValue, QUICK_RANGES, quickRange, serverYmd, startOfDay, toInputValue, type QuickRange } from '../lib/dates'
import { DownloadsButton } from '../lib/DownloadsPanel'
import { MonthCalendar, useMonth } from '../lib/MonthCalendar'
import { useStored } from '../lib/useStored'
import { TrackMap } from '../track/TrackMap'
import { deriveStops } from '../track/analysis'
import { useTrackSearch } from '../track/useTrackSearch'
import { DeleteFileDialog, RemarkDialog, TasksDialog, useFileDownload } from './FileActions'
import { FtpTaskDialog } from './FtpTaskDialog'
import { MultiChannelDialog, hasManyChannels } from './MultiChannel'
import { SavedTasksDialog } from './SavedTasks'
import { ACC_OFF_TEXT, FLOW_LIMIT_TEXT, NO_REPLAY_PERMISSION, accOffNotice, flowLimitReached, supportsVideoReplay, vehicleIsJt1078 } from '../lib/vehicleRules'
import { toast } from '../../../shared/ui/toastStore'
import {
  ALARM_1078, ALARM_808, FILE_TYPES, LOCATIONS, alarmText808, armMask, durationSec, fileCaps, locationLabel, sizeMb, type MediaFile,
} from './files'
import { Timeline } from './Timeline'
import { VideoPlayer, type PlaybackTarget } from './VideoPlayer'

interface VideoForm {
  vehicleIds: number[]
  loc: 1 | 2 | 4
  fileAttr: 1 | 2 | 4 | 5
  recType: -1 | 0 | 1
  chn: string
  begin: string
  end: string
  alarmBits: number[]
  jt1078: boolean
}
const defaults = (now = new Date()): VideoForm => ({ vehicleIds: [], loc: 2, fileAttr: 2, recType: -1, chn: '-1', begin: toInputValue(startOfDay(now)), end: toInputValue(endOfDay(now)), alarmBits: [], jt1078: false })

type Status = 'idle' | 'searching' | 'done' | 'error'

/** Video grabado (VideoManagement): búsqueda en dispositivo o servidor, línea de tiempo, reproducción y descargas. */
export default function VideoView() {
  const me = useAuth((s) => s.me)
  const isAdmin = Boolean(me?.flags?.isAdmin || me?.flags?.isMaster)
  const canDelete = Boolean(me?.flags?.enableMediaDel) || me?.privileges.includes(19) === true
  const [saved, saveForm] = useStored<Partial<VideoForm>>('video', {}, (v): v is Partial<VideoForm> => !!v && typeof v === 'object')
  const [form, setForm] = useState<VideoForm>(() => ({ ...defaults(), loc: saved.loc ?? 2, fileAttr: saved.fileAttr ?? 2, jt1078: saved.jt1078 ?? false, vehicleIds: Array.isArray(saved.vehicleIds) ? saved.vehicleIds : [] }))
  const { vehicles } = useMonitorVehicles({ poll: false, fleet: { refresh: false } })
  const vehicle = useMemo(() => vehicles.find((v) => v.id === form.vehicleIds[0]), [vehicles, form.vehicleIds])
  const set = (p: Partial<VideoForm>) => setForm((f) => ({ ...f, ...p }))

  const [errors, setErrors] = useState<Record<string, string>>({})
  const [status, setStatus] = useState<Status>('idle')
  const [error, setError] = useState('')
  const [files, setFiles] = useState<MediaFile[]>([])
  const [range, setRange] = useState<{ from: number; to: number; plate: string; devIdno: string; vehicleId: number } | null>(null)
  const ctl = useRef<AbortController | null>(null)
  const [target, setTarget] = useState<PlaybackTarget | null>(null)
  const [remark, setRemark] = useState<MediaFile | null>(null)
  const [del, setDel] = useState<MediaFile | null>(null)
  const [segment, setSegment] = useState<MediaFile | null>(null)
  const [tasksOpen, setTasksOpen] = useState(false)
  const [savedOpen, setSavedOpen] = useState(false)
  const [multi, setMulti] = useState<MediaFile | null>(null)
  const accWarned = useRef(new Set<number>())
  const [mapOn, setMapOn] = useState(false)
  const [calOpen, setCalOpen] = useState(false)
  const [month, setMonth] = useMonth(new Date())
  const [playMs, setPlayMs] = useState<number | null>(null)
  const download = useFileDownload(vehicle?.plate ?? range?.plate ?? 'video')
  const detected1078 = vehicleIsJt1078(vehicle)
  const jt1078 = form.jt1078 || detected1078
  const crossDays = jt1078 || form.loc !== 1

  useEffect(() => () => ctl.current?.abort(), [])

  const devIdno = vehicle?.devIdnos[0] ?? ''
  const monthKey = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}`
  const days = useQuery({
    queryKey: ['reproduccion', 'videoDays', devIdno, vehicle?.plate, monthKey, form.loc, form.fileAttr],
    queryFn: ({ signal }) =>
      form.loc === 1
        ? fetchDeviceMonthDays(devIdno, month.getFullYear() - 2000, month.getMonth() + 1, form.fileAttr === 5)
        : fetchStorageMonthDays(vehicle!.plate, monthKey, form.fileAttr, form.loc, signal),
    enabled: calOpen && !!vehicle && (form.loc !== 1 || form.fileAttr === 2 || form.fileAttr === 5),
    staleTime: 5 * 60_000,
    retry: false,
  })

  const channelOptions = useMemo(() => {
    const n = Math.max(vehicle?.channelCount ?? 0, 1)
    return [{ value: '-1', label: 'Todos los canales' }, ...Array.from({ length: n }, (_, i) => ({ value: String(i), label: vehicle?.channelNames[i] || `Canal ${i + 1}` }))]
  }, [vehicle])

  const validate = () => {
    const e: Record<string, string> = {}
    const b = fromInputValue(form.begin)
    const en = fromInputValue(form.end)
    if (!vehicle) e.vehicle = 'Elige un vehículo.'
    else {
      if (vehicle.devIdnos.length === 0) e.vehicle = 'Este vehículo no tiene un equipo de video.'
      if (!supportsVideoReplay(vehicle)) e.vehicle = NO_REPLAY_PERMISSION
      if (vehicle.usageStatus === 2) e.vehicle = 'El terminal está inhabilitado.'
      if (vehicle.serviceEnd && vehicle.serviceEnd < Date.now()) e.vehicle = 'El servicio de este terminal está vencido.'
    }
    if (!b) e.begin = 'Indica el inicio.'
    if (!en) e.end = 'Indica el fin.'
    if (b && en && b.getTime() > en.getTime()) e.end = 'El fin no puede ser anterior al inicio.'
    if (b && en && !crossDays && b.toDateString() !== en.toDateString()) e.end = 'Este equipo guarda por día: elige inicio y fin del mismo día (o activa «Equipo JT1078»).'
    setErrors(e)
    return Object.keys(e).length === 0 ? { b: b!, en: en!, vehicle: vehicle! } : null
  }

  const submit = async () => {
    const v = validate()
    if (!v) return
    saveForm({ loc: form.loc, fileAttr: form.fileAttr, jt1078: form.jt1078, vehicleIds: form.vehicleIds })
    ctl.current?.abort()
    const c = new AbortController()
    ctl.current = c
    setStatus('searching')
    setError('')
    setFiles([])
    setTarget(null)
    const s = serverYmd(v.b)
    const e = serverYmd(v.en)
    const dayDiff = Math.round((new Date(v.en.getFullYear(), v.en.getMonth(), v.en.getDate()).getTime() - new Date(v.b.getFullYear(), v.b.getMonth(), v.b.getDate()).getTime()) / 86400000)
    const bits = form.alarmBits
    const search: FileSearch = {
      devIdno: v.vehicle.devIdnos[0]!, year: s.year, mon: s.mon, day: s.day, beg: s.secOfDay, end: dayDiff > 0 ? e.secOfDay : e.secOfDay,
      ...(dayDiff > 0 ? { yearEnd: e.year, monEnd: e.mon, dayEnd: e.day } : {}),
      loc: form.loc, chn: Number(form.chn), fileAttr: form.fileAttr, recType: form.recType,
      arm1: form.recType === 1 ? armMask(bits.filter((x) => x < 31)) : 0, arm2: 0, jt1078,
    }
    try {
      const list = await searchMediaFiles(search, c.signal)
      if (c.signal.aborted) return
      setFiles(list)
      setRange({ from: v.b.getTime(), to: v.en.getTime(), plate: v.vehicle.plate, devIdno: search.devIdno, vehicleId: v.vehicle.id })
      setStatus('done')
    } catch (err) {
      if (isAbort(err) || c.signal.aborted) {
        setStatus('idle')
        return
      }
      setError(err instanceof ApiError && err.code === 'device_unavailable' ? 'El equipo está fuera de línea y no puede entregar sus grabaciones. Prueba con el servidor de almacenamiento.' : friendlyError(err, 'No se pudieron buscar las grabaciones.'))
      setStatus('error')
    }
  }

  /** Comprobaciones previas de CMSV6: permiso, límite de datos (archivos del equipo) y aviso de ACC apagado (una vez por vehículo). */
  const canStart = (f: MediaFile): boolean => {
    if (!supportsVideoReplay(vehicle)) { toast.error(NO_REPLAY_PERMISSION); return false }
    if (flowLimitReached(vehicle?.live.device, vehicle, f.loc)) { toast.error(FLOW_LIMIT_TEXT); return false }
    if (vehicle && accOffNotice(vehicle.live) && !accWarned.current.has(vehicle.id)) { accWarned.current.add(vehicle.id); toast.info(ACC_OFF_TEXT) }
    return true
  }
  const play = (f: MediaFile, atMs: number, channel: number) => {
    if (!canStart(f)) return
    setTarget({ file: f, channel, startSec: Math.max(0, Math.floor((atMs - f.beginMs) / 1000)) })
    setPlayMs(atMs)
  }

  const caps = (f: MediaFile) => fileCaps(f, { isAdmin, canDelete })
  const plate = range?.plate ?? vehicle?.plate ?? ''

  const columns: Column<MediaFile>[] = [
    { key: 't', header: 'Hora', primary: true, render: (f) => <span>{formatLocal(new Date(f.beginMs), true)}{f.fileAttr === 2 || f.fileAttr === 5 ? ` a ${formatLocal(new Date(f.endMs), true).slice(11)}` : ''}</span>, sortValue: (f) => f.beginMs },
    { key: 'ty', header: 'Tipo', render: (f) => (f.isAlarm ? `Alarma${alarmText808(f.arm) ? `: ${alarmText808(f.arm)}` : ''}` : 'Normal') },
    { key: 'c', header: 'Canal', render: (f) => f.chn + 1, sortValue: (f) => f.chn },
    { key: 'd', header: 'Duración', render: (f) => (f.fileAttr === 2 || f.fileAttr === 5 ? `${durationSec(f)} s` : '-') },
    { key: 'l', header: 'Ubicación', render: (f) => locationLabel(f.loc) },
    { key: 's', header: 'Tamaño (MB)', render: (f) => sizeMb(f.len), sortValue: (f) => f.len },
    { key: 'e', header: 'Etiqueta', render: (f) => f.label || '-' },
    {
      key: 'a',
      header: 'Acciones',
      render: (f) => {
        const c = caps(f)
        const label = `${formatLocal(new Date(f.beginMs), true)}, canal ${f.chn + 1}`
        return (
          <div className="flex flex-wrap gap-1">
            {c.play && <Button variant="secondary" className="px-3" onClick={() => play(f, f.beginMs, f.chn)} aria-label={`Reproducir ${label}`}><Play aria-hidden className="h-4 w-4" />Reproducir</Button>}
            {c.download && <Button variant="secondary" className="px-3" onClick={() => download(f)} aria-label={`Descargar ${label}`}><DownloadIcon aria-hidden className="h-4 w-4" />Descargar</Button>}
            {c.play && hasManyChannels(f) && <Button variant="secondary" className="px-3" onClick={() => canStart(f) && setMulti(f)} aria-label={`Reproducir varios canales de ${label}`}><Grid2x2 aria-hidden className="h-4 w-4" />Varios canales</Button>}
            {c.segmentDownload && <Button variant="secondary" className="px-3" onClick={() => setSegment(f)} aria-label={`Subir un tramo de ${label} por FTP`}><Scissors aria-hidden className="h-4 w-4" />Subir tramo</Button>}
            {c.remark && <Button variant="secondary" className="px-3" onClick={() => setRemark(f)} aria-label={`Etiquetar ${label}`}><Tag aria-hidden className="h-4 w-4" />Etiquetar</Button>}
            {c.remove && <Button variant="secondary" className="px-3 text-danger" onClick={() => setDel(f)} aria-label={`Borrar ${label}`}><Trash2 aria-hidden className="h-4 w-4" />Borrar</Button>}
          </div>
        )
      },
    },
  ]

  const alarmList = jt1078 ? ALARM_1078 : form.loc === 1 ? ALARM_808 : []
  const activeKey = target?.file.key ?? null

  return (
    <div className="flex flex-col gap-4">
      <form
        aria-label="Búsqueda de grabaciones"
        className="grid gap-4 rounded border border-line bg-surface p-4 sm:grid-cols-2 xl:grid-cols-4"
        onSubmit={(e) => {
          e.preventDefault()
          if (status !== 'searching') void submit()
        }}
      >
        <VehicleTreeSelect label="Vehículo" multiple={false} title="Seleccionar vehículo" placeholder="Elegir vehículo" value={form.vehicleIds} onChange={(ids) => set({ vehicleIds: ids, chn: '-1' })} error={errors.vehicle} />
        <Select label="Dónde buscar" value={String(form.loc)} onChange={(e) => set({ loc: Number(e.target.value) as VideoForm['loc'], alarmBits: [] })} options={LOCATIONS.map((l) => ({ value: String(l.id), label: l.label }))} />
        <Select label="Tipo de archivo" value={String(form.fileAttr)} onChange={(e) => set({ fileAttr: Number(e.target.value) as VideoForm['fileAttr'] })} options={FILE_TYPES.map((l) => ({ value: String(l.id), label: l.label }))} />
        <Select label="Canal" value={form.chn} onChange={(e) => set({ chn: e.target.value })} options={channelOptions} />
        <Input label="Desde" type="datetime-local" value={form.begin} onChange={(e) => set({ begin: e.target.value })} error={errors.begin} />
        <Input label="Hasta" type="datetime-local" value={form.end} onChange={(e) => set({ end: e.target.value })} error={errors.end} />
        <Select label="Rango rápido" value="" onChange={(e) => { const id = e.target.value as QuickRange; if (id) { const r = quickRange(id); set({ begin: toInputValue(r.begin), end: toInputValue(r.end) }) } }} options={[{ value: '', label: 'Elegir rango…' }, ...QUICK_RANGES.map((r) => ({ value: r.id, label: r.label }))]} />
        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5 text-sm font-medium">Tipo de grabación</legend>
          <div className="flex min-h-touch flex-wrap items-center gap-4 text-sm">
            {([[-1, 'Todas'], [0, 'Normales'], [1, 'Con alarma']] as const).map(([v, l]) => (
              <label key={v} className="flex min-h-touch items-center gap-2"><input type="radio" name="recType" className="h-5 w-5 accent-[rgb(var(--accent))]" checked={form.recType === v} onChange={() => set({ recType: v })} />{l}</label>
            ))}
          </div>
        </fieldset>
        <div className="sm:col-span-2 xl:col-span-4">
          <details>
            <summary className="min-h-touch cursor-pointer py-2 text-sm font-medium text-accent">Más opciones</summary>
            <div className="flex flex-col gap-3 pt-2">
              <Checkbox label={detected1078 ? 'Equipo JT1078 (detectado)' : 'Equipo JT1078 (permite rangos de varios días)'} checked={jt1078} disabled={detected1078} onChange={(e) => set({ jt1078: e.target.checked, alarmBits: [] })} />
              {form.recType === 1 && alarmList.length > 0 && (
                <fieldset>
                  <legend className="mb-1 text-sm font-medium">Filtrar por alarma (vacío = todas)</legend>
                  <div className="grid gap-x-4 sm:grid-cols-2 xl:grid-cols-3">
                    {alarmList.map((a) => (
                      <Checkbox key={a.bit} label={a.label} checked={form.alarmBits.includes(a.bit)} onChange={(e) => set({ alarmBits: e.target.checked ? [...form.alarmBits, a.bit] : form.alarmBits.filter((x) => x !== a.bit) })} />
                    ))}
                  </div>
                </fieldset>
              )}
              <div>
                <Button variant="secondary" onClick={() => setCalOpen((o) => !o)} aria-expanded={calOpen}>{calOpen ? 'Ocultar calendario' : 'Elegir un día del calendario'}</Button>
                {calOpen && (
                  <div className="mt-2 max-w-sm rounded border border-line p-2">
                    {!vehicle ? <p className="p-2 text-sm text-muted">Elige primero un vehículo.</p> : form.loc === 1 && form.fileAttr !== 2 && form.fileAttr !== 5 ? <p className="p-2 text-sm text-muted">El calendario del equipo solo existe para video y audio.</p> : (
                      <>
                        <MonthCalendar month={month} onMonthChange={setMonth} marks={days.data?.days} loading={days.isFetching} onPick={(d) => set({ begin: toInputValue(startOfDay(d)), end: toInputValue(endOfDay(d)) })} />
                        {days.isError && <p role="alert" className="mt-1 text-sm text-danger">No se pudieron cargar los días con grabación ({friendlyError(days.error)}). Puedes elegir el día igualmente.</p>}
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          </details>
        </div>
        <div className="flex flex-wrap gap-2 sm:col-span-2 xl:col-span-4">
          {status === 'searching' ? <Button variant="secondary" onClick={() => ctl.current?.abort()}>Dejar de buscar</Button> : <Button type="submit"><Film aria-hidden className="h-4 w-4" />Buscar grabaciones</Button>}
          <Button variant="secondary" onClick={() => setTasksOpen(true)} disabled={!vehicle}><ListChecks aria-hidden className="h-4 w-4" />Tareas de descarga</Button>
          <Button variant="secondary" onClick={() => setSavedOpen(true)}><Save aria-hidden className="h-4 w-4" />Tareas guardadas</Button>
          <DownloadsButton />
        </div>
      </form>

      {status === 'idle' && <EmptyState icon={<Film className="h-8 w-8" />} title="Busca las grabaciones de un vehículo" description="Elige el vehículo, dónde buscar y el rango de fechas. Si buscas en el equipo, debe estar en línea." />}
      {status === 'searching' && <div role="status" aria-label="Buscando grabaciones" className="flex flex-col gap-2"><Skeleton className="h-6 w-64" /><Skeleton className="h-40 w-full" /></div>}
      {status === 'error' && <ErrorState title="No se pudieron buscar las grabaciones" message={error} onRetry={() => void submit()} />}
      {status === 'done' && files.length === 0 && <EmptyState title="Sin grabaciones" description="No hay archivos de este tipo en ese rango. Prueba otro día, otro canal o busca en el servidor de almacenamiento." />}

      {status === 'done' && files.length > 0 && range && (
        <>
          <div className={cn('grid gap-4', mapOn && 'xl:grid-cols-[minmax(0,1fr)_22rem]')}>
            <div className="flex min-w-0 flex-col gap-2">
              {form.fileAttr === 1 ? (
                <PhotoPreview file={target?.file ?? null} plate={plate} />
              ) : (
                <VideoPlayer target={target} title={`Grabación de ${plate}`} onTime={(sec, f) => setPlayMs(f.beginMs + sec * 1000)} />
              )}
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="secondary" onClick={() => setMapOn((m) => !m)} aria-pressed={mapOn}><MapIcon aria-hidden className="h-4 w-4" />{mapOn ? 'Ocultar mapa del recorrido' : 'Ver recorrido en el mapa'}</Button>
                <span className="text-sm text-muted">{files.length} {files.length === 1 ? 'archivo' : 'archivos'} · {plate}</span>
              </div>
            </div>
            {mapOn && <SyncMap vehicleId={range.vehicleId} plate={range.plate} devIdno={range.devIdno} from={range.from} to={range.to} playMs={playMs} />}
          </div>
          {form.fileAttr !== 1 && <Timeline files={files} fromMs={range.from} toMs={range.to} channelNames={vehicle?.channelNames} activeKey={activeKey} onPlay={play} />}
          <DataTable caption="Grabaciones encontradas" rows={files} rowKey={(f) => f.key} columns={columns} pageSize={20} />
        </>
      )}

      <RemarkDialog file={remark} onClose={() => setRemark(null)} onSaved={(f, text) => setFiles((l) => l.map((x) => (x.key === f.key ? { ...x, label: text } : x)))} />
      <DeleteFileDialog file={del} plate={plate} onClose={() => setDel(null)} onDeleted={(f) => { setFiles((l) => l.filter((x) => x.key !== f.key)); if (target?.file.key === f.key) setTarget(null) }} />
      <FtpTaskDialog file={segment} plate={plate} onClose={() => setSegment(null)} />
      <MultiChannelDialog file={multi} plate={plate} channelNames={vehicle?.channelNames} jt1078={jt1078} onClose={() => setMulti(null)} />
      <SavedTasksDialog open={savedOpen} onClose={() => setSavedOpen(false)} devIdnos={vehicle ? vehicle.devIdnos : []} vehicles={vehicles} onPlay={(f) => { setFiles((l) => [f, ...l.filter((x) => x.key !== f.key)]); setRange({ from: f.beginMs, to: f.endMs, plate: vehicle?.plate ?? f.devIdno, devIdno: f.devIdno, vehicleId: vehicle?.id ?? 0 }); setStatus('done'); setTarget({ file: f, channel: f.chn, startSec: 0 }) }} />
      <TasksDialog open={tasksOpen} onClose={() => setTasksOpen(false)} devIdnos={vehicle ? vehicle.devIdnos : []} />
    </div>
  )
}

function PhotoPreview({ file, plate }: { file: MediaFile | null; plate: string }) {
  if (!file) return <div className="flex aspect-video items-center justify-center rounded bg-subtle p-4 text-center text-sm text-muted">Elige una foto de la lista para verla aquí.</div>
  return <img alt={`Foto de ${plate}, canal ${file.chn + 1}, ${formatLocal(new Date(file.beginMs), true)}`} className="aspect-video w-full rounded bg-subtle object-contain" src={mediaUrl('image', { devIdno: file.devIdno, path: file.file, length: file.len, offset: file.off, mtype: 1, name: 'foto.jpg' })} />
}

/** Mapa con el recorrido del mismo rango; el marcador sigue la hora de reproducción del video. */
function SyncMap({ vehicleId, plate, devIdno, from, to, playMs }: { vehicleId: number; plate: string; devIdno: string; from: number; to: number; playMs: number | null }) {
  const s = useTrackSearch()
  const { search } = s
  const started = useRef(false)
  useEffect(() => {
    if (started.current) return
    started.current = true
    void search({ vehicleId, plate, devIdno: '', begin: new Date(from), end: new Date(to), parkTimeSec: 0, distanceKm: 0, showInvalid: false, mode: 'normal' })
  }, [search, vehicleId, plate, devIdno, from, to])
  const stops = useMemo(() => deriveStops(s.points, 60), [s.points])
  const index = useMemo(() => {
    if (playMs === null || s.points.length === 0) return 0
    let lo = 0
    let hi = s.points.length - 1
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (s.points[mid]!.timeMs < playMs) lo = mid + 1
      else hi = mid
    }
    return lo
  }, [playMs, s.points])
  if (s.status === 'error') return <ErrorState title="Sin recorrido" message={s.error ?? 'No se pudo cargar el recorrido.'} />
  if (s.points.length === 0) return <div role="status" className="flex min-h-64 items-center justify-center rounded border border-line text-sm text-muted">{s.status === 'searching' ? 'Cargando recorrido…' : 'El vehículo no reportó posiciones en este rango.'}</div>
  return <TrackMap className="h-72 overflow-hidden rounded border border-line xl:h-full xl:min-h-72" points={s.points} stops={stops} index={index} plate={plate} focusMode="vehicle" showStops={false} showAlarms={false} showDrift={false} />
}
