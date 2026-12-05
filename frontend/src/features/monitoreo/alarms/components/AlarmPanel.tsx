import { useEffect, useMemo, useState } from 'react'
import { AlertCircle, Columns3, Eraser, Pencil, Search, Trash2 } from 'lucide-react'
import { Button } from '../../../../shared/ui/Button'
import { Checkbox } from '../../../../shared/ui/Checkbox'
import { Dialog } from '../../../../shared/ui/Dialog'
import { EmptyState } from '../../../../shared/ui/EmptyState'
import { Input } from '../../../../shared/ui/Input'
import { cn } from '../../../../shared/lib/cn'
import { normalize } from '../../../../shared/lib/normalize'
import { toast } from '../../../../shared/ui/toastStore'
import { useLocationContext } from '../../location/slots'
import { categoryOf, MAIN_LABELS, MAIN_ORDER, SUB_LABELS } from '../catalog/catalog'
import { useAlarmConfig } from '../config'
import { alarmEngine } from '../engine'
import { useFeedStatus } from '../feedStore'
import { rowSearchText } from '../present'
import { useAlarmRev } from '../useAlarmRev'
import type { AlarmEvent, AlarmRow, MainCategory } from '../types'
import { AlarmDetailSheet } from './AlarmDetailSheet'
import { AlarmTools } from './AlarmTools'
import { COLUMNS } from '../columns'
import { AlarmTable } from './AlarmTable'
import { HandleDialog } from './HandleDialog'
import { NoticeList } from './NoticeList'

type Tab = MainCategory | 'notices' | 'control'

const store = {
  get<T>(key: string, fallback: T): T {
    try {
      const raw = localStorage.getItem(key)
      return raw === null ? fallback : (JSON.parse(raw) as T)
    } catch {
      return fallback
    }
  },
  set(key: string, value: unknown) {
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch {
      /* sin almacenamiento */
    }
  },
}

