import { lazy } from 'react'
import type { FeatureEntry } from '../../app/featureRegistry'
import { REPORTS } from './catalog.generated'

const ReportRoute = lazy(() => import('./ReportRoute'))
const ReportsHome = lazy(() => import('./ReportsHome'))

const entries: FeatureEntry[] = [
  { names: ['section:reportes'], component: ReportsHome },
  { names: REPORTS.map((r) => r.name), component: ReportRoute },
]

export default entries
