import { RiskBadge } from './RiskBadge'
import { alarmName } from './alarmCatalog'
import { formatDateTime } from './format'
import type { MonitorVehicle } from '../monitoreo/types'
import { displayName } from '../monitoreo/data/normalize'
import type { RiskEntry, SafetyAlarm, VehicleRow } from './types'

export interface TableRow {
  row: VehicleRow
  vehicle: MonitorVehicle
  last: SafetyAlarm | undefined
  risk: RiskEntry | undefined
  driver: string
}

export function lastAlarm(alarms: SafetyAlarm[]): SafetyAlarm | undefined {
  return [...alarms].sort((a, b) => (b.startAt ?? b.endAt ?? 0) - (a.startAt ?? a.endAt ?? 0))[0]
}

interface Props {
  rows: TableRow[]
  selectedId: number | null
  checked: number[]
  onCheck: (ids: number[]) => void
  onSelect: (vehicleId: number) => void
  isDesktop: boolean
}

const position = (r: TableRow) => r.vehicle.live.address ?? r.last?.startPos ?? '—'

/** Tabla de vehículos con alarma (máx. 50): tabla en PC, tarjetas en móvil. */
export function AlarmTable({ rows, selectedId, checked, onCheck, onSelect, isDesktop }: Props) {
  const toggle = (id: number) => onCheck(checked.includes(id) ? checked.filter((x) => x !== id) : [...checked, id])
  if (!isDesktop) {
    return (
      <ul className="flex flex-col gap-2" aria-label="Vehículos con alarmas">
        {rows.map((r) => (
          <li key={r.vehicle.id} className={`flex items-start gap-2 rounded-lg border bg-surface p-2 ${r.vehicle.id === selectedId ? 'border-accent' : 'border-line'}`}>
            <input type="checkbox" aria-label={`Marcar ${displayName(r.vehicle)}`} className="mt-3 h-5 w-5 accent-[rgb(var(--accent))]" checked={checked.includes(r.vehicle.id)} onChange={() => toggle(r.vehicle.id)} />
            <button type="button" className="min-h-touch min-w-0 flex-1 text-left" onClick={() => onSelect(r.vehicle.id)}>
              <span className="flex items-center justify-between gap-2"><span className="font-medium">{displayName(r.vehicle)}{r.row.fresh && <span className="ml-2 text-xs text-accent">Nueva</span>}</span><RiskBadge level={r.risk?.level ?? 0} /></span>
              <span className="block text-sm">{r.last ? alarmName(r.last.kind, r.last.desc) : '—'}</span>
              <span className="block text-xs text-muted">{r.driver} · {formatDateTime(r.last?.startAt)}</span>
            </button>
          </li>
        ))}
      </ul>
    )
  }
  return (
    <div className="overflow-x-auto rounded-lg border border-line bg-surface">
      <table className="w-full text-sm">
        <caption className="sr-only">Vehículos con alarmas de seguridad activa, la más reciente primero</caption>
        <thead>
          <tr className="border-b border-line text-left text-muted">
            <th scope="col" className="w-10 px-2 py-2"><input type="checkbox" aria-label="Marcar todos" className="h-5 w-5 accent-[rgb(var(--accent))]" checked={rows.length > 0 && checked.length === rows.length} onChange={(e) => onCheck(e.target.checked ? rows.map((r) => r.vehicle.id) : [])} /></th>
            {['Nivel de riesgo', 'Placa', 'Empresa', 'Conductor', 'Posición', 'Última alarma', 'Información', 'Inicio', 'Fin'].map((h) => <th key={h} scope="col" className="px-2 py-2 font-medium">{h}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.vehicle.id} className={`border-b border-line hover:bg-subtle ${r.vehicle.id === selectedId ? 'bg-subtle' : ''}`}>
              <td className="px-2"><input type="checkbox" aria-label={`Marcar ${displayName(r.vehicle)}`} className="h-5 w-5 accent-[rgb(var(--accent))]" checked={checked.includes(r.vehicle.id)} onChange={() => toggle(r.vehicle.id)} /></td>
              <td className="px-2"><RiskBadge level={r.risk?.level ?? 0} />{r.row.fresh && <span className="ml-2 text-xs text-accent">Nueva</span>}</td>
              <td className="px-2"><button type="button" className="min-h-touch font-medium underline" onClick={() => onSelect(r.vehicle.id)} aria-label={`Abrir alarmas de ${displayName(r.vehicle)}`}>{displayName(r.vehicle)}</button></td>
              <td className="px-2">{r.vehicle.companyName || r.vehicle.teamName}</td>
              <td className="px-2">{r.driver}</td>
              <td className="max-w-56 truncate px-2" title={position(r)}>{position(r)}</td>
              <td className="px-2">{r.last ? alarmName(r.last.kind, r.last.desc) : '—'}</td>
              <td className="max-w-40 truncate px-2">{r.last?.info && r.last.info !== '0' ? r.last.info : '—'}</td>
              <td className="whitespace-nowrap px-2">{formatDateTime(r.last?.startAt)}</td>
              <td className="whitespace-nowrap px-2">{formatDateTime(r.last?.endAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
