import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Button } from '../../../../shared/ui/Button'
import { Dialog } from '../../../../shared/ui/Dialog'
import { EmptyState } from '../../../../shared/ui/EmptyState'
import { ErrorState } from '../../../../shared/ui/ErrorState'
import { Input } from '../../../../shared/ui/Input'
import { Select } from '../../../../shared/ui/Select'
import { Skeleton } from '../../../../shared/ui/Skeleton'
import { errorMessage } from '../../data/errors'
import { useMonitorVehicles } from '../../data/useMonitorVehicles'
import { VehicleTreeSelect } from '../../fleet/VehicleTreeSelect'
import { queryAlarmHistory, type AlarmHistoryQuery } from '../history'
import { formatDateTime, formatDuration, parseServerTime } from '../time'

const PAGE = 20
const MAX_VEHICLES = 100
const pad = (n: number) => String(n).padStart(2, '0')
const local = (d: Date, h?: string) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${h ?? `${pad(d.getHours())}:${pad(d.getMinutes())}`}`
const toServer = (v: string) => `${v.replace('T', ' ')}:00`

type Asked = Omit<AlarmHistoryQuery, 'page' | 'pageRecords'>

/** Consulta histórica de alarmas por vehículos y rango de fechas (`vehicleAlarmList`). Solo lectura. */
export function AlarmHistoryDialog({ onClose, initialVehicleIds = [] }: { onClose: () => void; initialVehicleIds?: number[] }) {
  const { vehicles } = useMonitorVehicles({ poll: false, fleet: { refresh: false } })
  const [ids, setIds] = useState<number[]>(initialVehicleIds)
  const [begin, setBegin] = useState(local(new Date(), '00:00'))
  const [end, setEnd] = useState(local(new Date()))
  const [handled, setHandled] = useState<'' | '0' | '1'>('')
  const [err, setErr] = useState('')
  const [asked, setAsked] = useState<Asked | null>(null)
  const [page, setPage] = useState(1)
  const q = useQuery({
    queryKey: ['alarmas', 'history', asked, page],
    queryFn: ({ signal }) => queryAlarmHistory({ ...asked!, page, pageRecords: PAGE }, signal),
    enabled: !!asked,
    retry: false,
    staleTime: 30_000,
  })

  const search = () => {
    if (ids.length === 0) return setErr('Elige al menos un vehículo.')
    if (ids.length > MAX_VEHICLES) return setErr(`Elige como máximo ${MAX_VEHICLES} vehículos por consulta.`)
    const b = parseServerTime(toServer(begin))
    const e = parseServerTime(toServer(end))
    if (b === null || e === null) return setErr('Las fechas no son válidas.')
    if (b > e) return setErr('La fecha de inicio no puede ser posterior a la de fin.')
    const byId = new Map(vehicles.map((v) => [v.id, v]))
    const picked = ids.map((i) => byId.get(i)).filter((v) => !!v)
    if (picked.length === 0) return setErr('La lista de vehículos aún se está cargando. Inténtalo de nuevo en unos segundos.')
    setErr('')
    setPage(1)
    setAsked({ plates: picked.map((v) => v!.plate), vehicleIds: picked.map((v) => v!.id), begin: toServer(begin), end: toServer(end), types: [], handled })
  }

  return (
    <Dialog open onClose={onClose} title="Histórico de alarmas" footer={<Button variant="secondary" onClick={onClose}>Cerrar</Button>}>
      <div className="flex flex-col gap-4">
        <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); search() }}>
          <div className="sm:col-span-2"><VehicleTreeSelect label="Vehículos" value={ids} onChange={setIds} title="Vehículos a consultar" minSelected={1} /></div>
          <Input label="Desde" type="datetime-local" value={begin} onChange={(e) => setBegin(e.target.value)} />
          <Input label="Hasta" type="datetime-local" value={end} onChange={(e) => setEnd(e.target.value)} />
          <Select label="Atención" value={handled} onChange={(e) => setHandled(e.target.value as '' | '0' | '1')} options={[{ value: '', label: 'Todas' }, { value: '0', label: 'Sin atender' }, { value: '1', label: 'Atendidas' }]} />
          <div className="flex items-end"><Button type="submit" loading={q.isFetching}>Buscar alarmas</Button></div>
        </form>
        {err && <p role="alert" className="text-sm text-danger">{err}</p>}
        {asked && q.isLoading && <Skeleton className="h-32 w-full" />}
        {asked && q.isError && <ErrorState title="No se pudo consultar el histórico" message={errorMessage(q.error)} onRetry={() => void q.refetch()} />}
        {asked && q.data && q.data.rows.length === 0 && <EmptyState title="Sin alarmas" description="No hay alarmas de estos vehículos en el rango elegido." />}
        {asked && q.data && q.data.rows.length > 0 && (
          <>
            <ul>
              {q.data.rows.map((r, i) => (
                <li key={`${r.guid}-${i}`} className="border-b border-line py-2 text-sm">
                  <p className="font-medium">{r.typeStr || 'Alarma'} · {r.plate}</p>
                  <p className="text-muted">
                    {formatDateTime(r.start)} → {formatDateTime(r.end)} · {r.durationSec !== null ? formatDuration(0, r.durationSec * 1000) : '—'}
                  </p>
                  {r.startPosition && <p className="break-words text-muted">Inicio: {r.startPosition}</p>}
                  {r.info && <p className="break-words">{r.info}</p>}
                  <p>{r.handleStatus === 0 ? 'Sin atender' : `Atendida${r.handleUser ? ` por ${r.handleUser}` : ''}${r.handleTime ? ` el ${formatDateTime(r.handleTime)}` : ''}${r.handleContent ? `: ${r.handleContent}` : ''}`}</p>
                </li>
              ))}
            </ul>
            <nav aria-label="Páginas del histórico" className="flex items-center justify-center gap-2">
              <Button variant="secondary" onClick={() => setPage(page - 1)} disabled={page <= 1}>Anterior</Button>
              <span className="text-sm">Página {q.data.page} de {q.data.totalPages}</span>
              <Button variant="secondary" onClick={() => setPage(page + 1)} disabled={page >= q.data.totalPages}>Siguiente</Button>
            </nav>
          </>
        )}
      </div>
    </Dialog>
  )
}
