import type { ReactNode } from 'react'
import { Copy, X } from 'lucide-react'
import { IconButton } from '../../../shared/ui/IconButton'
import { Tabs } from '../../../shared/ui/Tabs'
import { toast } from '../../../shared/ui/toastStore'
import { useAddress } from '../data/geocode'
import { NETWORK_LABEL, bit, cardinal, displayName, formatCoords, formatDuration, formatKm, formatSpeed } from '../data/normalize'
import { StateBadge } from '../fleet/StateGlyph'
import type { MonitorVehicle } from '../types'

/** Pestaña adicional del panel de detalle (otras features añaden Video, comandos, etc.). */
export interface DetailTab {
  id: string
  label: string
  render: (vehicle: MonitorVehicle) => ReactNode
}

export interface VehicleDetailProps {
  vehicle: MonitorVehicle
  onClose?: () => void
  extraTabs?: DetailTab[]
  /** Acciones bajo el encabezado (botones de otras features). */
  actions?: ReactNode
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  if (children === null || children === undefined || children === '') return null
  return (
    <div className="grid grid-cols-[7rem_1fr] gap-x-3 border-b border-line py-2 text-sm last:border-b-0 sm:grid-cols-[9rem_1fr]">
      <dt className="text-muted">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  )
}

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    toast.success('Posición copiada.')
  } catch {
    toast.error('No se pudo copiar. Selecciona el texto manualmente.')
  }
}

export function VehicleStatusTab({ vehicle: v }: { vehicle: MonitorVehicle }) {
  const l = v.live
  const { address, loading } = useAddress(l.gpsValid ? l.lat : null, l.gpsValid ? l.lng : null, l.address)
  const coords = formatCoords(l.lat, l.lng)
  return (
    <dl>
      <Row label="Estado">
        <div className="flex flex-col gap-1">
          <StateBadge state={l.state} />
          {l.alarms.length > 0 && <span className="text-danger">{l.alarms.join(', ')}</span>}
          {l.info.length > 0 && <span className="text-muted">{l.info.join(' · ')}</span>}
        </div>
      </Row>
      <Row label={l.online ? 'Hora GPS' : 'Último dato'}>{l.gpsTime ? `${l.gpsTime} (hora del servidor)` : 'Sin datos'}</Row>
      <Row label="Dirección">{!l.gpsValid ? (l.online ? 'GPS no válido' : coords ? 'Última posición conocida' : 'Sin posición') : loading ? 'Buscando dirección…' : address ?? 'No disponible'}</Row>
      <Row label="Posición">
        {coords && (
          <span className="flex items-center gap-1">
            <span className="min-w-0 break-all">{coords}</span>
            <IconButton label="Copiar posición" icon={<Copy className="h-4 w-4" />} onClick={() => void copy(coords)} />
          </span>
        )}
      </Row>
      <Row label="Velocidad">{l.online ? formatSpeed(l.speedKmh) : ''}</Row>
      <Row label="Rumbo">{l.online && l.gpsValid ? `${Math.round(l.headingDeg)}° ${cardinal(l.headingDeg)}` : ''}</Row>
      <Row label="ACC">{l.acc === null ? '' : l.acc ? 'Encendido' : 'Apagado'}</Row>
      <Row label="Distancia total">{l.mileageKm !== null ? `${formatKm(l.mileageKm)} km` : ''}</Row>
      <Row label="Conductor">{l.driverName}</Row>
      <Row label="Empresa">{v.companyName}</Row>
      <Row label="Grupo">{v.groupName}</Row>
    </dl>
  )
}

export function VehicleDataTab({ vehicle: v }: { vehicle: MonitorVehicle }) {
  const d = v.live.device
  const usage = ['Normal', 'En reparación', 'Inhabilitado', 'Con atrasos'][v.usageStatus] ?? String(v.usageStatus)
  return (
    <dl>
      <Row label="Dispositivos">{v.devices.map((x) => x.id).join(', ')}</Row>
      <Row label="SIM">{v.devices.map((x) => x.sim).filter(Boolean).join(', ')}</Row>
      <Row label="Canales de video">{v.channelCount > 0 ? `${v.channelCount}${v.channelNames.length ? ` (${v.channelNames.join(', ')})` : ''}` : ''}</Row>
      <Row label="Uso">{usage}</Row>
      <Row label="Servicio hasta">{v.serviceEnd ? new Date(v.serviceEnd).toLocaleDateString('es-CO') : ''}</Row>
      <Row label="Límite velocidad">{v.speedLimit ? `${v.speedLimit} km/h` : ''}</Row>
      {d && (
        <>
          <Row label="Altitud">{d.altitude ? `${d.altitude} m` : ''}</Row>
          <Row label="Satélites">{d.satellites !== null ? d.satellites : ''}</Row>
          <Row label="Red">{d.network !== null ? (NETWORK_LABEL[d.network] ?? '') : ''}</Row>
          <Row label="Combustible">{d.fuel ? d.fuel : ''}</Row>
          <Row label="Temperaturas">{d.temps.length ? d.temps.map((t) => `${t / 10} °C`).join(', ') : ''}</Row>
          <Row label="Detenido hace">{v.live.online && v.live.still && d.parkSeconds > 0 ? formatDuration(d.parkSeconds) : ''}</Row>
          <Row label="Sobre velocidad">{v.live.online ? (bit(d.s1, 14) ? 'Sí' : 'No') : ''}</Row>
        </>
      )}
    </dl>
  )
}

/** Ficha del vehículo: estado, posición, dirección, velocidad, ACC, rumbo, conductor y datos del equipo. */
export function VehicleDetail({ vehicle, onClose, extraTabs = [], actions }: VehicleDetailProps) {
  return (
    <section aria-label={`Detalle de ${displayName(vehicle)}`} className="flex min-h-0 flex-col">
      <header className="flex items-start justify-between gap-2 border-b border-line px-4 py-2">
        <div className="min-w-0">
          <h2 className="truncate text-lg font-semibold">{displayName(vehicle)}</h2>
          <p className="truncate text-sm text-muted">{[vehicle.companyName, vehicle.groupName].filter(Boolean).join(' › ')}</p>
        </div>
        {onClose && <IconButton label="Cerrar detalle" onClick={onClose} icon={<X className="h-5 w-5" />} />}
      </header>
      {actions && <div className="flex flex-wrap gap-2 border-b border-line px-4 py-2">{actions}</div>}
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
        <Tabs
          label="Secciones del detalle"
          tabs={[
            { id: 'estado', label: 'Estado', panel: <VehicleStatusTab vehicle={vehicle} /> },
            { id: 'datos', label: 'Datos', panel: <VehicleDataTab vehicle={vehicle} /> },
            ...extraTabs.map((t) => ({ id: t.id, label: t.label, panel: t.render(vehicle) })),
          ]}
        />
      </div>
    </section>
  )
}
