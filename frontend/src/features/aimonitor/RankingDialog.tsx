import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Button } from '../../shared/ui/Button'
import { Dialog } from '../../shared/ui/Dialog'
import { EmptyState } from '../../shared/ui/EmptyState'
import { ErrorState } from '../../shared/ui/ErrorState'
import { Skeleton } from '../../shared/ui/Skeleton'
import type { MonitorVehicle } from '../monitoreo/types'
import { fetchDriverRanking, fetchVehicleRanking } from './api'
import { isRiskCounted } from './engine'
import { RiskBadge } from './RiskBadge'
import type { RiskEntry } from './types'

export interface RankingTarget {
  kind: 'vehicle' | 'driver' | 'safe'
  /** 1-3; -1 = vehículos de seguridad activa. */
  level: number
  title: string
}

const TOP = 10

/** Selección y orden de la clasificación (puro, probado). Vehículos fuera de servicio no cuentan. */
export function buildRanking(list: RiskEntry[], target: RankingTarget, vehicles: ReadonlyMap<number, MonitorVehicle>, onlineOnly: boolean, now = Date.now()): RiskEntry[] {
  let rows = list.filter((e) => target.kind === 'driver' || (vehicles.has(e.id) && isRiskCounted(vehicles.get(e.id)!, now)))
  if (target.kind === 'safe') {
    // Todos los de seguridad activa, también los sin riesgo; orden por puntaje.
    if (onlineOnly) rows = rows.filter((e) => vehicles.get(e.id)?.live.online)
    return [...rows].sort((a, b) => b.score - a.score)
  }
  rows = rows.filter((e) => e.level === target.level)
  if (onlineOnly && target.kind === 'vehicle') rows = rows.filter((e) => vehicles.get(e.id)?.live.online)
  return [...rows].sort((a, b) => b.score - a.score).slice(0, TOP)
}

export function RankingDialog({ target, vehicles, onClose }: { target: RankingTarget | null; vehicles: ReadonlyMap<number, MonitorVehicle>; onClose: () => void }) {
  const [onlineOnly, setOnlineOnly] = useState(false)
  const kind = target?.kind
  const q = useQuery({
    queryKey: ['safety', 'ranking', kind === 'driver' ? 'driver' : 'vehicle'],
    queryFn: ({ signal }) => (kind === 'driver' ? fetchDriverRanking(signal) : fetchVehicleRanking(signal)),
    enabled: !!target,
    // Solo refresca con el diálogo abierto: 10 s; el de seguridad activa, 10 min.
    refetchInterval: kind === 'safe' ? 600_000 : 10_000,
  })
  const rows = useMemo(() => (target && q.data ? buildRanking(q.data, target, vehicles, onlineOnly) : []), [q.data, target, vehicles, onlineOnly])
  const nameOf = (e: RiskEntry) => (target?.kind === 'driver' ? e.name || 'Conductor desconocido' : vehicles.get(e.id)?.plate ?? e.name)
  return (
    <Dialog open={!!target} onClose={onClose} title={target?.title ?? ''} footer={<Button variant="secondary" onClick={onClose}>Cerrar</Button>}>
      {target?.kind !== 'driver' && (
        <div role="group" aria-label="Filtrar por conexión" className="mb-3 flex gap-1">
          <Button variant={onlineOnly ? 'secondary' : 'primary'} aria-pressed={!onlineOnly} onClick={() => setOnlineOnly(false)}>Todos</Button>
          <Button variant={onlineOnly ? 'primary' : 'secondary'} aria-pressed={onlineOnly} onClick={() => setOnlineOnly(true)}>En línea</Button>
        </div>
      )}
      {q.isLoading ? (
        <Skeleton className="h-40 w-full" />
      ) : q.isError ? (
        <ErrorState message={q.error instanceof Error ? q.error.message : 'No se pudo cargar la clasificación.'} onRetry={() => void q.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState title="Sin datos" description="No hay elementos en este nivel de riesgo." />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <caption className="sr-only">{target?.title}</caption>
            <thead>
              <tr className="border-b border-line text-left text-muted">
                <th scope="col" className="py-2 pr-2 font-medium">Puesto</th>
                <th scope="col" className="py-2 pr-2 font-medium">Nivel</th>
                <th scope="col" className="py-2 pr-2 font-medium">{target?.kind === 'driver' ? 'Conductor' : 'Placa'}</th>
                <th scope="col" className="py-2 pr-2 text-right font-medium">Puntaje</th>
                <th scope="col" className="py-2 font-medium">Empresa</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((e, i) => (
                <tr key={e.id} className="border-b border-line">
                  <td className="py-2 pr-2 tabular-nums">{i + 1}</td>
                  <td className="py-2 pr-2"><RiskBadge level={e.level} /></td>
                  <td className="py-2 pr-2">{nameOf(e)}</td>
                  <td className="py-2 pr-2 text-right tabular-nums">{e.score}</td>
                  <td className="py-2">{e.company || vehicles.get(e.id)?.companyName || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Dialog>
  )
}
