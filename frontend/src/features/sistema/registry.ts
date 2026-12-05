import { lazy } from 'react'
import type { FeatureEntry } from '../../app/featureRegistry'

const SistemaPage = lazy(() => import('./SistemaPage'))

// `server` es la raíz del menú CMSV6 «Servidores y parámetros» (menuMap: server → sección «sistema»).
const entries: FeatureEntry[] = [{ names: ['section:sistema', 'server'], component: SistemaPage }]

export default entries
