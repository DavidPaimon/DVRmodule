import { useMemo, useState, type FormEvent } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Construction, Lock, Plus, Search } from 'lucide-react'
import { ApiError } from '../../../shared/api/ApiError'
import { Button, Checkbox, DataTable, EmptyState, Input, PageHeader, Select, type Column as TableColumn } from '../../../shared/ui'
import { Pager } from '../../../shared/ui/Pager'
import { ActionDialog } from './ActionDialog'
import { EntityDialog } from './EntityDialog'
import { nombrar, removeRows } from './crud'
import { describeError } from './errors'
import { fetchList } from './transport'
import { useAuth } from '../../auth/store'
import { useCan, useIsAdmin } from './useCan'
import { useOptions } from './lookups'
import type { AccessCtx, ActionSpec, EntityConfig, FilterSpec, Mode, Row } from './types'
import { getPath, text } from './values'

const storeKey = (id: string) => `gestion:filtros:${id}`

interface Applied {
  search: string
  filters: Record<string, string>
}

function loadApplied(cfg: EntityConfig): Applied {
  const base: Applied = { search: '', filters: Object.fromEntries((cfg.list.filters ?? []).map((f) => [f.param, f.default ?? ''])) }
  try {
    const raw = localStorage.getItem(storeKey(cfg.id))
    if (!raw) return base
    const saved = JSON.parse(raw) as Partial<Applied>
    const filters = { ...base.filters }
    for (const f of cfg.list.filters ?? []) if (typeof saved.filters?.[f.param] === 'string') filters[f.param] = saved.filters[f.param] as string
    return { search: typeof saved.search === 'string' ? saved.search : '', filters }
  } catch {
    return base
  }
}

function persist(cfg: EntityConfig, a: Applied): void {
  try {
    localStorage.setItem(storeKey(cfg.id), JSON.stringify(a))
  } catch {
    // Sin almacenamiento disponible: el filtro simplemente no se recuerda.
  }
}

function SourceFilter({ spec, value, onChange }: { spec: FilterSpec; value: string; onChange: (v: string) => void }) {
  const opts = useOptions(spec.source)
  return <Select label={spec.label} options={[{ value: '', label: 'Todos' }, ...(opts.data ?? [])]} value={value} onChange={(e) => onChange(e.target.value)} disabled={opts.isLoading} />
}

type Pending =
  | { kind: 'entity'; mode: Mode; row: Row | null }
  | { kind: 'action'; action: ActionSpec; rows: Row[] }
  | { kind: 'detail'; row: Row }

