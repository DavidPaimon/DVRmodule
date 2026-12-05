import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { FileText } from 'lucide-react'
import { Button } from '../../../shared/ui/Button'
import { Dialog } from '../../../shared/ui/Dialog'
import { Input } from '../../../shared/ui/Input'
import { Select } from '../../../shared/ui/Select'
import { toast } from '../../../shared/ui/toastStore'
import { friendlyError } from '../api/errors'
import { ConfirmDialog } from '../lib/ConfirmDialog'
import { generateTicket, ticketExists } from './api'

export const SANCTIONS: Array<{ value: number; label: string }> = [
  { value: 1, label: 'Amonestación verbal' }, { value: 2, label: 'Capacitación' }, { value: 3, label: 'Multa' }, { value: 4, label: 'Suspensión del trabajo' }, { value: 5, label: 'Retiro' }, { value: 6, label: 'Otro' },
]

/** Generar ticket: primero comprueba que la alarma no tenga ya uno; luego confirma y escribe. */
export function TicketButton({ guid, alarmType, alarmTypeName, time }: { guid: string; alarmType: string; alarmTypeName: string; time: string }) {
  const [open, setOpen] = useState(false)
  const [sanction, setSanction] = useState(3)
  const [content, setContent] = useState('')
  const [confirm, setConfirm] = useState(false)
  const check = useMutation({
    mutationFn: () => ticketExists(guid),
    onSuccess: (msg) => (msg ? toast.info(msg) : (setSanction(3), setContent(''), setOpen(true))),
    onError: (e) => toast.error(`No se pudo comprobar el ticket. ${friendlyError(e)}`),
  })
  const gen = useMutation({
    mutationFn: () => generateTicket([{ guid, armType: alarmType, armTypeStr: alarmTypeName, armTimeStart: time, handleType: sanction, hangleContent: content.trim() }]),
    onSuccess: () => { toast.success('Ticket generado.'); setConfirm(false); setOpen(false) },
    onError: (e) => { setConfirm(false); toast.error(`No se generó el ticket. ${friendlyError(e)}`) },
  })
  return (
    <>
      <Button variant="secondary" onClick={() => check.mutate()} loading={check.isPending}><FileText aria-hidden className="h-4 w-4" />Generar ticket</Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Generar ticket" footer={<><Button variant="secondary" onClick={() => setOpen(false)}>Cancelar</Button><Button onClick={() => setConfirm(true)}>Revisar y generar</Button></>}>
        <div className="flex flex-col gap-4">
          <p className="text-sm text-muted">{alarmTypeName} · {time}</p>
          <Select label="Tipo de sanción" value={String(sanction)} onChange={(e) => setSanction(Number(e.target.value))} options={SANCTIONS.map((s) => ({ value: String(s.value), label: s.label }))} />
          <Input label="Detalle de la sanción" value={content} maxLength={100} onChange={(e) => setContent(e.target.value)} />
        </div>
      </Dialog>
      <ConfirmDialog open={confirm} danger={false} busy={gen.isPending} title="Generar ticket" confirmLabel="Generar ticket" onClose={() => setConfirm(false)} onConfirm={() => gen.mutate()}>
        <p>Se generará un ticket de <strong>{SANCTIONS.find((s) => s.value === sanction)?.label.toLowerCase()}</strong> para la alarma «{alarmTypeName}» del {time}.</p>
      </ConfirmDialog>
    </>
  )
}
