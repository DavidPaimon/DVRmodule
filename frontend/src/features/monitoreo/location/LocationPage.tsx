import './extensions'
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { ChevronDown, ChevronUp, List, PanelLeftClose, WifiOff } from 'lucide-react'
import { cn } from '../../../shared/lib/cn'
import { useMediaQuery } from '../../../shared/lib/useMediaQuery'
import { Drawer } from '../../../shared/ui/Drawer'
import { IconButton } from '../../../shared/ui/IconButton'
import type { FeatureProps } from '../../../app/featureRegistry'
import { VehicleDetail } from '../detail/VehicleDetail'
import { filterVehicles } from '../data/filters'
import { errorMessage } from '../data/errors'
import { useMonitorStore } from '../data/store'
import { useMonitorVehicles } from '../data/useMonitorVehicles'
import { FleetCounters } from '../fleet/FleetCounters'
import { VehicleTree } from '../fleet/VehicleTree'
import { FleetMap, type FleetMapHandle } from '../map/FleetMap'
import { StatusTable } from '../table/StatusTable'
import type { MonitorVehicle } from '../types'
import './defaultSlots'
import { EMPTY_SLOTS, LocationContext, sortByOrder, useLocationSlots, type LocationContextValue, type LocationSlots } from './slots'

export interface LocationPageProps extends Partial<FeatureProps> {
  /** Extensiones adicionales de esta instancia (se suman a las registradas con `registerLocationSlot`). */
  slots?: Partial<LocationSlots>
}

const mergeSlots = (a: LocationSlots, b: Partial<LocationSlots> | undefined): LocationSlots => {
  if (!b) return a
  const out = { ...EMPTY_SLOTS }
  for (const k of Object.keys(EMPTY_SLOTS) as Array<keyof LocationSlots>) {
    const mine = (b[k] ?? []) as Array<{ id: string; order?: number }>
    const ids = new Set(mine.map((x) => x.id))
    ;(out[k] as unknown[]) = [...(a[k] as Array<{ id: string; order?: number }>).filter((x) => !ids.has(x.id)), ...mine].sort(sortByOrder)
  }
  return out
}

const clock = (ms: number) => new Date(ms).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', second: '2-digit' })

