import { useMemo, useRef, useState } from 'react'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Folder, Plus } from 'lucide-react'
import { Button, Checkbox, EmptyState, ErrorState, Input, PageHeader, Select, Skeleton, toast } from '../../../shared/ui'
import { ConfirmDialog } from '../../../shared/ui/ConfirmDialog'
import { FormDialog } from '../../../shared/ui/FormDialog'
import { Pager } from '../../../shared/ui/Pager'
import { cn } from '../../../shared/lib/cn'
import { describeError, errorText } from '../engine/errors'
import { cmsRead, fetchList, postJsonField } from '../engine/transport'
import { useCan } from '../engine/useCan'
import type { Row } from '../engine/types'

interface Node {
  id: string
  name: string
  parentId: number
  level: number
  count: number
}

const RP = 20
const KEY = ['gestion', 'flotas']

function useTree() {
  return useQuery({
    queryKey: [...KEY, 'arbol'],
    queryFn: async () => ((await cmsRead<{ infos?: Node[] }>('StandardVehicleTeamAction_loadCompanyTeamsCount')).infos ?? []).map((n) => ({ ...n, id: String(n.id) })),
    retry: false,
  })
}

function VehicleList({ title, nodeId, selected, onToggle, only }: { title: string; nodeId: string; selected: Set<string>; onToggle: (plate: string, on: boolean) => void; only?: (r: Row) => boolean }) {
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [applied, setApplied] = useState('')
  const q = useQuery({
    queryKey: [...KEY, 'vehiculos', nodeId, page, applied],
    queryFn: ({ signal }) => fetchList({ action: 'StandardVehicleTeamAction_loadVehiclesByCompany', page, rp: RP, params: { id: nodeId, name: applied } }, signal),
    placeholderData: keepPreviousData,
    retry: false,
  })
  const rows = (q.data?.rows ?? []).filter((r) => (only ? only(r) : true))
  return (
    <section aria-label={title} className="min-w-0 rounded border border-line">
      <div className="flex flex-col gap-2 border-b border-line p-3">
        <h3 className="text-sm font-semibold">{title}</h3>
        <form
          className="flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            setApplied(search)
            setPage(1)
          }}
        >
          <Input label="Buscar placa" type="search" value={search} onChange={(e) => setSearch(e.target.value)} className="flex-1" />
          <Button type="submit" variant="secondary">
            Buscar
          </Button>
        </form>
      </div>
      <div className="p-2">
        {q.isLoading && <Skeleton className="h-24 w-full" />}
        {q.isError && <ErrorState message={describeError(q.error).message} onRetry={() => void q.refetch()} />}
        {q.data && rows.length === 0 && <p className="px-2 py-6 text-center text-sm text-muted">No hay vehículos.</p>}
        <ul className="grid grid-cols-1 sm:grid-cols-2">
          {rows.map((r) => (
            <li key={String(r.id)}>
              <Checkbox label={String(r.name)} checked={selected.has(String(r.name))} onChange={(e) => onToggle(String(r.name), e.target.checked)} />
            </li>
          ))}
        </ul>
        <Pager page={page} pageSize={RP} total={q.data?.total ?? 0} onPage={setPage} disabled={q.isFetching} />
      </div>
    </section>
  )
}

