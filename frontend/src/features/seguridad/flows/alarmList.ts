import type { Row } from '../api'
import { str } from '../rules'
import { toDate } from '../../../shared/lib/datetime'

/** Elemento `LIST` de los comandos del gateway (manejo `2/124`, procesar reporte). Sin hora válida la alarma se descarta. */
export interface GwAlarm {
  Guid: string
  DevIDNO: string
  InfoID: string
  ArmType: string
  ArmDesc: string
  AccountID: string
  Time: number
}

export function toGwAlarms(rows: Row[], accountId: string): GwAlarm[] {
  const out: GwAlarm[] = []
  for (const r of rows) {
    const t = toDate(r.bTimeStr)
    const time = t ? t.getTime() / 1000 : Number(r.endtime)
    if (!time || !Number.isFinite(time)) continue
    out.push({
      Guid: str(r, 'guid') || str(r, 'id'),
      DevIDNO: str(r, 'devIdno'),
      InfoID: str(r, 'recId'),
      ArmType: str(r, 'armType'),
      ArmDesc: str(r, 'armDesc'),
      AccountID: accountId,
      Time: time,
    })
  }
  return out
}

/** Código del adjunto que se pide al equipo: lo que sigue a «=» en `armDesc` (si hay varios, el primero). */
export function attachmentCode(armDesc: string): string {
  let code = armDesc
  if (code.split(',').length > 1) code = code.split(',')[0] as string
  if (code.split('=').length > 1) code = code.split('=')[1] as string
  return code
}

const UPLOADABLE = /^((SB|CB|HB|YB|JB|CB21|SB809|CB809|HB809|YB809|JB809|CB21809)AC=).*/i

export function canRequestAttachment(r: Row): boolean {
  return Number.parseInt(str(r, 'imgInfo'), 10) > 0 && !!str(r, 'guid') && !!str(r, 'devIdno') && UPLOADABLE.test(str(r, 'armDesc'))
}
