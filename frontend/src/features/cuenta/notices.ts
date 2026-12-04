import { useCallback, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '../auth/store'
import { cmsPost } from './api'

export interface Notice {
  id: string
  title: string
  content: string
  createTime: string
  company: string
}

const POLL_MS = 120_000
const MAX_BADGE = 9

type Raw = Record<string, unknown>
const str = (v: unknown) => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '')

/** Normaliza `infos[]` de `StandardAnnouncementNoticeAction_loadAll`: tolera nulos y campos ausentes. */
export function normalizeNotices(data: unknown): Notice[] {
  const infos = (data as { infos?: unknown } | null)?.infos
  if (!Array.isArray(infos)) return []
  const out: Notice[] = []
  for (const r of infos as Raw[]) {
    if (!r || typeof r !== 'object' || r.id === undefined || r.id === null) continue
    out.push({
      id: str(r.id),
      title: str(r.title) || 'Aviso sin título',
      content: str(r.content),
      createTime: str(r.create_time ?? r.createTime),
      company: str(r.companyName),
    })
  }
  return out.sort((a, b) => b.createTime.localeCompare(a.createTime))
}

/** El contenido llega como HTML del servidor: se muestra solo como texto, sin interpretarlo. */
export function htmlToText(html: string): string {
  const doc = new DOMParser().parseFromString(html.replace(/<br\s*\/?>|<\/p>/gi, '\n'), 'text/html')
  return (doc.body.textContent ?? '').trim()
}

const readKey = (account: string, id: string) => `notice-${account}-${id}`
function isRead(account: string, id: string): boolean {
  try {
    return localStorage.getItem(readKey(account, id)) === '1'
  } catch {
    return false
  }
}

export function useNotices(enabled = true) {
  const account = useAuth((s) => s.me?.account ?? '')
  const [tick, setTick] = useState(0)
  const query = useQuery({
    queryKey: ['cuenta', 'notices', account],
    enabled: enabled && !!account,
    refetchInterval: POLL_MS, // se pausa solo con la pestaña oculta (refetchIntervalInBackground=false)
    refetchIntervalInBackground: false,
    staleTime: 30_000,
    queryFn: async ({ signal }) => normalizeNotices(await cmsPost('StandardAnnouncementNoticeAction_loadAll', undefined, signal)),
  })
  const items = useMemo(() => query.data ?? [], [query.data])
  // `tick` fuerza el recálculo tras marcar como leído en localStorage.
  const unreadIds = useMemo(() => items.filter((n) => !isRead(account, n.id)).map((n) => n.id), [items, account, tick]) // eslint-disable-line react-hooks/exhaustive-deps
  const markRead = useCallback(
    (ids: string[]) => {
      for (const id of ids) {
        try {
          localStorage.setItem(readKey(account, id), '1')
        } catch {
          // Sin almacenamiento: queda como no leído tras recargar.
        }
      }
      setTick((t) => t + 1)
    },
    [account],
  )
  return { ...query, items, unreadIds, unread: unreadIds.length, markRead, isUnread: (id: string) => unreadIds.includes(id) }
}

export const badgeText = (n: number) => (n > MAX_BADGE ? `${MAX_BADGE}+` : String(n))
