import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, Eye, Maximize2, Minimize2, Pencil, Pin, PinOff, X } from 'lucide-react'
import { IconButton } from '../../../shared/ui/IconButton'
import { Select } from '../../../shared/ui/Select'
import { Button } from '../../../shared/ui/Button'
import { VehicleTreeSelect } from '../../monitoreo/fleet/VehicleTreeSelect'
import { displayName } from '../../monitoreo/data/normalize'
import type { MonitorVehicle } from '../../monitoreo/types'
import { TrackMap, type TrackMapHandle, type TrackLine } from '../map/TrackMap'
import { cleanTitle, MAX_TITLE, MAX_VEHICLES_PER_WINDOW, type WindowConfig } from './groupConfig'
import type { TrailMap } from './trails'
import { trailKey } from './trails'

export interface GroupWindowProps {
  index: number
  config: WindowConfig
  vehicles: MonitorVehicle[]
  trails: TrailMap
  showTrail: boolean
  pinned: boolean
  fullscreen: boolean
  canFloat: boolean
  onTitle: (title: string) => void
  onVehicles: (ids: number[]) => void
  onClose: () => void
  onTogglePin: () => void
  onToggleFullscreen: () => void
}

/** Una ventana del mosaico: cabecera con acciones y un mapa propio con sus vehículos. */
export function GroupWindow(p: GroupWindowProps) {
  const { index, config, vehicles } = p
  const mapRef = useRef<TrackMapHandle>(null)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(config.title)
  const [selected, setSelected] = useState<number | null>(null)
  const empty = config.vehicleIds.length === 0

  useEffect(() => setDraft(config.title), [config.title])
  useEffect(() => {
    const t = setTimeout(() => mapRef.current?.invalidateSize(), 50)
    return () => clearTimeout(t)
  }, [p.pinned, p.fullscreen])

  const lines = useMemo<TrackLine[]>(
    () => (p.showTrail ? vehicles.map((v) => ({ id: String(v.id), points: p.trails[trailKey(index, v.id)] ?? [] })) : []),
    [p.showTrail, p.trails, vehicles, index],
  )
  const withPos = vehicles.filter((v) => v.live.gpsValid && v.live.lat !== null).length

  const commitTitle = () => {
    const t = cleanTitle(draft).trim()
    if (t) p.onTitle(t)
    else setDraft(config.title)
    setEditing(false)
  }

  const header = (
    <div className="flex flex-wrap items-center gap-1 border-b border-line bg-surface px-2 py-1" data-drag-handle>
      {editing ? (
        <form className="flex min-w-0 flex-1 items-center gap-1" onSubmit={(e) => { e.preventDefault(); commitTitle() }}>
          <input aria-label={`Título de la ventana ${index + 1}`} className="min-h-touch min-w-0 flex-1 rounded border border-line bg-surface px-2 text-sm" value={draft} maxLength={MAX_TITLE} onChange={(e) => setDraft(cleanTitle(e.target.value))} autoFocus />
          <IconButton label="Guardar título" icon={<Check className="h-5 w-5" />} type="submit" />
        </form>
      ) : (
        <>
          <h2 className="min-w-0 flex-1 truncate text-sm font-medium" title={config.title}>
            {config.title}
            {!empty && <span className="ml-2 font-normal text-muted">{vehicles.length} vehículos</span>}
          </h2>
          <IconButton label={`Editar título de ${config.title}`} icon={<Pencil className="h-4 w-4" />} onClick={() => setEditing(true)} />
        </>
      )}
      {!empty && <IconButton label="Mejor vista (ver todos los vehículos)" icon={<Eye className="h-4 w-4" />} onClick={() => mapRef.current?.fitAll()} />}
      {p.canFloat && !empty && (
        <IconButton label={p.pinned ? 'Soltar ventana flotante' : 'Fijar como ventana flotante'} aria-pressed={p.pinned} icon={p.pinned ? <PinOff className="h-4 w-4" /> : <Pin className="h-4 w-4" />} onClick={p.onTogglePin} />
      )}
      <IconButton label={p.fullscreen ? 'Salir de pantalla completa' : 'Pantalla completa de la ventana'} aria-pressed={p.fullscreen} icon={p.fullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />} onClick={p.onToggleFullscreen} />
      {!empty && <IconButton label={`Vaciar ${config.title}`} icon={<X className="h-4 w-4" />} onClick={p.onClose} />}
    </div>
  )

  return (
    <section aria-label={config.title} className="flex h-full min-h-0 flex-col overflow-hidden rounded-lg border border-line bg-surface">
      {header}
      {empty ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 p-4 text-center">
          <p className="text-sm text-muted">Esta ventana está vacía. Elige los vehículos que quieres seguir (hasta {MAX_VEHICLES_PER_WINDOW}).</p>
          <VehicleTreeSelect label={`Vehículos de ${config.title}`} title={`Vehículos de ${config.title}`} value={config.vehicleIds} onChange={(ids) => p.onVehicles(ids.slice(0, MAX_VEHICLES_PER_WINDOW))} placeholder="Agregar vehículos" className="w-full max-w-xs" />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-2 border-b border-line p-2 sm:grid-cols-2">
            <VehicleTreeSelect label="Cambiar vehículos" title={`Vehículos de ${config.title}`} value={config.vehicleIds} onChange={(ids) => p.onVehicles(ids.slice(0, MAX_VEHICLES_PER_WINDOW))} />
            <Select
              label="Ir a un vehículo"
              value={selected === null ? '' : String(selected)}
              options={[{ value: '', label: 'Elegir…' }, ...vehicles.map((v) => ({ value: String(v.id), label: displayName(v) }))]}
              onChange={(e) => {
                const id = e.target.value ? Number(e.target.value) : null
                setSelected(id)
                if (id !== null) mapRef.current?.centerOn(id)
              }}
            />
          </div>
          <div className="relative min-h-0 flex-1">
            <TrackMap ref={mapRef} vehicles={vehicles} selectedId={selected} onSelect={(v) => setSelected(v.id)} lines={lines} label={`Mapa de ${config.title}`} />
            {withPos < vehicles.length && (
              <p className="pointer-events-none absolute bottom-2 left-2 z-[500] rounded bg-surface px-2 py-1 text-xs shadow-pop">
                {vehicles.length - withPos} sin posición GPS válida (no se dibujan)
              </p>
            )}
            {vehicles.length === 0 && (
              <div className="absolute inset-0 z-[500] flex flex-col items-center justify-center gap-2 bg-surface/90 p-4 text-center text-sm">
                <p>Ninguno de los vehículos guardados está disponible en tu cuenta.</p>
                <Button variant="secondary" onClick={p.onClose}>Vaciar ventana</Button>
              </div>
            )}
          </div>
        </>
      )}
    </section>
  )
}

