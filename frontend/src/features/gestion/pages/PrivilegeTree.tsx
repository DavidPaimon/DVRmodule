import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Button, Checkbox, ErrorState, Skeleton } from '../../../shared/ui'
import { FormField } from '../../../shared/ui/FormField'
import { describeError } from '../engine/errors'
import { cmsRead } from '../engine/transport'
import type { CustomFieldProps } from '../engine/types'
import { GROUP_LABELS, privilegeLabel } from './privilegeLabels'

interface Page {
  name: string
  listSubPrivi?: Array<{ name: string; title?: string }>
}

/** Árbol de permisos del CMS (dinámico por cuenta). */
export function usePrivilegeTree() {
  return useQuery({
    queryKey: ['gestion', 'privilege-tree'],
    queryFn: async () => ((await cmsRead<{ pages?: Page[] }>('StandardRoleAction_getRolePage')).pages ?? []).filter((p) => (p.listSubPrivi?.length ?? 0) > 0),
    staleTime: 10 * 60_000,
    retry: false,
  })
}

const toSet = (v: unknown) => new Set(String(v ?? '').split(',').filter(Boolean))

/** Editor de permisos por grupo; el valor es la lista de permisos concedidos separada por comas. */
export function PrivilegeTree({ field, value, disabled, error, onChange }: CustomFieldProps) {
  const tree = usePrivilegeTree()
  const granted = useMemo(() => toSet(value), [value])
  const emit = (s: Set<string>) => onChange([...s].join(','))

  return (
    <FormField label={field.label} error={error} hint={`${granted.size} permisos concedidos.`}>
      {({ id }) => (
        <div id={id} role="group" aria-label={field.label} className="flex flex-col gap-2">
          {tree.isLoading && <Skeleton className="h-24 w-full" />}
          {tree.isError && <ErrorState title="No se pudo cargar la lista de permisos" message={describeError(tree.error).message} onRetry={() => void tree.refetch()} />}
          {(tree.data ?? []).map((g) => {
            const ids = (g.listSubPrivi ?? []).map((p) => p.name)
            const on = ids.filter((i) => granted.has(i)).length
            const all = on === ids.length
            const setGroup = (checked: boolean) => {
              const next = new Set(granted)
              for (const i of ids) {
                if (checked) next.add(i)
                else next.delete(i)
              }
              emit(next)
            }
            return (
              <details key={g.name} className="rounded border border-line">
                <summary className="flex min-h-touch cursor-pointer items-center justify-between gap-2 px-3 text-sm font-medium">
                  <span>{GROUP_LABELS[g.name] ?? privilegeLabel(g.name)}</span>
                  <span className="text-muted">
                    {on} de {ids.length}
                  </span>
                </summary>
                <div className="border-t border-line px-3 py-2">
                  <div className="mb-1 flex flex-wrap gap-2">
                    <Button variant="secondary" disabled={disabled || all} onClick={() => setGroup(true)}>
                      Elegir todos
                    </Button>
                    <Button variant="secondary" disabled={disabled || on === 0} onClick={() => setGroup(false)}>
                      Quitar todos
                    </Button>
                  </div>
                  <ul className="grid grid-cols-1 sm:grid-cols-2">
                    {(g.listSubPrivi ?? []).map((p) => (
                      <li key={p.name}>
                        <Checkbox
                          label={privilegeLabel(p.name, p.title)}
                          checked={granted.has(p.name)}
                          disabled={disabled}
                          onChange={(e) => {
                            const next = new Set(granted)
                            if (e.target.checked) next.add(p.name)
                            else next.delete(p.name)
                            emit(next)
                          }}
                        />
                      </li>
                    ))}
                  </ul>
                </div>
              </details>
            )
          })}
        </div>
      )}
    </FormField>
  )
}

