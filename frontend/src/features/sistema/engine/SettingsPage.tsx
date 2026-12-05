import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertCircle, Info } from 'lucide-react'
import { ErrorState, Button, Dialog, Input, Skeleton, toast } from '../../../shared/ui'
import { FieldControl } from './FieldControl'
import { cmsWrite, errorText } from './api'
import { loadFreshSecrets, loadSettings } from './loadSettings'
import { changedKeys, hasSecrets, isVisible, resolveSecrets, sectionDirty, toBody, validateSection } from './model'
import type { Loaded } from './loadSettings'
import type { PairRow } from './model'
import type { FieldDef, SectionAction, SectionDef, SettingsScreen, Values } from './types'

const WIDE = new Set(['textarea', 'flags', 'multi', 'list'])

export function SettingsPage({ screen, onDirtyChange }: { screen: SettingsScreen; onDirtyChange?: (dirty: boolean) => void }) {
  const q = useQuery({ queryKey: ['sistema', 'ajustes', screen.id], queryFn: ({ signal }) => loadSettings(screen, signal), staleTime: Infinity })
  if (q.isPending)
    return (
      <div role="status" aria-label="Cargando ajustes" className="flex flex-col gap-3">
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-11 w-2/3" />
      </div>
    )
  if (q.isError) return <ErrorState title="No pudimos leer estos ajustes" message={errorText(q.error, 'Intenta de nuevo en unos segundos.')} onRetry={() => void q.refetch()} />
  return <Form key={screen.id} screen={screen} initial={q.data} onDirtyChange={onDirtyChange} />
}

