import { useQuery } from '@tanstack/react-query'
import { Plus, Trash2 } from 'lucide-react'
import { Button, Input } from '../../../shared/ui'
import { FormField } from '../../../shared/ui/FormField'
import { useDepartments } from '../../gestion/engine/departments'
import { cmsRead } from '../../gestion/engine/transport'
import type { CustomFieldProps, Row } from '../../gestion/engine/types'

export interface RouteLine {
  place: string
  date: string
}

export const PHONE_RE = /^((\d{11})|(\d{7,8})|(\d{3,4})-(\d{7,8})|(\d{3,4})-(\d{7,8})-(\d{1,4})|(\d{7,8})-(\d{1,4}))$/

function SelectField({ label, hint, error, disabled, value, placeholder, options, onChange }: { label: string; hint?: string; error?: string; disabled: boolean; value: unknown; placeholder: string; options: Array<{ value: string; label: string }>; onChange: (v: string) => void }) {
  return (
    <FormField label={label} error={error} hint={hint}>
      {({ id, describedBy, invalid }) => (
        <select
          id={id}
          aria-describedby={describedBy}
          aria-invalid={invalid || undefined}
          disabled={disabled}
          value={String(value ?? '')}
          onChange={(e) => onChange(e.target.value)}
          className="min-h-touch w-full rounded border border-line bg-surface px-3 text-base text-fg"
        >
          <option value="">{placeholder}</option>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      )}
    </FormField>
  )
}

/** Departamento solicitante: solo departamentos (no empresas raíz), como exige el CMS. */
export function DepartmentField({ field, value, disabled, error, onChange }: CustomFieldProps) {
  const deps = useDepartments()
  const options = (deps.data ?? []).filter((d) => d.level === 2).map((d) => ({ value: d.key, label: d.label }))
  return (
    <SelectField
      label={`${field.label} *`}
      error={error}
      hint={deps.isError ? 'No se pudieron cargar los departamentos.' : field.hint}
      disabled={disabled || deps.isLoading}
      value={value}
      placeholder={deps.isLoading ? 'Cargando…' : options.length ? 'Seleccione…' : 'No hay departamentos'}
      options={options}
      onChange={onChange}
    />
  )
}

/** Tipos de ruta de la empresa del departamento elegido (`getWayBillType`). */
export function RouteTypeField({ field, value, values, disabled, error, onChange }: CustomFieldProps) {
  const dep = String(values.department ?? '')
  const q = useQuery({
    queryKey: ['otros', 'waybill-types', dep],
    queryFn: async () => {
      const r = await cmsRead<Row>('StandardDepAction_getWayBillType', { id: dep })
      return (Array.isArray(r.types) ? (r.types as Row[]) : []).map((t) => ({ value: String(t.id), label: String(t.name ?? t.id) }))
    },
    enabled: Boolean(dep),
    staleTime: 60_000,
  })
  return (
    <SelectField
      label={`${field.label} *`}
      error={error}
      hint={!dep ? 'Elige primero el departamento.' : q.isError ? 'No se pudieron cargar los tipos de ruta.' : undefined}
      disabled={disabled || !dep || q.isLoading}
      value={value}
      placeholder={q.isLoading ? 'Cargando…' : 'Seleccione…'}
      options={q.data ?? []}
      onChange={onChange}
    />
  )
}

/** Itinerario opcional: lugares con hora; si se usa, mínimo dos puntos (salida y llegada). */
export function LinesField({ field, value, disabled, error, onChange }: CustomFieldProps) {
  const lines = (Array.isArray(value) ? value : []) as RouteLine[]
  const set = (i: number, patch: Partial<RouteLine>) => onChange(lines.map((l, k) => (k === i ? { ...l, ...patch } : l)))
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-sm font-medium">{field.label}</legend>
      {lines.length === 0 && <p className="mb-2 text-sm text-muted">Sin itinerario. Si lo agregas, el primer punto es la salida y el último la llegada.</p>}
      <ol className="space-y-3">
        {lines.map((l, i) => (
          <li key={i} className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_12rem_auto]">
            <Input label={`Lugar ${i + 1}`} value={l.place} maxLength={40} disabled={disabled} onChange={(e) => set(i, { place: e.target.value })} />
            <Input label={`Hora ${i + 1}`} type="datetime-local" value={l.date} disabled={disabled} onChange={(e) => set(i, { date: e.target.value })} />
            <Button variant="ghost" className="self-end text-danger" disabled={disabled} aria-label={`Quitar punto ${i + 1}`} onClick={() => onChange(lines.filter((_, k) => k !== i))}>
              <Trash2 aria-hidden className="h-4 w-4" />
            </Button>
          </li>
        ))}
      </ol>
      <Button variant="secondary" className="mt-3" disabled={disabled} onClick={() => onChange([...lines, { place: '', date: '' }])}>
        <Plus aria-hidden className="h-4 w-4" />
        Agregar punto
      </Button>
      {error && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      )}
    </fieldset>
  )
}
