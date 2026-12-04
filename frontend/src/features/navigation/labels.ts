import type { MenuNode } from '../../shared/api/types'
import { LABELS } from './labels.dict'

/** Etiqueta en español: el servidor manda una clave de idioma (`lang`) o solo `name`. */
export function labelOf(node: Pick<MenuNode, 'name' | 'lang'>): string {
  return LABELS[node.lang || node.name] ?? LABELS[node.name] ?? node.name
}
