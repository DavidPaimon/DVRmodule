import { useId, useMemo, useState, type KeyboardEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search } from 'lucide-react'
import { cn } from '../../shared/lib/cn'
import { SECTION_META } from './menuMap'
import { searchLeaves } from './search'
import { useSections } from './useSections'

export function FunctionSearch({ autoFocus, onDone }: { autoFocus?: boolean; onDone?: () => void }) {
  const sections = useSections()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [index, setIndex] = useState(0)
  const listId = useId()
  const results = useMemo(() => searchLeaves(sections, query), [sections, query])
  const open = query.trim() !== ''
  const active = Math.min(index, Math.max(results.length - 1, 0))

  const go = (to: string) => {
    setQuery('')
    onDone?.()
    navigate(to)
  }

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setIndex(Math.min(active + 1, results.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setIndex(Math.max(active - 1, 0))
    } else if (e.key === 'Enter' && results[active]) {
      e.preventDefault()
      go(results[active].to)
    } else if (e.key === 'Escape' && open) {
      e.stopPropagation()
      setQuery('')
    }
  }

  return (
    <div className="relative w-full">
      <label htmlFor={`${listId}-input`} className="sr-only">
        Buscar función
      </label>
      <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
      <input
        id={`${listId}-input`}
        type="search"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && results[active] ? `${listId}-${active}` : undefined}
        autoComplete="off"
        autoFocus={autoFocus}
        placeholder="Buscar función…"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value)
          setIndex(0)
        }}
        onKeyDown={onKeyDown}
        className="min-h-touch w-full rounded border border-line bg-surface pl-9 pr-3 text-base"
      />
      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Resultados"
          className="absolute inset-x-0 top-full z-40 mt-1 max-h-[60vh] overflow-y-auto rounded-lg border border-line bg-surface py-1 shadow-pop"
        >
          {results.length === 0 ? (
            <li role="option" aria-selected="false" aria-disabled="true" className="px-3 py-3 text-sm text-muted">
              Sin resultados para «{query.trim()}»
            </li>
          ) : (
            results.map((r, i) => (
              <li
                key={`${r.section}/${r.name}`}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                onMouseEnter={() => setIndex(i)}
                onClick={() => go(r.to)}
                className={cn('flex min-h-touch cursor-pointer flex-col justify-center px-3 py-1.5', i === active && 'bg-subtle')}
              >
                <span className="text-sm">{r.label}</span>
                <span className="text-xs text-muted">{[SECTION_META[r.section].label, ...r.path].join(' › ')}</span>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  )
}
