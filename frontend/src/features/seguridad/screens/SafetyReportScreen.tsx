import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { NotFoundPage } from '../../../app/NotFoundPage'
import type { FeatureProps } from '../../../app/featureRegistry'
import { Button, EmptyState, ErrorState, Input, PageHeader, Select, Skeleton } from '../../../shared/ui'
import { ACTIONS, assertOk, call, errorText, type CmsEnvelope } from '../api'
import { alarmName, parseAlarmCode } from '../alarmTypes'
import { num, str } from '../rules'
import { inputToServer, rangeFor } from '../../../shared/lib/datetime'
import { PieBlock } from './ChartBlocks'
import { periodError, pickRows } from './portraitMath'

const KINDS: Record<string, { title: string; entity: string; param: string; action: string }> = {
  'subiao-companyConReport': { title: 'Informe de control de empresa', entity: 'ID de la empresa', param: 'cid', action: ACTIONS.companyConReport },
  'subiao-companySafetyReport': { title: 'Informe de seguridad de empresa', entity: 'ID de la empresa', param: 'cid', action: ACTIONS.companyReport },
  'subiao-vehicleSafetyReport': { title: 'Informe de seguridad de vehículo', entity: 'ID del vehículo', param: 'vid', action: ACTIONS.vehicleReport },
  'subiao-companyComplexReport': { title: 'Informe complejo de empresa', entity: 'ID de la empresa', param: 'cid', action: ACTIONS.companyComplexReport },
}

export default function SafetyReportScreen({ leaf }: FeatureProps) {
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
    queryKey: ['seg', 'report', leaf.name, applied],
    queryFn: async ({ signal }) => {
      const a = applied as NonNullable<typeof applied>
      const k = kind as NonNullable<typeof kind>
      const data = assertOk(await call<CmsEnvelope & { infos?: unknown }>(k.action, { [k.param]: a.entity, begintime: inputToServer(a.begin), endtime: inputToServer(a.end, true), rp: a.rp }, { signal }))
      return pickRows(data.infos)
    },
  })

  if (!kind) return <NotFoundPage inShell />

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const problem = !entity.trim() ? `Escribe el ${kind.entity.toLowerCase()}.` : periodError(rp, begin, end)
    setError(problem)
    if (!problem) setApplied({ entity: entity.trim(), rp, begin, end })
  }

  const name = (r: Record<string, unknown>) => (parseAlarmCode(r.armType) !== undefined ? alarmName(r.armType) : str(r, 'armTypeStr') || str(r, 'name') || '—')
  const rows = q.data ?? []

  return (
    <div>
      <PageHeader title={kind.title} description="Alarmas del periodo por tipo, con su variación frente al periodo anterior." />
      <form onSubmit={submit} noValidate aria-label="Filtros" className="mb-6 flex flex-col gap-4 rounded-lg border border-line bg-surface p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Input label={kind.entity} value={entity} onChange={(e) => setEntity(e.target.value)} />
          <Select
            label="Periodo"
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
          Generar informe
        </Button>
      </form>
      {!applied ? (
        <EmptyState title="Elige qué informar" description={`Escribe el ${kind.entity.toLowerCase()} y el periodo, y pulsa «Generar informe».`} />
      ) : q.isPending ? (
        <div role="status" aria-label="Cargando informe">
          <Skeleton className="h-64 w-full" />
        </div>
      ) : q.isError ? (
        errorText(q.error).forbidden ? (
          <ErrorState title="Sin permiso" message="Tu cuenta no tiene permiso para este informe." />
        ) : (
          <ErrorState message={errorText(q.error).message} onRetry={() => void q.refetch()} />
        )
      ) : rows.length === 0 ? (
        <EmptyState title="Sin alarmas en el periodo" description="Prueba con otro periodo o con otra empresa o vehículo." />
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <PieBlock data={rows.map((r) => ({ name: name(r), value: num(r, 'count') ?? num(r, 'armCount') ?? 0 }))} label="Alarmas por tipo" />
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Alarmas por tipo</caption>
            <thead>
              <tr className="border-b border-line">
                <th className="py-2 font-medium text-muted">Tipo de alarma</th>
                <th className="py-2 font-medium text-muted">Alarmas</th>
                <th className="py-2 font-medium text-muted">Manejadas</th>
                <th className="py-2 font-medium text-muted">Variación</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i} className="border-b border-line">
                  <td className="py-2">{name(r)}</td>
                  <td className="py-2">{str(r, 'count') || str(r, 'armCount') || 0}</td>
                  <td className="py-2">{str(r, 'handleCount') || str(r, 'handled') || 0}</td>
                  <td className="py-2">{str(r, 'huanbi') || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
