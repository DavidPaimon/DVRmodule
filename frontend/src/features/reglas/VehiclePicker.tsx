import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Checkbox, ErrorState, Input, Select, Skeleton, Button } from '../../shared/ui'
import { normalize } from '../../shared/lib/normalize'
import { errorText, listVehicles } from './api'

const LIMIT = 100

interface Props {
  selected: Set<string>
  onChange: (next: Set<string>) => void
  /** Solo un vehículo a la vez. */
  single?: boolean
}

/** Selector reutilizable: empresa → búsqueda por placa o ID → selección (múltiple o única) con contador. */
export function VehiclePicker({ selected, onChange, single }: Props) {
  const q = useQuery({ queryKey: ['reglas', 'vehicles'], queryFn: listVehicles, staleTime: 5 * 60_000 })
  const [company, setCompany] = useState('')
  const [text, setText] = useState('')

  const filtered = useMemo(() => {
    const data = q.data
    if (!data) return []
    const inScope = new Set<number>()
    if (company) {
      const root = Number(company)
      inScope.add(root)
      let grew = true
      while (grew) {
        grew = false
        for (const c of data.companies) {
          if (c.parentId !== undefined && inScope.has(c.parentId) && !inScope.has(c.id)) {
            inScope.add(c.id)
            grew = true
          }
        }
      }
    }
    const needle = normalize(text.trim())
    return data.vehicles.filter(
      (v) => (!company || (v.companyId !== undefined && inScope.has(v.companyId))) && (needle === '' || normalize(v.name).includes(needle) || normalize(v.id).includes(needle)),
    )
  }, [q.data, company, text])

  if (q.isLoading) return <Skeleton className="h-40 w-full" />
  if (q.isError) return <ErrorState message={errorText(q.error, 'No se pudo cargar la lista de vehículos.')} onRetry={() => void q.refetch()} />

  const shown = filtered.slice(0, LIMIT)
  const toggle = (id: string) => {
    if (single) return onChange(new Set([id]))
    const next = new Set(selected)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    onChange(next)
  }
  const companyOptions = [{ value: '', label: 'Todas las empresas' }, ...(q.data?.companies ?? []).map((c) => ({ value: String(c.id), label: c.name }))]

  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Select label="Empresa" options={companyOptions} value={company} onChange={(e) => setCompany(e.target.value)} />
        <Input label="Buscar por placa o ID" value={text} onChange={(e) => setText(e.target.value)} />
      </div>
      {!single && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span aria-live="polite" className="font-medium">
            {selected.size} {selected.size === 1 ? 'vehículo seleccionado' : 'vehículos seleccionados'}
          </span>
          {filtered.length > 0 && filtered.length <= 500 && (
            <Button variant="ghost" onClick={() => onChange(new Set([...selected, ...filtered.map((v) => v.id)]))}>
              Seleccionar los {filtered.length} de la lista
            </Button>
          )}
          {selected.size > 0 && (
            <Button variant="ghost" onClick={() => onChange(new Set())}>
              Limpiar selección
            </Button>
          )}
        </div>
      )}
      {shown.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted">Ningún vehículo coincide con la búsqueda.</p>
      ) : (
        <ul aria-label="Vehículos" className="max-h-72 divide-y divide-line overflow-y-auto rounded border border-line">
          {shown.map((v) => (
            <li key={v.id} className="px-3">
              {single ? (
                <label className="flex min-h-touch cursor-pointer items-center gap-3 text-sm">
                  <input type="radio" name="vehicle" checked={selected.has(v.id)} onChange={() => toggle(v.id)} className="h-5 w-5 accent-[rgb(var(--accent))]" />
                  <span>{v.name}</span>
                </label>
              ) : (
                <Checkbox label={v.name} checked={selected.has(v.id)} onChange={() => toggle(v.id)} />
              )}
            </li>
          ))}
        </ul>
      )}
      {filtered.length > LIMIT && <p className="text-sm text-muted">Mostrando {LIMIT} de {filtered.length}. Escribe una placa para acotar.</p>}
    </div>
  )
}
