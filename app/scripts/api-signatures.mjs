// Extract public signatures, parameter types and defaults without executing the input Lua.
// Source: https://github.com/love2d-community/love-api/tree/447486c14b7af6ffb610c47d9b800703b4e628f4
// Run from app/ with the path to that checkout as the first argument.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import lua from 'luaparse'
import assert from 'node:assert/strict'

const folder = process.argv[2]
function table(node) {
  if (node.type === 'StringLiteral') return node.raw.slice(1, -1)
  if (node.type !== 'TableConstructorExpression') return
  if (!node.fields.length || node.fields[0]?.type === 'TableValue')
    return node.fields.map((field) => table(field.value))
  return Object.fromEntries(
    node.fields.filter((f) => f.key).map((field) => [field.key.name, table(field.value)]),
  )
}
function read(path) {
  const root = lua.parse(readFileSync(join(folder, path), 'utf8'))
  return table(root.body.at(-1).arguments[0])
}
const api = read('love_api.lua')
assert.equal(api.version, '11.5')
const lines = []
const parameters = []
const parents = {}
function addType(t) {
  parents[t.name] = t.supertypes ?? []
  add(t.name + ':', t.functions)
}
function add(prefix, fns) {
  for (const fn of fns ?? []) {
    const variants = new Map()
    for (const v of fn.variants ?? []) {
      // love.audio.setOrientation groups each vector's three coordinates in one name.
      const args = (v.arguments ?? []).flatMap((a) => a.name.split(/,\s*/).map((name) => ({ ...a, name })))
      const result = (v.returns ?? []).map((a) => a.type).join(', ')
      const signature = '(' + args.map((a) => a.name).join(', ') + ')' + (result ? ' → ' + result : '')
      const fields = variants.get(signature) ?? []
      args.forEach((a, i) => {
        const type = a.type || 'any'
        if (!fields[i]) fields[i] = a.default == null ? [type] : [type, a.default.replaceAll("\\'", "'")]
        else if (!fields[i][0].split(' / ').includes(type)) fields[i][0] += ' / ' + type
      })
      variants.set(signature, fields)
    }
    const key = prefix + fn.name
    lines.push(key + ' ' + [...variants.keys()].join(' | '))
    if ([...variants.values()].some((args) => args.length))
      parameters.push('  ' + JSON.stringify(key) + ': ' + JSON.stringify([...variants.values()]) + ',')
  }
}
add('love.', api.functions)
add('love.', api.callbacks)
api.types.forEach(addType)
for (const mod of readdirSync(join(folder, 'modules')).sort()) {
  const root = join('modules', mod)
  const files = readdirSync(join(folder, root))
  const module = read(
    join(
      root,
      files.find((f) => f.endsWith('.lua')),
    ),
  )
  add('love.' + module.name + '.', module.functions)
  if (files.includes('types'))
    for (const name of readdirSync(join(folder, root, 'types')).sort()) {
      if (!name.endsWith('.lua')) continue
      const type = read(join(root, 'types', name))
      addType(type)
    }
}
const header = '// Generated with scripts/api-signatures.mjs from love2d-community/love-api 447486c (11.5).'
const output = [
  header,
  'export const callbackNames = ' +
    JSON.stringify(
      api.callbacks.map((fn) => 'love.' + fn.name),
      null,
      2,
    ),
  'export const parents: Record<string, string[]> = ' + JSON.stringify(parents, null, 2),
  'export const signatures = \u0060' + lines.join('\n') + '\u0060',
  'export const parameters: Record<string, [type: string, fallback?: string][][]> = {',
  ...parameters,
  '}',
  '',
]
writeFileSync('src/editor/love-signatures.ts', output.join('\n'))
