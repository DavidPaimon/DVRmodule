import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'
import { IconButton } from './IconButton'
import { useToasts } from './toastStore'

const icons = { success: CheckCircle2, error: AlertCircle, info: Info }

export function ToastViewport() {
  const items = useToasts((s) => s.items)
  const dismiss = useToasts((s) => s.dismiss)
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-3 bottom-20 z-[60] flex flex-col items-center gap-2 md:inset-x-auto md:bottom-4 md:right-4 md:items-end"
    >
      {items.map((t) => {
        const Icon = icons[t.kind]
        return (
          <div
            key={t.id}
            role={t.kind === 'error' ? 'alert' : 'status'}
            className="pointer-events-auto flex w-full max-w-sm items-center gap-2 rounded border border-line bg-surface py-1 pl-3 pr-1 shadow-pop"
          >
            <Icon aria-hidden className="h-5 w-5 shrink-0" />
            <span className="flex-1 text-sm">{t.message}</span>
            <IconButton label="Cerrar aviso" onClick={() => dismiss(t.id)} icon={<X className="h-4 w-4" />} />
          </div>
        )
      })}
    </div>
  )
}
