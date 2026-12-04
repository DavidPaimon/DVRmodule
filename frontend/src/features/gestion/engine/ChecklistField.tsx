import { useMemo, useState } from 'react'
import { FormField } from '../../../shared/ui/FormField'
import { Checkbox, Input } from '../../../shared/ui'
import { normalize } from '../../../shared/lib/normalize'
import { useOptions } from './lookups'
import type { CustomFieldProps, Option, OptionsSource } from './types'

export interface GroupedOption extends Option {
  group?: string
}

/** Selección múltiple con búsqueda; el valor es una lista separada por comas. */
export function ChecklistField({ field, value, disabled, error, onChange, source, options, max }: CustomFieldProps & { source?: OptionsSource; options?: GroupedOption[]; max?: number }) {
  const dyn = useOptions(source)
  const all: GroupedOption[] = useMemo(() => options ?? dyn.data ?? [], [options, dyn.data])
  const [q, setQ] = useState('')
  const chosen = useMemo(() => new Set(String(value ?? '').split(',').filter(Boolean)), [value])
  const shown = useMemo(() => all.filter((o) => !q || normalize(`${o.label} ${o.group ?? ''}`).includes(normalize(q))), [all, q])
  const toggle = (v: string, on: boolean) => {
    const next = new Set(chosen)
    if (on) next.add(v)
    else next.delete(v)
    onChange([...next].join(','))
  }
  return (
    <FormField label={field.label} error={error} hint={max ? `${chosen.size} de ${max} elegidos.` : `${chosen.size} elegidos.`}>
      {({ id }) => (
        <div id={id} role="group" aria-label={field.label} className="rounded border border-line">
          <div className="border-b border-line p-2">
            <Input label="Buscar" type="search" value={q} onChange={(e) => setQ(e.target.value)} disabled={disabled} />
          </div>
          <ul className="max-h-60 overflow-y-auto p-2">
            {dyn.isLoading && !options && <li className="text-sm text-muted">Cargando…</li>}
            {shown.map((o) => (
              <li key={o.value}>
                <Checkbox
                  label={o.group ? `${o.label} (${o.group})` : o.label}
                  checked={chosen.has(o.value)}
                  disabled={disabled || (!chosen.has(o.value) && Boolean(max) && chosen.size >= (max as number))}
                  onChange={(e) => toggle(o.value, e.target.checked)}
                />
              </li>
            ))}
            {!dyn.isLoading && shown.length === 0 && <li className="text-sm text-muted">Sin coincidencias.</li>}
          </ul>
        </div>
      )}
    </FormField>
  )
}
