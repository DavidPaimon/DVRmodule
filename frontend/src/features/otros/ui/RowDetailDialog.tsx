import type { ReactNode } from 'react'
import { FormDialog } from '../../../shared/ui/FormDialog'

export interface DetailItem {
  label: string
  value: ReactNode
}

/** Diálogo de solo lectura con pares etiqueta/valor (1 columna en móvil, 2 en PC). */
export function RowDetailDialog({ title, items, onClose, children }: { title: string; items: DetailItem[]; onClose: () => void; children?: ReactNode }) {
  return (
    <FormDialog open title={title} size="lg" onClose={onClose}>
      <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
        {items.map((it) => (
          <div key={it.label} className="min-w-0">
            <dt className="text-sm text-muted">{it.label}</dt>
            <dd className="break-words">{it.value === null || it.value === undefined || it.value === '' ? '—' : it.value}</dd>
          </div>
        ))}
      </dl>
      {children}
    </FormDialog>
  )
}