/** Pestaña inferior "Alarmas" de Monitoreo: categorías, filtros, tabla virtualizada, detalle y atención. */
export function AlarmPanel() {
  const rev = useAlarmRev()
  const cfg = useAlarmConfig()
  const feed = useFeedStatus()
  const { allVehicles, select, isMobile } = useLocationContext()
  const [tab, setTabState] = useState<Tab>(() => store.get<Tab>('alarmas.tab', 'safety'))
  const [sub, setSub] = useState('all')
  const [query, setQueryState] = useState(() => store.get('alarmas.query', ''))
  const [hidden, setHidden] = useState<Set<string>>(() => new Set(store.get<string[]>('alarmas.hiddenCols', [])))
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [detail, setDetail] = useState<string | null>(null)
  const [handling, setHandling] = useState<AlarmEvent[] | null>(null)
  const [columnsOpen, setColumnsOpen] = useState(false)
  const [confirmClear, setConfirmClear] = useState(false)

  const setTab = (t: Tab) => {
    setTabState(t)
    setSub('all')
    setSelected(new Set())
    store.set('alarmas.tab', t)
  }
  const setQuery = (q: string) => {
    setQueryState(q)
    store.set('alarmas.query', q)
  }
  const isCategory = tab !== 'notices' && tab !== 'control'

  useEffect(() => {
    alarmEngine.setViewing(isCategory ? (tab as MainCategory) : null)
    return () => alarmEngine.setViewing(null)
  }, [tab, isCategory])

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const all = useMemo(() => alarmEngine.getRows(), [rev])
  const pendingByMain = useMemo(() => {
    const m = new Map<MainCategory, number>()
    for (const r of all) m.set(r.main, (m.get(r.main) ?? 0) + r.armSum - r.armSumHandled)
    return m
  }, [all])
  const inTab = useMemo(() => (isCategory ? all.filter((r) => r.main === tab) : []), [all, tab, isCategory])
  const subCounts = useMemo(() => {
    const m = new Map<string, number>()
    for (const r of inTab) {
      const s = categoryOf(r.last.stType).sub
      m.set(s, (m.get(s) ?? 0) + 1)
    }
    return m
  }, [inTab])
  const rows = useMemo(() => {
    const q = normalize(query)
    return inTab.filter((r) => (sub === 'all' || categoryOf(r.last.stType).sub === sub) && (!q || normalize(rowSearchText(r.plate, r.company, r.last)).includes(q)))
  }, [inTab, sub, query])

  const locate = (r: AlarmRow) => {
    if (r.vehicleId !== null) select(r.vehicleId)
  }
  const locateDev = (dev: string) => {
    const v = allVehicles.find((x) => x.devIdnos.includes(dev))
    if (v) select(v.id)
  }
  const unhandledOf = (keys: string[]): AlarmEvent[] => keys.flatMap((k) => alarmEngine.eventsOfRow(k)).filter((e) => !e.handled)
  const handleRows = (keys: string[]) => {
    const ev = unhandledOf(keys)
    if (ev.length === 0) return toast.info('Elige filas con alarmas sin atender.')
    setHandling(ev)
  }
  const toggleHidden = (id: string, show: boolean) =>
    setHidden((h) => {
      const n = new Set(h)
      if (show) n.delete(id)
      else if (COLUMNS.filter((c) => !n.has(c.id)).length > 1) n.add(id)
      else toast.info('Deja al menos una columna visible.')
      store.set('alarmas.hiddenCols', [...n])
      return n
    })

  const subs = [...subCounts.keys()].sort((a, b) => (SUB_LABELS[a] ?? a).localeCompare(SUB_LABELS[b] ?? b, 'es'))
  const notices = alarmEngine.notices
  const control = alarmEngine.control
  void rev

  return (
    <div className="flex h-full min-h-0 flex-col gap-2">
      {feed.error && (
        <p role="status" className="flex items-start gap-2 rounded bg-subtle px-3 py-2 text-sm">
          <AlertCircle aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
          <span>No se pudieron leer las alarmas nuevas: {feed.error}. Se reintenta solo.</span>
        </p>
      )}
      <AlarmTools onTalk={locateDev} />
      <div role="tablist" aria-label="Categorías de alarmas" className="flex shrink-0 gap-1 overflow-x-auto border-b border-line">
        {MAIN_ORDER.filter((m) => m !== 'clock' || (pendingByMain.get('clock') ?? 0) > 0 || tab === 'clock').map((m) => {
          const n = pendingByMain.get(m) ?? 0
          const unread = alarmEngine.unread.has(m)
          return (
            <button key={m} role="tab" aria-selected={tab === m} onClick={() => setTab(m)} className={cn('min-h-touch shrink-0 border-b-2 px-3 text-sm font-medium', tab === m ? 'border-accent text-fg' : 'border-transparent text-muted hover:text-fg')}>
              {MAIN_LABELS[m]}
              {n > 0 && <span className="ml-1.5 rounded bg-subtle px-1.5 text-xs">{n}</span>}
              {unread && <span className="sr-only"> (hay alarmas nuevas)</span>}
              {unread && <span aria-hidden className="ml-1 text-danger">●</span>}
            </button>
          )
        })}
        {(['notices', 'control'] as const).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={cn('min-h-touch shrink-0 border-b-2 px-3 text-sm font-medium', tab === t ? 'border-accent text-fg' : 'border-transparent text-muted hover:text-fg')}>
            {t === 'notices' ? 'Avisos' : 'Rostros y placas'}
            {(t === 'notices' ? notices.length : control.length) > 0 && <span className="ml-1.5 rounded bg-subtle px-1.5 text-xs">{t === 'notices' ? notices.length : control.length}</span>}
          </button>
        ))}
      </div>

      {tab === 'notices' && <NoticeList items={notices} empty="Aquí aparecen inspecciones, cambios de nivel de riesgo, video compartido y solicitudes de conversación." onClear={() => alarmEngine.clearNotices('notices')} onLocate={locateDev} />}
      {tab === 'control' && <NoticeList items={control} empty="Aquí aparecen las coincidencias con listas de control de rostros y placas." onClear={() => alarmEngine.clearNotices('control')} onLocate={locateDev} />}

      {isCategory && (
        <>
          <div className="flex shrink-0 flex-wrap items-end gap-2">
            <Input label="Buscar" className="min-w-40 flex-1 sm:max-w-xs" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Placa, empresa o tipo" trailing={<Search aria-hidden className="mr-3 h-4 w-4 text-muted" />} />
            <div className="flex flex-wrap gap-2">
              {cfg.perms.canHandle && (
                <Button variant="secondary" onClick={() => handleRows([...selected])}>
                  <Pencil className="h-4 w-4" aria-hidden /> Atender{selected.size > 0 ? ` (${selected.size})` : ' seleccionadas'}
                </Button>
              )}
              <Button
                variant="secondary"
                onClick={() => {
                  const n = alarmEngine.clearProcessed(tab as MainCategory)
                  toast.info(n === 0 ? 'No hay alarmas atendidas para quitar.' : `Se quitaron ${n} alarmas atendidas de la lista.`)
                  setSelected(new Set())
                }}
              >
                <Eraser className="h-4 w-4" aria-hidden /> Quitar atendidas
              </Button>
              <Button variant="secondary" disabled={inTab.length === 0} onClick={() => setConfirmClear(true)}>
                <Trash2 className="h-4 w-4" aria-hidden /> Limpiar lista
              </Button>
              {!isMobile && (
                <Button variant="secondary" onClick={() => setColumnsOpen(true)}>
                  <Columns3 className="h-4 w-4" aria-hidden /> Columnas
                </Button>
              )}
            </div>
          </div>
          {subs.length > 1 && (
            <div role="group" aria-label="Subcategoría" className="flex shrink-0 gap-1 overflow-x-auto">
              {['all', ...subs].map((s) => (
                <button key={s} aria-pressed={sub === s} onClick={() => setSub(s)} className={cn('min-h-touch shrink-0 rounded border px-3 text-sm', sub === s ? 'border-accent font-medium' : 'border-line text-muted hover:text-fg')}>
                  {s === 'all' ? 'Todas' : (SUB_LABELS[s] ?? s)}
                  {s !== 'all' && <span className="ml-1 text-xs">{subCounts.get(s)}</span>}
                </button>
              ))}
            </div>
          )}
          {rows.length === 0 ? (
            <EmptyState
              icon={<Search className="h-8 w-8" />}
              title={inTab.length === 0 ? 'Sin alarmas en esta categoría' : 'Ninguna alarma coincide'}
              description={inTab.length === 0 ? 'Las alarmas nuevas aparecen aquí solas, sin recargar.' : 'Cambia la búsqueda o la subcategoría.'}
              action={inTab.length > 0 ? <Button variant="secondary" onClick={() => { setQuery(''); setSub('all') }}>Quitar filtros</Button> : undefined}
            />
          ) : (
            <AlarmTable
              rows={rows}
              main={tab as MainCategory}
              hidden={hidden}
              selected={selected}
              isMobile={isMobile}
              onToggle={(k) => setSelected((p) => { const n = new Set(p); if (n.has(k)) n.delete(k); else n.add(k); return n })}
              onToggleAll={(on) => setSelected(on ? new Set(rows.map((r) => r.key)) : new Set())}
              onDetail={(r) => setDetail(r.key)}
              onHandle={cfg.perms.canHandle ? (r) => handleRows([r.key]) : undefined}
              onLocate={locate}
            />
          )}
        </>
      )}

      <AlarmDetailSheet rowKey={detail} onClose={() => setDetail(null)} />
      {handling && <HandleDialog events={handling} onClose={() => setHandling(null)} onDone={() => setSelected(new Set())} />}
      <Dialog
        open={columnsOpen}
        onClose={() => setColumnsOpen(false)}
        title="Columnas de la tabla"
        footer={<Button onClick={() => setColumnsOpen(false)}>Listo</Button>}
      >
        {COLUMNS.map((c) => (
          <Checkbox key={c.id} label={c.label} checked={!hidden.has(c.id)} onChange={(e) => toggleHidden(c.id, e.target.checked)} />
        ))}
      </Dialog>
      <Dialog
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        title="Limpiar la lista"
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmClear(false)}>
              Cancelar
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                const n = alarmEngine.clearAll(tab as MainCategory)
                setConfirmClear(false)
                setSelected(new Set())
                toast.info(`Se quitaron ${n} alarmas de ${MAIN_LABELS[tab as MainCategory]}.`)
              }}
            >
              Limpiar lista
            </Button>
          </>
        }
      >
        <p className="text-sm">
          Se quitarán de esta pantalla las {inTab.reduce((s, r) => s + r.guids.length, 0)} alarmas de <strong>{isCategory ? MAIN_LABELS[tab as MainCategory] : ''}</strong>. No se borran del servidor ni cambian su estado de atención.
        </p>
      </Dialog>
    </div>
  )
}
