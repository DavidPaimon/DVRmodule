import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ArrowDown, ArrowUp, Star } from 'lucide-react'
import { NotFoundPage } from '../../../app/NotFoundPage'
import type { FeatureProps } from '../../../app/featureRegistry'
import { Button, EmptyState, ErrorState, Input, PageHeader, Select, Skeleton } from '../../../shared/ui'
import { ACTIONS, assertOk, call, errorText, type CmsEnvelope, type Row } from '../api'
import { alarmName, parseAlarmCode } from '../alarmTypes'
import { num, str } from '../rules'
import { inputToServer, rangeFor } from '../../../shared/lib/datetime'
import { RadarBlock, TrendBlock } from './ChartBlocks'
import { changePct, dimensionData, per100km, periodError, starLevel } from './portraitMath'

interface Kind {
  title: string
  entity: string
  param: string
  action: string
}

const KINDS: Record<string, Kind> = {
  'subiao-vehicleRiskPortrait': { title: 'Retrato de riesgo del vehículo', entity: 'ID del vehículo', param: 'vid', action: ACTIONS.vehicleScore },
  'subiao-driverRiskPortrait': { title: 'Retrato de riesgo del conductor', entity: 'ID del conductor', param: 'did', action: ACTIONS.driverScore },
  'subiao-corporateRiskPortrait': { title: 'Retrato de riesgo de la empresa', entity: 'ID de la empresa', param: 'cid', action: ACTIONS.companyPortrait },
}

interface Infos {
  vehiName?: string
  listSummary?: Row
  avgCompanyData?: Row
  listVehi?: Row[]
  companyListSummary?: Row[]
  alarmCountList?: Row[]
  rank?: number
  vehiIds?: number
  prevRank?: number
  prevTotalScore?: number
  prevCompanyScore?: number
}

const dayLabel = (r: Row) => str(r, 'gpsDateI') || str(r, 'weekDate') || str(r, 'monthDate') || str(r, 'date')

