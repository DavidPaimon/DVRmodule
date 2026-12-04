import { AlertTriangle, Shield, ShieldAlert, ShieldCheck } from 'lucide-react'
import { RISK_LEVEL_LABEL } from './types'

const ICON = { 0: ShieldCheck, 1: Shield, 2: AlertTriangle, 3: ShieldAlert } as const

/** Nivel de riesgo con icono y texto (nunca solo color). */
export function RiskBadge({ level }: { level: number }) {
  const l = (level >= 1 && level <= 3 ? level : 0) as 0 | 1 | 2 | 3
  const Icon = ICON[l]
  return (
    <span className={`inline-flex items-center gap-1.5 text-sm ${l === 3 ? 'font-semibold text-danger' : l === 2 ? 'text-warning' : ''}`}>
      <Icon aria-hidden className="h-4 w-4 shrink-0" />
      {RISK_LEVEL_LABEL[l]}
    </span>
  )
}
