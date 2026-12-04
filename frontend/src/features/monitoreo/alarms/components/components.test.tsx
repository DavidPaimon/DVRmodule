import { QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it } from 'vitest'
import { queryClient } from '../../../../shared/api/queryClient'
import { useAuth } from '../../../auth/store'
import { server } from '../../../../test/server'
import { stubLayout } from '../../__mocks__/testing'
import { LocationContext, type LocationContextValue } from '../../location/slots'
import { alarmsHandlers } from '../__mocks__/handlers'
import { alarmEngine } from '../engine'
import type { AlarmEvent } from '../types'
import { AlarmPanel } from './AlarmPanel'
import { HandleDialog } from './HandleDialog'

const ctx: LocationContextValue = { vehicles: [], allVehicles: [], selected: null, select: () => {}, isMobile: false }
const wrap = (ui: ReactNode) => (
  <QueryClientProvider client={queryClient}>
    <LocationContext.Provider value={ctx}>{ui}</LocationContext.Provider>
  </QueryClientProvider>
)
const alarm = (o: Record<string, unknown> = {}) => ({ DevIDNO: 'D1', guid: 'g1', time: '2026-12-04 10:00:00', type: 11, stType: 11, Gps: { mlat: 4.6, mlng: -74.1, sp: 600, t4: 3 }, ...o })

beforeEach(() => {
  alarmEngine.reset()
  alarmEngine.configure({ resolve: (d) => (d === 'D1' ? { id: 1, plate: 'AAA111', company: 'Empresa A' } : undefined) })
  useAuth.setState({ me: { account: 'admin', privileges: [], menu: [], flags: { userId: 5 }, serverVersion: '' } })
  document.cookie = 'dvr_csrf=t; Path=/'
  stubLayout(900, 400)
})

describe('AlarmPanel', () => {
  it('muestra vacío y luego la fila con contadores y tipo en español', async () => {
    render(wrap(<AlarmPanel />))
    expect(screen.getByText('Sin alarmas en esta categoría')).toBeInTheDocument()
    act(() => void alarmEngine.ingest([alarm()]))
    const tab = await screen.findByRole('tab', { name: /Exceso de velocidad/ })
    await userEvent.click(tab)
    expect(await screen.findByText('AAA111', { selector: 'button' })).toBeInTheDocument()
    expect(screen.getByText('0/1')).toBeInTheDocument()
  })

  it('el filtro de texto sin coincidencias ofrece quitar filtros', async () => {
    act(() => void alarmEngine.ingest([alarm()]))
    localStorage.setItem('alarmas.tab', JSON.stringify('speed'))
    render(wrap(<AlarmPanel />))
    await userEvent.type(screen.getByLabelText('Buscar'), 'zzz')
    expect(await screen.findByText('Ninguna alarma coincide')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Quitar filtros' }))
    expect(await screen.findByText('AAA111', { selector: 'button' })).toBeInTheDocument()
  })
})

describe('HandleDialog', () => {
  const events = (): AlarmEvent[] => {
    alarmEngine.ingest([alarm()])
    return [alarmEngine.getEvent('g1') as AlarmEvent]
  }

  it('valida antes de enviar y no escribe', async () => {
    const mock = alarmsHandlers()
    server.use(...mock.handlers)
    render(wrap(<HandleDialog events={events()} onClose={() => {}} />))
    await userEvent.click(screen.getByRole('button', { name: 'Revisar y guardar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/Elige qué quieres hacer/)
    expect(mock.state.handled).toHaveLength(0)
  })

  it('doble clic en Guardar atención = una sola petición y marca la alarma atendida', async () => {
    const mock = alarmsHandlers({ delayMs: 150 })
    server.use(...mock.handlers)
    let closed = false
    render(wrap(<HandleDialog events={events()} onClose={() => (closed = true)} />))
    await userEvent.click(screen.getByLabelText('Registrar la atención'))
    await userEvent.type(await screen.findByLabelText('Mensaje o descripción de la atención'), 'Se llamó al conductor')
    await userEvent.selectOptions(screen.getByLabelText('Método de atención'), '3')
    await userEvent.click(screen.getByRole('button', { name: 'Revisar y guardar' }))
    const dlg = await screen.findByRole('dialog', { name: 'Confirmar atención' })
    const save = within(dlg).getByRole('button', { name: 'Guardar atención' })
    await userEvent.dblClick(save)
    await waitFor(() => expect(closed).toBe(true))
    expect(mock.state.handled).toHaveLength(1)
    expect(mock.state.handled[0]).toMatchObject({ HandleFlag: 2, HandleWay: 3, AccountID: 5, HandleInfo: 'Se llamó al conductor' })
    expect(alarmEngine.getEvent('g1')?.handled).toBe(true)
  })

  it('error del servidor: muestra mensaje útil y la alarma sigue sin atender', async () => {
    const mock = alarmsHandlers({ handleError: true })
    server.use(...mock.handlers)
    render(wrap(<HandleDialog events={events()} onClose={() => {}} />))
    await userEvent.click(screen.getByLabelText('Limpiar la alarma de la lista'))
    await userEvent.click(screen.getByRole('button', { name: 'Revisar y guardar' }))
    await userEvent.click(within(await screen.findByRole('dialog', { name: 'Confirmar atención' })).getByRole('button', { name: 'Guardar atención' }))
    expect(await screen.findByText(/No se guardó la atención: El servidor rechazó la atención/)).toBeInTheDocument()
    expect(alarmEngine.getEvent('g1')?.handled).toBe(false)
  })
})
