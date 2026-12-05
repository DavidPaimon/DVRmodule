import { useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Button, Checkbox, Dialog, EmptyState, ErrorState, Input, Select, Skeleton, toast } from '../../shared/ui'
import { errorText } from './api'
import { ConfirmAction } from './ConfirmAction'
import { OPS_PAGE } from './ops'
import { ServerPager } from './ServerPager'

export interface PermitItem {
  id: string
  label: string
  detail?: string
}

interface Props {
  title: string
  /** Objeto que se autoriza: nombra en las confirmaciones («la tarea X»). */
  subject: string
  /** Lo que se asigna: «equipos», «comandos»… */
  noun: { one: string; many: string }
  queryKey: unknown[]
  load: (o: { state: '0' | '1'; name: string; page: number }) => Promise<{ rows: PermitItem[]; total: number }>
  /** `ids` = lista de ids o «*» para todo el filtro; `state` es el estado de la lista de origen. */
  save: (o: { state: '0' | '1'; ids: string[] | '*'; name: string }) => Promise<unknown>
  onClose: () => void
  stateLabels?: { off: string; on: string }
  /** Ofrece «todos los de la lista» (el CMS lo acepta con «*»). */
  allowAll?: boolean
  /** Verbo de acción: autorizar/asignar. */
  verbs?: { add: string; remove: string; addDone: string; removeDone: string }
}

/** Selección de equipos (o comandos) para una tarea: lista por estado, selección con contador y confirmación con la cantidad afectada. */
export function PermitDialog({
  title,
  subject,
  noun,
  queryKey,
  load,
  save,
  onClose,
  allowAll = true,
  stateLabels = { off: 'Sin autorizar', on: 'Autorizados' },
  verbs = { add: 'Autorizar', remove: 'Quitar autorización de', addDone: 'autorizados', removeDone: 'sin autorización' },
}: Props) {
  const [state, setState] = useState<'0' | '1'>('0')
  const [text, setText] = useState('')
  const [applied, setApplied] = useState('')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)
  const q = useQuery({ queryKey: [...queryKey, state, applied, page], queryFn: () => load({ state, name: applied, page }) })

  const rows = q.data?.rows ?? []
  const total = q.data?.total ?? 0
  const n = selected.size
  const word = (k: number) => (k === 1 ? noun.one : noun.many)

  const run = async (ids: string[] | '*') => {
    if (lock.current) return
    const count = ids === '*' ? total : ids.length
    if (count === 0) return
    lock.current = true
    setBusy(true)
    try {
      await save({ state, ids, name: applied })
      toast.success(`${count} ${word(count)} ${state === '0' ? verbs.addDone : verbs.removeDone} para «${subject}».`)
      setSelected(new Set())
      await q.refetch()
    } catch (e) {
      toast.error(errorText(e))
    } finally {
      lock.current = false
      setBusy(false)
    }
  }

  const toggle = (id: string) =>
    setSelected((s) => {
      const next = new Set(s)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  const verb = state === '0' ? verbs.add : verbs.remove

  return (
    <Dialog open onClose={onClose} title={title}>
      <div className="flex flex-col gap-3">
        <Select
          label="Mostrar"
          options={[
            { value: '0', label: stateLabels.off },
            { value: '1', label: stateLabels.on },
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
            setSelected(new Set())
          }}
        >
          <Input label="Buscar" value={text} onChange={(e) => setText(e.target.value)} className="flex-1" />
          <Button type="submit" variant="secondary">
            Buscar
          </Button>
        </form>
        {q.isLoading ? (
          <Skeleton className="h-40 w-full" />
        ) : q.isError ? (
          <ErrorState message={errorText(q.error)} onRetry={() => void q.refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState title={state === '0' ? `No hay ${noun.many} sin autorizar` : `Aún no hay ${noun.many} autorizados`} />
        ) : (
          <ul aria-label={noun.many} className="max-h-72 divide-y divide-line overflow-y-auto rounded border border-line">
            {rows.map((r) => (
              <li key={r.id} className="px-3">
                <Checkbox label={r.detail ? `${r.label} · ${r.detail}` : r.label} aria-label={r.label} checked={selected.has(r.id)} onChange={() => toggle(r.id)} />
              </li>
            ))}
          </ul>
        )}
        <ServerPager page={page} pageSize={OPS_PAGE} total={total} onPage={setPage} />
        <p aria-live="polite" className="text-sm font-medium">
          {n} {word(n)} {n === 1 ? 'seleccionado' : 'seleccionados'}
        </p>
        <div className="flex flex-col gap-2">
          <ConfirmAction
            danger={state === '1'}
            label={`${verb} ${n} ${word(n)}`}
            question={`¿${verb} ${n} ${word(n)} en «${subject}»? Se aplicará a ${n} ${word(n)}.`}
            confirmLabel={`Sí, ${verb.toLowerCase()}`}
            disabled={n === 0}
            busy={busy}
            onConfirm={() => void run([...selected])}
          />
          {allowAll && total > 0 && (
            <ConfirmAction
              danger={state === '1'}
              label={`${verb} todos (${total})`}
              question={`¿${verb} los ${total} ${word(total)} de la lista${applied ? ` que coinciden con «${applied}»` : ''} en «${subject}»? Se aplicará a ${total} ${word(total)}.`}
              confirmLabel={`Sí, ${verb.toLowerCase()} todos`}
              busy={busy}
              onConfirm={() => void run('*')}
            />
          )}
        </div>
      </div>
    </Dialog>
  )
}
