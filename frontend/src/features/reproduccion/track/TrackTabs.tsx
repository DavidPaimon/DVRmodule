import { useMemo, useRef, useState, type ReactNode } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'
import { FileDown } from 'lucide-react'
import { cn } from '../../../shared/lib/cn'
import { mediaUrl } from '../../../shared/api/mediaUrl'
import { Button } from '../../../shared/ui/Button'
import { DataTable, type Column } from '../../../shared/ui/DataTable'
import { EmptyState } from '../../../shared/ui/EmptyState'
import { Input } from '../../../shared/ui/Input'
import { Select } from '../../../shared/ui/Select'
import { toast } from '../../../shared/ui/toastStore'
import { exportTrackServer } from '../api/track'
import { friendlyError } from '../api/errors'
import { formatDuration, formatLocal } from '../lib/dates'
import { safeFileName, saveBlob, toCsv } from '../lib/download'
import {
  ALARM_TABS, COMPARE_OPS, DATA_FILTERS, applyDataFilter, detectLost, groupDriverSigns, mergeAlarms, mergeResend, pointsToRows,
  type CompareOp, type DataFilterKind,
} from './analysis'
import type { RangeRow, StopRange, TrackPoint, TrackQuery } from './types'

const f2 = (n: number | null | undefined) => (n === null || n === undefined ? '-' : n.toFixed(2).replace('.', ','))
const km = (m: number | null) => (m === null ? '-' : f2(m / 1000))
const t = (ms: number) => formatLocal(new Date(ms), true)

export interface TrackTabsProps {
  points: TrackPoint[]
  stops: StopRange[]
  query: TrackQuery
  cacheKey: string
  searching: boolean
  currentIndex: number
  onSelectIndex: (i: number) => void
  onFocusStop: (i: number) => void
}

type TabId = 'points' | 'stops' | 'alarms' | 'speed' | 'data' | 'captures' | 'drivers'

