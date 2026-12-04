import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'
import { ChevronDown, ChevronRight, Inbox, SearchX } from 'lucide-react'
import { cn } from '../../../shared/lib/cn'
import { EmptyState } from '../../../shared/ui/EmptyState'
import { ErrorState } from '../../../shared/ui/ErrorState'
import { Skeleton } from '../../../shared/ui/Skeleton'
import { DEFAULT_FILTERS, filterVehicles, isFiltering } from '../data/filters'
import { errorMessage } from '../data/errors'
import { STATE_LABEL, displayName, formatSpeed } from '../data/normalize'
import { useMonitorVehicles } from '../data/useMonitorVehicles'
import type { MonitorVehicle, Team, VehicleFilters } from '../types'
import { StateGlyph } from './StateGlyph'
import { VehicleFilterBar } from './VehicleFilterBar'
import { buildTreeRows, type TreeRow } from './treeRows'

export interface VehicleTreeProps {
  selectedId?: number | null
  /** Se llama al pulsar un vehículo. */
  onSelect?: (vehicle: MonitorVehicle) => void
  /** Con `onCheckedChange` aparecen casillas (vehículo y equipo) y el árbol se vuelve de selección múltiple. */
  checkedIds?: readonly number[]
  onCheckedChange?: (ids: number[]) => void
  /** Filtros controlados; sin ellos el árbol lleva los suyos. */
  filters?: VehicleFilters
  onFiltersChange?: (patch: Partial<VehicleFilters>) => void
  onResetFilters?: () => void
  /** Fuente de datos propia (por defecto flota + estado en vivo de los hooks). */
  vehicles?: MonitorVehicle[]
  teams?: Team[]
  /** false = no programa sondeo propio (ya lo hace otro componente). */
  poll?: boolean
  className?: string
  /** Texto accesible del árbol. */
  label?: string
}

const ROW_H = 44

function TriCheck({ checked, partial, label, onChange }: { checked: boolean; partial: boolean; label: string; onChange: () => void }) {
  return (
    <span className="flex h-11 w-9 shrink-0 items-center justify-center" onClick={(e) => e.stopPropagation()}>
      <input
        type="checkbox"
        aria-label={label}
        checked={checked}
        ref={(el) => {
          if (el) el.indeterminate = partial && !checked
        }}
        onChange={onChange}
        className="h-5 w-5 accent-[rgb(var(--accent))]"
      />
    </span>
  )
}

/**
 * Árbol empresa → grupo → vehículo, virtualizado (900+ vehículos), con búsqueda, filtros y contadores.
 * Úsalo tal cual (selección simple) o con `checkedIds`/`onCheckedChange` (selección múltiple).
 */
