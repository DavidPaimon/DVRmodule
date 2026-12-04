import { useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bell, Maximize, Minimize, Settings, Trash2, Volume2 } from 'lucide-react'
import { useMediaQuery } from '../../shared/lib/useMediaQuery'
import { Button } from '../../shared/ui/Button'
import { Dialog } from '../../shared/ui/Dialog'
import { EmptyState } from '../../shared/ui/EmptyState'
import { ErrorState } from '../../shared/ui/ErrorState'
import { PageHeader } from '../../shared/ui/PageHeader'
import { Skeleton } from '../../shared/ui/Skeleton'
import { toast } from '../../shared/ui/toastStore'
import { useAuth } from '../auth/store'
import { normalize } from '../../shared/lib/normalize'
import { useMonitorVehicles } from '../monitoreo/data/useMonitorVehicles'
import { displayName } from '../monitoreo/data/normalize'
import { AlarmDetailDialog } from './AlarmDetailDialog'
import { AlarmTable, lastAlarm, type TableRow } from './AlarmTable'
import { getAlarmSource, type AlarmSource } from './alarmSource'
import { computeRiskCounts, sortedRows, type RiskCardId } from './engine'
import { HandleDialog } from './HandleDialog'
import { CARD_INFO, useCardPrefs } from './prefs'
import { RankingDialog, type RankingTarget } from './RankingDialog'
import { RiskCards } from './RiskCards'
import { SettingsDialog, type SettingsTab } from './SettingsDialog'
import { useSafetyStore } from './store'
import type { SafetyAlarm } from './types'
import { useAlarmLoop, useSafetyInfo } from './useSafetyMonitor'
import { VehiclePanel } from './VehiclePanel'

/** Quien tiene el privilegio 680 restringido no ve las acciones de procesar (el CMS sigue siendo la autoridad). */
const HANDLE_RESTRICTED_PRIVILEGE = 680

