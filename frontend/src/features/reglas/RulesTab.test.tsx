import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { server } from '../../test/server'
import { RulesTab } from './RulesTab'
import { RULE_TYPE_BY_ID } from './ruleTypes'
import { buildPayload, defaultValues } from './serialize'
import { act, cmsError, markersBody, mockCms, renderWithProviders, vehiclesBody } from './testkit'

const fatigue = RULE_TYPE_BY_ID.get(1)!
const rowOf = (id: number, name: string, over: Record<string, unknown> = {}) => ({
  ...buildPayload(fatigue, { ...defaultValues(fatigue), name }, id),
  id,
  company: { id: 1, name: 'Empresa Uno' },
  ...over,
})

const base = () => {
  mockCms('StandardVehicleRuleAction_getRuleCustomizeConfig', { result: 0, info: { dataValue: '-1' } })
  mockCms('StandardLoginAction_allMarkerLists', markersBody)
  mockCms('StandardApiAction_queryUserVehicle', vehiclesBody)
}

describe('RulesTab: lista', () => {
  it('estado vacío con indicación de qué hacer', async () => {
    base()
    mockCms('StandardVehicleRuleAction_loadVehicleRules', { result: 0, infos: [], pagination: { totalRecords: 0 } })
    renderWithProviders(<RulesTab />)
    expect(await screen.findByText(/Aún no hay reglas de «Conducción fatigada»/)).toBeInTheDocument()
    expect(screen.getByText(/Usa «Nueva regla»/)).toBeInTheDocument()
  })

  it('error de servidor con botón para reintentar', async () => {
    base()
    let n = 0
    server.use(
      http.get(act('StandardVehicleRuleAction_loadVehicleRules'), () => {
        n += 1
        return n === 1 ? HttpResponse.json(cmsError, { status: 400 }) : HttpResponse.json({ result: 0, infos: [rowOf(1, 'Turno noche')], pagination: { totalRecords: 1 } })
      }),
    )
    const user = userEvent.setup()
    renderWithProviders(<RulesTab />)
    expect(await screen.findByRole('alert')).toHaveTextContent('El CMS rechazó la operación.')
    await user.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(await screen.findByText('Turno noche')).toBeInTheDocument()
  })

  it('pide el listado con el tipo elegido y el nombre buscado', async () => {
    base()
    const calls = mockCms('StandardVehicleRuleAction_loadVehicleRules', { result: 0, infos: [], pagination: { totalRecords: 0 } })
    const user = userEvent.setup()
    renderWithProviders(<RulesTab />)
    await waitFor(() => expect(calls).toHaveLength(1))
    expect(calls[0]!.url.searchParams.get('ruleType')).toBe('fatigue')
    await user.selectOptions(screen.getByLabelText('Tipo de regla'), 'Velocidad en zona')
    await waitFor(() => expect(calls.at(-1)!.url.searchParams.get('ruleType')).toBe('areaSpeed'))
    await user.type(screen.getByLabelText(/Buscar por nombre/), 'norte')
    await user.click(screen.getByRole('button', { name: 'Buscar' }))
    await waitFor(() => expect(calls.at(-1)!.url.searchParams.get('name')).toBe('norte'))
  })

  it('la configuración del servidor restringe los tipos ofrecidos', async () => {
    mockCms('StandardVehicleRuleAction_getRuleCustomizeConfig', { result: 0, info: { dataValue: '1,4' } })
    mockCms('StandardVehicleRuleAction_loadVehicleRules', { result: 0, infos: [], pagination: { totalRecords: 0 } })
    renderWithProviders(<RulesTab />)
    const select = await screen.findByLabelText('Tipo de regla')
    expect(within(select).getAllByRole('option').map((o) => o.textContent)).toEqual(['Conducción fatigada', 'Velocidad en zona'])
  })
})

