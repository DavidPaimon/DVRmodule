import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Grid2x2, Grid3x3, Maximize, Minimize, RectangleHorizontal, Save } from 'lucide-react'
import { Button } from '../../../shared/ui/Button'
import { Dialog } from '../../../shared/ui/Dialog'
import { EmptyState } from '../../../shared/ui/EmptyState'
import { ErrorState } from '../../../shared/ui/ErrorState'
import { PageHeader } from '../../../shared/ui/PageHeader'
import { Skeleton } from '../../../shared/ui/Skeleton'
import { toast } from '../../../shared/ui/toastStore'
import { useMediaQuery } from '../../../shared/lib/useMediaQuery'
import { cn } from '../../../shared/lib/cn'
import { useMonitorVehicles } from '../../monitoreo/data/useMonitorVehicles'
import { GroupWindow } from './GroupWindow'
import { cleanTitle, emptyConfig, pruneConfig, validateConfig, windowCount, type GridSide, type GroupConfig } from './groupConfig'
import { useGroupConfig, useSaveGroupConfig } from './useGroupConfig'
import { appendTrailPoint, pruneTrails, type TrailMap } from './trails'

const GRIDS: Array<{ side: GridSide; label: string; icon: typeof Grid2x2 }> = [
  { side: 1, label: 'Una ventana', icon: RectangleHorizontal },
  { side: 2, label: 'Cuatro ventanas', icon: Grid2x2 },
  { side: 3, label: 'Nueve ventanas', icon: Grid3x3 },
]

interface Float { x: number; y: number; w: number; h: number }
const FLOAT_MIN = 350

