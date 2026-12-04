import { useEffect, useMemo, useRef } from 'react'
import { useQuery } from '@tanstack/react-query'
import { toast } from '../../../shared/ui/toastStore'
import { useAdaptiveInterval } from '../../../shared/lib/useAdaptiveInterval'
import { ApiError } from '../../../shared/api/ApiError'
import { useAuth } from '../../auth/store'
import { errorMessage } from '../data/errors'
import { useLocationContext } from '../location/slots'
import type { MonitorVehicle } from '../types'
import { fetchAlarmMotions, fetchAlarms, fetchVehicleShield } from './api'
import { alarmTypeText } from './catalog/catalog'
import { useAlarmConfig } from './config'
import { alarmEngine } from './engine'
import { emitAlarmVideoRequests, evaluateLinkage } from './linkage'
import { playAlarmBeep } from './sound'
import { ALARM_POLL_MS, MAX_DRAIN, toVehicleRef, useFeedStatus, usePopups, type PopupItem } from './feedStore'
import type { Alarm } from './types'


let activeHost: symbol | null = null

/** Sondeo de alarmas. Se monta una sola vez (overlay del mapa); si hay varias instancias solo una consulta. */
export function AlarmHost() {
  const { allVehicles, select } = useLocationContext()
  const cfg = useAlarmConfig()
  const account = useAuth((s) => s.me?.account ?? '')
  const hostId = useRef(Symbol('alarm-host'))
  const abort = useRef<AbortController | null>(null)

  const byDev = useMemo(() => {
    const m = new Map<string, MonitorVehicle>()
    for (const v of allVehicles) for (const d of v.devIdnos) m.set(d, v)
    return m
  }, [allVehicles])
  const devIdnos = useMemo(() => [...byDev.keys()], [byDev])
  const byDevRef = useRef(byDev)
  byDevRef.current = byDev
  const selectRef = useRef(select)
  selectRef.current = select

  const shield = useQuery({
    queryKey: ['alarmas', 'vehicle-shield', cfg.accountId],
    queryFn: ({ signal }) => fetchVehicleShield(cfg.accountId as number, signal),
    enabled: cfg.accountId !== null,
    staleTime: 10 * 60_000,
    retry: false,
  })
  const motions = useQuery({ queryKey: ['alarmas', 'motions'], queryFn: ({ signal }) => fetchAlarmMotions(signal), enabled: cfg.perms.linkage, staleTime: 10 * 60_000, retry: false })
  const motionsRef = useRef(motions.data ?? [])
  motionsRef.current = motions.data ?? []

  useEffect(() => {
    alarmEngine.configure({
      resolve: (dev) => {
        const v = byDevRef.current.get(dev)
        return v ? toVehicleRef(v) : undefined
      },
      isShielded: (t) => cfg.shield.has(t),
      shieldedVehicleIds: new Set(shield.data ?? []),
      enabledSafetyTypes: cfg.enabledSafety,
      talkbackAllowed: cfg.perms.talkback,
    })
  }, [cfg, shield.data])

  const isOwner = () => {
    activeHost ??= hostId.current
    return activeHost === hostId.current
  }
  useEffect(() => {
    const id = hostId.current
    return () => {
      abort.current?.abort()
      if (activeHost === id) activeHost = null
    }
  }, [])

  useAdaptiveInterval(
    async () => {
      if (!isOwner() || devIdnos.length === 0) return
      abort.current?.abort()
      const ctl = new AbortController()
      abort.current = ctl
      try {
        for (let i = 0; i < MAX_DRAIN; i++) {
          const res = await fetchAlarms(account, devIdnos, ctl.signal)
          const out = alarmEngine.ingest(res.alarms)
          afterIngest(out)
          if (res.more <= 0) break
        }
        useFeedStatus.getState().setOk()
      } catch (e) {
        if (ctl.signal.aborted) return
        useFeedStatus.getState().setError(errorMessage(e, 'No se pudieron leer las alarmas.'))
        throw e
      }
    },
    { intervalMs: ALARM_POLL_MS, enabled: devIdnos.length > 0, immediate: true, stopOnError: (e) => e instanceof ApiError && e.status === 401 },
  )

  function afterIngest(out: ReturnType<typeof alarmEngine.ingest>) {
    if (out.fresh.length > 0) {
      const link = evaluateLinkage(out.fresh, motionsRef.current)
      const hasLinkage = motionsRef.current.length > 0
      if (hasLinkage ? link.sound : true) playAlarmBeep()
      if (link.followVehicleId !== null) selectRef.current(link.followVehicleId)
      emitAlarmVideoRequests(link.videos)
      const popups = out.fresh.filter(({ alarm }) => cfg.popupTypes.has(alarm.stType)).map(({ alarm, row }) => toPopup(alarm, row.plate))
      if (popups.length) usePopups.getState().push(popups)
    }
    for (const n of out.notices.slice(0, 3)) if (n.kind === 'inspection' || n.kind === 'risk' || n.kind === 'sharedVideo') toast.info(`${n.plate}: ${n.text}`)
  }
  return null
}

function toPopup(a: Alarm, plate: string): PopupItem {
  return { guid: a.guid, plate, text: alarmTypeText(a.stType, a.info).text, time: a.time, address: a.gps.address, devIdno: a.devIdno }
}
