import { useRef, useId, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { AlertCircle, Plus, Trash2 } from 'lucide-react'
import { cn } from '../../../shared/lib/cn'
import { cmsUpload } from '../../../shared/api/upload'
import { normalize } from '../../../shared/lib/normalize'
import { Button, Checkbox, IconButton, Input, PasswordInput, Select, Spinner } from '../../../shared/ui'
import { cmsRead, errorText, extractRows, restRead } from './api'
import { MASK, type PairRow } from './model'
import type { FieldDef, Option } from './types'

export interface FieldControlProps {
  field: FieldDef
  value: unknown
  error?: string
  /** Solo secretos: el CMS ya tiene un valor guardado. */
  secretSet?: boolean
  disabled?: boolean
  onChange: (value: unknown) => void
}

function Switch({ label, help, checked, disabled, onChange }: { label: string; help?: string; checked: boolean; disabled?: boolean; onChange: (v: boolean) => void }) {
  const id = useId()
  return (
    <div className="flex min-h-touch items-start justify-between gap-4 py-1">
      <div className="min-w-0">
        <label id={id} className="text-sm font-medium">
          {label}
        </label>
        {help && <p className="text-sm text-muted">{help}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={id}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className="inline-flex min-h-touch min-w-touch shrink-0 items-center justify-center disabled:opacity-60"
      >
        <span className={cn('relative h-6 w-11 rounded-full transition-colors', checked ? 'bg-accent' : 'bg-line')}>
          <span className={cn('absolute top-0.5 h-5 w-5 rounded-full bg-surface shadow transition-all', checked ? 'left-[22px]' : 'left-0.5')} />
        </span>
        <span className="ml-2 w-6 text-left text-xs text-muted">{checked ? 'Sí' : 'No'}</span>
      </button>
    </div>
  )
}

function Presets({ presets, disabled, onApply }: { presets: Array<{ label: string; ids: readonly string[] }>; disabled?: boolean; onApply: (ids: readonly string[]) => void }) {
  const [i, setI] = useState('0')
  const cur = presets[Number(i)]
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
      <Select label="Selección auxiliar por protocolo" value={i} disabled={disabled} options={presets.map((p, k) => ({ value: String(k), label: p.label }))} onChange={(e) => setI(e.target.value)} className="flex-1" />
      <Button variant="secondary" disabled={disabled || !cur} onClick={() => cur && onApply(cur.ids)}>
        Marcar las alarmas de este protocolo
      </Button>
    </div>
  )
}

function Hint({ error, help }: { error?: string; help?: string }) {
  if (error)
    return (
      <p role="alert" className="flex items-start gap-1.5 text-sm text-danger">
        <AlertCircle aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
        <span>{error}</span>
      </p>
    )
  return help ? <p className="text-sm text-muted">{help}</p> : null
}

function SearchBox({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return <Input label={label} type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder="Escribe para filtrar…" />
}

function Group({ legend, children }: { legend: string; children: React.ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-1">
      <legend className="mb-1 text-sm font-medium text-muted">{legend}</legend>
      {children}
    </fieldset>
  )
}

function CheckList({
  field,
  items,
  isOn,
  toggle,
  setMany,
  disabled,
}: {
  field: FieldDef
  items: Option[]
  isOn: (v: string) => boolean
  toggle: (v: string, on: boolean) => void
  setMany: (vs: string[], on: boolean) => void
  disabled?: boolean
}) {
  const [q, setQ] = useState('')
  const shown = useMemo(() => {
    const n = normalize(q)
    return n ? items.filter((i) => normalize(i.label).includes(n)) : items
  }, [items, q])
  const groups = useMemo(() => {
    const m = new Map<string, Option[]>()
    for (const i of shown) m.set(i.group ?? '', [...(m.get(i.group ?? '') ?? []), i])
    return [...m.entries()]
  }, [shown])
  const on = items.filter((i) => isOn(i.value)).length
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <SearchBox label={`Buscar en «${field.label}»`} value={q} onChange={setQ} />
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" disabled={disabled} onClick={() => setMany(shown.map((i) => i.value), true)}>
            Marcar {q ? 'visibles' : 'todo'}
          </Button>
          <Button variant="secondary" disabled={disabled} onClick={() => setMany(shown.map((i) => i.value), false)}>
            Quitar {q ? 'visibles' : 'todo'}
          </Button>
        </div>
      </div>
      <p className="text-sm text-muted" aria-live="polite">
        {on} de {items.length} activadas
      </p>
      {shown.length === 0 && <p className="text-sm text-muted">Nada coincide con «{q}».</p>}
      {groups.map(([g, opts]) => (
        <Group key={g} legend={g || field.label}>
          {g && (
            <div className="flex gap-3">
              <button type="button" disabled={disabled} className="min-h-touch text-sm text-accent disabled:opacity-60" onClick={() => setMany(opts.map((o) => o.value), true)}>
                Marcar grupo
              </button>
              <button type="button" disabled={disabled} className="min-h-touch text-sm text-accent disabled:opacity-60" onClick={() => setMany(opts.map((o) => o.value), false)}>
                Quitar grupo
              </button>
            </div>
          )}
          <div className="grid gap-x-6 sm:grid-cols-2">
            {opts.map((o) => (
              <Checkbox key={o.value} label={o.label} checked={isOn(o.value)} disabled={disabled} onChange={(e) => toggle(o.value, e.target.checked)} />
            ))}
          </div>
        </Group>
      ))}
    </div>
  )
}

function RemoteSelect({ field: f, value, error, disabled, onChange }: Pick<FieldControlProps, 'field' | 'value' | 'error' | 'disabled' | 'onChange'>) {
  const r = f.remote!
  const q = useQuery({
    queryKey: ['sistema', 'opciones', r.action],
    queryFn: async ({ signal }) => extractRows(r.rest ? await restRead<unknown>(r.action) : await cmsRead<unknown>(r.action, undefined, signal), r.listKey),
    staleTime: 60_000,
  })
  if (q.isPending) return <Spinner label={`Cargando ${f.label.toLowerCase()}`} />
  if (q.isError)
    return (
      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">{f.label}</span>
        <p role="alert" className="text-sm text-danger">
          No se pudieron cargar las opciones. {errorText(q.error)}
        </p>
        <Button variant="secondary" className="self-start" onClick={() => void q.refetch()}>
          Reintentar
        </Button>
      </div>
    )
  const options = q.data.map((o) => ({ value: String(o[r.value] ?? ''), label: String(o[r.label] ?? '') }))
  return (
    <div className="flex flex-col gap-1.5">
      <Select label={f.label} value={String(value ?? '')} disabled={disabled} options={[{ value: '', label: 'Sin elegir' }, ...options]} onChange={(e) => onChange(e.target.value)} />
      <Hint error={error} help={f.help} />
    </div>
  )
}

function ImageField({ field: f, value, error, disabled, onChange }: Pick<FieldControlProps, 'field' | 'value' | 'error' | 'disabled' | 'onChange'>) {
  const img = f.image!
  const ref = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const pick = async (file: File | undefined) => {
    if (!file) return
    setProblem('')
    const ext = file.name.split('.').pop()?.toLowerCase() ?? ''
    if (!img.accept.includes(ext)) return setProblem(`Formato no permitido. Usa ${img.accept.join(', ')}.`)
    if (file.size > img.maxBytes) return setProblem(`La imagen pesa ${(file.size / 1048576).toFixed(1)} MB; el máximo es ${(img.maxBytes / 1048576).toFixed(0)} MB.`)
    setBusy(true)
    try {
      const res = await cmsUpload(img.uploadAction, img.uploadQuery, file)
      const name = [res.fileName, res.name, res.url, res.path].find((x): x is string => typeof x === 'string' && x !== '')
      onChange(name ?? file.name)
    } catch (e) {
      setProblem(errorText(e, 'No se pudo subir la imagen.'))
    } finally {
      setBusy(false)
      if (ref.current) ref.current.value = ''
    }
  }
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-medium">{f.label}</span>
      <div className="flex flex-wrap items-center gap-3">
        <span className="min-h-touch break-all py-2 text-base">{String(value ?? '') || 'Sin imagen'}</span>
        <input ref={ref} type="file" className="sr-only" aria-label={`Elegir archivo para ${f.label}`} accept={img.accept.map((x) => `.${x}`).join(',')} disabled={disabled || busy} onChange={(e) => void pick(e.target.files?.[0])} />
        <Button variant="secondary" loading={busy} disabled={disabled} onClick={() => ref.current?.click()}>
          {value ? 'Cambiar imagen' : 'Subir imagen'}
        </Button>
        {Boolean(value) && (
          <Button variant="ghost" disabled={disabled || busy} onClick={() => onChange('')}>
            Quitar imagen
          </Button>
        )}
      </div>
      <Hint error={problem || error} help={f.help ?? `Formatos: ${img.accept.join(', ')}. Máximo ${(img.maxBytes / 1048576).toFixed(0)} MB.`} />
    </div>
  )
}

