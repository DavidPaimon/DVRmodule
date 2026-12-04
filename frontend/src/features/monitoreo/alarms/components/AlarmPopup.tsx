import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { Button } from '../../../../shared/ui/Button'
import { IconButton } from '../../../../shared/ui/IconButton'
import { useLocationContext } from '../../location/slots'
import { usePopups } from '../feedStore'
import { formatDateTime } from '../time'

/** Aviso flotante de alarma nueva (solo los tipos que el usuario configuró para popup). No bloquea el mapa. */
export function AlarmPopup() {
  const { items, index, go, close } = usePopups()
  const { allVehicles, select } = useLocationContext()
  const cur = items[index]
  if (!cur) return null
  const vehicle = allVehicles.find((v) => v.devIdnos.includes(cur.devIdno))
  return (
    <div role="alert" className="fixed inset-x-2 bottom-2 z-40 flex flex-col gap-2 rounded border border-line bg-surface p-3 shadow-pop sm:inset-x-auto sm:bottom-4 sm:right-4 sm:w-96">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold">Alarma nueva: {cur.plate}</p>
          <p className="break-words text-sm">{cur.text}</p>
          <p className="text-xs text-muted">
            {formatDateTime(cur.time)}
            {cur.address ? ` · ${cur.address}` : ''}
          </p>
        </div>
        <IconButton label="Cerrar avisos" onClick={close} icon={<X className="h-5 w-5" />} />
      </div>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <IconButton label="Alarma anterior" disabled={index === 0} onClick={() => go(index - 1)} icon={<ChevronLeft className="h-5 w-5" />} />
          <span className="text-sm">
            {index + 1} de {items.length}
          </span>
          <IconButton label="Alarma siguiente" disabled={index >= items.length - 1} onClick={() => go(index + 1)} icon={<ChevronRight className="h-5 w-5" />} />
        </div>
        {vehicle && (
          <Button variant="secondary" onClick={() => select(vehicle.id)}>
            Ver en el mapa
          </Button>
        )}
      </div>
    </div>
  )
}
