import { QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { queryClient } from '../../shared/api/queryClient'
import { ToastViewport } from '../../shared/ui'
import { server } from '../../test/server'
import { monitoreoHandlers } from '../monitoreo/__mocks__/handlers'
import { buildMockSeeds } from '../monitoreo/__mocks__/fleet'
import { stubLayout, stubMatchMedia } from '../monitoreo/__mocks__/testing'
import { aimonitorHandlers, mockAlarm, mockBatch } from './__mocks__/handlers'
import { createMemoryAlarmSource } from './alarmSource'
import { emptyEngine } from './engine'
import SafetyMonitorPage from './SafetyMonitorPage'
import { useSafetyStore } from './store'

const seed = buildMockSeeds({ size: 10 })[0]!
const renderPage = (source?: ReturnType<typeof createMemoryAlarmSource>) =>
  render(<QueryClientProvider client={queryClient}><MemoryRouter><SafetyMonitorPage source={source} /><ToastViewport /></MemoryRouter></QueryClientProvider>)

beforeEach(() => {
  document.cookie = 'dvr_csrf=test; Path=/'
  stubLayout(800, 600)
  stubMatchMedia((q) => q.includes('min-width: 1024px'))
  useSafetyStore.setState({ engine: emptyEngine() })
})
afterEach(() => vi.restoreAllMocks())

describe('Monitor AI', () => {
  it('por defecto no toca la cola de alarmas del servidor y avisa que el flujo no está conectado', async () => {
    const m = aimonitorHandlers({ vehicleId: seed.id })
    server.use(...monitoreoHandlers({ size: 10 }), ...m.handlers)
    renderPage()
    expect(await screen.findByText(/flujo de alarmas en vivo todavía no está conectado/)).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: /Vehículos de alto riesgo ahora: 1/ })).toBeInTheDocument()
    expect(screen.getByText('Sin alarmas por ahora')).toBeInTheDocument()
    expect(m.state.alarmFeedCalls).toBe(0)
  })

  it('muestra la alarma recibida, abre panel y detalle con evidencias, y procesa con un solo envío', async () => {
    const m = aimonitorHandlers({ vehicleId: seed.id })
    server.use(...monitoreoHandlers({ size: 10 }), ...m.handlers)
    const source = createMemoryAlarmSource([mockBatch([mockAlarm(seed.devId, 'g1')])])
    renderPage(source)
    const user = userEvent.setup()
    const open = await screen.findByRole('button', { name: new RegExp(`Abrir alarmas de ${seed.plate}`) })
    expect(screen.getByText('Alto riesgo')).toBeInTheDocument()
    await user.click(open)
    const detailBtn = await screen.findByRole('button', { name: /Ver detalle de Alarma tipo 800/ })
    await user.click(detailBtn)
    const dlg = await screen.findByRole('dialog', { name: 'Alarma tipo 800' })
    expect(await within(dlg).findByLabelText('Video 1 de la alarma')).toHaveAttribute('src', expect.stringContaining('%2Fv%2F1.web.mp4'))
    expect(within(dlg).getByAltText('Foto 1 de la alarma')).toBeInTheDocument()
    await user.click(within(dlg).getByRole('button', { name: 'Procesar alarma' }))
    const handle = await screen.findByRole('dialog', { name: 'Procesar alarma' })
    await user.click(within(handle).getByLabelText('Falso positivo'))
    await user.dblClick(within(handle).getByRole('button', { name: 'Marcar como procesada' }))
    await waitFor(() => expect(m.state.handled).toHaveLength(1))
    expect(m.state.handled[0]).toMatchObject({ vehiIdnos: 'g1', handleStatus: 8 })
    expect(await screen.findByText('La alarma quedó procesada.')).toBeInTheDocument()
    expect(useSafetyStore.getState().engine.alarms.g1!.handled?.way).toBe(8)
  })

  it('si el servidor rechaza procesar, avisa y deja la alarma sin procesar', async () => {
    const m = aimonitorHandlers({ vehicleId: seed.id, handleResult: 9 })
    server.use(...monitoreoHandlers({ size: 10 }), ...m.handlers)
    renderPage(createMemoryAlarmSource([mockBatch([mockAlarm(seed.devId, 'g1')])]))
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: new RegExp(`Abrir alarmas de ${seed.plate}`) }))
    await user.click(await screen.findByRole('checkbox', { name: /Marcar Alarma tipo 800/ }))
    await user.click(screen.getByRole('button', { name: /Procesar marcadas \(1\)/ }))
    await user.click(within(await screen.findByRole('dialog', { name: 'Procesar alarma' })).getByRole('button', { name: 'Marcar como procesada' }))
    expect(await screen.findByText(/No se pudo procesar/)).toBeInTheDocument()
    expect(useSafetyStore.getState().engine.alarms.g1!.handled).toBeNull()
  })

  it('evidencia vacía o con error muestra mensaje útil', async () => {
    const m = aimonitorHandlers({ vehicleId: seed.id, evidence: 'empty' })
    server.use(...monitoreoHandlers({ size: 10 }), ...m.handlers)
    renderPage(createMemoryAlarmSource([mockBatch([mockAlarm(seed.devId, 'g1')])]))
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: new RegExp(`Abrir alarmas de ${seed.plate}`) }))
    await user.click(await screen.findByRole('button', { name: /Ver detalle/ }))
    expect(await screen.findByText(/no tiene fotos ni videos todavía/)).toBeInTheDocument()
  })

  it('quitar vehículos marcados pide confirmación y es solo local', async () => {
    const m = aimonitorHandlers({ vehicleId: seed.id })
    server.use(...monitoreoHandlers({ size: 10 }), ...m.handlers)
    renderPage(createMemoryAlarmSource([mockBatch([mockAlarm(seed.devId, 'g1')])]))
    const user = userEvent.setup()
    await user.click(await screen.findByRole('checkbox', { name: `Marcar ${seed.plate}` }))
    await user.click(screen.getByRole('button', { name: 'Quitar marcados' }))
    await user.click(within(screen.getByRole('dialog', { name: 'Quitar de la pantalla' })).getByRole('button', { name: /Quitar 1 vehículo/ }))
    expect(await screen.findByText('Sin alarmas por ahora')).toBeInTheDocument()
    expect(m.state.handled).toHaveLength(0)
  })

  it('ajustes: guarda la ventana emergente con el cuerpo esperado y un solo envío', async () => {
    const m = aimonitorHandlers({ vehicleId: seed.id })
    server.use(...monitoreoHandlers({ size: 10 }), ...m.handlers)
    renderPage()
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Ventana emergente' }))
    const dlg = await screen.findByRole('dialog', { name: 'Ajustes del monitor' })
    expect(within(dlg).getAllByRole('tab').map((t) => t.textContent)).toEqual(['Alarmas ocultas', 'Ventana emergente', 'Sonido', 'Tarjetas de riesgo'])
    await user.click(within(dlg).getByRole('tab', { name: 'Ventana emergente' }))
    await user.click(within(dlg).getByRole('switch', { name: /Avisar con una ventana emergente/ }))
    const save = within(dlg).getByRole('button', { name: 'Guardar aviso emergente' })
    fireEvent.click(save)
    fireEvent.click(save)
    await waitFor(() => expect(m.state.saved.win).toHaveLength(1))
    expect(m.state.saved.win![0]).toEqual({ armString: '800', enable: 0, occasion: 1 })
    expect(await screen.findByText('El aviso emergente quedó desactivado.')).toBeInTheDocument()
  })

  it('clasificación de riesgo: abre la tabla con puesto, nivel y puntaje', async () => {
    const m = aimonitorHandlers({ vehicleId: seed.id })
    server.use(...monitoreoHandlers({ size: 10 }), ...m.handlers)
    renderPage()
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: /Vehículos de alto riesgo ahora/ }))
    const dlg = await screen.findByRole('dialog', { name: 'Vehículos de alto riesgo ahora' })
    expect(await within(dlg).findByRole('table')).toBeInTheDocument()
    expect(within(dlg).getAllByRole('row').length).toBeGreaterThan(1)
    expect(within(dlg).getAllByText('Alto riesgo').length).toBeGreaterThan(0)
  })
})
