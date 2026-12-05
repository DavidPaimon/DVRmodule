import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import { queryClient } from '../../../shared/api/queryClient'
import { ToastViewport } from '../../../shared/ui'
import { server } from '../../../test/server'
import { meBody } from '../../../test/utils'
import { useAuth } from '../../auth/store'
import FunctionsPage from './FunctionsPage'

beforeEach(() => {
  document.cookie = 'dvr_csrf=tok; Path=/'
  useAuth.setState({ status: 'authenticated', me: meBody({ privileges: [909] }), sessionExpired: false, error: null })
})

describe('Funciones comunes por /api/rest', () => {
  it('lista y quita un atajo con JSON, confirmación y un solo envío', async () => {
    let n = 0
    let enc = ''
    let body = ''
    server.use(
      http.get('/api/rest/common/use/function/selectList', () => HttpResponse.json({ result: 0, data: { safety: [{ id: 5, dataName: 'x', dataSubName: 'Atajo uno' }] } })),
      http.post('/api/rest/common/use/function/deleteBy', async ({ request }) => {
        n++
        enc = request.headers.get('x-body-encoding') ?? ''
        body = await request.text()
        return HttpResponse.json({ result: 0 })
      }),
    )
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <FunctionsPage />
          <ToastViewport />
        </MemoryRouter>
      </QueryClientProvider>,
    )
    await userEvent.click(await screen.findByRole('button', { name: /Quitar Atajo uno/ }))
    await userEvent.dblClick(await screen.findByRole('button', { name: 'Quitar función' }))
    expect(await screen.findByText(/Se quitó/)).toBeInTheDocument()
    expect(n).toBe(1)
    expect(enc).toBe('json')
    expect(JSON.parse(body)).toEqual({ deleteList: [5] })
  })
})
