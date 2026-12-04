import { useMemo, useState, type ReactNode } from 'react'
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Inbox } from 'lucide-react'
import { cn } from '../lib/cn'
import { useMediaQuery } from '../lib/useMediaQuery'
import { Button } from './Button'
import { EmptyState } from './EmptyState'
import { ErrorState } from './ErrorState'
import { Skeleton } from './Skeleton'

export interface Column<T> {
  key: string
  header: string
  render: (row: T) => ReactNode
  /** Si existe, la columna es ordenable y se compara por este valor. */
  sortValue?: (row: T) => string | number
  /** En móvil (tarjetas) la columna principal hace de título. */
  primary?: boolean
}

export interface DataTableProps<T> {
  columns: Column<T>[]
  rows: T[]
  rowKey: (row: T) => string
  caption: string
  pageSize?: number
  loading?: boolean
  error?: string
  onRetry?: () => void
  emptyTitle?: string
  emptyDescription?: string
}

type SortState = { key: string; dir: 'asc' | 'desc' } | null

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  caption,
  pageSize = 10,
  loading,
  error,
  onRetry,
  emptyTitle = 'Sin resultados',
  emptyDescription,
}: DataTableProps<T>) {
  const cards = useMediaQuery('(max-width: 767px)')
  const [sort, setSort] = useState<SortState>(null)
  const [page, setPage] = useState(0)

  const sorted = useMemo(() => {
    const col = sort && columns.find((c) => c.key === sort.key)
    if (!sort || !col?.sortValue) return rows
    const get = col.sortValue
    const factor = sort.dir === 'asc' ? 1 : -1
    return [...rows].sort((a, b) => {
      const x = get(a)
      const y = get(b)
      const r = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'es', { numeric: true })
      return r * factor
    })
  }, [rows, sort, columns])

  const pages = Math.max(1, Math.ceil(sorted.length / pageSize))
  const current = Math.min(page, pages - 1)
  const visible = sorted.slice(current * pageSize, (current + 1) * pageSize)

  const toggleSort = (key: string) => {
    setPage(0)
    setSort((s) => (s?.key !== key ? { key, dir: 'asc' } : s.dir === 'asc' ? { key, dir: 'desc' } : null))
  }

  if (error) return <ErrorState message={error} onRetry={onRetry} />
  if (loading) {
    return (
      <div role="status" aria-label="Cargando datos" className="flex flex-col gap-3">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-11 w-full" />
        ))}
      </div>
    )
  }
  if (rows.length === 0) {
    return <EmptyState icon={<Inbox className="h-8 w-8" />} title={emptyTitle} description={emptyDescription} />
  }

  const primary = columns.find((c) => c.primary) ?? columns[0]

  return (
    <div className="flex flex-col gap-3">
      {cards ? (
        <ul aria-label={caption} className="flex flex-col divide-y divide-line rounded-lg border border-line bg-surface">
          {visible.map((row) => (
            <li key={rowKey(row)} className="flex flex-col gap-1 px-4 py-3">
              {primary && <div className="font-medium">{primary.render(row)}</div>}
              <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
                {columns
                  .filter((c) => c !== primary)
                  .map((c) => (
                    <div key={c.key} className="contents">
                      <dt className="text-muted">{c.header}</dt>
                      <dd className="min-w-0 break-words">{c.render(row)}</dd>
                    </div>
                  ))}
              </dl>
            </li>
          ))}
        </ul>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-line bg-surface">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">{caption}</caption>
            <thead className="border-b border-line">
              <tr>
                {columns.map((c) => {
                  const dir = sort?.key === c.key ? sort.dir : null
                  return (
                    <th
                      key={c.key}
                      scope="col"
                      aria-sort={dir === 'asc' ? 'ascending' : dir === 'desc' ? 'descending' : undefined}
                      className="px-4 py-1 font-medium text-muted"
                    >
                      {c.sortValue ? (
                        <button
                          type="button"
                          onClick={() => toggleSort(c.key)}
                          className="-mx-2 inline-flex min-h-touch items-center gap-1.5 rounded px-2 hover:text-fg"
                        >
                          {c.header}
                          {dir === 'asc' ? <ArrowUp aria-hidden className="h-4 w-4" /> : dir === 'desc' ? <ArrowDown aria-hidden className="h-4 w-4" /> : <ArrowUpDown aria-hidden className="h-4 w-4" />}
                        </button>
                      ) : (
                        c.header
                      )}
                    </th>
                  )
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {visible.map((row) => (
                <tr key={rowKey(row)}>
                  {columns.map((c) => (
                    <td key={c.key} className="px-4 py-3">
                      {c.render(row)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {pages > 1 && (
        <nav aria-label="Paginación" className={cn('flex items-center justify-between gap-2 text-sm')}>
          <span aria-live="polite" className="text-muted">
            {current * pageSize + 1}–{Math.min(sorted.length, (current + 1) * pageSize)} de {sorted.length}
          </span>
          <div className="flex gap-2">
            <Button variant="secondary" aria-label="Página anterior" disabled={current === 0} onClick={() => setPage(current - 1)}>
              <ChevronLeft aria-hidden className="h-4 w-4" />
            </Button>
            <Button variant="secondary" aria-label="Página siguiente" disabled={current >= pages - 1} onClick={() => setPage(current + 1)}>
              <ChevronRight aria-hidden className="h-4 w-4" />
            </Button>
          </div>
        </nav>
      )}
    </div>
  )
}
