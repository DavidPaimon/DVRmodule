import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { server } from '../../../test/server'
import { renderUi } from '../../../test/sistemaUtils'
import { SettingsPage } from './SettingsPage'
import { useUnsavedGuard } from './useUnsavedGuard'
import type { SettingsScreen } from './types'

import { vi as viTimeout } from 'vitest'
viTimeout.setConfig({ testTimeout: 40_000 })

const SECRET = 'SMTP-SUPER-SECRETO-123'

const screenDef: SettingsScreen = {
  kind: 'settings',
  id: 'prueba',
  group: 'parametros',
  title: 'Prueba',
  load: { action: 'StandardServerAction_loadPrueba' },
  sections: [
    {
      id: 'correo',
      title: 'Correo',
      fields: [
        { key: 'host', label: 'Servidor', type: 'text', required: true, maxLength: 10 },
        { key: 'port', label: 'Puerto', type: 'number', min: 1, max: 65535, required: true },
        { key: 'ssl', label: 'Usar SSL', type: 'switch' },
        { key: 'mode', label: 'Modo', type: 'select', options: [{ value: 'a', label: 'Modo A' }, { value: 'b', label: 'Modo B' }], required: true },
        { key: 'pass', label: 'Contraseña SMTP', type: 'secret' },
        { key: 'to', label: 'Destinos', type: 'list', sep: ';' },
      ],
      save: { action: 'StandardServerAction_saveCorreo' },
    },
    {
      id: 'otro',
      title: 'Otro bloque',
      fields: [{ key: 'days', label: 'Días', type: 'number', min: 1, max: 30, default: 7 }],
      save: { action: 'StandardServerAction_saveOtro' },
    },
  ],
}

const base = { host: 'smtp.x', port: 25, ssl: '1', mode: 'a', pass: SECRET, to: 'a@x.com;b@x.com', days: 7 }

function mockLoad(over: Record<string, unknown> = {}) {
  server.use(http.get('/api/cms/StandardServerAction_loadPrueba', () => HttpResponse.json({ result: 0, ...base, ...over })))
}

function captureSave(action: string, status = 200, body: Record<string, unknown> = { result: 0 }) {
  const calls: Array<Record<string, unknown>> = []
  server.use(
    http.post(`/api/cms/${action}`, async ({ request }) => {
      calls.push((await request.json()) as Record<string, unknown>)
      return HttpResponse.json(body, { status })
    }),
  )
  return calls
}

const user = () => userEvent.setup()

