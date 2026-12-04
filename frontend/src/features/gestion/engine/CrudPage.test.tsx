import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import { queryClient } from '../../../shared/api/queryClient'
import { ToastViewport } from '../../../shared/ui'
import { server } from '../../../test/server'
import { meBody } from '../../../test/utils'
import { useAuth } from '../../auth/store'
import { CrudPage } from './CrudPage'
import type { EntityConfig, Row } from './types'

const cfg: EntityConfig = {
  id: 'prueba',
  menuName: 'Prueba',
  title: 'Cosas',
  singular: 'cosa',
  gender: 'f',
  privileges: { create: [900], edit: [901], remove: [902] },
  rowId: (r) => String(r.id),
  rowLabel: (r) => String(r.name),
  list: { action: 'StandardThingAction_load', query: { type: '1' }, rp: 2, searchParam: 'name', searchPlaceholder: 'Nombre' },
  columns: [
    { key: 'name', header: 'Nombre', path: 'name', primary: true },
    { key: 'qty', header: 'Cantidad', path: 'qty' },
  ],
  fields: [
    { name: 'name', label: 'Nombre', type: 'text', required: true, maxLength: 5 },
    { name: 'qty', label: 'Cantidad', type: 'number', integer: true, min: 0, max: 10 },
    { name: 'secret', label: 'Clave', type: 'password', maxLength: 16 },
  ],
  find: { action: 'StandardThingAction_find', idParam: 'id', pick: (r) => r.thing as Row },
  save: { action: 'StandardThingAction_merge', encoding: 'json-field' },
  remove: { action: 'StandardThingAction_delete', idParam: 'id', blockedReason: (r) => (r.locked ? 'Está en uso.' : undefined) },
}

const DB: Row[] = [
  { id: 1, name: 'Uno', qty: 1, hidden: 'x' },
  { id: 2, name: 'Dos', qty: 2 },
  { id: 3, name: 'Tres', qty: 3, locked: true },
]

function page(rows: Row[], p: number, rp: number) {
  const slice = rows.slice((p - 1) * rp, p * rp)
  return { result: 0, pagination: { currentPage: p, totalRecords: rows.length, pageRecords: rp }, infos: slice }
}

function renderCrud(c: EntityConfig = cfg) {
  return render(
    <QueryClientProvider client={queryClient}>
      <CrudPage cfg={c} />
      <ToastViewport />
    </QueryClientProvider>,
  )
}

const calls: Array<{ url: string; body: string }> = []

beforeEach(() => {
  calls.length = 0
  document.cookie = 'dvr_csrf=tok; Path=/'
  useAuth.setState({ status: 'authenticated', me: meBody({ privileges: [900, 901, 902] }), sessionExpired: false, error: null })
  server.use(
    http.post('/api/cms/StandardThingAction_load', async ({ request }) => {
      const body = await request.text()
      calls.push({ url: request.url, body })
      const f = new URLSearchParams(body)
      const q = f.get('name') ?? ''
      const rows = DB.filter((r) => String(r.name).toLowerCase().includes(q.toLowerCase()))
      return HttpResponse.json(page(rows, Number(f.get('page')), Number(f.get('rp'))))
    }),
  )
})