export default function GroupMonitorPage() {
  const cfgQ = useGroupConfig()
  const save = useSaveGroupConfig()
  const { vehicles, isLoading, isError, error, refetchFleet, statusError } = useMonitorVehicles()
  const isDesktop = useMediaQuery('(min-width: 768px)')

  const [draft, setDraft] = useState<GroupConfig | null>(null)
  const [dirty, setDirty] = useState(false)
  const [showTrail, setShowTrail] = useState(false)
  const [trails, setTrails] = useState<TrailMap>({})
  const [pinned, setPinned] = useState<number | null>(null)
  const [fullWin, setFullWin] = useState<number | null>(null)
  const [floatBox, setFloatBox] = useState<Float>({ x: 24, y: 24, w: FLOAT_MIN, h: FLOAT_MIN })
  const [confirmSave, setConfirmSave] = useState(false)
  const [confirmClear, setConfirmClear] = useState<number | null>(null)
  const [pageFull, setPageFull] = useState(false)
  const root = useRef<HTMLDivElement>(null)

  const byId = useMemo(() => new Map(vehicles.map((v) => [v.id, v])), [vehicles])

  // Configuración guardada → borrador, descartando vehículos que ya no existen (en silencio, como CMSV6).
  const loaded = cfgQ.data
  const loadedKey = useRef<unknown>(null)
  useEffect(() => {
    if (cfgQ.isError && draft === null) setDraft(emptyConfig())
    if (!loaded || loadedKey.current === loaded || vehicles.length === 0) return
    loadedKey.current = loaded
    setDraft(pruneConfig(loaded, new Set(byId.keys())))
    setDirty(false)
  }, [loaded, vehicles.length, byId, cfgQ.isError, draft])

  useEffect(() => {
    if (!dirty) return
    const h = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [dirty])

  useEffect(() => {
    const h = () => setPageFull(document.fullscreenElement === root.current)
    document.addEventListener('fullscreenchange', h)
    return () => document.removeEventListener('fullscreenchange', h)
  }, [])

  const edit = useCallback((fn: (c: GroupConfig) => GroupConfig) => {
    setDraft((c) => (c ? fn(c) : c))
    setDirty(true)
  }, [])

  const winVehicles = useCallback((i: number) => (draft?.windows[i]?.vehicleIds ?? []).map((id) => byId.get(id)).filter((v): v is NonNullable<typeof v> => !!v), [draft, byId])

  // Rastro acumulado en el cliente (se pierde al recargar, igual que CMSV6). Tope por vehículo.
  useEffect(() => {
    if (!showTrail || !draft) return
    setTrails((prev) => {
      let next = prev
      for (let i = 0; i < windowCount(draft.grid); i++) {
        for (const v of winVehicles(i)) next = appendTrailPoint(next, i, v.id, v.live.lat, v.live.lng)
      }
      return next
    })
  }, [vehicles, showTrail, draft, winVehicles])
  useEffect(() => {
    if (!showTrail) setTrails({})
  }, [showTrail])

  const setIds = (i: number, ids: number[]) => {
    edit((c) => ({ ...c, windows: c.windows.map((w, k) => (k === i ? { ...w, vehicleIds: ids } : w)) }))
    setTrails((t) => pruneTrails(t, i, new Set(ids)))
  }
  const clearWindow = (i: number) => {
    setIds(i, [])
    edit((c) => ({ ...c, windows: c.windows.map((w, k) => (k === i ? { ...w, title: `Ventana ${i + 1}` } : w)) }))
    if (pinned === i) setPinned(null)
    if (fullWin === i) setFullWin(null)
  }

  const doSave = async () => {
    if (!draft) return
    const problem = validateConfig(draft)
    if (problem) {
      setConfirmSave(false)
      toast.error(problem)
      return
    }
    try {
      await save.mutateAsync(draft)
      setDirty(false)
      setConfirmSave(false)
      toast.success('Se guardaron tu distribución, los títulos y los vehículos de cada ventana.')
    } catch (e) {
      setConfirmSave(false)
      toast.error(e instanceof Error ? `No se pudo guardar la configuración: ${e.message}` : 'No se pudo guardar la configuración.')
    }
  }

  const togglePageFull = () => {
    const el = root.current
    if (!el) return
    if (document.fullscreenElement) void document.exitFullscreen?.()
    else void el.requestFullscreen?.().catch(() => toast.error('Tu navegador no permitió la pantalla completa.'))
  }

  // Arrastre de la ventana flotante por su cabecera.
  const onFloatPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!(e.target as HTMLElement).closest('[data-drag-handle]') || (e.target as HTMLElement).closest('button,input,select,a')) return
    const start = { px: e.clientX, py: e.clientY, x: floatBox.x, y: floatBox.y }
    const move = (ev: PointerEvent) =>
      setFloatBox((b) => ({ ...b, x: Math.max(0, start.x - (ev.clientX - start.px)), y: Math.max(0, start.y - (ev.clientY - start.py)) }))
    const up = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }

  if (isLoading || (cfgQ.isLoading && !draft)) {
    return (
      <div>
        <PageHeader title="Monitoreo por grupos" />
        <Skeleton className="h-96 w-full" />
      </div>
    )
  }
  if (isError) return <ErrorState title="No se pudo cargar la flota" message={error instanceof Error ? error.message : 'Intenta de nuevo.'} onRetry={refetchFleet} />
  if (vehicles.length === 0) return <EmptyState title="Sin vehículos" description="Tu cuenta no tiene vehículos asignados para monitorear." />
  if (!draft) return <Skeleton className="h-96 w-full" />

  const count = windowCount(draft.grid)
  const cols: CSSProperties = isDesktop ? { gridTemplateColumns: `repeat(${draft.grid}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${draft.grid}, minmax(0, 1fr))` } : {}

  const renderWindow = (i: number, extra?: { fullscreen?: boolean }) => (
    <GroupWindow
      key={`w${i}`}
      index={i}
      config={draft.windows[i]!}
      vehicles={winVehicles(i)}
      trails={trails}
      showTrail={showTrail}
      pinned={pinned === i}
      fullscreen={!!extra?.fullscreen}
      canFloat={isDesktop}
      onTitle={(title) => edit((c) => ({ ...c, windows: c.windows.map((w, k) => (k === i ? { ...w, title: cleanTitle(title) } : w)) }))}
      onVehicles={(ids) => setIds(i, ids)}
      onClose={() => setConfirmClear(i)}
      onTogglePin={() => setPinned((p) => (p === i ? null : i))}
      onToggleFullscreen={() => setFullWin((f) => (f === i ? null : i))}
    />
  )

  return (
    <div ref={root} className={cn('flex flex-col gap-3 bg-bg', pageFull && 'h-screen overflow-auto p-3')}>
      <PageHeader title="Monitoreo por grupos" description="Varias ventanas de mapa, cada una con los vehículos que elijas, en vivo." />
      <div className="flex flex-wrap items-end gap-3" role="toolbar" aria-label="Opciones del monitoreo por grupos">
        <div className="flex gap-1" role="group" aria-label="Número de ventanas">
          {GRIDS.map(({ side, label, icon: Icon }) => (
            <Button key={side} variant={draft.grid === side ? 'primary' : 'secondary'} aria-pressed={draft.grid === side} aria-label={label} title={label} onClick={() => edit((c) => ({ ...c, grid: side }))}>
              <Icon className="h-5 w-5" aria-hidden />
              <span className="hidden sm:inline">{side === 1 ? '1' : side === 2 ? '4' : '9'}</span>
            </Button>
          ))}
        </div>
        <label className="flex min-h-touch items-center gap-2 text-sm">
          <input type="checkbox" className="h-5 w-5 accent-[rgb(var(--accent))]" checked={showTrail} onChange={(e) => setShowTrail(e.target.checked)} />
          Dibujar el rastro de cada vehículo
        </label>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {dirty && <span className="text-sm text-warning" role="status">Hay cambios sin guardar</span>}
          <Button variant="secondary" onClick={togglePageFull} aria-label={pageFull ? 'Salir de pantalla completa' : 'Pantalla completa'}>
            {pageFull ? <Minimize className="h-5 w-5" aria-hidden /> : <Maximize className="h-5 w-5" aria-hidden />}
            <span className="hidden sm:inline">{pageFull ? 'Salir de pantalla completa' : 'Pantalla completa'}</span>
          </Button>
          <Button onClick={() => setConfirmSave(true)} disabled={!dirty}>
            <Save className="h-5 w-5" aria-hidden />
            Guardar distribución
          </Button>
        </div>
      </div>
      {cfgQ.isError && (
        <p role="alert" className="rounded border border-line bg-subtle px-3 py-2 text-sm">
          No se pudo leer tu configuración guardada; puedes armar una nueva.{' '}
          <button className="min-h-touch underline" onClick={() => void cfgQ.refetch()}>Reintentar</button>
        </p>
      )}
      {statusError && <p role="status" className="text-sm text-warning">No se pudo actualizar la posición de los vehículos; se muestran los últimos datos.</p>}

      <div className="grid grid-cols-1 gap-2 md:h-[calc(100dvh-15rem)] md:min-h-[480px]" style={cols}>
        {Array.from({ length: count }, (_, i) =>
          pinned === i && isDesktop ? (
            <div key={`ph${i}`} className="flex items-center justify-center rounded-lg border border-dashed border-line p-4 text-sm text-muted">
              «{draft.windows[i]!.title}» está en una ventana flotante.
            </div>
          ) : fullWin === i ? (
            <div key={`ph${i}`} className="flex items-center justify-center rounded-lg border border-dashed border-line p-4 text-sm text-muted">
              «{draft.windows[i]!.title}» está en pantalla completa.
            </div>
          ) : (
            <div key={`c${i}`} className="h-[22rem] md:h-auto md:min-h-0">{renderWindow(i)}</div>
          ),
        )}
      </div>

      {fullWin !== null && fullWin < count && (
        <div className="fixed inset-0 z-40 bg-bg p-2">{renderWindow(fullWin, { fullscreen: true })}</div>
      )}
      {pinned !== null && isDesktop && pinned < count && fullWin !== pinned && (
        <div
          className="fixed z-40 overflow-hidden rounded-lg shadow-pop"
          style={{ right: floatBox.x, bottom: floatBox.y, width: floatBox.w, height: floatBox.h, minWidth: FLOAT_MIN, minHeight: FLOAT_MIN, maxWidth: 1000, maxHeight: 700, resize: 'both' }}
          onPointerDown={onFloatPointerDown}
          onPointerUp={(e) => {
            const t = e.currentTarget
            setFloatBox((b) => (b.w === t.offsetWidth && b.h === t.offsetHeight ? b : { ...b, w: t.offsetWidth, h: t.offsetHeight }))
          }}
        >
          {renderWindow(pinned)}
        </div>
      )}

      <Dialog
        open={confirmSave}
        onClose={() => !save.isPending && setConfirmSave(false)}
        title="Guardar la distribución"
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmSave(false)} disabled={save.isPending}>Cancelar</Button>
            <Button loading={save.isPending} onClick={() => void doSave()}>Guardar distribución</Button>
          </>
        }
      >
        <p className="text-sm">Se reemplazará tu distribución guardada por {count === 1 ? 'una ventana' : `${count} ventanas`} con sus títulos y vehículos. Es una sola configuración por usuario.</p>
      </Dialog>
      <Dialog
        open={confirmClear !== null}
        onClose={() => setConfirmClear(null)}
        title="Vaciar ventana"
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmClear(null)}>Cancelar</Button>
            <Button variant="danger" onClick={() => { if (confirmClear !== null) clearWindow(confirmClear); setConfirmClear(null) }}>Vaciar ventana</Button>
          </>
        }
      >
        <p className="text-sm">
          Se quitarán los vehículos de «{confirmClear !== null ? draft.windows[confirmClear]?.title : ''}» y su rastro. No se guarda hasta que pulses «Guardar distribución».
        </p>
      </Dialog>
    </div>
  )
}
