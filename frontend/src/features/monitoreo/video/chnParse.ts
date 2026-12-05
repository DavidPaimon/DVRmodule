/**
 * Remapeo de canales de vehículos con dos equipos de video (`chnParse|` en la nota/remark del vehículo, página 2162 del
 * CMS; `location_ztree.js` y `monitorTreeMenu_ztree.js` del espejo autenticado).
 *
 * Formato: `chnParse|<canal lógico>=<devIdno>:<canal físico>;...` (canal lógico desde 1, canal físico desde 0).
 * Ejemplo: `chnParse|4=10006:0;5=10006:1` → la ventana del canal 4 muestra el canal 0 del equipo 10006, la del 5 el canal 1.
 */
export interface ChnTarget {
  devIdno: string
  /** Canal físico del equipo (desde 0). */
  chn: number
}

const PREFIX = 'chnParse|'

/** Mapa índice lógico (desde 0) → equipo y canal reales. Tolerante: lo malformado se ignora, nunca lanza. */
export function parseChnMap(remark: string | null | undefined): Map<number, ChnTarget> {
  const out = new Map<number, ChnTarget>()
  if (typeof remark !== 'string' || !remark.startsWith(PREFIX)) return out
  for (const part of remark.slice(PREFIX.length).split(';')) {
    const [logical, target] = part.split('=')
    const [devIdno, chn] = (target ?? '').split(':')
    const l = Number(logical)
    const c = Number(chn)
    if (!devIdno?.trim() || !Number.isInteger(l) || l < 1 || !Number.isInteger(c) || c < 0) continue
    out.set(l - 1, { devIdno: devIdno.trim(), chn: c })
  }
  return out
}

/** Equipo y canal que debe abrir la ventana del canal lógico `index`. */
export function resolveChannel(map: ReadonlyMap<number, ChnTarget>, defaultDev: string, index: number): ChnTarget {
  return map.get(index) ?? { devIdno: defaultDev, chn: index }
}
