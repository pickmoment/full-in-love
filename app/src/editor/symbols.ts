import type { EditorState } from '@codemirror/state'
import { syntaxTree } from '@codemirror/language'
import { parents } from './love-signatures.ts'
import { api } from './api.ts'

const methods = Object.keys(api).filter((key) => key.includes(':'))

// Resolve simple assignments even while the user is typing an incomplete call.
function assignment(state: EditorState, pos: number, name: string) {
  const from = Math.max(0, pos - 8192)
  const before = state.sliceDoc(from, pos)
  const expr = /(?:^|[;\n])[ \t]*(?:local\s+)?(\w+)\s*=(?!=)[ \t]*/g
  let value
  for (const match of before.matchAll(expr)) {
    if (match[1] !== name) continue
    const index = match.index + match[0].length
    const token = syntaxTree(state).resolveInner(from + index, -1).name
    if (!/comment|string/i.test(token)) value = { pos: from + index, text: before.slice(index) }
  }
  return value
}
export function resolveModule(state: EditorState, pos: number, name: string) {
  const dot = name.indexOf('.')
  if (dot < 1 || name.startsWith('love.')) return name
  const value = assignment(state, pos, name.slice(0, dot))
  const alias = value?.text.match(/^(love\.\w+)[ \t]*(?:--|;|\r?\n|$)/)?.[1]
  return alias && api[alias]?.module ? alias + name.slice(dot) : name
}
// Prefer methods from a directly assigned constructor, including inherited methods.
// When the receiver is unknown, keep all candidates with their owning type.
export function receiverMethods(state: EditorState, pos: number, receiver: string) {
  if (!/^\w+$/.test(receiver)) return methods
  const value = assignment(state, pos, receiver)
  if (!value) return methods
  const call = value.text.match(/^(?:assert\s*\(\s*)?((?:love\.)?\w+\.new\w+)\s*\(/)?.[1]
  if (!call) return methods
  const owner = api[resolveModule(state, value.pos, call)]?.signatures?.[0].match(/→ (\w+)/)?.[1]
  if (!owner || !Object.hasOwn(parents, owner)) return methods
  const types = new Set([owner, ...parents[owner]])
  return methods.filter((name) => types.has(name.split(':')[0]))
}

export function resolveSymbol(state: EditorState, pos: number, token: string) {
  const [receiver, method] = token.split(':')
  return method
    ? receiverMethods(state, pos, receiver).find((name) => name.endsWith(':' + method))
    : resolveModule(state, pos, token).replace(/\.$/, '')
}
