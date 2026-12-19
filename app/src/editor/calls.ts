import type { EditorState } from '@codemirror/state'
import { syntaxTree } from '@codemirror/language'
import { api } from './api.ts'
import { parameters } from './love-signatures.ts'
import { resolveSymbol } from './symbols.ts'

const lua: Record<string, string[]> = {
  print: ['...'],
  require: ['module'],
  tostring: ['value'],
  tonumber: ['value, base'],
  type: ['value'],
  pairs: ['table'],
  ipairs: ['table'],
  assert: ['value, message'],
  'math.ceil': ['x'],
  'math.floor': ['x'],
  'math.abs': ['x'],
  'math.sqrt': ['x'],
  'math.sin': ['angle'],
  'math.cos': ['angle'],
  'math.max': ['x, ...'],
  'math.min': ['x, ...'],
  'math.random': ['', 'max', 'min, max'],
  'string.format': ['format, ...'],
  'table.insert': ['table, value', 'table, position, value'],
  'table.remove': ['table, position'],
}

export type Call = {
  open: number
  name: string
  api?: string
  args: string[]
  index: number
  active: number
  type?: string
  fallback?: string
  variant: number
  count: number
}

// Mask Lua strings and comments without changing offsets. The editor's tokenizer
// works on incomplete programs, including long bracket strings and unfinished calls.
function context(state: EditorState, pos: number) {
  const start = Math.max(0, pos - 8192)
  const end = Math.min(state.doc.length, pos + 2048)
  const tree = syntaxTree(state)
  if (/comment/i.test(tree.resolveInner(pos, -1).name)) return
  const text = state.sliceDoc(start, end)
  const cursor = pos - start
  if (!cursor || text.lastIndexOf('(', cursor - 1) < 0) return
  let masked = '',
    last = 0
  tree.iterate({
    from: start,
    to: end,
    enter(node) {
      if (!/comment|string/i.test(node.name)) return
      const from = Math.max(0, node.from - start),
        to = Math.min(text.length, node.to - start)
      if (to <= from) return
      const placeholder = /string/i.test(node.name) ? '"' : ''
      masked += text.slice(last, from) + placeholder.padEnd(to - from)
      last = to
    },
  })
  masked += text.slice(last)
  const stack: { open: number; commas: number[] }[] = []
  for (const m of masked.slice(0, cursor).matchAll(/[()[\]{},]/g)) {
    if (m[0] === ',') stack.at(-1)?.commas.push(m.index)
    else if ('([{'.includes(m[0])) stack.push({ open: m.index, commas: [] })
    else stack.pop()
  }
  for (const frame of stack.reverse()) {
    const { open, commas } = frame
    if (masked[open] !== '(') continue
    const before = masked.slice(0, open)
    const match = before.match(/\b([a-zA-Z_]\w*(?:[.:]\w+)*)\s*$/)
    if (!match || /^(if|while|and|or|not|return|then|until|elseif)$/.test(match[1])) continue
    if (match[1] === 'function' || /\bfunction\s+$/.test(before.slice(0, match.index))) return
    const index = commas.length
    // When revisiting earlier arguments, consider the rest of this call for overloads.
    let depth = 0,
      stop = cursor
    for (let i = open + 1; i < masked.length; i++) {
      const c = masked[i]
      if ('([{'.includes(c)) depth++
      else if (')]}'.includes(c)) {
        if (depth === 0) {
          stop = i
          break
        }
        depth--
      } else if (c === ',' && depth === 0 && i >= cursor) commas.push(i)
    }
    if (stop === cursor) commas.length = index
    const values = [...commas, stop].map((to, i) => masked.slice((commas[i - 1] ?? open) + 1, to).trim())
    return { open: start + open, name: match[1], index, values, before }
  }
}

function declared(before: string, name: string) {
  const definitions = /(?:\bfunction\s+([\w.:]+)|\b([\w.:]+)\s*=\s*function)\s*\(([\w.,\s]*)\)/g
  let args
  for (const m of before.matchAll(definitions)) if ((m[1] ?? m[2]) === name) args = m[3].trim()
  return args
}

function literal(value: string) {
  if (value.startsWith('"')) return 'string'
  if (value.startsWith('{')) return 'table'
  if (/^[+-]?(?:\d|\.\d)/.test(value)) return 'number'
  if (/^(true|false)$/.test(value)) return 'boolean'
}

export function callAt(
  state: EditorState,
  pos = state.selection.main.head,
  override?: Pick<Call, 'open' | 'name' | 'variant'>,
): Call | undefined {
  const ctx = context(state, pos)
  if (!ctx) return
  const { open, name, index, values } = ctx
  const local = declared(ctx.before, name)
  const key = local == null ? resolveSymbol(state, open, name) : undefined
  const entry = key && Object.hasOwn(api, key) ? api[key] : undefined
  if (entry?.module) return
  const variants =
    local != null
      ? [local]
      : entry
        ? (entry.signatures?.map((s) => s.slice(1, s.indexOf(')'))) ?? [entry.args])
        : Object.hasOwn(lua, name)
          ? lua[name]
          : undefined
  if (!variants?.length) return
  const options = variants.map((s) => (s ? s.split(/\s*,\s*/) : []))
  const meta = key && entry ? parameters[key] : undefined
  let best = -Infinity,
    chosen = 0
  const length = values.length === 1 && !values[0] ? 0 : values.length
  for (const [n, args] of options.entries()) {
    const rest = args.indexOf('...')
    if (rest < 0 && length > args.length) continue
    let score = args.length ? 0 : 1
    for (const [i, value] of values.entries()) {
      const type = meta?.[n]?.[i]?.[0]
      const actual = literal(value)
      if (type && actual) {
        if (type.split(' / ').includes(actual)) score += 2
        else if (['number', 'string', 'boolean', 'table'].includes(type)) score -= 2
      }
    }
    if (score > best) {
      best = score
      chosen = n
    }
  }
  if (override?.open === open && override.name === name) chosen = override.variant % variants.length
  const args = options[chosen]
  const rest = args.indexOf('...')
  const active = index >= args.length && rest >= 0 ? rest : index
  const [type, fallback] = meta?.[chosen]?.[active] ?? []
  return {
    open,
    name,
    api: entry ? key : undefined,
    args,
    index,
    active,
    type,
    fallback,
    variant: chosen,
    count: variants.length,
  }
}
