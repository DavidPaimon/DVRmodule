import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { IconButton } from '../../../../shared/ui/IconButton'
import { Skeleton } from '../../../../shared/ui/Skeleton'
import { ErrorState } from '../../../../shared/ui/ErrorState'
import { errorMessage } from '../../data/errors'
import { fetchEvidence } from '../api'
import { attachmentSource } from '../attachments'
import { parseServerTime } from '../time'
import type { AlarmEvent } from '../types'

const INGEST_WINDOW_MS = 30 * 60_000

/** Adjuntos de una alarma (imágenes y video). Reintenta mientras estén en ingesta (30 min tras el inicio). */
export function EvidenceView({ event }: { event: AlarmEvent }) {
  const begin = event.start?.time ?? event.end?.time ?? ''
  const startMs = parseServerTime(begin)
  const q = useQuery({
    queryKey: ['alarmas', 'evidence', event.guid],
    queryFn: ({ signal }) => fetchEvidence({ guid: event.guid, beginTime: begin, alarmType: event.stType }, signal),
    enabled: begin !== '',
    retry: false,
    refetchInterval: (query) => {
      const d = query.state.data
      if (d?.cache) return false
      const empty = !d || (d.images.length === 0 && d.videos.length === 0)
      return empty && startMs !== null && Date.now() - startMs < INGEST_WINDOW_MS ? 30_000 : false
    },
  })
  const [i, setI] = useState(0)

  if (q.isLoading) return <Skeleton className="h-40 w-full" />
  if (q.isError) return <ErrorState title="No se pudieron cargar los adjuntos" message={errorMessage(q.error)} onRetry={() => void q.refetch()} />
  const d = q.data
  const images = (d?.images ?? []).map((f) => attachmentSource(f.url, 'image', event.devIdno))
  const videos = (d?.videos ?? []).map((f) => attachmentSource(f.url, 'video', event.devIdno))
  if (!d || images.length + videos.length === 0) {
    const waiting = startMs !== null && Date.now() - startMs < INGEST_WINDOW_MS
    return <p className="py-3 text-sm text-muted">{waiting ? 'Los adjuntos todavía se están recibiendo. Se actualizan solos cada 30 segundos.' : 'Esta alarma no tiene adjuntos.'}</p>
  }
  const cur = images[Math.min(i, images.length - 1)]
  return (
    <div className="flex flex-col gap-3">
      {d.driverName && (
        <p className="text-sm">
          Conductor: <strong>{d.driverName}</strong>
          {d.driverPhone ? ` · ${d.driverPhone}` : ''}
        </p>
      )}
      {images.length > 0 && (
        <div className="flex flex-col gap-2">
          {cur ? <img src={cur.src} alt={`Imagen ${Math.min(i, images.length - 1) + 1} de ${images.length} de la alarma`} loading="lazy" className="max-h-[50dvh] w-full rounded border border-line object-contain" /> : <p className="text-sm text-muted">Esta imagen no se puede mostrar desde aquí.</p>}
          {images.length > 1 && (
            <div className="flex items-center justify-center gap-2">
              <IconButton label="Imagen anterior" disabled={i === 0} onClick={() => setI(i - 1)} icon={<ChevronLeft className="h-5 w-5" />} />
              <span className="text-sm">
                {i + 1} de {images.length}
              </span>
              <IconButton label="Imagen siguiente" disabled={i >= images.length - 1} onClick={() => setI(i + 1)} icon={<ChevronRight className="h-5 w-5" />} />
            </div>
          )}
        </div>
      )}
      {videos.map((v, k) =>
        v ? (
          <video key={k} controls preload="none" src={v.src} className="max-h-[50dvh] w-full rounded border border-line" aria-label={`Video ${k + 1} de la alarma`} />
        ) : (
          <p key={k} className="text-sm text-muted">
            El video {k + 1} no se puede reproducir desde aquí.
          </p>
        ),
      )}
      {d.bins > 0 && <p className="text-sm text-muted">Incluye {d.bins} archivos adicionales que no se muestran.</p>}
    </div>
  )
}
