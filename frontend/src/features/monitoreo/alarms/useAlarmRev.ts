import { useSyncExternalStore } from 'react'
import { alarmEngine } from './engine'

/** Revisión del motor: cambia cada vez que se actualizan alarmas (para recalcular listas derivadas). */
export function useAlarmRev(): number {
  return useSyncExternalStore(alarmEngine.subscribe, alarmEngine.getRev, alarmEngine.getRev)
}
