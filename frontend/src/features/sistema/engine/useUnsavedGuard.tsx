import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, Dialog } from '../../../shared/ui'

/**
 * Evita perder cambios sin guardar: recarga/cierre (beforeunload), enlaces internos de la app
 * y acciones propias de la pantalla (`guard`). El router no es de datos, no hay `useBlocker`.
 */
export function useUnsavedGuard(dirty: boolean): { guard: (go: () => void) => void; dialog: ReactNode } {
  const navigate = useNavigate()
  const [pending, setPending] = useState<(() => void) | null>(null)
  const dirtyRef = useRef(dirty)
  dirtyRef.current = dirty

  useEffect(() => {
    if (!dirty) return
    const onUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null
      if (!a || a.target === '_blank' || a.hasAttribute('data-no-guard')) return
      const href = a.getAttribute('href') ?? ''
      if (!href.startsWith('/')) return
      e.preventDefault()
      e.stopPropagation()
      setPending(() => () => navigate(href))
    }
    window.addEventListener('beforeunload', onUnload)
    document.addEventListener('click', onClick, true)
    return () => {
      window.removeEventListener('beforeunload', onUnload)
      document.removeEventListener('click', onClick, true)
    }
  }, [dirty, navigate])

  const guard = useCallback((go: () => void) => {
    if (dirtyRef.current) setPending(() => go)
    else go()
  }, [])

  const dialog = (
    <Dialog
      open={pending !== null}
      onClose={() => setPending(null)}
      title="Hay cambios sin guardar"
      footer={
        <>
          <Button variant="secondary" onClick={() => setPending(null)}>
            Seguir editando
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              const go = pending
              setPending(null)
              go?.()
            }}
          >
            Descartar y salir
          </Button>
        </>
      }
    >
      <p className="text-sm">Si sales ahora se perderán los cambios que no guardaste en esta pantalla.</p>
    </Dialog>
  )
  return { guard, dialog }
}
