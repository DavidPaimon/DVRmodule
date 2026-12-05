import { lazy } from 'react'
import type { FeatureEntry } from '../../app/featureRegistry'

const ReglasPage = lazy(() => import('./ReglasPage'))

/** Portada de la sección y la hoja `guize`; las 13 pestañas internas del CMS se reagrupan en 4. */
const entries: FeatureEntry[] = [{ names: ['section:reglas', 'guize'], component: ReglasPage }]

export default entries
