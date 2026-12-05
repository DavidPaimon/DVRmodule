import { useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Pencil, Plus, Trash2, Users } from 'lucide-react'
import { Button, DataTable, ErrorState, IconButton, Input, Select, Skeleton, toast, type Column } from '../../shared/ui'
import { errorText } from './api'
import { ConfirmDialog } from './ConfirmDialog'
import { SchemaForm } from './form/SchemaForm'
import { deleteUpgrade, findUpgrade, listUpgrades, listUpgradeVehicles, OPS_PAGE, saveUpgrade, saveUpgradePermit, type UpgradeRow, type UpgradeVariant } from './ops'
import { PermitDialog } from './PermitDialog'
import { ServerPager } from './ServerPager'
import { fromServer, toServer, UPGRADE_TYPES, upgradeDefaults, upgradeSchema } from './upgradeSchema'

const KEY = ['reglas', 'upgrades'] as const

function Editor({ variant, row, onDone }: { variant: UpgradeVariant; row?: UpgradeRow; onDone: () => void }) {
  const qc = useQueryClient()
  const q = useQuery({ queryKey: [...KEY, variant, 'one', row?.id], queryFn: () => findUpgrade(variant, row?.id ?? 0), enabled: !!row })
  const { main, more, checks } = upgradeSchema(variant)
  if (row && q.isLoading) return <Skeleton className="h-64 w-full" />
  if (row && q.isError) return <ErrorState message={errorText(q.error, 'No se pudo cargar la tarea.')} onRetry={() => void q.refetch()} />
  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold">{row ? `Editar «${row.nm ?? ''}»` : 'Nueva tarea de actualización'}</h2>
      <SchemaForm
        fields={main}
        more={more}
        checks={checks}
        initial={q.data ? fromServer(variant, q.data) : upgradeDefaults(variant)}
        submitLabel={row ? 'Guardar cambios' : 'Guardar tarea'}
        cancelLabel="Volver a la lista"
        onCancel={onDone}
        onSubmit={async (v) => {
          await saveUpgrade(variant, toServer(variant, v, row?.id, q.data?.permitIds))
          await qc.invalidateQueries({ queryKey: KEY })
          toast.success(row ? `Tarea «${String(v.name)}» actualizada.` : `Tarea «${String(v.name)}» creada.`)
          onDone()
        }}
      />
    </div>
  )
}

