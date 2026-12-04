import { useEffect, useMemo, useRef } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useAdaptiveInterval } from '../../shared/lib/useAdaptiveInterval'
import { toast } from '../../shared/ui/toastStore'
import { isSessionError } from '../monitoreo/data/errors'
import type { MonitorVehicle } from '../monitoreo/types'
import { alarmName } from './alarmCatalog'
import type { AlarmSource } from './alarmSource'
import { fetchSafetyInfo } from './api'
import type { IngestContext } from './engine'
import { SoundQueue } from './sound'
import { useSafetyStore } from './store'
import type { SafetyConfig } from './types'

export const SAFETY_INFO_KEY = ['safety', 'info'] as const
const CONFIG_REFRESH_MS = 5 * 60_000
const ALARM_POLL_MS = 10_000
/** Tope de lecturas seguidas cuando el servidor dice que hay más. */
const MAX_DRAIN = 5

/** Configuración + puntajes de riesgo (cada 5 min). Los puntajes alimentan el store de alarmas. */
export function useSafetyInfo() {
  const qc = useQueryClient()
  const seed = useSafetyStore((s) => s.seed)
  const q = useQuery({
    queryKey: SAFETY_INFO_KEY,
    queryFn: ({ signal }) => fetchSafetyInfo(qc.getQueryData<{ config: SafetyConfig }>(SAFETY_INFO_KEY)?.config, signal),
    refetchInterval: CONFIG_REFRESH_MS,
    retry: 1,
  })
  useEffect(() => {
    if (q.data) seed(q.data.vehicleRisk, q.data.driverRisk)
  }, [q.data, seed])
  return q
}

/**
 * Lee la fuente de alarmas cada 10 s (pausa con la pestaña oculta) y las pasa por el motor.
 * Con la fuente apagada no hace nada: nunca toca la cola del servidor por sí solo.
 */
export function useAlarmLoop(source: AlarmSource, vehicles: MonitorVehicle[], config: SafetyConfig | undefined) {
  const ingest = useSafetyStore((s) => s.ingest)
  const queue = useRef<SoundQueue | null>(null)
  const latest = useRef({ vehicles, config })
  latest.current = { vehicles, config }
  const byDev = useMemo(() => {
    const m = new Map<string, MonitorVehicle>()
    for (const v of vehicles) for (const d of v.devIdnos) m.set(d, v)
    return m
  }, [vehicles])
  const byDevRef = useRef(byDev)
  byDevRef.current = byDev

  useEffect(() => {
    queue.current = new SoundQueue()
    return () => queue.current?.dispose()
  }, [])

  const tick = async () => {
    const cfg = latest.current.config
    if (!cfg) return
    for (let i = 0; i < MAX_DRAIN; i++) {
      const batch = await source.poll()
      if (batch.alarms.length > 0) {
        const ctx: IngestContext = {
          vehicleByDev: byDevRef.current,
          shield: new Set(cfg.shield),
          protocol: cfg.protocol ? new Set(cfg.protocol) : null,
          soundEnabled: cfg.soundEnabled,
          soundTypes: new Set(cfg.soundTypes),
        }
        const res = ingest(batch.alarms, ctx)
        if (res.sounds.length) queue.current?.push(res.sounds)
        if (cfg.winEnabled) {
          const list = cfg.winOccasion === 1 ? res.started : res.mediaNotices
          for (const a of list) {
            if (!cfg.winTypes.includes(a.kind)) continue
            const v = byDevRef.current.get(a.devIdno)
            toast.info(`${alarmName(a.kind, a.desc)} en ${v?.plate ?? a.devIdno}`)
          }
        }
      }
      if (batch.more <= 0) break
    }
  }

  useAdaptiveInterval(tick, {
    intervalMs: ALARM_POLL_MS,
    enabled: source.kind !== 'disabled' && vehicles.length > 0 && !!config,
    immediate: true,
    stopOnError: isSessionError,
  })
}
