import { useCallback, useState } from 'react'
import type { RiskCardId } from './engine'

export const ALL_CARDS: RiskCardId[] = ['r1', 'r2', 'r3', 'r7', 'r4', 'r5', 'r6']
const DEFAULT_HIDDEN: RiskCardId[] = ['r4', 'r5', 'r6']
const KEY = 'dvr.aimonitor.riskCards'

export interface CardPrefs {
  order: RiskCardId[]
  hidden: RiskCardId[]
}

export function readCardPrefs(): CardPrefs {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<CardPrefs> | null
    const order = (raw?.order ?? []).filter((x): x is RiskCardId => ALL_CARDS.includes(x as RiskCardId))
    const full = [...new Set([...order, ...ALL_CARDS])]
    const hidden = Array.isArray(raw?.hidden) ? raw.hidden.filter((x): x is RiskCardId => ALL_CARDS.includes(x as RiskCardId)) : DEFAULT_HIDDEN
    return { order: full, hidden }
  } catch {
    return { order: ALL_CARDS, hidden: DEFAULT_HIDDEN }
  }
}

export function useCardPrefs(): [CardPrefs, (p: CardPrefs) => void] {
  const [prefs, setPrefs] = useState(readCardPrefs)
  const save = useCallback((p: CardPrefs) => {
    setPrefs(p)
    try { localStorage.setItem(KEY, JSON.stringify(p)) } catch { /* sin almacenamiento */ }
  }, [])
  return [prefs, save]
}

export const CARD_INFO: Record<RiskCardId, { title: string; today: string; kind: 'vehicle' | 'driver' | 'safe'; level: number }> = {
  r1: { title: 'Vehículos de alto riesgo ahora', today: 'Hoy con alto riesgo', kind: 'vehicle', level: 3 },
  r2: { title: 'Vehículos de riesgo medio ahora', today: 'Hoy con riesgo medio', kind: 'vehicle', level: 2 },
  r3: { title: 'Vehículos de riesgo bajo ahora', today: 'Hoy con riesgo bajo', kind: 'vehicle', level: 1 },
  r7: { title: 'Vehículos de seguridad activa en línea', today: 'Total de seguridad activa', kind: 'safe', level: -1 },
  r4: { title: 'Conductores de alto riesgo ahora', today: 'Hoy con alto riesgo', kind: 'driver', level: 3 },
  r5: { title: 'Conductores de riesgo medio ahora', today: 'Hoy con riesgo medio', kind: 'driver', level: 2 },
  r6: { title: 'Conductores de riesgo bajo ahora', today: 'Hoy con riesgo bajo', kind: 'driver', level: 1 },
}
