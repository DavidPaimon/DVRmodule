import { useQuery } from '@tanstack/react-query'
import { ACTIONS, assertOk, call, type CmsEnvelope } from '../api'

export interface AppealData extends Record<string, unknown> {
  id?: number
  approvalNum?: number
  appealNum?: number
  approvalStatus?: number
}

export function useAppeal(id: string) {
  return useQuery({
    queryKey: ['seg', 'appeal', id],
    queryFn: async () => (assertOk(await call<CmsEnvelope & { data?: AppealData }>(ACTIONS.appealById, { id })).data ?? {}) as AppealData,
  })
}

/** Cuerpo que espera `/report/alarm_appeal/audit` según la ronda de revisión (0 = primera, 1 = segunda). */
export function auditBody(id: unknown, round: number, pass: boolean, description: string): Record<string, unknown> {
  const n = round === 0 ? 1 : 2
  return {
    id,
    [`approvalDescribe${n}`]: description,
    approvalNum: n,
    approvalStatus: pass ? 4 : n === 1 ? 1 : 3,
    [`approvalStatus${n}`]: pass ? 2 : 1,
  }
}

