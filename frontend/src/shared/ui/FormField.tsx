import { useId, type ReactNode } from 'react'
import { AlertCircle } from 'lucide-react'
import { cn } from '../lib/cn'

export interface FormFieldProps {
  label: string
  /** Función que recibe los ids para enlazar el control con su etiqueta y mensajes. */
  children: (ids: { id: string; describedBy: string | undefined; invalid: boolean }) => ReactNode
  required?: boolean
  error?: string
  hint?: string
  className?: string
}

/** Envoltorio de etiqueta, ayuda y error para controles que no son Input/Select. */
export function FormField({ label, children, required, error, hint, className }: FormFieldProps) {
  const id = useId()
  const descId = `${id}-desc`
  const describedBy = error || hint ? descId : undefined
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className="text-sm font-medium text-fg">
        {label}
        {required && <span aria-hidden className="ml-0.5 text-danger">*</span>}
      </label>
      {children({ id, describedBy, invalid: Boolean(error) })}
      {(error || hint) && (
        <p id={descId} className={cn('flex items-start gap-1.5 text-sm', error ? 'text-danger' : 'text-muted')}>
          {error && <AlertCircle aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />}
          <span>{error ?? hint}</span>
        </p>
      )}
    </div>
  )
}
