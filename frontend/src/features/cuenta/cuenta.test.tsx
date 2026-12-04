import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import { queryClient } from '../../shared/api/queryClient'
import { server } from '../../test/server'
import { useAuth } from '../auth/store'
import { AccountDialogs } from './AccountMenuItems'
import { md5 } from './md5'
import { htmlToText, normalizeNotices } from './notices'
import { normalizeDownloads } from './downloads'
import { validatePassword } from './password'

const ok = { oldPwd: 'abc123', pwd1: 'nuevo1', pwd2: 'nuevo1' }

describe('md5 y validación', () => {
  it('coincide con vectores conocidos', () => {
    expect(md5('')).toBe('d41d8cd98f00b204e9800998ecf8427e')
    expect(md5('abc')).toBe('900150983cd24fb0d6963f7d28e17f72')
    expect(md5('The quick brown fox jumps over the lazy dog')).toBe('9e107d9d372bb6826bd81d3542a419d6')
    expect(md5('contraseña')).toHaveLength(32)
  })
  it('reglas normales y fuertes', () => {
    expect(validatePassword(ok, false)).toEqual({})
    expect(validatePassword({ ...ok, pwd1: 'ab', pwd2: 'ab' }, false).pwd1).toMatch(/4 a 16/)
    expect(validatePassword({ ...ok, pwd2: 'otro' }, false).pwd2).toMatch(/no coinciden/)
    expect(validatePassword({ ...ok, pwd1: 'a b1', pwd2: 'a b1' }, false).pwd1).toMatch(/espacios/)
    expect(validatePassword({ oldPwd: '', pwd1: '', pwd2: '' }, false)).toHaveProperty('oldPwd')
    expect(validatePassword({ ...ok, pwd1: 'nuevo123', pwd2: 'nuevo123' }, true).pwd1).toMatch(/8 a 16/)
    expect(validatePassword({ ...ok, pwd1: 'Nuevo123!', pwd2: 'Nuevo123!' }, true)).toEqual({})
    expect(validatePassword({ ...ok, pwd1: 'abc123', pwd2: 'abc123' }, false).pwd1).toMatch(/distinta/)
  })
})

describe('normalizadores', () => {
  it('avisos tolera nulos y quita HTML', () => {
    expect(normalizeNotices(null)).toEqual([])
    expect(normalizeNotices({ infos: [null, { title: 'x' }, { id: 1, title: 'A', create_time: '2026-01-02', content: '<b>Hola</b><script>x()</script>' }] })).toHaveLength(1)
    expect(htmlToText('<p>Hola</p><img src=x onerror=alert(1)>')).toBe('Hola')
  })
  it('descargas: url solo si terminó sin anomalías; prefijo de reporte', () => {
    const r = normalizeDownloads({ infos: [
      { id: 1, fileName: 'a.xlsx', ifFinish: 1, ifAbnormal: 0, fileUrl: 'x/a.xlsx', ifRpt: 1 },
      { id: 2, fileName: 'b', ifFinish: 0, ifAbnormal: 0, fileUrl: 'b' },
      { id: 3, fileName: 'c', ifFinish: 1, ifAbnormal: 1, fileUrl: 'c' },
    ] })
    expect(r.map((x) => x.url)).toEqual(['/report/x/a.xlsx', null, null])
    expect(normalizeDownloads(undefined)).toEqual([])
  })
})

function setup(panel: 'password' | 'avisos' | 'descargas', flags: Record<string, unknown> = {}) {
  localStorage.clear()
  document.cookie = 'dvr_csrf=t; path=/'
  useAuth.setState({ status: 'authenticated', me: { account: 'admin', privileges: [], menu: [], flags, serverVersion: 'x' } })
  server.use(http.post('/api/cms/StandardLoginAction_loadIndexCommData', () => HttpResponse.json({ result: 0, user: { id: 7, nm: 'Admin' } })))
  return render(
    <QueryClientProvider client={queryClient}>
      <AccountDialogs panel={panel} onClose={() => {}} />
    </QueryClientProvider>,
  )
}

