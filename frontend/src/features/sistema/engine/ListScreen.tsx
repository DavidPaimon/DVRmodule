import { useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ListTree, Pencil, Plus, Trash2 } from 'lucide-react'
import { Button, DataTable, Dialog, IconButton, Input, toast, type Column as TableColumn } from '../../../shared/ui'
import { FieldControl } from './FieldControl'
import { cmsRead, cmsWrite, errorText, extractRows, restRead, restWrite } from './api'
import { MASK, isVisible, readValues, toBody, validateSection } from './model'
import type { ListDef, SectionDef, Values } from './types'

type Row = Record<string, unknown>
type P = Record<string, string | number | boolean | undefined | null>

const isRest = (d: ListDef) => d.transport === 'rest'

function readList(def: ListDef, params: P, signal?: AbortSignal) {
  if (!isRest(def)) return cmsRead<unknown>(def.action, params, signal)
  return def.listPost ? restRead<unknown>(def.action, undefined, params) : restRead<unknown>(def.action, params)
}
const writeRow = (def: ListDef, action: string, body: Record<string, unknown>, query?: Record<string, string | number>) =>
  isRest(def) ? restWrite(action, body, query) : cmsWrite(action, body, query)

export function ListScreen({ def }: { def: ListDef }) {
  const qc = useQueryClient()
  const [filterText, setFilterText] = useState('')
  const [applied, setApplied] = useState('')
  const [editing, setEditing] = useState<{ row: Row | null } | null>(null)
  const [removing, setRemoving] = useState<Row | null>(null)
  const [child, setChild] = useState<Row | null>(null)

  const params: P = { ...def.params, ...(def.filter && applied ? { [def.filter.key]: applied } : {}) }
  const q = useQuery({
    queryKey: ['sistema', 'lista', def.action, JSON.stringify(params)],
    queryFn: async ({ signal }) => extractRows(await readList(def, params, signal), def.itemsKey),
    staleTime: 0,
    refetchInterval: def.pollMs,
  })
  const refresh = () => void qc.invalidateQueries({ queryKey: ['sistema', 'lista', def.action] })

  const editable = Boolean(def.form && def.saveAction) && def.canEdit !== false
  const addable = Boolean(def.form && def.saveAction) && def.canAdd !== false
  const verb = def.deleteLabel ?? 'Borrar'
  const columns: TableColumn<Row>[] = def.columns.map((c, i) => ({
    key: c.key,
    header: c.header,
    primary: i === 0,
    render: (r) => (c.secret ? MASK : c.render ? c.render(r) : String(r[c.key] ?? '—')),
    sortValue: c.secret ? undefined : (r) => (c.render ? c.render(r) : String(r[c.key] ?? '')),
  }))
  if (editable || def.deleteAction || def.child)
    columns.push({
      key: '_acciones',
      header: 'Acciones',
      render: (r) => (
        <span className="flex">
          {def.child && <IconButton label={`${def.child.label} de ${String(r[def.nameKey] ?? '')}`} icon={<ListTree className="h-5 w-5" />} onClick={() => setChild(r)} />}
          {editable && <IconButton label={`Editar ${def.noun} ${String(r[def.nameKey] ?? '')}`} icon={<Pencil className="h-5 w-5" />} onClick={() => setEditing({ row: r })} />}
          {def.deleteAction && <IconButton label={def.deleteLabel ? `${verb} de ${String(r[def.nameKey] ?? '')}` : `${verb} ${def.noun} ${String(r[def.nameKey] ?? '')}`} icon={<Trash2 className="h-5 w-5" />} onClick={() => setRemoving(r)} />}
        </span>
      ),
    })

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        {def.filter ? (
          <form
            className="flex items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              setApplied(filterText.trim())
            }}
          >
            <Input className="flex-1" label={def.filter.label} value={filterText} onChange={(e) => setFilterText(e.target.value)} />
            <Button type="submit" variant="secondary">
              Buscar
            </Button>
          </form>
        ) : (
          <span />
        )}
        {addable && (
          <Button onClick={() => setEditing({ row: null })}>
            <Plus aria-hidden className="h-4 w-4" />
            {def.addLabel ?? `Agregar ${def.noun}`}
          </Button>
        )}
      </div>
      <DataTable
        caption={`Lista de ${def.noun}`}
        columns={columns}
        rows={q.data ?? []}
        rowKey={(r) => String(r[def.idKey] ?? JSON.stringify(r))}
        loading={q.isPending}
        error={q.isError ? errorText(q.error, 'No pudimos cargar la lista.') : undefined}
        onRetry={() => void q.refetch()}
        emptyTitle={`No hay ${def.noun} para mostrar`}
        emptyDescription={addable ? `Usa «${def.addLabel ?? `Agregar ${def.noun}`}» para crear el primero.` : undefined}
      />
      {editing && def.form && def.saveAction && <RowForm def={def} row={editing.row} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); refresh() }} />}
      <Dialog
        open={removing !== null}
        onClose={() => setRemoving(null)}
        title={def.deleteLabel ? verb : `${verb} ${def.noun}`}
        footer={<RemoveButtons def={def} row={removing} onClose={() => setRemoving(null)} onDone={() => { setRemoving(null); refresh() }} />}
      >
        <p className="text-sm">
          {def.deleteLabel ? `Vas a ${verb.toLowerCase()} de` : `Vas a ${verb.toLowerCase()} ${def.noun}`} «{String(removing?.[def.nameKey] ?? '')}». {def.deleteWarning ?? 'Esta acción no se puede deshacer.'}
        </p>
      </Dialog>
      {def.child && (
        <Dialog open={child !== null} onClose={() => setChild(null)} title={child ? `${def.child.label}: ${String(child[def.nameKey] ?? '')}` : ''}>
          {child && <ListScreen def={def.child.def(child)} />}
        </Dialog>
      )}
    </div>
  )
}

