import { useState } from 'react'
import { Button } from '../../shared/ui'

interface Props {
  label: string
  question: string
  confirmLabel: string
  disabled?: boolean
  busy?: boolean
  danger?: boolean
  onConfirm: () => void
}

/** Botón con confirmación en línea que nombra el objeto afectado y cuántos equipos o registros alcanza. */
export function ConfirmAction({ label, question, confirmLabel, disabled = false, busy = false, danger = true, onConfirm }: Props) {
  const [asking, setAsking] = useState(false)
  if (!asking) {
    return (
      <Button variant={danger ? 'secondary' : 'primary'} disabled={disabled} onClick={() => setAsking(true)}>
        {label}
      </Button>
    )
  }
  return (
    <div role="alert" className="flex flex-col gap-2 rounded border border-line p-3 text-sm">
      <p>{question}</p>
      <div className="flex gap-2">
        <Button
          variant={danger ? 'danger' : 'primary'}
          loading={busy}
          onClick={() => {
            setAsking(false)
            onConfirm()
          }}
        >
          {confirmLabel}
        </Button>
        <Button variant="secondary" onClick={() => setAsking(false)}>
          Cancelar
        </Button>
      </div>
    </div>
  )
}
