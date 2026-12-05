import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { Filter, RefreshCw } from 'lucide-react'
import { Button, Dialog, Drawer, PageHeader } from '../../../shared/ui'
import { useMediaQuery } from '../../../shared/lib/useMediaQuery'
import { errorText, fetchList, type Row } from '../api'
import { ActionHost, type ActiveAction } from '../flows/ActionHost'
import { usePerms } from '../identity'
import { canHandle, str, ticketProblem } from '../rules'
import { toast } from '../../../shared/ui'
import { ACTION_META } from './actions'
import { FilterForm } from './FilterForm'
import { buildParams, defaultValues, loadValues, saveValues, validateValues, type FilterValues } from './params'
import { ServerTable } from './ServerTable'
import type { ColumnDef, ListConfig } from './types'

function DetailBody({ cfg, row, onAction }: { cfg: ListConfig; row: Row; onAction: (id: NonNullable<ListConfig['rowActions']>[number]) => void }) {
  const perms = usePerms()
  const actions = (cfg.rowActions ?? []).filter((a) => (a === 'appeal' ? perms.appeal : a === 'handle' || a === 'report' ? perms.handle : true))
  const blocked = actions.filter((a) => !ACTION_META[a].enabled(row))
  return (
    <div className="flex flex-col gap-4">
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-sm">
        {cfg.columns.map((c: ColumnDef) => (
          <div key={c.key} className="contents">
            <dt className="text-muted">{c.header}</dt>
            <dd className="min-w-0 break-words">{c.render(row)}</dd>
          </div>
        ))}
      </dl>
      {cfg.detail?.(row)}
      {actions.length > 0 && (
        <div className="flex flex-col gap-2 border-t border-line pt-3">
          {actions.map((a) => (
            <Button key={a} variant={a === actions[0] ? 'primary' : 'secondary'} disabled={!ACTION_META[a].enabled(row)} onClick={() => onAction(a)}>
              {ACTION_META[a].label}
            </Button>
          ))}
          {blocked.map((a) => (
            <p key={a} className="text-sm text-muted">
              {ACTION_META[a].label}: no disponible, {ACTION_META[a].why(row)}.
            </p>
          ))}
        </div>
      )}
    </div>
  )
}

export interface ListScreenProps {
  cfg: ListConfig
  /** Contenido extra sobre los filtros (p. ej. avisos del módulo). */
  intro?: ReactNode
}

