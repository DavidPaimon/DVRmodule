import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Download } from 'lucide-react'
import { Button } from '../../../../shared/ui/Button'
import { EmptyState } from '../../../../shared/ui/EmptyState'
import { ErrorState } from '../../../../shared/ui/ErrorState'
import { Input } from '../../../../shared/ui/Input'
import { Select } from '../../../../shared/ui/Select'
import { Skeleton } from '../../../../shared/ui/Skeleton'
import { toast } from '../../../../shared/ui/toastStore'
import { attachmentSource } from '../../alarms/attachments'
import { alarmTypeText } from '../../alarms/catalog/catalog'
import { formatDateTime } from '../../alarms/time'
import { errorMessage } from '../../data/errors'
import type { MonitorVehicle } from '../../types'
import { downloadBlob } from '../api/media'
import { queryMediaReport, type MediaKind, type MediaOrigin, type MediaReportItem } from '../api/mediaReport'
import { vehicleName } from './devices'

const pad = (n: number) => String(n).padStart(2, '0')
const dayStart = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T00:00` }
const nowLocal = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}` }
const toServer = (v: string) => `${v.replace('T', ' ')}:00`

const KIND_LABEL: Record<MediaKind, string> = { photo: 'Fotos', audio: 'Audios', video: 'Videos' }

function Item({ f, kind, devIdno }: { f: MediaReportItem; kind: MediaKind; devIdno: string }) {
  const src = f.url ? attachmentSource(f.url, kind === 'photo' ? 'image' : 'video', f.devIdno || devIdno) : null
  const alarm = f.fileType !== 0 && f.alarmType ? alarmTypeText(f.alarmType).text : null
  return (
    <li className="flex flex-col gap-1 border-b border-line py-2 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-medium">{formatDateTime(f.time)}{f.channel ? ` · CH${f.channel}` : ''}</span>
        <span className="text-muted">{alarm ? `Alarma: ${alarm}` : 'Normal'}</span>
      </div>
      {kind === 'photo' && src && <img src={src.src} alt={`Foto de ${f.plate || 'vehículo'} del ${formatDateTime(f.time)}`} loading="lazy" className="max-h-48 w-full rounded border border-line object-contain" />}
      {kind === 'photo' && !src && <p className="text-muted">Sin vista previa disponible.</p>}
      {kind === 'audio' && src && <audio controls preload="none" src={src.src} aria-label={`Audio del ${formatDateTime(f.time)}`} className="w-full" />}
      {kind === 'video' && src && <video controls preload="none" src={src.src} aria-label={`Video del ${formatDateTime(f.time)}`} className="max-h-48 w-full rounded border border-line" />}
      {src ? (
        <div>
          <Button variant="secondary" onClick={() => void downloadBlob(src.src, src.name).catch(() => toast.error('No se pudo descargar el archivo.'))}><Download aria-hidden className="h-4 w-4" /> Descargar</Button>
        </div>
      ) : (
        kind !== 'photo' && <p className="text-muted">Este archivo no se puede reproducir desde aquí.</p>
      )}
    </li>
  )
}

/** «Medios del vehículo»: informe del servidor (fotos, audios, videos) por rango de fechas, de 8 en 8. */
export function MediaReport({ vehicle }: { vehicle: MonitorVehicle }) {
  const [kind, setKind] = useState<MediaKind>('photo')
  const [origin, setOrigin] = useState<MediaOrigin>(2)
  const [begin, setBegin] = useState(dayStart())
  const [end, setEnd] = useState(nowLocal())
  const [page, setPage] = useState(1)
  const [asked, setAsked] = useState<{ kind: MediaKind; origin: MediaOrigin; begin: string; end: string } | null>(null)
  const [err, setErr] = useState('')
  const q = useQuery({
    queryKey: ['video', 'media-report', vehicle.id, asked, page],
    queryFn: ({ signal }) => queryMediaReport({ plate: vehicle.plate, vehicleId: vehicle.id, page, ...asked!, begin: toServer(asked!.begin), end: toServer(asked!.end) }, signal),
    enabled: !!asked,
    retry: false,
    staleTime: 30_000,
  })

  const search = () => {
    if (!begin || !end) return setErr('Elige las fechas de inicio y fin.')
    if (begin > end) return setErr('La fecha de inicio no puede ser posterior a la de fin.')
    setErr('')
    setPage(1)
    setAsked({ kind, origin, begin, end })
  }

  return (
    <section aria-label="Medios del vehículo" className="flex flex-col gap-3">
      <h3 className="text-sm font-semibold">Medios del servidor · {vehicleName(vehicle)}</h3>
      <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); search() }}>
        <Select label="Tipo de medio" value={kind} onChange={(e) => setKind(e.target.value as MediaKind)} options={(Object.keys(KIND_LABEL) as MediaKind[]).map((k) => ({ value: k, label: KIND_LABEL[k] }))} />
        <Select label="Origen" value={String(origin)} onChange={(e) => setOrigin(Number(e.target.value) as MediaOrigin)} options={[{ value: '2', label: 'Todos' }, { value: '0', label: 'Normales' }, { value: '1', label: 'De alarma' }]} />
        <Input label="Desde" type="datetime-local" value={begin} onChange={(e) => setBegin(e.target.value)} />
        <Input label="Hasta" type="datetime-local" value={end} onChange={(e) => setEnd(e.target.value)} />
        <div className="sm:col-span-2"><Button type="submit" variant="secondary" loading={q.isFetching}>Buscar medios</Button></div>
      </form>
      {err && <p role="alert" className="text-sm text-danger">{err}</p>}
      {asked && q.isLoading && <Skeleton className="h-24 w-full" />}
      {asked && q.isError && <ErrorState title="No se pudieron consultar los medios" message={errorMessage(q.error)} onRetry={() => void q.refetch()} />}
      {asked && q.data && q.data.items.length === 0 && <EmptyState title="Sin medios" description="No hay archivos de este tipo en el rango elegido. Prueba con otro rango u origen." />}
      {asked && q.data && q.data.items.length > 0 && (
        <>
          <ul>{q.data.items.map((f, i) => <Item key={`${f.url}-${i}`} f={f} kind={asked.kind} devIdno={vehicle.devIdnos[0] ?? ''} />)}</ul>
          <nav aria-label="Páginas de medios" className="flex items-center justify-center gap-2">
            <Button variant="secondary" onClick={() => setPage(page - 1)} disabled={page <= 1}>Anterior</Button>
            <span className="text-sm">Página {q.data.page} de {q.data.totalPages}</span>
            <Button variant="secondary" onClick={() => setPage(page + 1)} disabled={page >= q.data.totalPages}>Siguiente</Button>
          </nav>
        </>
      )}
    </section>
  )
}
