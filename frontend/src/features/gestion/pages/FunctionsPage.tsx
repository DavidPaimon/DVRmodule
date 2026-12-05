import { useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, Star } from 'lucide-react'
import { Button, EmptyState, ErrorState, PageHeader, Skeleton, toast } from '../../../shared/ui'
import { ConfirmDialog } from '../../../shared/ui/ConfirmDialog'
import { FormDialog } from '../../../shared/ui/FormDialog'
import { MenuChecklist, useMenuOptions } from '../catalog/menuGroups'
import { describeError, errorText } from '../engine/errors'
import { postBody, readRest } from '../engine/transport'
import { useCan } from '../engine/useCan'
import type { Field, Row } from '../engine/types'

const SECTIONS: Array<{ key: string; label: string }> = [
  { key: 'safety', label: 'Seguridad activa' },
  { key: 'tongji', label: 'Reportes' },
  { key: 'yunying', label: 'Gestión' },
  { key: 'guize', label: 'Reglas' },
  { key: 'server', label: 'Sistema' },
]
const MAX = 10
const KEY = ['gestion', 'funciones-comunes']

const itemName = (r: Row): string => String(r.dataSubName ?? r.subName ?? r.functionName ?? r.name ?? r.value ?? '')

/** Forma verificada contra AllFunction.js y FunctionHandler.js: selectList trae id, dataName, dataSubName y dataLang. Alta y borrado van con cuerpo JSON (`X-Body-Encoding: json`). El reordenamiento (`updateOrder`) y la edición no se clonan: el CMS edita con /custom/menu/update, que es de grupos de menú (docs/analisis/42 §E.4). */
export default function FunctionsEditor() {
  const can = useCan()
  const qc = useQueryClient()
  const options = useMenuOptions()
  const labels = new Map(options.map((o) => [o.value, o.label]))
  const q = useQuery({
    queryKey: KEY,
    queryFn: async () => ((await readRest<{ data?: Record<string, Row[]> }>('common/use/function/selectList')).data ?? {}),
    retry: false,
  })
  const [adding, setAdding] = useState<string | null>(null)
  const [picked, setPicked] = useState('')
  const [removing, setRemoving] = useState<{ section: string; item: Row } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const lock = useRef(false)
  const canEdit = can([909])

  const run = async (fn: () => Promise<unknown>, message: string) => {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    setError(undefined)
    try {
      await fn()
      toast.success(message)
      setAdding(null)
      setRemoving(null)
      setPicked('')
      await qc.invalidateQueries({ queryKey: KEY })
    } catch (e) {
      setError(errorText(describeError(e)))
    } finally {
      lock.current = false
      setBusy(false)
    }
  }

  const current = adding ? (q.data?.[adding] ?? []) : []
  const have = new Set(current.map(itemName))
  const field: Field = { name: 'functions', label: 'Funciones', type: 'custom' }

  return (
    <div>
      <PageHeader title="Funciones comunes" description={`Atajos a las funciones que más usas, hasta ${MAX} por sección.`} />
      {q.isLoading && <Skeleton className="h-32 w-full" />}
      {q.isError && <ErrorState message={describeError(q.error).message} onRetry={() => void q.refetch()} />}
      {q.data && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {SECTIONS.map((s) => {
            const items = q.data?.[s.key] ?? []
            return (
              <section key={s.key} aria-label={s.label} className="rounded border border-line p-4">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <h2 className="font-semibold">{s.label}</h2>
                  {canEdit && (
                    <Button variant="secondary" disabled={items.length >= MAX} onClick={() => { setAdding(s.key); setError(undefined) }}>
                      <Plus aria-hidden className="h-4 w-4" />
                      Agregar funciones
                    </Button>
                  )}
                </div>
                {items.length === 0 ? (
                  <EmptyState icon={<Star className="h-6 w-6" />} title="Sin atajos" description="Agrega las funciones que quieras tener a mano." />
                ) : (
                  <ul className="divide-y divide-line">
                    {items.map((it) => (
                      <li key={String(it.id)} className="flex min-h-touch items-center justify-between gap-2">
                        <span className="min-w-0 break-words text-sm">{labels.get(itemName(it)) ?? (itemName(it) || 'Función')}</span>
                        {canEdit && (
                          <Button variant="ghost" className="text-danger" aria-label={`Quitar ${labels.get(itemName(it)) ?? itemName(it)}`} onClick={() => { setRemoving({ section: s.key, item: it }); setError(undefined) }}>
                            Quitar
                          </Button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )
          })}
        </div>
      )}

      <FormDialog
        open={adding !== null}
        title={`Agregar funciones a ${SECTIONS.find((s) => s.key === adding)?.label ?? ''}`}
        onClose={() => setAdding(null)}
        onSubmit={() => {
          const list = picked.split(',').filter((n) => n && !have.has(n))
          if (list.length === 0) return setError('Elige al menos una función.')
          if (list.length + current.length > MAX) return setError(`Solo caben ${MAX} funciones por sección.`)
          void run(() => postBody('common/use/function/insert', { dataName: adding, functionList: list }), `Se agregaron ${list.length} funciones.`)
        }}
        submitLabel="Agregar funciones"
        busy={busy}
        error={error}
      >
        <MenuChecklist field={field} value={picked} values={{}} mode="create" disabled={false} onChange={(v) => setPicked(String(v))} max={MAX - current.length} />
      </FormDialog>
      <ConfirmDialog
        open={removing !== null}
        title="Quitar función"
        confirmLabel="Quitar función"
        danger
        busy={busy}
        onCancel={() => setRemoving(null)}
        onConfirm={() => removing && void run(() => postBody('common/use/function/deleteBy', { deleteList: [removing.item.id] }), `Se quitó «${labels.get(itemName(removing.item)) ?? 'la función'}» de los atajos.`)}
      >
        <p>Vas a quitar «{removing ? (labels.get(itemName(removing.item)) ?? 'esta función') : ''}» de tus atajos.</p>
        {error && <p role="alert" className="mt-3 text-danger">{error}</p>}
      </ConfirmDialog>
    </div>
  )
}