export default function SafetyMonitorPage({ source: injected }: { source?: AlarmSource } = {}) {
  const source = useMemo(() => injected ?? getAlarmSource(), [injected])
  const isDesktop = useMediaQuery('(min-width: 1024px)')
  const privileges = useAuth((s) => s.me?.privileges)
  const canHandle = !privileges?.includes(HANDLE_RESTRICTED_PRIVILEGE)
  const { vehicles, isLoading, isError, error, refetchFleet } = useMonitorVehicles()
  const info = useSafetyInfo()
  const config = info.data?.config
  const engine = useSafetyStore((s) => s.engine)
  const { seen, clearAlarms, clearVehicles } = useSafetyStore()
  useAlarmLoop(source, vehicles, config)

  const [prefs, setPrefs] = useCardPrefs()
  const [search, setSearch] = useState('')
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [checked, setChecked] = useState<number[]>([])
  const [confirmClear, setConfirmClear] = useState(false)
  const [settings, setSettings] = useState<SettingsTab | null>(null)
  const [ranking, setRanking] = useState<RankingTarget | null>(null)
  const [detail, setDetail] = useState<SafetyAlarm | null>(null)
  const [handling, setHandling] = useState<SafetyAlarm[] | null>(null)
  const [full, setFull] = useState(false)
  const root = useRef<HTMLDivElement>(null)

  const byId = useMemo(() => new Map(vehicles.map((v) => [v.id, v])), [vehicles])
  const drivers = config?.drivers ?? []
  const counts = useMemo(() => computeRiskCounts(engine, byId), [engine, byId])

  const rows = useMemo<TableRow[]>(() => {
    const q = normalize(search)
    return sortedRows(engine).flatMap((row) => {
      const vehicle = byId.get(row.vehicleId)
      if (!vehicle) return []
      const alarms = row.guids.map((g) => engine.alarms[g]).filter((a): a is SafetyAlarm => !!a)
      const driver = vehicle.live.driverName || 'Conductor desconocido'
      const t: TableRow = { row, vehicle, last: lastAlarm(alarms), risk: engine.riskVehicles[vehicle.id], driver }
      if (q && !normalize(`${displayName(vehicle)} ${vehicle.plate} ${vehicle.companyName} ${vehicle.teamName} ${driver}`).includes(q)) return []
      return [t]
    })
  }, [engine, byId, search])

  const knownTypes = useMemo(() => [...new Set([...(config?.protocol ?? []), ...Object.values(engine.alarms).map((a) => a.kind)])], [config, engine.alarms])
  const selectedVehicle = selectedId !== null ? byId.get(selectedId) : undefined
  const selectedAlarms = selectedId !== null ? (engine.rows[selectedId]?.guids ?? []).map((g) => engine.alarms[g]).filter((a): a is SafetyAlarm => !!a) : []

  const select = (id: number) => {
    setSelectedId(id)
    seen(id)
  }
  const openRanking = (id: RiskCardId) => {
    const c = CARD_INFO[id]
    setRanking({ kind: c.kind, level: c.level, title: c.title })
  }
  const toggleFull = () => {
    const el = root.current
    if (!el) return
    if (document.fullscreenElement) void document.exitFullscreen?.().then(() => setFull(false))
    else void el.requestFullscreen?.().then(() => setFull(true)).catch(() => toast.error('Tu navegador no permitió la pantalla completa.'))
  }

  if (isLoading) return <div><PageHeader title="Monitor de seguridad activa" /><Skeleton className="h-64 w-full" /></div>
  if (isError) return <ErrorState title="No se pudo cargar la flota" message={error instanceof Error ? error.message : 'Intenta de nuevo.'} onRetry={refetchFleet} />

  const panel = selectedVehicle && (
    <VehiclePanel
      vehicle={selectedVehicle}
      alarms={selectedAlarms}
      risk={engine.riskVehicles[selectedVehicle.id]}
      driver={drivers.find((d) => d.name && d.name === selectedVehicle.live.driverName)}
      canHandle={canHandle}
      onClose={() => setSelectedId(null)}
      onOpenAlarm={setDetail}
      onHandle={setHandling}
      onClearAlarms={clearAlarms}
    />
  )

  return (
    <div ref={root} className={`flex flex-col gap-3 bg-bg ${full ? 'h-screen overflow-auto p-3' : ''}`}>
      <PageHeader title="Monitor de seguridad activa" description="Alarmas de asistencia al conductor en vivo, con su nivel de riesgo y evidencias." />
      {source.kind === 'disabled' && (
        <p role="status" className="rounded border border-line bg-subtle px-3 py-2 text-sm">
          El flujo de alarmas en vivo todavía no está conectado a este servidor: la tabla se llenará cuando lo esté. Mientras tanto puedes ver las clasificaciones de riesgo y cambiar los ajustes.
        </p>
      )}
      {info.isError && (
        <p role="alert" className="rounded border border-line bg-subtle px-3 py-2 text-sm">
          No se pudo leer la configuración del monitor ({info.error instanceof Error ? info.error.message : 'error'}). <button className="min-h-touch underline" onClick={() => void info.refetch()}>Reintentar</button>
        </p>
      )}
      <RiskCards prefs={prefs} counts={counts} onOpen={openRanking} />

      <div className="flex flex-wrap items-end gap-2" role="toolbar" aria-label="Acciones del monitor">
        <label className="flex min-w-48 flex-1 flex-col gap-1.5 text-sm font-medium">
          Buscar
          <input type="search" placeholder="Placa, empresa o conductor" className="min-h-touch rounded border border-line bg-surface px-3 text-base font-normal" value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
        <Button variant="secondary" disabled={checked.length === 0} onClick={() => setConfirmClear(true)}><Trash2 className="h-5 w-5" aria-hidden />Quitar marcados</Button>
        <Button variant="secondary" onClick={() => setSettings('win')} disabled={!config}><Bell className="h-5 w-5" aria-hidden />Ventana emergente</Button>
        <Button variant="secondary" onClick={() => setSettings('sound')} disabled={!config}><Volume2 className="h-5 w-5" aria-hidden />Sonido</Button>
        <Button variant="secondary" onClick={() => setSettings('shield')} disabled={!config}><Settings className="h-5 w-5" aria-hidden />Ajustes</Button>
        <Link to="/s/seguridad" className="inline-flex min-h-touch items-center rounded border border-line px-4 text-sm font-medium hover:bg-subtle">Alarmas históricas</Link>
        <Button variant="secondary" onClick={toggleFull} aria-label={full ? 'Salir de pantalla completa' : 'Pantalla completa'}>{full ? <Minimize className="h-5 w-5" aria-hidden /> : <Maximize className="h-5 w-5" aria-hidden />}</Button>
      </div>

      <div className={isDesktop && panel ? 'grid grid-cols-[minmax(0,1fr)_24rem] gap-3' : ''}>
        <div className="min-w-0">
          {rows.length === 0 ? (
            <EmptyState title={search ? 'Sin resultados' : 'Sin alarmas por ahora'} description={search ? 'Ningún vehículo con alarma coincide con la búsqueda.' : 'Cuando un vehículo genere una alarma de seguridad activa aparecerá aquí, la más reciente primero.'} />
          ) : (
            <AlarmTable rows={rows} selectedId={selectedId} checked={checked} onCheck={setChecked} onSelect={select} isDesktop={isDesktop} />
          )}
        </div>
        {isDesktop && panel && <aside className="max-h-[calc(100dvh-14rem)] overflow-hidden rounded-lg border border-line bg-surface">{panel}</aside>}
      </div>
      {!isDesktop && (
        <Dialog open={!!panel} onClose={() => setSelectedId(null)} title={selectedVehicle ? displayName(selectedVehicle) : ''}>
          <div className="-mx-5 -my-4 h-[75dvh]">{panel}</div>
        </Dialog>
      )}

      <Dialog
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        title="Quitar de la pantalla"
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmClear(false)}>Cancelar</Button>
            <Button variant="danger" onClick={() => { clearVehicles(checked); setChecked([]); setConfirmClear(false); toast.success('Se quitaron las alarmas de la pantalla.') }}>Quitar {checked.length} {checked.length === 1 ? 'vehículo' : 'vehículos'}</Button>
          </>
        }
      >
        <p className="text-sm">Se quitarán de esta pantalla todas las alarmas de {checked.length === 1 ? 'el vehículo marcado' : `los ${checked.length} vehículos marcados`}. No se borran en el servidor ni se marcan como procesadas.</p>
      </Dialog>

      {config && <SettingsDialog open={settings !== null} initialTab={settings ?? 'shield'} onClose={() => setSettings(null)} config={config} knownTypes={knownTypes} prefs={prefs} onPrefs={setPrefs} />}
      <RankingDialog target={ranking} vehicles={byId} onClose={() => setRanking(null)} />
      <AlarmDetailDialog
        alarm={detail ? (engine.alarms[detail.guid] ?? detail) : null}
        vehicle={detail ? byId.get(detail.vehicleId) : undefined}
        driver={detail ? drivers.find((d) => d.name && d.name === byId.get(detail.vehicleId)?.live.driverName) : undefined}
        canHandle={canHandle}
        onHandle={(a) => setHandling([a])}
        onClose={() => setDetail(null)}
      />
      <HandleDialog alarms={handling} vehicles={byId} onClose={() => setHandling(null)} />
    </div>
  )
}
