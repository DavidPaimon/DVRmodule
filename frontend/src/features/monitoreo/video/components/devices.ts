import { displayName } from '../../data/normalize'
import type { Device } from '../../types'
import type { MonitorVehicle } from '../../types'

export const vehicleName = (v: MonitorVehicle): string => displayName(v)

/** Dispositivo con cámaras (el de video); si ninguno declara canales, el primero. */
export function videoDevice(v: MonitorVehicle): Device | undefined {
  return v.devices.find((d) => d.channels > 0) ?? v.devices[0]
}

export function channelCount(v: MonitorVehicle): number {
  const d = videoDevice(v)
  return Math.max(d?.channels ?? 0, d ? 0 : v.channelCount)
}

export function channelLabel(v: MonitorVehicle, index: number): string {
  const d = videoDevice(v)
  const name = d?.channelNames[index] || v.channelNames[index]
  return name ? `Canal ${index + 1} · ${name}` : `Canal ${index + 1}`
}
