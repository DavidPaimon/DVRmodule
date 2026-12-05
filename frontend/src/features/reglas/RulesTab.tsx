import { useMemo, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Copy, Pencil, Plus, Trash2, Users } from 'lucide-react'
import { Button, Checkbox, DataTable, Dialog, ErrorState, IconButton, Input, Skeleton, toast, type Column } from '../../shared/ui'
import { deleteRule, deleteRules, errorText, findRule, listRules, RULES_PAGE, ruleConfig, saveRule } from './api'
import { ServerPager } from './ServerPager'
import { AssignDialog } from './AssignDialog'
import { RuleForm } from './form/RuleForm'
import { RuleWizard } from './RuleWizard'
import { availableTypes, GROUPS, RULE_TYPE_BY_ID, RULE_TYPE_BY_KEY, type RuleType } from './ruleTypes'
import { buildPayload, parseRule, type RuleRow } from './serialize'

const hms = (secs: number) => {
  const s = ((secs % 86400) + 86400) % 86400
  const p = (n: number) => String(n).padStart(2, '0')
  return `${p(Math.floor(s / 3600))}:${p(Math.floor((s % 3600) / 60))}`
}

const RULES_KEY = ['reglas', 'rules'] as const

function EditRule({ type, row, onDone }: { type: RuleType; row: RuleRow; onDone: () => void }) {
  const qc = useQueryClient()
  const q = useQuery({ queryKey: [...RULES_KEY, 'one', row.id], queryFn: () => findRule(row.id ?? '') })
  if (q.isLoading) return <Skeleton className="h-64 w-full" />
  if (q.isError) return <ErrorState message={errorText(q.error, 'No se pudo cargar la regla.')} onRetry={() => void q.refetch()} />
  const current = q.data ?? row
  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold">
        Editar «{current.name}» · {type.name}
      </h2>
      <RuleForm
        type={type}
        initial={parseRule(type, current)}
        submitLabel="Guardar cambios"
        onCancel={onDone}
        onSubmit={async (v) => {
          await saveRule(buildPayload(type, v, row.id), type.key)
          await qc.invalidateQueries({ queryKey: RULES_KEY })
          toast.success(`Regla «${String(v.name)}» actualizada.`)
          onDone()
        }}
      />
    </div>
  )
}

type View = { mode: 'list' } | { mode: 'new' } | { mode: 'edit'; row: RuleRow; type: RuleType }