/** Motor declarativo: filtros + tabla paginada en servidor + detalle + acciones, descrito por `ListConfig`. */
export function ListScreen({ cfg, intro }: ListScreenProps) {
  const qc = useQueryClient()
  const desktop = useMediaQuery('(min-width: 1024px)')
  const cards = useMediaQuery('(max-width: 767px)')
  const size = cfg.pageSize ?? 15

  const [draft, setDraft] = useState<FilterValues>(() => loadValues(cfg.id, cfg.filters))
  const [applied, setApplied] = useState<FilterValues>(draft)
  const [page, setPage] = useState(1)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [selected, setSelected] = useState<Row>()
  const [action, setAction] = useState<ActiveAction>()
  const [picked, setPicked] = useState<Map<string, Row>>(new Map())

  const params = useMemo(() => {
    const p = buildParams(cfg.filters, applied)
    return cfg.mapParams ? cfg.mapParams(p) : p
  }, [cfg, applied])
  const query = useQuery({
    queryKey: ['seg', 'list', cfg.id, params, page],
    queryFn: ({ signal }) => fetchList(cfg.action, { ...cfg.fixedParams, ...params }, page, size, signal),
    placeholderData: keepPreviousData,
  })

  const apply = () => {
    if (validateValues(cfg.filters, draft)) return
    saveValues(cfg.id, draft)
    setApplied(draft)
    setPage(1)
    setPicked(new Map())
    setSelected(undefined)
    setFiltersOpen(false)
  }
  const reset = () => {
    const d = defaultValues(cfg.filters)
    setDraft(d)
    saveValues(cfg.id, d)
    setApplied(d)
    setPage(1)
    setPicked(new Map())
    setFiltersOpen(false)
  }

  const refresh = useCallback(() => {
    setSelected(undefined)
    setPicked(new Map())
    void qc.invalidateQueries({ queryKey: ['seg'] })
  }, [qc])

  const perms = usePerms()
  const batch = (cfg.batch ?? []).filter((b) => (b === 'handle' || b === 'report' ? perms.handle : true))
  const key = cfg.rowKey
  const toggle = (k: string) =>
    setPicked((m) => {
      const n = new Map(m)
      if (n.has(k)) n.delete(k)
      else {
        const row = query.data?.rows.find((r) => key(r) === k)
        if (row) n.set(k, row)
      }
      return n
    })
  const toggleAll = (rows: Row[], on: boolean) =>
    setPicked((m) => {
      const n = new Map(m)
      for (const r of rows) {
        if (on) n.set(key(r), r)
        else n.delete(key(r))
      }
      return n
    })

  const runBatch = (id: 'handle' | 'ticket' | 'report') => {
    const rows = [...picked.values()]
    if (id === 'ticket') {
      const problem = ticketProblem(rows)
      if (problem) {
        toast.error(problem)
        return
      }
      setAction({ id, rows })
      return
    }
    const usable = id === 'handle' ? rows.filter(canHandle) : rows
    if (usable.length === 0) {
      toast.error('Ninguna de las alarmas seleccionadas se puede manejar: ya fueron procesadas o tienen una apelación en curso.')
      return
    }
    setAction({ id, rows: usable })
  }

  const open = (r: Row) => setSelected(r)
  const launch = (id: ActiveAction['id'], row: Row) => {
    if (!desktop) setSelected(undefined)
    setAction({ id, rows: [row] })
  }

  const err = query.isError ? errorText(query.error) : undefined
  const title = selected ? (cfg.rowTitle?.(selected) ?? 'Detalle') : ''
  const table = (
    <ServerTable
      caption={cfg.title}
      columns={cfg.columns}
      data={query.data}
      loading={query.isFetching}
      error={err}
      onRetry={() => void query.refetch()}
      cards={cards}
      page={page}
      onPage={(p) => setPage(p)}
      rowKey={key}
      selectedKey={selected ? key(selected) : undefined}
      onOpen={open}
      selection={batch.length ? new Set(picked.keys()) : undefined}
      onToggle={batch.length ? toggle : undefined}
      onToggleAll={batch.length ? toggleAll : undefined}
      emptyTitle={cfg.emptyTitle}
      emptyDescription={cfg.emptyDescription}
      pageSize={size}
    />
  )

  const filterForm = (
    <FilterForm filters={cfg.filters} values={draft} onChange={setDraft} onSubmit={apply} onReset={reset} loading={query.isFetching && !query.isPlaceholderData} />
  )

  return (
    <div>
      <PageHeader
        title={cfg.title}
        description={cfg.description}
        actions={
          <Button variant="secondary" onClick={() => void query.refetch()} loading={query.isFetching}>
            <RefreshCw aria-hidden className="h-4 w-4" />
            Actualizar
          </Button>
        }
      />
      {intro}
      {cards ? (
        <div className="mb-4">
          <Button variant="secondary" className="w-full" onClick={() => setFiltersOpen(true)}>
            <Filter aria-hidden className="h-4 w-4" />
            Filtros
          </Button>
          <Drawer open={filtersOpen} onClose={() => setFiltersOpen(false)} title="Filtros">
            {filterForm}
          </Drawer>
        </div>
      ) : (
        <div className="mb-4 rounded-lg border border-line bg-surface p-4">{filterForm}</div>
      )}

      {batch.length > 0 && picked.size > 0 && (
        <div role="region" aria-label="Acciones sobre la selección" className="mb-3 flex flex-col gap-2 rounded-lg border border-line bg-surface p-3 sm:flex-row sm:items-center">
          <span className="text-sm font-medium sm:mr-auto">
            {picked.size} {picked.size === 1 ? 'seleccionada' : 'seleccionadas'}
          </span>
          {batch.includes('handle') && <Button onClick={() => runBatch('handle')}>Manejar seleccionadas ({picked.size})</Button>}
          {batch.includes('report') && (
            <Button variant="secondary" onClick={() => runBatch('report')}>
              Procesar reporte ({picked.size})
            </Button>
          )}
          {batch.includes('ticket') && (
            <Button variant="secondary" onClick={() => runBatch('ticket')}>
              Generar ticket ({picked.size})
            </Button>
          )}
          <Button variant="ghost" onClick={() => setPicked(new Map())}>
            Quitar selección
          </Button>
        </div>
      )}

      {cfg.summary && query.data && query.data.rows.length > 0 ? <div className="mb-4">{cfg.summary(query.data.rows)}</div> : null}
      {desktop && selected ? (
        <div className="grid grid-cols-[minmax(0,1fr)_22rem] items-start gap-4">
          {table}
          <aside aria-label="Detalle" className="sticky top-4 max-h-[calc(100vh-2rem)] overflow-y-auto rounded-lg border border-line bg-surface p-4">
            <div className="mb-3 flex items-start justify-between gap-2">
              <h2 className="text-base font-semibold">{title}</h2>
              <Button variant="ghost" onClick={() => setSelected(undefined)}>
                Cerrar detalle
              </Button>
            </div>
            <DetailBody cfg={cfg} row={selected} onAction={(id) => launch(id, selected)} />
          </aside>
        </div>
      ) : (
        table
      )}
      {!desktop && selected && (
        <Dialog open onClose={() => setSelected(undefined)} title={title}>
          <DetailBody cfg={cfg} row={selected} onAction={(id) => launch(id, selected)} />
        </Dialog>
      )}

      {action && <ActionHost action={action} context={{ begintime: str(params, 'begintime'), endtime: str(params, 'endtime'), type: str(params, 'type') || undefined }} onClose={() => setAction(undefined)} onDone={refresh} onOpen={setAction} />}
    </div>
  )
}
