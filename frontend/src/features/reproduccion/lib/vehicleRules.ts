/**
 * Reglas por vehículo de CMSV6 (vehicleDevice.js / standardStatus.js del espejo autenticado), sin depender de
 * campos que el modelo de Monitoreo aún no expone: si el dato falta, la regla no bloquea (el CMS decide).
 */
interface Loose { privilege?: unknown; pvg?: unknown; protocol?: unknown; factoryDevType?: unknown; flowLimitType?: unknown }

/** `privilege` del vehículo: dígitos 1 video, 2 recorrido, 3 reproducción. `null` = dato desconocido. */
function privilegeOf(v: unknown): string | null {
  const o = (v ?? {}) as Loose
  const p = o.privilege ?? o.pvg
  return p === undefined || p === null ? null : String(p)
}
export const supportsTrack = (v: unknown): boolean => { const p = privilegeOf(v); return p === null || p.includes('2') }
export const supportsVideoReplay = (v: unknown): boolean => { const p = privilegeOf(v); return p === null || p.includes('3') }

export const NO_TRACK_PERMISSION = 'Este vehículo no tiene permiso de recorrido.'
export const NO_REPLAY_PERMISSION = 'Este vehículo no tiene permiso de reproducción de video.'

/** ACC apagado con el equipo en línea: el equipo puede no entregar video (aviso, no bloqueo). */
export const accOffNotice = (live: { online: boolean; acc: boolean | null } | undefined): boolean => !!live && live.online && live.acc === false

export const ACC_OFF_TEXT = 'El ACC del equipo está apagado: puede que no entregue el video. Si falla, enciende el vehículo e inténtalo de nuevo.'
export const FLOW_LIMIT_TEXT = 'El equipo alcanzó su límite de datos móviles (día o mes). Las grabaciones del equipo no se pueden pedir por la red móvil.'

const bit = (n: number, b: number): boolean => Math.floor(n / 2 ** b) % 2 === 1

/**
 * Límite de tráfico (isOverFlowLimit): solo con límite configurado (`flowLimitType` = 1), tráfico del día (s2 bit 9) o
 * del mes (s2 bit 11) agotado y red móvil (0 = 3G, 3 = 4G, 4 = 5G). Solo aplica a archivos del equipo (loc 1).
 */
export function flowLimitReached(dev: { s2?: number; network?: number | null } | undefined, vehicle: unknown, loc: number): boolean {
  if (loc !== 1 || !dev) return false
  const limited = Number(((vehicle ?? {}) as Loose).flowLimitType) === 1
  if (!limited) return false
  const s2 = dev.s2 ?? 0
  return (bit(s2, 9) || bit(s2, 11)) && (dev.network === 0 || dev.network === 3 || dev.network === 4)
}

/** Equipo JT1078 (standardStatus.is1078Device): protocolo 6 (JT808) y `factoryDevType & 0xFF` = 3. */
export function isJt1078(protocol: unknown, factoryDevType: unknown): boolean {
  const p = Number(protocol)
  const f = Number(factoryDevType)
  return p === 6 && Number.isFinite(f) && (f & 0xff) === 3
}
export const vehicleIsJt1078 = (v: unknown): boolean => { const o = (v ?? {}) as Loose; return isJt1078(o.protocol, o.factoryDevType) }

/** En equipos JT1078 o con reproducción en curso, el CMS espera 5 s entre peticiones de canales. */
export const CHANNEL_START_DELAY_MS = 5000
