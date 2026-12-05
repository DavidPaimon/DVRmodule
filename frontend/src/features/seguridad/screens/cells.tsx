/* Las celdas de estado devuelven JSX desde funciones (no son componentes): se usan como `render` de columnas. */
/* eslint-disable react-refresh/only-export-components */
import { AlertTriangle, CheckCircle2, Clock, XCircle } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Row } from '../api'
import { alarmLabel, alarmType } from '../alarmTypes'
import { APPEAL_STATUS, handleStateText, isFalsePositive, num, str } from '../rules'
import { formatDateTime } from '../../../shared/lib/datetime'

export function StatusText({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span aria-hidden>{icon}</span>
      {children}
    </span>
  )
}

export function handleStatusCell(r: Row): ReactNode {
  const text = handleStateText(r)
  if (isFalsePositive(r)) return <StatusText icon={<AlertTriangle className="h-4 w-4 text-warning" />}>{text}</StatusText>
  return text === 'Procesada' ? (
    <StatusText icon={<CheckCircle2 className="h-4 w-4 text-success" />}>{text}</StatusText>
  ) : (
    <StatusText icon={<Clock className="h-4 w-4 text-muted" />}>{text}</StatusText>
  )
}

export function appealStatusCell(r: Row): ReactNode {
  const s = num(r, 'approvalStatus')
  const text = s ? (APPEAL_STATUS[s] ?? `Estado ${s}`) : 'Sin apelación'
  if (s === 4) return <StatusText icon={<CheckCircle2 className="h-4 w-4 text-success" />}>{text}</StatusText>
  if (s === 3) return <StatusText icon={<XCircle className="h-4 w-4 text-danger" />}>{text}</StatusText>
  if (s === 1 || s === 5) return <StatusText icon={<AlertTriangle className="h-4 w-4 text-warning" />}>{text}</StatusText>
  return <StatusText icon={<Clock className="h-4 w-4 text-muted" />}>{text}</StatusText>
}

/** El CMS devuelve «0秒», «1分3秒»… se traduce a «0 s», «1 min 3 s». */
export function durationText(v: unknown): string {
  if (v == null || v === '') return '—'
  if (typeof v === 'number') return `${v} s`
  return String(v).replace(/(\d+)\s*时/g, '$1 h ').replace(/(\d+)\s*分/g, '$1 min ').replace(/(\d+)\s*秒/g, '$1 s').trim() || '—'
}

export function levelText(r: Row): string {
  const t = alarmType(r.armType)
  if (t?.level) return `Nivel ${t.level}`
  const m = /(\d)/.exec(str(r, 'alramLeave'))
  return m ? `Nivel ${m[1]}` : '—'
}

export const typeText = (r: Row): string => alarmLabel(r.armType)
export const startTime = (r: Row): string => formatDateTime(r.bTimeStr ?? r.armTimeStart)
export const dash = (v: unknown): string => (v == null || v === '' ? '—' : String(v))
