// Genera el fixture del menú real y el diccionario estático de etiquetas en español.
// Fuentes (solo lectura): .analysis/api/navpages.json, lang_es.js, lang_en.js y label-overrides.json.
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const analysis = resolve(here, '../../.analysis')
const nav = JSON.parse(readFileSync(resolve(analysis, 'api/navpages.json'), 'utf8'))
const overrides = JSON.parse(readFileSync(resolve(here, 'label-overrides.json'), 'utf8'))

const loadLang = (file) => {
  const dict = {}
  const re = /this\.(\w+)\s*=\s*"((?:[^"\\]|\\.)*)"\s*;/g
  for (const m of readFileSync(resolve(analysis, file), 'utf8').matchAll(re)) dict[m[1]] = m[2].replace(/\\(["\\])/g, "$1")
  return dict
}
const es = loadLang('lang_es.js')
const en = loadLang('lang_en.js')

// Retoques mecánicos de la traducción automática de CMSV6.
const polish = (t) => t?.replace(/\bcontrolador(es)?\b/gi, (m) => (m.endsWith('es') ? 'conductores' : 'conductor')).replace(/\s*\bRPT\b/gi, '').replace(/\s+/g, ' ')

const children = (n) => n.subPrivi ?? n.listSubPrivi ?? []
const labels = {}
const unresolved = []
const clean = (n) => {
  const out = { name: n.name }
  if (n.lang) out.lang = n.lang
  if (n.url) out.url = n.url
  if (n.privi != null) out.privi = n.privi
  if (n.id != null) out.id = n.id
  const kids = children(n)
  if (kids.length) out.subPrivi = kids.map(clean)
  const key = n.lang || n.name
  const text = overrides[n.name] ?? polish(es[key] ?? en[key])
  if (!text) unresolved.push(n.name)
  else labels[key] = text.trim()
  return out
}
const roots = nav.map(clean)
if (unresolved.length) throw new Error(`Sin etiqueta: ${unresolved.join(', ')}`)

writeFileSync(resolve(here, '../src/features/navigation/__fixtures__/menu.json'), JSON.stringify(roots, null, 1) + '\n')
const body = Object.keys(labels)
  .sort()
  .map((k) => `  ${JSON.stringify(k)}: ${JSON.stringify(labels[k])},`)
  .join('\n')
writeFileSync(
  resolve(here, '../src/features/navigation/labels.dict.ts'),
  `// Generado por scripts/gen-menu-fixture.mjs; no editar a mano (usar scripts/label-overrides.json).\nexport const LABELS: Record<string, string> = {\n${body}\n}\n`,
)
console.log(`menu: ${roots.length} raíces, ${Object.keys(labels).length} etiquetas`)
