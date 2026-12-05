import { useEffect, useMemo, useState } from 'react'
import { BellRing } from 'lucide-react'
import { Button } from '../../../../shared/ui/Button'
import { Checkbox } from '../../../../shared/ui/Checkbox'
import { Dialog } from '../../../../shared/ui/Dialog'
import { EmptyState } from '../../../../shared/ui/EmptyState'
import { toast } from '../../../../shared/ui/toastStore'
import { blockIntercomRequests, secondsLeft, type TalkRequest } from '../talk'
import { formatDateTime } from '../time'

/**
 * Solicitudes de conversación de los equipos (`talkRequestDialog.html`): lista con cuenta atrás de 10 s, «Hablar» (solo una
 * a la vez), «Rechazar» y la casilla que pide al servidor no mostrar más esta ventana.
 */
export function TalkRequestsDialog({ requests, blocked, onClose, onTalk, onReject }: { requests: TalkRequest[]; blocked: boolean; onClose: () => void; onTalk: (devIdno: string) => void; onReject: (devIdnos: string[]) => void }) {
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set())
  const [block, setBlock] = useState(blocked)
  const [pending, setPending] = useState(false)
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(t)
  }, [])
  const list = useMemo(() => requests, [requests])
  const toggle = (id: string, on: boolean) => setSelected((c) => { const n = new Set(c); if (on) n.add(id); else n.delete(id); return n })

  const talk = () => {
    if (selected.size === 0) return toast.info('Elige el equipo con el que quieres hablar.')
    if (selected.size > 1) return toast.info('Solo puedes hablar con un equipo a la vez.')
    const id = [...selected][0]!
    onReject([id])
    onTalk(id)
    onClose()
  }
  const reject = () => {
    if (selected.size === 0) return toast.info('Elige al menos un equipo para rechazar.')
    onReject([...selected])
    setSelected(new Set())
  }
  const changeBlock = async (on: boolean) => {
    if (pending) return
    setBlock(on)
    setPending(true)
    try {
      const r = await blockIntercomRequests(on)
      if (r?.result !== 0) throw new Error('rechazado')
      toast.success(on ? 'Ya no se mostrará esta ventana.' : 'La ventana de solicitudes se volverá a mostrar.')
    } catch {
      setBlock(!on)
      toast.error('No se pudo guardar la preferencia.')
    } finally {
      setPending(false)
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title="Solicitudes de conversación"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cerrar</Button>
          <Button variant="secondary" onClick={reject} disabled={list.length === 0}>Rechazar</Button>
          <Button onClick={talk} disabled={list.length === 0}>Hablar</Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        {list.length === 0 ? (
          <EmptyState icon={<BellRing className="h-8 w-8" />} title="Sin solicitudes" description="Cuando un equipo pida hablar, aparece aquí." />
        ) : (
          <ul>
            {list.map((r) => {
              const left = secondsLeft(r, now)
              return (
                <li key={r.id} className="flex items-center gap-2 border-b border-line py-1 text-sm">
                  <Checkbox label={`${r.plate} (${r.devIdno})`} checked={selected.has(r.id)} onChange={(e) => toggle(r.id, e.target.checked)} />
                  <span className="ml-auto text-right text-muted">
                    {r.count > 1 ? `${r.count} veces · ` : ''}{formatDateTime(r.time)}
                    <span className="block">{left > 0 ? `Quedan ${left} s` : 'Sin atender'}</span>
                  </span>
                </li>
              )
            })}
          </ul>
        )}
        <Checkbox label="No mostrar esta ventana al recibir solicitudes" checked={block} disabled={pending} onChange={(e) => void changeBlock(e.target.checked)} />
      </div>
    </Dialog>
  )
}
