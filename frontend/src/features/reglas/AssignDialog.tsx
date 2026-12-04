import { useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button, Checkbox, Dialog, EmptyState, ErrorState, Input, Select, Skeleton, Tabs, toast } from '../../shared/ui'
import { assignRuleToCompanies, assignRuleToVehicles, errorText, listAssignVehicles, listCompanies } from './api'
import type { RuleType } from './ruleTypes'
import type { RuleRow } from './serialize'

const RP = 50

interface Props {
  rule: RuleRow
  type: RuleType
  onClose: () => void
}

/** Botón destructivo con confirmación en línea que nombra el objeto afectado. */
function ConfirmAction({ label, question, confirmLabel, disabled, busy, onConfirm }: { label: string; question: string; confirmLabel: string; disabled: boolean; busy: boolean; onConfirm: () => void }) {
  const [asking, setAsking] = useState(false)
  if (!asking) {
    return (
      <Button variant="secondary" disabled={disabled} onClick={() => setAsking(true)}>
        {label}
      </Button>
    )
  }
  return (
    <div role="alert" className="flex flex-col gap-2 rounded border border-line p-3 text-sm">
      <p>{question}</p>
      <div className="flex gap-2">
        <Button
          variant="danger"
          loading={busy}
          onClick={() => {
            setAsking(false)
            onConfirm()
          }}
        >
          {confirmLabel}
        </Button>
        <Button variant="secondary" onClick={() => setAsking(false)}>
          Cancelar
        </Button>
      </div>
    </div>
  )
}

function VehiclesPanel({ rule, type }: Props) {
  const qc = useQueryClient()
  const [state, setState] = useState<'0' | '1'>('0')
  const [text, setText] = useState('')
  const [applied, setApplied] = useState('')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)
  const ruleId = rule.id ?? ''
  const key = ['reglas', 'assign', ruleId, state, applied, page]
  const q = useQuery({ queryKey: key, queryFn: () => listAssignVehicles(ruleId, type.key, { state, name: applied, page, rp: RP }) })

  const run = async (assign: boolean) => {
    if (lock.current || selected.size === 0) return
    lock.current = true
    setBusy(true)
    try {
      const n = selected.size
      await assignRuleToVehicles(ruleId, type.key, [...selected], assign)
      toast.success(assign ? `Regla «${rule.name}» asignada a ${n} vehículo${n === 1 ? '' : 's'}.` : `Regla «${rule.name}» quitada de ${n} vehículo${n === 1 ? '' : 's'}.`)
      setSelected(new Set())
      await qc.invalidateQueries({ queryKey: ['reglas', 'assign'] })
    } catch (e) {
      toast.error(errorText(e))
    } finally {
      lock.current = false
      setBusy(false)
    }
  }

  const rows = q.data?.rows ?? []
  const pages = Math.max(1, Math.ceil((q.data?.total ?? 0) / RP))
  const n = selected.size
  const toggle = (id: string) =>
    setSelected((s) => {
      const next = new Set(s)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  return (
    <div className="flex flex-col gap-3">
      {Number(rule.matchAllVehi) === 1 && (
        <p role="note" className="text-sm text-muted">
          Esta regla aplica a todos los vehículos: los que asignes aparte no se evalúan por separado.
        </p>
      )}
      <Select
        label="Mostrar"
        options={[
          { value: '0', label: 'Vehículos sin asignar' },
          { value: '1', label: 'Vehículos asignados' },
        ]}
        value={state}
        onChange={(e) => {
          setState(e.target.value as '0' | '1')
          setPage(1)
          setSelected(new Set())
        }}
      />
      <form
        role="search"
        className="flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          setApplied(text.trim())
          setPage(1)
        }}
      >
        <Input label="Buscar placa o ID" value={text} onChange={(e) => setText(e.target.value)} className="flex-1" />
        <Button type="submit" variant="secondary">
          Buscar
        </Button>
      </form>
      {q.isLoading ? (
        <Skeleton className="h-40 w-full" />
      ) : q.isError ? (
        <ErrorState message={errorText(q.error)} onRetry={() => void q.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState title={state === '0' ? 'No hay vehículos sin asignar' : 'Aún no hay vehículos asignados'} description={applied ? 'Prueba con otra búsqueda.' : undefined} />
      ) : (
        <ul aria-label="Vehículos" className="max-h-72 divide-y divide-line overflow-y-auto rounded border border-line">
          {rows.map((r) => (
            <li key={r.id} className="px-3">
              <Checkbox label={r.plate} checked={selected.has(r.id)} onChange={() => toggle(r.id)} />
            </li>
          ))}
        </ul>
      )}
      {pages > 1 && (
        <div className="flex items-center justify-between text-sm">
          <Button variant="ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            Anterior
          </Button>
          <span>
            Página {page} de {pages}
          </span>
          <Button variant="ghost" disabled={page >= pages} onClick={() => setPage(page + 1)}>
            Siguiente
          </Button>
        </div>
      )}
      <p aria-live="polite" className="text-sm font-medium">
        {n} {n === 1 ? 'vehículo seleccionado' : 'vehículos seleccionados'}
      </p>
      {state === '0' ? (
        <Button disabled={n === 0} loading={busy} onClick={() => void run(true)}>
          Asignar a {n} {n === 1 ? 'vehículo' : 'vehículos'}
        </Button>
      ) : (
        <ConfirmAction
          label={`Quitar de ${n} ${n === 1 ? 'vehículo' : 'vehículos'}`}
          question={`¿Quitar la regla «${rule.name}» de ${n} ${n === 1 ? 'vehículo' : 'vehículos'}?`}
          confirmLabel="Sí, quitar"
          disabled={n === 0}
          busy={busy}
          onConfirm={() => void run(false)}
        />
      )}
    </div>
  )
}

