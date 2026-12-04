import { useId, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { IconButton } from '../../../../shared/ui/IconButton'
import { useOverlay } from '../../../../shared/ui/useOverlay'

/** Panel lateral derecho en PC y pantalla completa en móvil (patrón Lista + detalle). */
export function Sheet({ open, onClose, title, children, footer }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const titleId = useId()
  useOverlay(open, onClose, ref)
  if (!open) return null
  return createPortal(
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} aria-hidden />
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} className="absolute inset-y-0 right-0 flex w-full flex-col bg-surface shadow-pop sm:w-[min(46rem,95vw)]">
        <div className="flex items-center justify-between gap-2 border-b border-line py-2 pl-5 pr-2">
          <h2 id={titleId} className="min-w-0 truncate text-lg font-semibold">
            {title}
          </h2>
          <IconButton label="Cerrar" onClick={onClose} icon={<X className="h-5 w-5" />} />
        </div>
        <div className="flex-1 overflow-y-auto px-4 py-3 sm:px-5">{children}</div>
        {footer && <div className="flex flex-col-reverse gap-2 border-t border-line px-4 py-3 sm:flex-row sm:justify-end sm:px-5">{footer}</div>}
      </div>
    </div>,
    document.body,
  )
}