export function VehicleTree({
  selectedId = null, onSelect, checkedIds, onCheckedChange, filters: filtersProp, onFiltersChange, onResetFilters,
  vehicles: vehiclesProp, teams: teamsProp, poll = true, className, label = 'Vehículos',
}: VehicleTreeProps) {
  const own = useMonitorVehicles({ enabled: !vehiclesProp, poll, fleet: { enabled: !vehiclesProp, refresh: poll } })
  const all = vehiclesProp ?? own.vehicles
  const teams = teamsProp ?? own.teams

  const [localFilters, setLocalFilters] = useState<VehicleFilters>(DEFAULT_FILTERS)
  const filters = filtersProp ?? localFilters
  const patchFilters = onFiltersChange ?? ((p: Partial<VehicleFilters>) => setLocalFilters((f) => ({ ...f, ...p })))
  const reset = onResetFilters ?? (() => (onFiltersChange ? onFiltersChange(DEFAULT_FILTERS) : setLocalFilters(DEFAULT_FILTERS)))

  const [expanded, setExpanded] = useState<ReadonlySet<number>>(new Set())
  const filtering = isFiltering(filters)
  const visible = useMemo(() => filterVehicles(all, filters, teams), [all, filters, teams])
  const rows = useMemo(() => buildTreeRows(teams, visible, expanded, filtering), [teams, visible, expanded, filtering])
  const checked = useMemo(() => new Set(checkedIds ?? []), [checkedIds])
  const checkable = !!onCheckedChange

  const scrollRef = useRef<HTMLDivElement>(null)
  const virtualizer = useVirtualizer({ count: rows.length, getScrollElement: () => scrollRef.current, estimateSize: () => ROW_H, overscan: 8 })
  const [activeKey, setActiveKey] = useState<string | null>(null)

  // Al seleccionar desde fuera (mapa, tabla) se abren sus equipos y se muestra la fila.
  const lastRevealed = useRef<number | null>(null)
  useEffect(() => {
    if (selectedId === null || lastRevealed.current === selectedId) return
    const v = all.find((x) => x.id === selectedId)
    if (!v) return
    lastRevealed.current = selectedId
    const chain: number[] = []
    let cur: Team | undefined = teams.find((t) => t.id === v.teamId)
    for (let i = 0; cur && i < 20; i++) {
      chain.push(cur.id)
      const parentId: number | null = cur.parentId
      cur = parentId === null ? undefined : teams.find((t) => t.id === parentId)
    }
    setExpanded((prev) => (chain.every((id) => prev.has(id)) ? prev : new Set([...prev, ...chain])))
  }, [selectedId, all, teams])
  useEffect(() => {
    if (selectedId === null) return
    const idx = rows.findIndex((r) => r.kind === 'vehicle' && r.vehicle.id === selectedId)
    if (idx >= 0) virtualizer.scrollToIndex(idx, { align: 'auto' })
    // Solo al cambiar la selección o abrirse equipos; no en cada refresco de estado.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, expanded])

  const toggleTeam = useCallback((id: number) => setExpanded((prev) => {
    const next = new Set(prev)
    if (!next.delete(id)) next.add(id)
    return next
  }), [])

  const toggleChecked = (ids: number[], allOn: boolean) => {
    const next = new Set(checked)
    for (const id of ids) {
      if (allOn) next.delete(id)
      else next.add(id)
    }
    onCheckedChange?.([...next])
  }

  const activate = (row: TreeRow) => {
    setActiveKey(row.key)
    if (row.kind === 'team') toggleTeam(row.team.id)
    else if (checkable && !onSelect) toggleChecked([row.vehicle.id], checked.has(row.vehicle.id))
    else onSelect?.(row.vehicle)
  }

  const onKeyDown = (e: KeyboardEvent) => {
    const idx = Math.max(0, rows.findIndex((r) => r.key === activeKey))
    const move = (to: number) => {
      const target = rows[Math.min(rows.length - 1, Math.max(0, to))]
      if (!target) return
      e.preventDefault()
      setActiveKey(target.key)
      virtualizer.scrollToIndex(rows.indexOf(target))
      requestAnimationFrame(() => scrollRef.current?.querySelector<HTMLElement>(`[data-key="${target.key}"]`)?.focus())
    }
    const row = rows[idx]
    if (e.key === 'ArrowDown') move(idx + 1)
    else if (e.key === 'ArrowUp') move(idx - 1)
    else if (e.key === 'Home') move(0)
    else if (e.key === 'End') move(rows.length - 1)
    else if (e.key === 'ArrowRight' && row?.kind === 'team' && !row.expanded) {
      e.preventDefault()
      toggleTeam(row.team.id)
    } else if (e.key === 'ArrowLeft' && row?.kind === 'team' && row.expanded && !filtering) {
      e.preventDefault()
      toggleTeam(row.team.id)
    } else if ((e.key === 'Enter' || e.key === ' ') && row && (e.target as HTMLElement).dataset.key) {
      e.preventDefault()
      activate(row)
    }
  }

  const onlineCount = visible.filter((v) => v.live.online).length
  let body
  if (!vehiclesProp && own.isLoading) {
    body = (
      <div role="status" aria-label="Cargando vehículos" className="flex flex-col gap-2 p-3">
        {Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-9 w-full" />)}
      </div>
    )
  } else if (!vehiclesProp && own.isError) {
    body = <ErrorState title="No pudimos cargar los vehículos" message={errorMessage(own.error)} onRetry={() => void own.refetchFleet()} />
  } else if (all.length === 0) {
    body = <EmptyState icon={<Inbox className="h-8 w-8" />} title="Sin vehículos" description="Tu cuenta no tiene vehículos asignados." />
  } else if (rows.length === 0) {
    body = (
      <EmptyState
        icon={<SearchX className="h-8 w-8" />}
        title="Ningún vehículo coincide"
        description="Prueba con otra búsqueda o quita los filtros."
      />
    )
  } else {
    body = (
      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto" onKeyDown={onKeyDown}>
        <div role="tree" aria-label={label} aria-multiselectable={checkable || undefined} style={{ height: virtualizer.getTotalSize(), position: 'relative' }}>
          {virtualizer.getVirtualItems().map((item) => {
            const row = rows[item.index]
            if (!row) return null
            const style = { position: 'absolute' as const, top: 0, left: 0, right: 0, height: ROW_H, transform: `translateY(${item.start}px)`, paddingLeft: 8 + row.depth * 16 }
            const isActive = (activeKey ?? rows[0]?.key) === row.key
            if (row.kind === 'team') {
              const ids = row.vehicleIds
              const n = ids.filter((id) => checked.has(id)).length
              return (
                <div
                  key={row.key} data-key={row.key} role="treeitem" aria-level={row.depth + 1} aria-expanded={row.expanded}
                  aria-label={`${row.team.name}, ${row.online} en línea de ${row.total}`}
                  tabIndex={isActive ? 0 : -1} style={style} onClick={() => activate(row)}
                  className="flex cursor-pointer items-center gap-1 border-b border-line pr-2 text-sm font-medium hover:bg-subtle focus-visible:bg-subtle"
                >
                  {row.expanded ? <ChevronDown aria-hidden className="h-4 w-4 shrink-0 text-muted" /> : <ChevronRight aria-hidden className="h-4 w-4 shrink-0 text-muted" />}
                  {checkable && <TriCheck label={`Seleccionar todos en ${row.team.name}`} checked={ids.length > 0 && n === ids.length} partial={n > 0} onChange={() => toggleChecked(ids, n === ids.length)} />}
                  <span className="min-w-0 flex-1 truncate">{row.team.name}</span>
                  <span className="shrink-0 text-xs font-normal text-muted">{row.online}/{row.total}</span>
                </div>
              )
            }
            const v = row.vehicle
            const sel = v.id === selectedId
            const stateText = v.live.state === 'moving' ? formatSpeed(v.live.speedKmh) : STATE_LABEL[v.live.state]
            return (
              <div
                key={row.key} data-key={row.key} role="treeitem" aria-level={row.depth + 1} aria-selected={checkable ? checked.has(v.id) : sel}
                aria-label={`${displayName(v)}, ${STATE_LABEL[v.live.state]}`}
                tabIndex={isActive ? 0 : -1} style={style} onClick={() => activate(row)}
                className={cn('flex cursor-pointer items-center gap-2 border-b border-line pr-3 text-sm hover:bg-subtle focus-visible:bg-subtle', sel && 'bg-subtle font-semibold')}
              >
                {checkable && <TriCheck label={`Seleccionar ${displayName(v)}`} checked={checked.has(v.id)} partial={false} onChange={() => toggleChecked([v.id], checked.has(v.id))} />}
                <StateGlyph state={v.live.state} size={18} heading={v.live.headingDeg} />
                <span className="min-w-0 flex-1 truncate">{displayName(v)}</span>
                <span className="shrink-0 text-xs text-muted">{stateText}</span>
              </div>
            )
          })}
        </div>
      </div>
    )
  }

  return (
    <div className={cn('flex min-h-0 flex-col', className)}>
      <div className="flex flex-col gap-2 border-b border-line p-3">
        <VehicleFilterBar filters={filters} onChange={patchFilters} teams={teams} onReset={reset} />
        {all.length > 0 && (
          <p aria-live="polite" className="text-xs text-muted">
            {visible.length === all.length ? `${all.length} vehículos` : `${visible.length} de ${all.length} vehículos`} · {onlineCount} en línea
            {checkable && ` · ${checked.size} seleccionados`}
          </p>
        )}
      </div>
      {body}
    </div>
  )
}
