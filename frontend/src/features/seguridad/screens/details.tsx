import { useQuery } from '@tanstack/react-query'
import { Skeleton } from '../../../shared/ui'
import { ACTIONS, assertOk, call, errorText, mediaUrl, type CmsEnvelope, type Row } from '../api'
import { alarmLabel } from '../alarmTypes'
import { speedText, str } from '../rules'
import { mediaOf } from './media'
import { formatDateTime } from '../../../shared/lib/datetime'

export function TicketAlarms({ row }: { row: Row }) {
  const id = str(row, 'id')
  const q = useQuery({
    queryKey: ['seg', 'ticket-alarms', id],
    queryFn: async ({ signal }) => assertOk(await call<CmsEnvelope & { infos?: Row[] }>(ACTIONS.ticketRelation, undefined, { query: { tickteId: id, toMap: 2 }, signal })),
  })
  return (
    <section aria-label="Alarmas del ticket" className="flex flex-col gap-2">
      <h3 className="text-sm font-medium">Alarmas del ticket</h3>
      {q.isPending ? (
        <Skeleton className="h-16 w-full" />
      ) : q.isError ? (
        <p role="alert" className="text-sm text-danger">
          {errorText(q.error).message}
        </p>
      ) : (q.data.infos ?? []).length === 0 ? (
        <p className="text-sm text-muted">Este ticket no tiene alarmas asociadas.</p>
      ) : (
        <ul className="divide-y divide-line text-sm">
          {(q.data.infos ?? []).map((a, i) => (
            <li key={str(a, 'guid') || i} className="py-2">
              <div className="font-medium">{alarmLabel(a.armType)}</div>
              <div className="text-muted">
                {formatDateTime(a.armTimeStart)} · {speedText(a.speed)}
              </div>
              {str(a, 'startAddressStr') && <div className="break-words text-muted">{str(a, 'startAddressStr')}</div>}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export function MediaPreview({ row }: { row: Row }) {
  const { video, ref } = mediaOf(row)
  const url = mediaUrl(ref)
  return video ? (
    <video controls preload="metadata" src={url} aria-label="Video de la alarma" className="w-full rounded bg-black" />
  ) : (
    <img src={url} alt="Foto de la alarma" className="w-full rounded bg-subtle object-contain" />
  )
}

export function Thumb({ row }: { row: Row }) {
  const { video, ref } = mediaOf(row)
  return video ? (
    <span className="inline-flex h-12 w-16 items-center justify-center rounded bg-subtle text-xs text-muted">Video</span>
  ) : (
    <img src={mediaUrl(ref)} alt="" loading="lazy" className="h-12 w-16 rounded bg-subtle object-cover" />
  )
}
