import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Circle, MapPin, Minus, Pencil, Plus, RectangleHorizontal, Route, Shapes, Trash2, Undo2 } from 'lucide-react'
import { Button, DataTable, Dialog, ErrorState, IconButton, Input, Skeleton, toast, type Column } from '../../shared/ui'
import { cn } from '../../shared/lib/cn'
import { normalize } from '../../shared/lib/normalize'
import { errorText, UserError } from './api'
import { deleteMarker, findMarker, saveMarker } from './geo/api'
import { applyClick, clear, initialDraw, moveVertex, selectTool, setPointCoords, setRadius, undo, type DrawState } from './geo/draw'
import { validateShape, validLat, validLon } from './geo/geometry'
import { SHAPE_LABEL, type Marker, type ShapeKind } from './geo/types'
import { MARKERS_KEY, useMarkers } from './geo/useMarkers'
import { SchemaForm } from './form/SchemaForm'
import { choice, opts, txt } from './form/builders'
import type { Field } from './form/schema'

const MapEditor = lazy(() => import('./map/MapEditor'))

const PLACE_TYPES = opts(['12', 'Otro'], ['2', 'Pueblo'], ['3', 'Fábrica'], ['4', 'Obra en construcción'], ['5', 'Almacén'], ['6', 'Muelle'], ['7', 'Parque logístico'], ['8', 'Peaje'], ['9', 'Punto de seguimiento'], ['10', 'Área de trabajo'], ['11', 'Inspección regional'], ['13', 'Campo de consumidor'], ['14', 'Sección peligrosa'])
const SHARE = opts(['0', 'No compartir'], ['1', 'Con mi grupo'], ['2', 'Con toda la organización'])
const SHARE_LABEL: Record<number, string> = { 0: 'No', 1: 'Grupo', 2: 'Organización' }

const FIELDS: Field[] = [
  txt('name', 'Nombre', 40, { req: true }),
  txt('color', 'Color (6 dígitos hexadecimales)', 6, { req: true, def: 'FF0000', format: 'hex' }),
  choice('placeType', 'Tipo de lugar', PLACE_TYPES, '12'),
  choice('share', 'Compartir', SHARE, '0'),
  txt('remark', 'Descripción', 200, { multiline: true }),
]

const TOOLS: Array<{ kind: ShapeKind; icon: typeof MapPin; hint: string }> = [
  { kind: 'point', icon: MapPin, hint: 'Toca el mapa para colocar el punto.' },
  { kind: 'circle', icon: Circle, hint: 'Toca el centro y luego un punto del borde.' },
  { kind: 'rectangle', icon: RectangleHorizontal, hint: 'Toca dos esquinas opuestas.' },
  { kind: 'polygon', icon: Shapes, hint: 'Toca cada vértice en orden; arrástralos para ajustar.' },
  { kind: 'route', icon: Route, hint: 'Toca los puntos de la ruta en orden; arrástralos para ajustar.' },
]

/** Cuadro numérico que acepta texto parcial («-», «12.») sin perder lo que se escribe. */
function NumberBox({ label, value, onValid, valid }: { label: string; value: number; onValid: (n: number) => void; valid: (n: number) => boolean }) {
  const [text, setText] = useState(String(value))
  useEffect(() => {
    setText((t) => (Number(t) === value ? t : String(value)))
  }, [value])
  const n = Number(text)
  const bad = text.trim() === '' || !Number.isFinite(n) || !valid(n)
  return (
    <Input
      label={label}
      inputMode="decimal"
      value={text}
      error={bad ? 'Valor fuera de rango.' : undefined}
      onChange={(e) => {
        setText(e.target.value)
        const v = Number(e.target.value)
        if (e.target.value.trim() !== '' && Number.isFinite(v) && valid(v)) onValid(v)
      }}
    />
  )
}

