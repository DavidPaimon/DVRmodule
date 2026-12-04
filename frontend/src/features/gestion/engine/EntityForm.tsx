import { useState, type ReactNode } from 'react'
import { Checkbox, Input, PasswordInput, Select, Skeleton } from '../../../shared/ui'
import { FormSection } from '../../../shared/ui/FormDialog'
import { Textarea } from '../../../shared/ui/Textarea'
import { useOptions } from './lookups'
import type { Field, Mode, Option, Values } from './types'

export interface EntityFormProps {
  fields: Field[]
  values: Values
  errors: Record<string, string>
  mode: Mode
  onChange: (name: string, value: unknown) => void
}

function FieldControl({ field, value, values, error, mode, onChange }: { field: Field; value: unknown; values: Values; error?: string; mode: Mode; onChange: (v: unknown) => void }) {
  const source = field.type === 'company' ? 'companies' : field.source
  const dynamic = useOptions(source)
  const disabled = mode === 'view' || (field.createOnly && mode === 'edit')
  const str = value === undefined || value === null ? '' : String(value)
  const common = { label: field.label + (field.required === true || (field.required === 'create' && mode === 'create') ? ' *' : ''), error, disabled, hint: field.hint }

  if (field.type === 'custom' && field.render) return <>{field.render({ field, value, values, mode, disabled: Boolean(disabled), error, onChange })}</>
  if (field.type === 'checkbox') return <Checkbox label={field.label} checked={Boolean(value)} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
  if (field.type === 'textarea') {
    return <Textarea {...common} value={str} maxLength={field.maxLength} onChange={(e) => onChange(e.target.value)} />
  }
  if (field.type === 'select' || field.type === 'company') {
    const options: Option[] = field.options ?? dynamic.data ?? []
    // Si el valor actual no está en la lista (p. ej. aún cargando), se conserva visible.
    const known = options.some((o) => o.value === str)
    const all: Option[] = [{ value: '', label: dynamic.isLoading ? 'Cargando…' : 'Seleccione…' }, ...(str && !known ? [{ value: str, label: str }] : []), ...options]
    return <Select {...common} options={all} value={str} onChange={(e) => onChange(e.target.value)} />
  }
  if (field.type === 'password') {
    return (
      <PasswordInput
        {...common}
        autoComplete="new-password"
        value={str}
        maxLength={field.maxLength}
        hint={field.hint ?? (mode === 'edit' ? 'Déjala vacía para conservar la actual.' : undefined)}
        onChange={(e) => onChange(e.target.value)}
      />
    )
  }
  const htmlType: Record<string, string> = { text: 'text', number: 'number', date: 'date', datetime: 'datetime-local', email: 'email', phone: 'tel', url: 'url' }
  const inputType = htmlType[field.type] ?? 'text'
  return (
    <Input
      {...common}
      type={inputType}
      value={str}
      maxLength={field.type === 'number' ? undefined : field.maxLength}
      step={field.type === 'number' ? 'any' : undefined}
      inputMode={field.type === 'number' ? 'decimal' : undefined}
      autoComplete="off"
      onChange={(e) => onChange(e.target.value)}
    />
  )
}

export function EntityForm({ fields, values, errors, mode, onChange }: EntityFormProps): ReactNode {
  const [showAdvanced, setShowAdvanced] = useState(false)
  const visible = fields.filter((f) => !f.only || f.only === mode)
  const sections: Array<{ title?: string; items: Field[] }> = []
  for (const f of visible.filter((x) => !x.advanced)) {
    const last = sections[sections.length - 1]
    if (last && last.title === f.section) last.items.push(f)
    else sections.push({ title: f.section, items: [f] })
  }
  const advanced = visible.filter((f) => f.advanced)
  const render = (f: Field) => (
    <div key={f.name} className={f.wide || f.type === 'textarea' ? 'min-w-0 sm:col-span-2' : 'min-w-0'}>
      <FieldControl field={f} value={values[f.name]} values={values} error={errors[f.name]} mode={mode} onChange={(v) => onChange(f.name, v)} />
    </div>
  )
  return (
    <div>
      {sections.map((s, i) => (
        <FormSection key={`${s.title ?? ''}-${i}`} title={s.title}>
          {s.items.map(render)}
        </FormSection>
      ))}
      {advanced.length > 0 && (
        <div className="mt-2 border-t border-line pt-3">
          <button
            type="button"
            aria-expanded={showAdvanced}
            onClick={() => setShowAdvanced((v) => !v)}
            className="min-h-touch text-sm font-medium text-accent hover:underline"
          >
            {showAdvanced ? 'Ocultar más opciones' : 'Más opciones'}
          </button>
          {showAdvanced && (
            <div className="mt-3">
              <FormSection>{advanced.map(render)}</FormSection>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export function FormSkeleton() {
  return (
    <div role="status" aria-label="Cargando datos" className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {Array.from({ length: 6 }, (_, i) => (
        <Skeleton key={i} className="h-11 w-full" />
      ))}
    </div>
  )
}
