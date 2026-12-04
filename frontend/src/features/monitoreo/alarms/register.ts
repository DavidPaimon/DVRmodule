import { createElement } from 'react'
import { registerLocationSlot } from '../location/slots'
import { AlarmBell } from './components/AlarmBell'
import { AlarmPanel } from './components/AlarmPanel'
import { VehicleAlarmsTab } from './components/VehicleAlarmsTab'
import { alarmEngine } from './engine'

/** Pestaña "Alarmas" con el contador de pendientes en la etiqueta (se vuelve a registrar al cambiar). */
let unregisterTab: (() => void) | null = null
let lastLabel = ''
function registerTab(): void {
  const n = alarmEngine.pendingCount
  const label = n > 0 ? `Alarmas (${n > 99 ? '99+' : n})` : 'Alarmas'
  if (label === lastLabel) return
  lastLabel = label
  unregisterTab?.()
  unregisterTab = registerLocationSlot('bottomTabs', { id: 'alarmas', label, order: 10, render: () => createElement(AlarmPanel) })
}
registerTab()
alarmEngine.subscribe(registerTab)

// El indicador monta el sondeo de alarmas (siempre activo mientras el mapa está abierto) y los popups.
registerLocationSlot('mapOverlays', { id: 'alarmas-indicador', order: 20, render: () => createElement(AlarmBell) })
registerLocationSlot('detailTabs', { id: 'alarmas', label: 'Alarmas', order: 20, render: (vehicle) => createElement(VehicleAlarmsTab, { vehicle }) })
