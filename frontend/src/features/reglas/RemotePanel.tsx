import { useState } from 'react'
import { Users } from 'lucide-react'
import { IconButton, Tabs, type Column } from '../../shared/ui'
import { OpsCrud } from './OpsCrud'
import { permitList, permitSave, REMOTE_PERMIT, saveRemoteTask, str, type Row } from './ops'
import { REMOTE_CHECKS, REMOTE_MAIN, REMOTE_MORE, remoteDefaults, remoteFromRow, remoteToInput } from './opsSchemas'
import { PermitDialog } from './PermitDialog'
import { TaskEditor } from './TaskEditor'
import { TaskReport } from './TaskReport'

const col = (key: string, header: string, primary = false): Column<Row> => ({ key, header, primary, render: (r) => str(r[key]) || '—' })

function Tasks() {
  const [permit, setPermit] = useState<Row | null>(null)
  const name = permit ? str(permit.updateName) : ''
  return (
    <>
      <OpsCrud
        id="remote-tasks"
        caption="Tareas de actualización remota"
        listPath="/remoteUpgradeTaskController/list"
        deletePath="/remoteUpgradeTaskController/delete"
        nameKey="updateName"
        noun="tarea"
        searchLabel="Buscar tarea"
        newLabel="Nueva tarea"
        emptyTitle="Aún no hay tareas de actualización remota"
        emptyDescription="Crea una con «Nueva tarea» y elige después los equipos."
        columns={[col('updateName', 'Nombre', true), col('companyName', 'Empresa'), col('updateTargetSoftVersion', 'Versión de destino'), col('taskTypeStr', 'Tipo de tarea'), col('updateTypeStr', 'Tipo de actualización'), col('taskBeginTimeStr', 'Inicio'), col('taskEndTimeStr', 'Fin'), col('vehicleNum', 'Equipos')]}
        extraActions={(r) => <IconButton label={`Elegir equipos de ${str(r.updateName)}`} icon={<Users className="h-5 w-5" />} onClick={() => setPermit(r)} />}
        editor={(row, done) => (
          <TaskEditor
            title={row ? `Editar «${str(row.updateName)}»` : 'Nueva tarea de actualización remota'}
            fields={REMOTE_MAIN}
            more={REMOTE_MORE}
            checks={REMOTE_CHECKS}
            initial={row ? remoteFromRow(row) : remoteDefaults()}
            submitLabel={row ? 'Guardar cambios' : 'Guardar tarea'}
            save={(v) => saveRemoteTask(remoteToInput(v, row ? str(row.id) : undefined))}
            done={(v) => `${row ? 'Tarea actualizada' : 'Tarea creada'}: «${String(v.updateName)}».`}
            invalidate={['reglas', 'ops']}
            onDone={done}
          />
        )}
      />
      {permit && (
        <PermitDialog
          title={`Equipos de «${name}»`}
          subject={name}
          noun={{ one: 'equipo', many: 'equipos' }}
          queryKey={['reglas', 'ops', 'remote-permit', str(permit.id)]}
          load={async ({ state, name: n, page }) => {
            const r = await permitList(REMOTE_PERMIT, str(permit.id), { permit: state, nameLike: n, page })
            return { total: r.total, rows: r.rows.map((x) => ({ id: str(x.sortId), label: str(x.vehicleIdno), detail: str(x.companyName) || undefined })) }
          }}
          save={({ state, ids, name: n }) => permitSave(REMOTE_PERMIT, str(permit.id), state, ids === '*' ? '*' : ids.join(','), n)}
          onClose={() => setPermit(null)}
        />
      )}
    </>
  )
}

export function RemotePanel() {
  return (
    <Tabs
      label="Actualización remota"
      tabs={[
        { id: 'tasks', label: 'Tareas', panel: <Tasks /> },
        { id: 'report', label: 'Informe', panel: <TaskReport kind="remote" /> },
      ]}
    />
  )
}
