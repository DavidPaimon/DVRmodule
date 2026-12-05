import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import { Image as ImageIcon, Search, Video } from 'lucide-react'
import { Button } from '../../../shared/ui/Button'
import { DataTable, type Column } from '../../../shared/ui/DataTable'
import { Dialog } from '../../../shared/ui/Dialog'
import { EmptyState } from '../../../shared/ui/EmptyState'
import { Input } from '../../../shared/ui/Input'
import { useMediaQuery } from '../../../shared/lib/useMediaQuery'
import { VehicleTreeSelect } from '../../monitoreo/fleet/VehicleTreeSelect'
import { useMonitorVehicles } from '../../monitoreo/data/useMonitorVehicles'
import { friendlyError } from '../api/errors'
import { endOfDay, formatServer, fromInputValue, startOfDay, toInputValue } from '../lib/dates'
import { useStored } from '../lib/useStored'
import { EvidenceDetail, type EvidenceRef } from './EvidenceDetail'
import { listEvidence, type EvidenceItem, type EvidenceKind } from './api'

const PAGE_SIZE = 25
const TITLES: Record<EvidenceKind, string> = { driver: 'Evidencias de identificación de conductor', operation: 'Evidencias de supervisión de la operación', equipment: 'Evidencias de fallas de equipos' }

