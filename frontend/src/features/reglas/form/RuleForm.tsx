import { SchemaForm } from './SchemaForm'
import { SCOPE_IDS, timeRangeCheck } from '../commonFields'
import { defaultValues, fieldsOf } from '../serialize'
import type { RuleType } from '../ruleTypes'
import type { Values } from './schema'
import type { ReactNode } from 'react'

export interface RuleFormProps {
  type: RuleType
  initial?: Values
  submitLabel: string
  cancelLabel?: string
  onSubmit: (values: Values) => Promise<unknown> | void
  onCancel?: () => void
  /** Oculta «Aplicar a todos…» y «Compartir…» (el asistente los pide en el paso 3). */
  withoutScope?: boolean
  children?: ReactNode
}

/** Formulario genérico de una regla: pinta el esquema declarado en `ruleTypes.ts`. */
export function RuleForm({ type, initial, withoutScope, ...rest }: RuleFormProps) {
  const { main, more: all } = fieldsOf(type)
  const more = withoutScope ? all.filter((f) => !SCOPE_IDS.has(f.id)) : all
  return (
    <SchemaForm
      key={type.id}
      fields={main}
      more={more}
      checks={[...(type.checks ?? []), ...(type.light ? [] : [timeRangeCheck])]}
      initial={initial ?? defaultValues(type)}
      {...rest}
    />
  )
}
