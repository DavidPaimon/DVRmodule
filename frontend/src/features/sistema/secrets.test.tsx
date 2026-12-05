import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { server } from '../../test/server'
import { ALL_SCREENS } from './catalog'
import { ListScreen } from './engine/ListScreen'
import { SettingsPage } from './engine/SettingsPage'
import type { FieldDef, SettingsScreen } from './engine/types'
import { renderUi } from '../../test/sistemaUtils'

import { vi as viTimeout } from 'vitest'
viTimeout.setConfig({ testTimeout: 40_000 })

const SENT = 'VALOR-SECRETO'

function setPath(o: Record<string, unknown>, path: string, v: unknown) {
  const parts = path.split('.')
  let cur = o
  parts.slice(0, -1).forEach((k) => {
    cur = (cur[k] ??= {}) as Record<string, unknown>
  })
  cur[parts[parts.length - 1] as string] = v
}

function rawFor(s: SettingsScreen): Record<string, unknown> {
  const raw: Record<string, unknown> = { result: 0, alyossconf: { alyossconf: `5|bkt|${SENT}-a|${SENT}-b|in|out|30|90` }, roadLevelConfig: { roadLevelConfig: `a|b|c|d|${SENT}-k|f|g|h|i|j` } }
  for (const f of s.sections.flatMap((x) => x.fields)) if (f.type === 'secret') setPath(raw, f.readKey ?? f.key, `${SENT}-${f.key}`)
  return s.load?.root ? { result: 0, [s.load.root]: raw } : raw
}

const withSecrets = ALL_SCREENS.filter((s): s is SettingsScreen => s.kind === 'settings' && s.sections.some((x) => x.fields.some((f: FieldDef) => f.type === 'secret')))

describe('ningún secreto llega al DOM', () => {
  it('hay pantallas con secretos en el catálogo', () => {
    expect(withSecrets.length).toBeGreaterThanOrEqual(6)
  })

  it.each(withSecrets.map((s) => [s.id, s] as const))('«%s»: ajustes enmascarados', async (_id, s) => {
    server.use(
      http.get('/api/cms/:action', () => HttpResponse.json(rawFor(s))),
      http.get('/api/rest/808gps/SafeReportPushController_getSafeReportPushConfig.action', () => HttpResponse.json({ result: 0, responseMap: { day: '08', week: '09', month: '10' } })),
    )
    renderUi(<SettingsPage screen={s} />)
    await screen.findByRole('heading', { level: 2, name: s.sections[0]!.title })
    expect(screen.getAllByLabelText('Valor guardado y oculto').length).toBeGreaterThan(0)
    expect(document.body.innerHTML).not.toContain(SENT)
    // Aunque se abra «Cambiar», el valor original no aparece.
    for (const b of screen.getAllByRole('button', { name: /^Cambiar / })) await userEvent.setup().click(b)
    for (const i of document.querySelectorAll('input')) expect((i as HTMLInputElement).value).not.toContain(SENT)
    expect(document.body.innerHTML).not.toContain(SENT)
  })

  it('listas con claves: claves de mapa y sesiones de terceros', async () => {
    for (const id of ['claves-mapa', 'sesiones-terceros']) {
      const s = ALL_SCREENS.find((x) => x.id === id)
      if (s?.kind !== 'list') throw new Error('falta la pantalla')
      const rows =
        id === 'claves-mapa'
          ? [{ keyType: 1, keyName: 'Google', key: `${SENT}-g` }]
          : [{ userName: 'integracion', session: `${SENT}-s` }]
      server.use(http.get(`/api/cms/${s.list.action}`, () => HttpResponse.json({ result: 0, infos: rows })))
      const { unmount } = renderUi(<ListScreen def={s.list} />)
      await screen.findByText(id === 'claves-mapa' ? 'Google' : 'integracion')
      expect(screen.getAllByText('••••••••').length).toBeGreaterThan(0)
      expect(document.body.innerHTML).not.toContain(SENT)
      if (id === 'claves-mapa') {
        await userEvent.setup().click(screen.getByRole('button', { name: 'Editar clave de mapa Google' }))
        await screen.findByRole('dialog')
        expect(document.body.innerHTML).not.toContain(SENT)
        for (const i of document.querySelectorAll('input')) expect((i as HTMLInputElement).value).not.toContain(SENT)
      }
      unmount()
    }
  })

  it('el identificador de sesión de usuarios en línea no se muestra', async () => {
    const s = ALL_SCREENS.find((x) => x.id === 'usuarios-en-linea')
    if (s?.kind !== 'list') throw new Error('falta la pantalla')
    server.use(http.get(`/api/cms/${s.list.action}`, () => HttpResponse.json({ result: 0, infos: [{ ac: 'ana', nm: 'Ana', ip: '10.0.0.5', sn: `${SENT}-sn` }] })))
    renderUi(<ListScreen def={s.list} />)
    await screen.findByText('ana')
    await waitFor(() => expect(document.body.innerHTML).not.toContain(SENT))
  })
})
