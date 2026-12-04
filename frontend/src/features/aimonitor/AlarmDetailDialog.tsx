import { useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Download, ImageOff } from 'lucide-react'
import { mediaUrl } from '../../shared/api/mediaUrl'
import { Button } from '../../shared/ui/Button'
import { Dialog } from '../../shared/ui/Dialog'
import { ErrorState } from '../../shared/ui/ErrorState'
import { Skeleton } from '../../shared/ui/Skeleton'
import { toast } from '../../shared/ui/toastStore'
import type { MonitorVehicle } from '../monitoreo/types'
import { alarmName } from './alarmCatalog'
import { downloadAlarmZip, fetchEvidence } from './api'
import { formatDateTime, toServerTime } from './format'
import type { DriverInfo, SafetyAlarm } from './types'

const Row = ({ label, value }: { label: string; value: string | null | undefined }) =>
  value ? (
    <div className="grid grid-cols-[8rem_1fr] gap-2 border-b border-line py-2 text-sm">
      <dt className="text-muted">{label}</dt>
      <dd className="min-w-0 break-words">{value}</dd>
    </div>
  ) : null

/** Evidencias de un adjunto: foto o video en el proxy de medios del BFF (nunca con jsession). */
const evidenceSrc = (fsl: string, name: string) => mediaUrl('alarm-image', { path: fsl, name })

export function AlarmDetailDialog({ alarm, vehicle, driver, canHandle, onHandle, onClose }: { alarm: SafetyAlarm | null; vehicle: MonitorVehicle | undefined; driver: DriverInfo | undefined; canHandle: boolean; onHandle: (a: SafetyAlarm) => void; onClose: () => void }) {
  const [exporting, setExporting] = useState(false)
  const inFlight = useRef(false)
  const [broken, setBroken] = useState<Record<string, boolean>>({})
  const begin = alarm?.startAt ? toServerTime(alarm.startAt) : ''
  const q = useQuery({
    queryKey: ['safety', 'evidence', alarm?.guid, alarm?.mediaCount],
    queryFn: ({ signal }) => fetchEvidence(alarm!.guid, begin, alarm!.type, signal),
    enabled: !!alarm && !!begin,
    retry: 0,
  })
  const exportZip = async () => {
    if (!alarm || inFlight.current) return
    inFlight.current = true
    setExporting(true)
    try {
      const blob = await downloadAlarmZip(alarm.guid, begin, alarm.type)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `alarma-${alarm.guid}.zip`
      a.click()
      URL.revokeObjectURL(url)
      toast.success('Se descargó el paquete de la alarma.')
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'No se pudo descargar el paquete.')
    } finally {
      inFlight.current = false
      setExporting(false)
    }
  }
  const ev = q.data
  return (
    <Dialog
      open={!!alarm}
      onClose={onClose}
      title={alarm ? alarmName(alarm.kind, alarm.desc) : ''}
      footer={
        alarm && (
          <>
            <Button variant="secondary" loading={exporting} disabled={!ev} onClick={() => void exportZip()}><Download className="h-4 w-4" aria-hidden />Exportar paquete</Button>
            {canHandle && !alarm.handled && <Button onClick={() => onHandle(alarm)}>Procesar alarma</Button>}
          </>
        )
      }
    >
      {alarm && (
        <>
          <div className="mb-3">
            {q.isLoading ? (
              <Skeleton className="h-48 w-full" />
            ) : q.isError ? (
              <ErrorState title="No se pudo abrir la evidencia" message={q.error instanceof Error ? q.error.message : 'Intenta de nuevo.'} onRetry={() => void q.refetch()} />
            ) : ev && ev.images.length + ev.videos.length === 0 ? (
              <p className="flex items-center gap-2 rounded bg-subtle p-3 text-sm"><ImageOff className="h-5 w-5" aria-hidden />Esta alarma no tiene fotos ni videos todavía{alarm.mediaCount > 0 ? '' : ' (los adjuntos pueden tardar en llegar)'}.</p>
            ) : (
              <ul className="grid gap-2 sm:grid-cols-2">
                {ev?.videos.map((v, i) => (
                  <li key={`v${i}`}>
                    {broken[v] ? <p className="text-sm">No se pudo reproducir el video {i + 1}.</p> : <video controls preload="metadata" className="w-full rounded" src={evidenceSrc(v, `video${i + 1}.mp4`)} onError={() => setBroken((b) => ({ ...b, [v]: true }))} aria-label={`Video ${i + 1} de la alarma`} />}
                  </li>
                ))}
                {ev?.images.map((src, i) => (
                  <li key={`i${i}`}>
                    {broken[src] ? <p className="text-sm">No se pudo abrir la imagen {i + 1}.</p> : <img loading="lazy" className="w-full rounded" src={evidenceSrc(src, `foto${i + 1}.jpg`)} alt={`Foto ${i + 1} de la alarma`} onError={() => setBroken((b) => ({ ...b, [src]: true }))} />}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <dl>
            <Row label="Vehículo" value={vehicle?.plate} />
            <Row label="Conductor" value={driver ? `${driver.name}${driver.contact ? ` (${driver.contact})` : ''}` : vehicle?.live.driverName} />
            <Row label="Inicio" value={formatDateTime(alarm.startAt)} />
            <Row label="Fin" value={alarm.endAt ? formatDateTime(alarm.endAt) : 'Aún sin fin'} />
            <Row label="Posición de inicio" value={alarm.startPos} />
            <Row label="Posición de fin" value={alarm.endPos} />
            <Row label="Velocidad al inicio" value={alarm.startSpeed !== null ? `${alarm.startSpeed.toFixed(0)} km/h` : null} />
            <Row label="Información" value={alarm.info && alarm.info !== '0' ? alarm.info : null} />
            <Row label="Estado" value={alarm.handled ? `Procesada${alarm.handled.content ? `: ${alarm.handled.content}` : ''}` : 'Sin procesar'} />
          </dl>
        </>
      )}
    </Dialog>
  )
}