export function TrackTabs(props: TrackTabsProps) {
  const [tab, setTab] = useState<TabId>('points')
  const tabs: Array<{ id: TabId; label: string }> = [
    { id: 'points', label: 'Puntos' },
    { id: 'stops', label: 'Paradas' },
    { id: 'alarms', label: 'Alarmas' },
    { id: 'speed', label: 'Velocidad' },
    { id: 'data', label: 'Filtros de datos' },
    { id: 'captures', label: 'Capturas' },
    { id: 'drivers', label: 'Conductor' },
  ]
  return (
    <div>
      <div role="tablist" aria-label="Detalle del recorrido" className="flex gap-1 overflow-x-auto border-b border-line">
        {tabs.map((x) => (
          <button key={x.id} role="tab" aria-selected={tab === x.id} onClick={() => setTab(x.id)} className={cn('min-h-touch shrink-0 border-b-2 px-4 text-sm font-medium', tab === x.id ? 'border-accent text-fg' : 'border-transparent text-muted hover:text-fg')}>
            {x.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" className="pt-3">
        {tab === 'points' && <PointsTab {...props} />}
        {tab === 'stops' && <StopsTab {...props} />}
        {tab === 'alarms' && <AlarmsTab {...props} />}
        {tab === 'speed' && <SpeedTab {...props} />}
        {tab === 'data' && <DataTab {...props} />}
        {tab === 'captures' && <CapturesTab {...props} />}
        {tab === 'drivers' && <DriversTab {...props} />}
      </div>
    </div>
  )
}

interface ExportSpec {
  name: string
  headers: string[]
  rows: unknown[][]
  /** `tableType` del servidor; null = sin exportación del servidor. */
  tableType: number | string | null
  filter?: { fType: number; fMin: number; fMax: number }
}

function Toolbar({ spec, query, cacheKey, searching, children }: { spec: ExportSpec; query: TrackQuery; cacheKey: string; searching: boolean; children?: ReactNode }) {
  const [busy, setBusy] = useState<string | null>(null)
  const done = useRef(new Set<string>())
  const file = (ext: string) => safeFileName(`${query.plate}-${spec.name}.${ext}`)

  const csv = () => {
    saveBlob(new Blob([toCsv(spec.headers, spec.rows)], { type: 'text/csv;charset=utf-8' }), file('csv'))
    toast.success(`Se exportaron ${spec.rows.length} filas a CSV.`)
  }
  const server = async (kind: 1 | 3) => {
    if (spec.tableType === null || busy) return
    const key = `${spec.tableType}|${kind}|${spec.filter?.fMin ?? ''}|${spec.filter?.fMax ?? ''}|${cacheKey}`
    if (done.current.has(key)) {
      toast.info('Ya exportaste esta tabla con esta búsqueda. Cambia el filtro o busca de nuevo para exportar otra vez.')
      return
    }
    setBusy(kind === 1 ? 'xls' : 'pdf')
    try {
      const blob = await exportTrackServer({ q: query, cacheKey, tableType: spec.tableType, exportType: kind, filter: spec.filter })
      saveBlob(blob, file(kind === 1 ? 'xls' : 'pdf'))
      done.current.add(key)
      toast.success(`Se descargó ${file(kind === 1 ? 'xls' : 'pdf')}.`)
    } catch (e) {
      toast.error(`No se pudo exportar. ${friendlyError(e)}`)
    } finally {
      setBusy(null)
    }
  }
  const canServer = spec.tableType !== null && !!cacheKey && !searching
  return (
    <div className="mb-3 flex flex-wrap items-end gap-2">
      <div className="flex min-w-0 flex-1 flex-wrap items-end gap-3">{children}</div>
      <Button variant="secondary" onClick={csv} disabled={spec.rows.length === 0}><FileDown aria-hidden className="h-4 w-4" />Exportar CSV</Button>
      <Button variant="secondary" onClick={() => void server(1)} disabled={!canServer} loading={busy === 'xls'} title={spec.tableType === null ? 'Esta tabla no se exporta desde el servidor' : !canServer ? 'Termina la búsqueda para exportar' : undefined}>Excel</Button>
      <Button variant="secondary" onClick={() => void server(3)} disabled={!canServer} loading={busy === 'pdf'} title={spec.tableType === null ? 'Esta tabla no se exporta desde el servidor' : undefined}>PDF</Button>
    </div>
  )
}

/* ----------------------------- Puntos (virtualizada) ----------------------------- */

const COLS = 'grid-cols-[3.5rem_10.5rem_5rem_5.5rem_1fr_9rem]'

function PointsTab(p: TrackTabsProps) {
  const [onlyAlarms, setOnlyAlarms] = useState(false)
  const rows = useMemo(() => (onlyAlarms ? p.points.filter((x) => x.alarmTypes.length > 0) : p.points), [p.points, onlyAlarms])
  const ref = useRef<HTMLDivElement>(null)
  const virt = useVirtualizer({ count: rows.length, getScrollElement: () => ref.current, estimateSize: () => 44, overscan: 12 })
  const spec: ExportSpec = { name: 'puntos', headers: ['N', 'Hora', 'Velocidad km/h', 'Km', 'Latitud', 'Longitud', 'Dirección', 'Alarmas', 'Conductor'], rows: pointsToRows(rows), tableType: 1 }
  return (
    <div>
      <Toolbar spec={spec} query={p.query} cacheKey={p.cacheKey} searching={p.searching}>
        <label className="flex min-h-touch items-center gap-2 text-sm">
          <input type="checkbox" className="h-5 w-5 accent-[rgb(var(--accent))]" checked={onlyAlarms} onChange={(e) => setOnlyAlarms(e.target.checked)} />
          Solo puntos con alarma
        </label>
      </Toolbar>
      {rows.length === 0 ? (
        <EmptyState title="Sin puntos" description={onlyAlarms ? 'Ningún punto del recorrido tiene alarma.' : 'No hay puntos para mostrar.'} />
      ) : (
        <div className="overflow-x-auto rounded border border-line">
          <div className="min-w-[44rem]">
            <div role="row" className={cn('grid gap-2 border-b border-line bg-subtle px-3 py-2 text-xs font-semibold', COLS)}>
              <span>N.º</span><span>Hora</span><span>Km/h</span><span>Km</span><span>Posición</span><span>Alarma</span>
            </div>
            <div ref={ref} className="h-80 overflow-y-auto" role="table" aria-label="Puntos del recorrido" aria-rowcount={rows.length}>
              <div style={{ height: virt.getTotalSize(), position: 'relative' }}>
                {virt.getVirtualItems().map((v) => {
                  const r = rows[v.index]!
                  const active = r.index === p.currentIndex
                  return (
                    <button
                      key={r.index}
                      role="row"
                      type="button"
                      onClick={() => p.onSelectIndex(r.index)}
                      aria-current={active ? 'true' : undefined}
                      style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: v.size, transform: `translateY(${v.start}px)` }}
                      className={cn('grid items-center gap-2 border-b border-line px-3 text-left text-sm', COLS, active ? 'bg-subtle font-medium' : 'hover:bg-subtle')}
                    >
                      <span className="tabular-nums">{r.index + 1}</span>
                      <span className="tabular-nums">{formatLocal(new Date(r.timeMs), true)}</span>
                      <span className="tabular-nums">{r.speed.toFixed(0)}</span>
                      <span className="tabular-nums">{km(r.rangeKm)}</span>
                      <span className="truncate" title={r.address}>{r.valid ? r.address || `${r.lat.toFixed(5)}, ${r.lng.toFixed(5)}` : 'Sin posición válida'}</span>
                      <span className="truncate">{r.alarmTypes.length ? `Alarma ${r.alarmTypes.join(', ')}` : '-'}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

/* ----------------------------- Paradas ----------------------------- */

function StopsTab(p: TrackTabsProps) {
  const cols: Column<StopRange>[] = [
    { key: 'i', header: 'N.º', render: (s) => s.index, sortValue: (s) => s.index },
    { key: 'b', header: 'Inicio', primary: true, render: (s) => t(s.begin), sortValue: (s) => s.begin },
    { key: 'e', header: 'Fin', render: (s) => t(s.end) },
    { key: 'd', header: 'Duración', render: (s) => formatDuration(s.durationSec), sortValue: (s) => s.durationSec },
    { key: 'a', header: 'Acumulado', render: (s) => formatDuration(s.accumulatedSec) },
    { key: 'k', header: 'Km', render: (s) => f2(s.km) },
    { key: 'p', header: 'Posición', render: (s) => <button type="button" className="min-h-touch text-left text-accent underline" onClick={() => { p.onSelectIndex(s.startIdx); p.onFocusStop(s.startIdx) }}>{s.address || 'Ver en el mapa'}</button> },
  ]
  const spec: ExportSpec = { name: 'paradas', headers: ['N', 'Inicio', 'Fin', 'Duración (s)', 'Acumulado (s)', 'Km', 'Posición'], rows: p.stops.map((s) => [s.index, t(s.begin), t(s.end), s.durationSec, s.accumulatedSec, f2(s.km), s.address]), tableType: 2 }
  return (
    <div>
      <Toolbar spec={spec} query={p.query} cacheKey={p.cacheKey} searching={p.searching} />
      <DataTable caption="Paradas del recorrido" columns={cols} rows={p.stops} rowKey={(s) => String(s.index)} pageSize={20} emptyTitle="Sin paradas" emptyDescription="No hay paradas con la duración mínima elegida. Puedes bajarla en «Más opciones»." />
    </div>
  )
}

/* ----------------------------- Rangos genéricos ----------------------------- */

function rangeColumns(p: TrackTabsProps, withSpeed = false): Column<RangeRow>[] {
  return [
    { key: 'i', header: 'N.º', render: (r) => r.index },
    { key: 'b', header: 'Inicio', primary: true, render: (r) => <button type="button" className="min-h-touch text-left text-accent underline" onClick={() => p.onSelectIndex(r.startIdx)}>{t(r.begin)}</button>, sortValue: (r) => r.begin },
    { key: 'e', header: 'Fin', render: (r) => t(r.end) },
    { key: 'd', header: 'Duración', render: (r) => formatDuration(r.durationSec), sortValue: (r) => r.durationSec },
    ...(withSpeed ? [{ key: 'v', header: 'Velocidad máx. (km/h)', render: (r: RangeRow) => (r.maxSpeed ?? 0).toFixed(0), sortValue: (r: RangeRow) => r.maxSpeed ?? 0 }] : []),
    { key: 'k', header: 'Km', render: (r) => f2(r.km) },
    { key: 'sa', header: 'Posición inicial', render: (r) => r.startAddress || '-' },
    { key: 'ea', header: 'Posición final', render: (r) => r.endAddress || '-' },
  ]
}
const rangeExport = (rows: RangeRow[]) => [['N', 'Inicio', 'Fin', 'Duración (s)', 'Km', 'Posición inicial', 'Posición final'], rows.map((r) => [r.index, t(r.begin), t(r.end), r.durationSec, f2(r.km), r.startAddress, r.endAddress])] as const

function AlarmsTab(p: TrackTabsProps) {
  const [type, setType] = useState<string>(ALARM_TABS[0].id)
  const rows = useMemo(() => mergeAlarms(p.points, type), [p.points, type])
  const [h, body] = rangeExport(rows)
  const idx = ALARM_TABS.findIndex((a) => a.id === type)
  const spec: ExportSpec = { name: `alarma-${type}`, headers: [...h], rows: [...body], tableType: 5 + Math.max(0, idx) }
  return (
    <div>
      <Toolbar spec={spec} query={p.query} cacheKey={p.cacheKey} searching={p.searching}>
        <Select label="Tipo de alarma" value={type} onChange={(e) => setType(e.target.value)} options={ALARM_TABS.map((a) => ({ value: a.id, label: a.label }))} className="min-w-56" />
      </Toolbar>
      <DataTable caption="Alarmas del recorrido" columns={rangeColumns(p, type === '11' || type === '428')} rows={rows} rowKey={(r) => String(r.index)} pageSize={20} emptyTitle="Sin alarmas de este tipo" emptyDescription="En este recorrido no hubo alarmas de este tipo." />
    </div>
  )
}

/* ----------------------------- Velocidad ----------------------------- */

function SpeedTab(p: TrackTabsProps) {
  const pts = p.points
  const W = 800
  const H = 200
  const max = Math.max(10, ...pts.map((x) => x.speed))
  const step = Math.max(1, Math.ceil(pts.length / 600))
  const sampled = pts.filter((_, i) => i % step === 0)
  const x = (i: number) => (pts.length > 1 ? (i / (pts.length - 1)) * W : 0)
  const y = (s: number) => H - (s / max) * H
  const path = sampled.map((q, i) => `${i === 0 ? 'M' : 'L'}${x(q.index).toFixed(1)},${y(q.speed).toFixed(1)}`).join(' ')
  const buckets = useMemo(() => {
    const m = new Map<string, { max: number; sum: number; n: number }>()
    for (const q of pts) {
      const d = new Date(q.timeMs)
      const key = `${formatLocal(new Date(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()))}`
      const b = m.get(key) ?? { max: 0, sum: 0, n: 0 }
      b.max = Math.max(b.max, q.speed)
      b.sum += q.speed
      b.n++
      m.set(key, b)
    }
    return [...m.entries()].map(([k, b]) => ({ k, max: b.max, avg: b.sum / b.n }))
  }, [pts])
  if (pts.length === 0) return <EmptyState title="Sin datos de velocidad" />
  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs text-muted">La velocidad se grafica por punto. Toca la curva para ir a ese punto del recorrido.</p>
      <svg
        viewBox={`0 0 ${W} ${H + 20}`}
        className="h-52 w-full rounded border border-line"
        role="img"
        aria-label={`Curva de velocidad: máxima ${max.toFixed(0)} km/h en ${pts.length} puntos. Hay una tabla equivalente debajo.`}
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect()
          p.onSelectIndex(Math.round(((e.clientX - r.left) / (r.width || 1)) * (pts.length - 1)))
        }}
      >
        <path d={path} fill="none" stroke="rgb(var(--accent))" strokeWidth={2} vectorEffect="non-scaling-stroke" />
        <line x1={x(p.currentIndex)} x2={x(p.currentIndex)} y1={0} y2={H} stroke="currentColor" strokeWidth={1.5} strokeDasharray="4 3" vectorEffect="non-scaling-stroke" />
        <text x={4} y={12} fontSize={12} fill="currentColor">{max.toFixed(0)} km/h</text>
        <text x={4} y={H + 14} fontSize={12} fill="currentColor">0</text>
      </svg>
      <details>
        <summary className="min-h-touch cursor-pointer py-2 text-sm font-medium">Ver como tabla (por hora)</summary>
        <DataTable
          caption="Velocidad por hora"
          rows={buckets}
          rowKey={(b) => b.k}
          pageSize={24}
          columns={[
            { key: 'k', header: 'Hora', primary: true, render: (b) => b.k },
            { key: 'm', header: 'Máxima (km/h)', render: (b) => b.max.toFixed(0), sortValue: (b) => b.max },
            { key: 'a', header: 'Promedio (km/h)', render: (b) => b.avg.toFixed(0), sortValue: (b) => b.avg },
          ]}
        />
      </details>
    </div>
  )
}

/* ----------------------------- Filtros de datos / anomalías ----------------------------- */

type DataKind = DataFilterKind | 'resend' | 'lost'

function DataTab(p: TrackTabsProps) {
  const [kind, setKind] = useState<DataKind>('resend')
  const [op, setOp] = useState<CompareOp>('gte')
  const [min, setMin] = useState('0')
  const [max, setMax] = useState('0')
  const [applied, setApplied] = useState({ op: 'gte' as CompareOp, min: 0, max: 0 })
  const isFilter = kind !== 'resend' && kind !== 'lost'
  const unit = DATA_FILTERS.find((d) => d.id === kind)?.unit ?? ''
  const result = useMemo(() => {
    if (kind === 'resend') return { rows: mergeResend(p.points), pointRows: [] as TrackPoint[] }
    if (kind === 'lost') return { rows: detectLost(p.points), pointRows: [] as TrackPoint[] }
    return applyDataFilter(kind, applied.op, applied.min, applied.max, p.points, p.stops)
  }, [kind, applied, p.points, p.stops])
  const tableType = kind === 'resend' ? 4 : kind === 'lost' ? 9 : 10 + DATA_FILTERS.findIndex((d) => d.id === kind)
  const [h, body] = result.pointRows.length ? [['N', 'Hora', 'Velocidad km/h'], result.pointRows.map((q) => [q.index + 1, t(q.timeMs), q.speed])] : rangeExport(result.rows)
  const spec: ExportSpec = { name: `datos-${kind}`, headers: [...h], rows: [...body], tableType, filter: isFilter ? { fType: COMPARE_OPS.findIndex((o) => o.id === applied.op) + 1, fMin: applied.min, fMax: applied.max } : undefined }
  const digits = (s: string) => s.replace(/\D/g, '').slice(0, 7)
  return (
    <div>
      <Toolbar spec={spec} query={p.query} cacheKey={p.cacheKey} searching={p.searching}>
        <Select label="Qué revisar" value={kind} onChange={(e) => setKind(e.target.value as DataKind)} className="min-w-56" options={[{ value: 'resend', label: 'Puntos reenviados' }, { value: 'lost', label: 'Recorrido discontinuo' }, ...DATA_FILTERS.map((d) => ({ value: d.id, label: d.label }))]} />
        {isFilter && (
          <>
            <Select label="Condición" value={op} onChange={(e) => setOp(e.target.value as CompareOp)} options={COMPARE_OPS.map((o) => ({ value: o.id, label: o.label }))} />
            <Input label={op === 'range' ? `Mínimo (${unit})` : `Valor (${unit})`} inputMode="numeric" value={min} onChange={(e) => setMin(digits(e.target.value))} className="w-28" />
            {op === 'range' && <Input label={`Máximo (${unit})`} inputMode="numeric" value={max} onChange={(e) => setMax(digits(e.target.value))} className="w-28" />}
            <Button onClick={() => setApplied({ op, min: Number(min) || 0, max: Number(max) || 0 })}>Aplicar filtro</Button>
          </>
        )}
      </Toolbar>
      {result.pointRows.length > 0 || kind === 'speed' || kind === 'recv' ? (
        <DataTable
          caption="Puntos filtrados"
          rows={result.pointRows}
          rowKey={(q) => String(q.index)}
          pageSize={20}
          emptyTitle="Ningún punto cumple el filtro"
          columns={[
            { key: 'i', header: 'N.º', render: (q) => q.index + 1 },
            { key: 't', header: 'Hora', primary: true, render: (q) => <button type="button" className="min-h-touch text-accent underline" onClick={() => p.onSelectIndex(q.index)}>{t(q.timeMs)}</button> },
            { key: 'v', header: 'Km/h', render: (q) => q.speed.toFixed(0), sortValue: (q) => q.speed },
            { key: 'p', header: 'Posición', render: (q) => q.address || '-' },
          ]}
        />
      ) : (
        <DataTable caption="Resultado del filtro" columns={rangeColumns(p)} rows={result.rows} rowKey={(r) => String(r.index)} pageSize={20} emptyTitle="Sin resultados" emptyDescription="Ningún tramo cumple esta condición." />
      )}
    </div>
  )
}

/* ----------------------------- Capturas ----------------------------- */

function CapturesTab(p: TrackTabsProps) {
  const items = useMemo(() => p.points.flatMap((q) => q.captures.map((c) => ({ c, q }))), [p.points])
  const spec: ExportSpec = { name: 'capturas', headers: ['Hora', 'Tipo', 'Canal', 'Archivo', 'Tamaño MB'], rows: items.map(({ c }) => [c.time, c.fileType === 1 ? 'Alarma' : 'Normal', c.channel + 1, c.path, (c.size / 1048576).toFixed(3)]), tableType: 3 }
  return (
    <div>
      <Toolbar spec={spec} query={p.query} cacheKey={p.cacheKey} searching={p.searching} />
      {items.length === 0 ? (
        <EmptyState title="Sin capturas" description="El equipo no registró fotos ni videos de captura en este recorrido." />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.slice(0, 60).map(({ c, q }, i) => (
            <li key={`${c.path}-${i}`} className="flex flex-col gap-2 rounded border border-line p-3 text-sm">
              {c.mediaType === 0 && c.path && (
                <img loading="lazy" alt={`Captura del canal ${c.channel + 1} a las ${c.time}`} className="aspect-video w-full rounded bg-subtle object-cover" src={mediaUrl('image', { devIdno: c.devIdno || q.devIdno, path: c.path, length: c.length, offset: c.offset, mtype: 1, name: 'captura.jpg' })} />
              )}
              <span>{c.mediaType === 1 ? 'Video' : 'Foto'} · {c.fileType === 1 ? `Alarma ${c.alarmType}` : 'Normal'}</span>
              <span className="text-muted">Canal {c.channel + 1} · {c.time}</span>
              <Button variant="secondary" onClick={() => p.onSelectIndex(q.index)}>Ver posición en el mapa</Button>
            </li>
          ))}
        </ul>
      )}
      {items.length > 60 && <p className="mt-2 text-sm text-muted">Se muestran las primeras 60 de {items.length}. Exporta para ver todas.</p>}
    </div>
  )
}

/* ----------------------------- Conductor ----------------------------- */

function DriversTab(p: TrackTabsProps) {
  const rows = useMemo(() => groupDriverSigns(p.points), [p.points])
  const spec: ExportSpec = { name: 'conductor', headers: ['N', 'Conductor', 'Inicio', 'Fin', 'Duración (s)', 'Km'], rows: rows.map((r) => [r.index, r.driver, t(r.begin), t(r.end), r.durationSec, f2(r.km)]), tableType: 15 }
  return (
    <div>
      <Toolbar spec={spec} query={p.query} cacheKey={p.cacheKey} searching={p.searching} />
      <DataTable
        caption="Fichaje de conductor"
        rows={rows}
        rowKey={(r) => String(r.index)}
        pageSize={20}
        emptyTitle="Sin fichaje de conductor"
        emptyDescription="El equipo no informó conductor durante este recorrido."
        columns={[
          { key: 'i', header: 'N.º', render: (r) => r.index },
          { key: 'd', header: 'Conductor', primary: true, render: (r) => r.driver || '-' },
          { key: 'b', header: 'Entrada', render: (r) => <button type="button" className="min-h-touch text-accent underline" onClick={() => p.onSelectIndex(r.startIdx)}>{t(r.begin)}</button> },
          { key: 'e', header: 'Salida', render: (r) => t(r.end) },
          { key: 'u', header: 'Duración', render: (r) => formatDuration(r.durationSec) },
          { key: 'k', header: 'Km', render: (r) => f2(r.km) },
        ]}
      />
    </div>
  )
}
