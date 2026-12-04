import { cms } from '../../../shared/api/cms'
import type { Fleet, StatusMap } from '../types'
import { normalizeFleet, normalizeStatuses } from './normalize'

/** Sistema de coordenadas pedido al CMS: 10 = OSM (WGS84, sin corrección). */
export const TO_MAP = 10

/** La lista completa pesa ~1,7 MB con 900 vehículos: timeout generoso. */
export async function fetchFleet(signal?: AbortSignal): Promise<Fleet> {
  const raw = await cms<unknown>('StandardLoginAction_getUserVehicleExForIndex', { toMap: TO_MAP }, { timeoutMs: 60_000, signal })
  return normalizeFleet(raw)
}

const idsParam = (devIdnos: string[] | '*') => JSON.stringify({ devIdnos: devIdnos === '*' ? '*' : devIdnos.join(',') })

/** `statusEx`: estado de todos los dispositivos (`*`) o de una lista corta. */
export async function fetchStatuses(devIdnos: string[] | '*' = '*', signal?: AbortSignal): Promise<StatusMap> {
  const raw = await cms<unknown>(
    'StandardPositionAction_statusEx',
    { toMap: TO_MAP, loadAll: devIdnos === '*' ? 1 : undefined, json: idsParam(devIdnos) },
    { timeoutMs: 30_000, signal },
  )
  return normalizeStatuses(raw)
}

/** `refreshGpsStatus`: solo campos GPS; se usa cada 60 s y al seleccionar un vehículo. */
export async function fetchGpsStatuses(devIdnos: string[] | '*' = '*', signal?: AbortSignal): Promise<StatusMap> {
  const raw = await cms<unknown>(
    'StandardPositionAction_refreshGpsStatus',
    { convert: 1, toMap: TO_MAP, json: idsParam(devIdnos) },
    { timeoutMs: 30_000, signal },
  )
  return normalizeStatuses(raw)
}
