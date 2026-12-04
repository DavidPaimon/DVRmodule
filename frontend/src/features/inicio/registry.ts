import { lazy } from 'react'
import type { FeatureEntry } from '../../app/featureRegistry'

const entries: FeatureEntry[] = [
  { names: ['section:inicio'], component: lazy(() => import('./InicioSection')) },
  { names: ['safeDashboard'], component: lazy(() => import('./SafeDashboardPage')) },
]

export default entries
