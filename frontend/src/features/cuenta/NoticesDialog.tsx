import { useState } from 'react'
import { Bell } from 'lucide-react'
import { Button, Dialog, EmptyState, ErrorState, Skeleton } from '../../shared/ui'
import { cn } from '../../shared/lib/cn'
import { htmlToText, useNotices } from './notices'

export function NoticesDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const n = useNotices(open)
  const [selected, setSelected] = useState<string | null>(null)
  const current = n.items.find((x) => x.id === selected) ?? null

  const openItem = (id: string) => {
    setSelected(id)
    n.markRead([id])
  }
  const step = (d: 1 | -1) => {
    const i = n.items.findIndex((x) => x.id === selected)
    const next = n.items[(i + d + n.items.length) % n.items.length]
    if (next) openItem(next.id)
  }
  const close = () => {
    setSelected(null)
    onClose()
  }

  return (
    <Dialog
      open={open}
      onClose={close}
      title={current ? 'Aviso' : 'Avisos'}
      footer={
        current ? (
          <>
            <Button variant="secondary" onClick={() => setSelected(null)}>
              Volver a la lista
            </Button>
            {n.items.length > 1 && (
              <>
                <Button variant="secondary" onClick={() => step(-1)}>
                  Anterior
                </Button>
                <Button variant="secondary" onClick={() => step(1)}>
                  Siguiente
                </Button>
              </>
            )}
          </>
        ) : (
          <>
            <Button variant="secondary" onClick={() => n.markRead(n.unreadIds)} disabled={n.unread === 0}>
              Marcar todo como leído
            </Button>
            <Button onClick={close}>Cerrar</Button>
          </>
        )
      }
    >
      {n.isLoading ? (
        <Skeleton className="h-24 w-full" />
      ) : n.isError ? (
        <ErrorState message="No se pudieron cargar los avisos." onRetry={() => void n.refetch()} />
      ) : current ? (
        <article className="flex flex-col gap-2">
          <h3 className="text-base font-semibold">{current.title}</h3>
          <p className="text-xs text-muted">
            {current.createTime}
            {current.company && ` · ${current.company}`}
          </p>
          <p className="whitespace-pre-wrap text-sm">{htmlToText(current.content) || 'Sin contenido.'}</p>
        </article>
      ) : n.items.length === 0 ? (
        <EmptyState icon={<Bell className="h-8 w-8" />} title="No hay avisos" description="Cuando el administrador publique un aviso, lo verás aquí." />
      ) : (
        <ul className="divide-y divide-line">
          {n.items.map((a) => (
            <li key={a.id}>
              <button type="button" onClick={() => openItem(a.id)} className="flex min-h-touch w-full flex-col items-start gap-0.5 py-2 text-left hover:bg-subtle">
                <span className={cn('text-sm', n.isUnread(a.id) ? 'font-semibold' : 'text-muted')}>
                  {n.isUnread(a.id) && <span className="sr-only">No leído: </span>}
                  {a.title}
                  {a.company && ` (${a.company})`}
                </span>
                <span className="text-xs text-muted">{a.createTime}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  )
}
