import type { Row } from '../api'
import { appealBlockReason, canAppeal, canAudit, canEditAppeal, canHandle, canTicket, isFalsePositive, num } from '../rules'
import type { ActionId } from './types'

interface Meta {
  label: string
  enabled: (r: Row) => boolean
  /** Por qué no está disponible (solo cuando no lo está). */
  why: (r: Row) => string
}

export const ACTION_META: Record<ActionId, Meta> = {
  evidence: { label: 'Ver evidencia', enabled: () => true, why: () => '' },
  handle: {
    label: 'Manejar alarma',
    enabled: canHandle,
    why: (r) => (num(r, 'approvalStatus') && num(r, 'approvalStatus') !== 3 ? 'tiene una apelación en curso' : 'ya fue procesada'),
  },
  appeal: { label: 'Apelar', enabled: (r) => canAppeal(r), why: (r) => (appealBlockReason(r) ?? '').toLowerCase() },
  audit: { label: 'Revisar apelación', enabled: canAudit, why: () => 'solo se revisan apelaciones pendientes o vencidas' },
  editAppeal: { label: 'Corregir apelación', enabled: canEditAppeal, why: () => 'solo se corrigen apelaciones devueltas' },
  ticket: { label: 'Generar ticket', enabled: canTicket, why: (r) => (isFalsePositive(r) ? 'los falsos positivos no generan ticket' : 'ya tiene ticket') },
  ticketHandle: { label: 'Manejar ticket', enabled: (r) => num(r, 'handle') !== 1, why: () => 'ya está resuelto' },
  identResult: { label: 'Marcar resultado', enabled: () => true, why: () => '' },
}
