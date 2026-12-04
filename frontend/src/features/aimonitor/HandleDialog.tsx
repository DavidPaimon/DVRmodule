import { useRef, useState } from 'react'
import { Button } from '../../shared/ui/Button'
import { Dialog } from '../../shared/ui/Dialog'
import { toast } from '../../shared/ui/toastStore'
import type { MonitorVehicle } from '../monitoreo/types'
import { alarmName } from './alarmCatalog'
import { saveAlarmHandle } from './api'
import { useSafetyStore } from './store'
import type { SafetyAlarm } from './types'

/** Formas de atender una alarma: valor = bit que espera CMSV6 (suma si se marcan varias; 128 «Otro» si no se marca nada). */
export const HANDLE_WAYS: Array<{ bit: number; label: string }> = [
  { bit: 1, label: 'Notificación por teléfono' },
  { bit: 2, label: 'Estacionamiento sugerido' },
  { bit: 4, label: 'Recordatorio de advertencia' },
  { bit: 8, label: 'Falso positivo' },
  { bit: 16, label: 'Pausa de estacionamiento' },
  { bit: 32, label: 'Estacionamiento forzoso' },
  { bit: 64, label: 'Entrega de voz' },
  { bit: 128, label: 'Otro' },
]
export const MAX_CONTENT = 240

export const waysValue = (bits: number[]): number => (bits.length === 0 ? 128 : bits.reduce((a, b) => a | b, 0))

/** Procesar alarmas: ESCRITURA en el servidor. Confirma nombrando cuántas alarmas y vehículos afecta. */
export function HandleDialog({ alarms, vehicles, onClose }: { alarms: SafetyAlarm[] | null; vehicles: ReadonlyMap<number, MonitorVehicle>; onClose: () => void }) {
  const [bits, setBits] = useState<number[]>([])
  const [content, setContent] = useState('')
  const [busy, setBusy] = useState(false)
  const inFlight = useRef(false)
  const markHandled = useSafetyStore((s) => s.handled)
  const list = alarms ?? []
  const vehicleCount = new Set(list.map((a) => a.vehicleId)).size

  const submit = async () => {
    if (inFlight.current || list.length === 0) return
    inFlight.current = true
    setBusy(true)
    try {
      const way = waysValue(bits)
      await saveAlarmHandle({
        guids: list.map((a) => a.guid), way, content: content.trim(), types: list.map((a) => a.kind), devIdnos: [...new Set(list.map((a) => a.devIdno))],
        startMs: Math.min(...list.map((a) => a.startAt ?? Date.now())),
      })
      markHandled(list.map((a) => a.guid), way, content.trim())
      toast.success(`${list.length === 1 ? 'La alarma quedó procesada' : `${list.length} alarmas quedaron procesadas`}.`)
      setBits([]); setContent('')
      onClose()
    } catch (e) {
      toast.error(`No se pudo procesar: ${e instanceof Error ? e.message : 'error desconocido'}`)
    } finally {
      inFlight.current = false
      setBusy(false)
    }
  }

  return (
    <Dialog
      open={!!alarms}
      onClose={() => !busy && onClose()}
      title={list.length === 1 ? 'Procesar alarma' : 'Procesar alarmas'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>Cancelar</Button>
          <Button loading={busy} onClick={() => void submit()}>{list.length === 1 ? 'Marcar como procesada' : `Marcar ${list.length} como procesadas`}</Button>
        </>
      }
    >
      <p className="mb-3 text-sm">
        Se marcarán {list.length === 1 ? `una alarma (${alarmName(list[0]!.kind, list[0]!.desc)})` : `${list.length} alarmas`} de {vehicleCount === 1 ? `${vehicles.get(list[0]!.vehicleId)?.plate ?? 'un vehículo'}` : `${vehicleCount} vehículos`} como procesadas en el servidor.
      </p>
      <fieldset className="mb-3">
        <legend className="mb-1 text-sm font-medium">Qué se hizo</legend>
        <div className="grid sm:grid-cols-2">
          {HANDLE_WAYS.map((w) => (
            <label key={w.bit} className="flex min-h-touch items-center gap-2 text-sm">
              <input type="checkbox" className="h-5 w-5 accent-[rgb(var(--accent))]" checked={bits.includes(w.bit)} onChange={(e) => setBits(e.target.checked ? [...bits, w.bit] : bits.filter((b) => b !== w.bit))} />
              {w.label}
            </label>
          ))}
        </div>
        <p className="text-xs text-muted">Si no marcas nada se registra como «Otro».</p>
      </fieldset>
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        Comentario ({content.length}/{MAX_CONTENT})
        <textarea className="min-h-24 rounded border border-line bg-surface p-3 text-base font-normal" maxLength={MAX_CONTENT} value={content} onChange={(e) => setContent(e.target.value)} />
      </label>
    </Dialog>
  )
}
