import { lazy } from 'react'
import type { FeatureEntry } from '../../app/featureRegistry'
import { catalogs } from './catalog'

const EntityPage = lazy(() => import('./EntityPage'))
const TeamsPage = lazy(() => import('./pages/TeamsPage'))
const FunctionsPage = lazy(() => import('./pages/FunctionsPage'))

// `names` = `name` de la hoja del menú de CMSV6 (sección «Gestión»; la portada de la sección la pinta el listado estándar).
const entries: FeatureEntry[] = [
  { names: catalogs.map((c) => c.menuName), component: EntityPage },
  { names: ['VehicleTeamZtree'], component: TeamsPage },
  { names: ['commonUseFunction'], component: FunctionsPage },
]

export default entries