describe('cambiar contraseña (MSW)', () => {
  beforeEach(() => queryClient.clear())

  it('valida, envía hashes una sola vez y avisa del efecto en otros clientes', async () => {
    const calls: URL[] = []
    server.use(http.post('/api/cms/StandardLoginAction_changePassword', ({ request }) => {
      calls.push(new URL(request.url))
      return HttpResponse.json({ result: 0 })
    }))
    setup('password')
    const u = userEvent.setup()
    expect(screen.getByText(/sesión del CMS es compartida/)).toBeInTheDocument()
    await u.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText('Escribe tu contraseña actual.')).toBeInTheDocument()
    expect(calls).toHaveLength(0)
    await u.type(screen.getByLabelText('Contraseña actual'), 'abc123')
    await u.type(screen.getByLabelText('Nueva contraseña'), 'nuevo1')
    await u.type(screen.getByLabelText('Confirmar contraseña'), 'nuevo1')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Guardar' })).toBeEnabled())
    const save = screen.getByRole('button', { name: 'Guardar' })
    await u.dblClick(save)
    await waitFor(() => expect(calls).toHaveLength(1))
    expect(calls[0]!.searchParams.get('id')).toBe('7')
    expect(calls[0]!.searchParams.get('oldPwd')).toBe(md5('abc123'))
    expect(calls[0]!.searchParams.get('encryptPwd')).toBe(md5('nuevo1'))
  })

  it('clave actual incorrecta (result 82) muestra mensaje claro', async () => {
    server.use(http.post('/api/cms/StandardLoginAction_changePassword', () =>
      HttpResponse.json({ code: 'cms_error', message: 'x', cmsResult: 82 }, { status: 422 })))
    setup('password')
    const u = userEvent.setup()
    await u.type(screen.getByLabelText('Contraseña actual'), 'mala')
    await u.type(screen.getByLabelText('Nueva contraseña'), 'nuevo1')
    await u.type(screen.getByLabelText('Confirmar contraseña'), 'nuevo1')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Guardar' })).toBeEnabled())
    await u.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText('La contraseña actual es incorrecta.')).toBeInTheDocument()
  })

  it('sin permiso (allowPassword=1) no ofrece el formulario', () => {
    setup('password', { allowPassword: 1 })
    expect(screen.queryByLabelText('Nueva contraseña')).toBeNull()
  })
})

describe('avisos y descargas (MSW)', () => {
  beforeEach(() => queryClient.clear())

  it('lista avisos, marca leído al abrir', async () => {
    server.use(http.post('/api/cms/StandardAnnouncementNoticeAction_loadAll', () =>
      HttpResponse.json({ result: 0, infos: [{ id: 1, title: 'Mantenimiento', content: '<p>Sábado</p>', create_time: '2026-01-02 10:00:00' }] })))
    setup('avisos')
    const u = userEvent.setup()
    await u.click(await screen.findByRole('button', { name: /No leído: Mantenimiento/ }))
    expect(screen.getByText('Sábado')).toBeInTheDocument()
    expect(localStorage.getItem('notice-admin-1')).toBe('1')
  })

  it('avisos vacío y centro de descargas con error', async () => {
    server.use(http.post('/api/cms/StandardAnnouncementNoticeAction_loadAll', () => HttpResponse.json({ result: 0, infos: [] })))
    const a = setup('avisos')
    expect(await screen.findByText('No hay avisos')).toBeInTheDocument()
    a.unmount()
    queryClient.clear()
    server.use(http.post('/api/cms/xz_center/dllist', () => HttpResponse.json({ code: 'x' }, { status: 502 })))
    setup('descargas')
    expect(await screen.findByText('No se pudo cargar el centro de descargas.', undefined, { timeout: 8000 })).toBeInTheDocument()
  })

  it('descargas: lista y descarga habilitada solo si terminó', async () => {
    server.use(http.post('/api/cms/xz_center/dllist', () =>
      HttpResponse.json({ infos: [{ id: 1, fileName: 'r.xlsx', ifFinish: 1, ifAbnormal: 0, fileUrl: '/upload/r.xlsx', createTime: 't' }, { id: 2, fileName: 'p.xlsx', ifFinish: 0 }] })))
    setup('descargas')
    expect(await screen.findByRole('link', { name: 'Descargar r.xlsx' })).toHaveAttribute('href', '/upload/r.xlsx')
    expect(screen.queryByRole('link', { name: 'Descargar p.xlsx' })).toBeNull()
  })
})
