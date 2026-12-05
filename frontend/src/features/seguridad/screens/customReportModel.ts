export type Period = 0 | 1 | 2

/** Rango que consulta el calendario del CMS: mes (diario) o año (semanal y mensual). */
export function taskRange(type: Period, anchor: string): { beginTime: string; endTime: string } {
  if (type === 0) return { beginTime: `${anchor}-01`, endTime: `${anchor}-31` }
  if (type === 1) return { beginTime: `${anchor}-01`, endTime: `${anchor}-54` }
  return { beginTime: `${anchor}-01`, endTime: `${anchor}-12` }
}

/** `<input type=week>` da `2026-W49`; el CMS espera `2026-49`. */
export const cmsDate = (v: string): string => v.replace('-W', '-')