describe('CrudPage', () => {
  it('lista con paginación en el servidor y pide la página siguiente', async () => {
    renderCrud()
    expect(await screen.findByText('Uno')).toBeInTheDocument()
    expect(screen.queryByText('Tres')).not.toBeInTheDocument()
    expect(calls[0]?.url).toContain('type=1')
    expect(new URLSearchParams(calls[0]?.body).get('rp')).toBe('2')
    await userEvent.click(screen.getByRole('button', { name: 'Página siguiente' }))
    expect(await screen.findByText('Tres')).toBeInTheDocument()
    expect(new URLSearchParams(calls.at(-1)?.body).get('page')).toBe('2')
  })

  it('busca por texto y recuerda el filtro', async () => {
    renderCrud()
    await screen.findByText('Uno')
    await userEvent.type(screen.getByLabelText('Buscar'), 'dos')
    await userEvent.click(screen.getByRole('button', { name: /^Buscar$/ }))
    await waitFor(() => expect(screen.queryByText('Uno')).not.toBeInTheDocument())
    expect(screen.getByText('Dos')).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem('gestion:filtros:prueba') ?? '{}').search).toBe('dos')
  })

  it('estado vacío con sugerencia', async () => {
    server.use(http.post('/api/cms/StandardThingAction_load', () => HttpResponse.json(page([], 1, 2))))
    renderCrud()
    expect(await screen.findByText('No hay cosas registrados')).toBeInTheDocument()
    expect(screen.getByText(/Usa «Nuevo cosa»/)).toBeInTheDocument()
  })

  it('error del servidor con reintento', async () => {
    server.use(http.post('/api/cms/StandardThingAction_load', () => HttpResponse.json({ code: 'upstream_unavailable', message: 'CMS no disponible.' }, { status: 502 })))
    renderCrud()
    expect(await screen.findByRole('alert')).toHaveTextContent(/CMS no disponible|servidor/i)
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument()
  })

  it('sin permiso (403) muestra el aviso y no la tabla', async () => {
    server.use(http.post('/api/cms/StandardThingAction_load', () => HttpResponse.json({ code: 'action_not_allowed', message: 'Acción no permitida.' }, { status: 403 })))
    renderCrud()
    expect(await screen.findByText('Sin permiso')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('oculta alta, edición y borrado si la cuenta no tiene los privilegios', async () => {
    useAuth.setState({ me: meBody({ privileges: [1] }) })
    renderCrud()
    await screen.findByText('Uno')
    expect(screen.queryByRole('button', { name: /Nuevo cosa/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Borrar Uno/ })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ver Uno' })).toBeInTheDocument()
  })

  it('valida en el cliente antes de enviar', async () => {
    let sent = 0
    server.use(http.post('/api/cms/StandardThingAction_merge', () => (sent++, HttpResponse.json({ result: 0 }))))
    renderCrud()
    await screen.findByText('Uno')
    await userEvent.click(screen.getByRole('button', { name: /Nuevo cosa/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Crear cosa' }))
    expect(await screen.findByText('Escribe nombre.')).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText(/Cantidad/), '11')
    await userEvent.click(screen.getByRole('button', { name: 'Crear cosa' }))
    expect(await screen.findByText('Cantidad no puede ser mayor que 10.')).toBeInTheDocument()
    expect(screen.getByText('Escribe nombre.')).toBeInTheDocument()
    expect(sent).toBe(0)
  })

  it('crea con el campo json=, avisa qué se creó y refresca la lista', async () => {
    let body = ''
    let ctype = ''
    server.use(
      http.post('/api/cms/StandardThingAction_merge', async ({ request }) => {
        body = await request.text()
        ctype = request.headers.get('content-type') ?? ''
        DB.push({ id: 9, name: 'Nueva', qty: 4 })
        return HttpResponse.json({ result: 0 })
      }),
    )
    renderCrud()
    await screen.findByText('Uno')
    await userEvent.click(screen.getByRole('button', { name: /Nuevo cosa/ }))
    await userEvent.type(screen.getByLabelText(/Nombre/), 'Nueva')
    await userEvent.type(screen.getByLabelText(/Cantidad/), '4')
    const before = calls.length
    await userEvent.click(screen.getByRole('button', { name: 'Crear cosa' }))
    expect(await screen.findByText('Se creó la cosa «Nueva».')).toBeInTheDocument()
    expect(ctype).toContain('application/x-www-form-urlencoded')
    expect(JSON.parse(new URLSearchParams(body).get('json') ?? '{}')).toEqual({ name: 'Nueva', qty: 4 })
    await waitFor(() => expect(calls.length).toBeGreaterThan(before))
    DB.pop()
  })

  it('doble clic en guardar envía una sola petición', async () => {
    let sent = 0
    server.use(
      http.post('/api/cms/StandardThingAction_merge', async () => {
        sent++
        await new Promise((r) => setTimeout(r, 150))
        return HttpResponse.json({ result: 0 })
      }),
    )
    renderCrud()
    await screen.findByText('Uno')
    await userEvent.click(screen.getByRole('button', { name: /Nuevo cosa/ }))
    await userEvent.type(screen.getByLabelText(/Nombre/), 'Dup')
    const save = screen.getByRole('button', { name: 'Crear cosa' })
    await userEvent.dblClick(save)
    await screen.findByText('Se creó la cosa «Dup».')
    expect(sent).toBe(1)
  })

  it('error del CMS: mensaje propio y el texto del CMS solo como detalle', async () => {
    server.use(http.post('/api/cms/StandardThingAction_merge', () => HttpResponse.json({ code: 'cms_error', message: 'dup key 4411', cmsResult: 83100 }, { status: 422 })))
    renderCrud()
    await screen.findByText('Uno')
    await userEvent.click(screen.getByRole('button', { name: /Nuevo cosa/ }))
    await userEvent.type(screen.getByLabelText(/Nombre/), 'X')
    await userEvent.click(screen.getByRole('button', { name: 'Crear cosa' }))
    const alert = await screen.findByText(/máximo de vehículos autorizados/)
    expect(alert).toHaveTextContent('Detalle del servidor: dup key 4411')
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('edita enviando solo lo cambiado sobre el registro original y no pinta secretos', async () => {
    let body = ''
    server.use(
      http.get('/api/cms/StandardThingAction_find', () => HttpResponse.json({ result: 0, thing: { id: 1, name: 'Uno', qty: 1, secret: 'HASH-NO-MOSTRAR', other: 'conservar' } })),
      http.post('/api/cms/StandardThingAction_merge', async ({ request }) => {
        body = await request.text()
        return HttpResponse.json({ result: 0 })
      }),
    )
    renderCrud()
    await userEvent.click(await screen.findByRole('button', { name: 'Editar Uno' }))
    const dialog = await screen.findByRole('dialog')
    await within(dialog).findByDisplayValue('Uno')
    expect(document.body.textContent).not.toContain('HASH-NO-MOSTRAR')
    expect((within(dialog).getByLabelText('Clave') as HTMLInputElement).value).toBe('')
    const qty = within(dialog).getByLabelText(/Cantidad/)
    await userEvent.clear(qty)
    await userEvent.type(qty, '7')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Guardar cambios' }))
    expect(await screen.findByText('Se guardaron los cambios de la cosa «Uno».')).toBeInTheDocument()
    expect(JSON.parse(new URLSearchParams(body).get('json') ?? '{}')).toEqual({ id: 1, name: 'Uno', qty: 7, secret: 'HASH-NO-MOSTRAR', other: 'conservar' })
  })

  it('borra con confirmación que nombra el objeto, por GET, y refresca', async () => {
    let id = ''
    server.use(http.get('/api/cms/StandardThingAction_delete', ({ request }) => ((id = new URL(request.url).searchParams.get('id') ?? ''), HttpResponse.json({ result: 0 }))))
    renderCrud()
    await userEvent.click(await screen.findByRole('button', { name: 'Borrar Dos' }))
    const dialog = await screen.findByRole('dialog')
    expect(dialog).toHaveTextContent('Vas a borrar la cosa «Dos»')
    expect(id).toBe('')
    const before = calls.length
    await userEvent.click(within(dialog).getByRole('button', { name: 'Borrar cosa' }))
    expect(await screen.findByText('Se borró la cosa «Dos».')).toBeInTheDocument()
    expect(id).toBe('2')
    await waitFor(() => expect(calls.length).toBeGreaterThan(before))
  })

  it('no permite borrar una fila bloqueada y explica por qué', async () => {
    renderCrud()
    await userEvent.click(await screen.findByRole('button', { name: 'Página siguiente' }))
    const btn = await screen.findByRole('button', { name: 'Borrar Tres' })
    expect(btn).toBeDisabled()
    expect(btn).toHaveAttribute('title', 'Está en uso.')
  })

  it('selección múltiple: un borrado por elemento y mensaje con el total', async () => {
    const ids: string[] = []
    server.use(http.get('/api/cms/StandardThingAction_delete', ({ request }) => (ids.push(new URL(request.url).searchParams.get('id') ?? ''), HttpResponse.json({ result: 0 }))))
    renderCrud()
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Elegir Uno' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Elegir Dos' }))
    await userEvent.click(screen.getByRole('button', { name: 'Borrar elegidos' }))
    const dialog = await screen.findByRole('dialog')
    expect(dialog).toHaveTextContent('Vas a borrar 2 registros')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Borrar 2 registros' }))
    expect(await screen.findByText('Se borraron 2 registros.')).toBeInTheDocument()
    expect(ids).toEqual(['1', '2'])
  })
})
