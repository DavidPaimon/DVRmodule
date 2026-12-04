import { useMemo } from 'react'
import { useAuth } from '../auth/store'
import { buildSections, type Section } from './menuMap'

export function useSections(): Section[] {
  const me = useAuth((s) => s.me)
  return useMemo(() => (me ? buildSections(me.menu, me.privileges) : []), [me])
}
