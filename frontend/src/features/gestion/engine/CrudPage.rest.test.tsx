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
  id: 'prueba-rest',
  menuName: 'PruebaRest',
  title: 'Planes',
  singular: 'plan',
  gender: 'm',
  privileges: { create: [900], edit: [900], remove: [900] },
  rowId: (r) => String(r.id),
  rowLabel: (r) => String(r.name),
  list: { action: 'upkeep_manage/list', rest: true, rp: 5 },
  columns: [{ key: 'name', header: 'Nombre', path: 'name', primary: true }],
  fields: [{ name: 'name', label: 'Nombre', type: 'text', required: true, maxLength: 10 }],
  find: { action: 'custom/menu/selectList', rest: true, method: 'POST', idParam: 'id', pick: (r) => ((r.infos as Row[])[0] ?? {}) as Row },
  save: { action: 'custom/menu/insert', updateAction: 'custom/menu/update', rest: true, encoding: 'form', build: (v, o) => ({ name: String(v.name), ...(o ? { id: o.id } : {}) }) },
  remove: { action: 'upkeep_manage/delete', rest: true, method: 'GET', idParam: 'id' },
}

const lists: string[] = []

beforeEach(() => {
  lists.length = 0
  document.cookie = 'dvr_csrf=tok; Path=/'
  useAuth.setState({ status: 'authenticated', me: meBody({ privileges: [900] }), sessionExpired: false, error: null })
  server.use(
    http.post('/api/rest/upkeep_manage/list', async ({ request }) => {
      lists.push(await request.text())
      return HttpResponse.json({ result: 0, pagination: { currentPage: 1, totalRecords: 1, pageRecords: 5 }, infos: [{ id: 7, name: 'Plan A' }] })
    }),
  )
})

function renderCrud() {
  return render(
    <QueryClientProvider client={queryClient}>
      <CrudPage cfg={cfg} />
      <ToastViewport />
    </QueryClientProvider>,
  )
}

describe('CrudPage por /api/rest', () => {
  it('lista por POST de formulario con page/rp', async () => {
    renderCrud()
    expect(await screen.findByText('Plan A')).toBeInTheDocument()
    const f = new URLSearchParams(lists[0])
    expect(f.get('page')).toBe('1')
    expect(f.get('rp')).toBe('5')
  })

  it('alta como formulario y doble clic = una petición', async () => {
    let sent = 0
    let ctype = ''
    let body = ''
    server.use(
      http.post('/api/rest/custom/menu/insert', async ({ request }) => {
        sent++
        ctype = request.headers.get('content-type') ?? ''
        body = await request.text()
        await new Promise((r) => setTimeout(r, 120))
        return HttpResponse.json({ result: 0 })
      }),
    )
    renderCrud()
    await screen.findByText('Plan A')
    await userEvent.click(screen.getByRole('button', { name: /Nuevo plan/ }))
    await userEvent.type(screen.getByLabelText(/Nombre/), 'Nuevo')
    await userEvent.dblClick(screen.getByRole('button', { name: 'Crear plan' }))
    expect(await screen.findByText('Se creó el plan «Nuevo».')).toBeInTheDocument()
    expect(sent).toBe(1)
    expect(ctype).toContain('application/x-www-form-urlencoded')
    expect(new URLSearchParams(body).get('name')).toBe('Nuevo')
  })

  it('edición: carga por POST, guarda con id en la ruta de actualización', async () => {
    let findBody = ''
    let saved = ''
    server.use(
      http.post('/api/rest/custom/menu/selectList', async ({ request }) => {
        findBody = await request.text()
        return HttpResponse.json({ result: 0, infos: [{ id: 7, name: 'Plan A' }] })
      }),
      http.post('/api/rest/custom/menu/update', async ({ request }) => {
        saved = await request.text()
        return HttpResponse.json({ result: 0 })
      }),
    )
    renderCrud()
    await userEvent.click(await screen.findByRole('button', { name: 'Editar Plan A' }))
    const input = await screen.findByLabelText(/Nombre/)
    await userEvent.clear(input)
    await userEvent.type(input, 'Plan B')
    await userEvent.click(screen.getByRole('button', { name: /Guardar/ }))
    await waitFor(() => expect(saved).not.toBe(''))
    expect(new URLSearchParams(findBody).get('id')).toBe('7')
    const s = new URLSearchParams(saved)
    expect(s.get('id')).toBe('7')
    expect(s.get('name')).toBe('Plan B')
  })

  it('borrado por GET con confirmación y mensaje', async () => {
    const ids: string[] = []
    server.use(http.get('/api/rest/upkeep_manage/delete', ({ request }) => (ids.push(new URL(request.url).searchParams.get('id') ?? ''), HttpResponse.json({ result: 0 }))))
    renderCrud()
    await userEvent.click(await screen.findByRole('button', { name: 'Borrar Plan A' }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Borrar plan' }))
    expect(await screen.findByText('Se borró el plan «Plan A».')).toBeInTheDocument()
    expect(ids).toEqual(['7'])
  })

  it('error del CMS en el alta mantiene el diálogo abierto', async () => {
    server.use(http.post('/api/rest/custom/menu/insert', () => HttpResponse.json({ code: 'cms_error', message: 'x', cmsResult: 1 }, { status: 422 })))
    renderCrud()
    await screen.findByText('Plan A')
    await userEvent.click(screen.getByRole('button', { name: /Nuevo plan/ }))
    await userEvent.type(screen.getByLabelText(/Nombre/), 'X')
    await userEvent.click(screen.getByRole('button', { name: 'Crear plan' }))
    await waitFor(() => expect(screen.getByRole('dialog')).toBeInTheDocument())
    expect(await screen.findByRole('alert')).toBeInTheDocument()
  })
})
