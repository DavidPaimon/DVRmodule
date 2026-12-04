import { useMemo, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Trash2 } from 'lucide-react'
import { Button, Checkbox, DataTable, Dialog, EmptyState, ErrorState, IconButton, Input, Skeleton, Tabs, toast, type Column } from '../../shared/ui'
import { normalize } from '../../shared/lib/normalize'
import { deleteAssignments, errorText, listAssignments, rulesByVehicle, saveVehiclePermits, type Assignment } from './api'
import { GROUPS, RULE_TYPE_BY_ID, typeName } from './ruleTypes'
import { VehiclePicker } from './VehiclePicker'

function VehicleRules({ plate }: { plate: string }) {
  const qc = useQueryClient()
  const q = useQuery({ queryKey: ['reglas', 'assign', 'byVehicle', plate], queryFn: () => rulesByVehicle(plate) })
  const [chosen, setChosen] = useState<Set<number> | null>(null)
  const [text, setText] = useState('')
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const lock = useRef(false)

  const current = chosen ?? q.data?.mine ?? new Set<number>()
  const grouped = useMemo(() => {
    const needle = normalize(text)
    const rules = (q.data?.all ?? []).filter((r) => needle === '' || normalize(r.name).includes(needle))
    return GROUPS.map((g) => ({ g, items: rules.filter((r) => (RULE_TYPE_BY_ID.get(Number(r.type))?.group ?? 'otras') === g.id) })).filter((x) => x.items.length > 0)
  }, [q.data, text])

  if (q.isLoading) return <Skeleton className="h-40 w-full" />
  if (q.isError) return <ErrorState message={errorText(q.error, 'No se pudieron cargar las reglas del vehículo.')} onRetry={() => void q.refetch()} />
  if ((q.data?.all.length ?? 0) === 0)
    return <EmptyState title="No hay reglas disponibles para este vehículo" description="Crea una regla en la pestaña Reglas y vuelve aquí." />

  const toggle = (id: number) => {
    const next = new Set(current)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setChosen(next)
    setAsking(false)
  }

  const save = async () => {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    setError(null)
    try {
      await saveVehiclePermits(plate, [...current])
      toast.success(`Se guardaron ${current.size} regla${current.size === 1 ? '' : 's'} para ${plate}.`)
      setAsking(false)
      setChosen(null)
      await qc.invalidateQueries({ queryKey: ['reglas', 'assign'] })
    } catch (e) {
      setError(errorText(e))
    } finally {
      lock.current = false
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Input label="Buscar regla" value={text} onChange={(e) => setText(e.target.value)} />
      {grouped.length === 0 && <p className="py-4 text-center text-sm text-muted">Ninguna regla coincide con la búsqueda.</p>}
      {grouped.map(({ g, items }) => (
        <section key={g.id} aria-label={g.label}>
          <h3 className="mb-1 text-sm font-medium text-muted">{g.label}</h3>
          <ul className="grid gap-x-6 sm:grid-cols-2">
            {items.map((r) => (
              <li key={r.id} className="border-b border-line">
                <Checkbox label={r.name} checked={current.has(r.id)} onChange={() => toggle(r.id)} />
              </li>
            ))}
          </ul>
        </section>
      ))}
      <p aria-live="polite" className="text-sm font-medium">
        {current.size} {current.size === 1 ? 'regla seleccionada' : 'reglas seleccionadas'}
      </p>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      {asking ? (
        <div role="alert" className="flex flex-col gap-2 rounded border border-line p-3 text-sm">
          <p>¿Guardar {current.size} regla{current.size === 1 ? '' : 's'} para el vehículo {plate}? Reemplaza las que tiene ahora.</p>
          <div className="flex gap-2">
            <Button loading={busy} onClick={() => void save()}>
              Sí, guardar
            </Button>
            <Button variant="secondary" onClick={() => setAsking(false)}>
              Cancelar
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex sm:justify-end">
          <Button
            disabled={current.size === 0}
            onClick={() => setAsking(true)}
          >
            Guardar reglas de {plate}
          </Button>
        </div>
      )}
      {current.size === 0 && <p className="text-sm text-muted">Marca al menos una regla para poder guardar.</p>}
    </div>
  )
}

function ByVehicle() {
  const [sel, setSel] = useState<Set<string>>(new Set())
  const plate = [...sel][0]
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,22rem)_1fr]">
      <div>
        <h2 className="mb-2 text-base font-semibold">1. Elige el vehículo</h2>
        <VehiclePicker single selected={sel} onChange={setSel} />
      </div>
      <div>
        <h2 className="mb-2 text-base font-semibold">2. Marca sus reglas</h2>
        {plate ? <VehicleRules key={plate} plate={plate} /> : <EmptyState title="Elige un vehículo" description="Sus reglas aparecerán aquí." />}
      </div>
    </div>
  )
}

