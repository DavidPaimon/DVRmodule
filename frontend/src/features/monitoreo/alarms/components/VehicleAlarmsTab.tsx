import { useState } from 'react'
import { ShieldAlert } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { Button } from '../../../../shared/ui/Button'
import { Dialog } from '../../../../shared/ui/Dialog'
import { EmptyState } from '../../../../shared/ui/EmptyState'
import { ErrorState } from '../../../../shared/ui/ErrorState'
import { Skeleton } from '../../../../shared/ui/Skeleton'
import { errorMessage } from '../../data/errors'
import type { MonitorVehicle } from '../../types'
import { fetchRiskLevel } from '../api'
import { MAIN_LABELS } from '../catalog/catalog'
import { alarmEngine } from '../engine'
import { startTime, statusLabel, typeLabel } from '../present'
import { useAlarmRev } from '../useAlarmRev'
import { AlarmDetailSheet } from './AlarmDetailSheet'

const LEVEL: Record<number, string> = { 1: 'Nivel 1 (bajo)', 2: 'Nivel 2', 3: 'Nivel 3', 4: 'Nivel 4 (crítico)' }

function RiskDialog({ plate, onClose }: { plate: string; onClose: () => void }) {
  const q = useQuery({ queryKey: ['alarmas', 'risk', plate], queryFn: ({ signal }) => fetchRiskLevel(plate, signal), retry: false })
  const d = q.data
  const rows: Array<[string, string]> = d
    ? [
        ['Empresa', d.enterprise],
        ['Tipo de vehículo', d.carType],
        ['Sustancia', d.chemicalName],
        ['Masa', d.mass],
        ['Tóxica', d.poisonous],
        ['Inflamable', d.inflammable],
        ['Explosiva', d.explosive],
        ['Clima', d.weather],
      ]
    : []
  return (
    <Dialog open onClose={onClose} title={`Nivel de riesgo de ${plate}`} footer={<Button onClick={onClose}>Cerrar</Button>}>
      {q.isLoading ? (
        <Skeleton className="h-24 w-full" />
      ) : q.isError ? (
        <ErrorState title="No se pudo consultar el riesgo" message={errorMessage(q.error)} onRetry={() => void q.refetch()} />
      ) : !d ? (
        <EmptyState title="Sin información de riesgo" description="Este vehículo no tiene datos de nivel de riesgo (solo aplica al transporte de sustancias peligrosas)." />
      ) : (
        <div className="flex flex-col gap-3">
          <p className="flex items-center gap-2 text-base font-semibold">
            <ShieldAlert aria-hidden className="h-5 w-5" /> {LEVEL[d.level] ?? 'Nivel sin clasificar'}
          </p>
          <dl className="grid grid-cols-[7rem_1fr] gap-x-3 gap-y-1 text-sm">
            {rows.filter(([, v]) => v).map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-muted">{k}</dt>
                <dd className="break-words">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </Dialog>
  )
}

/** Pestaña "Alarmas" del detalle de un vehículo: sus alarmas recientes, detalle y nivel de riesgo. */
export function VehicleAlarmsTab({ vehicle }: { vehicle: MonitorVehicle }) {
  const rev = useAlarmRev()
  const [detail, setDetail] = useState<string | null>(null)
  const [risk, setRisk] = useState(false)
  void rev
  const events = alarmEngine.eventsOfVehicle(vehicle.id, vehicle.devIdnos[0] ?? '').slice(0, 20)
  return (
    <div className="flex flex-col gap-3">
      {events.length === 0 ? (
        <EmptyState title="Sin alarmas recientes" description="Este vehículo no ha generado alarmas desde que abriste Monitoreo." />
      ) : (
        <ul>
          {events.map((e) => (
            <li key={e.guid} className="border-b border-line py-2 text-sm last:border-b-0">
              <button type="button" className="min-h-touch w-full text-left" onClick={() => setDetail(e.rowKey)}>
                <span className="block font-medium">{typeLabel(e).text}</span>
                <span className="block text-xs text-muted">
                  {startTime(e)} · {statusLabel(e)} · {MAIN_LABELS[alarmEngine.getRows().find((r) => r.key === e.rowKey)?.main ?? 'other']}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <Button variant="secondary" onClick={() => setRisk(true)}>
        <ShieldAlert className="h-4 w-4" aria-hidden /> Consultar nivel de riesgo
      </Button>
      {risk && <RiskDialog plate={vehicle.plate} onClose={() => setRisk(false)} />}
      <AlarmDetailSheet rowKey={detail} onClose={() => setDetail(null)} />
    </div>
  )
}
