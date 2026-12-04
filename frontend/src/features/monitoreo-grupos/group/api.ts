import { assertResultOk, cmsPost } from '../../../shared/api/cmsPost'
import { cms } from '../../../shared/api/cms'
import { parseSavedConfig, serializeConfig, validateConfig, type GroupConfig } from './groupConfig'

/** La configuración viaja dentro de los datos comunes del índice (`groupMonitorData`). Solo lectura. */
export async function loadGroupConfig(signal?: AbortSignal): Promise<GroupConfig> {
  const raw = await cms<{ groupMonitorData?: unknown }>('StandardLoginAction_loadIndexCommData', undefined, { signal, timeoutMs: 30_000 })
  return parseSavedConfig(raw?.groupMonitorData)
}

/** ESCRITURA (parámetro de usuario tipo 7). Valida antes: nunca envía más de 2048 caracteres. */
export async function saveGroupConfig(cfg: GroupConfig): Promise<void> {
  const problem = validateConfig(cfg)
  if (problem) throw new Error(problem)
  assertResultOk(await cmsPost<{ result?: number }>('StandardUserAction_saveParamInfos', { strParam: serializeConfig(cfg) }))
}