export default function TeamsPage() {
  const can = useCan()
  const qc = useQueryClient()
  const tree = useTree()
  const [current, setCurrent] = useState<string | null>(null)
  const [dialog, setDialog] = useState<null | 'new' | 'rename' | 'delete'>(null)
  const [name, setName] = useState('')
  const [nameError, setNameError] = useState<string>()
  const [formError, setFormError] = useState<string>()
  const [assigned, setAssigned] = useState<Set<string>>(new Set())
  const [free, setFree] = useState<Set<string>>(new Set())
  const [target, setTarget] = useState('')
  const lock = useRef(false)

  const nodes = useMemo(() => tree.data ?? [], [tree.data])
  const node = nodes.find((n) => n.id === current) ?? null
  const companyOf = (n: Node | null) => (n ? (n.level === 2 ? nodes.find((c) => c.id === String(n.parentId)) : n) : undefined)
  const company = companyOf(node)
  const fleets = useMemo(() => nodes.filter((n) => n.level === 2 && n.parentId === Number(company?.id)), [nodes, company])
  const canEdit = can([38])

  const mutate = useMutation({
    mutationFn: async (run: () => Promise<unknown>) => run(),
  })

  const done = async (message: string) => {
    toast.success(message)
    setDialog(null)
    setAssigned(new Set())
    setFree(new Set())
    await qc.invalidateQueries({ queryKey: KEY })
  }

  const exec = async (run: () => Promise<unknown>, message: string) => {
    if (lock.current) return
    lock.current = true
    setFormError(undefined)
    try {
      await mutate.mutateAsync(run)
      await done(message)
    } catch (e) {
      const text = errorText(describeError(e))
      if (dialog) setFormError(text)
      else toast.error(text)
    } finally {
      lock.current = false
    }
  }

  const saveName = () => {
    const v = name.trim()
    if (!v) return setNameError('Escribe el nombre de la flota.')
    if (v.length > 32) return setNameError('El nombre admite hasta 32 caracteres.')
    setNameError(undefined)
    if (dialog === 'new' && company) void exec(() => postJsonField('StandardVehicleTeamAction_add', { name: v, parentId: Number(company.id) }), `Se creó la flota «${v}» en ${company.name}.`)
    if (dialog === 'rename' && node) void exec(() => postJsonField('StandardVehicleTeamAction_save', { name: v }, { id: node.id }), `La flota ahora se llama «${v}».`)
  }

  const moveIn = (groupId: string, plates: string[], label: string) =>
    exec(() => postJsonField('StandardVehicleTeamAction_moveSelect', { vehiIdnos: plates.join(',') }, { groupId }), `Se movieron ${plates.length} vehículos a ${label}.`)

  return (
    <div>
      <PageHeader title="Flotas" description="Agrupa los vehículos de cada empresa en flotas." />
      {tree.isLoading && <Skeleton className="h-40 w-full" />}
      {tree.isError && <ErrorState message={describeError(tree.error).message} onRetry={() => void tree.refetch()} />}
      {tree.data && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[18rem_1fr]">
          <nav aria-label="Empresas y flotas" className="min-w-0 rounded border border-line p-2">
            <ul className="flex flex-col">
              {nodes.filter((n) => n.level !== 2).map((c) => (
                <li key={c.id}>
                  <button type="button" aria-current={current === c.id} onClick={() => { setCurrent(c.id); setAssigned(new Set()); setFree(new Set()) }} className={cn('flex min-h-touch w-full items-center justify-between gap-2 rounded px-2 text-left text-sm hover:bg-subtle', current === c.id && 'bg-subtle font-medium')}>
                    <span className="min-w-0 break-words">{c.name}</span>
                    <span className="text-muted">{c.count}</span>
                  </button>
                  <ul className="ml-4 border-l border-line">
                    {nodes.filter((f) => f.level === 2 && f.parentId === Number(c.id)).map((f) => (
                      <li key={f.id}>
                        <button type="button" aria-current={current === f.id} onClick={() => { setCurrent(f.id); setAssigned(new Set()); setFree(new Set()) }} className={cn('flex min-h-touch w-full items-center justify-between gap-2 rounded px-2 text-left text-sm hover:bg-subtle', current === f.id && 'bg-subtle font-medium')}>
                          <span className="min-w-0 break-words">{f.name}</span>
                          <span className="text-muted">{f.count}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          </nav>

          <div className="min-w-0">
            {!node ? (
              <EmptyState icon={<Folder className="h-8 w-8" />} title="Elige una empresa o una flota" description="Verás sus vehículos y podrás organizarlos." />
            ) : (
              <div className="flex flex-col gap-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="min-w-0 break-words text-lg font-semibold">{node.name}</h2>
                  {canEdit && (
                    <div className="flex flex-wrap gap-2">
                      <Button variant="secondary" onClick={() => { setName(''); setNameError(undefined); setFormError(undefined); setDialog('new') }}>
                        <Plus aria-hidden className="h-4 w-4" />
                        Nueva flota
                      </Button>
                      {node.level === 2 && (
                        <>
                          <Button variant="secondary" onClick={() => { setName(node.name); setNameError(undefined); setFormError(undefined); setDialog('rename') }}>
                            Renombrar flota
                          </Button>
                          <Button variant="secondary" className="text-danger" onClick={() => { setFormError(undefined); setDialog('delete') }}>
                            Borrar flota
                          </Button>
                        </>
                      )}
                    </div>
                  )}
                </div>

                <VehicleList title={node.level === 2 ? 'Vehículos de esta flota' : 'Vehículos de la empresa'} nodeId={node.id} selected={assigned} onToggle={(p, on) => setAssigned((s) => { const n = new Set(s); if (on) n.add(p); else n.delete(p); return n })} />
                {canEdit && assigned.size > 0 && node.level === 2 && (
                  <Button variant="secondary" className="self-start" onClick={() => void exec(() => postJsonField('StandardVehicleTeamAction_removeSelect', { vehiIdnos: [...assigned].join(',') }, { groupId: node.id }), `Se sacaron ${assigned.size} vehículos de la flota «${node.name}».`)}>
                    {`Sacar ${assigned.size} de la flota`}
                  </Button>
                )}
                {canEdit && assigned.size > 0 && node.level === 1 && fleets.length > 0 && (
                  <div className="flex flex-wrap items-end gap-2">
                    <Select label="Mover a la flota" className="min-w-48" options={[{ value: '', label: 'Elige una flota' }, ...fleets.map((f) => ({ value: f.id, label: f.name }))]} value={target} onChange={(e) => setTarget(e.target.value)} />
                    <Button disabled={!target} onClick={() => void moveIn(target, [...assigned], `la flota «${fleets.find((f) => f.id === target)?.name ?? ''}»`)}>
                      {`Mover ${assigned.size} vehículos`}
                    </Button>
                  </div>
                )}

                {node.level === 2 && company && (
                  <>
                    <VehicleList title="Vehículos de la empresa sin flota" nodeId={company.id} selected={free} onToggle={(p, on) => setFree((s) => { const n = new Set(s); if (on) n.add(p); else n.delete(p); return n })} only={(r) => Number(r.parentId) === Number(company.id)} />
                    {canEdit && free.size > 0 && (
                      <Button className="self-start" onClick={() => void moveIn(node.id, [...free], `la flota «${node.name}»`)}>
                        {`Mover ${free.size} a esta flota`}
                      </Button>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      <FormDialog open={dialog === 'new' || dialog === 'rename'} title={dialog === 'new' ? `Nueva flota en ${company?.name ?? ''}` : 'Renombrar flota'} size="md" onClose={() => setDialog(null)} onSubmit={saveName} submitLabel={dialog === 'new' ? 'Crear flota' : 'Guardar nombre'} busy={mutate.isPending} error={formError}>
        <Input label="Nombre de la flota *" value={name} maxLength={32} error={nameError} onChange={(e) => setName(e.target.value)} data-autofocus />
      </FormDialog>
      <ConfirmDialog
        open={dialog === 'delete'}
        title="Borrar flota"
        confirmLabel="Borrar flota"
        danger
        busy={mutate.isPending}
        onCancel={() => setDialog(null)}
        onConfirm={() => node && void exec(() => cmsRead('StandardVehicleTeamAction_delete', { id: node.id }), `Se borró la flota «${node.name}».`)}
      >
        <p>Vas a borrar la flota «{node?.name}». Solo se puede borrar si no tiene vehículos ni subflotas.</p>
        {formError && <p role="alert" className="mt-3 text-danger">{formError}</p>}
      </ConfirmDialog>
    </div>
  )
}
