import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { RULE_TYPE_BY_ID } from '../ruleTypes'
import { buildPayload } from '../serialize'
import { markersBody, mockCms, renderWithProviders } from '../testkit'
import { RuleForm } from './RuleForm'
import type { Values } from './schema'

const type = (id: number) => RULE_TYPE_BY_ID.get(id)!

function setup(id: number, onSubmit = vi.fn()) {
  mockCms('StandardLoginAction_allMarkerLists', markersBody)
  const user = userEvent.setup()
  renderWithProviders(<RuleForm type={type(id)} submitLabel="Guardar regla" onSubmit={onSubmit} onCancel={() => {}} />)
  return { user, onSubmit }
}
const name = (user: ReturnType<typeof userEvent.setup>, v: string) => user.type(screen.getByLabelText('Nombre de la regla'), v)
const submit = (user: ReturnType<typeof userEvent.setup>) => user.click(screen.getByRole('button', { name: 'Guardar regla' }))
const last = (fn: ReturnType<typeof vi.fn>) => fn.mock.calls.at(-1)![0] as Values

describe('RuleForm: tipos representativos', () => {
  it('fatiga: valores por defecto, rango y envío', async () => {
    const { user, onSubmit } = setup(1)
    expect(screen.getByLabelText(/Tiempo máximo de conducción/)).toHaveValue('240')
    expect(screen.getByLabelText(/Descanso mínimo/)).toHaveValue('20')
    await submit(user)
    expect(screen.getByText('Este dato es obligatorio.')).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()

    await name(user, 'Fatiga turno')
    await user.clear(screen.getByLabelText(/Descanso mínimo/))
    await user.type(screen.getByLabelText(/Descanso mínimo/), '0')
    await submit(user)
    expect(screen.getByText('No puede ser cero.')).toBeInTheDocument()
    await user.clear(screen.getByLabelText(/Descanso mínimo/))
    await user.type(screen.getByLabelText(/Descanso mínimo/), '30')
    await submit(user)
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(last(onSubmit)).toMatchObject({ name: 'Fatiga turno', travelTime: '240', restTime: '30' })
  })

  it('fatiga: los niveles aparecen solo si se activa «Alarma por niveles»', async () => {
    const { user } = setup(1)
    expect(screen.queryByLabelText(/Nivel 1/)).toBeNull()
    await user.click(screen.getByLabelText('Alarma por niveles'))
    expect(screen.getByLabelText(/Nivel 5/)).toBeInTheDocument()
    await name(user, 'x')
    await submit(user)
    expect(screen.getAllByText('Este dato es obligatorio.').length).toBeGreaterThanOrEqual(5)
  })

  it('velocidad en zona: zona obligatoria, mínima ≤ máxima y ambos cero', async () => {
    const { user, onSubmit } = setup(4)
    await name(user, 'Velocidad almacén')
    await submit(user)
    expect(await screen.findByText('Elige una zona.')).toBeInTheDocument()
    await screen.findByRole('option', { name: 'Almacén Norte' })
    expect(screen.queryByRole('option', { name: 'Región china' })).toBeNull()
    await user.selectOptions(screen.getByLabelText('Zona'), 'Almacén Norte')
    await user.type(screen.getByLabelText(/Velocidad máxima/), '60')
    await user.clear(screen.getByLabelText(/Velocidad mínima/))
    await user.type(screen.getByLabelText(/Velocidad mínima/), '70')
    await submit(user)
    expect(screen.getByText('La mínima no puede superar a la máxima.')).toBeInTheDocument()
    await user.clear(screen.getByLabelText(/Velocidad mínima/))
    await user.type(screen.getByLabelText(/Velocidad mínima/), '10')
    await submit(user)
    await waitFor(() => expect(onSubmit).toHaveBeenCalled())
    expect(last(onSubmit)).toMatchObject({ markId: '7', maxSpeed: '60', minSpeed: '10', basicSpeedLimit: '80' })
  })

  it('velocidad por horario: el límite fijo se oculta con límite por porcentaje y las fechas se validan', async () => {
    const { user } = setup(5)
    expect(screen.getByLabelText(/Velocidad máxima/)).toBeInTheDocument()
    await user.selectOptions(screen.getByLabelText('Tipo de límite'), '% de la ficha del vehículo')
    expect(screen.queryByLabelText(/Velocidad máxima/)).toBeNull()
    expect(screen.getByLabelText(/Porcentaje/)).toBeInTheDocument()
    await name(user, 'Horario')
    await user.click(screen.getByLabelText('Limitar a un rango de fechas'))
    await user.type(screen.getByLabelText('Desde'), '2026-05-10')
    await user.type(screen.getByLabelText('Hasta'), '2026-05-01')
    await submit(user)
    expect(screen.getByText('La fecha final no puede ser anterior a la inicial.')).toBeInTheDocument()
  })

  it('vinculación de alarmas: tipos obligatorios, máximo 32 y sin repetidos', async () => {
    const { user, onSubmit } = setup(13)
    await name(user, 'Vincular')
    await submit(user)
    expect(screen.getByText('Elige al menos un tipo.')).toBeInTheDocument()
    const ids = screen.getByLabelText('Tipos de alarma que activan la regla')
    await user.type(ids, '1,2,2')
    await submit(user)
    expect(screen.getByText('Hay códigos repetidos.')).toBeInTheDocument()
    await user.clear(ids)
    await user.type(ids, Array.from({ length: 33 }, (_, i) => i + 1).join(','))
    await submit(user)
    expect(screen.getByText('Máximo 32 tipos.')).toBeInTheDocument()
    await user.clear(ids)
    await user.type(ids, '624,637')
    await submit(user)
    await waitFor(() => expect(onSubmit).toHaveBeenCalled())
    expect(buildPayload(type(13), last(onSubmit))).toMatchObject({ selatp: '624,637', type: 13 })
  })

  it('fotografía programada: franjas, intervalo mínimo y canales', async () => {
    const { user, onSubmit } = setup(8)
    expect(screen.getByLabelText('Franja 1: inicio')).toHaveValue('00:00:00')
    await name(user, 'Fotos')
    await submit(user)
    expect(screen.getByText('Elige al menos un canal.')).toBeInTheDocument()
    await user.click(screen.getByLabelText('CH1'))
    await user.type(screen.getByLabelText(/Intervalo/), '1')
    await submit(user)
    expect(screen.getByText('Debe ser al menos 2.')).toBeInTheDocument()
    await user.clear(screen.getByLabelText(/Intervalo/))
    await user.type(screen.getByLabelText(/Intervalo/), '30')
    await submit(user)
    await waitFor(() => expect(onSubmit).toHaveBeenCalled())
    expect(last(onSubmit)).toMatchObject({ cameras: ['1'], interval: '30', resolution: '3' })
  })

  it('velocidad por tramos: exige al menos un tramo completo y permite agregar filas', async () => {
    const { user, onSubmit } = setup(11)
    await name(user, 'Ruta tramos')
    await screen.findByRole('option', { name: 'Ruta Sur' })
    await user.selectOptions(screen.getByLabelText('Ruta'), 'Ruta Sur')
    await submit(user)
    expect(screen.getByText('Agrega al menos 1 fila.')).toBeInTheDocument()
    const fieldset = screen.getByRole('group', { name: 'Tramos de la ruta' })
    const f = within(fieldset)
    await user.type(f.getByLabelText('Posición inicial (m) (fila 1)'), '0')
    await user.type(f.getByLabelText('Posición final (m) (fila 1)'), '500')
    await user.type(f.getByLabelText('Velocidad mínima (fila 1)'), '10')
    await user.type(f.getByLabelText('Velocidad máxima (fila 1)'), '1000')
    await user.type(f.getByLabelText('Radio (m) (fila 1)'), '30')
    await submit(user)
    expect(screen.getByText('«Velocidad máxima» debe ser como máximo 999.')).toBeInTheDocument()
    await user.clear(f.getByLabelText('Velocidad máxima (fila 1)'))
    await user.type(f.getByLabelText('Velocidad máxima (fila 1)'), '80')
    await user.click(f.getByRole('button', { name: 'Agregar fila' }))
    expect(f.getByLabelText('Radio (m) (fila 2)')).toBeInTheDocument()
    await submit(user)
    await waitFor(() => expect(onSubmit).toHaveBeenCalled())
    expect(buildPayload(type(11), last(onSubmit)).param).toContain('0;500;10;80;30')
  })

  it('estacionamiento prolongado: el ancho de línea solo se pide para líneas', async () => {
    const { user } = setup(6)
    expect(screen.queryByLabelText(/Ancho de la línea/)).toBeNull()
    await user.selectOptions(screen.getByLabelText('Tipo de zona'), 'Línea')
    expect(screen.getByLabelText(/Ancho de la línea/)).toHaveValue('100')
    await user.clear(screen.getByLabelText(/Tiempo detenido/))
    await user.type(screen.getByLabelText(/Tiempo detenido/), '10')
    await name(user, 'Parada')
    await submit(user)
    expect(screen.getByText('Debe ser al menos 60.')).toBeInTheDocument()
  })

  it('verificación de conductor: el umbral de fallo no supera al de acierto', async () => {
    const { user } = setup(17)
    await name(user, 'DSM')
    await user.type(screen.getByLabelText(/Canal de captura/), '1')
    await user.type(screen.getByLabelText(/Reintentos/), '3')
    await user.type(screen.getByLabelText(/Coincidencia mínima de acierto/), '50')
    await user.type(screen.getByLabelText(/Coincidencia máxima de fallo/), '80')
    await submit(user)
    expect(screen.getByText('El umbral de fallo no puede superar al de acierto.')).toBeInTheDocument()
  })

  it('exceso de velocidad clasificado: la voz del grado grave va en `text` separada por punto y coma', async () => {
    const { user, onSubmit } = setup(39)
    await name(user, 'Exceso')
    for (const [label, v] of [['Leve: exceso', '10'], ['Leve: duración', '5'], ['General: exceso', '20'], ['General: duración', '10'], ['Grave: exceso', '30']] as const) {
      await user.type(screen.getByLabelText(new RegExp(label)), v)
    }
    await user.type(screen.getByLabelText(/Grave: duración/), '4000')
    await submit(user)
    expect(screen.getByText('Debe ser como máximo 3600.')).toBeInTheDocument()
    await user.clear(screen.getByLabelText(/Grave: duración/))
    await user.type(screen.getByLabelText(/Grave: duración/), '60')
    await user.type(screen.getByLabelText('Grave: voz'), 'Reduzca la velocidad')
    await submit(user)
    await waitFor(() => expect(onSubmit).toHaveBeenCalled())
    expect(buildPayload(type(39), last(onSubmit)).text).toBe(';;Reduzca la velocidad')
  })

  it('«Más opciones» se abre solo cuando allí hay un error y valida rangos de repetición, video y horario', async () => {
    const { user, onSubmit } = setup(42)
    await name(user, 'Marcha')
    const details = screen.getByText('Más opciones').closest('details')!
    expect(details.open).toBe(false)
    await user.click(screen.getByText('Más opciones'))
    await user.type(screen.getByLabelText(/Repetir recordatorio/), '31')
    await user.clear(screen.getByLabelText(/Segundos de video/))
    await user.type(screen.getByLabelText(/Segundos de video/), '1801')
    await user.clear(screen.getByLabelText('Hora de fin'))
    await user.type(screen.getByLabelText('Hora de fin'), '00:00:00')
    await submit(user)
    expect(screen.getByText('Debe ser como máximo 30.')).toBeInTheDocument()
    expect(screen.getByText('Debe ser como máximo 1800.')).toBeInTheDocument()
    expect(screen.getByText(/La hora de fin no puede ser 00:00:00/)).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('video mayor que cero exige canales; teléfonos y correos se validan', async () => {
    const { user, onSubmit } = setup(42)
    await name(user, 'Marcha')
    await user.click(screen.getByText('Más opciones'))
    await user.clear(screen.getByLabelText(/Segundos de video/))
    await user.type(screen.getByLabelText(/Segundos de video/), '20')
    await user.type(screen.getByLabelText('Teléfonos para SMS'), '555;abc')
    await user.type(screen.getByLabelText('Correos de aviso'), 'a@b.co;malo')
    await submit(user)
    expect(screen.getByText('Elige al menos un canal.')).toBeInTheDocument()
    expect(screen.getByText(/Teléfono no válido/)).toBeInTheDocument()
    expect(screen.getByText(/Correo no válido/)).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('cruce de medianoche: fin anterior al inicio suma un día', () => {
    const t = type(42)
    const payload = buildPayload(t, { name: 'N', timeBegin: '22:00:00', timeEnd: '06:00:00', drivingTime: '480' } as Values)
    expect(payload.beginTime).toBe(79200)
    expect(payload.endTime).toBe(21600 + 86400)
  })
})
