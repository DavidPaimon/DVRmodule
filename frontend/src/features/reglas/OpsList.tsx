import { useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { Button, DataTable, Input, type Column } from '../../shared/ui'
import { errorText } from './api'
import { OPS_PAGE, opsList, type Row } from './ops'
import { ServerPager } from './ServerPager'

interface Props {
  /** Clave única de la lista (prefijo de caché). */
  id: string
  caption: string
  path: string
  columns: Column<Row>[]
  /** Campo del buscador por nombre; si falta no hay buscador. */
  searchField?: string
  searchLabel?: string
  /** Filtros fijos o controlados por el padre. */
  params?: Record<string, string | number | undefined>
  newLabel?: string
  onNew?: () => void
  emptyTitle: string
  emptyDescription?: string
  /** No consulta hasta que el padre lo permita (p. ej. rango de fechas válido). */
  enabled?: boolean
  toolbar?: ReactNode
}

/** Lista paginada en servidor de un controlador «ops» del CMS, con buscador y alta opcionales. */
export function OpsList({ id, caption, path, columns, searchField, searchLabel = 'Buscar por nombre', params, newLabel, onNew, emptyTitle, emptyDescription, enabled = true, toolbar }: Props) {
  const [text, setText] = useState('')
  const [applied, setApplied] = useState('')
  const [page, setPage] = useState(1)
  const merged = { ...params, ...(searchField && applied ? { [searchField]: applied } : {}) }
  const q = useQuery({ queryKey: ['reglas', 'ops', id, path, merged, page], queryFn: () => opsList(path, merged, page), enabled })

  return (
    <div className="flex flex-col gap-4">
      {(searchField || onNew || toolbar) && (
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          {searchField ? (
            <form
              role="search"
              className="flex items-end gap-2 md:w-96"
              onSubmit={(e) => {
                e.preventDefault()
                setApplied(text.trim())
                setPage(1)
              }}
            >
              <Input label={searchLabel} value={text} onChange={(e) => setText(e.target.value)} className="flex-1" />
              <Button type="submit" variant="secondary">
                Buscar
              </Button>
            </form>
          ) : (
            <span />
          )}
          <div className="flex flex-wrap gap-2">
            {toolbar}
            {onNew && (
              <Button onClick={onNew}>
                <Plus aria-hidden className="h-4 w-4" />
                {newLabel}
              </Button>
            )}
          </div>
        </div>
      )}
      <DataTable
        caption={caption}
        columns={columns}
        rows={q.data?.rows ?? []}
        rowKey={(r) => JSON.stringify(r.id ?? r)}
        pageSize={OPS_PAGE}
        loading={enabled && q.isLoading}
        error={q.isError ? errorText(q.error, 'No se pudo cargar la lista.') : undefined}
        onRetry={() => void q.refetch()}
        emptyTitle={applied ? 'Nada coincide con la búsqueda' : emptyTitle}
        emptyDescription={applied ? 'Prueba con otro nombre.' : emptyDescription}
      />
      <ServerPager page={page} pageSize={OPS_PAGE} total={q.data?.total ?? 0} onPage={setPage} />
    </div>
  )
}
