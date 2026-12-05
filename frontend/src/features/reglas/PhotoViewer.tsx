import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Download } from 'lucide-react'
import { Button, Dialog, Input, toast } from '../../shared/ui'
import { errorText } from './api'
import { geocode, saveMediaRemark } from './ops'

export interface Photo {
  fileUrl: string
  plate: string
  alarmName?: string
  time?: string
  lat?: number
  lon?: number
  speed?: number
  direction?: number
  remark?: string
  /** Identificación del archivo para guardar la nota (`updateMediaRemark`). */
  vehiId: string
  mediaType: number
  channel: number
  fileType: number
  fileLocation: number | string
  sourceID?: string
  fileTimeI?: number | string
  label?: string
}

interface Props {
  photos: Photo[]
  index: number
  onClose: () => void
}

const validCoords = (p: Photo) => p.lat !== undefined && p.lon !== undefined && !(p.lat === 0 && p.lon === 0)

/** Visor de foto de alarma (showPic): anterior/siguiente, descarga, posición y nota de hasta 30 caracteres. */
export function PhotoViewer({ photos, index: start, onClose }: Props) {
  const [index, setIndex] = useState(start)
  const photo = photos[index]
  const [place, setPlace] = useState('')
  const [remark, setRemark] = useState(photo?.remark ?? '')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)

  useEffect(() => {
    setRemark(photos[index]?.remark ?? '')
    setError(null)
    setPlace('')
    const p = photos[index]
    if (!p || !validCoords(p)) return
    let alive = true
    geocode(p.lat as number, p.lon as number)
      .then((t) => alive && setPlace(t))
      .catch(() => alive && setPlace(`${p.lat}, ${p.lon}`))
    return () => {
      alive = false
    }
  }, [index, photos])

  if (!photo) return null

  const save = async () => {
    if (lock.current) return
    const text = remark.trim()
    if (!text) return setError('Escribe una nota antes de guardar.')
    if (text.length > 30) return setError('La nota admite como máximo 30 caracteres.')
    lock.current = true
    setBusy(true)
    setError(null)
    try {
      await saveMediaRemark({
        vehiId: photo.vehiId,
        mediaType: photo.mediaType,
        channel: photo.channel - 1,
        fileType: photo.fileType,
        fileLocation: photo.fileLocation,
        sourceID: photo.sourceID,
        fileTimeI: photo.fileTimeI,
        label: photo.label,
        remark: text,
        violation: '',
      })
      photo.remark = text
      toast.success('Nota guardada.')
    } catch (e) {
      setError(errorText(e))
    } finally {
      lock.current = false
      setBusy(false)
    }
  }

  // Descarga por fetch + blob (ESPEC §5): la URL ya es la del proxy de medios del BFF.
  const download = async () => {
    try {
      const res = await fetch(photo.fileUrl, { credentials: 'include' })
      if (!res.ok) throw new Error('descarga')
      const url = URL.createObjectURL(await res.blob())
      const a = document.createElement('a')
      a.href = url
      a.download = `${photo.plate}-${index + 1}.jpg`
      a.click()
      URL.revokeObjectURL(url)
    } catch {
      toast.error('No se pudo descargar la foto. Reintenta en unos segundos.')
    }
  }

  return (
    <Dialog open onClose={onClose} title={`Foto ${index + 1} de ${photos.length} · ${photo.plate}`}>
      <div className="flex flex-col gap-3">
        <img src={photo.fileUrl} alt={`Foto de ${photo.plate}${photo.alarmName ? `: ${photo.alarmName}` : ''}`} className="max-h-[50vh] w-full rounded border border-line object-contain" />
        <div className="flex items-center justify-between gap-2">
          <Button variant="secondary" disabled={index === 0} onClick={() => setIndex(index - 1)}>
            <ChevronLeft aria-hidden className="h-4 w-4" />
            Anterior
          </Button>
          <Button variant="secondary" onClick={() => void download()}>
            <Download aria-hidden className="h-4 w-4" />
            Descargar
          </Button>
          <Button variant="secondary" disabled={index >= photos.length - 1} onClick={() => setIndex(index + 1)}>
            Siguiente
            <ChevronRight aria-hidden className="h-4 w-4" />
          </Button>
        </div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
          <dt className="text-muted">Vehículo</dt>
          <dd>{photo.plate}</dd>
          {photo.alarmName && (
            <>
              <dt className="text-muted">Alarma</dt>
              <dd>{photo.alarmName}</dd>
            </>
          )}
          {photo.time && (
            <>
              <dt className="text-muted">Fecha</dt>
              <dd>{photo.time}</dd>
            </>
          )}
          <dt className="text-muted">Posición</dt>
          <dd>{validCoords(photo) ? place || 'Buscando dirección…' : 'GPS no válido'}</dd>
          {photo.speed !== undefined && (
            <>
              <dt className="text-muted">Velocidad</dt>
              <dd>{photo.speed} km/h</dd>
            </>
          )}
        </dl>
        <Input label="Nota (máximo 30 caracteres)" value={remark} maxLength={30} onChange={(e) => setRemark(e.target.value)} error={error ?? undefined} />
        <Button loading={busy} onClick={() => void save()}>
          Guardar nota
        </Button>
      </div>
    </Dialog>
  )
}
