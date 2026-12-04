import { useAuth } from '../../auth/store'

/** Privilegios CMSV6 (`userRole.isPermit`) que gobiernan este bloque (análisis 14, 2.1). */
export const PRIV = { video: 621, talkback: 623, listen: 624, capture: 625, ptz: 626, params: 651, tts: 656, control: 659 } as const

/**
 * `true` si el usuario puede usar la función. Si `/auth/me` no trae privilegios (lista vacía) se
 * asume que no se conocen y se deja pasar: el CMS sigue siendo la autoridad y rechaza lo no permitido.
 */
export function useCan(priv: number): boolean {
  const privileges = useAuth((s) => s.me?.privileges)
  return !privileges || privileges.length === 0 || privileges.includes(priv)
}
