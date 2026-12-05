import { cmsRead, REPORT_CONFIG } from './api'
import { readValues, secretsFromRaw } from './model'
import type { Secrets, SettingsScreen, Values } from './types'

export interface Loaded {
  values: Values
  secretSet: Record<string, boolean>
}

export const allFields = (s: SettingsScreen) => s.sections.flatMap((x) => x.fields)

async function fetchRaw(screen: SettingsScreen, signal?: AbortSignal): Promise<Record<string, unknown>> {
  const load = screen.load ?? { action: REPORT_CONFIG }
  let raw = await cmsRead<Record<string, unknown>>(load.action, load.params, signal)
  if (load.extra) raw = { ...raw, ...(await load.extra()) }
  if (load.root) raw = (raw?.[load.root] as Record<string, unknown>) ?? {}
  if (load.pick) raw = load.pick(raw)
  return raw ?? {}
}

/** Lee y normaliza; los secretos se descartan aquí, antes de entrar a la caché de consultas. */
export async function loadSettings(screen: SettingsScreen, signal?: AbortSignal): Promise<Loaded> {
  return readValues(allFields(screen), await fetchRaw(screen, signal))
}

/** Valor vigente de los secretos, leído justo antes de guardar. Nunca se cachea ni se pinta. */
export async function loadFreshSecrets(screen: SettingsScreen): Promise<Secrets> {
  return secretsFromRaw(allFields(screen), await fetchRaw(screen))
}
