import { Button, Input, Select } from '../../../shared/ui'
import { groupOptions } from '../alarmTypes'
import { validateValues, type FilterValues } from './params'
import type { FilterDef } from './types'

interface Props {
  filters: FilterDef[]
  values: FilterValues
  onChange: (v: FilterValues) => void
  onSubmit: () => void
  onReset: () => void
  loading?: boolean
}

export function FilterForm({ filters, values, onChange, onSubmit, onReset, loading }: Props) {
  const set = (k: string, v: string) => onChange({ ...values, [k]: v })
  const error = validateValues(filters, values)
  return (
    <form
      aria-label="Filtros"
      className="flex flex-col gap-4 p-4 md:p-0"
      onSubmit={(e) => {
        e.preventDefault()
        if (!error) onSubmit()
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {filters.map((f) => {
          if (f.kind === 'dates')
            return [
              <Input key="begin" label="Desde" type="datetime-local" value={values.begin ?? ''} onChange={(e) => set('begin', e.target.value)} />,
              <Input key="end" label="Hasta" type="datetime-local" value={values.end ?? ''} onChange={(e) => set('end', e.target.value)} error={error} />,
            ]
          if (f.kind === 'alarmGroup')
            return <Select key="group" label={f.label ?? 'Tipo de alarma'} options={groupOptions()} value={values.group ?? ''} onChange={(e) => set('group', e.target.value)} />
          if (f.kind === 'select')
            return <Select key={f.key} label={f.label} options={f.options} value={values[f.key] ?? ''} onChange={(e) => set(f.key, e.target.value)} />
          return <Input key={f.key} label={f.label} placeholder={f.placeholder} hint={f.hint} value={values[f.key] ?? ''} onChange={(e) => set(f.key, e.target.value)} />
        })}
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button type="submit" loading={loading} disabled={!!error}>
          Buscar
        </Button>
        <Button type="button" variant="secondary" onClick={onReset}>
          Restablecer filtros
        </Button>
      </div>
    </form>
  )
}
