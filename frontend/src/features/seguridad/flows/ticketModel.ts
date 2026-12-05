import type { Row } from '../api'
import { alarmLabel } from '../alarmTypes'
import { str } from '../rules'
import { toDate, toServerString } from '../../../shared/lib/datetime'

export const PUNISHMENTS = [
  { value: '1', label: 'Conversación y amonestación' },
  { value: '2', label: 'Capacitación' },
  { value: '3', label: 'Multa' },
  { value: '4', label: 'Suspensión' },
  { value: '5', label: 'Baja del servicio' },
  { value: '6', label: 'Otro' },
]
export const punishmentLabel = (v: unknown): string => PUNISHMENTS.find((p) => p.value === String(v))?.label ?? ''
export const MAX_CONTENT = 50

export interface TicketItem {
  guid: string
  armTypeStr: string
  armType: string
  armTimeStart: string
  armTimeEnd: string
  speed: string
  tickteId: string
  vehiId: string
  startAddress: string
  endAddress: string
  handleType: string
  hangleContent: string
  /** Solo para mostrar. */
  label: string
}

const text = (v: unknown) => (toDate(v) ? toServerString(toDate(v) as Date) : str({ v }, 'v'))

/** Alarma de la lista → fila del ticket (campos que arma `doTicketHandle`). */
export function fromAlarm(r: Row): TicketItem {
  return {
    guid: str(r, 'guid'),
    armTypeStr: str(r, 'armTypeStr'),
    armType: str(r, 'armType'),
    armTimeStart: str(r, 'bTimeStr'),
    armTimeEnd: str(r, 'eTimeStr'),
    speed: str(r, 'startSpeed'),
    tickteId: '',
    vehiId: str(r, 'vehiId'),
    startAddress: `${str(r, 'startJingDu')},${str(r, 'startWeiDu')}`,
    endAddress: `${str(r, 'endJingDu')},${str(r, 'endWeiDu')}`,
    handleType: '1',
    hangleContent: '',
    label: `${str(r, 'vehiIdno')} · ${alarmLabel(r.armType)}`,
  }
}

/** Alarma de un ticket existente (`loadTickeRelationPage`) → fila editable. */
export function fromRelation(r: Row, ticketId: string): TicketItem {
  return {
    guid: str(r, 'guid'),
    armTypeStr: str(r, 'armTypeStr'),
    armType: str(r, 'armType'),
    armTimeStart: text(r.armTimeStart),
    armTimeEnd: text(r.armTimeEnd),
    speed: str(r, 'speed'),
    tickteId: str(r, 'tickteId') || ticketId,
    vehiId: str(r, 'vehiId'),
    startAddress: str(r, 'startAddress'),
    endAddress: str(r, 'endAddress'),
    handleType: str(r, 'handleType') || '1',
    hangleContent: str(r, 'hangleContent'),
    label: alarmLabel(r.armType),
  }
}

/** Cuerpo de `generateTicket`: una fila por alarma con las claves de la tabla del CMS. */
export function ticketBody(items: TicketItem[]) {
  return {
    ticketRelation: items.map((i) => ({
      guid: i.guid,
      armTypeStr: i.armTypeStr,
      armType: i.armType,
      armTimeStart: i.armTimeStart,
      handleType: i.handleType,
      hangleContent: i.hangleContent,
      armTimeEnd: i.armTimeEnd,
      id: '',
      speed: i.speed,
      tickteId: i.tickteId,
      vehiId: i.vehiId,
      startAddress: i.startAddress,
      endAddress: i.endAddress,
    })),
  }
}

