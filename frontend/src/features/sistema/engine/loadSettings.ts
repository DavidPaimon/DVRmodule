import { cmsRead, REPORT_CONFIG } from './api'
import { readValues } from './model'
import type { SettingsScreen, Values } from './types'

export interface Loaded {
  values: Values
  secretSet: Record<string, boolean>
}

export const allFields = (s: SettingsScreen) => s.sections.flatMap((x) => x.fields)

/** Lee y normaliza; los secretos se descartan aquí, antes de entrar a la caché de consultas. */
export async function loadSettings(screen: SettingsScreen, signal?: AbortSignal): Promise<Loaded> {
  const load = screen.load ?? { action: REPORT_CONFIG }
  let raw = await cmsRead<Record<string, unknown>>(load.action, load.params, signal)
  if (load.root) raw = (raw?.[load.root] as Record<string, unknown>) ?? {}
  if (load.pick) raw = load.pick(raw)
  return readValues(allFields(screen), raw ?? {})
}

