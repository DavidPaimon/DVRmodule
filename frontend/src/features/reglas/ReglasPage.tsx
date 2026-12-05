import { PageHeader, Tabs } from '../../shared/ui'
import { AssignmentTab } from './AssignmentTab'
import { ComplianceTab } from './ComplianceTab'
import { GeofencesTab } from './GeofencesTab'
import { RulesTab } from './RulesTab'
import { TasksTab } from './TasksTab'

export default function ReglasPage() {
  return (
    <div>
      <PageHeader title="Reglas" description="Crea reglas, asígnalas a tus vehículos y dibuja las geocercas que usan." />
      <Tabs
        label="Reglas"
        tabs={[
          { id: 'reglas', label: 'Reglas', panel: <RulesTab /> },
          { id: 'asignacion', label: 'Asignación', panel: <AssignmentTab /> },
          { id: 'geocercas', label: 'Geocercas', panel: <GeofencesTab /> },
          { id: 'tareas', label: 'Tareas', panel: <TasksTab /> },
          { id: 'cumplimiento', label: 'Cumplimiento', panel: <ComplianceTab /> },
        ]}
      />
    </div>
  )
}
