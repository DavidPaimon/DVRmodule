import type { ComponentType, LazyExoticComponent } from 'react'
import type { MenuLeaf } from '../features/navigation/menuMap'

/** Props que recibe toda pantalla de función registrada. */
export interface FeatureProps {
  leaf: MenuLeaf
}

export interface FeatureEntry {
  /** `name` de la hoja del menú de CMSV6, o `section:<id>` para la portada de una sección. */
  names: string[]
  component: LazyExoticComponent<ComponentType<FeatureProps>> | LazyExoticComponent<ComponentType>
}

// Cada feature declara sus pantallas en `src/features/<feature>/registry.ts` (export default FeatureEntry[]).
const modules = import.meta.glob<{ default: FeatureEntry[] }>('../features/*/registry.ts', { eager: true })

const byName = new Map<string, FeatureEntry['component']>()
for (const mod of Object.values(modules)) {
  for (const entry of mod.default) for (const name of entry.names) byName.set(name, entry.component)
}

export function featureFor(name: string): FeatureEntry['component'] | undefined {
  return byName.get(name)
}

export function registeredNames(): string[] {
  return [...byName.keys()]
}