function CompaniesPanel({ rule, type }: Props) {
  const q = useQuery({ queryKey: ['reglas', 'companies'], queryFn: listCompanies, staleTime: 5 * 60_000 })
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)
  const n = selected.size

  const run = async (assign: boolean) => {
    if (lock.current || n === 0 || rule.id === undefined) return
    lock.current = true
    setBusy(true)
    try {
      await assignRuleToCompanies(rule.id, type.id, [...selected], assign)
      toast.success(assign ? `Regla «${rule.name}» asignada a ${n} empresa${n === 1 ? '' : 's'}.` : `Regla «${rule.name}» quitada de ${n} empresa${n === 1 ? '' : 's'}.`)
      setSelected(new Set())
    } catch (e) {
      toast.error(errorText(e))
    } finally {
      lock.current = false
      setBusy(false)
    }
  }

  if (q.isLoading) return <Skeleton className="h-40 w-full" />
  if (q.isError) return <ErrorState message={errorText(q.error)} onRetry={() => void q.refetch()} />
  const companies = q.data ?? []
  if (companies.length === 0) return <EmptyState title="No hay empresas disponibles" />
  return (
    <div className="flex flex-col gap-3">
      <ul aria-label="Empresas" className="max-h-72 divide-y divide-line overflow-y-auto rounded border border-line">
        {companies.map((c) => (
          <li key={c.id} className="px-3">
            <Checkbox
              label={c.name}
              checked={selected.has(c.id)}
              onChange={() =>
                setSelected((s) => {
                  const next = new Set(s)
                  if (next.has(c.id)) next.delete(c.id)
                  else next.add(c.id)
                  return next
                })
              }
            />
          </li>
        ))}
      </ul>
      <p aria-live="polite" className="text-sm font-medium">
        {n} {n === 1 ? 'empresa seleccionada' : 'empresas seleccionadas'}
      </p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button disabled={n === 0} loading={busy} onClick={() => void run(true)}>
          Asignar a {n} {n === 1 ? 'empresa' : 'empresas'}
        </Button>
        <ConfirmAction
          label={`Quitar de ${n} ${n === 1 ? 'empresa' : 'empresas'}`}
          question={`¿Quitar la regla «${rule.name}» de ${n} ${n === 1 ? 'empresa' : 'empresas'}?`}
          confirmLabel="Sí, quitar"
          disabled={n === 0}
          busy={busy}
          onConfirm={() => void run(false)}
        />
      </div>
    </div>
  )
}

export function AssignDialog({ rule, type, onClose }: Props) {
  return (
    <Dialog open onClose={onClose} title={`Asignar «${rule.name ?? ''}»`}>
      <Tabs
        label="Asignar a"
        tabs={[
          { id: 'veh', label: 'Vehículos', panel: <VehiclesPanel rule={rule} type={type} onClose={onClose} /> },
          { id: 'emp', label: 'Empresas', panel: <CompaniesPanel rule={rule} type={type} onClose={onClose} /> },
        ]}
      />
    </Dialog>
  )
}
