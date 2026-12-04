import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { loadGroupConfig, saveGroupConfig } from './api'
import type { GroupConfig } from './groupConfig'

export const GROUP_CONFIG_KEY = ['groupMonitor', 'config'] as const

export function useGroupConfig() {
  return useQuery({ queryKey: GROUP_CONFIG_KEY, queryFn: ({ signal }) => loadGroupConfig(signal), staleTime: Infinity, retry: 1 })
}

export function useSaveGroupConfig() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (cfg: GroupConfig) => saveGroupConfig(cfg),
    onSuccess: (_d, cfg) => qc.setQueryData(GROUP_CONFIG_KEY, cfg),
  })
}
