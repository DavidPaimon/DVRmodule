import { Tabs } from '../../shared/ui'
import { OmPanel } from './OmPanel'
import { ParamPanel } from './ParamPanel'
import { PRIVI, useHasPrivilege } from './privileges'
import { RemotePanel } from './RemotePanel'
import { UpgradePanel } from './UpgradePanel'

/** Tareas hacia los equipos: actualización automática, parámetros, actualización remota y mantenimiento. */
export function TasksTab() {
  const has = useHasPrivilege()
  const tabs = [
    { id: 'auto', label: 'Actualización automática', panel: <UpgradePanel variant="normal" />, show: true },
    { id: 'subiao', label: 'Actualización SuBiao', panel: <UpgradePanel variant="subiao" />, show: has(PRIVI.upgradeSuBiao) },
    { id: 'param', label: 'Parámetros', panel: <ParamPanel />, show: has(PRIVI.paramTask) },
    { id: 'remote', label: 'Actualización remota', panel: <RemotePanel />, show: has(PRIVI.remoteUpgrade) },
    { id: 'om', label: 'Mantenimiento', panel: <OmPanel />, show: has(PRIVI.omTasks) },
  ].filter((t) => t.show)
  return <Tabs label="Tareas" tabs={tabs} />
}
