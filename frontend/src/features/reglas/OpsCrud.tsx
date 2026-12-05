import { useRef, useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Pencil, Trash2 } from 'lucide-react'
import { IconButton, toast, type Column } from '../../shared/ui'
import { errorText } from './api'
import { ConfirmDialog } from './ConfirmDialog'
import { OpsList } from './OpsList'
import { opsDelete, rowId, str, type Row } from './ops'

interface Props {
  id: string
  caption: string
  listPath: string
  deletePath: string
  columns: Column<Row>[]
  /** Clave de la fila con el nombre que se muestra en etiquetas y confirmaciones. */
  nameKey: string
  noun: string
  searchLabel: string
  newLabel: string
  emptyTitle: string
  emptyDescription?: string
  /** Formulario de alta o edición; `row` indefinido = alta. */
  editor?: (row: Row | undefined, done: () => void) => ReactNode
  extraActions?: (row: Row) => ReactNode
  params?: Record<string, string | number | undefined>
}

/** Lista + alta/edición/borrado de un controlador «ops»: patrón común de tareas de parámetros, actualización remota y OM. */
export function OpsCrud({ id, caption, listPath, deletePath, columns, nameKey, noun, searchLabel, newLabel, emptyTitle, emptyDescription, editor, extraActions, params }: Props) {
  const qc = useQueryClient()
  const [editing, setEditing] = useState<Row | 'new' | null>(null)
  const [del, setDel] = useState<Row | null>(null)
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)

  if (editing && editor) return <>{editor(editing === 'new' ? undefined : editing, () => setEditing(null))}</>

  const confirm = async () => {
    if (!del || lock.current) return
    lock.current = true
    setBusy(true)
    try {
      await opsDelete(deletePath, rowId(del))
      toast.success(`${noun[0]?.toUpperCase()}${noun.slice(1)} «${str(del[nameKey])}» borrada.`)
      setDel(null)
      await qc.invalidateQueries({ queryKey: ['reglas', 'ops'] })
    } catch (e) {
      toast.error(errorText(e))
    } finally {
      lock.current = false
      setBusy(false)
    }
  }

  const all: Column<Row>[] = [
    ...columns,
    {
      key: 'actions',
      header: 'Acciones',
      render: (r) => (
        <div className="-my-2 flex">
          {extraActions?.(r)}
          {editor && <IconButton label={`Editar ${str(r[nameKey])}`} icon={<Pencil className="h-5 w-5" />} onClick={() => setEditing(r)} />}
          <IconButton label={`Borrar ${str(r[nameKey])}`} icon={<Trash2 className="h-5 w-5" />} onClick={() => setDel(r)} />
        </div>
      ),
    },
  ]

  return (
    <>
      <OpsList
        id={id}
        caption={caption}
        path={listPath}
        columns={all}
        searchField="name"
        searchLabel={searchLabel}
        params={params}
        newLabel={newLabel}
        onNew={editor ? () => setEditing('new') : undefined}
        emptyTitle={emptyTitle}
        emptyDescription={emptyDescription}
      />
      <ConfirmDialog
        open={!!del}
        title={`Borrar ${noun}`}
        text={`Vas a borrar ${noun === 'tarea' || noun === 'regla' ? 'la' : 'el'} ${noun} «${str(del?.[nameKey])}». No se puede restaurar.`}
        confirmLabel={`Borrar ${noun}`}
        keepLabel={`Conservar ${noun}`}
        busy={busy}
        onConfirm={() => void confirm()}
        onClose={() => setDel(null)}
      />
    </>
  )
}