function Editor({ marker, others, onDone }: { marker?: Marker; others: Marker[]; onDone: () => void }) {
  const qc = useQueryClient()
  const [draw, setDraw] = useState<DrawState>(() => initialDraw(marker?.shape ?? null))
  const [color, setColor] = useState(marker?.color ?? 'FF0000')
  const context = useMemo(() => others.filter((m) => m.id !== marker?.id && m.shape).slice(0, 200).map((m) => m.shape!), [others, marker])
  const hint = TOOLS.find((t) => t.kind === draw.tool)?.hint
  const shape = draw.shape

  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold">{marker ? `Editar «${marker.name}»` : 'Nueva geocerca'}</h2>
      <div className="grid gap-4 lg:grid-cols-[1fr_22rem]">
        <div className="flex min-w-0 flex-col gap-2">
          <div role="toolbar" aria-label="Herramientas de dibujo" className="flex flex-wrap gap-1">
            {TOOLS.map(({ kind, icon: Icon }) => (
              <button
                key={kind}
                type="button"
                aria-pressed={draw.tool === kind}
                onClick={() => setDraw((s) => selectTool(s, kind))}
                className={cn('inline-flex min-h-touch items-center gap-2 rounded border px-3 text-sm', draw.tool === kind ? 'border-accent text-fg' : 'border-line text-muted hover:text-fg')}
              >
                <Icon aria-hidden className="h-4 w-4" />
                {SHAPE_LABEL[kind]}
              </button>
            ))}
            <Button variant="ghost" onClick={() => setDraw(undo)} disabled={!shape && !draw.anchor}>
              <Undo2 aria-hidden className="h-4 w-4" />
              Deshacer
            </Button>
            <Button variant="ghost" onClick={() => setDraw(clear)} disabled={!shape && !draw.anchor}>
              <Minus aria-hidden className="h-4 w-4" />
              Borrar forma
            </Button>
          </div>
          <p className="text-sm text-muted">{hint}</p>
          <Suspense fallback={<Skeleton className="h-[55vh] w-full" />}>
            <MapEditor
              shape={shape}
              anchor={draw.anchor}
              context={context}
              color={color}
              onClick={(p) => setDraw((s) => applyClick(s, p))}
              onMoveVertex={(i, p) => setDraw((s) => moveVertex(s, i, p))}
            />
          </Suspense>
        </div>
        <SchemaForm
          fields={FIELDS}
          initial={{
            name: marker?.name ?? '',
            color: marker?.color ?? 'FF0000',
            placeType: String(marker?.placeType ?? 12),
            share: String(marker?.share ?? 0),
            remark: marker?.remark ?? '',
          }}
          submitLabel={marker ? 'Guardar cambios' : 'Guardar geocerca'}
          cancelLabel="Volver a la lista"
          onCancel={onDone}
          onValuesChange={(v) => /^[0-9a-fA-F]{6}$/.test(String(v.color)) && setColor(String(v.color))}
          onSubmit={async (v) => {
            const name = String(v.name).trim()
            if (name.toUpperCase() === 'TODOS') throw new UserError('El nombre «TODOS» está reservado.')
            const bad = validateShape(shape)
            if (bad) throw new UserError(bad)
            if (!shape) return
            await saveMarker({ name, color: String(v.color), placeType: Number(v.placeType), share: Number(v.share), remark: String(v.remark) }, shape, marker?.id, marker?.mapType)
            await qc.invalidateQueries({ queryKey: MARKERS_KEY })
            toast.success(marker ? `Geocerca «${name}» actualizada.` : `Geocerca «${name}» creada.`)
            onDone()
          }}
        >
          {shape?.kind === 'point' && (
            <div className="grid grid-cols-2 gap-3">
              <NumberBox label="Latitud" value={shape.pos[0]} valid={validLat} onValid={(n) => setDraw((s) => setPointCoords(s, [n, shape.pos[1]]))} />
              <NumberBox label="Longitud" value={shape.pos[1]} valid={validLon} onValid={(n) => setDraw((s) => setPointCoords(s, [shape.pos[0], n]))} />
            </div>
          )}
          {shape?.kind === 'circle' && (
            <NumberBox label="Radio (m)" value={shape.radius} valid={(n) => n > 0 && n <= 999999} onValid={(n) => setDraw((s) => setRadius(s, Math.round(n)))} />
          )}
        </SchemaForm>
      </div>
    </div>
  )
}

