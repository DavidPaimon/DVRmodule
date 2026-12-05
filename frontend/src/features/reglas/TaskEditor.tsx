import type { ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from '../../shared/ui'
import { SchemaForm } from './form/SchemaForm'
import type { Check, Field, Values } from './form/schema'

interface Props {
  title: string
  fields: Field[]
  more?: Field[]
  checks?: Check[]
  initial: Values
  submitLabel: string
  save: (v: Values) => Promise<unknown>
  /** Mensaje de éxito con el nombre del objeto. */
  done: (v: Values) => string
  invalidate: unknown[]
  onDone: () => void
  children?: ReactNode
}

/** Pantalla de alta/edición en línea: título, formulario del esquema y refresco de la lista al guardar. */
export function TaskEditor({ title, fields, more, checks, initial, submitLabel, save, done, invalidate, onDone, children }: Props) {
  const qc = useQueryClient()
  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold">{title}</h2>
      <SchemaForm
        fields={fields}
        more={more}
        checks={checks}
        initial={initial}
        submitLabel={submitLabel}
        cancelLabel="Volver a la lista"
        onCancel={onDone}
        onSubmit={async (v) => {
          await save(v)
          await qc.invalidateQueries({ queryKey: invalidate })
          toast.success(done(v))
          onDone()
        }}
      >
        {children}
      </SchemaForm>
    </div>
  )
}
