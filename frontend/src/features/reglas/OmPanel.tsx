import { useState } from 'react'
import { Users } from 'lucide-react'
import { IconButton, Tabs, type Column } from '../../shared/ui'
import { OpsCrud } from './OpsCrud'
import { OpsList } from './OpsList'
import { OM_PERMIT, permitList, permitSave, saveOm, str, type Row } from './ops'
import { OM_FIELDS, OM_TYPES, omDefaults, omFromRow, omToInput } from './opsSchemas'
import { PermitDialog } from './PermitDialog'
import { TaskEditor } from './TaskEditor'

const col = (key: string, header: string, primary = false): Column<Row> => ({ key, header, primary, render: (r) => str(r[key]) || '—' })
const typeName = (v: unknown) => OM_TYPES.find((o) => o.value === String(v))?.label ?? str(v)

function Tasks() {
  const [permit, setPermit] = useState<Row | null>(null)
  const name = permit ? str(permit.maintenanceName) : ''
  return (
    <>
      <OpsCrud
        id="om-tasks"
        caption="Tareas de operación y mantenimiento"
        listPath="/maintenance/list"
        deletePath="/maintenance/delete"
        nameKey="maintenanceName"
        noun="tarea"
        searchLabel="Buscar tarea"
        newLabel="Nueva tarea"
        emptyTitle="Aún no hay tareas de mantenimiento"
        columns={[
          col('maintenanceName', 'Nombre', true),
          { key: 'type', header: 'Tipo', render: (r) => typeName(r.type) },
          col('companyName', 'Empresa'),
          col('userName', 'Creada por'),
          col('taskFileUrl', 'Archivo'),
          col('taskDescribe', 'Descripción'),
          col('createTime', 'Creada'),
        ]}
        extraActions={(r) => <IconButton label={`Elegir equipos de ${str(r.maintenanceName)}`} icon={<Users className="h-5 w-5" />} onClick={() => setPermit(r)} />}
        editor={(row, done) => (
          <TaskEditor
            title={row ? `Editar «${str(row.maintenanceName)}»` : 'Nueva tarea de mantenimiento'}
            fields={OM_FIELDS}
            initial={row ? omFromRow(row) : omDefaults()}
            submitLabel={row ? 'Guardar cambios' : 'Guardar tarea'}
            save={(v) => saveOm(omToInput(v, row ? str(row.id) : undefined))}
            done={(v) => `${row ? 'Tarea actualizada' : 'Tarea creada'}: «${String(v.maintenanceName)}».`}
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
          queryKey={['reglas', 'ops', 'om-permit', str(permit.id)]}
          load={async ({ state, name: n, page }) => {
            const r = await permitList(OM_PERMIT, str(permit.id), { permit: state, nameLike: n, page })
            return { total: r.total, rows: r.rows.map((x) => ({ id: str(x.sortId), label: str(x.vehicleIdno), detail: str(x.companyName) || undefined })) }
          }}
          save={({ state, ids, name: n }) => permitSave(OM_PERMIT, str(permit.id), state, ids === '*' ? '*' : ids.join(','), n)}
          onClose={() => setPermit(null)}
        />
      )}
    </>
  )
}

function Log() {
  return (
    <OpsList
      id="om-log"
      caption="Registro de tareas de mantenimiento"
      path="/maintenance/listLog"
      searchField="name"
      searchLabel="Buscar por tarea"
      columns={[col('vehicleNo', 'Vehículo', true), col('maintenanceName', 'Tarea'), col('taskStatus', 'Estado'), col('failReason', 'Motivo de fallo'), col('executeTime', 'Ejecución')]}
      emptyTitle="Aún no hay registros de ejecución"
    />
  )
}

export function OmPanel() {
  return (
    <Tabs
      label="Mantenimiento"
      tabs={[
        { id: 'tasks', label: 'Tareas', panel: <Tasks /> },
        { id: 'log', label: 'Registro', panel: <Log /> },
      ]}
    />
  )
}
