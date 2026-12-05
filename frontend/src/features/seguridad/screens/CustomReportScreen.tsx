import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Download, Eye, RefreshCw } from 'lucide-react'
import { NotFoundPage } from '../../../app/NotFoundPage'
import type { FeatureProps } from '../../../app/featureRegistry'
import { Button, Checkbox, Dialog, EmptyState, ErrorState, Input, PageHeader, Select, Skeleton, toast } from '../../../shared/ui'
import { ACTIONS, assertOk, call, downloadBlob, errorText, type CmsEnvelope, type Row } from '../api'
import { alarmLabel } from '../alarmTypes'
import { FormDialog } from '../flows/FormDialog'
import { str } from '../rules'
import { cmsDate, taskRange, type Period } from './customReportModel'
import { pickRows } from './portraitMath'

const PERIODS: Record<string, { type: Period; title: string; unit: string; description: string }> = {
  daily_rpt: { type: 0, title: 'Informe diario personalizado', unit: 'día', description: 'Informes de alarmas del día, por empresa y por vehículo, que puedes generar, ver y descargar.' },
  weekly_rpt: { type: 1, title: 'Informe semanal personalizado', unit: 'semana', description: 'Informes de alarmas de la semana, por empresa y por vehículo, que puedes generar, ver y descargar.' },
  monthly_rpt: { type: 2, title: 'Informe mensual personalizado', unit: 'mes', description: 'Informes de alarmas del mes, por empresa y por vehículo, que puedes generar, ver y descargar.' },
}

/** Contenidos del informe (ids de `exportDailyRpt`): resúmenes 1-5 (alarmas normales) y 10-14 (seguridad activa). */
const CONTENT = [
  { id: 1, label: 'Resumen de indicadores de alarmas normales' },
  { id: 3, label: 'Clasificación de empresas por alarmas normales' },
  { id: 4, label: 'Clasificación de empresas por total de alarmas normales' },
  { id: 5, label: 'Clasificación de vehículos por alarmas normales' },
  { id: 10, label: 'Resumen de indicadores de seguridad activa' },
  { id: 12, label: 'Clasificación de empresas por seguridad activa' },
  { id: 13, label: 'Clasificación de empresas por total de alarmas de seguridad activa' },
  { id: 14, label: 'Clasificación de vehículos por alarmas de seguridad activa' },
]
const MAX_TYPES = 20

interface Task {
  date: string
  upDate?: string
}

