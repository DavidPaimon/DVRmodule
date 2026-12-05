import { lazy, Suspense } from 'react'
import { Skeleton } from '../../../shared/ui'
import type { Datum, RadarDatum, TrendDatum } from './charts'

const Lazy = {
  Bar: lazy(() => import('./charts').then((m) => ({ default: m.BarSummary }))),
  Pie: lazy(() => import('./charts').then((m) => ({ default: m.PieSummary }))),
  Radar: lazy(() => import('./charts').then((m) => ({ default: m.RadarSummary }))),
  Trend: lazy(() => import('./charts').then((m) => ({ default: m.TrendSummary }))),
}

const fallback = <Skeleton className="h-64 w-full" />

export const BarBlock = (p: { data: Datum[]; label: string; unit?: string }) => (
  <Suspense fallback={fallback}>
    <Lazy.Bar {...p} />
  </Suspense>
)
export const PieBlock = (p: { data: Datum[]; label: string }) => (
  <Suspense fallback={fallback}>
    <Lazy.Pie {...p} />
  </Suspense>
)
export const RadarBlock = (p: { data: RadarDatum[]; label: string }) => (
  <Suspense fallback={fallback}>
    <Lazy.Radar {...p} />
  </Suspense>
)
export const TrendBlock = (p: { data: TrendDatum[]; label: string; compareLabel?: string }) => (
  <Suspense fallback={fallback}>
    <Lazy.Trend {...p} />
  </Suspense>
)
