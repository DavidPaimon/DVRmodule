import { cmsPost } from '../../../shared/api/cmsPost'
import { CATALOG_ROWS, CLASS_LABELS } from './catalog/catalog.generated'

/**
 * Bloqueo de alarmas por tipo (`alarmShield.js`) y por vehículo (`openVehicleAlarmShield.js`) del espejo autenticado.
 * `type`: 1 = bloqueo de alarmas, 2 = alarmas que abren ventana, 99 = captura por vinculación.
 */
export type ShieldKind = 1 | 2 | 99

/** `POST StandardPositionAction_saveAlarmShield?type=<type>` con `armString` = tipos marcados separados por coma. */
export const saveAlarmShield = (type: ShieldKind, types: number[]) =>
  cmsPost<{ result?: number }>('StandardPositionAction_saveAlarmShield', { type, armString: [...types].sort((a, b) => a - b).join(',') })

/** Vehículos silenciados: el CMS envía solo lo que cambió (`addList` y `delList`, ids de vehículo). */
export function diffVehicleShield(before: readonly number[], after: readonly number[]): { addList: number[]; delList: number[] } {
  const b = new Set(before)
  const a = new Set(after)
  return { addList: after.filter((i) => !b.has(i)), delList: before.filter((i) => !a.has(i)) }
}
export const mergeVehicleShield = (accountId: number, before: readonly number[], after: readonly number[]) => {
  const { addList, delList } = diffVehicleShield(before, after)
  return cmsPost<{ result?: number }>('StandardVehicleAlarmShieldAction_mergeVehicleAlarmShield', { accountId, addList: addList.join(','), delList: delList.join(',') })
}

export interface ShieldGroup {
  cls: string
  label: string
  types: Array<{ type: number; text: string }>
}

/** Tipos del catálogo agrupados por clase, para el diálogo de bloqueo. */
export function shieldGroups(): ShieldGroup[] {
  const by = new Map<string, Map<number, string>>()
  for (const [start, , cls, text] of CATALOG_ROWS) {
    const m = by.get(cls) ?? new Map<number, string>()
    if (!m.has(start)) m.set(start, text)
    by.set(cls, m)
  }
  return [...by.entries()]
    .map(([cls, m]) => ({ cls, label: CLASS_LABELS[cls] ?? cls, types: [...m.entries()].map(([type, text]) => ({ type, text })).sort((a, b) => a.type - b.type) }))
    .sort((a, b) => a.label.localeCompare(b.label, 'es'))
}
