import { useId } from 'react'
import { Checkbox, Input, Select, Button } from '../../../shared/ui'
import { cn } from '../../../shared/lib/cn'
import { useMarkers } from '../geo/useMarkers'
import { CHANNELS, type Field, type Value } from './schema'

interface Props {
  field: Field
  value: Value | undefined
  error?: string
  onChange: (v: Value) => void
}

const label = (f: Field) => ('unit' in f && f.unit ? `${f.label} (${f.unit})` : f.label)

function Err({ id, error }: { id: string; error?: string }) {
  return error ? (
    <p id={id} role="alert" className="mt-1 text-sm text-danger">
      {error}
    </p>
  ) : null
}

function ZoneField({ field, value, error, onChange }: Props & { field: Extract<Field, { kind: 'zone' }> }) {
  const markers = useMarkers()
  const all = markers.data ?? []
  const wanted = (m: { markerType: number; areaType: number }) =>
    m.areaType === 1
      ? false
      : field.zone === 'line'
        ? m.markerType === 4
        : field.zone === 'point'
          ? m.markerType === 1 || m.markerType === 10
          : [2, 3, 10, 11, 12, 14].includes(m.markerType)
  const options = [{ value: '', label: markers.isLoading ? 'Cargando zonas…' : 'Elige una zona' }, ...all.filter(wanted).map((m) => ({ value: m.id, label: m.name || `Zona ${m.id}` }))]
  const current = String(value ?? '')
  if (current && !options.some((o) => o.value === current)) options.push({ value: current, label: `Zona ${current}` })
  return (
    <div>
      <Select label={field.label} options={options} value={current} onChange={(e) => onChange(e.target.value)} aria-invalid={error ? true : undefined} />
      {markers.isError && <p className="mt-1 text-sm text-danger">No se pudieron cargar las zonas. Crea o revisa tus geocercas en la pestaña Geocercas.</p>}
      {!markers.isLoading && !markers.isError && options.length === 1 && (
        <p className="mt-1 text-sm text-muted">Aún no tienes zonas de este tipo. Créalas en la pestaña Geocercas.</p>
      )}
      <Err id="" error={error} />
    </div>
  )
}

export function FieldControl({ field, value, error, onChange }: Props) {
  const uid = useId()
  const errId = `${uid}-err`
  const common = { label: label(field), error, hint: field.hint }

  switch (field.kind) {
    case 'number':
      return <Input {...common} inputMode="numeric" value={String(value ?? '')} onChange={(e) => onChange(e.target.value)} />
    case 'text':
      return field.multiline ? (
        <div className="flex flex-col gap-1.5">
          <label htmlFor={uid} className="text-sm font-medium">
            {field.label}
          </label>
          <textarea
            id={uid}
            rows={3}
            maxLength={field.max + 1}
            value={String(value ?? '')}
            onChange={(e) => onChange(e.target.value)}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errId : undefined}
            className={cn('w-full rounded border bg-surface px-3 py-2 text-base text-fg', error ? 'border-danger' : 'border-line')}
          />
          {field.hint && !error && <p className="text-sm text-muted">{field.hint}</p>}
          <Err id={errId} error={error} />
        </div>
      ) : (
        <Input {...common} value={String(value ?? '')} onChange={(e) => onChange(e.target.value)} />
      )
    case 'secret':
      return (
        <Input
          {...common}
          type="password"
          autoComplete="new-password"
          placeholder="Sin cambios"
          value={String(value ?? '')}
          onChange={(e) => onChange(e.target.value)}
          hint={field.hint ?? 'Déjalo vacío para conservar el valor actual.'}
        />
      )
    case 'choice':
      return <Select label={field.label} options={field.options} value={String(value ?? field.def)} onChange={(e) => onChange(e.target.value)} />
    case 'switch':
      return (
        <div>
          <Checkbox label={field.label} checked={value === true} onChange={(e) => onChange(e.target.checked)} />
          {field.hint && <p className="pl-8 text-sm text-muted">{field.hint}</p>}
        </div>
      )
    case 'time':
      return <Input {...common} type="time" step={1} value={String(value ?? '')} onChange={(e) => onChange(e.target.value)} />
    case 'date':
      return <Input {...common} type="date" value={String(value ?? '')} onChange={(e) => onChange(e.target.value)} />
    case 'datetime':
      return <Input {...common} type="datetime-local" value={String(value ?? '')} onChange={(e) => onChange(e.target.value)} />
    case 'zone':
      return <ZoneField field={field} value={value} error={error} onChange={onChange} />
    case 'ids':
      return (
        <Input
          {...common}
          hint={field.hint ?? `Códigos numéricos separados por coma (máximo ${field.max}).`}
          value={String(value ?? '')}
          onChange={(e) => onChange(e.target.value)}
        />
      )
    case 'channels': {
      const set = new Set(Array.isArray(value) ? (value as string[]) : [])
      const toggle = (c: string) => onChange(CHANNELS.filter((x) => (x === c ? !set.has(c) : set.has(x))))
      return (
        <fieldset aria-describedby={error ? errId : undefined}>
          <legend className="mb-1 text-sm font-medium">{field.label}</legend>
          <div className="grid grid-cols-4 gap-x-2 sm:grid-cols-8">
            {CHANNELS.map((c) => (
              <Checkbox key={c} label={`CH${c}`} checked={set.has(c)} onChange={() => toggle(c)} />
            ))}
          </div>
          <Button variant="ghost" onClick={() => onChange(set.size === CHANNELS.length ? [] : [...CHANNELS])}>
            {set.size === CHANNELS.length ? 'Quitar todos' : 'Seleccionar todos'}
          </Button>
          <Err id={errId} error={error} />
        </fieldset>
      )
    }
    case 'rows': {
      const rows = (Array.isArray(value) ? value : []) as string[][]
      const set = (r: number, c: number, v: string) => onChange(rows.map((row, i) => (i === r ? row.map((cell, j) => (j === c ? v : cell)) : row)))
      return (
        <fieldset aria-describedby={error ? errId : undefined}>
          <legend className="mb-1 text-sm font-medium">{field.label}</legend>
          <div className="flex flex-col gap-3">
            {rows.map((row, r) => (
              <div key={r} className="grid grid-cols-2 gap-2 border-b border-line pb-3 sm:grid-cols-5">
                {field.columns.map((col, c) => (
                  <Input key={col.id} label={`${col.label} (fila ${r + 1})`} inputMode="numeric" value={row[c] ?? ''} onChange={(e) => set(r, c, e.target.value)} />
                ))}
              </div>
            ))}
          </div>
          <div className="mt-2 flex gap-2">
            <Button variant="secondary" onClick={() => onChange([...rows, field.columns.map(() => '')])}>
              Agregar fila
            </Button>
            {rows.length > field.minRows && (
              <Button variant="ghost" onClick={() => onChange(rows.slice(0, -1))}>
                Quitar última fila
              </Button>
            )}
          </div>
          <Err id={errId} error={error} />
        </fieldset>
      )
    }
  }
}
