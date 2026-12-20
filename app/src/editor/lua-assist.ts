import { snippet, type Completion } from '@codemirror/autocomplete'
import { syntaxTree } from '@codemirror/language'
import type { EditorState } from '@codemirror/state'
import { hoverTooltip } from '@codemirror/view'
import { luaReference } from './lua-reference.ts'
import { api } from './api.ts'
import { resolveSymbol } from './symbols.ts'

const blocks: Record<string, string> = {
  if: 'if #{1:condition} then\n\t#{0}\nend',
  'if else': 'if #{1:condition} then\n\t#{2}\nelse\n\t#{0}\nend',
  'if keyboard': 'if love.keyboard.isDown("#{1:right}") then\n\t#{0}\nend',
  elseif: 'elseif #{1:condition} then\n\t#{0}',
  else: 'else\n\t#{0}',
  for: 'for #{1:i} = #{2:1}, #{3:10} do\n\t#{0}\nend',
  'for ipairs': 'for #{1:i}, #{2:item} in ipairs(#{3:items}) do\n\t#{0}\nend',
  'for pairs': 'for #{1:key}, #{2:value} in pairs(#{3:player}) do\n\t#{0}\nend',
  'for reverse': 'for #{1:i} = ##{2:items}, 1, -1 do\n\t#{0}\nend',
  while: 'while #{1:condition} do\n\t#{0}\nend',
  repeat: 'repeat\n\t#{1}\nuntil #{2:condition}',
  then: 'then\n\t#{0}\nend',
  do: 'do\n\t#{0}\nend',
  local: 'local #{1:score} = #{2:0}',
  'local function': 'local function #{1:move}(#{2:dt})\n\t#{0}\nend',
  'local table': 'local #{1:player} = {#{2:x = 0, y = 0}}',
  function: 'function #{1:move}(#{2:dt})\n\t#{0}\nend',
}
const descriptions: Record<string, string> = {
  'if else': '두 갈래 조건문',
  'if keyboard': '키를 누르는 동안',
  'for ipairs': '목록을 순서대로',
  'for pairs': '키와 값 순회',
  'for reverse': '뒤에서부터 반복',
  'local function': '지역 함수',
  'local table': '테이블 선언',
}
const statements = new Set([
  'local',
  'if',
  'for',
  'while',
  'repeat',
  'return',
  'break',
  'elseif',
  'else',
  'end',
  'until',
])
const keys = [...Object.keys(luaReference).filter((k) => /^\w/.test(k)), ...Object.keys(descriptions)]
const labels = new Map(
  keys.map((label) => [
    label,
    label === 'local function' ? 'function' : label === 'local table' ? '{}' : label.split(' ')[0],
  ]),
)

function card(key: string, syntax?: string, title?: string) {
  const topic = luaReference[key]
  const dom = document.createElement('div')
  dom.className = 'luaHint'
  const header = document.createElement('strong')
  header.textContent = title ?? topic.title
  const code = document.createElement('code')
  code.textContent = syntax ?? topic.syntax
  const text = document.createElement('div')
  text.textContent = topic.text
  dom.append(header, code, text)
  if (syntax && syntax.includes('…') && !['then', 'else', 'do'].includes(key)) {
    const hint = document.createElement('small')
    hint.textContent = 'Tab 다음 칸 · Shift+Tab 이전 칸'
    dom.append(hint)
  }
  return dom
}

export function luaOptions(
  state: EditorState,
  from: number,
  pos: number,
  typed: string,
  explicit: boolean,
): Completion[] {
  if (!explicit && typed.length < 2) return []
  if (typed && !/^[A-Za-z_]\w*(?:\.\w*)?$/.test(typed)) return []
  const line = state.doc.lineAt(pos)
  const before = state.sliceDoc(line.from, from)
  const after = state.sliceDoc(pos, line.to)
  const statement = /^\s*$|(?:\b(?:then|else|do|repeat)|;)\s+$/.test(before)
  const local = /\blocal\s+$/.test(before)
  const next = line.number < state.doc.lines ? state.doc.line(line.number + 1).text : ''
  const indent = line.text.match(/^\s*/)![0]
  const hasEnd = next.startsWith(indent) && /^end\s*(?:--.*)?$/.test(next.slice(indent.length))
  const expected =
    /^\s*(if|elseif)\s+/.test(before) && !/\bthen\b/.test(before)
      ? 'then'
      : /^\s*(for|while)\s+/.test(before) && !/\bdo\b/.test(before)
        ? 'do'
        : undefined
  const options: Completion[] = []
  for (const [label, key] of labels) {
    if (!label.startsWith(typed) || (local && label !== 'function')) continue
    if (!statement && statements.has(label.split(' ')[0])) continue
    if (statement && ['and', 'or', 'in', 'then'].includes(label)) continue
    if (!statement && ['do', 'then'].includes(label) && label !== expected) continue
    if (label.includes(' ') && after.trim()) continue
    const topic = luaReference[key]
    let template = after.trim() ? '' : blocks[label]
    if (!explicit && !template && typed === label) continue
    if (label === 'function' && !statement && !local && template)
      template = 'function(#{1:value})\n\t#{0}\nend'
    if (template && (hasEnd || (label === 'then' && /^\s*elseif\b/.test(before))))
      template = template.replace(/\nend$/, '')
    if (template && label === 'repeat' && next.startsWith(indent + 'until ')) template = 'repeat\n\t#{0}'
    const title = descriptions[label] ?? topic.title
    const preview = template
      ?.replace(/#\{\d+(?::([^}]*))?\}/g, (_, value) => value || '…')
      .replace(/\t/g, '  ')
    options.push({
      label,
      detail: title,
      boost: label === expected ? 30 : label.includes(' ') ? 4 : template ? 15 : 6,
      type: template ? 'snippet' : topic.variants ? 'function' : label === 'math.pi' ? 'constant' : 'keyword',
      info: () => card(key, preview, title),
      ...(template ? { apply: snippet(template) } : {}),
    })
  }
  return options
}

export function topicAt(state: EditorState, pos: number, side = 0) {
  const line = state.doc.lineAt(pos)
  const pattern = /[a-zA-Z_]\w*(?:[.:][a-zA-Z_]\w*)*|\.{2,3}|==|~=|<=|>=|[+\-*/%^#=<>:{}\[\]]/g
  let candidate
  for (const m of line.text.matchAll(pattern)) {
    const from = line.from + m.index,
      to = from + m[0].length
    if (from > pos) break
    if (to < pos || (side > 0 && to === pos) || (side < 0 && from === pos)) continue
    if (/string|comment/i.test(syntaxTree(state).resolveInner(from, 1).name)) continue
    const token = m[0]
    const key = /^[{}]$/.test(token) ? '{}' : /^[\[\]]$/.test(token) ? '[]' : token
    const resolved = luaReference[key] ? key : resolveSymbol(state, from, key)
    if (resolved && (luaReference[resolved] || Object.hasOwn(api, resolved))) {
      const result = { from, to, key: resolved }
      if (/\w/.test(token)) return result
      candidate = result
    }
  }
  return candidate
}

export const luaHover = hoverTooltip(
  (view, pos, side) => {
    const match = topicAt(view.state, pos, side)
    if (!match || !luaReference[match.key]) return null
    return { pos: match.from, end: match.to, above: true, create: () => ({ dom: card(match.key) }) }
  },
  { hoverTime: 420 },
)