export function RulesTab() {
  const qc = useQueryClient()
  const cfg = useQuery({ queryKey: [...RULES_KEY, 'config'], queryFn: ruleConfig, staleTime: 5 * 60_000 })
  const types = useMemo(() => availableTypes(cfg.data ?? null), [cfg.data])
  const [view, setView] = useState<View>({ mode: 'list' })
  const [typeId, setTypeId] = useState(1)
  const [text, setText] = useState('')
  const [applied, setApplied] = useState('')
  const [assign, setAssign] = useState<RuleRow | null>(null)
  const [del, setDel] = useState<RuleRow | null>(null)
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [batch, setBatch] = useState(false)
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)

  const type = RULE_TYPE_BY_ID.get(typeId) ?? types[0]
  const list = useQuery({
    queryKey: [...RULES_KEY, 'list', type?.key, applied, page],
    queryFn: () => listRules(type?.key ?? '', { name: applied, page }),
    enabled: !!type,
  })

  const refresh = () => qc.invalidateQueries({ queryKey: RULES_KEY })

  const confirmDelete = async () => {
    if (!del || lock.current) return
    lock.current = true
    setBusy(true)
    try {
      await deleteRule(del.id ?? '')
      toast.success(`Regla «${del.name}» borrada.`)
      setDel(null)
      await refresh()
    } catch (e) {
      toast.error(errorText(e))
    } finally {
      lock.current = false
      setBusy(false)
    }
  }

  const confirmBatch = async () => {
    if (lock.current || selected.size === 0) return
    lock.current = true
    setBusy(true)
    try {
      const n = selected.size
      await deleteRules([...selected])
      toast.success(`Se borraron ${n} regla${n === 1 ? '' : 's'}.`)
      setBatch(false)
      setSelected(new Set())
      await refresh()
    } catch (e) {
      toast.error(errorText(e))
    } finally {
      lock.current = false
      setBusy(false)
    }
  }

  const duplicate = async (row: RuleRow) => {
    if (!type || lock.current) return
    lock.current = true
    try {
      await saveRule(buildPayload(type, { ...parseRule(type, row), name: `${row.name ?? ''} (copia)`.slice(0, 40) }), type.key)
      toast.success(`Se creó «${row.name} (copia)». Asígnala a los vehículos que correspondan.`)
      await refresh()
    } catch (e) {
      toast.error(errorText(e))
    } finally {
      lock.current = false
    }
  }

  if (cfg.isLoading) return <Skeleton className="h-40 w-full" />
  if (cfg.isError) return <ErrorState message={errorText(cfg.error, 'No se pudo leer la configuración de reglas.')} onRetry={() => void cfg.refetch()} />

  if (view.mode === 'new') {
    return (
      <RuleWizard
        types={types}
        onCancel={() => setView({ mode: 'list' })}
        onDone={({ type: t }) => {
          setTypeId(t.id)
          void refresh()
          setView({ mode: 'list' })
        }}
      />
    )
  }
  if (view.mode === 'edit') return <EditRule type={view.type} row={view.row} onDone={() => setView({ mode: 'list' })} />

  const columns: Column<RuleRow>[] = [
    {
      key: 'name',
      header: 'Nombre',
      primary: true,
      sortValue: (r) => r.name ?? '',
      render: (r) => (
        <Checkbox
          label={r.name ?? ''}
          aria-label={`Seleccionar ${r.name}`}
          checked={selected.has(String(r.id))}
          onChange={() =>
            setSelected((s) => {
              const next = new Set(s)
              if (next.has(String(r.id))) next.delete(String(r.id))
              else next.add(String(r.id))
              return next
            })
          }
        />
      ),
    },
    { key: 'company', header: 'Empresa', render: (r) => r.company?.name ?? '—' },
    { key: 'time', header: 'Horario', render: (r) => (type?.light ? 'Todo el día' : `${hms(Number(r.beginTime) || 0)} a ${hms(Number(r.endTime) || 0)}${Number(r.endTime) >= 86400 ? ' (día siguiente)' : ''}`) },
    { key: 'scope', header: 'Aplica a', render: (r) => (Number(r.matchAllVehi) === 1 ? 'Todos los vehículos' : 'Vehículos asignados') },
    {
      key: 'actions',
      header: 'Acciones',
      render: (r) => (
        <div className="-my-2 flex">
          {!type?.noAssign && <IconButton label={`Asignar ${r.name}`} icon={<Users className="h-5 w-5" />} onClick={() => setAssign(r)} />}
          <IconButton label={`Editar ${r.name}`} icon={<Pencil className="h-5 w-5" />} onClick={() => type && setView({ mode: 'edit', row: r, type })} />
          <IconButton label={`Duplicar ${r.name}`} icon={<Copy className="h-5 w-5" />} onClick={() => void duplicate(r)} />
          <IconButton label={`Borrar ${r.name}`} icon={<Trash2 className="h-5 w-5" />} onClick={() => setDel(r)} />
        </div>
      ),
    },
  ]

  const rowType = (r: RuleRow) => RULE_TYPE_BY_ID.get(Number(r.type)) ?? (type?.key ? RULE_TYPE_BY_KEY.get(type.key) : undefined) ?? type

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-end">
        <div className="flex flex-col gap-1.5 md:w-72">
          <label htmlFor="rule-type" className="text-sm font-medium">
            Tipo de regla
          </label>
          <select
            id="rule-type"
            value={type?.id ?? ''}
            onChange={(e) => {
              setTypeId(Number(e.target.value))
              setPage(1)
              setSelected(new Set())
              setApplied('')
              setText('')
            }}
            className="min-h-touch w-full rounded border border-line bg-surface px-3 text-base text-fg"
          >
            {GROUPS.map((g) => {
              const items = types.filter((t) => t.group === g.id)
              return items.length === 0 ? null : (
                <optgroup key={g.id} label={g.label}>
                  {items.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </optgroup>
              )
            })}
          </select>
        </div>
        <form
          role="search"
          className="flex flex-1 items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            setApplied(text.trim())
            setPage(1)
          }}
        >
          <Input label="Buscar por nombre de regla o empresa" value={text} onChange={(e) => setText(e.target.value)} className="flex-1" />
          <Button type="submit" variant="secondary">
            Buscar
          </Button>
        </form>
        <Button onClick={() => setView({ mode: 'new' })}>
          <Plus aria-hidden className="h-4 w-4" />
          Nueva regla
        </Button>
      </div>

      <DataTable
        caption={`Reglas de tipo ${type?.name ?? ''}`}
        columns={columns}
        rows={list.data?.rows ?? []}
        rowKey={(r) => String(r.id)}
        pageSize={RULES_PAGE}
        loading={list.isLoading}
        error={list.isError ? errorText(list.error, 'No se pudieron cargar las reglas.') : undefined}
        onRetry={() => void list.refetch()}
        emptyTitle={applied ? 'Ninguna regla coincide' : `Aún no hay reglas de «${type?.name ?? ''}»`}
        emptyDescription={applied ? 'Prueba con otro nombre.' : 'Usa «Nueva regla» para crear la primera.'}
      />
      <ServerPager page={page} pageSize={RULES_PAGE} total={list.data?.total ?? 0} onPage={(p) => { setPage(p); setSelected(new Set()) }} />
      {selected.size > 0 && (
        <div className="flex items-center gap-3 text-sm">
          <span aria-live="polite">{selected.size} {selected.size === 1 ? 'regla seleccionada' : 'reglas seleccionadas'}</span>
          <Button variant="danger" onClick={() => setBatch(true)}>
            Borrar {selected.size} {selected.size === 1 ? 'regla' : 'reglas'}
          </Button>
        </div>
      )}

      {assign && rowType(assign) && <AssignDialog rule={assign} type={rowType(assign) as RuleType} onClose={() => setAssign(null)} />}
      <Dialog
        open={batch}
        onClose={() => !busy && setBatch(false)}
        title="Borrar reglas seleccionadas"
        footer={
          <>
            <Button variant="secondary" onClick={() => setBatch(false)} disabled={busy}>
              Conservar reglas
            </Button>
            <Button variant="danger" loading={busy} onClick={() => void confirmBatch()}>
              Borrar {selected.size} {selected.size === 1 ? 'regla' : 'reglas'}
            </Button>
          </>
        }
      >
        <p className="text-sm">Vas a borrar {selected.size} {selected.size === 1 ? 'regla' : 'reglas'}. Los vehículos dejarán de evaluarlas y no se pueden restaurar.</p>
      </Dialog>
      <Dialog
        open={!!del}
        onClose={() => !busy && setDel(null)}
        title="Borrar regla"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDel(null)} disabled={busy}>
              Conservar regla
            </Button>
            <Button variant="danger" loading={busy} onClick={() => void confirmDelete()}>
              Borrar regla
            </Button>
          </>
        }
      >
        <p className="text-sm">
          Vas a borrar la regla «{del?.name}». Los vehículos dejarán de evaluarla y no se puede restaurar.
        </p>
      </Dialog>
    </div>
  )
}
