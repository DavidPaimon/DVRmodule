import { BellRing, FileSearch, ScanFace, ShieldAlert, Video } from 'lucide-react'
import { Button } from '../../../../shared/ui/Button'
import { EmptyState } from '../../../../shared/ui/EmptyState'
import { formatDateTime } from '../time'
import type { Notice, NoticeKind } from '../types'

const ICON: Record<NoticeKind, typeof BellRing> = { inspection: FileSearch, risk: ShieldAlert, sharedVideo: Video, talk: BellRing, control: ScanFace, info: BellRing }
const KIND_LABEL: Record<NoticeKind, string> = { inspection: 'Inspección', risk: 'Nivel de riesgo', sharedVideo: 'Video compartido', talk: 'Solicitud de conversación', control: 'Lista de control', info: 'Aviso' }

/** Avisos que no son alarmas de vehículo (inspecciones, riesgo, video compartido, listas de control). */
export function NoticeList({ items, empty, onClear, onLocate }: { items: readonly Notice[]; empty: string; onClear: () => void; onLocate?: (devIdno: string) => void }) {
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
