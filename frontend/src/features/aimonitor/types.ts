/** Tipos del Monitor AI (seguridad activa). Análisis 15. */

/** Alarma tal como la entrega el servidor de usuario (`/66/11`). Todo es opcional: la forma se infirió del código de CMSV6. */
export interface RawAlarm {
  guid?: string
  type?: number
  stType?: number
  info?: number
  /** Texto `yyyy-MM-dd HH:mm:ss` o epoch (s o ms). */
  time?: string | number
  DevIDNO?: string
  p1?: number
  p2?: number
  p3?: number
  p4?: number
  desc?: string
  Gps?: { jd?: number; wd?: number; jingDu?: number; weiDu?: number; sp?: number; speed?: number } | null
  [k: string]: unknown
}

export interface SafetyAlarm {
  guid: string
  type: number
  /** Tipo para nombre y filtros (`stType` si viene, si no `type`). */
  kind: number
  vehicleId: number
  devIdno: string
  startAt: number | null
  endAt: number | null
  startPos: string | null
  endPos: string | null
  /** km/h */
  startSpeed: number | null
  info: string
  desc: string
  /** Adjuntos recibidos (`638/688`). */
  mediaCount: number
  handled: { way: number; content: string } | null
}

export type RiskKind = 'vehicle' | 'driver'

export interface RiskEntry {
  id: number
  idno: string
  name: string
  level: number
  maxLevel: number
  score: number
  company: string
  lowCount: number
  midCount: number
  highCount: number
}

export interface DriverInfo {
  id: number
  name: string
  contact: string
  licenseSrc: string
  company: string
}

export interface SafetyConfig {
  drivers: DriverInfo[]
  shield: number[]
  soundTypes: number[]
  soundEnabled: boolean
  winTypes: number[]
  winEnabled: boolean
  /** 0 = al recibir el adjunto, 1 = al recibir la alarma. */
  winOccasion: 0 | 1
  /** null = todos los tipos habilitados (`-1`). */
  protocol: number[] | null
}

export interface VehicleRow {
  vehicleId: number
  lastAt: number
  /** Se enciende al llegar una alarma y se apaga al abrir la fila. */
  fresh: boolean
  guids: string[]
}

export const RISK_LEVEL_LABEL: Record<number, string> = { 0: 'Sin riesgo', 1: 'Riesgo bajo', 2: 'Riesgo medio', 3: 'Alto riesgo' }
