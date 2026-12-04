import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import { FullScreenSpinner } from '../features/auth/FullScreenSpinner'
import { RequireAuth } from '../features/auth/RequireAuth'

const LoginRoute = lazy(() => import('../features/auth/LoginPage').then((m) => ({ default: m.LoginRoute })))
const AppShell = lazy(() => import('../features/shell/AppShell').then((m) => ({ default: m.AppShell })))
const SectionPage = lazy(() => import('../features/navigation/SectionPage'))
const FunctionPage = lazy(() => import('../features/navigation/FunctionPage'))
const NotFoundPage = lazy(() => import('./NotFoundPage'))

export function AppRoutes() {
  return (
    <Suspense fallback={<FullScreenSpinner label="Cargando…" />}>
      <Routes>
        <Route path="/login" element={<LoginRoute />} />
        <Route element={<RequireAuth />}>
          <Route element={<AppShell />}>
            <Route index element={<SectionPage fixed="inicio" />} />
            <Route path="s/:seccion" element={<SectionPage />} />
            <Route path="s/:seccion/:name" element={<FunctionPage />} />
            <Route path="*" element={<NotFoundPage inShell />} />
          </Route>
        </Route>
      </Routes>
    </Suspense>
  )
}
