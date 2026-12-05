import { useState } from 'react'
import { Select, toast } from '../../../shared/ui'
import { gw } from '../../../shared/api/gw'
import { ACTIONS, assertOk, call, type CmsEnvelope, type Row } from '../api'
import { alarmLabel } from '../alarmTypes'
import { useAccountId } from '../identity'
import { str } from '../rules'
import { attachmentCode, toGwAlarms } from './alarmList'
import { FormDialog } from './FormDialog'
import { REPORT_RESULTS } from './handleModel'

/** Pide al equipo que suba de nuevo el adjunto de la alarma (comando `2/112` del gateway). */
export function RequestAttachmentDialog({ row, onClose, onDone }: { row: Row; onClose: () => void; onDone: () => void }) {
  return (
    <FormDialog
      title="Pedir adjunto al equipo"
      submitLabel="Pedir adjunto"
      onClose={onClose}
      submit={async () => {
        assertOk(await gw<CmsEnvelope>('gateway', 2, 112, undefined, { DevIDNO: str(row, 'devIdno'), Guid: str(row, 'guid'), AlarmCode: attachmentCode(str(row, 'armDesc')) }))
        toast.success(`Instrucción enviada a ${str(row, 'devIdno')}: el equipo volverá a subir el adjunto.`)
        onDone()
        onClose()
      }}
    >
      <p className="text-sm">
        Se le pedirá al equipo <strong>{str(row, 'devIdno')}</strong> que suba otra vez el adjunto de «{alarmLabel(row.armType)}» de {str(row, 'vehiIdno')}.
      </p>
    </FormDialog>
  )
}

/** Procesar el reporte a la plataforma superior de una o varias alarmas. */
export function ProcessReportDialog({ rows, onClose, onDone }: { rows: Row[]; onClose: () => void; onDone: () => void }) {
  const accountId = useAccountId()
  const [result, setResult] = useState('2')
  return (
    <FormDialog
      title={rows.length > 1 ? `Procesar reporte de ${rows.length} alarmas` : 'Procesar reporte'}
      submitLabel="Guardar reporte"
      onClose={onClose}
      validate={() => (!accountId ? 'No se pudo identificar tu cuenta. Recarga la página.' : undefined)}
      submit={async () => {
        const list = toGwAlarms(rows, accountId as string).map((l) => ({ ...l, Result: result }))
        if (list.length === 0) throw new Error('Las alarmas no tienen una hora válida.')
        assertOk(await call<CmsEnvelope>(ACTIONS.processingReport, undefined, { body: { LIST: list } }))
        toast.success(`Reporte guardado para ${list.length} ${list.length === 1 ? 'alarma' : 'alarmas'}.`)
        onDone()
        onClose()
      }}
    >
      <Select label="Estado del reporte" value={result} onChange={(e) => setResult(e.target.value)} options={[{ value: '0', label: 'No informada' }, ...REPORT_RESULTS]} />
    </FormDialog>
  )
}