function RemoveButtons({ def, row, onClose, onDone }: { def: ListDef; row: Row | null; onClose: () => void; onDone: () => void }) {
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)
  const go = async () => {
    if (!row || !def.deleteAction || lock.current) return
    lock.current = true
    setBusy(true)
    try {
      const id = row[def.idKey] as string | number
      if (def.deleteInPath) await restRead(`${def.deleteAction}/${encodeURIComponent(String(id))}`)
      else if (isRest(def)) await restRead(def.deleteAction, { [def.deleteParam ?? def.idKey]: id })
      else await cmsWrite(def.deleteAction, { [def.deleteParam ?? def.idKey]: id })
      toast.success(def.deleteLabel ? `Listo: ${def.deleteLabel.toLowerCase()} de «${String(row[def.nameKey] ?? '')}».` : `Se borró ${def.noun} «${String(row[def.nameKey] ?? '')}».`)
      onDone()
    } catch (e) {
      toast.error(`No se completó. ${errorText(e)}`)
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  return (
    <>
      <Button variant="secondary" onClick={onClose}>
        Cancelar
      </Button>
      <Button variant="danger" loading={busy} onClick={() => void go()}>
        {def.deleteLabel ?? `Borrar ${def.noun}`}
      </Button>
    </>
  )
}

function RowForm({ def, row, onClose, onSaved }: { def: ListDef; row: Row | null; onClose: () => void; onSaved: () => void }) {
  const form = def.form ?? []
  const section: SectionDef = { id: 'row', title: def.noun, fields: form }
  const init = readValues(form, row ?? {})
  const [values, setValues] = useState<Values>(init.values)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState('')
  const lock = useRef(false)
  const label = row ? `Editar ${def.noun}` : (def.addLabel ?? `Agregar ${def.noun}`)

  const submit = async () => {
    if (lock.current) return
    const errs = validateSection(section, values)
    for (const f of form) if (f.type === 'secret' && f.required && values[f.key] === '' && !init.secretSet[f.key]) errs[f.key] = 'Este dato es obligatorio.'
    setErrors(errs)
    const action = !row && def.addAction ? def.addAction : def.saveAction
    if (Object.keys(errs).length || !action) return
    lock.current = true
    setBusy(true)
    setFailed('')
    try {
      // Un secreto sin cambios no se reenvía en formularios de un solo registro.
      const secrets = Object.fromEntries(form.filter((f) => f.type === 'secret').map((f) => [f.key, String(values[f.key] ?? '')]))
      const body = toBody(section, values, secrets)
      for (const f of form) if (f.type === 'secret' && values[f.key] === '') delete body[f.saveKey ?? f.key]
      await writeRow(def, action, { ...def.saveParams, ...body, ...(row ? { [def.idKey]: row[def.idKey] } : {}) }, def.saveQuery?.(row))
      toast.success(row ? `Se guardaron los cambios de ${def.noun}.` : `Se agregó ${def.noun}.`)
      onSaved()
    } catch (e) {
      setFailed(errorText(e, 'No se pudo guardar.'))
    } finally {
      lock.current = false
      setBusy(false)
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={label}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button loading={busy} onClick={() => void submit()}>
            Guardar {def.noun}
          </Button>
        </>
      }
    >
      <form
        className="grid gap-4 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
        }}
      >
        {form.filter((f) => isVisible(f, values)).map((f) => (
          <div key={f.key} className={f.type === 'textarea' ? 'sm:col-span-2' : undefined}>
            <FieldControl field={f} value={values[f.key]} error={errors[f.key]} secretSet={init.secretSet[f.key]} disabled={busy} onChange={(v) => setValues((o) => ({ ...o, [f.key]: v }))} />
          </div>
        ))}
        {failed && (
          <p role="alert" className="text-sm text-danger sm:col-span-2">
            No se guardó. {failed}
          </p>
        )}
      </form>
    </Dialog>
  )
}
