import type { ReactNode } from 'react'
import { ChevronLeft, ChevronRight, Inbox } from 'lucide-react'
import { cn } from '../lib/cn'
import { useMediaQuery } from '../lib/useMediaQuery'
import { Button } from './Button'
import { EmptyState } from './EmptyState'
import { ErrorState } from './ErrorState'
import { Skeleton } from './Skeleton'

export interface PagedColumn<T> {
  key: string
  header: string
  render: (row: T) => ReactNode
}

export interface PagedTableProps<T> {
  columns: PagedColumn<T>[]
  rows: T[]
  rowKey: (row: T, index: number) => string
  caption: string
  /** Página actual, empezando en 1. */
  page: number
  totalPages: number
  totalRows: number
  pageSize: number
  onPage: (page: number) => void
  loading?: boolean
  /** Hay datos viejos en pantalla mientras llega la nueva página. */
  refreshing?: boolean
  error?: string
  onRetry?: () => void
  emptyTitle?: string
  emptyDescription?: string
  /** Campos visibles por tarjeta en móvil antes de «Más datos». */
  cardFields?: number
}

/** Tabla con paginación en servidor: tabla con scroll contenido en PC, tarjetas en móvil. */
export function PagedTable<T>({
  columns,
  rows,
  rowKey,
  caption,
  page,
  totalPages,
  totalRows,
  pageSize,
  onPage,
  loading,
  refreshing,
  error,
  onRetry,
  emptyTitle = 'Sin resultados',
  emptyDescription,
  cardFields = 6,
}: PagedTableProps<T>) {
  const cards = useMediaQuery('(max-width: 767px)')

  if (error) return <ErrorState message={error} onRetry={onRetry} />
  if (loading) {
    return (
      <div role="status" aria-label="Cargando datos" className="flex flex-col gap-3">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-11 w-full" />
        ))}
      </div>
    )
  }
  if (rows.length === 0) return <EmptyState icon={<Inbox className="h-8 w-8" />} title={emptyTitle} description={emptyDescription} />

  const first = (page - 1) * pageSize + 1
  const last = Math.min(totalRows, first + rows.length - 1)
  const primary = columns[0]

  return (
    <div className={cn('flex flex-col gap-3', refreshing && 'opacity-60')} aria-busy={refreshing || undefined}>
      {cards ? (
        <ul aria-label={caption} className="flex flex-col divide-y divide-line rounded-lg border border-line bg-surface">
          {rows.map((row, i) => (
            <li key={rowKey(row, i)} className="flex flex-col gap-1 px-4 py-3">
              {primary && <div className="break-words font-medium">{primary.render(row)}</div>}
              <dl className="grid grid-cols-[minmax(0,40%)_minmax(0,1fr)] gap-x-3 gap-y-1 text-sm">
                {columns.slice(1, cardFields).map((c) => (
                  <div key={c.key} className="contents">
                    <dt className="text-muted">{c.header}</dt>
                    <dd className="min-w-0 break-words">{c.render(row)}</dd>
                  </div>
                ))}
              </dl>
              {columns.length > cardFields && (
                <details className="text-sm">
                  <summary className="flex min-h-touch cursor-pointer items-center text-accent">Más datos</summary>
                  <dl className="grid grid-cols-[minmax(0,40%)_minmax(0,1fr)] gap-x-3 gap-y-1">
                    {columns.slice(cardFields).map((c) => (
                      <div key={c.key} className="contents">
                        <dt className="text-muted">{c.header}</dt>
                        <dd className="min-w-0 break-words">{c.render(row)}</dd>
                      </div>
                    ))}
                  </dl>
                </details>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <div className="max-w-full overflow-x-auto rounded-lg border border-line bg-surface">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">{caption}</caption>
            <thead className="border-b border-line">
              <tr>
                {columns.map((c) => (
                  <th key={c.key} scope="col" className="whitespace-nowrap px-4 py-3 font-medium text-muted">
                    {c.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((row, i) => (
                <tr key={rowKey(row, i)}>
                  {columns.map((c) => (
                    <td key={c.key} className="min-w-[6rem] max-w-[22rem] px-4 py-3 align-top">
                      {c.render(row)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <nav aria-label="Paginación" className="flex items-center justify-between gap-2 text-sm">
        <span aria-live="polite" className="text-muted">
          {first}–{last} de {totalRows}
        </span>
        <div className="flex items-center gap-2">
          <span className="text-muted">
            Página {page} de {Math.max(1, totalPages)}
          </span>
          <Button variant="secondary" aria-label="Página anterior" disabled={page <= 1 || refreshing} onClick={() => onPage(page - 1)}>
            <ChevronLeft aria-hidden className="h-4 w-4" />
          </Button>
          <Button variant="secondary" aria-label="Página siguiente" disabled={page >= totalPages || refreshing} onClick={() => onPage(page + 1)}>
            <ChevronRight aria-hidden className="h-4 w-4" />
          </Button>
        </div>
      </nav>
    </div>
  )
}
