import { Button, Dialog } from '../../shared/ui'

export function HelpDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onClose={onClose} title="Ayuda" footer={<Button onClick={onClose}>Cerrar</Button>}>
      <ul className="flex list-disc flex-col gap-2 pl-5 text-sm">
        <li>Usa el buscador de la cabecera para ir directo a una función.</li>
        <li>Avisos: el número indica los avisos sin leer; se actualizan solos cada pocos minutos.</li>
        <li>Centro de descargas: aquí aparecen los reportes exportados cuando están listos.</li>
        <li>Si la sesión vence se te pedirá entrar de nuevo. Cerrar sesión aquí no afecta a otros clientes de la cuenta.</li>
      </ul>
    </Dialog>
  )
}
