import { useId, useMemo, useState } from 'react'
import { ChevronDown, Search } from 'lucide-react'
import { normalize } from '../lib/normalize'
import { Button } from './Button'
import { Dialog } from './Dialog'
import { ErrorState } from './ErrorState'
import { Skeleton } from './Skeleton'
import { useVehicleOptions, type CompanyOption } from './useVehicleOptions'
import type { VehicleSelection } from './vehicleSelection'

export interface VehiclePickerProps {
  value: VehicleSelection
  onChange: (value: VehicleSelection) => void
  label?: string
  /** Solo empresa/grupo, sin elegir vehículos sueltos. */
  companyOnly?: boolean
}

const MAX_ROWS = 200

function descendants(companies: CompanyOption[], rootId: string): Set<string> {
  const out = new Set([rootId])
  let grew = true
  while (grew) {
    grew = false
    for (const c of companies) {
      if (out.has(c.id) || !out.has(c.parentId)) continue
      out.add(c.id)
      grew = true
    }
  }
  return out
}

export function VehiclePicker({ value, onChange, label = 'Vehículos', companyOnly }: VehiclePickerProps) {
  const [open, setOpen] = useState(false)
  const options = useVehicleOptions()
  const buttonId = useId()
  const companies = useMemo(() => options.data?.companies ?? [], [options.data])
  const name = companies.find((c) => c.id === value.companyId)?.name

  const summary = value.ids.length
    ? `${value.ids.length} ${value.ids.length === 1 ? 'vehículo' : 'vehículos'}`
    : name
      ? `Todos los de ${name}`
      : companyOnly
        ? 'Todas las empresas'
        : 'Todos los vehículos'

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span id={`${buttonId}-l`} className="text-sm font-medium">
        {label}
      </span>
      <button
        id={buttonId}
        aria-labelledby={`${buttonId}-l ${buttonId}-v`}
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="flex min-h-touch w-full items-center justify-between gap-2 rounded border border-line bg-surface px-3 text-left text-base"
      >
        <span id={`${buttonId}-v`} className="min-w-0 truncate">
          {summary}
        </span>
        <ChevronDown aria-hidden className="h-4 w-4 shrink-0 text-muted" />
      </button>
      {open && <PickerDialog value={value} onChange={onChange} onClose={() => setOpen(false)} companyOnly={companyOnly} />}
    </div>
  )
}

function PickerDialog({
  value,
  onChange,
  onClose,
  companyOnly,
}: Pick<VehiclePickerProps, 'value' | 'onChange' | 'companyOnly'> & { onClose: () => void }) {
  const { data, isLoading, isError, refetch } = useVehicleOptions()
  const [companyId, setCompanyId] = useState(value.companyId)
  const [ids, setIds] = useState<Set<number>>(new Set(value.ids))
  const [query, setQuery] = useState('')

  const scope = useMemo(() => (data && companyId ? descendants(data.companies, companyId) : null), [data, companyId])
  const rows = useMemo(() => {
    if (!data) return []
    const q = normalize(query)
    return data.vehicles.filter((v) => (!scope || scope.has(v.companyId)) && (!q || normalize(v.plate).includes(q)))
  }, [data, scope, query])
  const shown = rows.slice(0, MAX_ROWS)

  const toggle = (id: number) =>
    setIds((s) => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })

  const apply = () => {
    onChange({ companyId, ids: companyOnly ? [] : [...ids] })
    onClose()
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={companyOnly ? 'Elegir empresa' : 'Elegir vehículos'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={apply}>{companyOnly || ids.size === 0 ? 'Usar esta selección' : `Usar ${ids.size} seleccionados`}</Button>
        </>
      }
    >
      {isLoading ? (
        <div role="status" aria-label="Cargando vehículos" className="flex flex-col gap-3">
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
        </div>
      ) : isError || !data ? (
        <ErrorState message="No pudimos cargar la lista de vehículos." onRetry={() => void refetch()} />
      ) : (
        <div className="flex flex-col gap-4">
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Empresa o grupo
            <select
              value={companyId}
              onChange={(e) => setCompanyId(e.target.value)}
              className="min-h-touch w-full rounded border border-line bg-surface px-3 text-base font-normal"
            >
              <option value="">Todas</option>
              {data.companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.parentId !== '0' ? '— ' : ''}
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          {!companyOnly && (
            <>
              <label className="flex flex-col gap-1.5 text-sm font-medium">
                Buscar por placa o ID
                <span className="relative">
                  <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    className="min-h-touch w-full rounded border border-line bg-surface pl-9 pr-3 text-base font-normal"
                  />
                </span>
              </label>
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span aria-live="polite" className="text-muted">
                  {rows.length} {rows.length === 1 ? 'vehículo' : 'vehículos'} · {ids.size} seleccionados
                </span>
                <div className="flex gap-2">
                  <button type="button" className="min-h-touch rounded px-2 hover:bg-subtle" onClick={() => setIds(new Set([...ids, ...rows.map((r) => r.id)]))}>
                    Elegir los {rows.length > MAX_ROWS ? 'filtrados' : 'visibles'}
                  </button>
                  <button type="button" className="min-h-touch rounded px-2 hover:bg-subtle" onClick={() => setIds(new Set())}>
                    Quitar todos
                  </button>
                </div>
              </div>
              {rows.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted">Ningún vehículo coincide. Cambia la empresa o la búsqueda.</p>
              ) : (
                <ul className="divide-y divide-line rounded-lg border border-line" aria-label="Vehículos">
                  {shown.map((v) => (
                    <li key={v.id}>
                      <label className="flex min-h-touch cursor-pointer items-center gap-3 px-3 text-sm">
                        <input
                          type="checkbox"
                          checked={ids.has(v.id)}
                          onChange={() => toggle(v.id)}
                          className="h-5 w-5 shrink-0 accent-[rgb(var(--accent))]"
                        />
                        <span className="min-w-0 flex-1 truncate font-medium">{v.plate}</span>
                        <span className="min-w-0 max-w-[45%] truncate text-muted">{v.companyName}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              )}
              {rows.length > MAX_ROWS && <p className="text-sm text-muted">Se muestran los primeros {MAX_ROWS}. Afina la búsqueda para ver el resto.</p>}
              <p className="text-sm text-muted">Sin elegir ninguno se consultan todos los vehículos de la empresa o grupo indicado.</p>
            </>
          )}
        </div>
      )}
    </Dialog>
  )
}
