import { NotFoundPage } from '../../../app/NotFoundPage'
import type { FeatureProps } from '../../../app/featureRegistry'
import { ListScreen } from '../engine/ListScreen'
import { CONFIGS } from './configs'

/** Pantalla genérica: toma su configuración por el nombre de la hoja del menú. */
export default function EngineScreen({ leaf }: FeatureProps) {
  const cfg = CONFIGS[leaf.name]
  if (!cfg) return <NotFoundPage inShell />
  return <ListScreen key={cfg.id} cfg={cfg} />
}
