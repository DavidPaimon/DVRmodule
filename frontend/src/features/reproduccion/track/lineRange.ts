/** Tramo «desde aquí / hasta aquí» (trackplay.js: startLinePoint / endLinePoint). Índices base 0. */
export interface LineRange { start: number | null; end: number | null }
export const EMPTY_RANGE: LineRange = { start: null, end: null }

/** Opciones que ofrece el menú para el punto `i` de `total` (primer punto: solo inicio; último: solo fin). */
export function lineOptions(r: LineRange, i: number, total: number): { start: boolean; end: boolean } {
  if (total < 2) return { start: false, end: false }
  if (i === 0) return { start: true, end: false }
  if (i === total - 1) return { start: false, end: true }
  let start = true
  let end = true
  if (r.start !== null && r.end !== null) {
    if (i < r.start) end = false
    else if (i > r.end) start = false
  } else if (r.start !== null && i < r.start) end = false
  else if (r.end !== null && i > r.end) start = false
  return { start, end }
}

/** Marca el punto; si coincide con el otro extremo lo libera. */
export function markPoint(r: LineRange, kind: 'start' | 'end', i: number): LineRange {
  if (kind === 'start') return { start: i, end: r.end === i ? null : r.end }
  return { start: r.start === i ? null : r.start, end: i }
}

/** Mensaje de error si el tramo está completo pero invertido o vacío. */
export function rangeError(r: LineRange): string | null {
  if (r.start !== null && r.end !== null && r.start >= r.end) return 'El punto de inicio debe ser anterior al punto final.'
  return null
}
