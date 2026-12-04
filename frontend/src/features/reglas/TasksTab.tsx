import { useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { Button, DataTable, Dialog, ErrorState, IconButton, Input, Skeleton, toast, type Column } from '../../shared/ui'
import { deleteUpgrade, errorText, findUpgrade, listUpgrades, saveUpgrade, type UpgradeRow } from './api'
import { SchemaForm } from './form/SchemaForm'
import { fromServer, toServer, UPGRADE_CHECKS, UPGRADE_MAIN, UPGRADE_MORE, upgradeDefaults } from './upgradeSchema'

const KEY = ['reglas', 'upgrades'] as const

function UpgradeEditor({ row, onDone }: { row?: UpgradeRow; onDone: () => void }) {
  const qc = useQueryClient()
  const q = useQuery({ queryKey: [...KEY, 'one', row?.id], queryFn: () => findUpgrade(row?.id ?? 0), enabled: !!row })
  if (row && q.isLoading) return <Skeleton className="h-64 w-full" />
  if (row && q.isError) return <ErrorState message={errorText(q.error, 'No se pudo cargar la tarea.')} onRetry={() => void q.refetch()} />
  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold">{row ? `Editar «${row.nm ?? ''}»` : 'Nueva tarea de actualización'}</h2>
      <SchemaForm
        fields={UPGRADE_MAIN}
        more={UPGRADE_MORE}
        checks={UPGRADE_CHECKS}
        initial={q.data ? fromServer(q.data) : upgradeDefaults()}
        submitLabel={row ? 'Guardar cambios' : 'Guardar tarea'}
        cancelLabel="Volver a la lista"
        onCancel={onDone}
        onSubmit={async (v) => {
          await saveUpgrade(toServer(v, row?.id))
          await qc.invalidateQueries({ queryKey: KEY })
          toast.success(row ? `Tarea «${String(v.name)}» actualizada.` : `Tarea «${String(v.name)}» creada.`)
          onDone()
        }}
      />
    </div>
  )
}

export function TasksTab() {
  const qc = useQueryClient()
  const [text, setText] = useState('')
  const [applied, setApplied] = useState('')
  const [editing, setEditing] = useState<UpgradeRow | 'new' | null>(null)
  const [del, setDel] = useState<UpgradeRow | null>(null)
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)
  const q = useQuery({ queryKey: [...KEY, 'list', applied], queryFn: () => listUpgrades(applied) })

  if (editing) return <UpgradeEditor row={editing === 'new' ? undefined : editing} onDone={() => setEditing(null)} />

  const confirm = async () => {
    if (!del || lock.current) return
    lock.current = true
    setBusy(true)
    try {
      await deleteUpgrade(del.id)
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

  const columns: Column<UpgradeRow>[] = [
    { key: 'nm', header: 'Nombre', primary: true, render: (r) => r.nm ?? '', sortValue: (r) => r.nm ?? '' },
    { key: 'vsr', header: 'Versión de destino', render: (r) => r.vsr || '—' },
    { key: 'vid', header: 'Versión interna', render: (r) => r.vid || '—' },
    {
      key: 'actions',
      header: 'Acciones',
      render: (r) => (
        <div className="-my-2 flex">
          <IconButton label={`Editar ${r.nm}`} icon={<Pencil className="h-5 w-5" />} onClick={() => setEditing(r)} />
          <IconButton label={`Borrar ${r.nm}`} icon={<Trash2 className="h-5 w-5" />} onClick={() => setDel(r)} />
        </div>
      ),
    },
  ]

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted">Tareas de actualización automática de firmware de los equipos. Las plantillas de regla se crean con «Duplicar» en la pestaña Reglas.</p>
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <form
          role="search"
          className="flex items-end gap-2 md:w-96"
          onSubmit={(e) => {
            e.preventDefault()
            setApplied(text.trim())
          }}
        >
          <Input label="Buscar tarea" value={text} onChange={(e) => setText(e.target.value)} className="flex-1" />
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
        caption="Tareas de actualización automática"
        columns={columns}
        rows={q.data?.rows ?? []}
        rowKey={(r) => String(r.id)}
        pageSize={20}
        loading={q.isLoading}
        error={q.isError ? errorText(q.error, 'No se pudieron cargar las tareas.') : undefined}
        onRetry={() => void q.refetch()}
        emptyTitle={applied ? 'Ninguna tarea coincide' : 'Aún no hay tareas de actualización'}
        emptyDescription={applied ? 'Prueba con otro nombre.' : 'Crea una con «Nueva tarea».'}
      />
      <Dialog
        open={!!del}
        onClose={() => !busy && setDel(null)}
        title="Borrar tarea"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDel(null)} disabled={busy}>
              Conservar tarea
            </Button>
            <Button variant="danger" loading={busy} onClick={() => void confirm()}>
              Borrar tarea
            </Button>
          </>
        }
      >
        <p className="text-sm">Vas a borrar la tarea de actualización «{del?.nm}». No se puede restaurar.</p>
      </Dialog>
    </div>
  )
}
