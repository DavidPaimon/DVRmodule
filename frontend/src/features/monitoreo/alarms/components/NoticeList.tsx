import { BellRing, FileSearch, ScanFace, ShieldAlert, Video } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { Button } from '../../../../shared/ui/Button'
import { EmptyState } from '../../../../shared/ui/EmptyState'
import { attachmentSource } from '../attachments'
import { fetchControlImages } from '../controlImages'
import { formatDateTime } from '../time'
import type { Notice, NoticeKind } from '../types'

const ICON: Record<NoticeKind, typeof BellRing> = { inspection: FileSearch, risk: ShieldAlert, sharedVideo: Video, talk: BellRing, control: ScanFace, info: BellRing }
const KIND_LABEL: Record<NoticeKind, string> = { inspection: 'Inspección', risk: 'Nivel de riesgo', sharedVideo: 'Video compartido', talk: 'Solicitud de conversación', control: 'Lista de control', info: 'Aviso' }

/** Avisos que no son alarmas de vehículo (inspecciones, riesgo, video compartido, listas de control). */
export function NoticeList({ items, empty, onClear, onLocate }: { items: readonly Notice[]; empty: string; onClear: () => void; onLocate?: (devIdno: string) => void }) {
  const guids = items.filter((n) => n.kind === 'control').map((n) => n.alarm.guid).filter(Boolean)
  const images = useQuery({
    queryKey: ['alarmas', 'control-images', guids.join(',')],
    queryFn: () => fetchControlImages(guids),
    enabled: guids.length > 0,
    retry: false,
    staleTime: 60_000,
  })
  const imgByGuid = new Map((images.data ?? []).map((i) => [i.guid, i]))
  if (items.length === 0) return <EmptyState icon={<BellRing className="h-8 w-8" />} title="Sin avisos" description={empty} />
  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <ul>
        {items.map((n) => {
          const Icon = ICON[n.kind]
          return (
            <li key={n.id} className="flex items-start gap-3 border-b border-line px-2 py-2 text-sm">
              <Icon aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-muted" />
              <div className="min-w-0 flex-1">
                <p className="break-words font-medium">{n.text}</p>
                {n.kind === 'control' && <ControlMatch n={n} image={imgByGuid.get(n.alarm.guid)} />}
                <p className="text-xs text-muted">
                  {KIND_LABEL[n.kind]} · {n.plate} · {formatDateTime(n.time)}
                </p>
              </div>
              {onLocate && (
                <Button variant="ghost" onClick={() => onLocate(n.devIdno)}>
                  Ver en el mapa
                </Button>
              )}
            </li>
          )
        })}
      </ul>
      <div className="p-2">
        <Button variant="secondary" onClick={onClear}>
          Limpiar avisos
        </Button>
      </div>
    </div>
  )
}

/** Coincidencia de una lista de control: parecido (`p2` en el tipo 100; `p1/100` en 144/150) y foto del lote `queryMeidaImg`. */
function ControlMatch({ n, image }: { n: Notice; image?: { url: string } }) {
  const raw = n.alarm.stType === 100 ? n.alarm.p2 : n.alarm.p1 / 100
  const similarity = Number.isFinite(raw) && raw > 0 ? `${Number(raw).toFixed(raw % 1 === 0 ? 0 : 2)} %` : ''
  const src = image ? attachmentSource(image.url, 'image', n.devIdno) : null
  return (
    <div className="mt-1 flex items-center gap-2">
      {src && <img src={src.src} alt={`Foto de la coincidencia en ${n.plate}`} loading="lazy" className="h-16 w-16 rounded border border-line object-cover" />}
      {similarity && <span className="text-xs text-muted">Parecido: {similarity}</span>}
    </div>
  )
}
