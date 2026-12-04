// Genera catalog.generated.ts desde docs/analisis/13-location-alarmas-tiempo-real.md (secciones 9.4 y 9.5).
// Determinista: `node generate.mjs` (desde esta carpeta). No edites el .generated.ts a mano.
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const doc = readFileSync(resolve(here, '../../../../../../docs/analisis/13-location-alarmas-tiempo-real.md'), 'utf8').split('\n')
const s94 = doc.findIndex((l) => l.startsWith('### 9.4'))
const s95 = doc.findIndex((l) => l.startsWith('### 9.5'))
const s10 = doc.findIndex((l) => l.startsWith('## 10.'))
if (s94 < 0 || s95 < 0 || s10 < 0) throw new Error('Secciones del doc 13 no encontradas')

const classes = {}
const rows = []
let cls = null
const isEn = (t) => /\[EN\]\s*$/.test(t)
const clean = (t) => t.replace(/\s*\[EN\]\s*$/, '').trim()
for (const line of doc.slice(s94, s95)) {
  const h = line.match(/^#### `([^`]+)` — (.*?) \((\d+)\)\s*$/)
  if (h) {
    cls = h[1]
    classes[cls] = clean(h[2])
    continue
  }
  const m = line.match(/^\| (\d+)(?:-(\d+))? \| (\d+|-) \| (.*) \|\s*$/)
  if (m && cls) {
    const text = m[4].trim()
    // Rango "618-619 | 668": inicios consecutivos con fines consecutivos (fin = primer fin + desplazamiento).
    const a = Number(m[1])
    const b = m[2] ? Number(m[2]) : a
    for (let i = 0; a + i <= b; i++) rows.push([a + i, m[3] === '-' ? 0 : Number(m[3]) + i, cls, clean(text), isEn(text) ? 1 : 0])
  }
}

const internal = []
const info = []
let mode = ''
for (const line of doc.slice(s95, s10)) {
  if (line.startsWith('| código')) mode = 'code'
  else if (line.startsWith('| info |')) mode = 'info'
  else if (!line.startsWith('|')) continue
  const m = line.match(/^\| (\d+) \| (.*?) \|(?: (.*) \|)?\s*$/)
  if (!m) continue
  if (mode === 'code') internal.push([Number(m[1]), (m[3] ?? '').trim()])
  else if (mode === 'info') info.push([Number(m[1]), m[2].trim()])
}

const q = (s) => JSON.stringify(s)
const out = `// GENERADO por catalog/generate.mjs desde docs/analisis/13 (9.4 y 9.5). No editar a mano.
// Fila: [inicio, fin (0 = sin fin), clase, texto, 1 si el texto solo existe en inglés]

export type CatalogRow = readonly [start: number, end: number, cls: string, text: string, en: 0 | 1]

export const CLASS_LABELS: Record<string, string> = {
${Object.entries(classes).map(([k, v]) => `  ${q(k)}: ${q(v)},`).join('\n')}
}

export const CATALOG_ROWS: readonly CatalogRow[] = [
${rows.map((r) => `  [${r[0]}, ${r[1]}, ${q(r[2])}, ${q(r[3])}, ${r[4]}],`).join('\n')}
]

/** Códigos que solo existen en el parseo del cliente (descripción en inglés del código original). */
export const INTERNAL_CODES: ReadonlyArray<readonly [code: number, englishText: string]> = [
${internal.map((r) => `  [${r[0]}, ${q(r[1])}],`).join('\n')}
]

/** Notificaciones tipo 113 por \`info\`. */
export const NOTIFY_INFO_TEXT: Record<number, string> = {
${info.map((r) => `  ${r[0]}: ${q(clean(r[1]))},`).join('\n')}
}
`
writeFileSync(resolve(here, 'catalog.generated.ts'), out)
console.log(`clases=${Object.keys(classes).length} filas=${rows.length} internos=${internal.length} info=${info.length}`)
