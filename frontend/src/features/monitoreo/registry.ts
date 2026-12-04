import { lazy } from 'react'
import type { FeatureEntry } from '../../app/featureRegistry'

const entries: FeatureEntry[] = [
  { names: ['weizhi'], component: lazy(() => import('./location/LocationPage')) },
  { names: ['section:monitoreo'], component: lazy(() => import('./location/MonitoreoSection')) },
]

export default entries
