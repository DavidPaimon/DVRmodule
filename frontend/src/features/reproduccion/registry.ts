import { lazy, type ComponentType } from 'react'
import type { FeatureEntry } from '../../app/featureRegistry'

const entries: FeatureEntry[] = [
  { names: ['playback'], component: lazy(() => import('./PlaybackPage')) },
  { names: ['section:reproduccion'], component: lazy(() => import('./ReproduccionSection')) },
  { names: ['driver-identification-evidence'], component: lazy<ComponentType>(() => import('./evidence/EvidencePages').then((m) => ({ default: m.DriverEvidencePage }))) },
  { names: ['vehicle-operation-monitoring-evidence'], component: lazy<ComponentType>(() => import('./evidence/EvidencePages').then((m) => ({ default: m.OperationEvidencePage }))) },
  { names: ['equipment-failure-monitoring-evidence'], component: lazy<ComponentType>(() => import('./evidence/EvidencePages').then((m) => ({ default: m.EquipmentEvidencePage }))) },
]

export default entries
