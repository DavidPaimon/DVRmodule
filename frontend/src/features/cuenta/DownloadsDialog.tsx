import { useMemo, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Download, FolderDown } from 'lucide-react'
import { normalize } from '../../shared/lib/normalize'
import { Button, Checkbox, Dialog, EmptyState, ErrorState, Input, Skeleton, toast } from '../../shared/ui'
import { deleteDownloads, loadDownloads, zipDownloads } from './downloads'

const KEY = ['cuenta', 'downloads']

function useDownloads(enabled: boolean) {
  return useQuery({ queryKey: KEY, enabled, queryFn: ({ signal }) => loadDownloads(signal), refetchInterval: enabled ? 30_000 : false })
}

export function DownloadsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const qc = useQueryClient()
  const q = useDownloads(open)
  const [search, setSearch] = useState('')
  const [sel, setSel] = useState<string[]>([])
  const [confirmDel, setConfirmDel] = useState(false)
  const busy = useRef(false)

  const rows = useMemo(() => {
    const s = normalize(search)
    return (q.data ?? []).filter((r) => !s || normalize(r.fileName).includes(s))
  }, [q.data, search])

  const del = useMutation({
    mutationFn: () => deleteDownloads(sel),
    onSuccess: () => {
      toast.success('Archivos eliminados.')
      setSel([])
      void qc.invalidateQueries({ queryKey: KEY })
    },
    onError: () => toast.error('No se pudieron eliminar los archivos. Inténtalo de nuevo.'),
    onSettled: () => {
      busy.current = false
      setConfirmDel(false)
    },
  })
  const zip = useMutation({
    mutationFn: () => zipDownloads(sel),
    onSuccess: (path) => (path ? window.location.assign(path) : toast.error('El servidor no devolvió el archivo comprimido.')),
    onError: () => toast.error('No se pudo preparar la descarga por lotes.'),
    onSettled: () => {
      busy.current = false
    },
  })
  const run = (m: { mutate: () => void }) => {
    if (busy.current) return
    busy.current = true
    m.mutate()
  }
  const toggle = (id: string) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))
  const allOn = rows.length > 0 && rows.every((r) => sel.includes(r.id))

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Centro de descargas"
      footer={
        confirmDel ? (
          <>
            <Button variant="secondary" onClick={() => setConfirmDel(false)} disabled={del.isPending}>
              Cancelar
            </Button>
            <Button variant="danger" loading={del.isPending} onClick={() => run(del)}>
              Eliminar {sel.length} {sel.length === 1 ? 'archivo' : 'archivos'}
            </Button>
          </>
        ) : (
          <>
            <Button variant="secondary" disabled={!sel.length || zip.isPending} loading={zip.isPending} onClick={() => run(zip)}>
              Descargar seleccionados
            </Button>
            <Button variant="secondary" disabled={!sel.length} onClick={() => setConfirmDel(true)}>
              Eliminar seleccionados
            </Button>
            <Button onClick={onClose}>Cerrar</Button>
          </>
        )
      }
    >
      {confirmDel && <p role="alert" className="mb-3 text-sm">Se eliminarán de forma permanente los archivos seleccionados. ¿Continuar?</p>}
      {q.isLoading ? (
        <Skeleton className="h-24 w-full" />
      ) : q.isError ? (
        <ErrorState message="No se pudo cargar el centro de descargas." onRetry={() => void q.refetch()} />
      ) : (q.data ?? []).length === 0 ? (
        <EmptyState icon={<FolderDown className="h-8 w-8" />} title="Sin descargas" description="Los reportes que exportes aparecerán aquí cuando estén listos." />
      ) : (
        <div className="flex flex-col gap-3">
          <Input label="Buscar por nombre de archivo" value={search} onChange={(e) => setSearch(e.target.value)} />
          <Checkbox label="Seleccionar todo" checked={allOn} onChange={() => setSel(allOn ? [] : rows.map((r) => r.id))} />
          <ul className="divide-y divide-line">
            {rows.map((r) => (
              <li key={r.id} className="flex items-start gap-3 py-2">
                <input
                  type="checkbox"
                  aria-label={`Seleccionar ${r.fileName}`}
                  checked={sel.includes(r.id)}
                  onChange={() => toggle(r.id)}
                  className="mt-3 h-5 w-5 shrink-0 accent-[rgb(var(--accent))]"
                />
                <div className="min-w-0 flex-1">
                  <p className="break-words text-sm font-medium">{r.fileName}</p>
                  <p className="text-xs text-muted">
                    {[r.fileType, r.createTime, r.abnormal ? 'Con errores' : r.finished ? 'Listo' : 'En proceso'].filter(Boolean).join(' · ')}
                  </p>
                </div>
                {r.url ? (
                  <a href={r.url} download className="inline-flex min-h-touch min-w-touch items-center justify-center rounded hover:bg-subtle" aria-label={`Descargar ${r.fileName}`}>
                    <Download aria-hidden className="h-5 w-5" />
                  </a>
                ) : null}
              </li>
            ))}
            {rows.length === 0 && <li className="py-6 text-center text-sm text-muted">Ningún archivo coincide con la búsqueda.</li>}
          </ul>
        </div>
      )}
    </Dialog>
  )
}
