// Genera src/features/seguridad/alarmNames.generated.ts a partir de .analysis (lang_es.js, lang_en.js) y del
// catálogo del análisis 25 §10 (códigos y grupos). Determinista: misma entrada → misma salida.
// Uso: node scripts/gen-alarm-names.mjs <ruta .analysis> <ruta 25-safety-seguridad-activa.md>
import { readFileSync, writeFileSync } from 'node:fs'

const [analysis, doc] = process.argv.slice(2)
if (!analysis || !doc) throw new Error('Uso: node scripts/gen-alarm-names.mjs <.analysis> <análisis 25.md>')

const grab = (file) => {
  const out = {}
  for (const m of readFileSync(`${analysis}/${file}`, 'utf8').matchAll(/this\.alarm_name_(\d+) = (["'])(.*?)\2;/g)) out[m[1]] = m[3]
  return out
}
const es = grab('lang_es.js')
const en = grab('lang_en.js')

const text = readFileSync(doc, 'utf8')
const section = text.slice(text.indexOf('### Catálogo completo'), text.indexOf('## 11.'))
const groupOf = {}
for (const line of section.split('\n')) {
  const g = /^- \*\*([A-Za-z_]+)\*\*/.exec(line)
  if (!g) continue
  for (const m of line.matchAll(/(?:^|\| |: )(\d{1,4})=/g)) groupOf[m[1]] = g[1]
}

const codes = Object.keys(groupOf).sort((a, b) => Number(a) - Number(b))
const placeholder = (s) => !s || /^alarm_name_\d+/.test(s)
const rows = codes.map((c) => ({ code: Number(c), group: groupOf[c], es: placeholder(es[c]) ? null : es[c], en: en[c] ?? null }))
const body = rows.map((r) => `  [${r.code}, ${JSON.stringify(r.group)}, ${JSON.stringify(r.es)}, ${JSON.stringify(r.en)}],`).join('\n')
writeFileSync(
  new URL('../src/features/seguridad/alarmNames.generated.ts', import.meta.url),
  `// Generado por scripts/gen-alarm-names.mjs; no editar a mano.\n// [código, grupo del árbol del CMS, nombre es del CMS (null si es un marcador), nombre en del CMS]\nexport const GENERATED_ALARMS: ReadonlyArray<readonly [number, string, string | null, string | null]> = [\n${body}\n]\n`,
)
console.log(`${rows.length} códigos`)
