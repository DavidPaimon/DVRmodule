import { BellRing } from 'lucide-react'
import { EmptyState } from '../../../shared/ui/EmptyState'
import { registerDefaultLocationSlot } from './slots'

/** Placeholder de "Alarmas": otro módulo lo reemplaza registrando un tab con id `alarmas`. */
registerDefaultLocationSlot('bottomTabs', {
  id: 'alarmas',
  label: 'Alarmas',
  order: 10,
  render: () => (
    <EmptyState
      icon={<BellRing className="h-8 w-8" />}
      title="Alarmas en tiempo real"
      description="Esta pestaña todavía no está disponible en esta versión."
    />
  ),
})
