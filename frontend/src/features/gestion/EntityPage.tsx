import { CrudPage } from './engine/CrudPage'
import type { FeatureProps } from '../../app/featureRegistry'
import { catalogByMenuName } from './catalog'
import { NotFoundPage } from '../../app/NotFoundPage'

/** Pantalla de gestión: busca el catálogo por el `name` de la hoja del menú y lo pinta con el motor CRUD. */
export default function EntityPage({ leaf }: FeatureProps) {
  const cfg = catalogByMenuName[leaf.name]
  if (!cfg) return <NotFoundPage inShell />
  return <CrudPage key={cfg.id} cfg={cfg} />
}
