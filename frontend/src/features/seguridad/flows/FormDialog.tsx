import { useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Button, Dialog } from '../../../shared/ui'
import { errorMessage } from './errors'

interface Props {
  title: string
  submitLabel: string
  onClose: () => void
  /** Devuelve un mensaje de validación (no envía) o undefined si todo está bien. */
  validate?: () => string | undefined
  /** Envía; debe lanzar si falla. */
  submit: () => Promise<void>
  children: ReactNode
  danger?: boolean
}

/** Diálogo de formulario con validación previa, anti doble envío y error visible. */
export function FormDialog({ title, submitLabel, onClose, validate, submit, children, danger }: Props) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const lock = useRef(false)

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (lock.current) return
    const problem = validate?.()
    if (problem) {
      setError(problem)
      return
    }
    lock.current = true
    setBusy(true)
    setError(undefined)
    try {
      await submit()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      lock.current = false
      setBusy(false)
    }
  }

  return (
    <Dialog
      open
      onClose={busy ? () => {} : onClose}
      title={title}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancelar
          </Button>
          <Button type="submit" form="seg-form" variant={danger ? 'danger' : 'primary'} loading={busy}>
            {submitLabel}
          </Button>
        </>
      }
    >
      <form id="seg-form" onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        {children}
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
      </form>
    </Dialog>
  )
}
