import { useMemo, useState } from 'react'
import { Button } from '../../../../shared/ui/Button'
import { Checkbox } from '../../../../shared/ui/Checkbox'
import { Dialog } from '../../../../shared/ui/Dialog'
import { Input } from '../../../../shared/ui/Input'
import { Select } from '../../../../shared/ui/Select'
import { Tabs } from '../../../../shared/ui/Tabs'
import { readParams, writeParams, type ParamProtocol } from '../api/device'
import { useMonitorVehicles } from '../../data/useMonitorVehicles'
import { VehicleTreeSelect } from '../../fleet/VehicleTreeSelect'
import { errorMessage, resultMessage, toDeviceResult, type DeviceResult } from '../api/commandResult'
import { PARAMS_808, PARAMS_905 } from '../params/catalog.generated'
import { bitsToMask, enrichCatalog, maskToBits } from '../params/extras'
import type { ParamField } from '../params/types'
import { allFields, buildValues, fillFromResponse } from '../params/values'
import type { MonitorVehicle } from '../../types'
import { ConfirmCommand } from './ConfirmCommand'
import { vehicleName } from './devices'

type Step = null | 'read' | 'write'

/** Parámetros del terminal JT/T 808 y 905: formularios por grupo generados desde el catálogo; solo se envían los campos marcados. */
export function ParamsDialog({ vehicle, open, onClose }: { vehicle: MonitorVehicle; open: boolean; onClose: () => void }) {
  const devices = vehicle.devIdnos.length ? vehicle.devIdnos : vehicle.devices.map((d) => d.id)
  const [dev, setDev] = useState(devices[0] ?? '')
  const [protocol, setProtocol] = useState<ParamProtocol>('808')
  const [inputs, setInputs] = useState<Record<string, string>>({})
  const [enabled, setEnabled] = useState<ReadonlySet<string>>(new Set())
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [step, setStep] = useState<Step>(null)
  const [readOnce, setReadOnce] = useState(false)
  const [pendingValues, setPendingValues] = useState<ReturnType<typeof buildValues>['values']>({})
  const tabs = useMemo(() => enrichCatalog(protocol, protocol === '808' ? PARAMS_808 : PARAMS_905), [protocol])
  const [customOn, setCustomOn] = useState<ReadonlySet<string>>(new Set())
  const [others, setOthers] = useState<number[]>([])
  const { vehicles: fleet } = useMonitorVehicles({ poll: false, fleet: { refresh: false } })
  const fields = useMemo(() => allFields(tabs), [tabs])
  const name = vehicleName(vehicle)
  const targets = useMemo(() => {
    const byId = new Map(fleet.map((v) => [v.id, v]))
    const extra = others.map((i) => byId.get(i)).filter((v): v is MonitorVehicle => !!v).map((v) => ({ id: v.id, dev: v.devIdnos[0] ?? v.devices[0]?.id ?? '', name: vehicleName(v) }))
    return [{ id: vehicle.id, dev, name }, ...extra.filter((t) => t.dev)]
  }, [fleet, others, vehicle.id, dev, name])

  const switchProtocol = (p: ParamProtocol) => {
    setProtocol(p)
    setInputs({})
    setEnabled(new Set())
    setErrors({})
    setReadOnce(false)
    setCustomOn(new Set())
    setOthers([])
  }
  const toggle = (key: string, on: boolean) =>
    setEnabled((cur) => {
      const n = new Set(cur)
      if (on) n.add(key)
      else n.delete(key)
      return n
    })
  const set = (key: string, v: string) => {
    setInputs((c) => ({ ...c, [key]: v }))
    if (v !== '') toggle(key, true) // editar un campo lo marca para enviar
  }
  const close = () => {
    if (enabled.size > 0 && !window.confirm('Hay parámetros marcados sin enviar. ¿Cerrar y descartarlos?')) return
    setStep(null)
    onClose()
  }

  const save = () => {
    if (enabled.size === 0) return setErrors({ _: 'Marca al menos un parámetro para enviar.' })
    const r = buildValues(fields, inputs, enabled)
    setErrors(r.errors)
    if (Object.keys(r.errors).length) return
    setPendingValues(r.values)
    setStep('write')
  }

  const control = (f: ParamField) => {
    const v = inputs[f.key] ?? ''
    const err = errors[f.key]
    const hint = [f.min !== undefined && f.max !== undefined ? `Entre ${f.min} y ${f.max}.` : '', f.hint ?? ''].filter(Boolean).join(' ') || undefined
    if (f.kind === 'multi' && f.bits) {
      const mask = /^\d+$/.test(v) ? Number(v) : 0
      const on = maskToBits(mask, f.bits.length)
      return (
        <fieldset className="flex flex-col gap-1 md:col-span-2">
          <legend className="mb-1 text-sm font-medium">{f.label}</legend>
          <div className="grid gap-x-4 sm:grid-cols-2">
            {f.bits.map((label, i) => (
              <Checkbox key={i} label={label} checked={on.has(i)} onChange={(e) => { const n = new Set(on); if (e.target.checked) n.add(i); else n.delete(i); set(f.key, String(bitsToMask(n))) }} />
            ))}
          </div>
          {err && <p role="alert" className="text-sm text-danger">{err}</p>}
        </fieldset>
      )
    }
    if (f.kind === 'select' && f.options) {
      const known = f.options.some((o) => String(o.value) === v)
      const isCustom = !!f.custom && (customOn.has(f.key) || (v !== '' && !known))
      const opts = [{ value: '', label: 'Sin cambio' }, ...f.options.map((o) => ({ value: String(o.value), label: o.label })), ...(f.custom ? [{ value: 'custom', label: 'Personalizar…' }] : [])]
      return (
        <div className="flex flex-col gap-2">
          <Select
            label={f.label}
            value={isCustom ? 'custom' : v}
            options={opts}
            onChange={(e) => {
              if (e.target.value === 'custom') {
                setCustomOn((c) => new Set(c).add(f.key))
                set(f.key, '')
                toggle(f.key, true)
              } else {
                setCustomOn((c) => { const n = new Set(c); n.delete(f.key); return n })
                set(f.key, e.target.value)
              }
            }}
          />
          {!isCustom && err && <p role="alert" className="text-sm text-danger">{err}</p>}
          {isCustom && f.custom && <Input label={`${f.label} (personalizado)`} inputMode="numeric" value={known ? '' : v} onChange={(e) => set(f.key, e.target.value)} hint={`Entre ${f.custom.min} y ${f.custom.max}.`} error={err} />}
        </div>
      )
    }
    if (f.kind === 'select')
      return <Input label={f.label} value={v} inputMode="numeric" onChange={(e) => set(f.key, e.target.value)} hint="El catálogo no trae las opciones de este campo: escribe el valor numérico." error={err} />
    if (f.kind === 'textarea')
      return (
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`p-${f.key}`} className="text-sm font-medium">{f.label}</label>
          <textarea id={`p-${f.key}`} rows={3} maxLength={f.maxLength} value={v} onChange={(e) => set(f.key, e.target.value)} className="w-full rounded border border-line bg-surface p-3 text-base" />
          {err && <p role="alert" className="text-sm text-danger">{err}</p>}
        </div>
      )
    return <Input label={f.label} value={v} maxLength={f.maxLength ? f.maxLength + 5 : undefined} inputMode={f.min !== undefined ? 'numeric' : undefined} onChange={(e) => set(f.key, e.target.value)} error={err} hint={hint} />
  }

  const panels = tabs.map((t) => ({
    id: `t${t.index}`,
    label: t.title,
    panel: (
      <div className="flex flex-col gap-6 py-4">
        {t.groups.map((g) => (
          <fieldset key={g.id} className="flex flex-col gap-3">
            <legend className="mb-1 text-sm font-semibold">{g.title}</legend>
            <div className="grid gap-x-4 gap-y-3 md:grid-cols-2">
              {g.fields.map((f) => (
                <div key={f.key} className="flex flex-col gap-1">
                  {control(f)}
                  <Checkbox label="Enviar este parámetro" aria-label={`Enviar ${f.label}`} checked={enabled.has(f.key)} onChange={(e) => toggle(f.key, e.target.checked)} />
                </div>
              ))}
            </div>
          </fieldset>
        ))}
      </div>
    ),
  }))

  return (
    <>
      <Dialog
        open={open && step === null}
        onClose={close}
        title={`Parámetros del equipo · ${name}`}
        footer={
          <>
            <Button variant="secondary" onClick={close}>Cerrar</Button>
            <Button onClick={save} disabled={enabled.size === 0}>{`Enviar ${enabled.size} ${enabled.size === 1 ? 'parámetro' : 'parámetros'}`}</Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-end gap-3">
            <Select label="Protocolo del equipo" value={protocol} onChange={(e) => switchProtocol(e.target.value as ParamProtocol)} options={[{ value: '808', label: 'JT/T 808' }, { value: '905', label: 'JT/T 905' }]} />
            {devices.length > 1 && <Select label="Equipo" value={dev} onChange={(e) => setDev(e.target.value)} options={devices.map((d) => ({ value: d, label: d }))} />}
            <Button variant="secondary" onClick={() => setStep('read')} disabled={!dev}>{readOnce ? 'Volver a leer del equipo' : 'Leer del equipo'}</Button>
          </div>
          <p className="text-sm text-muted">
            Lee los valores actuales del terminal, marca solo lo que quieras cambiar y envíalo. Los parámetros no marcados no se tocan. Los campos de varias casillas están en la última pestaña. Quedan fuera los parámetros por canal de la pestaña de video y las fotos por tiempo o distancia.
          </p>
          <VehicleTreeSelect label="Enviar también a otros vehículos (mismos parámetros)" value={others} onChange={(ids) => setOthers(ids.filter((i) => i !== vehicle.id))} placeholder="Solo este vehículo" title="Vehículos que recibirán los mismos parámetros" />
          {errors._ && <p role="alert" className="text-sm text-danger">{errors._}</p>}
          {Object.keys(errors).filter((k) => k !== '_').length > 0 && <p role="alert" className="text-sm text-danger">Corrige los campos marcados en rojo antes de enviar.</p>}
          <Tabs key={protocol} label="Grupos de parámetros" tabs={panels} />
        </div>
      </Dialog>

      <ConfirmCommand
        open={open && step === 'read'}
        onClose={() => setStep(null)}
        title="Leer parámetros del equipo"
        vehicleName={name}
        effect="Pide al terminal sus parámetros actuales (puede tardar hasta un minuto). No cambia nada en el equipo."
        devices={[dev]}
        confirmLabel="Leer parámetros"
        successMessage="Parámetros leídos."
        closeOnSuccess
        run={async () => {
          try {
            const r = await readParams(dev, vehicle.id, protocol)
            if (r?.result !== 0) return [{ devIdno: dev, ok: false, message: resultMessage(r?.result) }]
            setInputs(fillFromResponse(fields, r))
            setEnabled(new Set())
            setErrors({})
            setReadOnce(true)
            return [{ devIdno: dev, ok: true, message: 'Parámetros leídos.' }]
          } catch (e) {
            return [await toDeviceResult(dev, () => Promise.reject(e))]
          }
        }}
      />
      <ConfirmCommand
        open={open && step === 'write'}
        onClose={() => setStep(null)}
        title="Enviar parámetros al equipo"
        vehicleName={targets.length === 1 ? name : `${name} y ${targets.length - 1} más`}
        effect={`Cambia ${enabled.size} ${enabled.size === 1 ? 'parámetro' : 'parámetros'} del terminal (${protocol === '808' ? 'JT/T 808' : 'JT/T 905'}) en ${targets.length} ${targets.length === 1 ? 'vehículo' : 'vehículos'}. Un valor incorrecto puede dejar el equipo sin funcionar bien. Se envía de a uno.`}
        devices={targets.map((t) => t.dev)}
        danger
        confirmLabel="Enviar parámetros"
        successMessage={targets.length === 1 ? `Parámetros enviados a ${name}.` : `Parámetros enviados a ${targets.length} vehículos.`}
        run={async (): Promise<DeviceResult[]> => {
          const out: DeviceResult[] = []
          for (const t of targets) {
            try {
              const r = await writeParams(t.dev, t.id, protocol, pendingValues)
              out.push({ devIdno: t.dev, ok: r?.result === 0, message: r?.result === 0 ? `${t.name}: parámetros configurados.` : `${t.name}: ${resultMessage(r?.result)}` })
            } catch (e) {
              out.push({ devIdno: t.dev, ok: false, message: `${t.name}: ${errorMessage(e)}` })
            }
          }
          return out
        }}
        onDone={(r) => {
          if (r.every((x) => x.ok)) setEnabled(new Set())
        }}
      />
    </>
  )
}