function Portrait({ infos }: { infos: Infos }) {
  const s = infos.listSummary ?? {}
  const score = num(s, 'totalScore') ?? 0
  const stars = starLevel(score)
  const change = changePct(score, infos.prevTotalScore)
  const km = num(s, 'licheng') ?? 0
  const alarms = num(s, 'alarmCount') ?? 0
  const companyAvg = infos.avgCompanyData
  const trend = (infos.listVehi ?? []).map((r, i) => ({ name: dayLabel(r) || String(i + 1), value: num(r, 'totalScore') ?? 0, compare: num(infos.companyListSummary?.[i] ?? {}, 'totalScore') }))
  const hasCompare = trend.some((t) => t.compare !== undefined)

  return (
    <div className="flex flex-col gap-6">
      <section aria-label="Resumen" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="text-sm text-muted">Puntaje total</p>
          <p className="text-3xl font-semibold">{score.toFixed(2)}</p>
          <p className="flex items-center gap-1 text-sm" aria-label={`${stars} de 5 estrellas`}>
            {Array.from({ length: 5 }, (_, i) => (
              <Star key={i} aria-hidden className={i < stars ? 'h-4 w-4 fill-current text-warning' : 'h-4 w-4 text-muted'} />
            ))}
            <span>{stars} de 5</span>
          </p>
        </div>
        <div>
          <p className="text-sm text-muted">Contra el periodo anterior</p>
          <p className="text-xl font-semibold">
            {change === undefined ? (
              'Sin periodo previo'
            ) : (
              <span className={change >= 0 ? 'inline-flex items-center gap-1 text-success' : 'inline-flex items-center gap-1 text-danger'}>
                {change >= 0 ? <ArrowUp aria-hidden className="h-5 w-5" /> : <ArrowDown aria-hidden className="h-5 w-5" />}
                {change >= 0 ? 'Mejora' : 'Baja'} {Math.abs(change).toFixed(1)} %
              </span>
            )}
          </p>
          <p className="text-sm text-muted">Un puntaje más alto es mejor.</p>
        </div>
        <div>
          <p className="text-sm text-muted">Alarmas</p>
          <p className="text-xl font-semibold">{alarms}</p>
          <p className="text-sm text-muted">{per100km(alarms, km).toFixed(2)} por cada 100 km · {km.toFixed(1)} km</p>
        </div>
        <div>
          <p className="text-sm text-muted">Posición en la empresa</p>
          <p className="text-xl font-semibold">{infos.rank ? `${infos.rank} de ${infos.vehiIds ?? '—'}` : '—'}</p>
          {companyAvg && <p className="text-sm text-muted">Promedio de la empresa: {num(companyAvg, 'totalScore')?.toFixed(2) ?? '—'}</p>}
        </div>
      </section>

      <section aria-label="Dimensiones" className="grid gap-4 lg:grid-cols-2">
        <div>
          <h2 className="mb-2 text-sm font-medium">Dimensiones del puntaje (0 a 100)</h2>
          <RadarBlock data={dimensionData(s)} label="Dimensiones del puntaje" />
        </div>
        {trend.length > 0 && (
          <div>
            <h2 className="mb-2 text-sm font-medium">Puntaje por periodo</h2>
            <TrendBlock data={trend} label="Puntaje" compareLabel={hasCompare ? 'Promedio de la empresa' : undefined} />
          </div>
        )}
      </section>

      <section aria-label="Datos de las gráficas">
        <h2 className="mb-2 text-sm font-medium">Tabla de dimensiones</h2>
        <table className="w-full max-w-md text-left text-sm">
          <thead>
            <tr className="border-b border-line">
              <th className="py-2 font-medium text-muted">Dimensión</th>
              <th className="py-2 font-medium text-muted">Puntaje</th>
            </tr>
          </thead>
          <tbody>
            {dimensionData(s).map((d) => (
              <tr key={d.dimension} className="border-b border-line">
                <td className="py-2">{d.dimension}</td>
                <td className="py-2">{d.value.toFixed(1)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {(infos.alarmCountList ?? []).length > 0 && (
        <section aria-label="Alarmas por tipo">
          <h2 className="mb-2 text-sm font-medium">Alarmas por tipo contra el periodo anterior</h2>
          <ul className="divide-y divide-line text-sm">
            {(infos.alarmCountList ?? []).map((r, i) => (
              <li key={i} className="flex items-center justify-between gap-3 py-2">
                <span className="min-w-0 break-words">{parseAlarmCode(r.armType) !== undefined ? alarmName(r.armType) : str(r, 'armTypeStr')}</span>
                <span className="shrink-0 text-muted">
                  {str(r, 'count') || 0} (antes {str(r, 'prevCount') || 0})
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

export default function PortraitScreen({ leaf }: FeatureProps) {
  const kind = KINDS[leaf.name]
  const initial = rangeFor('week')
  const [entity, setEntity] = useState('')
  const [rp, setRp] = useState('0')
  const [begin, setBegin] = useState(initial.begin)
  const [end, setEnd] = useState(initial.end)
  const [error, setError] = useState<string>()
  const [applied, setApplied] = useState<{ entity: string; rp: string; begin: string; end: string }>()

  const q = useQuery({
    enabled: !!applied && !!kind,
    queryKey: ['seg', 'portrait', leaf.name, applied],
    queryFn: async ({ signal }) => {
      const a = applied as NonNullable<typeof applied>
      const data = assertOk(await call<CmsEnvelope & { infos?: Infos }>((kind as Kind).action, { [(kind as Kind).param]: a.entity, begintime: inputToServer(a.begin), endtime: inputToServer(a.end, true), rp: a.rp }, { signal }))
      return data.infos ?? {}
    },
  })

  if (!kind) return <NotFoundPage inShell />

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const problem = !entity.trim() ? `Escribe el ${kind.entity.toLowerCase()}.` : periodError(rp, begin, end)
    setError(problem)
    if (!problem) setApplied({ entity: entity.trim(), rp, begin, end })
  }

  return (
    <div>
      <PageHeader title={kind.title} description="Puntaje de seguridad por periodo. Un puntaje más alto es mejor." />
      <form onSubmit={submit} noValidate aria-label="Filtros" className="mb-6 flex flex-col gap-4 rounded-lg border border-line bg-surface p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Input label={kind.entity} value={entity} onChange={(e) => setEntity(e.target.value)} />
          <Select
            label="Tipo de informe"
            value={rp}
            onChange={(e) => setRp(e.target.value)}
            options={[
              { value: '0', label: 'Diario' },
              { value: '1', label: 'Semanal' },
              { value: '2', label: 'Mensual' },
            ]}
          />
          <Input label="Desde" type="datetime-local" value={begin} onChange={(e) => setBegin(e.target.value)} />
          <Input label="Hasta" type="datetime-local" value={end} onChange={(e) => setEnd(e.target.value)} />
        </div>
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        <Button type="submit" className="sm:self-start" loading={q.isFetching}>
          Ver retrato
        </Button>
      </form>
      {!applied ? (
        <EmptyState title="Elige qué analizar" description={`Escribe el ${kind.entity.toLowerCase()} y el periodo, y pulsa «Ver retrato».`} />
      ) : q.isPending ? (
        <div role="status" aria-label="Cargando retrato" className="flex flex-col gap-3">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : q.isError ? (
        errorText(q.error).forbidden ? (
          <ErrorState title="Sin permiso" message="Tu cuenta no tiene permiso para ver este retrato." />
        ) : (
          <ErrorState message={errorText(q.error).message} onRetry={() => void q.refetch()} />
        )
      ) : !q.data.listSummary ? (
        <EmptyState title="Sin datos en el periodo" description="No hay información de seguridad para ese periodo. Prueba con otras fechas." />
      ) : (
        <Portrait infos={q.data} />
      )}
    </div>
  )
}
