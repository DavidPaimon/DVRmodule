import { useId, useMemo, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '../../../shared/lib/cn'
import { Button } from '../../../shared/ui/Button'
import { Dialog } from '../../../shared/ui/Dialog'
import { displayName } from '../data/normalize'
import { useMonitorVehicles } from '../data/useMonitorVehicles'
import { VehicleTree } from './VehicleTree'

export interface VehicleTreeSelectProps {
  /** Ids de vehículo seleccionados (`Vehicle.id`). */
  value: number[]
  onChange: (ids: number[]) => void
  /** false = un solo vehículo. Por defecto true. */
  multiple?: boolean
  label: string
  placeholder?: string
  /** Título del diálogo (por defecto "Seleccionar vehículos"). */
  title?: string
  disabled?: boolean
  error?: string
  className?: string
  /** Mínimo de vehículos para poder aceptar (por defecto 0). */
  minSelected?: number
}

/**
 * Selector de vehículos en diálogo para formularios de otras features.
 * Edita una copia y solo confirma con "Aceptar"; con `multiple={false}` un clic en el vehículo confirma.
 */
export function VehicleTreeSelect({ value, onChange, multiple = true, label, placeholder = 'Elegir vehículos', title, disabled, error, className, minSelected = 0 }: VehicleTreeSelectProps) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<number[]>(value)
  const labelId = useId()
  const { vehicles } = useMonitorVehicles({ poll: false, fleet: { refresh: false } })
  const byId = useMemo(() => new Map(vehicles.map((v) => [v.id, v])), [vehicles])

  const summary = (() => {
    if (value.length === 0) return placeholder
    const names = value.map((id) => byId.get(id)).filter((v) => !!v).map((v) => displayName(v))
    if (value.length === 1) return names[0] ?? '1 vehículo'
    return `${value.length} vehículos`
  })()

  const openDialog = () => {
    setDraft(value)
    setOpen(true)
  }
  const confirm = (ids: number[]) => {
    onChange(ids)
    setOpen(false)
  }

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <span id={labelId} className="text-sm font-medium">{label}</span>
      <button
        type="button"
        aria-labelledby={labelId}
        aria-haspopup="dialog"
        disabled={disabled}
        onClick={openDialog}
        className={cn('flex min-h-touch w-full items-center justify-between gap-2 rounded border bg-surface px-3 text-left text-base disabled:opacity-60', error ? 'border-danger' : 'border-line', value.length === 0 && 'text-muted')}
      >
        <span className="min-w-0 truncate">{summary}</span>
        <ChevronDown aria-hidden className="h-4 w-4 shrink-0 text-muted" />
      </button>
      {error && <p className="text-sm text-danger">{error}</p>}
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={title ?? (multiple ? 'Seleccionar vehículos' : 'Seleccionar vehículo')}
        footer={multiple ? (
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button variant="secondary" onClick={() => setDraft([])} disabled={draft.length === 0}>Limpiar</Button>
            <Button onClick={() => confirm(draft)} disabled={draft.length < minSelected}>Aceptar ({draft.length})</Button>
          </>
        ) : (
          <Button variant="secondary" onClick={() => setOpen(false)}>Cancelar</Button>
        )}
      >
        <div className="-mx-5 -my-4 flex h-[70vh] flex-col">
          {multiple ? (
            <VehicleTree label={label} poll={false} checkedIds={draft} onCheckedChange={setDraft} className="h-full" />
          ) : (
            <VehicleTree label={label} poll={false} selectedId={value[0] ?? null} onSelect={(v) => confirm([v.id])} className="h-full" />
          )}
        </div>
      </Dialog>
    </div>
  )
}