describe('RulesTab: escrituras', () => {
  it('borra una regla con confirmación que la nombra y un doble clic envía una sola petición', async () => {
    base()
    mockCms('StandardVehicleRuleAction_loadVehicleRules', { result: 0, infos: [rowOf(11, 'Turno noche')], pagination: { totalRecords: 1 } })
    const del = mockCms('StandardVehicleRuleAction_delVehicleRule', { result: 0 })
    const user = userEvent.setup()
    renderWithProviders(<RulesTab />)
    await user.click(await screen.findByRole('button', { name: 'Borrar Turno noche' }))
    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveTextContent('«Turno noche»')
    await user.dblClick(within(dialog).getByRole('button', { name: 'Borrar regla' }))
    expect(await screen.findByText('Regla «Turno noche» borrada.')).toBeInTheDocument()
    expect(del).toHaveLength(1)
    expect(del[0]!.url.searchParams.get('id')).toBe('11')
  })

  it('un error del CMS al borrar deja la regla y muestra el mensaje', async () => {
    base()
    mockCms('StandardVehicleRuleAction_loadVehicleRules', { result: 0, infos: [rowOf(11, 'Turno noche')], pagination: { totalRecords: 1 } })
    mockCms('StandardVehicleRuleAction_delVehicleRule', cmsError, 400)
    const user = userEvent.setup()
    renderWithProviders(<RulesTab />)
    await user.click(await screen.findByRole('button', { name: 'Borrar Turno noche' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Borrar regla' }))
    expect(await screen.findByText('El CMS rechazó la operación.')).toBeInTheDocument()
    expect(screen.getByText('Turno noche')).toBeInTheDocument()
  })

  it('crea una regla con el asistente: tipo, parámetros y vehículos; guarda y asigna', async () => {
    base()
    mockCms('StandardVehicleRuleAction_loadVehicleRules', { result: 0, infos: [], pagination: { totalRecords: 0 } })
    const merge = mockCms('StandardVehicleRuleAction_mergeVehicleRule', { result: 0, id: 55 })
    const permit = mockCms('StandardVehicleRuleAction_saveRulePermitNew', { result: 0 })
    const user = userEvent.setup()
    renderWithProviders(<RulesTab />)
    await user.click(await screen.findByRole('button', { name: /Nueva regla/ }))
    await user.type(screen.getByLabelText('Buscar tipo de regla'), 'fatiga')
    expect(screen.queryByRole('button', { name: 'Peaje' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Conducción fatigada' }))
    expect(screen.queryByLabelText('Aplicar a todos los vehículos')).toBeNull()
    await user.type(screen.getByLabelText('Nombre de la regla'), 'Fatiga flota')
    await user.click(screen.getByRole('button', { name: 'Continuar' }))
    await user.click(screen.getByLabelText('Solo a los vehículos que elija'))
    await user.click(screen.getByRole('button', { name: 'Guardar regla' }))
    expect(screen.getByText('Elige al menos un vehículo o cambia la opción.')).toBeInTheDocument()
    expect(merge).toHaveLength(0)
    await user.click(await screen.findByLabelText('ABC-123'))
    await user.dblClick(screen.getByRole('button', { name: 'Guardar regla' }))
    expect(await screen.findByText('Regla «Fatiga flota» creada y asignada a 1 vehículo.')).toBeInTheDocument()
    expect(merge).toHaveLength(1)
    expect(merge[0]!.body).toMatchObject({ name: 'Fatiga flota', type: 1, matchAllVehi: 0, beginTime: 0, endTime: 86399 })
    expect(permit).toHaveLength(1)
    expect(permit[0]!.url.searchParams.get('id')).toBe('55')
    expect(permit[0]!.url.searchParams.get('isAssign')).toBe('0')
    expect(permit[0]!.body).toEqual({ permits: 'ABC-123' })
  })

  it('si la regla se guardó pero falla la asignación, reintentar no la duplica', async () => {
    base()
    mockCms('StandardVehicleRuleAction_loadVehicleRules', { result: 0, infos: [], pagination: { totalRecords: 0 } })
    const merge = mockCms('StandardVehicleRuleAction_mergeVehicleRule', { result: 0, id: 56 })
    let fail = true
    const permits: unknown[] = []
    server.use(
      http.post(act('StandardVehicleRuleAction_saveRulePermitNew'), async ({ request }) => {
        permits.push(await request.text())
        return fail ? HttpResponse.json(cmsError, { status: 400 }) : HttpResponse.json({ result: 0 })
      }),
    )
    const user = userEvent.setup()
    renderWithProviders(<RulesTab />)
    await user.click(await screen.findByRole('button', { name: /Nueva regla/ }))
    await user.click(screen.getByRole('button', { name: 'Conducción fatigada' }))
    await user.type(screen.getByLabelText('Nombre de la regla'), 'Otra')
    await user.click(screen.getByRole('button', { name: 'Continuar' }))
    await user.click(screen.getByLabelText('Solo a los vehículos que elija'))
    await user.click(await screen.findByLabelText('XYZ-999'))
    await user.click(screen.getByRole('button', { name: 'Guardar regla' }))
    expect(await screen.findByText(/La regla se guardó, pero no se pudo asignar/)).toBeInTheDocument()
    fail = false
    await user.click(screen.getByRole('button', { name: 'Guardar regla' }))
    expect(await screen.findByText(/creada y asignada a 1 vehículo/)).toBeInTheDocument()
    expect(merge).toHaveLength(1)
    expect(permits).toHaveLength(2)
  })

  it('«todos los vehículos» marca matchAllVehi y no asigna', async () => {
    base()
    mockCms('StandardVehicleRuleAction_loadVehicleRules', { result: 0, infos: [], pagination: { totalRecords: 0 } })
    const merge = mockCms('StandardVehicleRuleAction_mergeVehicleRule', { result: 0, id: 57 })
    const user = userEvent.setup()
    renderWithProviders(<RulesTab />)
    await user.click(await screen.findByRole('button', { name: /Nueva regla/ }))
    await user.click(screen.getByRole('button', { name: 'Conducción fatigada' }))
    await user.type(screen.getByLabelText('Nombre de la regla'), 'Global')
    await user.click(screen.getByRole('button', { name: 'Continuar' }))
    await user.click(screen.getByLabelText('A todos los vehículos'))
    await user.click(screen.getByLabelText('Compartir con toda la organización'))
    await user.click(screen.getByRole('button', { name: 'Guardar regla' }))
    await screen.findByText('Regla «Global» creada.')
    expect(merge[0]!.body).toMatchObject({ matchAllVehi: 1, globalShare: 1 })
  })

  it('edita una regla: carga sus datos, valida y guarda con su id', async () => {
    base()
    mockCms('StandardVehicleRuleAction_loadVehicleRules', { result: 0, infos: [rowOf(11, 'Turno noche')], pagination: { totalRecords: 1 } })
    mockCms('StandardVehicleRuleAction_findVehicleRule', { result: 0, rule: rowOf(11, 'Turno noche', { param: undefined, name: 'Turno noche' }) })
    const merge = mockCms('StandardVehicleRuleAction_mergeVehicleRule', { result: 0, id: 11 })
    const user = userEvent.setup()
    renderWithProviders(<RulesTab />)
    await user.click(await screen.findByRole('button', { name: 'Editar Turno noche' }))
    const nameInput = await screen.findByLabelText('Nombre de la regla')
    expect(nameInput).toHaveValue('Turno noche')
    await user.clear(nameInput)
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))
    expect(screen.getByText('Este dato es obligatorio.')).toBeInTheDocument()
    expect(merge).toHaveLength(0)
    await user.type(nameInput, 'Turno madrugada')
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))
    expect(await screen.findByText('Regla «Turno madrugada» actualizada.')).toBeInTheDocument()
    expect(merge[0]!.body).toMatchObject({ id: 11, name: 'Turno madrugada', type: 1 })
  })

  it('duplica una regla como «(copia)» sin id', async () => {
    base()
    mockCms('StandardVehicleRuleAction_loadVehicleRules', { result: 0, infos: [rowOf(11, 'Turno noche')], pagination: { totalRecords: 1 } })
    const merge = mockCms('StandardVehicleRuleAction_mergeVehicleRule', { result: 0, id: 12 })
    const user = userEvent.setup()
    renderWithProviders(<RulesTab />)
    await user.click(await screen.findByRole('button', { name: 'Duplicar Turno noche' }))
    await screen.findByText(/Se creó «Turno noche \(copia\)»/)
    expect(merge[0]!.body).toMatchObject({ name: 'Turno noche (copia)' })
    expect(merge[0]!.body).not.toHaveProperty('id')
  })
})

describe('RulesTab: asignar y quitar', () => {
  const assignRows = (state: string) => ({
    result: 0,
    infos: state === '1' ? [{ id: 5, vehiIDNO: 'ABC-123' }] : [{ id: 6, vehiIDNO: 'XYZ-999' }],
    pagination: { totalRecords: 1 },
  })

  it('asigna a vehículos sin asignar y quita de asignados con confirmación', async () => {
    base()
    mockCms('StandardVehicleRuleAction_loadVehicleRules', { result: 0, infos: [rowOf(11, 'Turno noche', { matchAllVehi: 1 })], pagination: { totalRecords: 1 } })
    mockCms('StandardVehicleRuleAction_getAssignVehicles', ({ url }) => assignRows(url.searchParams.get('isAssign') ?? '0'))
    const permit = mockCms('StandardVehicleRuleAction_saveRulePermitNew', { result: 0 })
    const user = userEvent.setup()
    renderWithProviders(<RulesTab />)
    await user.click(await screen.findByRole('button', { name: 'Asignar Turno noche' }))
    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveTextContent('no se evalúan por separado')
    expect(within(dialog).getByRole('button', { name: 'Asignar a 0 vehículos' })).toBeDisabled()
    await user.click(await within(dialog).findByLabelText('XYZ-999'))
    await user.dblClick(within(dialog).getByRole('button', { name: 'Asignar a 1 vehículo' }))
    expect(await screen.findByText('Regla «Turno noche» asignada a 1 vehículo.')).toBeInTheDocument()
    expect(permit).toHaveLength(1)
    expect(permit[0]!.url.searchParams.get('isAssign')).toBe('0')
    expect(permit[0]!.body).toEqual({ permits: '6' })

    await user.selectOptions(within(dialog).getByLabelText('Mostrar'), 'Vehículos asignados')
    await user.click(await within(dialog).findByLabelText('ABC-123'))
    await user.click(within(dialog).getByRole('button', { name: 'Quitar de 1 vehículo' }))
    expect(within(dialog).getByText('¿Quitar la regla «Turno noche» de 1 vehículo?')).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Sí, quitar' }))
    expect(await screen.findByText('Regla «Turno noche» quitada de 1 vehículo.')).toBeInTheDocument()
    expect(permit[1]!.url.searchParams.get('isAssign')).toBe('1')
    expect(permit[1]!.body).toEqual({ permits: '5' })
  })

  it('asigna a empresas', async () => {
    base()
    mockCms('StandardVehicleRuleAction_loadVehicleRules', { result: 0, infos: [rowOf(11, 'Turno noche')], pagination: { totalRecords: 1 } })
    mockCms('StandardVehicleRuleAction_getAssignVehicles', { result: 0, infos: [], pagination: { totalRecords: 0 } })
    mockCms('StandardLoginAction_loadCompanyList', { result: 0, companys: [{ id: 1, name: 'Empresa Uno' }, { id: 2, name: 'Empresa Dos' }] })
    const permit = mockCms('StandardVehicleRuleAction_saveCompanyRulePermitNew', { result: 0 })
    const user = userEvent.setup()
    renderWithProviders(<RulesTab />)
    await user.click(await screen.findByRole('button', { name: 'Asignar Turno noche' }))
    const dialog = screen.getByRole('dialog')
    expect(await within(dialog).findByText('No hay vehículos sin asignar')).toBeInTheDocument()
    await user.click(within(dialog).getByRole('tab', { name: 'Empresas' }))
    await user.click(await within(dialog).findByLabelText('Empresa Dos'))
    await user.click(within(dialog).getByRole('button', { name: 'Asignar a 1 empresa' }))
    expect(await screen.findByText('Regla «Turno noche» asignada a 1 empresa.')).toBeInTheDocument()
    expect(permit[0]!.url.searchParams.get('id')).toBe('11')
    expect(permit[0]!.url.searchParams.get('ruleType')).toBe('1')
    expect(permit[0]!.url.searchParams.get('isAssign')).toBe('0')
    expect(permit[0]!.url.searchParams.get('cid')).toBe('2')
  })
})
