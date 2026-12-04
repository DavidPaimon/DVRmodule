import { useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ErrorState, toast } from '../../../shared/ui'
import { FormDialog } from '../../../shared/ui/FormDialog'
import { EntityForm, FormSkeleton } from './EntityForm'
import { describeError, errorText } from './errors'
import { initialValues, loadRecord, nombrar, saveEntity } from './crud'
import { validateForm } from './validate'
import type { EntityConfig, Mode, Row, Values } from './types'

export interface EntityDialogProps {
  cfg: EntityConfig
  mode: Mode
  row: Row | null
  onClose: () => void
}

export function EntityDialog({ cfg, mode, row, onClose }: EntityDialogProps) {
  const qc = useQueryClient()
  const needsLoad = mode !== 'create' && row !== null
  const record = useQuery({
    queryKey: ['gestion', cfg.id, 'record', row ? String(cfg.rowId(row)) : null],
    queryFn: () => loadRecord(cfg, row as Row),
    enabled: needsLoad,
    gcTime: 0,
    retry: false,
  })

  const original = needsLoad ? (record.data ?? null) : null
  const [state, setState] = useState<{ key: string; values: Values; initial: Values } | null>(null)
  // Los valores se fijan una sola vez, cuando llega el registro (o de inmediato al crear).
  const readyKey = mode === 'create' ? 'create' : record.data ? 'loaded' : ''
  if (readyKey && state?.key !== readyKey) {
    const init = initialValues(cfg, mode === 'create' ? null : original)
    setState({ key: readyKey, values: init, initial: init })
  }

  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string>()
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)

  const name = row ? cfg.rowLabel(row) : ''
  const title = mode === 'create' ? `Nuevo ${cfg.singular}` : mode === 'edit' ? `Editar ${cfg.singular}` : `${cfg.singular[0]?.toUpperCase()}${cfg.singular.slice(1)}`
  const viewOnly = mode === 'view' || !cfg.save

  const submit = async () => {
    if (lock.current || !state) return
    const found = validateForm(cfg, state.values, mode)
    setErrors(found)
    setFormError(undefined)
    if (Object.keys(found).length > 0) {
      setFormError('Revisa los campos marcados antes de guardar.')
      return
    }
    lock.current = true
    setBusy(true)
    try {
      await saveEntity(cfg, state.values, original, state.initial, mode)
      toast.success(mode === 'create' ? `Se creó ${nombrar(cfg, nameFor(cfg, state.values, name))}.` : `Se guardaron los cambios de ${nombrar(cfg, name)}.`)
      await qc.invalidateQueries({ queryKey: ['gestion', cfg.id] })
      onClose()
    } catch (e) {
      setFormError(errorText(describeError(e, cfg.errorMessages)))
    } finally {
      lock.current = false
      setBusy(false)
    }
  }

  let body
  if (needsLoad && record.isError) {
    body = <ErrorState title="No se pudo cargar el registro" message={describeError(record.error).message} onRetry={() => void record.refetch()} />
  } else if (!state) {
    body = <FormSkeleton />
  } else {
    body = (
      <>
        {cfg.notes && mode !== 'view' && <p className="mb-4 rounded bg-subtle px-3 py-2 text-sm text-muted">{cfg.notes}</p>}
        <EntityForm
          fields={cfg.fields}
          values={state.values}
          errors={errors}
          mode={mode}
          onChange={(n, v) => {
            setState((s) => (s ? { ...s, values: { ...s.values, [n]: v } } : s))
            setErrors((er) => {
              if (!er[n]) return er
              const next = { ...er }
              delete next[n]
              return next
            })
          }}
        />
      </>
    )
  }

  return (
    <FormDialog
      open
      title={name && mode !== 'create' ? `${title}: ${name}` : title}
      size={cfg.formSize ?? 'lg'}
      onClose={onClose}
      onSubmit={viewOnly || !state ? undefined : () => void submit()}
      submitLabel={mode === 'create' ? `Crear ${cfg.singular}` : 'Guardar cambios'}
      busy={busy}
      error={formError}
    >
      {body}
    </FormDialog>
  )
}

/** Nombre para el mensaje de éxito al crear: el primer campo de texto obligatorio. */
function nameFor(cfg: EntityConfig, values: Values, fallback: string): string {
  if (fallback) return fallback
  const f = cfg.fields.find((x) => x.required && (x.type === 'text' || x.type === 'email'))
  return f ? String(values[f.name] ?? '').trim() : cfg.singular
}
