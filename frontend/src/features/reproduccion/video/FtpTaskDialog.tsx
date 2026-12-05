import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Button } from '../../../shared/ui/Button'
import { Checkbox } from '../../../shared/ui/Checkbox'
import { Dialog } from '../../../shared/ui/Dialog'
import { Input } from '../../../shared/ui/Input'
import { toast } from '../../../shared/ui/toastStore'
import { createFtpTask } from '../api/cpp'
import { friendlyError } from '../api/errors'
import { ConfirmDialog } from '../lib/ConfirmDialog'
import { formatLocal, fromInputValue, toInputValue } from '../lib/dates'
import type { MediaFile } from './files'

const NETS = [{ bit: 1, label: 'WiFi' }, { bit: 2, label: 'Red cableada' }, { bit: 4, label: 'Red móvil' }]

/** Subir por FTP un tramo de una grabación del equipo (selectVIdeoDownload). COMANDO: confirma y nombra el equipo. */
export function FtpTaskDialog({ file, plate, onClose }: { file: MediaFile | null; plate: string; onClose: () => void }) {
  const [begin, setBegin] = useState('')
  const [end, setEnd] = useState('')
  const [nets, setNets] = useState<number[]>([1, 2, 4])
  const [err, setErr] = useState<string | null>(null)
  const [confirm, setConfirm] = useState(false)
  const [prev, setPrev] = useState<MediaFile | null>(null)
  if (file !== prev) { setPrev(file); if (file) { setBegin(toInputValue(new Date(file.beginMs))); setEnd(toInputValue(new Date(file.endMs))); setNets([1, 2, 4]); setErr(null); setConfirm(false) } }
  const send = useMutation({
    mutationFn: () => createFtpTask({ devIdno: file!.devIdno, chn: file!.chn, begin: fromInputValue(begin)!, end: fromInputValue(end)!, arm1: file!.arm1, arm2: file!.arm2, res: file!.res ?? 0, stream: file!.stream ?? 0, store: file!.store ?? 0, netMask: nets.reduce((a, b) => a | b, 0) }),
    onSuccess: () => { toast.success('Orden enviada. El equipo subirá el tramo; sigue el avance en «Tareas de descarga».'); setConfirm(false); onClose() },
    onError: (e) => { setConfirm(false); toast.error(`No se creó la tarea. ${friendlyError(e)}`) },
  })
  const ask = () => {
    const a = fromInputValue(begin)
    const b = fromInputValue(end)
    if (!a || !b) return setErr('Indica el inicio y el fin.')
    if (a.getTime() > b.getTime()) return setErr('El inicio no puede ser posterior al fin.')
    if (file && (a.getTime() < file.beginMs - 1000 || b.getTime() > file.endMs + 1000)) return setErr('El tramo debe estar dentro de la grabación.')
    if (nets.length === 0) return setErr('Elige al menos una red para la subida.')
    setErr(null)
    setConfirm(true)
  }
  return (
    <>
      <Dialog open={!!file} onClose={onClose} title="Subir tramo por FTP" footer={<><Button variant="secondary" onClick={onClose} disabled={send.isPending}>Cancelar</Button><Button onClick={ask} disabled={send.isPending}>Revisar y enviar</Button></>}>
        <div className="flex flex-col gap-4">
          <p className="text-sm text-muted">Vehículo <strong className="text-fg">{plate}</strong>, canal {file ? file.chn + 1 : ''}, {file?.isAlarm ? 'grabación de alarma' : 'grabación normal'}.</p>
          <Input label="Inicio del tramo" type="datetime-local" step={1} value={begin} onChange={(e) => setBegin(e.target.value)} />
          <Input label="Fin del tramo" type="datetime-local" step={1} value={end} onChange={(e) => setEnd(e.target.value)} error={err ?? undefined} />
          <fieldset className="flex flex-wrap gap-x-4"><legend className="mb-1 text-sm font-medium">Redes permitidas para subir</legend>
            {NETS.map((n) => <Checkbox key={n.bit} label={n.label} checked={nets.includes(n.bit)} onChange={(e) => setNets(e.target.checked ? [...nets, n.bit] : nets.filter((x) => x !== n.bit))} />)}
          </fieldset>
        </div>
      </Dialog>
      <ConfirmDialog open={confirm} danger={false} busy={send.isPending} title="Pedir subida al equipo" confirmLabel="Enviar orden al equipo" onClose={() => setConfirm(false)} onConfirm={() => send.mutate()}>
        <p>Se enviará una orden al equipo de <strong>{plate}</strong> (1 equipo) para subir por FTP el tramo del {formatLocal(fromInputValue(begin), true)} al {formatLocal(fromInputValue(end), true)}.</p>
      </ConfirmDialog>
    </>
  )
}
