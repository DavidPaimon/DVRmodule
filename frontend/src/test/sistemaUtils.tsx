import { QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import type { ReactNode } from 'react'
import { queryClient } from '../shared/api/queryClient'
import { ToastViewport } from '../shared/ui'

export const csrf = () => {
  document.cookie = 'dvr_csrf=test-token; Path=/'
}

export function Probe() {
  const l = useLocation()
  return <output data-testid="loc">{l.pathname + l.search}</output>
}

export function renderUi(ui: ReactNode, route = '/s/sistema/server') {
  csrf()
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[route]}>
        {ui}
        <Probe />
        <ToastViewport />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}