export function CrudPage({ cfg }: { cfg: EntityConfig }) {
  const can = useCan()
  const admin = useIsAdmin()
  const myPrivileges = useAuth((s) => s.me?.privileges)
  const access: AccessCtx = useMemo(() => ({ has: (p) => (myPrivileges ?? []).includes(p), admin }), [myPrivileges, admin])
  const rp = cfg.list.rp ?? 15
  const [applied, setApplied] = useState<Applied>(() => loadApplied(cfg))
  const [draft, setDraft] = useState<Applied>(applied)
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<Map<string, Row>>(new Map())
  const [pending, setPending] = useState<Pending | null>(null)

  const params = useMemo(() => {
    const p: Record<string, string> = { ...applied.filters }
    for (const f of cfg.list.filters ?? []) {
      if (f.map) {
        const v = p[f.param]
        delete p[f.param]
        if (v) Object.assign(p, f.map(v))
      }
    }
    for (const f of cfg.list.filters ?? []) if (f.type === 'date' && p[f.param]) p[f.param] = `${p[f.param]} ${f.endOfDay ? '23:59:59' : '00:00:00'}`
    if (cfg.list.searchParam) p[cfg.list.searchParam] = applied.search
    return p
  }, [applied, cfg.list.searchParam])

  const blocked = cfg.unavailable
  const query = useQuery({
    queryKey: ['gestion', cfg.id, 'list', page, params],
    queryFn: ({ signal }) => fetchList({ action: cfg.list.action, rest: cfg.list.rest, query: cfg.list.query, page, rp, params }, signal),
    placeholderData: keepPreviousData,
    refetchInterval: cfg.list.refreshMs,
    refetchIntervalInBackground: false,
    retry: false,
    enabled: !blocked,
  })

  const canCreate = Boolean(cfg.save) && !cfg.readOnly && !cfg.noCreate && can(cfg.privileges?.create) && !cfg.hideCreateFor?.(access)
  const canEdit = Boolean(cfg.save) && !cfg.readOnly && !cfg.noEdit && can(cfg.privileges?.edit)
  const canRemove = Boolean(cfg.remove) && !cfg.readOnly && can(cfg.privileges?.remove) && !cfg.hideRemoveFor?.(access)

  const deleteAction: ActionSpec = {
    id: 'delete',
    label: 'Borrar',
    danger: true,
    success: (name, n) => (n > 1 ? `Se borraron ${n} registros.` : `Se borró ${nombrar(cfg, name)}.`),
    confirm: (name, n) => ({
      title: n > 1 ? `Borrar ${n} registros` : `Borrar ${cfg.singular}`,
      body: n > 1 ? `Vas a borrar ${n} registros, entre ellos ${nombrar(cfg, name)}. Esta acción no se puede deshacer.${cfg.removeNote ? ` ${cfg.removeNote}` : ''}` : `Vas a borrar ${nombrar(cfg, name)}. Esta acción no se puede deshacer.${cfg.removeNote ? ` ${cfg.removeNote}` : ''}`,
      label: n > 1 ? `Borrar ${n} registros` : `Borrar ${cfg.singular}`,
    }),
    run: (rows) => removeRows(cfg, rows),
  }

  const apply = (e: FormEvent) => {
    e.preventDefault()
    setApplied(draft)
    persist(cfg, draft)
    setPage(1)
    setSelected(new Map())
  }
  const clear = () => {
    const empty: Applied = { search: '', filters: Object.fromEntries((cfg.list.filters ?? []).map((f) => [f.param, f.default ?? ''])) }
    setDraft(empty)
    setApplied(empty)
    persist(cfg, empty)
    setPage(1)
  }

  const bulk = [...(cfg.bulkActions ?? []), ...(canRemove ? [deleteAction] : [])].filter((a) => can(a.privileges) && (!a.adminOnly || admin) && !a.hideFor?.(access))
  const selectable = bulk.length > 0
  const id = (r: Row) => String(cfg.rowId(r))
  const rows = query.data?.rows ?? []

  const toggle = (row: Row, on: boolean) =>
    setSelected((m) => {
      const next = new Map(m)
      if (on) next.set(id(row), row)
      else next.delete(id(row))
      return next
    })

  const columns: TableColumn<Row>[] = []
  if (selectable) {
    columns.push({
      key: '__sel',
      header: 'Elegir',
      render: (r) => <Checkbox label="" aria-label={`Elegir ${cfg.rowLabel(r)}`} checked={selected.has(id(r))} onChange={(e) => toggle(r, e.target.checked)} className="-my-2" />,
    })
  }
  cfg.columns.forEach((c, i) => {
    columns.push({
      key: c.key,
      header: c.header,
      primary: c.primary ?? (i === 0 && !c.render ? true : undefined),
      render: c.render ?? ((r) => text(getPath(r, c.path as string))),
      sortValue: c.path && !c.render ? (r) => String(getPath(r, c.path as string) ?? '') : undefined,
    })
  })

  const rowActions = (cfg.rowActions ?? []).filter((a) => can(a.privileges) && (!a.adminOnly || admin) && !a.hideFor?.(access))
  columns.push({
    key: '__actions',
    header: 'Acciones',
    render: (r) => {
      const blocked = cfg.remove?.blockedReason?.(r)
      return (
        <div className="flex flex-wrap gap-1">
          {canEdit ? (
            <Button variant="ghost" className="px-3" onClick={() => setPending({ kind: 'entity', mode: 'edit', row: r })} aria-label={`Editar ${cfg.rowLabel(r)}`}>
              Editar
            </Button>
          ) : (
            cfg.fields.length > 0 && !cfg.detail && (
              <Button variant="ghost" className="px-3" onClick={() => setPending({ kind: 'entity', mode: 'view', row: r })} aria-label={`Ver ${cfg.rowLabel(r)}`}>
                Ver
              </Button>
            )
          )}
          {cfg.detail && (
            <Button variant="ghost" className="px-3" onClick={() => setPending({ kind: 'detail', row: r })} aria-label={`${cfg.detail.label}: ${cfg.rowLabel(r)}`}>
              {cfg.detail.label}
            </Button>
          )}
          {rowActions
            .filter((a) => !a.visible || a.visible(r))
            .map((a) => (
              <Button key={a.id} variant="ghost" className="px-3" onClick={() => setPending({ kind: 'action', action: a, rows: [r] })} aria-label={`${a.label}: ${cfg.rowLabel(r)}`}>
                {a.label}
              </Button>
            ))}
          {canRemove && (
            <Button
              variant="ghost"
              className="px-3 text-danger"
              disabled={Boolean(blocked)}
              title={blocked}
              onClick={() => setPending({ kind: 'action', action: deleteAction, rows: [r] })}
              aria-label={`Borrar ${cfg.rowLabel(r)}`}
            >
              Borrar
            </Button>
          )}
        </div>
      )
    },
  })

  const hasFilters = Boolean(applied.search) || (cfg.list.filters ?? []).some((f) => (applied.filters[f.param] ?? '') !== (f.default ?? ''))
  const error = query.error
  const forbidden = error instanceof ApiError && (error.status === 403 || error.code === 'action_not_allowed')

  if (blocked) {
    return (
      <div>
        <PageHeader title={cfg.title} description={cfg.description} />
        <EmptyState icon={<Construction className="h-8 w-8" />} title="Disponible próximamente" description={blocked} />
      </div>
    )
  }

  return (
    <div>
      <PageHeader
        title={cfg.title}
        description={cfg.description}
        actions={
          canCreate && (
            <Button onClick={() => setPending({ kind: 'entity', mode: 'create', row: null })}>
              <Plus aria-hidden className="h-4 w-4" />
              {`Nuevo ${cfg.singular}`}
            </Button>
          )
        }
      />

      {(cfg.list.searchParam || cfg.list.filters?.length) && (
        <form onSubmit={apply} role="search" aria-label={`Filtrar ${cfg.title.toLowerCase()}`} className="mb-4 grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {cfg.list.searchParam && (
            <Input
              label="Buscar"
              type="search"
              value={draft.search}
              placeholder={cfg.list.searchPlaceholder}
              onChange={(e) => setDraft((d) => ({ ...d, search: e.target.value }))}
              className="sm:col-span-2"
            />
          )}
          {(cfg.list.filters ?? []).map((f) =>
            f.type === 'date' ? (
              <Input key={f.param} label={f.label} type="date" value={draft.filters[f.param] ?? ''} onChange={(e) => setDraft((d) => ({ ...d, filters: { ...d.filters, [f.param]: e.target.value } }))} />
            ) : f.type === 'select' && f.source ? (
              <SourceFilter key={f.param} spec={f} value={draft.filters[f.param] ?? ''} onChange={(v) => setDraft((d) => ({ ...d, filters: { ...d.filters, [f.param]: v } }))} />
            ) : f.type === 'select' ? (
              <Select key={f.param} label={f.label} options={f.options ?? []} value={draft.filters[f.param] ?? ''} onChange={(e) => setDraft((d) => ({ ...d, filters: { ...d.filters, [f.param]: e.target.value } }))} />
            ) : (
              <Input key={f.param} label={f.label} value={draft.filters[f.param] ?? ''} onChange={(e) => setDraft((d) => ({ ...d, filters: { ...d.filters, [f.param]: e.target.value } }))} />
            ),
          )}
          <div className="flex gap-2">
            <Button type="submit" className="flex-1 sm:flex-none">
              <Search aria-hidden className="h-4 w-4" />
              Buscar
            </Button>
            {hasFilters && (
              <Button variant="secondary" onClick={clear}>
                Quitar filtros
              </Button>
            )}
          </div>
        </form>
      )}

      {selectable && selected.size > 0 && (
        <div role="region" aria-label="Acciones sobre la selección" className="mb-3 flex flex-wrap items-center gap-2 rounded border border-line bg-subtle px-3 py-2 text-sm">
          <span className="mr-2">{selected.size === 1 ? '1 elegido' : `${selected.size} elegidos`}</span>
          {bulk.map((a) => (
            <Button key={a.id} variant={a.danger ? 'danger' : 'secondary'} onClick={() => setPending({ kind: 'action', action: a, rows: [...selected.values()] })}>
              {a.id === 'delete' ? `Borrar ${selected.size === 1 ? 'elegido' : 'elegidos'}` : a.label}
            </Button>
          ))}
          <Button variant="ghost" onClick={() => setSelected(new Map())}>
            Quitar selección
          </Button>
        </div>
      )}

      {forbidden ? (
        <EmptyState icon={<Lock className="h-8 w-8" />} title="Sin permiso" description="Tu cuenta no tiene acceso a esta información. Pide a un administrador que revise tu rol." />
      ) : (
        <>
          <DataTable
            columns={columns}
            rows={rows}
            rowKey={id}
            caption={cfg.title}
            pageSize={Math.max(rows.length, 1)}
            loading={query.isLoading}
            error={error ? describeError(error).message : undefined}
            onRetry={() => void query.refetch()}
            emptyTitle={hasFilters ? 'Sin resultados' : `No hay ${cfg.title.toLowerCase()} registrados`}
            emptyDescription={hasFilters ? 'Prueba con otra búsqueda o quita los filtros.' : (cfg.emptyHint ?? (canCreate ? `Usa «Nuevo ${cfg.singular}» para crear el primero.` : undefined))}
          />
          {!error && <Pager page={page} pageSize={rp} total={query.data?.total ?? 0} onPage={(p) => { setPage(p); setSelected(new Map()) }} disabled={query.isFetching} />}
        </>
      )}

      {pending?.kind === 'entity' && <EntityDialog cfg={cfg} mode={pending.mode} row={pending.row} onClose={() => setPending(null)} />}
      {pending?.kind === 'detail' && cfg.detail && cfg.detail.render(pending.row, () => setPending(null))}
      {pending?.kind === 'action' && (
        <ActionDialog
          cfgId={cfg.id}
          action={pending.action}
          rows={pending.rows}
          label={cfg.rowLabel}
          errorMessages={cfg.errorMessages}
          onClose={() => setPending(null)}
          onDone={() => {
            setPending(null)
            setSelected(new Map())
          }}
        />
      )}
    </div>
  )
}
