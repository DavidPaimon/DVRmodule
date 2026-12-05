import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Filter, Lock, Search } from 'lucide-react'
import { ApiError } from '../../shared/api/ApiError'
import { Button } from '../../shared/ui/Button'
import { DateRangePicker } from '../../shared/ui/DateRangePicker'
import { validateRange, type DateRange } from '../../shared/ui/dateRange'
import { Drawer } from '../../shared/ui/Drawer'
import { EmptyState } from '../../shared/ui/EmptyState'
import { ExportButton, type ExportFormat } from '../../shared/ui/ExportButton'
import { PageHeader } from '../../shared/ui/PageHeader'
import { PagedTable, type PagedColumn } from '../../shared/ui/PagedTable'
import { toast } from '../../shared/ui/toastStore'
import { VehiclePicker } from '../../shared/ui/VehiclePicker'
import type { VehicleSelection } from '../../shared/ui/vehicleSelection'
import { useMediaQuery } from '../../shared/lib/useMediaQuery'
import { altDates, buildParams } from './params'
import { fetchReportPage, requestExport, type FormParams } from './api'
import { formatCell, inferColumns } from './format'
import { loadFilters, rangeFor, saveFilters, spanOf } from './filtersStore'
import type { ReportDef, ReportView } from './types'

const ReportChart = lazy(() => import('./ReportChart'))

const SELECT_LABEL: Record<ReportView['select'], string> = {
  vehicle: 'Vehículos',
  company: 'Empresa',
  driver: 'Empresa de los conductores',
  user: 'Empresa de los usuarios',
  device: 'Empresa de los dispositivos',
}

interface Snapshot {
  view: string
  params: FormParams
  alt: FormParams | null
}

function errorInfo(e: unknown): { denied: boolean; message: string } {
  if (e instanceof ApiError) {
    if (e.status === 403 || e.code === 'action_not_allowed') return { denied: true, message: e.message }
    if (e.code === 'cms_error') return { denied: false, message: 'El servidor rechazó la consulta. Revisa los filtros e inténtalo de nuevo.' }
    return { denied: false, message: e.message }
  }
  return { denied: false, message: 'No se pudo completar la consulta.' }
}

