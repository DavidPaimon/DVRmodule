import { forwardRef, type InputHTMLAttributes } from 'react'
import { cn } from '../lib/cn'

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: string
}

export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(function Checkbox(
  { label, className, ...rest },
  ref,
) {
  return (
    <label className={cn('flex min-h-touch cursor-pointer items-center gap-3 text-sm', className)}>
      <input ref={ref} type="checkbox" className="h-5 w-5 shrink-0 accent-[rgb(var(--accent))]" {...rest} />
      <span>{label}</span>
    </label>
  )
})
