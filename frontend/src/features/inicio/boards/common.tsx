import type { ReactNode } from 'react'
import type { UseQueryResult } from '@tanstack/react-query'
import { ApiError } from '../../../shared/api/ApiError'
import { Button } from '../../../shared/ui/Button'
import { Skeleton } from '../../../shared/ui/Skeleton'
import { CmsResultError } from '../../../shared/api/cmsPost'

export const fmtInt = (v: number): string => Math.round(v).toLocaleString('es-CO')
export const fmtDec = (v: number): string => v.toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export function boardError(e: unknown): string {
  if (e instanceof CmsResultError) return e.message
  if (e instanceof ApiError) return e.status === 403 ? 'Tu cuenta no tiene permiso para ver este tablero.' : e.message
  return e instanceof Error ? e.message : 'No se pudo cargar la información.'
}

/** Estado de carga / error con reintento / contenido, para cada bloque del tablero. */
export function Block<T>({ q, children, height = 'h-32' }: { q: UseQueryResult<T>; children: (data: T) => ReactNode; height?: string }) {
  if (q.isLoading) return <Skeleton className={`${height} w-full`} />
  if (q.isError)
    return (
      <div role="alert" className="flex flex-col items-start gap-2 rounded-lg border border-line bg-surface p-3 text-sm">
        <p>No se pudo cargar: {boardError(q.error)}</p>
        <Button variant="secondary" onClick={() => void q.refetch()}>Reintentar</Button>
      </div>
    )
  if (q.data === undefined) return null
  return <>{children(q.data)}</>
}

/** Interruptor de dos o tres opciones (Peor / Mejor, etc.). */
export function Segmented<V extends string | number>({ label, value, onChange, options }: { label: string; value: V; onChange: (v: V) => void; options: Array<{ value: V; label: string }> }) {
  return (
    <div role="group" aria-label={label} className="inline-flex overflow-hidden rounded border border-line">
      {options.map((o) => (
        <button key={String(o.value)} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)} className={`min-h-touch px-3 text-xs ${o.value === value ? 'bg-accent text-accent-fg' : 'bg-surface hover:bg-subtle'}`}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

/** Tarjetas extra: a partir de la sexta gráfica quedan plegadas. */
export function MoreCharts({ children }: { children: ReactNode }) {
  return (
    <details>
      <summary className="min-h-touch cursor-pointer py-2 text-sm text-muted">Ver más gráficas</summary>
      <div className="grid gap-3 lg:grid-cols-2">{children}</div>
    </details>
  )
}
