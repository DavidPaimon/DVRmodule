import { useCallback, useEffect, useRef, useState } from 'react'
import { queryTrackPage } from '../api/track'
import { friendlyError, isAbort } from '../api/errors'
import type { TrackPoint, TrackQuery } from './types'

export type SearchStatus = 'idle' | 'searching' | 'done' | 'stopped' | 'error'

export interface TrackSearchState {
  status: SearchStatus
  points: TrackPoint[]
  cacheKey: string
  query: TrackQuery | null
  page: number
  totalPages: number
  error: string | null
}

const IDLE: TrackSearchState = { status: 'idle', points: [], cacheKey: '', query: null, page: 0, totalPages: 0, error: null }
/** Tope defensivo de páginas (500 puntos c/u) para no colgar el navegador con rangos enormes. */
export const MAX_PAGES = 200

/**
 * Consulta paginada (500 por página, secuencial con `cacheKey`). Parar aborta la petición en vuelo y conserva lo ya
 * cargado. Una nueva búsqueda cancela la anterior. Se cancela al desmontar.
 */
export function useTrackSearch() {
  const [state, setState] = useState<TrackSearchState>(IDLE)
  const ctl = useRef<AbortController | null>(null)
  const run = useRef(0)

  const stop = useCallback(() => {
    ctl.current?.abort()
  }, [])

  const reset = useCallback(() => {
    ctl.current?.abort()
    run.current++
    setState(IDLE)
  }, [])

  const search = useCallback(async (query: TrackQuery) => {
    ctl.current?.abort()
    const myRun = ++run.current
    const c = new AbortController()
    ctl.current = c
    setState({ ...IDLE, status: 'searching', query })
    let all: TrackPoint[] = []
    let cacheKey = ''
    let page = 1
    try {
      for (;;) {
        const res = await queryTrackPage(query, page, cacheKey, all.length, c.signal)
        if (run.current !== myRun) return
        cacheKey = res.cacheKey || cacheKey
        all = all.concat(res.points)
        const last = page >= res.totalPages || res.points.length === 0 || page >= MAX_PAGES
        setState((s) => ({ ...s, points: all, cacheKey, page, totalPages: res.totalPages, status: last ? 'done' : 'searching' }))
        if (last) return
        page++
      }
    } catch (e) {
      if (run.current !== myRun) return
      if (isAbort(e) || c.signal.aborted) setState((s) => ({ ...s, status: 'stopped' }))
      else setState((s) => ({ ...s, status: 'error', error: friendlyError(e, 'No se pudo consultar el recorrido.') }))
    }
  }, [])

  useEffect(() => () => {
    run.current++
    ctl.current?.abort()
  }, [])

  return { ...state, search, stop, reset }
}