/** Centro de evidencias (lista + detalle). Enlace directo: `?guid=…&alarmType=…&time=yyyy-MM-dd HH:mm:ss`. */
export default function EvidenceView({ kind }: { kind: EvidenceKind }) {
  const [params, setParams] = useSearchParams()
  const [saved, save] = useStored<number[]>(`evidence.${kind}.vehicles`, [], (v): v is number[] => Array.isArray(v))
  const [vehicleIds, setVehicleIds] = useState<number[]>(saved)
  const [begin, setBegin] = useState(() => toInputValue(startOfDay(new Date())))
  const [end, setEnd] = useState(() => toInputValue(endOfDay(new Date())))
  const [page, setPage] = useState(1)
  const [submitted, setSubmitted] = useState<{ ids: number[]; begin: Date; end: Date } | null>(null)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState<EvidenceItem | null>(null)
  const { vehicles } = useMonitorVehicles({ poll: false, fleet: { refresh: false } })
  const mobile = useMediaQuery('(max-width: 1023px)')

  const list = useQuery({
    queryKey: ['reproduccion', 'evidenceList', kind, submitted?.ids, submitted?.begin.getTime(), submitted?.end.getTime(), page],
    queryFn: ({ signal }) => listEvidence({ kind, vehicleIds: submitted!.ids, devIdnos: [], plates: vehicles.filter((v) => submitted!.ids.includes(v.id)).map((v) => v.plate), begin: submitted!.begin, end: submitted!.end, page, pageSize: PAGE_SIZE }, signal),
    enabled: !!submitted && vehicles.length > 0,
    retry: false,
    placeholderData: (p) => p,
  })

  const direct: EvidenceRef | null = useMemo(() => {
    const guid = params.get('guid')
    const alarmType = params.get('alarmType')
    const time = params.get('time')
    return guid && alarmType && time ? { guid, alarmType, time } : null
  }, [params])
  const open: EvidenceRef | null = selected ? { guid: selected.guid, alarmType: selected.alarmType, time: selected.time, item: selected } : direct
  const close = () => {
    setSelected(null)
    if (direct) setParams({}, { replace: true })
  }

  const submit = () => {
    const b = fromInputValue(begin)
    const e = fromInputValue(end)
    if (vehicleIds.length === 0) return setError('Elige al menos un vehículo.')
    if (!b || !e) return setError('Indica las dos fechas.')
    if (b.getTime() > e.getTime()) return setError('El fin no puede ser anterior al inicio.')
    setError('')
    setPage(1)
    save(vehicleIds)
    setSubmitted({ ids: vehicleIds, begin: b, end: e })
  }

  const columns: Column<EvidenceItem>[] = [
    { key: 't', header: 'Hora', primary: true, render: (r) => formatServer(r.time, true), sortValue: (r) => r.time },
    { key: 'p', header: 'Vehículo', render: (r) => r.plate || '-', sortValue: (r) => r.plate },
    { key: 'a', header: 'Alarma', render: (r) => r.alarmTypeName },
    { key: 'd', header: 'Conductor', render: (r) => r.driverName || 'Sin identificar' },
    { key: 'm', header: 'Medios', render: (r) => <span className="flex items-center gap-2">{r.hasVideo && <span className="inline-flex items-center gap-1"><Video aria-hidden className="h-4 w-4" />Video</span>}{r.hasImage && <span className="inline-flex items-center gap-1"><ImageIcon aria-hidden className="h-4 w-4" />Imágenes</span>}{!r.hasVideo && !r.hasImage && 'Ninguno'}</span> },
    { key: 's', header: 'Estado', render: (r) => (r.handled ? 'Tramitada' : 'Sin tramitar') },
    { key: 'v', header: 'Detalle', render: (r) => <Button variant="secondary" className="px-3" onClick={() => setSelected(r)} aria-label={`Ver evidencia de ${r.plate} del ${formatServer(r.time, true)}`}>Ver evidencia</Button> },
  ]
  const total = list.data?.total ?? 0
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const detail = open && <EvidenceDetail key={`${open.guid}|${open.time}`} ev={open} isDriver={kind === 'driver'} />

  return (
    <div className="flex flex-col gap-4">
      <h2 className="sr-only">{TITLES[kind]}</h2>
      <form aria-label="Búsqueda de evidencias" className="grid gap-4 rounded border border-line bg-surface p-4 sm:grid-cols-2 xl:grid-cols-4" onSubmit={(e) => { e.preventDefault(); submit() }}>
        <VehicleTreeSelect label="Vehículos" placeholder="Elegir vehículos" value={vehicleIds} onChange={setVehicleIds} />
        <Input label="Desde" type="datetime-local" value={begin} onChange={(e) => setBegin(e.target.value)} />
        <Input label="Hasta" type="datetime-local" value={end} onChange={(e) => setEnd(e.target.value)} error={error || undefined} />
        <div className="flex items-end"><Button type="submit" className="w-full sm:w-auto"><Search aria-hidden className="h-4 w-4" />Buscar evidencias</Button></div>
      </form>

      <div className={open && !mobile ? 'grid gap-4 xl:grid-cols-[minmax(0,1fr)_28rem]' : ''}>
        <div className="min-w-0">
          {!submitted ? (
            <EmptyState title="Busca evidencias" description="Elige los vehículos y el rango de fechas para ver las alarmas con evidencia." />
          ) : (
            <>
              <DataTable
                caption={TITLES[kind]}
                columns={columns}
                rows={list.data?.items ?? []}
                rowKey={(r) => r.guid}
                pageSize={PAGE_SIZE}
                loading={list.isLoading}
                error={list.isError ? friendlyError(list.error, 'No se pudieron cargar las evidencias.') : undefined}
                onRetry={() => void list.refetch()}
                emptyTitle="Sin evidencias"
                emptyDescription="No hay alarmas con evidencia en ese rango."
              />
              {total > PAGE_SIZE && (
                <nav aria-label="Páginas de evidencias" className="mt-3 flex items-center justify-between gap-2">
                  <Button variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>Anterior</Button>
                  <span className="text-sm">Página {page} de {pages} ({total} evidencias)</span>
                  <Button variant="secondary" disabled={page >= pages} onClick={() => setPage(page + 1)}>Siguiente</Button>
                </nav>
              )}
            </>
          )}
        </div>
        {open && !mobile && <aside aria-label="Detalle de la evidencia" className="min-w-0 rounded border border-line p-4">{detail}</aside>}
      </div>
      {mobile && <Dialog open={!!open} onClose={close} title="Evidencia">{detail}</Dialog>}
    </div>
  )
}
