// Genera el catálogo declarativo de parámetros JT/T 808 y 905 desde docs/analisis/14 (sección 9). Determinista.
// Uso: node scripts/gen-param-catalog.mjs  ->  src/features/monitoreo/video/params/catalog.generated.ts
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const dir = join(root, 'docs', 'analisis')
const src = readFileSync(join(dir, readdirSync(dir).find((f) => f.startsWith('14-'))), 'utf8').split('\n')
const out = join(root, 'frontend', 'src', 'features', 'monitoreo', 'video', 'params', 'catalog.generated.ts')

const KEY_RE = /^P?\d+(\.P\d+)?$/
// Catálogos de select documentados en `init*` (valor enviado = el de corchetes del doc).
const OPTIONS = {
  licensePlateType: [['Azul', 1], ['Amarilla', 2], ['Negra', 3], ['Blanca', 4], ['Verde', 5], ['Amarillo verde', 6], ['Amarillo agrícola', 8], ['Amarillo agrícola (2)', 91], ['Verde agrícola', 92], ['Amarillo verde (2)', 93], ['Verde gradual', 94], ['Otro', 9]],
  enableEettings: [['Respuesta automática', 0], ['ACC encendido: automática; apagado: manual', 1]],
}

function section(startRe, endRe) {
  const a = src.findIndex((l) => startRe.test(l))
  const b = src.findIndex((l, i) => i > a && endRe.test(l))
  return src.slice(a + 1, b < 0 ? undefined : b)
}

function parse(lines) {
  const tabs = []
  const seen = new Set()
  let tab = null
  let group = null
  let stop = false
  for (const line of lines) {
    let m
    if (/^#### Tabla de claves/.test(line)) stop = true
    if ((m = line.match(/^#### Pestaña (\d+): (.+?)(?: \(`\w+`\))?\s*$/))) {
      stop = false
      tab = { index: Number(m[1]), title: m[2].trim(), groups: [] }
      tabs.push(tab)
      group = null
      continue
    }
    if (stop || !tab) continue
    if ((m = line.match(/^\*\*Grupo: (.+?)\*\*(?: \(`(\w+)`\))?/))) {
      group = { id: m[2] || `g${tab.groups.length}`, title: m[1].trim(), fields: [] }
      tab.groups.push(group)
      continue
    }
    if (!group || !line.startsWith('|') || /^\|[-| ]+\|$/.test(line) || /^\| Campo/.test(line)) continue
    const c = line.split('|').slice(1, -1).map((s) => s.trim())
    if (c.length < 6) continue
    const [label, idRaw, kind, max, note, keyRaw] = c
    const id = idRaw.replace(/`/g, '')
    const key = keyRaw.replace(/`/g, '')
    if (!KEY_RE.test(key) || !['input', 'select', 'textArea'].includes(kind)) continue
    if (/^Personalizar/i.test(label) || seen.has(key)) continue // variantes «personalizar» y claves repetidas: ver huecos
    seen.add(key)
    const f = { id, label: label.replace(/\s+/g, ' '), key, kind: kind === 'textArea' ? 'textarea' : kind }
    if (/^\d+$/.test(max)) f.maxLength = Number(max)
    const r = note.match(/\((-?\d+)\s*~\s*(\d+)\)/)
    if (r) { f.min = Number(r[1]); f.max = Number(r[2]) }
    const hint = note.replace(/\((-?\d+)\s*~\s*(\d+)\)/, '').replace(/^[—\s]+$/, '').trim()
    if (hint) f.hint = hint
    if (OPTIONS[id]) { f.kind = 'select'; f.options = OPTIONS[id].map(([l, v]) => ({ label: l, value: v })) }
    group.fields.push(f)
  }
  return tabs
    .map((t) => ({ ...t, groups: t.groups.filter((g) => g.fields.length) }))
    .filter((t) => t.groups.length)
}

const p808 = parse(section(/^### 9\.5 /, /^### 9\.6 /))
const p905 = parse(section(/^### 9\.6 /, /^## 10\. /))
const count = (t) => t.reduce((n, x) => n + x.groups.reduce((m, g) => m + g.fields.length, 0), 0)
const body = `// GENERADO por scripts/gen-param-catalog.mjs desde docs/analisis/14 (9.5 y 9.6). No editar a mano: node scripts/gen-param-catalog.mjs.
import type { ParamTab } from './types'

export const PARAMS_808: ParamTab[] = ${JSON.stringify(p808, null, 2)}

export const PARAMS_905: ParamTab[] = ${JSON.stringify(p905, null, 2)}
`
writeFileSync(out, body)
console.log(`808: ${p808.length} pestañas, ${count(p808)} campos · 905: ${p905.length} pestañas, ${count(p905)} campos`)
