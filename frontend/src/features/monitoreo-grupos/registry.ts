import { lazy } from 'react'
import type { FeatureEntry } from '../../app/featureRegistry'

const entries: FeatureEntry[] = [
  { names: ['group_monitor'], component: lazy(() => import('./group/GroupMonitorPage')) },
  { names: ['multi_track'], component: lazy(() => import('./multi/MultiTrackPage')) },
]

export default entries