describe('SettingsPage', () => {
  it('carga los valores, enmascara el secreto y nunca lo pone en el DOM', async () => {
    mockLoad()
    renderUi(<SettingsPage screen={screenDef} />)
    expect(await screen.findByLabelText('Servidor')).toHaveValue('smtp.x')
    expect(screen.getByLabelText('Puerto')).toHaveValue('25')
    expect(screen.getByRole('switch', { name: 'Usar SSL' })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByLabelText('Modo')).toHaveValue('a')
    expect(screen.getByLabelText('Valor guardado y oculto')).toHaveTextContent('••••••••')
    expect(document.body.innerHTML).not.toContain(SECRET)
    expect(screen.getByRole('button', { name: 'Guardar correo' })).toBeDisabled()
  })

  it('error al leer: mensaje y reintento', async () => {
    server.use(http.get('/api/cms/StandardServerAction_loadPrueba', () => HttpResponse.json({ code: 'cms_error', message: 'El CMS no responde' }, { status: 502 })))
    renderUi(<SettingsPage screen={screenDef} />)
    expect(await screen.findByText('El CMS no responde')).toBeInTheDocument()
    mockLoad()
    await user().click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(await screen.findByLabelText('Servidor')).toBeInTheDocument()
  })

  it('valida antes de enviar: sin petición y con mensajes por campo', async () => {
    mockLoad()
    const calls = captureSave('StandardServerAction_saveCorreo')
    renderUi(<SettingsPage screen={screenDef} />)
    const u = user()
    const port = await screen.findByLabelText('Puerto')
    await u.clear(port)
    await u.type(port, '70000')
    const host = screen.getByLabelText('Servidor')
    await u.clear(host)
    await u.click(screen.getByRole('button', { name: 'Guardar correo' }))
    expect(await screen.findByText('Debe estar entre 1 y 65535.')).toBeInTheDocument()
    expect(screen.getByText('Este dato es obligatorio.')).toBeInTheDocument()
    expect(calls).toHaveLength(0)
    await u.type(host, 'demasiadolargo')
    await u.click(screen.getByRole('button', { name: 'Guardar correo' }))
    expect(await screen.findByText('Máximo 10 caracteres.')).toBeInTheDocument()
  })

  it('guardado parcial: solo envía los campos de la sección y fusiona el secreto vigente leído justo antes', async () => {
    mockLoad()
    const correo = captureSave('StandardServerAction_saveCorreo')
    const otro = captureSave('StandardServerAction_saveOtro')
    renderUi(<SettingsPage screen={screenDef} />)
    const u = user()
    const port = await screen.findByLabelText('Puerto')
    await u.clear(port)
    await u.type(port, '587')
    await u.click(screen.getByRole('button', { name: 'Guardar correo' }))
    expect(await screen.findByText(/Se guardó «Correo» \(1 cambio\)/)).toBeInTheDocument()
    expect(correo).toEqual([{ host: 'smtp.x', port: 587, ssl: '1', mode: 'a', pass: SECRET, to: 'a@x.com;b@x.com' }])
    expect(document.body.innerHTML).not.toContain(SECRET)
    expect(otro).toHaveLength(0)
    expect(screen.getByRole('button', { name: 'Guardar correo' })).toBeDisabled()
  })

  it('el secreto solo se envía cuando el usuario lo cambia', async () => {
    mockLoad()
    const correo = captureSave('StandardServerAction_saveCorreo')
    renderUi(<SettingsPage screen={screenDef} />)
    const u = user()
    await u.click(await screen.findByRole('button', { name: 'Cambiar Contraseña SMTP' }))
    await u.type(screen.getByLabelText('Contraseña SMTP'), 'nueva-clave')
    await u.click(screen.getByRole('button', { name: 'Guardar correo' }))
    await waitFor(() => expect(correo).toHaveLength(1))
    expect(correo[0]).toMatchObject({ pass: 'nueva-clave' })
    expect(await screen.findByLabelText('Valor guardado y oculto')).toBeInTheDocument()
    expect(document.body.innerHTML).not.toContain('nueva-clave')
  })

  it('doble clic en Guardar envía una sola petición', async () => {
    mockLoad()
    const correo = captureSave('StandardServerAction_saveCorreo')
    renderUi(<SettingsPage screen={screenDef} />)
    const u = user()
    await u.click(await screen.findByRole('switch', { name: 'Usar SSL' }))
    await u.dblClick(screen.getByRole('button', { name: 'Guardar correo' }))
    await screen.findByText(/Se guardó «Correo»/)
    expect(correo).toHaveLength(1)
    expect(correo[0]).toMatchObject({ ssl: '0' })
  })

  it('error del CMS: muestra el mensaje, conserva lo escrito y permite reintentar', async () => {
    mockLoad()
    const correo = captureSave('StandardServerAction_saveCorreo', 422, { code: 'cms_error', message: 'Puerto ocupado' })
    renderUi(<SettingsPage screen={screenDef} />)
    const u = user()
    const port = await screen.findByLabelText('Puerto')
    await u.clear(port)
    await u.type(port, '26')
    await u.click(screen.getByRole('button', { name: 'Guardar correo' }))
    expect(await screen.findByText('No se guardó. Puerto ocupado')).toBeInTheDocument()
    expect(screen.getByLabelText('Puerto')).toHaveValue('26')
    expect(screen.getByText('Hay cambios sin guardar.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Guardar correo' })).toBeEnabled()
    expect(correo).toHaveLength(1)
  })

  it('un resultado distinto de 0 con HTTP 200 también es error', async () => {
    mockLoad()
    captureSave('StandardServerAction_saveOtro', 200, { result: 7 })
    renderUi(<SettingsPage screen={screenDef} />)
    const u = user()
    const days = await screen.findByLabelText('Días')
    await u.clear(days)
    await u.type(days, '9')
    await u.click(screen.getByRole('button', { name: 'Guardar otro bloque' }))
    expect(await screen.findByText(/No se guardó\./)).toBeInTheDocument()
  })

  it('informa de cambios sin guardar y permite descartarlos', async () => {
    mockLoad()
    const onDirty = vi.fn()
    renderUi(<SettingsPage screen={screenDef} onDirtyChange={onDirty} />)
    const u = user()
    await u.click(await screen.findByRole('switch', { name: 'Usar SSL' }))
    expect(onDirty).toHaveBeenLastCalledWith(true)
    await u.click(screen.getAllByRole('button', { name: 'Descartar cambios' })[0]!)
    expect(onDirty).toHaveBeenLastCalledWith(false)
    expect(screen.getByRole('switch', { name: 'Usar SSL' })).toHaveAttribute('aria-checked', 'true')
  })

  it('agrega y quita elementos de una lista editable', async () => {
    mockLoad()
    const correo = captureSave('StandardServerAction_saveCorreo')
    renderUi(<SettingsPage screen={screenDef} />)
    const u = user()
    await u.click(await screen.findByRole('button', { name: 'Quitar elemento 1' }))
    await u.click(screen.getByRole('button', { name: 'Agregar elemento' }))
    await u.type(screen.getByLabelText('Destinos, elemento 2'), 'c@x.com')
    await u.click(screen.getByRole('button', { name: 'Guardar correo' }))
    await waitFor(() => expect(correo).toHaveLength(1))
    expect(correo[0]).toMatchObject({ to: 'b@x.com;c@x.com' })
  })
})

describe('confirmación al salir', () => {
  function Host() {
    const [dirty, setDirty] = useState(false)
    const { guard, dialog } = useUnsavedGuard(dirty)
    const [shown, setShown] = useState('a')
    return (
      <div>
        <SettingsPage screen={screenDef} onDirtyChange={setDirty} />
        <button onClick={() => guard(() => setShown('b'))}>Ir a otro ajuste</button>
        <output data-testid="shown">{shown}</output>
        {dialog}
      </div>
    )
  }

  it('pide confirmar si hay cambios y respeta la elección', async () => {
    mockLoad()
    renderUi(<Host />)
    const u = user()
    await u.click(await screen.findByRole('switch', { name: 'Usar SSL' }))
    await u.click(screen.getByRole('button', { name: 'Ir a otro ajuste' }))
    expect(await screen.findByRole('dialog', { name: 'Hay cambios sin guardar' })).toBeInTheDocument()
    await u.click(screen.getByRole('button', { name: 'Seguir editando' }))
    expect(screen.getByTestId('shown')).toHaveTextContent('a')
    await u.click(screen.getByRole('button', { name: 'Ir a otro ajuste' }))
    await u.click(screen.getByRole('button', { name: 'Descartar y salir' }))
    expect(screen.getByTestId('shown')).toHaveTextContent('b')
  })

  it('sin cambios navega directo', async () => {
    mockLoad()
    renderUi(<Host />)
    await screen.findByLabelText('Servidor')
    await user().click(screen.getByRole('button', { name: 'Ir a otro ajuste' }))
    expect(screen.getByTestId('shown')).toHaveTextContent('b')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
