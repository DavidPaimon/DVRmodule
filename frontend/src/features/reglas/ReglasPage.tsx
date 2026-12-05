import { lazy, Suspense } from 'react'
import { PageHeader, Skeleton, Tabs } from '../../shared/ui'

// Cada pestaña se carga al abrirla: la portada aparece al instante y el JS de mapa, tareas y formularios no pesa al inicio.
const RulesTab = lazy(() => import('./RulesTab').then((m) => ({ default: m.RulesTab })))
const AssignmentTab = lazy(() => import('./AssignmentTab').then((m) => ({ default: m.AssignmentTab })))
const GeofencesTab = lazy(() => import('./GeofencesTab').then((m) => ({ default: m.GeofencesTab })))
const TasksTab = lazy(() => import('./TasksTab').then((m) => ({ default: m.TasksTab })))
const ComplianceTab = lazy(() => import('./ComplianceTab').then((m) => ({ default: m.ComplianceTab })))

const wrap = (node: React.ReactNode) => <Suspense fallback={<Skeleton className="h-40 w-full" />}>{node}</Suspense>

export default function ReglasPage() {
  return (
    <div>
      <PageHeader title="Reglas" description="Crea reglas, asígnalas a tus vehículos y dibuja las geocercas que usan." />
      <Tabs
        label="Reglas"
        tabs={[
          { id: 'reglas', label: 'Reglas', panel: wrap(<RulesTab />) },
          { id: 'asignacion', label: 'Asignación', panel: wrap(<AssignmentTab />) },
          { id: 'geocercas', label: 'Geocercas', panel: wrap(<GeofencesTab />) },
          { id: 'tareas', label: 'Tareas', panel: wrap(<TasksTab />) },
          { id: 'cumplimiento', label: 'Cumplimiento', panel: wrap(<ComplianceTab />) },
        ]}
      />
    </div>
  )
}
