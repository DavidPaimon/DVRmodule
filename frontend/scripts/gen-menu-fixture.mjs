import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const src = resolve(here, '../../docs/analisis/00-menu-servidor.txt')
const out = resolve(here, '../src/features/navigation/__fixtures__/menu.json')

const roots = []
const stack = []
for (const line of readFileSync(src, 'utf8').split('\n')) {
  const m = /^( *)- (.*)$/.exec(line)
  if (!m) continue
  const depth = m[1].length / 2
  const [name, lang, url, privi] = m[2].split(' | ').map((s) => s.trim())
  const node = { name }
  if (lang) node.lang = lang
  if (url) node.url = url
  const p = /^privi=(\d+)$/.exec(privi ?? '')
  if (p) node.privi = Number(p[1])
  stack.length = depth
  const parent = stack[depth - 1]
  if (parent) (parent.subPrivi ??= []).push(node)
  else roots.push(node)
  stack[depth] = node
}
writeFileSync(out, JSON.stringify(roots, null, 1) + '\n')
console.log(`menu: ${roots.length} raíces escritas en ${out}`)
