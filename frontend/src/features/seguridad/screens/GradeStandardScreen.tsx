import { useEffect, useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button, ErrorState, PageHeader, Skeleton, toast } from '../../../shared/ui'
import { ACTIONS, assertOk, callCms, errorText, type CmsEnvelope, type Row } from '../api'
import { alarmLabel } from '../alarmTypes'
import { errorMessage } from '../flows/errors'
import { num, str } from '../rules'
import { gradeErrors } from './portraitMath'

const DIMENSION_NAME: Record<number, string> = { 1: 'Vigilancia', 2: 'Conciencia', 3: 'Estabilidad', 4: 'Concentración', 5: 'Maniobrabilidad' }

export default function GradeStandardScreen() {
  const qc = useQueryClient()
  const q = useQuery({
    queryKey: ['seg', 'grade-standard'],
    queryFn: async ({ signal }) => (assertOk(await callCms<CmsEnvelope & { infos?: Row[] }>(ACTIONS.gradeStandard, undefined, { signal })).infos ?? []),
  })
  const rows = useMemo(() => q.data ?? [], [q.data])
  const [edits, setEdits] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string>()

  const dirty = Object.keys(edits).length > 0
  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const errors = gradeErrors(rows, edits)
  const byDim = useMemo(() => {
    const m = new Map<number, Row[]>()
    for (const r of rows) m.set(num(r, 'parentId') ?? 0, [...(m.get(num(r, 'parentId') ?? 0) ?? []), r])
    return [...m.entries()].sort((a, b) => a[0] - b[0])
  }, [rows])

  const save = async () => {
    if (saving || !dirty || Object.keys(errors).length) return
    setSaving(true)
    setError(undefined)
    try {
      const payload = rows.map((r) => ({ id: r.id, parentId: r.parentId, armType: r.armType, deduction: edits[str(r, 'id')] !== undefined ? Number(edits[str(r, 'id')]) : r.deduction, weights: r.weights }))
      assertOk(await callCms(ACTIONS.saveGradeStandard, undefined, { body: { gradeStandards: JSON.stringify(payload) } }))
      toast.success(`Norma de calificación guardada: ${Object.keys(edits).length} deducciones cambiadas.`)
      setEdits({})
      await qc.invalidateQueries({ queryKey: ['seg', 'grade-standard'] })
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      <PageHeader
        title="Norma de calificación"
        description="Puntos que se restan por cada alarma, agrupados por dimensión. La deducción no puede superar el peso de su dimensión."
        actions={
          <Button onClick={() => void save()} loading={saving} disabled={!dirty || Object.keys(errors).length > 0}>
            Guardar norma
          </Button>
        }
      />
      {dirty && <p className="mb-4 text-sm text-warning">Hay {Object.keys(edits).length} cambios sin guardar.</p>}
      {error && (
        <p role="alert" className="mb-4 text-sm text-danger">
          {error}
        </p>
      )}
      {q.isPending ? (
        <div role="status" aria-label="Cargando norma" className="flex flex-col gap-3">
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
        </div>
      ) : q.isError ? (
        errorText(q.error).forbidden ? (
          <ErrorState title="Sin permiso" message="Solo los administradores pueden ver la norma de calificación." />
        ) : (
          <ErrorState message={errorText(q.error).message} onRetry={() => void q.refetch()} />
        )
      ) : (
        <div className="flex flex-col gap-8">
          {byDim.map(([dim, items]) => (
            <section key={dim} aria-label={DIMENSION_NAME[dim] ?? `Dimensión ${dim}`}>
              <h2 className="mb-2 text-base font-semibold">
                {DIMENSION_NAME[dim] ?? `Dimensión ${dim}`} <span className="text-sm font-normal text-muted">· peso {num(items[0] ?? {}, 'weights')}</span>
              </h2>
              <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
                {items.map((r) => {
                  const id = str(r, 'id')
                  const err = errors[id]
                  return (
                    <li key={id} className="flex flex-col gap-1 px-4 py-2 sm:flex-row sm:items-center sm:justify-between">
                      <label htmlFor={`ded-${id}`} className="text-sm">
                        {alarmLabel(r.armType)}
                      </label>
                      <div className="flex flex-col gap-1 sm:items-end">
                        <input
                          id={`ded-${id}`}
                          inputMode="decimal"
                          aria-invalid={err ? true : undefined}
                          aria-describedby={err ? `ded-${id}-e` : undefined}
                          value={edits[id] ?? str(r, 'deduction')}
                          onChange={(e) => {
                            const v = e.target.value
                            setEdits((m) => {
                              const n = { ...m }
                              if (v === str(r, 'deduction')) delete n[id]
                              else n[id] = v
                              return n
                            })
                          }}
                          className={`min-h-touch w-28 rounded border bg-surface px-3 text-base ${err ? 'border-danger' : 'border-line'}`}
                        />
                        {err && (
                          <p id={`ded-${id}-e`} className="text-sm text-danger">
                            {err}
                          </p>
                        )}
                      </div>
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
