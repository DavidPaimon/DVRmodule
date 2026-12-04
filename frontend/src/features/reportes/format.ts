import { formatEpoch, formatServerText } from '../../shared/lib/serverTime'

const PLATE_COLORS: Record<number, string> = { 0: 'Sin color', 1: 'Azul', 2: 'Amarillo', 3: 'Negro', 4: 'Blanco', 5: 'Verde', 9: 'Otro' }

const TIME_KEY = /(time|date|tm|fecha)(str)?$|^(bTimeStr|eTimeStr)$/i
const DATE_ONLY_KEY = /^(date|dateStr|gpsDate|gpsDateStr|preDate|dt)$/i
const MILEAGE_KEY = /^(liCheng|licheng|startLiCheng|endLiCheng|lichengLong|trackDisconLiCheng|trackGPSLiCheng|gpsDriftLicheng|nonLicheng|realGPSLiCheng)$/i
const COORD_KEY = /(jingdu|weidu|lng|lat)$/i

/** Texto de una celda: fechas en hora local, kilometraje en km, color de placa en palabras. */
export function formatCell(key: string, value: unknown): string {
  if (value === null || value === undefined || value === '') return '—'
  if (typeof value === 'boolean') return value ? 'Sí' : 'No'
  if (key === 'plateType' || key === 'plateColor') {
    const n = Number(value)
    return PLATE_COLORS[n] ?? String(value)
  }
  if (typeof value === 'number') {
    if (TIME_KEY.test(key) && value > 946_684_800_000) return formatEpoch(value, !DATE_ONLY_KEY.test(key))
    if (MILEAGE_KEY.test(key)) return (value / 1000).toLocaleString('es', { maximumFractionDigits: 1 })
    if (COORD_KEY.test(key) && Math.abs(value) > 1000) return (value / 1_000_000).toFixed(5)
    return Number.isInteger(value) ? value.toLocaleString('es') : value.toLocaleString('es', { maximumFractionDigits: 2 })
  }
  if (typeof value === 'string') return TIME_KEY.test(key) || /^\d{4}-\d{2}-\d{2}/.test(value) ? formatServerText(value) : value
  if (Array.isArray(value)) return value.map((v) => formatCell(key, v)).join(', ')
  return '—'
}

/** Claves que no aportan al usuario cuando el reporte no declara columnas. */
const HIDDEN_KEY = /^(id|.*Id|.*ID|guid|vid|did|pid|index|indexs|key|.*Json|.*Flag)$/

/** Etiqueta legible para una clave sin traducción: separa camelCase y guiones bajos. */
export function humanizeKey(key: string): string {
  const words = key
    .replace(/_+/g, ' ')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .trim()
    .toLowerCase()
  return words ? words[0]!.toUpperCase() + words.slice(1) : key
}

export function inferColumns(rows: Array<Record<string, unknown>>): Array<{ key: string; label: string }> {
  const first = rows[0]
  if (!first) return []
  return Object.keys(first)
    .filter((k) => !HIDDEN_KEY.test(k) && typeof first[k] !== 'object')
    .slice(0, 24)
    .map((k) => ({ key: k, label: humanizeKey(k) }))
}
