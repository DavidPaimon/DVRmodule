import type { Row } from '../api'
import type { ActionId } from '../engine/types'
import { AppealDialog, AuditDialog } from './AppealDialogs'
import { EvidenceViewer } from './EvidenceViewer'
import { HandleDialog } from './HandleDialog'
import { IdentResultDialog, TicketDialog, TicketHandleDialog } from './TicketDialogs'

export interface ActiveAction {
  id: ActionId
  rows: Row[]
}

interface Props {
  action: ActiveAction
  onClose: () => void
  onDone: () => void
  onOpen: (a: ActiveAction) => void
}

export function ActionHost({ action, onClose, onDone, onOpen }: Props) {
  const row = action.rows[0] as Row
  switch (action.id) {
    case 'handle':
      return <HandleDialog rows={action.rows} onClose={onClose} onDone={onDone} />
    case 'evidence':
      return <EvidenceViewer row={row} onClose={onClose} onHandle={(r) => onOpen({ id: 'handle', rows: [r] })} onTicket={(r) => onOpen({ id: 'ticket', rows: [r] })} />
    case 'appeal':
      return <AppealDialog row={row} onClose={onClose} onDone={onDone} />
    case 'editAppeal':
      return <AppealDialog row={row} edit onClose={onClose} onDone={onDone} />
    case 'audit':
      return <AuditDialog row={row} onClose={onClose} onDone={onDone} />
    case 'ticket':
      return <TicketDialog rows={action.rows} onClose={onClose} onDone={onDone} />
    case 'ticketHandle':
      return <TicketHandleDialog row={row} onClose={onClose} onDone={onDone} />
    case 'identResult':
      return <IdentResultDialog row={row} onClose={onClose} onDone={onDone} />
  }
}
