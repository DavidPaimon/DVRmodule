import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight, Download, ExternalLink } from 'lucide-react'
import { Button, ErrorState, Skeleton, Tabs, toast } from '../../../shared/ui'
import { downloadBlob, errorText, mediaUrl, type Row } from '../api'
import { alarmLabel } from '../alarmTypes'
import { loadEvidence, type Evidence, type MediaItem } from './evidence'
import { WideDialog } from '../engine/WideDialog'
import { canHandle, canTicket, coord, speedText, str } from '../rules'
import { formatDateTime } from '../../../shared/lib/datetime'

const ref = (m: MediaItem, kind: 'image' | 'video', guid: string) => ({ kind, path: m.fl, offset: m.fo, size: m.fs, guid, name: m.fn })

function Photos({ items, guid }: { items: MediaItem[]; guid: string }) {
  const [i, setI] = useState(0)
  if (items.length === 0) return <p className="py-6 text-center text-sm text-muted">Esta alarma no tiene fotos.</p>
  const cur = items[Math.min(i, items.length - 1)] as MediaItem
  const url = mediaUrl(ref(cur, 'image', guid))
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <Button variant="secondary" aria-label="Foto anterior" disabled={i === 0} onClick={() => setI(i - 1)}>
          <ChevronLeft aria-hidden className="h-4 w-4" />
        </Button>
        <img src={url} alt={`Foto ${i + 1} de ${items.length} de la alarma`} className="mx-auto max-h-[50vh] min-w-0 flex-1 rounded bg-subtle object-contain" />
        <Button variant="secondary" aria-label="Foto siguiente" disabled={i >= items.length - 1} onClick={() => setI(i + 1)}>
          <ChevronRight aria-hidden className="h-4 w-4" />
        </Button>
      </div>
      <div className="flex items-center justify-between text-sm">
        <span aria-live="polite" className="text-muted">
          Foto {i + 1} de {items.length}
        </span>
        <Button
          variant="secondary"
          onClick={() => downloadBlob(mediaUrl(ref(cur, 'image', guid), { download: true }), `alarma-${guid}-${i + 1}.jpg`).catch(() => toast.error('No se pudo descargar la foto.'))}
        >
          <Download aria-hidden className="h-4 w-4" />
          Descargar foto
        </Button>
      </div>
    </div>
  )
}

function Videos({ items, guid }: { items: MediaItem[]; guid: string }) {
  if (items.length === 0) return <p className="py-6 text-center text-sm text-muted">Esta alarma no tiene videos.</p>
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {items.map((v, i) => (
        <div key={`${v.fl}-${i}`} className="flex flex-col gap-2">
          <video controls preload="metadata" aria-label={`Video ${i + 1} de la alarma`} src={mediaUrl(ref(v, 'video', guid))} className="w-full rounded bg-black" />
          <Button
            variant="secondary"
            onClick={() => downloadBlob(mediaUrl(ref(v, 'video', guid), { download: true }), `alarma-${guid}-${i + 1}.mp4`).catch(() => toast.error('No se pudo descargar el video.'))}
          >
            <Download aria-hidden className="h-4 w-4" />
            Descargar video {i + 1}
          </Button>
        </div>
      ))}
    </div>
  )
}

function Summary({ row, ev }: { row: Row; ev: Evidence }) {
  const info = ev.infos ?? {}
  const lat = ev.gpsValue?.mapWeiDu ?? coord(info.wd)
  const lng = ev.gpsValue?.mapJingDu ?? coord(info.jd)
  const items: Array<[string, string]> = [
    ['Placa', str(info, 'vn') || str(row, 'vehiIdno') || '—'],
    ['Empresa', str(info, 'cn') || str(row, 'companyName') || '—'],
    ['Tipo de alarma', alarmLabel(row.armType ?? info.tp)],
    ['Hora', formatDateTime(info.dtStr ?? row.bTimeStr)],
    ['Velocidad', speedText(info.sp ?? row.startSpeed)],
    ['Posición', str(info, 'lc') || '—'],
    ['Conductor', str(info, 'dn') || str(row, 'driverInfo') || '—'],
    ['Teléfono del conductor', str(info, 'dp') || '—'],
  ]
  return (
    <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
      {items.map(([k, v]) => (
        <div key={k} className="flex flex-col">
          <dt className="text-muted">{k}</dt>
          <dd className="break-words">{v}</dd>
        </div>
      ))}
      {lat !== undefined && lng !== undefined && (
        <div className="sm:col-span-2">
          <a className="inline-flex min-h-touch items-center gap-1.5 text-accent underline" target="_blank" rel="noopener noreferrer" href={`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=16/${lat}/${lng}`}>
            Ver posición en el mapa
            <ExternalLink aria-hidden className="h-4 w-4" />
          </a>
        </div>
      )}
    </dl>
  )
}

export interface EvidenceViewerProps {
  row: Row
  onClose: () => void
  onHandle?: (row: Row) => void
  onTicket?: (row: Row) => void
}

export function EvidenceViewer({ row, onClose, onHandle, onTicket }: EvidenceViewerProps) {
  const guid = str(row, 'guid')
  const q = useQuery({ queryKey: ['seg', 'evidence', guid], queryFn: ({ signal }) => loadEvidence(row, signal) })
  const ev = q.data
  const none = ev && !(ev.images?.length || ev.vedios?.length || ev.bins?.length)

  return (
    <WideDialog open onClose={onClose} title={`Evidencia: ${alarmLabel(row.armType)} · ${str(row, 'vehiIdno')}`}>
      {q.isPending ? (
        <div role="status" aria-label="Cargando evidencia" className="flex flex-col gap-3">
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-6 w-1/2" />
        </div>
      ) : q.isError ? (
        <ErrorState message={errorText(q.error).message} onRetry={() => void q.refetch()} />
      ) : ev ? (
        <div className="flex flex-col gap-5">
          {none ? (
            <p className="rounded border border-line px-4 py-6 text-center text-sm text-muted">
              Esta alarma todavía no tiene adjuntos. El equipo los sube después de la alarma; vuelve a revisar en unos minutos.
            </p>
          ) : (
            <Tabs
              label="Adjuntos de la alarma"
              tabs={[
                { id: 'fotos', label: `Fotos (${ev.images?.length ?? 0})`, panel: <Photos items={ev.images ?? []} guid={guid} /> },
                { id: 'videos', label: `Videos (${ev.vedios?.length ?? 0})`, panel: <Videos items={ev.vedios ?? []} guid={guid} /> },
              ]}
            />
          )}
          <Summary row={row} ev={ev} />
          {(onHandle || onTicket) && (
            <div className="flex flex-col gap-2 border-t border-line pt-4 sm:flex-row">
              {onHandle && canHandle(row) && <Button onClick={() => onHandle(row)}>Manejar alarma</Button>}
              {onTicket && canTicket(row) && (
                <Button variant="secondary" onClick={() => onTicket(row)}>
                  Generar ticket
                </Button>
              )}
            </div>
          )}
        </div>
      ) : null}
    </WideDialog>
  )
}