function Current() {
  const qc = useQueryClient()
  const [text, setText] = useState('')
  const [applied, setApplied] = useState('')
  const [del, setDel] = useState<Assignment | null>(null)
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)
  const q = useQuery({ queryKey: ['reglas', 'assign', 'current', applied], queryFn: () => listAssignments({ nameLike: applied }) })

  const confirm = async () => {
    if (!del || lock.current) return
    lock.current = true
    setBusy(true)
    try {
      await deleteAssignments([del.id])
      toast.success(`Se quitó «${del.rule?.name}» del vehículo ${del.vehicle?.vehiIDNO}.`)
      setDel(null)
      await qc.invalidateQueries({ queryKey: ['reglas', 'assign'] })
    } catch (e) {
      toast.error(errorText(e))
    } finally {
      lock.current = false
      setBusy(false)
    }
  }

  const columns: Column<Assignment>[] = [
    { key: 'plate', header: 'Vehículo', primary: true, render: (r) => r.vehicle?.vehiIDNO ?? '', sortValue: (r) => r.vehicle?.vehiIDNO ?? '' },
    { key: 'rule', header: 'Regla', render: (r) => r.rule?.name ?? '', sortValue: (r) => r.rule?.name ?? '' },
    { key: 'type', header: 'Tipo', render: (r) => typeName(r.rule?.type ?? '') },
    {
      key: 'actions',
      header: 'Acciones',
      render: (r) => (
        <div className="-my-2">
          <IconButton label={`Quitar ${r.rule?.name} de ${r.vehicle?.vehiIDNO}`} icon={<Trash2 className="h-5 w-5" />} onClick={() => setDel(r)} />
        </div>
      ),
    },
  ]

  return (
    <div className="flex flex-col gap-4">
      <form
        role="search"
        className="flex items-end gap-2 md:max-w-lg"
        onSubmit={(e) => {
          e.preventDefault()
          setApplied(text.trim())
        }}
      >
        <Input label="Buscar por placa o ID" value={text} onChange={(e) => setText(e.target.value)} className="flex-1" />
        <Button type="submit" variant="secondary">
          Buscar
        </Button>
      </form>
      <DataTable
        caption="Reglas asignadas a vehículos"
        columns={columns}
        rows={q.data?.rows ?? []}
        rowKey={(r) => String(r.id)}
        pageSize={20}
        loading={q.isLoading}
        error={q.isError ? errorText(q.error, 'No se pudieron cargar las asignaciones.') : undefined}
        onRetry={() => void q.refetch()}
        emptyTitle={applied ? 'Ninguna asignación coincide' : 'Aún no hay reglas asignadas a vehículos'}
        emptyDescription={applied ? 'Prueba con otra placa.' : 'Asigna reglas desde «Por vehículo» o desde la pestaña Reglas.'}
      />
      <Dialog
        open={!!del}
        onClose={() => !busy && setDel(null)}
        title="Quitar regla del vehículo"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDel(null)} disabled={busy}>
              Conservar asignación
            </Button>
            <Button variant="danger" loading={busy} onClick={() => void confirm()}>
              Quitar regla
            </Button>
          </>
        }
      >
        <p className="text-sm">
          Vas a quitar la regla «{del?.rule?.name}» del vehículo {del?.vehicle?.vehiIDNO}. La regla sigue existiendo; solo deja de aplicarse a ese vehículo.
        </p>
      </Dialog>
    </div>
  )
}

export function AssignmentTab() {
  return (
    <Tabs
      label="Asignación"
      tabs={[
        { id: 'veh', label: 'Por vehículo', panel: <ByVehicle /> },
        { id: 'cur', label: 'Asignaciones actuales', panel: <Current /> },
      ]}
    />
  )
}
