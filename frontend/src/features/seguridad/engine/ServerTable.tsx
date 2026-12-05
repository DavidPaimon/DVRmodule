import { ChevronLeft, ChevronRight, Inbox } from 'lucide-react'
import { Button, EmptyState, ErrorState, Skeleton } from '../../../shared/ui'
import { cn } from '../../../shared/lib/cn'
import type { ListPage, Row } from '../api'
import type { ColumnDef } from './types'

interface Props {
  caption: string
  columns: ColumnDef[]
  data?: ListPage
  loading?: boolean
  error?: { message: string; forbidden: boolean }
  onRetry: () => void
  cards: boolean
  page: number
  onPage: (p: number) => void
  rowKey: (r: Row) => string
  selectedKey?: string
  onOpen: (r: Row) => void
  selection?: Set<string>
  onToggle?: (key: string) => void
  onToggleAll?: (rows: Row[], on: boolean) => void
  emptyTitle?: string
  emptyDescription?: string
  pageSize: number
}

export function ServerTable({ caption, columns, data, loading, error, onRetry, cards, page, onPage, rowKey, selectedKey, onOpen, selection, onToggle, onToggleAll, emptyTitle, emptyDescription, pageSize }: Props) {
  if (error) {
    return error.forbidden ? (
      <ErrorState title="Sin permiso" message="Tu cuenta no tiene permiso para ver esta pantalla. Pide acceso al administrador." />
    ) : (
      <ErrorState message={error.message} onRetry={onRetry} />
    )
  }
  if (loading && !data) {
    return (
      <div role="status" aria-label="Cargando datos" className="flex flex-col gap-3">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-11 w-full" />
        ))}
      </div>
    )
  }
  if (!data || data.rows.length === 0) {
    return <EmptyState icon={<Inbox className="h-8 w-8" />} title={emptyTitle ?? 'Sin resultados'} description={emptyDescription ?? 'Prueba con otro rango de fechas o quita algún filtro.'} />
  }

  const primary = columns.find((c) => c.primary) ?? columns[0]
  const cardCols = columns.filter((c) => c !== primary && c.priority)
  const allSelected = !!selection && data.rows.every((r) => selection.has(rowKey(r)))
  const from = (data.page - 1) * pageSize + 1
  const to = Math.min(data.total, from + data.rows.length - 1)

  return (
    <div className={cn('flex flex-col gap-3', loading && 'opacity-60')} aria-busy={loading || undefined}>
      {cards ? (
        <ul aria-label={caption} className="flex flex-col divide-y divide-line rounded-lg border border-line bg-surface">
          {data.rows.map((row) => {
            const key = rowKey(row)
            return (
              <li key={key} className="flex items-start gap-1 px-2 py-2">
                {onToggle && (
                  <label className="flex min-h-touch min-w-touch items-center justify-center">
                    <input type="checkbox" className="h-5 w-5 accent-[rgb(var(--accent))]" checked={selection?.has(key) ?? false} onChange={() => onToggle(key)} aria-label="Seleccionar alarma" />
                  </label>
                )}
                <button type="button" onClick={() => onOpen(row)} className="flex min-h-touch min-w-0 flex-1 flex-col gap-1 rounded px-2 py-1 text-left hover:bg-subtle">
                  {primary && <span className="font-medium">{primary.render(row)}</span>}
                  <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-sm">
                    {cardCols.map((c) => (
                      <div key={c.key} className="contents">
                        <dt className="text-muted">{c.header}</dt>
                        <dd className="min-w-0 break-words">{c.render(row)}</dd>
                      </div>
                    ))}
                  </dl>
                </button>
              </li>
            )
          })}
        </ul>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-line bg-surface">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">{caption}</caption>
            <thead className="border-b border-line">
              <tr>
                {onToggle && (
                  <th scope="col" className="w-12 px-3">
                    <input type="checkbox" className="h-5 w-5 accent-[rgb(var(--accent))]" aria-label="Seleccionar todas las de esta página" checked={allSelected} onChange={(e) => onToggleAll?.(data.rows, e.target.checked)} />
                  </th>
                )}
                {columns.map((c) => (
                  <th key={c.key} scope="col" className="px-3 py-3 font-medium text-muted">
                    {c.header}
                  </th>
                ))}
                <th scope="col" className="px-3 py-3 font-medium text-muted">
                  <span className="sr-only">Detalle</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.rows.map((row) => {
                const key = rowKey(row)
                return (
                  <tr key={key} aria-selected={selectedKey === key} className={cn(selectedKey === key && 'bg-subtle')}>
                    {onToggle && (
                      <td className="px-3">
                        <input type="checkbox" className="h-5 w-5 accent-[rgb(var(--accent))]" checked={selection?.has(key) ?? false} onChange={() => onToggle(key)} aria-label="Seleccionar alarma" />
                      </td>
                    )}
                    {columns.map((c) => (
                      <td key={c.key} className="px-3 py-2">
                        {c.render(row)}
                      </td>
                    ))}
                    <td className="px-3 py-1">
                      <Button variant="secondary" onClick={() => onOpen(row)}>
                        Ver detalle
                      </Button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      {data.totalPages > 1 || data.total > data.rows.length ? (
        <nav aria-label="Paginación" className="flex items-center justify-between gap-2 text-sm">
          <span aria-live="polite" className="text-muted">
            {from}–{to} de {data.total}
          </span>
          <div className="flex gap-2">
            <Button variant="secondary" aria-label="Página anterior" disabled={page <= 1 || loading} onClick={() => onPage(page - 1)}>
              <ChevronLeft aria-hidden className="h-4 w-4" />
            </Button>
            <Button variant="secondary" aria-label="Página siguiente" disabled={page >= data.totalPages || loading} onClick={() => onPage(page + 1)}>
              <ChevronRight aria-hidden className="h-4 w-4" />
            </Button>
          </div>
        </nav>
      ) : null}
    </div>
  )
}
