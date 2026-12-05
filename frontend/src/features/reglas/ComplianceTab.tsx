import { Tabs } from '../../shared/ui'
import { CompliancePanel, PlanPanel } from './CompliancePanel'
import { PRIVI, useHasPrivilege } from './privileges'

/** Reglas de cumplimiento del mercado chino (búsqueda, verificación 809, mensajes). */
export function ComplianceTab() {
  const has = useHasPrivilege()
  const tabs = [
    { id: 'inspect', label: 'Regla de búsqueda', panel: <CompliancePanel id="inspect" />, show: true },
    { id: 'checkPost', label: 'Verificación 809', panel: <><CompliancePanel id="checkPost" /><div className="mt-8 border-t border-line pt-6"><PlanPanel id="checkPost" /></div></>, show: has(PRIVI.checkPost) },
    { id: 'messages', label: 'Mensajes', panel: <><CompliancePanel id="messages" /><div className="mt-8 border-t border-line pt-6"><PlanPanel id="messages" /></div></>, show: has(PRIVI.messages) },
  ].filter((t) => t.show)
  return <Tabs label="Cumplimiento" tabs={tabs} />
}
