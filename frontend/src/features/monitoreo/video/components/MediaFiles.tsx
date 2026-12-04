import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Download, Eye } from 'lucide-react'
import { Button } from '../../../../shared/ui/Button'
import { EmptyState } from '../../../../shared/ui/EmptyState'
import { ErrorState } from '../../../../shared/ui/ErrorState'
import { Select } from '../../../../shared/ui/Select'
import { Skeleton } from '../../../../shared/ui/Skeleton'
import { toast } from '../../../../shared/ui/toastStore'
import { downloadBlob, downloadUrl, searchMediaFiles, type MediaFile } from '../api/media'
import { useCaptures } from '../captures'
import { formatBytes, formatDateTime } from '../format'
import type { MonitorVehicle } from '../../types'
import { CaptureViewer } from './CaptureDialog'
import { videoDevice } from './devices'

const today = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

async function save(file: { devIdno: string; path: string; length: number | null; offset: number; name: string; storage?: boolean }) {
  try {
    await downloadBlob(downloadUrl(file), file.name)
  } catch {
    toast.error('No se pudo descargar el archivo. Inténtalo de nuevo.')
  }
}

/** «Archivos media»: capturas de esta sesión (máx. 100) y búsqueda de fotos/videos del equipo por día. */
export function MediaFiles({ vehicle }: { vehicle: MonitorVehicle }) {
  const dev = videoDevice(vehicle)
  const captures = useCaptures((s) => s.items).filter((c) => c.vehicleKey === String(vehicle.id))
  const [viewing, setViewing] = useState<(typeof captures)[number] | null>(null)
  const [date, setDate] = useState(today())
  const [kind, setKind] = useState<'photo' | 'video'>('photo')
  const [asked, setAsked] = useState(false)
  const q = useQuery({
    queryKey: ['video-files', dev?.id, date, kind],
    queryFn: ({ signal }) => searchMediaFiles({ devIdno: dev!.id, date, kind, signal }),
    enabled: asked && !!dev,
    retry: false,
    staleTime: 30_000,
  })

  return (
    <section aria-label="Archivos" className="flex flex-col gap-4">
      <div>
        <h3 className="mb-2 text-sm font-semibold">Capturas de esta sesión</h3>
        {captures.length === 0 ? (
          <p className="text-sm text-muted">Aún no hay capturas. Usa «Captura» para pedir una foto al equipo.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {captures.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                <span>Canal {c.channel + 1} · {formatDateTime(c.time)}</span>
                <span className="flex gap-1">
                  <Button variant="secondary" onClick={() => setViewing(c)}><Eye aria-hidden className="h-4 w-4" /> Ver</Button>
                  <Button variant="secondary" onClick={() => void save(c)}><Download aria-hidden className="h-4 w-4" /> Descargar</Button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex flex-col gap-3">
        <h3 className="text-sm font-semibold">Archivos guardados del equipo</h3>
        <div className="flex flex-wrap items-end gap-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="media-date" className="text-sm font-medium">Día</label>
            <input id="media-date" type="date" value={date} max={today()} onChange={(e) => { setDate(e.target.value); setAsked(false) }} className="min-h-touch rounded border border-line bg-surface px-3 text-base" />
          </div>
          <Select label="Tipo" value={kind} onChange={(e) => { setKind(e.target.value as 'photo' | 'video'); setAsked(false) }} options={[{ value: 'photo', label: 'Fotos' }, { value: 'video', label: 'Videos' }]} />
          <Button variant="secondary" onClick={() => (asked ? void q.refetch() : setAsked(true))} loading={q.isFetching} disabled={!dev || !date}>Buscar archivos</Button>
        </div>
        {q.isLoading && <Skeleton className="h-16 w-full" />}
        {q.isError && <ErrorState title="No se pudo buscar" message="El servidor de archivos no respondió. Inténtalo de nuevo." onRetry={() => void q.refetch()} />}
        {q.data && q.data.length === 0 && <EmptyState title="Sin archivos" description="El equipo no tiene archivos de este tipo en el día elegido." />}
        {q.data && q.data.length > 0 && (
          <ul className="flex flex-col divide-y divide-line">
            {q.data.slice(0, 200).map((f: MediaFile) => (
              <li key={`${f.path}:${f.offset}`} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                <span className="min-w-0 break-all">
                  {f.name}
                  <span className="block text-muted">Canal {f.channel === null ? '?' : f.channel + 1} · {formatDateTime(f.begin)} · {formatBytes(f.size)}</span>
                </span>
                <Button variant="secondary" aria-label={`Descargar ${f.name}`} onClick={() => void save({ devIdno: dev!.id, path: f.path, length: f.size, offset: f.offset, name: f.name, storage: f.loc === 2 })}>
                  <Download aria-hidden className="h-4 w-4" /> Descargar
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <CaptureViewer capture={viewing} onClose={() => setViewing(null)} />
    </section>
  )
}