function EditorLoader({ marker, others, onDone }: { marker?: Marker; others: Marker[]; onDone: () => void }) {
  const q = useQuery({ queryKey: [...MARKERS_KEY, 'one', marker?.id], queryFn: () => findMarker(marker?.id ?? ''), enabled: !!marker })
  if (marker && q.isLoading) return <Skeleton className="h-72 w-full" />
  if (marker && q.isError) return <ErrorState message={errorText(q.error, 'No se pudo cargar la geocerca.')} onRetry={() => void q.refetch()} />
  return <Editor marker={marker ? { ...marker, ...q.data, id: marker.id } : undefined} others={others} onDone={onDone} />
}

const KIND_BY_TYPE: Record<number, string> = { 1: 'Punto', 2: 'Rectángulo', 3: 'Polígono', 4: 'Ruta', 10: 'Círculo' }

export function GeofencesTab() {
  const qc = useQueryClient()
  const q = useMarkers()
  const [editing, setEditing] = useState<Marker | 'new' | null>(null)
  const [text, setText] = useState('')
  const [del, setDel] = useState<Marker | null>(null)
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)

  const own = useMemo(() => (q.data ?? []).filter((m) => m.areaType !== 1), [q.data])
  const rows = useMemo(() => own.filter((m) => normalize(m.name).includes(normalize(text))), [own, text])

  if (editing) return <EditorLoader marker={editing === 'new' ? undefined : editing} others={own} onDone={() => setEditing(null)} />

  const confirm = async () => {
    if (!del || lock.current) return
    lock.current = true
    setBusy(true)
    try {
      await deleteMarker(del.id)
      toast.success(`Geocerca «${del.name}» borrada.`)
      setDel(null)
      await qc.invalidateQueries({ queryKey: MARKERS_KEY })
    } catch (e) {
      toast.error(errorText(e))
    } finally {
      lock.current = false
      setBusy(false)
    }
  }

  const columns: Column<Marker>[] = [
    { key: 'name', header: 'Nombre', primary: true, render: (m) => m.name, sortValue: (m) => m.name },
    { key: 'shape', header: 'Forma', render: (m) => KIND_BY_TYPE[m.markerType] ?? (m.shape ? SHAPE_LABEL[m.shape.kind] : '—') },
    { key: 'share', header: 'Compartida', render: (m) => SHARE_LABEL[m.share] ?? '—' },
    {
      key: 'actions',
      header: 'Acciones',
      render: (m) => (
        <div className="-my-2 flex">
          <IconButton label={`Editar ${m.name}`} icon={<Pencil className="h-5 w-5" />} onClick={() => setEditing(m)} />
          <IconButton label={`Borrar ${m.name}`} icon={<Trash2 className="h-5 w-5" />} onClick={() => setDel(m)} />
        </div>
      ),
    },
  ]

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <Input label="Buscar geocerca" value={text} onChange={(e) => setText(e.target.value)} className="md:w-80" />
        <Button onClick={() => setEditing('new')}>
          <Plus aria-hidden className="h-4 w-4" />
          Nueva geocerca
        </Button>
      </div>
      {q.isError ? (
        <ErrorState message={errorText(q.error, 'No se pudieron cargar las geocercas.')} onRetry={() => void q.refetch()} />
      ) : (
        <DataTable
          caption="Geocercas, zonas y marcadores"
          columns={columns}
          rows={rows}
          rowKey={(m) => m.id}
          pageSize={20}
          loading={q.isLoading}
          emptyTitle={text ? 'Ninguna geocerca coincide' : 'Aún no hay geocercas'}
          emptyDescription={text ? 'Prueba con otro nombre.' : 'Crea la primera con «Nueva geocerca» y úsala después en tus reglas.'}
        />
      )}
      <Dialog
        open={!!del}
        onClose={() => !busy && setDel(null)}
        title="Borrar geocerca"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDel(null)} disabled={busy}>
              Conservar geocerca
            </Button>
            <Button variant="danger" loading={busy} onClick={() => void confirm()}>
              Borrar geocerca
            </Button>
          </>
        }
      >
        <p className="text-sm">Vas a borrar la geocerca «{del?.name}». Las reglas que la usan dejarán de funcionar correctamente y no se puede restaurar.</p>
      </Dialog>
    </div>
  )
}
