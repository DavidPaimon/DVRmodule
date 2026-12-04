import { useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Button, Checkbox, toast } from '../../shared/ui'
import { assignRuleToVehicles, errorText, saveRule } from './api'
import { RuleForm } from './form/RuleForm'
import type { Values } from './form/schema'
import { RuleTypePicker } from './RuleTypePicker'
import type { RuleType } from './ruleTypes'
import { buildPayload, defaultValues } from './serialize'
import { VehiclePicker } from './VehiclePicker'

type Scope = 'all' | 'some' | 'later'

interface Props {
  types: RuleType[]
  onDone: (created: { type: RuleType }) => void
  onCancel: () => void
}

const STEPS = ['Tipo', 'Parámetros', 'A quién aplica']

/** Asistente para crear una regla: 1) tipo, 2) parámetros, 3) a quién aplica. */
export function RuleWizard({ types, onDone, onCancel }: Props) {
  const qc = useQueryClient()
  const [step, setStep] = useState(1)
  const [type, setType] = useState<RuleType | null>(null)
  const [values, setValues] = useState<Values>({})
  const [scope, setScope] = useState<Scope>('later')
  const [share, setShare] = useState(false)
  const [vehicles, setVehicles] = useState<Set<string>>(new Set())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const lock = useRef(false)
  const savedId = useRef<string | null>(null)

  const finish = async () => {
    if (!type || lock.current) return
    if (scope === 'some' && vehicles.size === 0) return setError('Elige al menos un vehículo o cambia la opción.')
    lock.current = true
    setBusy(true)
    setError(null)
    try {
      const final = { ...values, matchAll: scope === 'all', globalShare: share }
      if (savedId.current === null) {
        savedId.current = await saveRule(buildPayload(type, final))
        await qc.invalidateQueries({ queryKey: ['reglas', 'rules'] })
      }
      if (scope === 'some') {
        if (!savedId.current) throw new Error('sin id')
        await assignRuleToVehicles(savedId.current, type.key, [...vehicles], true)
        await qc.invalidateQueries({ queryKey: ['reglas', 'assign'] })
      }
      const name = String(values.name ?? '')
      toast.success(scope === 'some' ? `Regla «${name}» creada y asignada a ${vehicles.size} vehículo${vehicles.size === 1 ? '' : 's'}.` : `Regla «${name}» creada.`)
      onDone({ type })
    } catch (e) {
      setError(
        savedId.current !== null
          ? `La regla se guardó, pero no se pudo asignar: ${errorText(e)} Puedes reintentar o asignarla después.`
          : errorText(e, 'No se pudo guardar la regla.'),
      )
    } finally {
      lock.current = false
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <ol aria-label="Pasos" className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {STEPS.map((s, i) => (
          <li key={s} aria-current={step === i + 1 ? 'step' : undefined} className={step === i + 1 ? 'font-semibold text-fg' : 'text-muted'}>
            {i + 1}. {s}
          </li>
        ))}
      </ol>

      {step === 1 && (
        <>
          <RuleTypePicker
            types={types}
            onPick={(t) => {
              setType(t)
              setValues(defaultValues(t))
              setStep(2)
            }}
          />
          <div className="flex justify-end">
            <Button variant="secondary" onClick={onCancel}>
              Cancelar
            </Button>
          </div>
        </>
      )}

      {step === 2 && type && (
        <>
          <h2 className="text-lg font-semibold">{type.name}</h2>
          <RuleForm
            type={type}
            initial={values}
            withoutScope
            submitLabel="Continuar"
            cancelLabel="Cambiar tipo"
            onCancel={() => setStep(1)}
            onSubmit={(v) => {
              setValues(v)
              setStep(3)
            }}
          />
        </>
      )}

      {step === 3 && type && (
        <div className="flex flex-col gap-4">
          <h2 className="text-lg font-semibold">¿A quién aplica «{String(values.name ?? '')}»?</h2>
          {type.noAssign ? (
            <p className="text-sm text-muted">Esta regla evalúa a toda la organización; no se asigna vehículo por vehículo.</p>
          ) : (
            <fieldset className="flex flex-col">
              <legend className="sr-only">Alcance de la regla</legend>
              {(
                [
                  ['all', 'A todos los vehículos'],
                  ['some', 'Solo a los vehículos que elija'],
                  ['later', 'Decidir después'],
                ] as Array<[Scope, string]>
              ).map(([v, label]) => (
                <label key={v} className="flex min-h-touch cursor-pointer items-center gap-3 text-sm">
                  <input type="radio" name="scope" checked={scope === v} onChange={() => setScope(v)} className="h-5 w-5 accent-[rgb(var(--accent))]" />
                  {label}
                </label>
              ))}
            </fieldset>
          )}
          {scope === 'all' && !type.noAssign && (
            <p className="text-sm text-muted">Con esta opción los vehículos asignados aparte no se evalúan por separado.</p>
          )}
          {scope === 'some' && !type.noAssign && <VehiclePicker selected={vehicles} onChange={setVehicles} />}
          <Checkbox label="Compartir con toda la organización" checked={share} onChange={(e) => setShare(e.target.checked)} />
          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={() => setStep(2)} disabled={busy || savedId.current !== null}>
              Volver a los parámetros
            </Button>
            <Button onClick={() => void finish()} loading={busy}>
              Guardar regla
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