function DataView({ type, date, onClose }: { type: Period; date: string; onClose: () => void }) {
  const q = useQuery({
    queryKey: ['seg', 'rpt-view', type, date],
    queryFn: async () => assertOk(await call<CmsEnvelope & { data?: Record<string, unknown> }>(ACTIONS.rptQuery, undefined, { body: { date, armTypes: [0], type, view: true, companyId: '', validityChildren: 0, lang: 'es' } })).data ?? {},
  })
  const sections = Object.entries(q.data ?? {}).filter(([, v]) => Array.isArray(v) && v.length > 0)
  return (
    <Dialog open onClose={onClose} title={`Datos del informe ${date}`}>
      {q.isPending ? (
        <Skeleton className="h-32 w-full" />
      ) : q.isError ? (
        <ErrorState message={errorText(q.error).message} onRetry={() => void q.refetch()} />
      ) : sections.length === 0 ? (
        <EmptyState title="Sin datos" description="El informe no tiene filas para mostrar." />
      ) : (
        <div className="flex flex-col gap-6">
          {sections.map(([key, v]) => {
            const rows = pickRows(v).slice(0, 20)
            const cols = Object.keys(rows[0] ?? {}).filter((k) => typeof rows[0]?.[k] !== 'object').slice(0, 5)
            return (
              <section key={key} aria-label={key}>
                <h3 className="mb-1 text-sm font-medium">{key}</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-line">
                        {cols.map((c) => (
                          <th key={c} className="py-1 pr-3 font-medium text-muted">
                            {c}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r, i) => (
                        <tr key={i} className="border-b border-line">
                          {cols.map((c) => (
                            <td key={c} className="py-1 pr-3">
                              {str(r as Row, c)}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )
          })}
        </div>
      )}
    </Dialog>
  )
}

interface KeyAlarms extends CmsEnvelope {
  nomal?: number[]
  safe?: number[]
}

function CreateDialog({ type, date, onClose, onDone }: { type: Period; date: string; onClose: () => void; onDone: () => void }) {
  const keys = useQuery({ queryKey: ['seg', 'user-key-alarm'], queryFn: async () => assertOk(await call<KeyAlarms>(ACTIONS.userKeyAlarm)) })
  const [types, setTypes] = useState<Set<number>>(new Set())
  const [contents, setContents] = useState<Set<number>>(new Set())
  const [company, setCompany] = useState('')
  const [direct, setDirect] = useState('0')
  const toggle = (set: Set<number>, v: number, on: boolean) => {
    const n = new Set(set)
    if (on) n.add(v)
    else n.delete(v)
    return n
  }
  const all = [...(keys.data?.nomal ?? []), ...(keys.data?.safe ?? [])]
  return (
    <FormDialog
      title={`Generar informe ${date}`}
      submitLabel="Generar informe"
      onClose={onClose}
      validate={() => {
        if (types.size === 0) return 'Elige al menos un tipo de alarma.'
        if (types.size > MAX_TYPES) return `Elige hasta ${MAX_TYPES} tipos de alarma.`
        if (contents.size === 0) return 'Elige el contenido del informe.'
        return undefined
      }}
      submit={async () => {
        const armTypes = [...types]
        const q = assertOk(await call<CmsEnvelope & { data?: Record<string, unknown> }>(ACTIONS.rptQuery, undefined, { body: { date, armTypes, type, view: false, companyId: company.trim(), validityChildren: Number(direct), lang: 'es' } }))
        assertOk(
          await call<CmsEnvelope>(ACTIONS.rptCreate, undefined, {
            body: { date, downData: JSON.stringify(q.data ?? {}), nomalImage: '', safeImage: '', type, rpt: [...contents].join(','), lang: 'es', validityChildren: Number(direct), companyId: company.trim() },
          }),
        )
        toast.success(`Informe ${date} generado. Ya puedes descargarlo.`)
        onDone()
        onClose()
      }}
    >
      {keys.isPending ? (
        <Skeleton className="h-24 w-full" />
      ) : keys.isError ? (
        <p role="alert" className="text-sm text-danger">
          {errorText(keys.error).message}
        </p>
      ) : (
        <>
          <fieldset className="flex flex-col">
            <legend className="mb-1 text-sm font-medium">
              Tipos de alarma ({types.size} de {MAX_TYPES})
            </legend>
            {all.length === 0 && <p className="text-sm text-muted">No hay tipos de alarma clave configurados.</p>}
            {all.map((c) => (
              <Checkbox key={c} label={alarmLabel(c)} checked={types.has(c)} onChange={(e) => setTypes((s) => toggle(s, c, e.target.checked))} />
            ))}
          </fieldset>
          <fieldset className="flex flex-col">
            <legend className="mb-1 text-sm font-medium">Contenido del informe</legend>
            {CONTENT.map((c) => (
              <Checkbox key={c.id} label={c.label} checked={contents.has(c.id)} onChange={(e) => setContents((s) => toggle(s, c.id, e.target.checked))} />
            ))}
            {[...(keys.data?.nomal ?? [])].filter((c) => types.has(c)).map((c) => (
              <Checkbox key={`n${c}`} label={`Alarma típica: ${alarmLabel(c)}`} checked={contents.has(1000 + c)} onChange={(e) => setContents((s) => toggle(s, 1000 + c, e.target.checked))} />
            ))}
            {[...(keys.data?.safe ?? [])].filter((c) => types.has(c)).map((c) => (
              <Checkbox key={`s${c}`} label={`Seguridad activa típica: ${alarmLabel(c)}`} checked={contents.has(2000 + c)} onChange={(e) => setContents((s) => toggle(s, 2000 + c, e.target.checked))} />
            ))}
          </fieldset>
          <div className="grid gap-3 sm:grid-cols-2">
            <Input label="Empresa (ID, opcional)" value={company} onChange={(e) => setCompany(e.target.value)} />
            <Select
              label="Subordinadas"
              value={direct}
              onChange={(e) => setDirect(e.target.value)}
              options={[
                { value: '0', label: 'Todas las subordinadas' },
                { value: '1', label: 'Solo las directas' },
              ]}
            />
          </div>
        </>
      )}
    </FormDialog>
  )
}

/** Informes personalizados diario, semanal y mensual (`/report/netSafeRpt/*`): lista, ver datos, generar y descargar. */
export default function CustomReportScreen({ leaf }: FeatureProps) {
  const cfg = PERIODS[leaf.name]
  const qc = useQueryClient()
  const now = new Date()
  const [anchor, setAnchor] = useState(cfg?.type === 0 ? `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}` : String(now.getFullYear()))
  const [newDate, setNewDate] = useState('')
  const [creating, setCreating] = useState<string>()
  const [viewing, setViewing] = useState<string>()
  const [dateError, setDateError] = useState<string>()

  const q = useQuery({
    enabled: !!cfg && !!anchor,
    queryKey: ['seg', 'rpt-tasks', leaf.name, anchor],
    queryFn: async () => (assertOk(await call<CmsEnvelope & { data?: Task[] }>(ACTIONS.rptTasks, undefined, { body: { type: (cfg as NonNullable<typeof cfg>).type, ...taskRange((cfg as NonNullable<typeof cfg>).type, anchor) } })).data ?? []),
  })
  if (!cfg) return <NotFoundPage inShell />

  const refresh = () => void qc.invalidateQueries({ queryKey: ['seg', 'rpt-tasks'] })
  const download = (date: string) =>
    downloadBlob(`/api/rest/${ACTIONS.rptDownload}?${new URLSearchParams({ date, type: String(cfg.type), lang: 'es' })}`, `informe-${date}.pdf`).catch(() => toast.error('No se pudo descargar el informe.'))
  const startCreate = () => {
    if (!newDate) {
      setDateError(`Elige ${cfg.unit === 'semana' ? 'la semana' : cfg.unit === 'mes' ? 'el mes' : 'el día'} del informe.`)
      return
    }
    setDateError(undefined)
    setCreating(cmsDate(newDate))
  }
  const tasks = q.data ?? []

  return (
    <div>
      <PageHeader title={cfg.title} description={cfg.description} />
      <div className="mb-6 grid gap-3 rounded-lg border border-line bg-surface p-4 sm:grid-cols-2 lg:grid-cols-4">
        {cfg.type === 0 ? (
          <Input label="Mes que se consulta" type="month" value={anchor} onChange={(e) => setAnchor(e.target.value)} />
        ) : (
          <Input label="Año que se consulta" type="number" min={2000} max={2100} value={anchor} onChange={(e) => setAnchor(e.target.value)} />
        )}
        <Input
          label={cfg.type === 0 ? 'Día del informe nuevo' : cfg.type === 1 ? 'Semana del informe nuevo' : 'Mes del informe nuevo'}
          type={cfg.type === 0 ? 'date' : cfg.type === 1 ? 'week' : 'month'}
          value={newDate}
          error={dateError}
          onChange={(e) => setNewDate(e.target.value)}
        />
        <div className="flex items-end">
          <Button onClick={startCreate}>Elegir contenido</Button>
        </div>
      </div>
      {q.isPending ? (
        <div role="status" aria-label="Cargando informes" className="flex flex-col gap-3">
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
        </div>
      ) : q.isError ? (
        errorText(q.error).forbidden ? <ErrorState title="Sin permiso" message="Tu cuenta no puede ver estos informes." /> : <ErrorState message={errorText(q.error).message} onRetry={() => void q.refetch()} />
      ) : tasks.length === 0 ? (
        <EmptyState title="Sin informes generados" description={`No hay informes en este periodo. Elige ${cfg.unit === 'semana' ? 'una semana' : cfg.unit === 'mes' ? 'un mes' : 'un día'} y pulsa «Elegir contenido».`} />
      ) : (
        <ul aria-label="Informes generados" className="divide-y divide-line rounded-lg border border-line bg-surface">
          {tasks.map((t) => (
            <li key={t.date} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-medium">{t.date}</p>
                <p className="text-sm text-muted">Generado: {t.upDate ?? '—'}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" onClick={() => setViewing(t.date)}>
                  <Eye aria-hidden className="h-4 w-4" />
                  Ver datos
                </Button>
                <Button variant="secondary" onClick={() => setCreating(t.date)}>
                  <RefreshCw aria-hidden className="h-4 w-4" />
                  Regenerar
                </Button>
                <Button onClick={() => void download(t.date)}>
                  <Download aria-hidden className="h-4 w-4" />
                  Descargar
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {viewing && <DataView type={cfg.type} date={viewing} onClose={() => setViewing(undefined)} />}
      {creating && <CreateDialog type={cfg.type} date={creating} onClose={() => setCreating(undefined)} onDone={refresh} />}
    </div>
  )
}
