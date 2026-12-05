import { Button, Dialog } from '../../shared/ui'

interface Props {
  open: boolean
  title: string
  text: string
  confirmLabel: string
  keepLabel: string
  busy: boolean
  danger?: boolean
  onConfirm: () => void
  onClose: () => void
}

/** Diálogo de confirmación: el texto nombra el objeto afectado; el botón principal repite la acción. */
export function ConfirmDialog({ open, title, text, confirmLabel, keepLabel, busy, danger = true, onConfirm, onClose }: Props) {
  return (
    <Dialog
      open={open}
      onClose={() => !busy && onClose()}
      title={title}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            {keepLabel}
          </Button>
          <Button variant={danger ? 'danger' : 'primary'} loading={busy} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p className="text-sm">{text}</p>
    </Dialog>
  )
}
