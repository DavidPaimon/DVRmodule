import { useAuth } from '../../auth/store'

/** Permisos del usuario según `/api/auth/me`: la cuenta administradora puede todo; el CMS sigue siendo la autoridad. */
export function useCan(): (privileges?: number[]) => boolean {
  const me = useAuth((s) => s.me)
  return (privileges) => {
    if (!privileges || privileges.length === 0) return true
    if (me?.flags.isAdmin === true) return true
    const mine = me?.privileges ?? []
    return privileges.some((p) => mine.includes(p))
  }
}

/** Cuenta administradora o maestra (el CMS decide al final). */
export function useIsAdmin(): boolean {
  const me = useAuth((s) => s.me)
  return me?.flags.isAdmin === true || me?.flags.isMaster === true
}
