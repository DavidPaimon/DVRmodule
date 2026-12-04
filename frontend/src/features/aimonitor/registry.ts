import { lazy } from 'react'
import type { FeatureEntry } from '../../app/featureRegistry'

const entries: FeatureEntry[] = [{ names: ['safety_monitor'], component: lazy(() => import('./SafetyMonitorPage')) }]

export default entries
