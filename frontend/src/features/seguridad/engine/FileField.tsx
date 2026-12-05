import { X } from 'lucide-react'
import { useId, useState } from 'react'
import { checkFile, type UploadRule } from '../upload'

interface Props {
  label: string
  rule: UploadRule
  files: File[]
  onChange: (files: File[]) => void
  required?: boolean
}

/** Selector de archivos con las reglas reales del CMS (tipo, tamaño y cantidad), lista y quitar. */
export function FileField({ label, rule, files, onChange, required }: Props) {
  const id = useId()
  const [error, setError] = useState<string>()
  const pick = (list: FileList | null) => {
    if (!list) return
    const next = [...files]
    let problem: string | undefined
    for (const f of Array.from(list)) {
      if (next.length >= rule.maxFiles) {
        problem = `Máximo ${rule.maxFiles} ${rule.maxFiles === 1 ? 'archivo' : 'archivos'}.`
        break
      }
      problem = checkFile(f, rule)
      if (problem) break
      if (next.some((n) => n.name === f.name && n.size === f.size)) {
        problem = `«${f.name}» ya está en la lista.`
        break
      }
      next.push(f)
    }
    setError(problem)
    onChange(next)
  }
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
        {required ? ' (obligatorio)' : ''}
      </label>
      <input id={id} type="file" multiple={rule.maxFiles > 1} accept={rule.extensions.map((x) => `.${x}`).join(',')} className="min-h-touch text-base" onChange={(e) => (pick(e.target.files), (e.target.value = ''))} />
      <p className="text-sm text-muted">
        {rule.extensions.join(', ')}; hasta {Math.round(rule.maxKb / 1024)} MB cada uno, máximo {rule.maxFiles}.
      </p>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      {files.length > 0 && (
        <ul aria-label="Archivos elegidos" className="flex flex-col divide-y divide-line text-sm">
          {files.map((f) => (
            <li key={`${f.name}-${f.size}`} className="flex items-center justify-between gap-2">
              <span className="min-w-0 break-words">{f.name}</span>
              <button type="button" aria-label={`Quitar ${f.name}`} className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded hover:bg-subtle" onClick={() => onChange(files.filter((x) => x !== f))}>
                <X aria-hidden className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
