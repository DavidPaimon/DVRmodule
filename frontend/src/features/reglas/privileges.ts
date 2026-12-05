import { useAuth } from '../auth/store'

/** Privilegios del menú CMSV6 que condicionan las pestañas internas de Reglas (análisis 22 §0). */
export const PRIVI = { paramTask: 683, upgradeSuBiao: 684, remoteUpgrade: 685, omTasks: 686, checkPost: 650, messages: 690 } as const

/** Sin privilegios informados manda el menú del servidor (igual que el mapa de navegación); el CMS sigue siendo la autoridad. */
const NONE: number[] = []

export function useHasPrivilege(): (p: number) => boolean {
  const list = useAuth((s) => s.me?.privileges ?? NONE)
  return (p) => list.length === 0 || list.includes(p)
}