function PairsField({ field: f, value, error, disabled, onChange }: Pick<FieldControlProps, 'field' | 'value' | 'error' | 'disabled' | 'onChange'>) {
  const p = f.pairs!
  const rows = (value as PairRow[]) ?? []
  const patch = (i: number, part: Partial<PairRow>) => onChange(rows.map((r, j) => (j === i ? { ...r, ...part } : r)))
  return (
    <div className="flex flex-col gap-3">
      <span className="text-sm font-medium">{f.label}</span>
      {rows.length === 0 && <p className="text-sm text-muted">Todavía no hay buzones.</p>}
      {rows.map((r, i) => (
        <div key={i} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <Input label={`${p.addressLabel} ${i + 1}`} value={r.a} disabled={disabled} onChange={(e) => patch(i, { a: e.target.value })} />
          <PasswordInput
            label={`${p.secretLabel} ${i + 1}`}
            autoComplete="off"
            value={r.p}
            disabled={disabled}
            placeholder={r.src >= 0 ? MASK : ''}
            hint={r.src >= 0 ? 'Vacío = conservar el guardado.' : undefined}
            onChange={(e) => patch(i, { p: e.target.value })}
          />
          <IconButton label={`Quitar buzón ${i + 1}`} disabled={disabled} icon={<Trash2 className="h-5 w-5" />} onClick={() => onChange(rows.filter((_, j) => j !== i))} />
        </div>
      ))}
      <Button variant="secondary" className="self-start" disabled={disabled} onClick={() => onChange([...rows, { a: '', p: '', src: -1 }])}>
        <Plus aria-hidden className="h-4 w-4" />
        Agregar buzón
      </Button>
      <Hint error={error} help={f.help} />
    </div>
  )
}