/** Pestañas inferiores: el panel se abre al elegir una y se pliega al volver a pulsarla. */
function BottomPanel({ tabs, activeId, onActive, open, onOpen, status, isMobile }: {
  tabs: Array<{ id: string; label: string; content: ReactNode }>
  activeId: string
  onActive: (id: string) => void
  open: boolean
  onOpen: (open: boolean) => void
  status: ReactNode
  isMobile: boolean
}) {
  const refs = useRef<Record<string, HTMLButtonElement | null>>({})
  const active = tabs.find((t) => t.id === activeId) ?? tabs[0]
  const onKey = (e: KeyboardEvent, i: number) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!step) return
    e.preventDefault()
    const next = tabs[(i + step + tabs.length) % tabs.length]
    if (next) {
      onActive(next.id)
      refs.current[next.id]?.focus()
    }
  }
  return (
    <section aria-label="Panel inferior" className="flex shrink-0 flex-col border-t border-line bg-surface">
      <div className="flex items-center gap-1 pl-2 pr-1">
        <div role="tablist" aria-label="Paneles de monitoreo" className="flex min-w-0 flex-1 gap-1 overflow-x-auto">
          {tabs.map((t, i) => (
            <button
              key={t.id} ref={(el) => { refs.current[t.id] = el }} role="tab" id={`loc-tab-${t.id}`} aria-selected={open && active?.id === t.id} aria-controls="loc-panel"
              tabIndex={active?.id === t.id ? 0 : -1}
              onClick={() => {
                if (open && active?.id === t.id) onOpen(false)
                else {
                  onActive(t.id)
                  onOpen(true)
                }
              }}
              onKeyDown={(e) => onKey(e, i)}
              className={cn('min-h-touch shrink-0 border-b-2 px-4 text-sm font-medium', open && active?.id === t.id ? 'border-accent text-fg' : 'border-transparent text-muted hover:text-fg')}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="hidden min-w-0 shrink text-xs text-muted sm:block">{status}</div>
        <IconButton label={open ? 'Plegar panel inferior' : 'Abrir panel inferior'} aria-expanded={open} onClick={() => onOpen(!open)} icon={open ? <ChevronDown className="h-5 w-5" /> : <ChevronUp className="h-5 w-5" />} />
      </div>
      {open && active && (
        <div id="loc-panel" role="tabpanel" aria-labelledby={`loc-tab-${active.id}`} className={cn('overflow-y-auto border-t border-line p-3', isMobile ? 'h-[45dvh]' : 'h-72')}>
          {active.content}
        </div>
      )}
    </section>
  )
}

/**
 * Pantalla `weizhi`: mapa a pantalla completa, árbol de vehículos (panel lateral en PC, cajón en móvil),
 * detalle del vehículo (panel lateral en PC, hoja inferior en móvil) y pestañas inferiores Estados | Alarmas.
 * Alarmas, video y comandos se añaden con `registerLocationSlot` (ver `slots.ts`).
 */
export default function LocationPage({ leaf, slots }: LocationPageProps) {
  const isMobile = !useMediaQuery('(min-width: 768px)')
  const registered = useLocationSlots()
  const all = useMemo(() => mergeSlots(registered, slots), [registered, slots])

  const data = useMonitorVehicles()
  const { selectedId, followId, filters, select, follow, setFilters, resetFilters } = useMonitorStore()
  const { vehicles: allVehicles, teams, refreshGps } = data
  const filtered = useMemo(() => filterVehicles(allVehicles, filters, teams), [allVehicles, filters, teams])
  const selected = useMemo(() => allVehicles.find((v) => v.id === selectedId) ?? null, [allVehicles, selectedId])

  const hasSelected = selected !== null
  const [treeOpen, setTreeOpen] = useState(true)
  const [drawer, setDrawer] = useState(false)
  const [bottomOpen, setBottomOpen] = useState(false)
  const [bottomId, setBottomId] = useState('estados')
  const mapRef = useRef<FleetMapHandle>(null)

  // Escritorio: el panel inferior empieza abierto; móvil: plegado para dejar el mapa libre.
  const initial = useRef(false)
  useEffect(() => {
    if (initial.current) return
    initial.current = true
    setBottomOpen(!isMobile)
  }, [isMobile])

  // Al seleccionar se pide la posición fresca de ese vehículo (no se espera al ciclo de 60 s).
  const devKey = selected?.devIdnos.join(',') ?? ''
  useEffect(() => {
    if (devKey) void refreshGps(devKey.split(',')).catch(() => undefined)
  }, [devKey, refreshGps])

  // Los paneles que aparecen o desaparecen cambian el tamaño del mapa.
  useEffect(() => {
    const t = setTimeout(() => mapRef.current?.invalidateSize(), 50)
    return () => clearTimeout(t)
  }, [treeOpen, bottomOpen, hasSelected, isMobile])

  const ctx = useMemo<LocationContextValue>(() => ({ vehicles: filtered, allVehicles, selected, select, isMobile }), [filtered, allVehicles, selected, select, isMobile])

  const onSelectVehicle = (v: MonitorVehicle) => {
    select(v.id)
    setDrawer(false)
  }

  const statusText = data.statusError ? (
    <span role="alert" className="inline-flex items-center gap-1 text-danger">
      <WifiOff aria-hidden className="h-4 w-4" />
      Sin actualizar{data.statusUpdatedAt ? ` desde ${clock(data.statusUpdatedAt)}` : ''}: {errorMessage(data.statusError, 'error de conexión')}
    </span>
  ) : data.statusUpdatedAt ? (
    <span>Actualizado {clock(data.statusUpdatedAt)}</span>
  ) : null

  // Con la flota cargada el árbol usa los mismos datos; si no, muestra su propio estado de carga o error.
  const treeBody = (
    <VehicleTree
      className="h-full" selectedId={selectedId} onSelect={onSelectVehicle} filters={filters} onFiltersChange={setFilters} onResetFilters={resetFilters}
      vehicles={data.isLoading || data.isError ? undefined : allVehicles} teams={data.isLoading || data.isError ? undefined : teams} poll={false}
    />
  )

  const detailTabs = all.detailTabs.map((t) => ({ id: t.id, label: t.label, render: (v: MonitorVehicle) => t.render(v, ctx) }))
  const detail = selected && (
    <VehicleDetail
      vehicle={selected}
      onClose={() => select(null)}
      extraTabs={detailTabs}
      actions={all.detailActions.length ? all.detailActions.map((a) => <span key={a.id}>{a.render(selected, ctx)}</span>) : undefined}
    />
  )

  const bottomTabs = [
    {
      id: 'estados',
      label: 'Estados',
      content: (
        <div className="flex flex-col gap-3">
          <FleetCounters vehicles={allVehicles} />
          <StatusTable vehicles={filtered} loading={data.isLoading} error={data.isError ? errorMessage(data.error) : undefined} onRetry={() => void data.refetchFleet()} selectedId={selectedId} onSelect={onSelectVehicle} />
        </div>
      ),
    },
    ...all.bottomTabs.map((t) => ({ id: t.id, label: t.label, content: t.render(ctx) })),
  ]

  return (
    <LocationContext.Provider value={ctx}>
      <div className="-mx-4 -mb-24 -mt-6 h-[calc(100dvh-7rem-env(safe-area-inset-bottom))] md:-mx-8 md:-mb-8 md:h-[calc(100dvh-3.5rem)]">
        <h1 className="sr-only">{leaf?.label ?? 'Mapa y video en vivo'}</h1>
        <div className="flex h-full min-h-0 bg-bg">
          {!isMobile && treeOpen && (
            <aside aria-label="Vehículos" className="flex w-80 shrink-0 flex-col border-r border-line bg-surface">
              <div className="flex items-center justify-between border-b border-line py-1 pl-4 pr-1">
                <h2 className="text-sm font-semibold">Vehículos</h2>
                <IconButton label="Ocultar lista de vehículos" onClick={() => setTreeOpen(false)} icon={<PanelLeftClose className="h-5 w-5" />} />
              </div>
              <div className="min-h-0 flex-1">{treeBody}</div>
            </aside>
          )}

          <div className="flex min-w-0 flex-1 flex-col">
            <div className="flex min-h-0 flex-1">
              <div className="relative min-w-0 flex-1">
                <FleetMap
                  ref={mapRef} vehicles={filtered} selectedId={selectedId} onSelect={onSelectVehicle} followId={followId} onFollowChange={follow}
                  topLeft={
                    <>
                      {(isMobile || !treeOpen) && (
                        <button
                          type="button" aria-expanded={isMobile ? drawer : treeOpen}
                          onClick={() => (isMobile ? setDrawer(true) : setTreeOpen(true))}
                          className="inline-flex min-h-touch items-center gap-2 rounded border border-line bg-surface px-3 text-sm font-medium shadow-pop hover:bg-subtle"
                        >
                          <List aria-hidden className="h-5 w-5" />
                          Vehículos
                        </button>
                      )}
                      {all.mapOverlays.map((o) => <div key={o.id}>{o.render(ctx)}</div>)}
                    </>
                  }
                />
                {isMobile && detail && (
                  <div className="absolute inset-x-0 bottom-0 z-[600] flex max-h-[65%] flex-col rounded-t-lg border-t border-line bg-surface shadow-pop">{detail}</div>
                )}
              </div>
              {!isMobile && detail && <aside aria-label="Detalle del vehículo" className="flex w-96 shrink-0 flex-col border-l border-line bg-surface">{detail}</aside>}
            </div>
            <BottomPanel tabs={bottomTabs} activeId={bottomId} onActive={setBottomId} open={bottomOpen} onOpen={setBottomOpen} status={statusText} isMobile={isMobile} />
          </div>
        </div>
        {isMobile && data.statusError && <p role="alert" className="sr-only">{errorMessage(data.statusError)}</p>}
        <Drawer open={drawer} onClose={() => setDrawer(false)} title="Vehículos">
          <div className="h-[calc(100dvh-4rem)]">{treeBody}</div>
        </Drawer>
      </div>
    </LocationContext.Provider>
  )
}

export { LocationPage }
