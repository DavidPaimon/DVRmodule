import type { Row } from '../api'
import type { ActionId } from '../engine/types'
import { AppealDialog, AuditDialog, SecondAppealDialog, type AppealContext } from './AppealDialogs'
import { EvidenceViewer } from './EvidenceViewer'
import { ProcessReportDialog, RequestAttachmentDialog } from './ExtraDialogs'
import { HandleDialog } from './HandleDialog'
import { IdentResultDialog, TicketDialog, TicketHandleDialog } from './TicketDialogs'
import { str } from '../rules'

export interface ActiveAction {
  id: ActionId
  rows: Row[]
}

interface Props {
  action: ActiveAction
  /** Filtros aplicados en la lista; el CMS los reenvía al guardar una apelación. */
  context?: AppealContext
  onClose: () => void
  onDone: () => void
  onOpen: (a: ActiveAction) => void
}

export function ActionHost({ action, context = {}, onClose, onDone, onOpen }: Props) {
  const row = action.rows[0] as Row
  switch (action.id) {
    case 'handle':
      return <HandleDialog rows={action.rows} onClose={onClose} onDone={onDone} />
    case 'report':
      return <ProcessReportDialog rows={action.rows} onClose={onClose} onDone={onDone} />
    case 'requestAttachment':
      return <RequestAttachmentDialog row={row} onClose={onClose} onDone={onDone} />
    case 'evidence':
      return <EvidenceViewer row={row} onClose={onClose} onHandle={(r) => onOpen({ id: 'handle', rows: [r] })} onTicket={(r) => onOpen({ id: 'ticket', rows: [r] })} />
    case 'appeal':
      return <AppealDialog row={row} ctx={context} onClose={onClose} onDone={onDone} />
    case 'editAppeal':
      return <SecondAppealDialog row={row} onClose={onClose} onDone={onDone} />
    case 'audit':
      return <AuditDialog row={row} onClose={onClose} onDone={onDone} />
    case 'ticket':
      return <TicketDialog rows={action.rows} onClose={onClose} onDone={onDone} />
    case 'ticketEdit':
      return <TicketDialog rows={action.rows} ticketId={str(row, 'id')} onClose={onClose} onDone={onDone} />
    case 'ticketHandle':
      return <TicketHandleDialog row={row} onClose={onClose} onDone={onDone} />
    case 'identResult':
      return <IdentResultDialog row={row} onClose={onClose} onDone={onDone} />
  }
}
