import type { ReactNode } from 'react'
import { Button } from '../../../shared/ui/Button'
import { Dialog } from '../../../shared/ui/Dialog'

export interface ConfirmDialogProps {
  open: boolean
  title: string
  /** Nombra el objeto afectado. */
  children: ReactNode
  confirmLabel: string
  cancelLabel?: string
  danger?: boolean
  /** true mientras se envía: anti doble envío. */
  busy?: boolean
  onConfirm: () => void
  onClose: () => void
}

export function ConfirmDialog({ open, title, children, confirmLabel, cancelLabel = 'Volver', danger = true, busy = false, onConfirm, onClose }: ConfirmDialogProps) {
  return (
    <Dialog
      open={open}
      onClose={busy ? () => {} : onClose}
      title={title}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>{cancelLabel}</Button>
          <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm} loading={busy}>{confirmLabel}</Button>
        </>
      }
    >
      <div className="text-sm">{children}</div>
    </Dialog>
  )
}
