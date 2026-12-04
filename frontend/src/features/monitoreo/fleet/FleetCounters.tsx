import { useMemo } from 'react'
import { computeCounters } from '../data/filters'
import type { MonitorVehicle } from '../types'

/** Contadores del pie de CMSV6: en línea, conduciendo, alarma, ralentí, parqueado, sin GPS, dañados, total y tasas. */
export function FleetCounters({ vehicles, damageHours = 72, className }: { vehicles: MonitorVehicle[]; damageHours?: number; className?: string }) {
  const c = useMemo(() => computeCounters(vehicles, damageHours), [vehicles, damageHours])
  const items: Array<[string, string]> = [
    ['En línea', String(c.online)],
    ['En movimiento', String(c.moving)],
    ['Con alarma', String(c.alarm)],
    ['Detenidos con ACC', String(c.idle)],
    ['Parqueados', String(c.parked)],
    ['Sin GPS', String(c.invalid)],
    ['Fuera de línea', String(c.offline)],
    [`Dañados (+${damageHours} h)`, String(c.damaged)],
    ['Total', String(c.total)],
    ['Tasa en línea', `${c.onlineRate.toFixed(1)} %`],
  ]
  return (
    <dl aria-label="Resumen de la flota" className={`flex flex-wrap gap-x-5 gap-y-1 text-sm ${className ?? ''}`}>
      {items.map(([k, v]) => (
        <div key={k} className="flex gap-1.5">
          <dt className="text-muted">{k}</dt>
          <dd className="font-medium tabular-nums">{v}</dd>
        </div>
      ))}
    </dl>
  )
}
