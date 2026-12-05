import { useState } from 'react'
import { Button } from '../../../../shared/ui/Button'
import { Checkbox } from '../../../../shared/ui/Checkbox'
import { Dialog } from '../../../../shared/ui/Dialog'
import { Input } from '../../../../shared/ui/Input'
import { Select } from '../../../../shared/ui/Select'
import { toast } from '../../../../shared/ui/toastStore'
import { sanitizePrefs, syncPrefsToServer, useVideoPrefs, type VideoPrefs } from '../prefs'

const asMin = (s: string): number => (/^\d{1,4}$/.test(s.trim()) ? Number(s) : NaN)

/** Parámetros de video del usuario (`siteInfo.html`, pestaña 0). */
export function VideoSettingsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { prefs, set } = useVideoPrefs()
  const [stream, setStream] = useState(String(prefs.stream))
  const [speak, setSpeak] = useState(String(prefs.speakMin))
  const [video, setVideo] = useState(String(prefs.videoMin))
  const [big, setBig] = useState(prefs.mainStreamOnBigScreen)
  const [acc, setAcc] = useState(prefs.accOffTip)
  const [pending, setPending] = useState(false)
  const speakOk = asMin(speak) >= 0 && asMin(speak) <= 1440
  const videoOk = asMin(video) >= 0 && asMin(video) <= 1440

  const save = async () => {
    if (pending || !speakOk || !videoOk) return
    const next: VideoPrefs = sanitizePrefs({ stream: Number(stream), speakMin: asMin(speak), videoMin: asMin(video), mainStreamOnBigScreen: big, accOffTip: acc })
    setPending(true)
    set(next)
    try {
      await syncPrefsToServer(next)
      toast.success('Parámetros de video guardados.')
    } catch {
      toast.error('Se guardaron en este navegador, pero no se pudieron sincronizar con el servidor.')
    } finally {
      setPending(false)
    }
    onClose()
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Parámetros de video"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button onClick={() => void save()} loading={pending} disabled={!speakOk || !videoOk}>Guardar parámetros</Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Select label="Calidad al abrir video" value={stream} onChange={(e) => setStream(e.target.value)} options={[{ value: '1', label: 'Secundaria (ahorra datos)' }, { value: '0', label: 'Principal (más nitidez)' }]} />
        <Input label="Cerrar el video solo tras (minutos)" inputMode="numeric" value={video} onChange={(e) => setVideo(e.target.value)} hint="0 = no cerrar solo." error={videoOk ? undefined : 'Escribe un número entre 0 y 1440.'} />
        <Input label="Cerrar la escucha sola tras (minutos)" inputMode="numeric" value={speak} onChange={(e) => setSpeak(e.target.value)} hint="0 = no cerrar sola." error={speakOk ? undefined : 'Escribe un número entre 0 y 1440.'} />
        <Checkbox label="En pantalla completa, abrir la calidad principal" checked={big} onChange={(e) => setBig(e.target.checked)} />
        <Checkbox label="Avisar cuando el ACC del equipo esté apagado" checked={acc} onChange={(e) => setAcc(e.target.checked)} />
      </div>
    </Dialog>
  )
}
