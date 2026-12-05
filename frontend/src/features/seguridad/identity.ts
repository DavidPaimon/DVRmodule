import { useQuery } from '@tanstack/react-query'
import { useAuth } from '../auth/store'
import { ACTIONS, assertOk, call, type CmsEnvelope } from './api'

/** Id de la cuenta (`AccountID` de los comandos al gateway): `mapConfig.userId` de `loadIndexCommData`. */
export function useAccountId(): string | undefined {
  const q = useQuery({
    queryKey: ['seg', 'account-id'],
    staleTime: Infinity,
    queryFn: async () => {
      const d = assertOk(await call<CmsEnvelope & { mapConfig?: { userId?: number | string } }>(ACTIONS.indexData))
      const id = d.mapConfig?.userId
      return id === undefined || id === null ? '' : String(id)
    },
  })
  return q.data || undefined
}

export interface Perms {
  /** Privilegio 158: puede apelar. */
  appeal: boolean
  /** Privilegio 656: puede enviar mensajes (TTS) al equipo. */
  tts: boolean
  /** `isAlarmHandle = admin || master || !isPermit(680)`; 680 es una restricción. */
  handle: boolean
}

export function permsOf(privileges: number[], flags: Record<string, unknown>): Perms {
  const set = new Set(privileges)
  const admin = flags.isAdmin === 1 || flags.isAdmin === true
  const master = flags.isMaster === 1 || flags.isMaster === true
  return { appeal: set.has(158), tts: set.has(656), handle: admin || master || !set.has(680) }
}

export function usePerms(): Perms {
  const me = useAuth((s) => s.me)
  return permsOf(me?.privileges ?? [], me?.flags ?? {})
}
