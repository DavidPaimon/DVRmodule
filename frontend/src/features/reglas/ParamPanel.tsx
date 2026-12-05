import { useState } from 'react'
import { Send, Users } from 'lucide-react'
import { IconButton, Tabs, type Column } from '../../shared/ui'
import { OpsCrud } from './OpsCrud'
import { PARAM_PERMIT, permitList, permitSave, saveParamTask, str, type Row } from './ops'
import { PARAM_TASK_CHECKS, PARAM_TASK_FIELDS, paramTaskDefaults, paramTaskFromRow, paramTaskToInput } from './opsSchemas'
import { PermitDialog } from './PermitDialog'
import { TaskEditor } from './TaskEditor'
import { TaskReport } from './TaskReport'

const col = (key: string, header: string, primary = false): Column<Row> => ({ key, header, primary, render: (r) => str(r[key]) || '—' })

type Permit = { row: Row; what: 'vehicles' | 'commands' }

function Tasks() {
  const [permit, setPermit] = useState<Permit | null>(null)
  const name = permit ? str(permit.row.taskName) : ''
  const kind = permit ? PARAM_PERMIT[permit.what] : null
  const commands = permit?.what === 'commands'
  return (
    <>
      <OpsCrud
        id="param-tasks"
        caption="Tareas de parámetros"
        listPath="/paramTaskController/list"
        deletePath="/paramTaskController/delete"
        nameKey="taskName"
        noun="tarea"
        searchLabel="Buscar tarea"
        newLabel="Nueva tarea"
        emptyTitle="Aún no hay tareas de parámetros"
        emptyDescription="Crea una con «Nueva tarea»; después elige sus comandos y los equipos."
        columns={[col('taskName', 'Nombre', true), col('taskTypeStr', 'Tipo'), col('commandNumber', 'Comandos'), col('vehicleNumber', 'Equipos'), col('company', 'Empresa'), col('createTimeStr', 'Creada'), col('taskRemark', 'Nota')]}
        extraActions={(r) => (
          <>
            <IconButton label={`Elegir comandos de ${str(r.taskName)}`} icon={<Send className="h-5 w-5" />} onClick={() => setPermit({ row: r, what: 'commands' })} />
            <IconButton label={`Elegir equipos de ${str(r.taskName)}`} icon={<Users className="h-5 w-5" />} onClick={() => setPermit({ row: r, what: 'vehicles' })} />
          </>
        )}
        editor={(row, done) => (
          <TaskEditor
            title={row ? `Editar «${str(row.taskName)}»` : 'Nueva tarea de parámetros'}
            fields={PARAM_TASK_FIELDS}
            checks={PARAM_TASK_CHECKS}
            initial={row ? paramTaskFromRow(row) : paramTaskDefaults()}
            submitLabel={row ? 'Guardar cambios' : 'Guardar tarea'}
            save={(v) => saveParamTask(paramTaskToInput(v, row ? str(row.id) : undefined))}
            done={(v) => `${row ? 'Tarea actualizada' : 'Tarea creada'}: «${String(v.taskName)}».`}
            invalidate={['reglas', 'ops']}
            onDone={done}
          />
        )}
      />
      {permit && kind && (
        <PermitDialog
          title={commands ? `Comandos de «${name}»` : `Equipos de «${name}»`}
          subject={name}
          noun={commands ? { one: 'comando', many: 'comandos' } : { one: 'equipo', many: 'equipos' }}
          queryKey={['reglas', 'ops', 'param-permit', permit.what, str(permit.row.id)]}
          load={async ({ state, name: n, page }) => {
            const r = await permitList(kind, str(permit.row.id), { permit: state, nameLike: n, page })
            return {
              total: r.total,
              rows: r.rows.map((x) => ({ id: str(x.sortId), label: str(commands ? x.commandName : x.vehicleIdno), detail: str(commands ? x.commandTypeStr : x.companyName) || undefined })),
            }
          }}
          save={({ state, ids, name: n }) => permitSave(kind, str(permit.row.id), state, ids === '*' ? '*' : ids.join(','), n)}
          onClose={() => setPermit(null)}
        />
      )}
    </>
  )
}

function Commands() {
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted">Plantillas de parámetros 808 reutilizables en varias tareas. Aquí puedes consultarlas y borrarlas; el alta y la edición de sus 13 grupos de parámetros se hacen desde la ficha del equipo.</p>
      <OpsCommands />
    </div>
  )
}

function OpsCommands() {
  return (
    <OpsCrud
      id="param-commands"
      caption="Comandos de parámetros"
      listPath="/paramCommandController/list"
      deletePath="/paramCommandController/delete"
      nameKey="commandName"
      noun="comando"
      searchLabel="Buscar comando"
      newLabel="Nuevo comando"
      emptyTitle="Aún no hay comandos de parámetros"
      columns={[col('commandName', 'Nombre', true), col('typeStr', 'Tipo'), col('company', 'Empresa'), col('account', 'Creado por'), col('createTimeStr', 'Creado'), col('commandRemark', 'Nota')]}
    />
  )
}

export function ParamPanel() {
  return (
    <Tabs
      label="Tareas de parámetros"
      tabs={[
        { id: 'tasks', label: 'Tareas', panel: <Tasks /> },
        { id: 'commands', label: 'Comandos', panel: <Commands /> },
        { id: 'report', label: 'Informe', panel: <TaskReport kind="param" /> },
      ]}
    />
  )
}

