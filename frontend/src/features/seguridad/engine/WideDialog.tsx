import { useId, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { IconButton } from '../../../shared/ui'
import { useOverlay } from '../../../shared/ui/useOverlay'

/** Diálogo ancho (visor de evidencia): pantalla completa en móvil, hasta 56rem en PC. */
export function WideDialog({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const titleId = useId()
  useOverlay(open, onClose, ref)
  if (!open) return null
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center sm:p-6">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} aria-hidden />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="relative flex h-full w-full flex-col bg-surface sm:h-auto sm:max-h-[90vh] sm:max-w-4xl sm:rounded-lg sm:shadow-pop"
      >
        <div className="flex items-center justify-between gap-2 border-b border-line py-2 pl-5 pr-2">
          <h2 id={titleId} className="min-w-0 truncate text-lg font-semibold">
            {title}
          </h2>
          <IconButton label="Cerrar" onClick={onClose} icon={<X className="h-5 w-5" />} />
        </div>
        <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-5">{children}</div>
      </div>
    </div>,
    document.body,
  )
}
