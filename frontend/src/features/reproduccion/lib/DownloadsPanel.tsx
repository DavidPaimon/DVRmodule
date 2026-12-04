import { useState } from 'react'
import { CheckCircle2, Download, XCircle, X } from 'lucide-react'
import { Button } from '../../../shared/ui/Button'
import { Dialog } from '../../../shared/ui/Dialog'
import { EmptyState } from '../../../shared/ui/EmptyState'
import { IconButton } from '../../../shared/ui/IconButton'
import { ConfirmDialog } from './ConfirmDialog'
import { percent, useDownloads, type DownloadItem } from './downloads'

const STATUS_TEXT: Record<DownloadItem['status'], string> = { queued: 'En espera', running: 'Descargando', done: 'Lista', error: 'Con error', canceled: 'Cancelada' }

/** Botón «Descargas» con contador y diálogo con progreso; cancelar pide confirmación. */
export function DownloadsButton() {
  const items = useDownloads((s) => s.items)
  const cancel = useDownloads((s) => s.cancel)
  const remove = useDownloads((s) => s.remove)
  const clear = useDownloads((s) => s.clearFinished)
  const [open, setOpen] = useState(false)
  const [toCancel, setToCancel] = useState<DownloadItem | null>(null)
  const active = items.filter((i) => i.status === 'running' || i.status === 'queued').length

  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)} aria-label={`Descargas${active ? `, ${active} en curso` : ''}`}>
        <Download aria-hidden className="h-4 w-4" />
        Descargas{active > 0 ? ` (${active})` : ''}
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Descargas"
        footer={items.some((i) => i.status !== 'running' && i.status !== 'queued') ? <Button variant="secondary" onClick={clear}>Quitar las terminadas</Button> : undefined}
      >
        {items.length === 0 ? (
          <EmptyState title="Sin descargas" description="Los archivos que descargues aparecerán aquí con su progreso." />
        ) : (
          <ul className="flex flex-col gap-3">
            {items.map((i) => {
              const p = percent(i)
              const live = i.status === 'running' || i.status === 'queued'
              return (
                <li key={i.id} className="flex flex-col gap-1.5">
                  <div className="flex items-center gap-2">
                    <span className="min-w-0 flex-1 truncate text-sm font-medium" title={i.name}>{i.name}</span>
                    {live ? (
                      <Button variant="secondary" className="px-3" onClick={() => setToCancel(i)}>Cancelar descarga</Button>
                    ) : (
                      <IconButton label={`Quitar ${i.name} de la lista`} icon={<X className="h-4 w-4" />} onClick={() => remove(i.id)} />
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted">
                    {i.status === 'done' && <CheckCircle2 aria-hidden className="h-4 w-4" />}
                    {(i.status === 'error' || i.status === 'canceled') && <XCircle aria-hidden className="h-4 w-4" />}
                    <span>{STATUS_TEXT[i.status]}{i.status === 'running' && p !== null ? `: ${p} %` : ''}{i.status === 'error' && i.error ? `. ${i.error}` : ''}</span>
                  </div>
                  {live && (
                    <progress className="h-2 w-full" max={100} value={p ?? undefined} aria-label={`Progreso de ${i.name}`} />
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </Dialog>
      <ConfirmDialog
        open={!!toCancel}
        title="Cancelar descarga"
        confirmLabel="Cancelar descarga"
        cancelLabel="Seguir descargando"
        onClose={() => setToCancel(null)}
        onConfirm={() => {
          if (toCancel) cancel(toCancel.id)
          setToCancel(null)
        }}
      >
        Se detendrá la descarga de <strong>{toCancel?.name}</strong> y se descartará lo ya recibido.
      </ConfirmDialog>
    </>
  )
}