function Form({ screen, initial, onDirtyChange }: { screen: SettingsScreen; initial: Loaded; onDirtyChange?: (d: boolean) => void }) {
  const qc = useQueryClient()
  const [baseline, setBaseline] = useState<Values>(initial.values)
  const [values, setValues] = useState<Values>(initial.values)
  const [secretSet, setSecretSet] = useState(initial.secretSet)
  // Cambia tras guardar un secreto para que su control vuelva a mostrar la máscara.
  const [rev, setRev] = useState(0)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [failed, setFailed] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState<string | null>(null)
  const [confirm, setConfirm] = useState<SectionDef | null>(null)
  const busy = useRef(false)
  const [action, setAction] = useState<{ s: SectionDef; a: SectionAction } | null>(null)
  const [actionInput, setActionInput] = useState('')
  const [actionBusy, setActionBusy] = useState(false)
  const actionLock = useRef(false)

  const runAction = async () => {
    if (!action || actionLock.current) return
    actionLock.current = true
    setActionBusy(true)
    try {
      const fresh = await loadFreshSecrets(screen)
      const res = await action.a.run(actionInput.trim(), values, resolveSecrets(action.s.fields, values, fresh))
      if (res.ok) toast.success(res.message || action.a.success)
      else toast.error(`${action.a.label}: ${res.message ?? 'el servidor no pudo completar la prueba.'}`)
      setAction(null)
    } catch (e) {
      toast.error(`${action.a.label}: ${errorText(e)}`)
    } finally {
      actionLock.current = false
      setActionBusy(false)
    }
  }

  const dirtyBySection = useMemo(() => Object.fromEntries(screen.sections.map((s) => [s.id, sectionDirty(s, values, baseline)])), [screen, values, baseline])
  const dirty = Object.values(dirtyBySection).some(Boolean)
  useEffect(() => onDirtyChange?.(dirty), [dirty, onDirtyChange])
  useEffect(() => () => onDirtyChange?.(false), [onDirtyChange])

  const set = useCallback((s: SectionDef, f: FieldDef, v: unknown) => {
    setValues((o) => ({ ...o, [f.key]: v }))
    setErrors((e) => {
      if (!e[f.key]) return e
      const n = { ...e }
      delete n[f.key]
      return n
    })
    setFailed((x) => (x[s.id] ? { ...x, [s.id]: '' } : x))
  }, [])

  const discard = (s: SectionDef) => {
    setValues((o) => ({ ...o, ...Object.fromEntries(s.fields.map((f) => [f.key, baseline[f.key]])) }))
    setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !s.fields.some((f) => f.key === k))))
  }

  const run = async (s: SectionDef) => {
    if (!s.save || busy.current) return
    busy.current = true
    setSaving(s.id)
    setFailed((x) => ({ ...x, [s.id]: '' }))
    try {
      const changed = changedKeys(s.fields, values, baseline)
      const changes = changed.size
      // El CMS reemplaza todo el bloque: se lee el valor actual de los secretos justo ahora y se fusiona en memoria.
      const fresh = hasSecrets(s) ? await loadFreshSecrets(screen) : {}
      const secrets = resolveSecrets(s.fields, values, fresh)
      await cmsWrite(s.save.action, toBody(s, values, secrets), s.save.query)
      const changedSecrets = new Set([...changed].filter((k) => s.fields.find((f) => f.key === k)?.type === 'secret'))
      const saved: Values = Object.fromEntries(
        s.fields
          .filter((f) => f.type !== 'secret')
          .map((f) => [f.key, f.type === 'pairs' ? (values[f.key] as PairRow[]).map((r, i) => ({ a: r.a.trim(), p: '', src: i })) : values[f.key]]),
      )
      setBaseline((b) => ({ ...b, ...saved }))
      setValues((o) => ({ ...o, ...Object.fromEntries(s.fields.filter((f) => f.type === 'pairs').map((f) => [f.key, saved[f.key]])) }))
      setSecretSet((o) => ({ ...o, ...Object.fromEntries([...changedSecrets].map((k) => [k, true])) }))
      if (changedSecrets.size) setRev((r) => r + 1)
      setValues((o) => ({ ...o, ...Object.fromEntries([...changedSecrets].map((k) => [k, ''])) }))
      void qc.invalidateQueries({ queryKey: ['sistema', 'ajustes'], refetchType: 'none' })
      toast.success(s.save.success ?? `Se guardó «${s.title}» (${changes} ${changes === 1 ? 'cambio' : 'cambios'}).`)
    } catch (e) {
      const msg = errorText(e, 'No se pudo guardar.')
      setFailed((x) => ({ ...x, [s.id]: msg }))
      toast.error(`No se guardó «${s.title}». ${msg}`)
    } finally {
      busy.current = false
      setSaving(null)
    }
  }

  const submit = (s: SectionDef) => {
    const errs = validateSection(s, values)
    setErrors((o) => ({ ...o, ...errs }))
    if (Object.keys(errs).length) {
      toast.error(`Revisa «${s.title}»: ${Object.keys(errs).length} dato(s) no son válidos.`)
      return
    }
    if (s.save?.confirm) setConfirm(s)
    else void run(s)
  }

  return (
    <div className="flex flex-col gap-8">
      {screen.sections.map((s) => {
        const fields = s.fields.filter((f) => isVisible(f, values))
        const isDirty = dirtyBySection[s.id]
        const disabled = Boolean(s.disabledReason) || !s.save
        return (
          <section key={s.id} aria-labelledby={`sec-${screen.id}-${s.id}`} className="flex flex-col gap-4">
            <div>
              <h2 id={`sec-${screen.id}-${s.id}`} className="text-lg font-semibold">
                {s.title}
              </h2>
              {s.description && <p className="mt-1 text-sm text-muted">{s.description}</p>}
            </div>
            {s.disabledReason && (
              <p className="flex items-start gap-2 rounded border border-line bg-subtle px-3 py-2 text-sm">
                <Info aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{s.disabledReason}</span>
              </p>
            )}
            <div className="grid gap-4 lg:grid-cols-2">
              {fields.map((f) => (
                <div key={f.key} className={WIDE.has(f.type) ? 'lg:col-span-2' : undefined}>
                  <FieldControl
                    key={f.type === 'secret' ? `${f.key}:${rev}` : f.key}
                    field={f}
                    value={values[f.key]}
                    error={errors[f.key]}
                    secretSet={secretSet[f.key]}
                    disabled={Boolean(s.disabledReason) || saving === s.id}
                    onChange={(v) => set(s, f, v)}
                  />
                </div>
              ))}
            </div>
            <div className="flex flex-col gap-2 border-t border-line pt-3 sm:flex-row sm:items-center">
              <Button loading={saving === s.id} disabled={disabled || !isDirty} onClick={() => submit(s)}>
                Guardar {s.title.toLowerCase()}
              </Button>
              {isDirty && !disabled && (
                <Button variant="ghost" disabled={saving === s.id} onClick={() => discard(s)}>
                  Descartar cambios
                </Button>
              )}
              <span className="text-sm text-muted" aria-live="polite">
                {disabled ? '' : isDirty ? 'Hay cambios sin guardar.' : 'Sin cambios.'}
              </span>
            </div>
            {s.actions && s.actions.length > 0 && (
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                {s.actions.map((a) => (
                  <Button
                    key={a.id}
                    variant="secondary"
                    disabled={isDirty || Boolean(s.disabledReason)}
                    onClick={() => {
                      setActionInput('')
                      setAction({ s, a })
                    }}
                  >
                    {a.label}
                  </Button>
                ))}
                {isDirty && <span className="text-sm text-muted">Guarda los cambios antes de probar.</span>}
              </div>
            )}
            {failed[s.id] && (
              <p role="alert" className="flex items-start gap-2 text-sm text-danger">
                <AlertCircle aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
                <span>No se guardó. {failed[s.id]}</span>
              </p>
            )}
          </section>
        )
      })}
      <Dialog
        open={action !== null}
        onClose={() => setAction(null)}
        title={action?.a.label ?? ''}
        footer={
          <>
            <Button variant="secondary" onClick={() => setAction(null)}>
              Cancelar
            </Button>
            <Button loading={actionBusy} disabled={Boolean(action?.a.inputLabel) && actionInput.trim() === ''} onClick={() => void runAction()}>
              Sí, enviar prueba
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          <p className="text-sm">{action?.a.confirm}</p>
          {action?.a.inputLabel && <Input label={action.a.inputLabel} value={actionInput} onChange={(e) => setActionInput(e.target.value)} />}
        </div>
      </Dialog>
      <Dialog
        open={confirm !== null}
        onClose={() => setConfirm(null)}
        title={confirm ? `Guardar ${confirm.title.toLowerCase()}` : ''}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirm(null)}>
              Cancelar
            </Button>
            <Button
              onClick={() => {
                const s = confirm
                setConfirm(null)
                if (s) void run(s)
              }}
            >
              Sí, guardar
            </Button>
          </>
        }
      >
        <p className="text-sm">{confirm?.save?.confirm}</p>
      </Dialog>
    </div>
  )
}
