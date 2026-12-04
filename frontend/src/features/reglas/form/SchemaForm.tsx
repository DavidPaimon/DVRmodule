import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Button } from '../../../shared/ui'
import { errorText } from '../api'
import { FieldControl } from './FieldControl'
import { isWide, validateValues, type Check, type Field, type Values } from './schema'

export interface SchemaFormProps {
  fields: Field[]
  /** Campos plegados en «Más opciones». */
  more?: Field[]
  checks?: Check[]
  initial: Values
  submitLabel: string
  cancelLabel?: string
  onSubmit: (values: Values) => Promise<unknown> | void
  onCancel?: () => void
  onValuesChange?: (values: Values) => void
  /** Contenido adicional entre los campos y los botones. */
  children?: ReactNode
}

function Group({ fields, values, errors, set }: { fields: Field[]; values: Values; errors: Record<string, string>; set: (id: string, v: Values[string]) => void }) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {fields
        .filter((f) => !f.showIf || f.showIf(values))
        .map((f) => (
          <div key={f.id} className={isWide(f) ? 'md:col-span-2' : undefined}>
            <FieldControl field={f} value={values[f.id]} error={errors[f.id]} onChange={(v) => set(f.id, v)} />
          </div>
        ))}
    </div>
  )
}

/** Formulario genérico dirigido por un esquema: valida en cliente y bloquea el doble envío. */
export function SchemaForm({ fields, more = [], checks, initial, submitLabel, cancelLabel = 'Cancelar', onSubmit, onCancel, onValuesChange, children }: SchemaFormProps) {
  const [values, setValues] = useState<Values>(() => ({ ...initial, ...Object.fromEntries([...fields, ...more].filter((f) => f.kind === 'secret').map((f) => [f.id, '']) ) }))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const [moreOpen, setMoreOpen] = useState(false)
  const lock = useRef(false)
  const all = [...fields, ...more]
  const secrets = useRef(Object.fromEntries(all.filter((f) => f.kind === 'secret').map((f) => [f.id, initial[f.id] ?? ''])))

  useEffect(() => {
    onValuesChange?.(values)
  }, [values, onValuesChange])

  const set = (id: string, v: Values[string]) => {
    setValues((s) => ({ ...s, [id]: v }))
    setErrors((e) => {
      if (!e[id]) return e
      const rest = { ...e }
      delete rest[id]
      return rest
    })
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (lock.current) return
    const found = validateValues(all, values, checks)
    setErrors(found)
    setFailure(null)
    if (Object.keys(found).length > 0) {
      if (more.some((f) => found[f.id])) setMoreOpen(true)
      return
    }
    const out: Values = { ...values }
    for (const [id, orig] of Object.entries(secrets.current)) if (out[id] === '') out[id] = orig
    lock.current = true
    setBusy(true)
    try {
      await onSubmit(out)
    } catch (err) {
      setFailure(errorText(err))
    } finally {
      lock.current = false
      setBusy(false)
    }
  }

  const count = Object.keys(errors).length
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5">
      <Group fields={fields} values={values} errors={errors} set={set} />
      {more.length > 0 && (
        <details open={moreOpen} onToggle={(e) => setMoreOpen(e.currentTarget.open)} className="border-t border-line pt-3">
          <summary className="flex min-h-touch cursor-pointer items-center text-sm font-medium">Más opciones</summary>
          <div className="pt-3">
            <Group fields={more} values={values} errors={errors} set={set} />
          </div>
        </details>
      )}
      {children}
      {count > 0 && (
        <p role="alert" className="text-sm text-danger">
          Revisa {count === 1 ? 'el dato marcado' : `los ${count} datos marcados`} antes de continuar.
        </p>
      )}
      {failure && (
        <p role="alert" className="text-sm text-danger">
          {failure}
        </p>
      )}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        {onCancel && (
          <Button variant="secondary" onClick={onCancel} disabled={busy}>
            {cancelLabel}
          </Button>
        )}
        <Button type="submit" loading={busy}>
          {submitLabel}
        </Button>
      </div>
    </form>
  )
}
