import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from './Button'

export interface PagerProps {
  page: number
  pageSize: number
  total: number
  onPage: (page: number) => void
  disabled?: boolean
}

/** Paginación controlada (para listados paginados en el servidor). Páginas desde 1. */
export function Pager({ page, pageSize, total, onPage, disabled }: PagerProps) {
  const pages = Math.max(1, Math.ceil(total / pageSize))
  if (total === 0) return null
  const from = (page - 1) * pageSize + 1
  const to = Math.min(total, page * pageSize)
  return (
    <nav aria-label="Paginación" className="mt-3 flex items-center justify-between gap-2 text-sm">
      <span aria-live="polite" className="text-muted">
        {from}–{to} de {total.toLocaleString('es')}
      </span>
      <div className="flex items-center gap-2">
        <span className="text-muted">
          Página {page} de {pages}
        </span>
        <Button variant="secondary" aria-label="Página anterior" disabled={disabled || page <= 1} onClick={() => onPage(page - 1)}>
          <ChevronLeft aria-hidden className="h-4 w-4" />
        </Button>
        <Button variant="secondary" aria-label="Página siguiente" disabled={disabled || page >= pages} onClick={() => onPage(page + 1)}>
          <ChevronRight aria-hidden className="h-4 w-4" />
        </Button>
      </div>
    </nav>
  )
}
