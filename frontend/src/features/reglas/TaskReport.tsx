import { useState } from 'react'
import { Search } from 'lucide-react'
import { Button, Input, Select, type Column } from '../../shared/ui'
import { localInputToStamp, nowLocalInput } from '../../shared/lib/datetime'
import { OpsList } from './OpsList'
import { str, type Row } from './ops'

type Kind = 'param' | 'remote'

const col = (key: string, header: string, primary = false): Column<Row> => ({ key, header, primary, render: (r) => str(r[key]) || '—' })

const VIEWS: Record<Kind, Array<{ id: string; label: string; pageType: number; columns: Column<Row>[] }>> = {
  param: [
    { id: 'summary', label: 'Resumen por tarea', pageType: 0, columns: [col('taskName', 'Tarea', true), col('taskTypeStr', 'Tipo'), col('taskTimeStr', 'Hora de la tarea'), col('vehicleNumber', 'Equipos'), col('vehicleSuccess', 'Éxito'), col('vehicleFail', 'Fallo'), col('vehicleUnissued', 'Sin enviar')] },
    { id: 'logs', label: 'Por vehículo', pageType: 1, columns: [col('vehiIdno', 'Vehículo', true), col('taskName', 'Tarea'), col('taskTimeStr', 'Hora de la tarea'), col('runTimeStr', 'Ejecución'), col('statusStr', 'Estado'), col('analyzeContent', 'Detalle')] },
    { id: 'device', label: 'Parámetros por vehículo', pageType: 2, columns: [col('vehiIdno', 'Vehículo', true), col('commandTypeStr', 'Tipo de parámetro'), col('analyzeContent', 'Contenido')] },
  ],
  remote: [
    { id: 'summary', label: 'Resumen por tarea', pageType: 0, columns: [col('taskName', 'Tarea', true), col('companyName', 'Empresa'), col('updateTargetSoftVersion', 'Versión'), col('updateTypeStr', 'Tipo'), col('taskBeginTimeStr', 'Inicio'), col('taskEndTimeStr', 'Fin'), col('vehicleNum', 'Equipos'), col('vehicleSuccess', 'Éxito'), col('vehicleIssued', 'Enviados'), col('vehicleFail', 'Fallo'), col('vehicleUnissued', 'Sin enviar')] },
    { id: 'logs', label: 'Por vehículo', pageType: 1, columns: [col('vehiIdno', 'Vehículo', true), col('updateName', 'Tarea'), col('updateSoft', 'Versión'), col('taskTimeStr', 'Hora de la tarea'), col('runTimeStr', 'Inicio'), col('statusStr', 'Estado'), col('replyTimeStr', 'Fin'), col('versionNew', 'Versión posterior')] },
    { id: 'device', label: 'Por dispositivo', pageType: 2, columns: [col('vehiIdnoDev', 'Vehículo', true), col('updateTypeStrDev', 'Tipo'), col('runTimeStrDev', 'Inicio'), col('versionNewDev', 'Versión posterior')] },
  ],
}

const STATUS = [
  { value: '', label: 'Todos los estados' },
  { value: '1', label: 'Con éxito' },
  { value: '0,3,4', label: 'Sin enviar o en envío' },
  { value: '2,5,6,8,9,10,11,12,13,14,15,16,17,18', label: 'Con fallo' },
]

const DAY = 86_400_000
const MAX_RANGE_DAYS = 31

/**
 * Informe de ejecución de tareas (parámetros o actualización remota): tres vistas, rango de fechas de hasta un mes.
 * Los nombres de los filtros (`startTime`, `endTime`, `vehicle`, `status`, `pageType`) se confirman con datos vivos.
 */
export function TaskReport({ kind }: { kind: Kind }) {
  const views = VIEWS[kind]
  const [viewId, setViewId] = useState(views[0]?.id ?? '')
  const [from, setFrom] = useState(() => nowLocalInput(-24 * 60).slice(0, 10) + 'T00:00')
  const [to, setTo] = useState(() => nowLocalInput().slice(0, 10) + 'T23:59')
  const [vehicle, setVehicle] = useState('')
  const [name, setName] = useState('')
  const [status, setStatus] = useState('')
  const [applied, setApplied] = useState<Record<string, string | number> | null>(null)
  const [error, setError] = useState<string | null>(null)
  const view = views.find((v) => v.id === viewId) ?? views[0]

  const run = (e: React.FormEvent) => {
    e.preventDefault()
    const a = Date.parse(from)
    const b = Date.parse(to)
    if (!(a <= b)) return setError('La fecha final no puede ser anterior a la inicial.')
    if (b - a > MAX_RANGE_DAYS * DAY) return setError('El rango máximo es de un mes.')
    setError(null)
    setApplied({
      pageType: view?.pageType ?? 0,
      startTime: localInputToStamp(from),
      endTime: localInputToStamp(to),
      vehicle: vehicle.trim() || '*',
      [kind === 'param' ? 'name' : 'upgrade']: name.trim() || '*',
      ...(status ? { status } : {}),
    })
  }

  const path = kind === 'param' ? '/paramTaskReportController/list' : '/remoteUpgradeLogController/list'
  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={run} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" noValidate>
        <Select label="Vista" options={views.map((v) => ({ value: v.id, label: v.label }))} value={viewId} onChange={(e) => { setViewId(e.target.value); setApplied(null) }} />
        <Input label="Desde" type="datetime-local" value={from} onChange={(e) => setFrom(e.target.value)} />
        <Input label="Hasta" type="datetime-local" value={to} onChange={(e) => setTo(e.target.value)} />
        <Input label="Vehículo (placa; vacío = todos)" value={vehicle} onChange={(e) => setVehicle(e.target.value)} />
        <Input label="Nombre de la tarea (vacío = todas)" value={name} onChange={(e) => setName(e.target.value)} />
        <Select label="Estado" options={STATUS} value={status} onChange={(e) => setStatus(e.target.value)} />
        <div className="flex items-end">
          <Button type="submit">
            <Search aria-hidden className="h-4 w-4" />
            Consultar
          </Button>
        </div>
      </form>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      {applied ? (
        <OpsList id={`report-${kind}-${viewId}`} caption={`Informe: ${view?.label ?? ''}`} path={path} columns={view?.columns ?? []} params={applied} emptyTitle="Sin resultados en el rango elegido" emptyDescription="Cambia las fechas o quita filtros." />
      ) : (
        <p className="py-6 text-center text-sm text-muted">Elige el rango y pulsa «Consultar». El máximo es un mes.</p>
      )}
    </div>
  )
}
