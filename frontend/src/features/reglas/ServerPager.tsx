import { Button } from '../../shared/ui'

interface Props {
  page: number
  pageSize: number
  total: number
  onPage: (p: number) => void
}

/** Paginación en servidor: anterior/siguiente con «Página n de m». No se muestra si todo cabe en una página. */
export function ServerPager({ page, pageSize, total, onPage }: Props) {
  const pages = Math.max(1, Math.ceil(total / pageSize))
  if (pages <= 1) return null
  return (
    <nav aria-label="Paginación" className="flex items-center justify-between gap-2 text-sm">
      <Button variant="ghost" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        Anterior
      </Button>
      <span>
        Página {page} de {pages} · {total} en total
      </span>
      <Button variant="ghost" disabled={page >= pages} onClick={() => onPage(page + 1)}>
        Siguiente
      </Button>
    </nav>
  )
}
