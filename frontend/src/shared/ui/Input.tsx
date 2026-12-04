import { forwardRef, useId, type InputHTMLAttributes, type ReactNode } from 'react'
import { AlertCircle } from 'lucide-react'
import { cn } from '../lib/cn'

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string
  error?: string
  hint?: string
  trailing?: ReactNode
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, error, hint, trailing, className, id, ...rest },
  ref,
) {
  const auto = useId()
  const inputId = id ?? auto
  const descId = `${inputId}-desc`
  const described = error || hint ? descId : undefined
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={inputId} className="text-sm font-medium text-fg">
        {label}
      </label>
      <div className="relative">
        <input
          ref={ref}
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={described}
          className={cn(
            'min-h-touch w-full rounded border bg-surface px-3 text-base text-fg placeholder:text-muted disabled:opacity-60',
            error ? 'border-danger' : 'border-line',
            trailing ? 'pr-12' : '',
          )}
          {...rest}
        />
        {trailing && <div className="absolute inset-y-0 right-0 flex items-center">{trailing}</div>}
      </div>
      {(error || hint) && (
        <p id={descId} className={cn('flex items-start gap-1.5 text-sm', error ? 'text-danger' : 'text-muted')}>
          {error && <AlertCircle aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />}
          <span>{error ?? hint}</span>
        </p>
      )}
    </div>
  )
})
