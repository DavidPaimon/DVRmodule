import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ErrorState, Skeleton, toast } from '../../shared/ui'
import { errorText } from './api'
import { choice, num, opts, txt } from './form/builders'
import { SchemaForm } from './form/SchemaForm'
import type { Check, Field, Values } from './form/schema'
import { CHECK_POST, INSPECT, loadCompliance, loadPlan, MESSAGES, saveCompliance, savePlan, str, type ComplianceKind, type Row } from './ops'

export type ComplianceId = 'inspect' | 'checkPost' | 'messages'

const KINDS: Record<ComplianceId, { kind: ComplianceKind; intro: string; countLabel: string; lists: Array<{ field: string; label: string; hint: string }> }> = {
  inspect: {
    kind: INSPECT,
    intro: 'Revisión automática y periódica de cuentas de empresas de transporte.',
    countLabel: 'Revisiones por día',
    lists: [
      { field: 'whiteListUsers', label: 'Usuarios en lista blanca (IDs separados por coma)', hint: 'Vacío = todos los usuarios.' },
      { field: 'autoListUsers', label: 'Usuarios con respuesta automática (IDs separados por coma)', hint: 'Vacío = ninguno.' },
    ],
  },
  checkPost: {
    kind: CHECK_POST,
    intro: 'Verificación periódica de puestos de control (plataforma 809).',
    countLabel: 'Verificaciones por día',
    lists: [{ field: 'whitelist', label: 'Empresas en lista blanca (IDs separados por coma)', hint: 'Vacío = ninguna.' }],
  },
  messages: {
    kind: MESSAGES,
    intro: 'Envío periódico de mensajes de la plataforma.',
    countLabel: 'Mensajes por día',
    lists: [{ field: 'whitelist', label: 'Empresas en lista blanca (IDs separados por coma)', hint: 'Vacío = ninguna.' }],
  },
}

const hhmmss = (s: number) => {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${p(Math.floor(s / 3600))}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`
}
const toSecs = (t: string) => {
  const [h = 0, m = 0, s = 0] = t.trim().split(':').map(Number)
  return h * 3600 + m * 60 + s
}
const TIME_RE = /^\d{1,2}:\d{2}(:\d{2})?$/

const timesCheck: Check = (v) => {
  const bad = String(v.times ?? '').split(/[,\s;]+/).filter(Boolean).find((t) => !TIME_RE.test(t) || toSecs(t) >= 86400)
  return bad ? ['times', `Hora no válida: «${bad}». Usa hh:mm o hh:mm:ss.`] : undefined
}

function fieldsOf(id: ComplianceId): Field[] {
  const k = KINDS[id]
  return [
    choice('status', 'Función automática', opts(['1', 'Habilitada'], ['2', 'Desactivada']), '1'),
    num('count', k.countLabel, { req: true, min: 1, max: 50, hint: 'Máximo 50.' }),
    txt('times', 'Horas de ejecución', 250, { hint: 'Separadas por coma, por ejemplo 08:00:00, 14:30:00. Vacío = sin horas.' }),
    ...k.lists.map((l) => txt(l.field, l.label, 500, { hint: l.hint })),
  ]
}

function initial(id: ComplianceId, rule: Row | null): Values {
  const k = KINDS[id]
  const times = str(rule?.[k.kind.times]).split(';').filter(Boolean).map((s) => hhmmss(Number(s))).join(', ')
  const out: Values = { status: str(rule?.status || '1'), count: str(rule?.[k.kind.count]), times }
  for (const l of k.lists) out[l.field] = str(rule?.[l.field])
  return out
}

/** Una sola fila de configuración (cargar y guardar): regla de búsqueda, verificación 809 o mensajes. */
export function CompliancePanel({ id }: { id: ComplianceId }) {
  const k = KINDS[id]
  const qc = useQueryClient()
  const q = useQuery({ queryKey: ['reglas', 'compliance', id], queryFn: () => loadCompliance(k.kind) })
  if (q.isLoading) return <Skeleton className="h-64 w-full" />
  if (q.isError) return <ErrorState message={errorText(q.error, 'No se pudo cargar la configuración.')} onRetry={() => void q.refetch()} />
  const rule = q.data ?? null

  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <p className="text-sm text-muted">{k.intro}</p>
      <SchemaForm
        key={String(rule?.id ?? 'nuevo')}
        fields={fieldsOf(id)}
        checks={[timesCheck]}
        initial={initial(id, rule)}
        submitLabel="Guardar configuración"
        onSubmit={async (v) => {
          const times = String(v.times)
            .split(/[,\s;]+/)
            .filter(Boolean)
            .map(toSecs)
            .sort((a, b) => a - b)
            .join(';')
          const data: Row = { status: String(v.status), [k.kind.count]: String(v.count).trim(), [k.kind.times]: times }
          for (const l of k.lists) data[l.field] = String(v[l.field]).trim()
          if (id !== 'inspect') data.selCompanyId = String(v.whitelist).trim()
          if (rule?.id !== undefined) data.id = rule.id
          if (id !== 'inspect' && rule) {
            data.replyTimeoutParam = rule.replyTimeoutParam
            data.createTime = rule.createTime
          }
          await saveCompliance(k.kind, data)
          await qc.invalidateQueries({ queryKey: ['reglas', 'compliance', id] })
          toast.success('Configuración guardada.')
        }}
      />
    </div>
  )
}

const planFields = (id: 'checkPost' | 'messages'): Field[] => [
  txt('question', id === 'checkPost' ? 'Pregunta de verificación' : 'Contenido del mensaje', 256, { multiline: true, req: id === 'messages' }),
  ...(id === 'checkPost' ? [txt('answer', 'Respuesta esperada', 64, { hint: 'Pregunta y respuesta van juntas o ninguna.' })] : []),
  txt('companies', 'Empresas destino (IDs separados por coma; * = todas)', 500, { req: true }),
]
const planCheck: Check = (v) => (String(v.question).trim() !== '' !== (String(v.answer ?? '').trim() !== '') && 'answer' in v ? ['answer', 'Escribe la pregunta y la respuesta, o deja ambas vacías.'] : undefined)

/** Plan manual (verificación de puesto / mensaje de información): una sola configuración. */
export function PlanPanel({ id }: { id: 'checkPost' | 'messages' }) {
  const qc = useQueryClient()
  const q = useQuery({ queryKey: ['reglas', 'plan', id], queryFn: loadPlan })
  if (q.isLoading) return <Skeleton className="h-48 w-full" />
  if (q.isError) return <ErrorState message={errorText(q.error, 'No se pudo cargar el plan.')} onRetry={() => void q.refetch()} />
  const d = q.data
  return (
    <div className="flex max-w-2xl flex-col gap-3">
      <h3 className="text-base font-semibold">{id === 'checkPost' ? 'Verificación manual de puestos' : 'Mensaje manual de información'}</h3>
      <SchemaForm
        fields={planFields(id)}
        checks={id === 'checkPost' ? [planCheck] : []}
        initial={{ question: d?.question ?? '', ...(id === 'checkPost' ? { answer: d?.answer ?? '' } : {}), companies: d?.companies ?? '' }}
        submitLabel="Guardar plan"
        onSubmit={async (v) => {
          await savePlan(id, { question: String(v.question).trim(), answer: String(v.answer ?? '').trim(), companies: String(v.companies).trim() })
          await qc.invalidateQueries({ queryKey: ['reglas', 'plan', id] })
          toast.success('Plan guardado.')
        }}
      />
    </div>
  )
}
