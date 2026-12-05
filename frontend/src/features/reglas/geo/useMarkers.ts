import { useQuery } from '@tanstack/react-query'
import { listMarkers } from './api'

export const MARKERS_KEY = ['reglas', 'markers'] as const

export function useMarkers() {
  return useQuery({ queryKey: MARKERS_KEY, queryFn: listMarkers, staleTime: 60_000 })
}
