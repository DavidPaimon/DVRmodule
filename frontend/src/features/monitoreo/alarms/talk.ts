import type { Notice } from './types'
import { cmsPost } from '../../../shared/api/cmsPost'

/**
 * Solicitudes de conversación (intercom) de los terminales (`talkRequestDialog.js` del espejo autenticado).
 * La lista sale del flujo de alarmas (tipo 127); el aviso espera 10 s y pasa a «sin atender».
 */
export const TALK_TIMEOUT_S = 10

/** Casilla «No mostrar ventana de solicitudes»: `POST StandardServerAction_toBlockIntercomRequests` con `dataValue` 1 o 0. */
export const blockIntercomRequests = (block: boolean) => cmsPost<{ result?: number }>('StandardServerAction_toBlockIntercomRequests', { dataValue: block ? 1 : 0 })

export interface TalkRequest {
  id: string
  devIdno: string
  plate: string
  /** Veces que ese equipo ha pedido hablar mientras la solicitud sigue abierta. */
  count: number
  /** Hora GPS de la solicitud (`Gps.gt`). */
  time: string
  /** ms epoch del primer aviso (para la cuenta atrás). */
  since: number
}

/** Segundos que le quedan a la solicitud; 0 = sin atender (pasó el tiempo). */
export const secondsLeft = (r: Pick<TalkRequest, 'since'>, now: number): number => Math.max(0, TALK_TIMEOUT_S - Math.floor((now - r.since) / 1000))

/** Agrupa los avisos de tipo «talk» por equipo: una fila por equipo con el número de solicitudes. */
export function toTalkRequests(notices: readonly Notice[], nowMs: number = Date.now()): TalkRequest[] {
  const by = new Map<string, TalkRequest>()
  for (const n of notices) {
    if (n.kind !== 'talk') continue
    const prev = by.get(n.devIdno)
    if (prev) prev.count += 1
    else by.set(n.devIdno, { id: n.devIdno, devIdno: n.devIdno, plate: n.plate, count: 1, time: n.alarm.gps.time ?? n.time, since: nowMs })
  }
  return [...by.values()]
}

