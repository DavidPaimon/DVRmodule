import { forwardRef, useId, type TextareaHTMLAttributes } from 'react'
import { AlertCircle } from 'lucide-react'
import { cn } from '../lib/cn'

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string
  error?: string
  hint?: string
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { label, error, hint, className, id, rows = 3, ...rest },
  ref,
) {
  const auto = useId()
  const areaId = id ?? auto
  const descId = `${areaId}-desc`
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={areaId} className="text-sm font-medium text-fg">
        {label}
      </label>
      <textarea
        ref={ref}
        id={areaId}
        rows={rows}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? descId : undefined}
        className={cn(
          'w-full rounded border bg-surface px-3 py-2 text-base text-fg placeholder:text-muted disabled:opacity-60',
          error ? 'border-danger' : 'border-line',
        )}
        {...rest}
      />
      {(error || hint) && (
        <p id={descId} className={cn('flex items-start gap-1.5 text-sm', error ? 'text-danger' : 'text-muted')}>
          {error && <AlertCircle aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />}
          <span>{error ?? hint}</span>
        </p>
      )}
    </div>
  )
})