export function FieldControl({ field: f, value, error, secretSet, disabled, onChange }: FieldControlProps) {
  const [editingSecret, setEditingSecret] = useState(false)
  const areaId = useId()
  const label = f.unit ? `${f.label} (${f.unit})` : f.label

  switch (f.type) {
    case 'pairs':
      return <PairsField field={f} value={value} error={error} disabled={disabled} onChange={onChange} />
    case 'image':
      return <ImageField field={f} value={value} error={error} disabled={disabled} onChange={onChange} />
    case 'switch':
      return (
        <div>
          <Switch label={f.label} help={f.help} checked={Boolean(value)} disabled={disabled} onChange={onChange} />
          <Hint error={error} />
        </div>
      )
    case 'select':
      if (f.remote) return <RemoteSelect field={f} value={value} error={error} disabled={disabled} onChange={onChange} />
      return (
        <div className="flex flex-col gap-1.5">
          <Select label={label} value={String(value ?? '')} disabled={disabled} options={[...(f.required ? [] : [{ value: '', label: 'Sin elegir' }]), ...(f.options ?? [])]} onChange={(e) => onChange(e.target.value)} />
          <Hint error={error} help={f.help} />
        </div>
      )
    case 'readonly':
      return (
        <div className="flex flex-col gap-1">
          <span className="text-sm font-medium">{label}</span>
          <span className="min-h-touch break-words py-2 text-base">{String(value ?? '') || '—'}</span>
        </div>
      )
    case 'textarea':
      return (
        <div className="flex flex-col gap-1.5">
          <label htmlFor={areaId} className="text-sm font-medium">
            {label}
          </label>
          <textarea
            id={areaId}
            rows={4}
            value={String(value ?? '')}
            disabled={disabled}
            aria-invalid={error ? true : undefined}
            onChange={(e) => onChange(e.target.value)}
            className={cn('w-full rounded border bg-surface px-3 py-2 text-base text-fg disabled:opacity-60', error ? 'border-danger' : 'border-line')}
          />
          <Hint error={error} help={f.help} />
        </div>
      )
    case 'secret': {
      if (secretSet && !editingSecret)
        return (
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">{label}</span>
            <div className="flex flex-wrap items-center gap-3">
              <span aria-label="Valor guardado y oculto" className="min-h-touch py-2 font-mono text-base tracking-widest">
                {MASK}
              </span>
              <Button variant="secondary" disabled={disabled} onClick={() => setEditingSecret(true)} aria-label={`Cambiar ${f.label}`}>
                Cambiar
              </Button>
            </div>
            <Hint help={f.help ?? 'Hay un valor guardado. Solo se envía si lo cambias.'} />
          </div>
        )
      return (
        <div className="flex flex-col gap-1.5">
          <PasswordInput label={label} autoComplete="off" value={String(value ?? '')} disabled={disabled} error={error} hint={f.help} onChange={(e) => onChange(e.target.value)} />
          {secretSet && (
            <button
              type="button"
              className="min-h-touch self-start text-sm text-accent"
              onClick={() => {
                onChange('')
                setEditingSecret(false)
              }}
            >
              Conservar el valor guardado
            </button>
          )}
        </div>
      )
    }
    case 'list': {
      const items = (value as string[]) ?? []
      return (
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium">{label}</span>
          {items.length === 0 && <p className="text-sm text-muted">Sin elementos todavía.</p>}
          {items.map((it, i) => (
            <div key={i} className="flex items-end gap-2">
              <Input
                className="flex-1"
                label={`${f.label}, elemento ${i + 1}`}
                value={it}
                disabled={disabled}
                onChange={(e) => onChange(items.map((x, j) => (j === i ? e.target.value : x)))}
              />
              <IconButton label={`Quitar elemento ${i + 1}`} disabled={disabled} icon={<Trash2 className="h-5 w-5" />} onClick={() => onChange(items.filter((_, j) => j !== i))} />
            </div>
          ))}
          <Button variant="secondary" className="self-start" disabled={disabled} onClick={() => onChange([...items, ''])}>
            <Plus aria-hidden className="h-4 w-4" />
            Agregar elemento
          </Button>
          <Hint error={error} help={f.help} />
        </div>
      )
    }
    case 'flags': {
      const bits = String(value ?? '')
      const labels = f.flags ?? []
      const items = labels.map((l, i) => ({ value: String(i), label: l }))
      const set = (idx: number[], on: boolean) => {
        const arr = bits.padEnd(labels.length, '0').split('')
        for (const i of idx) arr[i] = on ? '1' : '0'
        onChange(arr.join(''))
      }
      return (
        <CheckList
          field={f}
          items={items}
          disabled={disabled}
          isOn={(v) => bits[Number(v)] === '1'}
          toggle={(v, on) => set([Number(v)], on)}
          setMany={(vs, on) => set(vs.map(Number), on)}
        />
      )
    }
    case 'multi': {
      const raw = String(value ?? '')
      const all = f.options ?? []
      const allOn = raw === '-1'
      const known = new Set(all.map((o) => o.value))
      // Identificadores guardados que esta lista no conoce (p. ej. alarmas de plataforma): se conservan.
      const extras = allOn ? [] : raw.split(',').filter((x) => x && !known.has(x))
      const sel = new Set(allOn ? all.map((o) => o.value) : raw.split(',').filter(Boolean))
      const commit = (s: Set<string>) =>
        onChange(s.size === all.length && extras.length === 0 ? '-1' : [...all.filter((o) => s.has(o.value)).map((o) => o.value), ...extras].join(','))
      return (
        <div className="flex flex-col gap-2">
          {f.presets && f.presets.length > 0 && <Presets presets={f.presets} disabled={disabled} onApply={(ids) => commit(new Set([...sel, ...ids.filter((x) => known.has(x))]))} />}
          <CheckList
            field={f}
            items={all}
            disabled={disabled}
            isOn={(v) => sel.has(v)}
            toggle={(v, on) => {
              const n = new Set(sel)
              if (on) n.add(v)
              else n.delete(v)
              commit(n)
            }}
            setMany={(vs, on) => {
              const n = new Set(sel)
              for (const v of vs) {
                if (on) n.add(v)
                else n.delete(v)
              }
              commit(n)
            }}
          />
          <Hint error={error} help={f.help} />
        </div>
      )
    }
    default:
      return (
        <Input
          label={label}
          inputMode={f.type === 'number' ? (f.decimal ? 'decimal' : 'numeric') : undefined}
          value={String(value ?? '')}
          disabled={disabled}
          error={error}
          hint={f.help}
          onChange={(e) => onChange(e.target.value)}
        />
      )
  }
}
