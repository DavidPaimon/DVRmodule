import { useEffect, useRef, useState, type ReactNode } from 'react'
import { AlertCircle, CheckCircle2 } from 'lucide-react'
import { Button } from '../../../../shared/ui/Button'
import { Dialog } from '../../../../shared/ui/Dialog'
import { toast } from '../../../../shared/ui/toastStore'
import { errorMessage, type DeviceResult } from '../api/commandResult'

export interface ConfirmCommandProps {
  open: boolean
  onClose: () => void
  title: string
  vehicleName: string
  /** Qué hará el comando, en una frase. */
  effect: ReactNode
  /** Equipos que recibirán el comando. */
  devices: string[]
  danger?: boolean
  confirmLabel: string
  /** Texto del aviso de éxito cuando todo sale bien. */
  successMessage: string
  run: () => Promise<DeviceResult[]>
  /** Cierra el diálogo solo si todos los equipos respondieron bien. */
  closeOnSuccess?: boolean
  onDone?: (results: DeviceResult[]) => void
}

/**
 * Confirmación obligatoria de todo comando o escritura: nombra el vehículo y el efecto, cuenta los equipos,
 * impide el doble envío (una sola ejecución en curso) y muestra el resultado por equipo.
 */
export function ConfirmCommand({ open, onClose, title, vehicleName, effect, devices, danger, confirmLabel, successMessage, run, closeOnSuccess, onDone }: ConfirmCommandProps) {
  const busy = useRef(false)
  const [pending, setPending] = useState(false)
  const [results, setResults] = useState<DeviceResult[] | null>(null)

  useEffect(() => {
    if (open) {
      setResults(null)
      setPending(false)
      busy.current = false
    }
  }, [open])

  const confirm = async () => {
    if (busy.current) return
    busy.current = true
    setPending(true)
    let res: DeviceResult[]
    try {
      res = await run()
    } catch (e) {
      res = devices.map((d) => ({ devIdno: d, ok: false, message: errorMessage(e) }))
    } finally {
      busy.current = false
      setPending(false)
    }
    setResults(res)
    const allOk = res.every((r) => r.ok)
    if (allOk) toast.success(successMessage)
    else toast.error(res.length > 1 ? `Falló en ${res.filter((r) => !r.ok).length} de ${res.length} equipos.` : (res[0]?.message ?? 'No se pudo completar.'))
    onDone?.(res)
    if (allOk && closeOnSuccess) onClose()
  }

  const guardedClose = () => {
    if (!pending) onClose()
  }

  return (
    <Dialog
      open={open}
      onClose={guardedClose}
      title={title}
      footer={
        results ? (
          <Button onClick={onClose}>Cerrar</Button>
        ) : (
          <>
            <Button variant="secondary" onClick={guardedClose} disabled={pending}>
              Cancelar
            </Button>
            <Button variant={danger ? 'danger' : 'primary'} loading={pending} onClick={confirm}>
              {pending ? 'Enviando…' : confirmLabel}
            </Button>
          </>
        )
      }
    >
      <dl className="grid grid-cols-[6rem_1fr] gap-x-3 gap-y-2 text-sm">
        <dt className="text-muted">Vehículo</dt>
        <dd className="break-words font-medium">{vehicleName}</dd>
        <dt className="text-muted">Efecto</dt>
        <dd>{effect}</dd>
        <dt className="text-muted">Equipos</dt>
        <dd>
          {devices.length === 1 ? '1 equipo' : `${devices.length} equipos`} ({devices.join(', ') || 'ninguno'})
        </dd>
      </dl>
      {!results && <p className="mt-3 text-sm text-muted">Se enviará de inmediato al equipo real. Revisa los datos antes de continuar.</p>}
      {pending && <p role="status" className="mt-3 text-sm">Esperando respuesta del equipo… puede tardar hasta un minuto.</p>}
      {results && (
        <ul aria-label="Resultado por equipo" className="mt-3 flex flex-col gap-2">
          {results.map((r) => (
            <li key={r.devIdno} className="flex items-start gap-2 text-sm">
              {r.ok ? <CheckCircle2 aria-hidden className="mt-0.5 h-4 w-4 shrink-0" /> : <AlertCircle aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-danger" />}
              <span>
                <span className="font-medium">{r.devIdno}</span>: {r.ok ? 'Correcto. ' : 'Falló. '}
                {r.message}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  )
}
