import { useMemo, useState } from 'react'
import { Check, Lock, Paperclip, X } from 'lucide-react'
import { mediaUrl } from '../../shared/api/mediaUrl'
import { Button } from '../../shared/ui/Button'
import { IconButton } from '../../shared/ui/IconButton'
import { useAddress } from '../monitoreo/data/geocode'
import { displayName, formatSpeed } from '../monitoreo/data/normalize'
import type { MonitorVehicle } from '../monitoreo/types'
import { alarmName } from './alarmCatalog'
import { formatDateTime } from './format'
import { RiskBadge } from './RiskBadge'
import type { DriverInfo, RiskEntry, SafetyAlarm } from './types'

export interface VehiclePanelProps {
  vehicle: MonitorVehicle
  alarms: SafetyAlarm[]
  risk: RiskEntry | undefined
  driver: DriverInfo | undefined
  canHandle: boolean
  onClose: () => void
  onOpenAlarm: (a: SafetyAlarm) => void
  onHandle: (alarms: SafetyAlarm[]) => void
  onClearAlarms: (guids: string[]) => void
}

/** Panel del vehículo seleccionado: datos, lista de alarmas con filtros y acciones por lote. */
export function VehiclePanel(p: VehiclePanelProps) {
  const { vehicle: v, alarms, driver } = p
  const [checked, setChecked] = useState<string[]>([])
  const [showHandled, setShowHandled] = useState(false)
  const [types, setTypes] = useState<number[]>([])
  const addr = useAddress(v.live.lat, v.live.lng, v.live.address)
  const kinds = useMemo(() => [...new Set(alarms.map((a) => a.kind))], [alarms])
  const visible = alarms
    .filter((a) => (showHandled || !a.handled) && (types.length === 0 || types.includes(a.kind)))
    .sort((a, b) => (b.startAt ?? b.endAt ?? 0) - (a.startAt ?? a.endAt ?? 0))
  const handledCount = alarms.filter((a) => a.handled).length
  const selected = alarms.filter((a) => checked.includes(a.guid) && !a.handled)
  const toggle = (g: string) => setChecked((c) => (c.includes(g) ? c.filter((x) => x !== g) : [...c, g]))
  const driverName = driver?.name || v.live.driverName || 'Conductor desconocido'
  const photo = driver?.licenseSrc ? mediaUrl('alarm-image', { path: driver.licenseSrc, name: 'licencia.jpg' }) : null

  return (
    <div className="flex h-full min-h-0 flex-col" aria-label={`Alarmas de ${displayName(v)}`}>
      <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-2">
        <div className="min-w-0">
          <h2 className="truncate text-lg font-semibold">{displayName(v)}</h2>
          <RiskBadge level={p.risk?.level ?? 0} />
        </div>
        <IconButton label="Cerrar panel" icon={<X className="h-5 w-5" />} onClick={p.onClose} />
      </div>
      <dl className="grid grid-cols-[8rem_1fr] gap-x-2 gap-y-1 px-3 py-2 text-sm">
        <dt className="text-muted">Conductor</dt><dd>{driverName}</dd>
        {photo && (<><dt className="text-muted">Foto</dt><dd><a className="underline" href={photo} target="_blank" rel="noreferrer">Ver foto de la licencia</a></dd></>)}
        <dt className="text-muted">Velocidad</dt><dd>{formatSpeed(v.live.speedKmh)}</dd>
        <dt className="text-muted">Estado GPS</dt><dd>{!v.live.online ? 'Fuera de línea' : v.live.gpsValid ? 'GPS válido' : 'Sin GPS válido'}</dd>
        <dt className="text-muted">Posición</dt><dd className="break-words">{addr.address ?? v.live.address ?? (v.live.lat !== null ? `${v.live.lat.toFixed(6)}, ${v.live.lng?.toFixed(6)}` : '—')}</dd>
      </dl>
      <div className="flex flex-wrap gap-2 border-y border-line px-3 py-2">
        {p.canHandle && <Button variant="secondary" disabled={selected.length === 0} onClick={() => p.onHandle(selected)}>Procesar marcadas ({selected.length})</Button>}
        <Button variant="secondary" disabled={checked.length === 0} onClick={() => { p.onClearAlarms(checked); setChecked([]) }}>Quitar marcadas de la pantalla</Button>
        <Button variant="secondary" disabled={alarms.length === 0} onClick={() => p.onClearAlarms(alarms.map((a) => a.guid))}>Limpiar lista</Button>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 px-3 pt-2 text-sm">
        <p>{alarms.length} eventos ({handledCount} procesados)</p>
        <label className="flex min-h-touch items-center gap-2"><input type="checkbox" className="h-5 w-5 accent-[rgb(var(--accent))]" checked={showHandled} onChange={(e) => setShowHandled(e.target.checked)} />Mostrar procesadas</label>
        <label className="flex min-h-touch items-center gap-2">
          <input type="checkbox" className="h-5 w-5 accent-[rgb(var(--accent))]" checked={checked.length > 0 && checked.length === visible.filter((a) => !a.handled).length} onChange={(e) => setChecked(e.target.checked ? visible.filter((a) => !a.handled).map((a) => a.guid) : [])} />
          Marcar todas
        </label>
      </div>
      {kinds.length > 1 && (
        <details className="px-3 text-sm">
          <summary className="min-h-touch cursor-pointer py-2">Filtrar por tipo ({types.length === 0 ? 'todos' : types.length})</summary>
          <ul>
            {kinds.map((k) => (
              <li key={k}><label className="flex min-h-touch items-center gap-2"><input type="checkbox" className="h-5 w-5 accent-[rgb(var(--accent))]" checked={types.includes(k)} onChange={(e) => setTypes(e.target.checked ? [...types, k] : types.filter((x) => x !== k))} />{alarmName(k)}</label></li>
            ))}
          </ul>
        </details>
      )}
      <ul className="min-h-0 flex-1 overflow-y-auto px-3 pb-3" aria-label="Alarmas">
        {visible.length === 0 && <li className="py-6 text-center text-sm text-muted">No hay alarmas para mostrar.</li>}
        {visible.map((a) => (
          <li key={a.guid} className="flex items-start gap-2 border-b border-line py-2">
            <label className="flex min-h-touch w-9 shrink-0 items-center justify-center">
              {a.handled ? <Lock aria-label="Procesada" className="h-4 w-4" /> : <input type="checkbox" aria-label={`Marcar ${alarmName(a.kind, a.desc)}`} className="h-5 w-5 accent-[rgb(var(--accent))]" checked={checked.includes(a.guid)} onChange={() => toggle(a.guid)} />}
            </label>
            <button type="button" className="min-h-touch min-w-0 flex-1 text-left" onClick={() => p.onOpenAlarm(a)} aria-label={`Ver detalle de ${alarmName(a.kind, a.desc)}`}>
              <span className="flex items-center gap-1 font-medium">{alarmName(a.kind, a.desc)}{a.handled && <Check aria-hidden className="h-4 w-4" />}{a.mediaCount > 0 && <span className="inline-flex items-center gap-0.5 text-xs text-muted"><Paperclip aria-hidden className="h-3 w-3" />{a.mediaCount}</span>}</span>
              <span className="block text-xs text-muted">{formatDateTime(a.startAt ?? a.endAt)}{a.startSpeed !== null && ` · ${a.startSpeed.toFixed(0)} km/h`}{a.endAt === null && ' · en curso'}</span>
              {a.handled && <span className="block text-xs">Procesada{a.handled.content ? `: ${a.handled.content}` : ''}</span>}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
