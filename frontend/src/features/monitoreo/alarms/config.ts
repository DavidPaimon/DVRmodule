import { useMemo } from 'react'
import type { Me } from '../../../shared/api/types'
import { useAuth } from '../../auth/store'

export interface AlarmPerms {
  /** Mostrar atención de alarmas (columna/botón). `isAlarmHandle` = !permiso 680 (doc 13, 5.4). */
  canHandle: boolean
  /** Linkage (sonido, seguir, video): permiso 661. */
  linkage: boolean
  /** Solicitudes de intercom: permiso 623. */
  talkback: boolean
  /** Bloqueo de alarmas (config): permiso 662. */
  mask: boolean
}

export interface AlarmUserConfig {
  perms: AlarmPerms
  accountId: number | null
  /** Tipos bloqueados por el usuario (`alarmShield`). */
  shield: ReadonlySet<number>
  /** Tipos que abren popup (`alarmOpenDialog`); vacío = ninguno. */
  popupTypes: ReadonlySet<number>
  /** Tipos de seguridad habilitados (`protocol_`); null = todos. */
  enabledSafety: ReadonlySet<number> | null
}

export function parseCsv(v: unknown): Set<number> {
  const out = new Set<number>()
  if (typeof v !== 'string') return out
  for (const p of v.split(',')) {
    const n = Number(p.trim())
    if (p.trim() !== '' && Number.isFinite(n)) out.add(n)
  }
  return out
}

export function deriveAlarmConfig(me: Me | null): AlarmUserConfig {
  const privs = new Set(me?.privileges ?? [])
  const flags = me?.flags ?? {}
  const proto = parseCsv(flags.protocol_ ?? flags.enableProtocolValue)
  const id = Number(flags.userId ?? flags.userID ?? flags.id)
  return {
    perms: { canHandle: !privs.has(680), linkage: privs.has(661), talkback: privs.has(623), mask: privs.has(662) },
    accountId: Number.isFinite(id) && id > 0 ? id : null,
    shield: parseCsv(flags.alarmShield),
    popupTypes: parseCsv(flags.alarmOpenDialog),
    enabledSafety: proto.size === 0 || proto.has(-1) ? null : proto,
  }
}

export function useAlarmConfig(): AlarmUserConfig {
  const me = useAuth((s) => s.me)
  return useMemo(() => deriveAlarmConfig(me), [me])
}
