import { normalize } from '../../shared/lib/normalize'
import { GROUP_TITLES } from './catalog'
import type { ScreenDef } from './engine/types'

const groupTitle = new Map(GROUP_TITLES)

function labelsOf(s: ScreenDef): string[] {
  if (s.kind === 'settings') return s.sections.flatMap((x) => [x.title, ...x.fields.map((f) => f.label)])
  if (s.kind === 'list') return [s.list.noun, ...s.list.columns.map((c) => c.header), ...(s.list.form ?? []).map((f) => f.label)]
  return []
}

/** Texto indexable de una pantalla: título, descripción, palabras clave, grupo y etiquetas de sus ajustes. */
export function searchText(s: ScreenDef): string {
  return normalize([s.title, s.description ?? '', ...(s.keywords ?? []), groupTitle.get(s.group) ?? '', ...labelsOf(s)].join(' '))
}

export function filterScreens(all: ScreenDef[], query: string): ScreenDef[] {
  const words = normalize(query).split(/\s+/).filter(Boolean)
  if (words.length === 0) return all
  return all.filter((s) => {
    const t = searchText(s)
    return words.every((w) => t.includes(w))
  })
}
