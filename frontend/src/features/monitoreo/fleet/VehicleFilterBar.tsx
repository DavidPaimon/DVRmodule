import { useState } from 'react'
import { Search, SlidersHorizontal, X } from 'lucide-react'
import { cn } from '../../../shared/lib/cn'
import { Select } from '../../../shared/ui/Select'
import { IconButton } from '../../../shared/ui/IconButton'
import { ACC_FILTER_OPTIONS, STATUS_FILTER_OPTIONS, isFiltering } from '../data/filters'
import type { AccFilter, StatusFilter, Team, VehicleFilters } from '../types'

export interface VehicleFilterBarProps {
  filters: VehicleFilters
  onChange: (patch: Partial<VehicleFilters>) => void
  teams: Team[]
  /** Oculta los desplegables y deja solo el buscador. */
  searchOnly?: boolean
  onReset?: () => void
}

function teamOptions(teams: Team[]): Array<{ value: string; label: string }> {
  const known = new Set(teams.map((t) => t.id))
  const depthOf = (t: Team): number => {
    let d = 0
    let cur: Team | undefined = t
    while (cur && cur.parentId !== null && known.has(cur.parentId) && d < 10) {
      cur = teams.find((x) => x.id === cur?.parentId)
      d++
    }
    return d
  }
  return [
    { value: '', label: 'Todas las empresas y grupos' },
    ...[...teams]
      .sort((a, b) => a.name.localeCompare(b.name, 'es', { numeric: true }))
      .map((t) => ({ value: String(t.id), label: `${'· '.repeat(depthOf(t))}${t.name}` })),
  ]
}

/** Buscador + filtros (estado, ACC, empresa/grupo). Controlado: no guarda estado propio. */
export function VehicleFilterBar({ filters, onChange, teams, searchOnly, onReset }: VehicleFilterBarProps) {
  const [open, setOpen] = useState(false)
  const active = (filters.status !== 'all' ? 1 : 0) + (filters.acc !== 'all' ? 1 : 0) + (filters.teamId !== null ? 1 : 0)
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-1">
      <div className="relative min-w-0 flex-1">
        <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
        <input
          type="search"
          aria-label="Buscar vehículo"
          placeholder="Placa, empresa, dispositivo o conductor"
          value={filters.query}
          onChange={(e) => onChange({ query: e.target.value })}
          className="min-h-touch w-full rounded border border-line bg-surface pl-9 pr-3 text-base text-fg placeholder:text-muted"
        />
      </div>
      {!searchOnly && (
        <IconButton
          label={active ? `Filtros (${active} activos)` : 'Filtros'}
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          className={cn(active > 0 && 'text-accent')}
          icon={<SlidersHorizontal className="h-5 w-5" />}
        />
      )}
      </div>
      {!searchOnly && open && (
        <div className="grid grid-cols-2 gap-2">
          <Select
            label="Estado"
            value={filters.status}
            options={[...STATUS_FILTER_OPTIONS]}
            onChange={(e) => onChange({ status: e.target.value as StatusFilter })}
          />
          <Select label="ACC" value={filters.acc} options={[...ACC_FILTER_OPTIONS]} onChange={(e) => onChange({ acc: e.target.value as AccFilter })} />
          <Select
            className="col-span-2"
            label="Empresa o grupo"
            value={filters.teamId === null ? '' : String(filters.teamId)}
            options={teamOptions(teams)}
            onChange={(e) => onChange({ teamId: e.target.value === '' ? null : Number(e.target.value) })}
          />
        </div>
      )}
      {onReset && isFiltering(filters) && (
        <button type="button" onClick={onReset} className="inline-flex min-h-touch items-center gap-1.5 self-start text-sm text-accent hover:underline">
          <X aria-hidden className="h-4 w-4" />
          Quitar filtros
        </button>
      )}
    </div>
  )
}

