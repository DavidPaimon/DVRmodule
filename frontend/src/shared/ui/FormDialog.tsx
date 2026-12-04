import { useId, useRef, type FormEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { cn } from '../lib/cn'
import { Button } from './Button'
import { IconButton } from './IconButton'
import { useOverlay } from './useOverlay'

export interface FormDialogProps {
  open: boolean
  title: string
  onClose: () => void
  /** Si no hay `onSubmit` el diálogo es de solo lectura (solo «Cerrar»). */
  onSubmit?: () => void
  submitLabel?: string
  busy?: boolean
  size?: 'md' | 'lg' | 'xl'
  /** Mensaje de error general del envío (arriba del pie). */
  error?: string
  children: ReactNode
}

const sizes = { md: 'sm:max-w-lg', lg: 'sm:max-w-3xl', xl: 'sm:max-w-5xl' }

/** Diálogo de formulario: pantalla completa en móvil, panel centrado y ancho en PC. */
export function FormDialog({ open, title, onClose, onSubmit, submitLabel = 'Guardar', busy, size = 'lg', error, children }: FormDialogProps) {
  const ref = useRef<HTMLFormElement>(null)
  const titleId = useId()
  useOverlay(open, busy ? () => undefined : onClose, ref)
  if (!open) return null
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!busy) onSubmit?.()
  }
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center sm:p-6">
      <div className="absolute inset-0 bg-black/50" onClick={busy ? undefined : onClose} aria-hidden />
      <form
        ref={ref}
        noValidate
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onSubmit={submit}
        className={cn('relative flex h-full w-full flex-col bg-surface sm:h-auto sm:max-h-[90vh] sm:rounded-lg sm:shadow-pop', sizes[size])}
      >
        <div className="flex items-center justify-between gap-2 border-b border-line py-2 pl-5 pr-2">
          <h2 id={titleId} className="min-w-0 break-words text-lg font-semibold">
            {title}
          </h2>
          <IconButton label="Cerrar" onClick={onClose} disabled={busy} icon={<X className="h-5 w-5" />} />
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {error && (
          <p role="alert" className="border-t border-line bg-subtle px-5 py-2 text-sm text-danger">
            {error}
          </p>
        )}
        <div className="flex flex-col-reverse gap-2 border-t border-line px-5 py-3 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            {onSubmit ? 'Cancelar' : 'Cerrar'}
          </Button>
          {onSubmit && (
            <Button type="submit" loading={busy}>
              {submitLabel}
            </Button>
          )}
        </div>
      </form>
    </div>,
    document.body,
  )
}

export function FormSection({ title, children }: { title?: string; children: ReactNode }): ReactNode {
  return (
    <fieldset className="mb-6 min-w-0 border-0 p-0 last:mb-0">
      {title && <legend className="mb-3 text-sm font-semibold text-muted">{title}</legend>}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  )
}