export function UpgradePanel({ variant }: { variant: UpgradeVariant }) {
  const qc = useQueryClient()
  const [text, setText] = useState('')
  const [applied, setApplied] = useState('')
  const [type, setType] = useState('')
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState<UpgradeRow | 'new' | null>(null)
  const [del, setDel] = useState<UpgradeRow | null>(null)
  const [assign, setAssign] = useState<UpgradeRow | null>(null)
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)
  const q = useQuery({ queryKey: [...KEY, variant, 'list', applied, type, page], queryFn: () => listUpgrades(variant, { name: applied, type, page }) })

  if (editing) return <Editor variant={variant} row={editing === 'new' ? undefined : editing} onDone={() => setEditing(null)} />

  const confirm = async () => {
    if (!del || lock.current) return
    lock.current = true
    setBusy(true)
    try {
      await deleteUpgrade(variant, del.id)
      toast.success(`Tarea «${del.nm}» borrada.`)
      setDel(null)
      await qc.invalidateQueries({ queryKey: KEY })
    } catch (e) {
      toast.error(errorText(e))
    } finally {
      lock.current = false
      setBusy(false)
    }
  }

  const typeName = (t: unknown) => UPGRADE_TYPES.find((o) => o.value === String(t))?.label ?? String(t ?? '—')
  const columns: Column<UpgradeRow>[] = [
    { key: 'nm', header: 'Nombre', primary: true, render: (r) => r.nm ?? '', sortValue: (r) => r.nm ?? '' },
    ...(variant === 'subiao' ? [{ key: 'type', header: 'Tipo', render: (r: UpgradeRow) => typeName(r.type) }] : []),
    { key: 'vsr', header: 'Versión de destino', render: (r) => r.vsr || '—' },
    ...(variant === 'normal' ? [{ key: 'vid', header: 'Versión interna', render: (r: UpgradeRow) => (r.vid ? String(r.vid) : '—') }] : []),
    {
      key: 'actions',
      header: 'Acciones',
      render: (r) => (
        <div className="-my-2 flex">
          <IconButton label={`Asignar equipos a ${r.nm}`} icon={<Users className="h-5 w-5" />} onClick={() => setAssign(r)} />
          <IconButton label={`Editar ${r.nm}`} icon={<Pencil className="h-5 w-5" />} onClick={() => setEditing(r)} />
          <IconButton label={`Borrar ${r.nm}`} icon={<Trash2 className="h-5 w-5" />} onClick={() => setDel(r)} />
        </div>
      ),
    },
  ]

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <form
          role="search"
          className="flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            setApplied(text.trim())
            setPage(1)
          }}
        >
          <Input label="Buscar tarea" value={text} onChange={(e) => setText(e.target.value)} className="min-w-48 flex-1" />
          {variant === 'subiao' && (
            <Select label="Tipo" options={[{ value: '', label: 'Todos' }, ...UPGRADE_TYPES]} value={type} onChange={(e) => { setType(e.target.value); setPage(1) }} />
          )}
          <Button type="submit" variant="secondary">
            Buscar
          </Button>
        </form>
        <Button onClick={() => setEditing('new')}>
          <Plus aria-hidden className="h-4 w-4" />
          Nueva tarea
        </Button>
      </div>
      <DataTable
        caption={variant === 'subiao' ? 'Tareas de actualización automática (SuBiao)' : 'Tareas de actualización automática'}
        columns={columns}
        rows={q.data?.rows ?? []}
        rowKey={(r) => String(r.id)}
        pageSize={OPS_PAGE}
        loading={q.isLoading}
        error={q.isError ? errorText(q.error, 'No se pudieron cargar las tareas.') : undefined}
        onRetry={() => void q.refetch()}
        emptyTitle={applied ? 'Ninguna tarea coincide' : 'Aún no hay tareas de actualización'}
        emptyDescription={applied ? 'Prueba con otro nombre.' : 'Crea una con «Nueva tarea».'}
      />
      <ServerPager page={page} pageSize={OPS_PAGE} total={q.data?.total ?? 0} onPage={setPage} />
      <ConfirmDialog
        open={!!del}
        title="Borrar tarea"
        text={`Vas a borrar la tarea de actualización «${del?.nm ?? ''}». No se puede restaurar.`}
        confirmLabel="Borrar tarea"
        keepLabel="Conservar tarea"
        busy={busy}
        onConfirm={() => void confirm()}
        onClose={() => setDel(null)}
      />
      {assign && (
        <PermitDialog
          title={`Equipos de «${assign.nm ?? ''}»`}
          subject={assign.nm ?? ''}
          noun={{ one: 'equipo', many: 'equipos' }}
          queryKey={[...KEY, variant, 'permit', assign.id]}
          allowAll={false}
          stateLabels={{ off: 'Sin asignar', on: 'Asignados' }}
          verbs={{ add: 'Asignar', remove: 'Quitar de', addDone: 'asignados', removeDone: 'quitados' }}
          load={async ({ state, name, page: p }) => {
            const r = await listUpgradeVehicles(variant, assign.id, { state, name, page: p })
            return { total: r.total, rows: r.rows.map((v) => ({ id: v.id, label: v.plate, detail: v.version || undefined })) }
          }}
          save={({ state, ids }) => saveUpgradePermit(variant, assign.id, state, ids === '*' ? [] : ids)}
          onClose={() => setAssign(null)}
        />
      )}
    </div>
  )
}