export default function ReportPage({ def }: { def: ReportDef }) {
  const saved = useMemo(() => loadFilters(def.name), [def.name])
  const [viewId, setViewId] = useState(() => (def.views.some((v) => v.id === saved.view) ? (saved.view as string) : (def.views[0]?.id ?? '1')))
  const view = def.views.find((v) => v.id === viewId) ?? def.views[0]!
  const target = view.endpoint ?? (view.rest && !view.restBlocked ? view.rest : null)
  const [range, setRange] = useState<DateRange>(() => rangeFor(view.dates, saved.span))
  const [sel, setSel] = useState<VehicleSelection>(() => ({ companyId: saved.companyId ?? '', ids: saved.ids ?? [] }))
  const [rangeError, setRangeError] = useState<string | undefined>()
  const [snap, setSnap] = useState<Snapshot | null>(null)
  const [page, setPage] = useState(1)
  const [drawer, setDrawer] = useState(false)
  const [exporting, setExporting] = useState(false)
  const exportLock = useRef(false)
  const mobile = useMediaQuery('(max-width: 767px)')

  const changeView = (id: string) => {
    const next = def.views.find((v) => v.id === id)
    setViewId(id)
    setSnap(null)
    setPage(1)
    if (next) setRange(rangeFor(next.dates, spanOf(range, view.dates)))
  }

  const validate = useCallback((): boolean => {
    const err = view.dates === 'none' ? undefined : validateRange(range, view.dates, view.maxDays)
    setRangeError(err)
    return !err
  }, [range, view])

  const consult = () => {
    if (!validate()) return
    saveFilters(def.name, { view: viewId, companyId: sel.companyId, ids: sel.ids, span: spanOf(range, view.dates) })
    const alt = altDates(view)
    setSnap({ view: viewId, params: buildParams(view, range, sel), alt: alt ? buildParams(view, range, sel, alt) : null })
    setPage(1)
    setDrawer(false)
  }

  const query = useQuery({
    queryKey: ['report', def.name, snap, page],
    enabled: snap !== null && !!target,
    placeholderData: keepPreviousData,
    retry: false,
    queryFn: async ({ signal }) => {
      try {
        return await fetchReportPage(target!, snap!.params, page, signal)
      } catch (e) {
        if (e instanceof ApiError && e.details.cmsResult === 8 && snap!.alt) return fetchReportPage(target!, snap!.alt, page, signal)
        throw e
      }
    },
  })

  const runExport = async (format: ExportFormat) => {
    if (exportLock.current) return
    if (!validate()) return
    exportLock.current = true
    setExporting(true)
    try {
      const out = await requestExport(view.export!, buildParams(view, range, sel), format)
      toast.success(out.kind === 'queued' ? 'La exportación se añadió al centro de descargas. Avísame si no aparece en unos minutos.' : `Se descargó ${out.filename}.`)
    } catch (e) {
      toast.error(`No se pudo exportar. ${errorInfo(e).message}`)
    } finally {
      exportLock.current = false
      setExporting(false)
    }
  }

  const data = query.data
  const columns = useMemo(() => (view.columns.length ? view.columns : inferColumns(data?.rows ?? [])), [view.columns, data?.rows])
  const tableColumns: PagedColumn<Record<string, unknown>>[] = useMemo(
    () => columns.map((c) => ({ key: c.key, header: c.label, render: (r) => formatCell(c.key, r[c.key]) })),
    [columns],
  )

  useEffect(() => {
    document.title = `${def.label} · DVRmodule`
  }, [def.label])

  const err = query.isError ? errorInfo(query.error) : null
  const filters = (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault()
        consult()
      }}
    >
      {def.views.length > 1 && (
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Consultar
          <select value={viewId} onChange={(e) => changeView(e.target.value)} className="min-h-touch w-full rounded border border-line bg-surface px-3 text-base font-normal">
            {def.views.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label}
              </option>
            ))}
          </select>
        </label>
      )}
      {view.dates !== 'none' && (
        <DateRangePicker
          value={range}
          onChange={(r) => {
            setRange(r)
            setRangeError(undefined)
          }}
          mode={view.dates}
          maxDays={view.maxDays}
          error={rangeError}
        />
      )}
      <VehiclePicker label={SELECT_LABEL[view.select]} value={sel} onChange={setSel} companyOnly={view.select !== 'vehicle'} />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={query.isFetching && !data}>
          <Search aria-hidden className="h-4 w-4" />
          Consultar
        </Button>
      </div>
    </form>
  )

  return (
    <div>
      <PageHeader
        title={def.label}
        description={[...def.group, def.china ? 'Específico de China' : ''].filter(Boolean).join(' › ') || undefined}
        actions={
          <>
            {mobile && (
              <Button variant="secondary" onClick={() => setDrawer(true)}>
                <Filter aria-hidden className="h-4 w-4" />
                Filtros
              </Button>
            )}
            {view.export && <ExportButton onExport={(f) => void runExport(f)} busy={exporting} />}
          </>
        }
      />
      {mobile ? (
        <Drawer open={drawer} onClose={() => setDrawer(false)} title="Filtros">
          <div className="p-4">{filters}</div>
        </Drawer>
      ) : (
        <div className="mb-6 rounded-lg border border-line bg-surface p-4">{filters}</div>
      )}

      {!target ? (
        <EmptyState icon={<Lock className="h-8 w-8" />} title="Esta vista todavía no está disponible" description={view.restBlocked ?? 'Puedes consultarla en CMSV6 mientras tanto.'} />
      ) : !snap ? (
        <EmptyState icon={<Search className="h-8 w-8" />} title="Elige los filtros y consulta" description="Los resultados aparecerán aquí. Si no eliges vehículos se consultan todos." />
      ) : err?.denied ? (
        <EmptyState icon={<Lock className="h-8 w-8" />} title="Sin permiso para este reporte" description="Tu cuenta no puede consultarlo. Pídele acceso a un administrador." />
      ) : (
        <div className="flex flex-col gap-4">
          {view.chart && data && data.rows.length > 0 && (
            <Suspense fallback={null}>
              <ReportChart rows={data.rows} columns={columns} />
            </Suspense>
          )}
          <PagedTable
            columns={tableColumns}
            rows={data?.rows ?? []}
            rowKey={(_, i) => `${page}-${i}`}
            caption={def.label}
            page={data?.page ?? page}
            totalPages={data?.totalPages ?? 1}
            totalRows={data?.total ?? 0}
            pageSize={data?.pageSize ?? 10}
            onPage={setPage}
            loading={query.isPending}
            refreshing={query.isFetching && !query.isPending}
            error={err?.message}
            onRetry={() => void query.refetch()}
            emptyTitle="Sin resultados"
            emptyDescription="No hay datos con estos filtros. Prueba con otro rango de fechas u otros vehículos."
          />
        </div>
      )}
    </div>
  )
}
