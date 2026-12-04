import { useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from '../../../shared/ui'
import { ConfirmDialog } from '../../../shared/ui/ConfirmDialog'
import { FormDialog } from '../../../shared/ui/FormDialog'
import { EntityForm } from './EntityForm'
import { describeError, errorText } from './errors'
import { validateForm } from './validate'
import type { ActionSpec, Row, Values } from './types'

export interface ActionDialogProps {
  cfgId: string
  action: ActionSpec
  rows: Row[]
  label: (row: Row) => string
  errorMessages?: Record<number, string>
  onDone: () => void
  onClose: () => void
}

/** Ejecuta una acción de fila o masiva: confirmación nombrando el objeto y/o formulario previo. */
export function ActionDialog({ cfgId, action, rows, label, errorMessages, onDone, onClose }: ActionDialogProps) {
  const qc = useQueryClient()
  const first = rows[0] ? label(rows[0]) : ''
  const [values, setValues] = useState<Values>(() => Object.fromEntries((action.fields ?? []).map((f) => [f.name, f.default ?? ''])))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)

  const run = async () => {
    if (lock.current) return
    if (action.fields) {
      const found = validateForm({ fields: action.fields }, values, 'create')
      setErrors(found)
      if (Object.keys(found).length > 0) {
        setError('Revisa los campos marcados.')
        return
      }
    }
    lock.current = true
    setBusy(true)
    setError(undefined)
    try {
      await action.run(rows, values)
      toast.success(action.success(first, rows.length))
      await qc.invalidateQueries({ queryKey: ['gestion', cfgId] })
      onDone()
    } catch (e) {
      setError(errorText(describeError(e, errorMessages)))
    } finally {
      lock.current = false
      setBusy(false)
    }
  }

  if (action.fields) {
    return (
      <FormDialog open title={action.label} size="md" onClose={onClose} onSubmit={() => void run()} submitLabel={action.label} busy={busy} error={error}>
        <p className="mb-4 text-sm text-muted">{rows.length > 1 ? `${rows.length} registros seleccionados.` : first}</p>
        <EntityForm
          fields={action.fields}
          values={values}
          errors={errors}
          mode="create"
          onChange={(n, v) => {
            setValues((s) => ({ ...s, [n]: v }))
            setErrors((er) => {
              const next = { ...er }
              delete next[n]
              return next
            })
          }}
        />
      </FormDialog>
    )
  }
  const c = action.confirm?.(first, rows.length) ?? { title: action.label, body: first, label: action.label }
  return (
    <ConfirmDialog open title={c.title} confirmLabel={c.label} danger={action.danger} busy={busy} onConfirm={() => void run()} onCancel={onClose}>
      <p>{c.body}</p>
      {error && (
        <p role="alert" className="mt-3 text-danger">
          {error}
        </p>
      )}
    </ConfirmDialog>
  )
}
