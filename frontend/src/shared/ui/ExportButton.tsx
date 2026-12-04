import { useEffect, useId, useRef, useState } from 'react'
import { ChevronDown, Download } from 'lucide-react'
import { Button } from './Button'

export type ExportFormat = 1 | 2 | 3

export interface ExportButtonProps {
  /** Se llama una sola vez por clic; mientras `busy` el botón queda bloqueado. */
  onExport: (format: ExportFormat) => void
  busy?: boolean
  disabled?: boolean
  /** Formatos disponibles; por defecto Excel, CSV y PDF. */
  formats?: ExportFormat[]
}

const LABELS: Record<ExportFormat, string> = { 1: 'Excel (.xlsx)', 2: 'CSV (.csv)', 3: 'PDF (.pdf)' }

export function ExportButton({ onExport, busy, disabled, formats = [1, 2, 3] }: ExportButtonProps) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const menuId = useId()

  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent) {
        if (e.key === 'Escape') setOpen(false)
      } else if (root.current && !root.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', close)
    }
  }, [open])

  return (
    <div ref={root} className="relative">
      <Button
        variant="secondary"
        loading={busy}
        disabled={disabled}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((o) => !o)}
      >
        {!busy && <Download aria-hidden className="h-4 w-4" />}
        Exportar
        <ChevronDown aria-hidden className="h-4 w-4" />
      </Button>
      {open && (
        <ul id={menuId} role="menu" className="absolute right-0 z-30 mt-1 min-w-48 rounded-lg border border-line bg-surface py-1 shadow-pop">
          {formats.map((f) => (
            <li key={f} role="none">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false)
                  onExport(f)
                }}
                className="flex min-h-touch w-full items-center px-4 text-left text-sm hover:bg-subtle"
              >
                {LABELS[f]}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
