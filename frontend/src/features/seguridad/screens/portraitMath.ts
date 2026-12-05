import type { Row } from '../api'
import { num, str } from '../rules'

export const DIMENSIONS: Array<{ key: string; label: string }> = [
  { key: 'vigilanceScore', label: 'Vigilancia' },
  { key: 'awarenessScore', label: 'Conciencia' },
  { key: 'stationarityScore', label: 'Estabilidad' },
  { key: 'concentrationScore', label: 'Concentración' },
  { key: 'maneuverabilityScore', label: 'Maniobrabilidad' },
]

/** Estrellas 1-5 a partir del puntaje: 100 → 5; si no, max(1, floor((p-40)/10)) topado en 5. */
export function starLevel(score: number): number {
  if (score >= 100) return 5
  return Math.min(5, Math.max(1, Math.floor((score - 40) / 10)))
}

/** Variación porcentual contra el periodo anterior; sin periodo previo no hay dato. */
export function changePct(current: number, prev: number | undefined): number | undefined {
  if (prev === undefined || prev === 0) return undefined
  return ((current - prev) / prev) * 100
}

/** Alarmas por cada 100 km (0 si no hay distancia). */
export function per100km(count: number, km: number): number {
  return km > 0 ? (100 * count) / km : 0
}

export function dimensionData(summary: Row): Array<{ dimension: string; value: number }> {
  return DIMENSIONS.map((d) => ({ dimension: d.label, value: num(summary, d.key) ?? 0 }))
}

export function periodError(rp: string, begin: string, end: string): string | undefined {
  if (!begin || !end) return 'Elige las fechas del periodo.'
  if (begin > end) return 'La fecha de inicio debe ser anterior a la de fin.'
  if (rp === '0') {
    const days = (new Date(end).getTime() - new Date(begin).getTime()) / 86_400_000
    if (days > 31) return 'El informe diario admite hasta 31 días.'
  }
  return undefined
}

/** Primer arreglo de objetos dentro de una respuesta de informe (la forma exacta varía por informe). */
export function pickRows(infos: unknown): Row[] {
  if (Array.isArray(infos)) return infos.filter((x): x is Row => !!x && typeof x === 'object')
  if (infos && typeof infos === 'object') {
    for (const v of Object.values(infos as Record<string, unknown>)) {
      if (Array.isArray(v) && v.length > 0 && typeof v[0] === 'object') return v as Row[]
    }
  }
  return []
}

/** Errores de validación por fila: la deducción no puede superar el peso de su dimensión. */
export function gradeErrors(rows: Row[], edits: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {}
  for (const r of rows) {
    const id = str(r, 'id')
    const raw = edits[id]
    if (raw === undefined) continue
    const v = Number(raw)
    if (raw.trim() === '' || !Number.isFinite(v) || v < 0) out[id] = 'Escribe un número igual o mayor que 0.'
    else if (v > (num(r, 'weights') ?? 0)) out[id] = `No puede superar el peso de la dimensión (${num(r, 'weights')}).`
  }
  return out
}
