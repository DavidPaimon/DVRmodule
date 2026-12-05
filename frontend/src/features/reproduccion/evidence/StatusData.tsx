import { useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Button } from '../../../shared/ui/Button'
import { Dialog } from '../../../shared/ui/Dialog'
import { ErrorState } from '../../../shared/ui/ErrorState'
import { toast } from '../../../shared/ui/toastStore'
import { friendlyError } from '../api/errors'
import { saveBlob } from '../lib/download'
import { BIN_COLUMNS, exportBinExcel, parseBinFile } from './api'

/** «Datos de estado» de una evidencia (binExport): tabla paginada del archivo del equipo y descarga a Excel. */
export function StatusData({ did, file }: { did: string; file: { path: string; down: string } }) {
  const [open, setOpen] = useState(false)
  const [page, setPage] = useState(1)
  const q = useQuery({ queryKey: ['reproduccion', 'bin', did, file.path, page], queryFn: ({ signal }) => parseBinFile({ did, path: file.path, down: file.down, page }, signal), enabled: open, retry: false, placeholderData: (p) => p })
  const xl = useMutation({
    mutationFn: () => exportBinExcel({ did, path: file.path, down: file.down }),
    onSuccess: (b) => { saveBlob(b, 'datos-de-estado.xlsx'); toast.success('Se descargó el Excel de los datos de estado.') },
    onError: (e) => toast.error(`No se pudo descargar el Excel. ${friendlyError(e)}`),
  })
  const d = q.data
  return (
    <>
      <div><Button variant="secondary" onClick={() => setOpen(true)}>Ver datos de estado del equipo</Button></div>
      <Dialog open={open} onClose={() => setOpen(false)} title="Datos de estado" footer={<Button variant="secondary" onClick={() => xl.mutate()} loading={xl.isPending}>Descargar Excel</Button>}>
        {q.isLoading ? <p role="status" className="text-sm text-muted">Leyendo el archivo del equipo…</p> : q.isError ? <ErrorState message={friendlyError(q.error)} onRetry={() => void q.refetch()} /> : !d || d.rows.length === 0 ? <p className="text-sm text-muted">El archivo no tiene datos.</p> : (
          <div className="flex flex-col gap-2">
            <div className="max-w-full overflow-x-auto">
              <table className="w-max min-w-full text-left text-xs">
                <caption className="sr-only">Datos de estado del equipo</caption>
                <thead><tr>{BIN_COLUMNS.map(([k, l]) => <th key={k} scope="col" className="whitespace-nowrap border-b border-line px-2 py-1 font-medium">{l}</th>)}</tr></thead>
                <tbody>{d.rows.map((r, i) => <tr key={i}>{BIN_COLUMNS.map(([k]) => <td key={k} className="whitespace-nowrap border-b border-line px-2 py-1">{(k === 'weidu' || k === 'jingdu') && r[k] === '0' ? 'Sin posición' : r[k]}</td>)}</tr>)}</tbody>
              </table>
            </div>
            <nav aria-label="Páginas de datos de estado" className="flex items-center justify-between gap-2">
              <Button variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>Anterior</Button>
              <span className="text-sm">Página {page} de {Math.max(1, d.totalPages)}</span>
              <Button variant="secondary" disabled={page >= d.totalPages} onClick={() => setPage(page + 1)}>Siguiente</Button>
            </nav>
          </div>
        )}
      </Dialog>
    </>
  )
}
