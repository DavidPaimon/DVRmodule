import { normalize } from '../../shared/lib/normalize'
import type { MenuLeaf, Section } from './menuMap'

export function searchLeaves(sections: Section[], query: string, limit = 50): MenuLeaf[] {
  const terms = normalize(query).split(/\s+/).filter(Boolean)
  if (terms.length === 0) return []
  const out: MenuLeaf[] = []
  for (const s of sections) {
    for (const leaf of s.leaves) {
      const hay = normalize([leaf.label, ...leaf.path, s.label].join(' '))
      if (terms.every((t) => hay.includes(t))) {
        out.push(leaf)
        if (out.length >= limit) return out
      }
    }
  }
  return out
}
