/** Minúsculas y sin acentos, para búsquedas tolerantes. */
export function normalize(s: string): string {
  return s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim()
}
