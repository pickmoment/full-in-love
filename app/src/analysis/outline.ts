import lua, {
  type Chunk,
  type Expression,
  type FunctionDeclaration,
  type Node,
  type Statement,
} from 'luaparse'
import { callbackNames } from '../editor/love-signatures.ts'

export type OutlineKind =
  'callback' | 'function' | 'module' | 'variable' | 'table' | 'field' | 'branch' | 'loop' | 'block'
export type OutlineItem = {
  kind: OutlineKind
  label: string
  line: number
  endLine: number
  column: number
  endColumn: number
  targetColumn?: number
  children: OutlineItem[]
}
const callbacks = new Set(callbackNames)
const compact = (text: string) => text.replace(/\s+/g, ' ').trim()
function item(kind: OutlineKind, label: string, node: Node, children: OutlineItem[] = []): OutlineItem {
  const { start, end } = node.loc!
  return {
    kind,
    label,
    line: start.line,
    endLine: end.line,
    column: start.column,
    endColumn: end.column,
    children,
  }
}

// The existing analysis worker already has the parsed chunk and source ranges.
export function outlineOf(root: Chunk, source: string) {
  function text(node: Node) {
    const [from, to] = (node as Node & { range: [number, number] }).range
    return compact(source.slice(from, Math.min(to, from + 120))) + (to - from > 120 ? '…' : '')
  }
  function fn(name: string, value: FunctionDeclaration, origin: Node = value) {
    const args = value.parameters.map(text).join(', ')
    const node = item(
      callbacks.has(name) ? 'callback' : 'function',
      name + '(' + args + ')',
      origin,
      body(value.body),
    )
    const identifier = value.identifier?.loc?.start
    if (identifier?.line === node.line) node.targetColumn = identifier.column
    return node
  }
  function declaration(name: string, init: Expression | undefined, origin: Node, field = false): OutlineItem {
    if (init?.type === 'FunctionDeclaration') return fn(name, init, origin)
    if (init?.type === 'TableConstructorExpression') {
      const members: OutlineItem[] = []
      for (const entry of init.fields) {
        if (entry.type === 'TableValue') continue
        const key = entry.type === 'TableKeyString' ? entry.key.name : '[' + text(entry.key) + ']'
        members.push(declaration(key, entry.value, entry, true))
      }
      return item('table', name, origin, members)
    }
    if (
      (init?.type === 'CallExpression' || init?.type === 'StringCallExpression') &&
      init.base.type === 'Identifier' &&
      init.base.name === 'require'
    ) {
      const arg = init.type === 'CallExpression' ? init.arguments[0] : init.argument
      return item('module', name + (arg ? ' ← ' + text(arg) : ''), origin)
    }
    return item(field ? 'field' : 'variable', name, origin)
  }
  function body(statements: Statement[], top = false): OutlineItem[] {
    const items: OutlineItem[] = []
    const seen = new Set<string>()
    for (const node of statements) {
      switch (node.type) {
        case 'FunctionDeclaration':
          if (node.identifier) items.push(fn(text(node.identifier), node))
          break
        case 'LocalStatement':
        case 'AssignmentStatement':
          node.variables.forEach((variable, i) => {
            const name = text(variable),
              value = node.init[i]
            // Ordinary position/score updates inside the game loop aren't definitions.
            if (
              node.type === 'AssignmentStatement' &&
              value?.type !== 'FunctionDeclaration' &&
              (!top || seen.has(name))
            )
              return
            seen.add(name)
            const entry = declaration(name, value, node.variables.length === 1 ? node : variable)
            if (value && node.variables.length > 1 && (entry.kind === 'table' || entry.kind === 'function')) {
              entry.endLine = value.loc!.end.line
              entry.endColumn = value.loc!.end.column
            }
            items.push(entry)
          })
          break
        case 'IfStatement': {
          const [first, ...rest] = node.clauses
          if (first.type !== 'IfClause') break
          const branches = body(first.body)
          for (const clause of rest) {
            branches.push(
              item(
                'branch',
                clause.type === 'ElseClause' ? 'else' : 'elseif ' + text(clause.condition),
                clause,
                body(clause.body),
              ),
            )
          }
          items.push(item('branch', 'if ' + text(first.condition), node, branches))
          break
        }
        case 'ForGenericStatement':
          items.push(
            item(
              'loop',
              'for ' + node.variables.map(text).join(', ') + ' in ' + node.iterators.map(text).join(', '),
              node,
              body(node.body),
            ),
          )
          break
        case 'ForNumericStatement':
          items.push(
            item(
              'loop',
              'for ' +
                node.variable.name +
                ' = ' +
                [text(node.start), text(node.end), ...(node.step ? [text(node.step)] : [])].join(', '),
              node,
              body(node.body),
            ),
          )
          break
        case 'WhileStatement':
        case 'RepeatStatement':
          items.push(
            item(
              'loop',
              (node.type === 'WhileStatement' ? 'while ' : 'repeat … until ') + text(node.condition),
              node,
              body(node.body),
            ),
          )
          break
        case 'DoStatement':
          items.push(item('block', 'do', node, body(node.body)))
          break
        case 'ReturnStatement':
          for (const value of node.arguments) {
            if (value.type === 'TableConstructorExpression' || value.type === 'FunctionDeclaration')
              items.push(declaration('return', value, value))
          }
          break
        case 'CallStatement':
          if (node.expression.type === 'CallExpression') {
            for (const arg of node.expression.arguments) {
              if (arg.type === 'FunctionDeclaration')
                items.push(fn(text(node.expression.base) + ' · 익명 함수', arg))
            }
          }
          break
      }
    }
    return items
  }
  return body(root.body, true)
}

// During an unfinished edit only show declarations we can locate in the current
// buffer. Lexing skips comments and strings, including Lua's long brackets.
export function partialOutline(source: string): OutlineItem[] {
  const result: OutlineItem[] = []
  const lexer = lua.parse(source, { wait: true, luaVersion: '5.1', comments: false })
  let previous: lua.Token | undefined
  try {
    for (;;) {
      const token = lexer.lex()
      if (token.type === 1) break
      if (token.value === 'function' || token.value === 'local') {
        const tail = source.slice(token.range[1], token.range[1] + 180)
        const name =
          token.value === 'function'
            ? tail.match(/^[ \t]+([a-zA-Z_]\w*(?:[.:]\w+)*)/)?.[1]
            : tail.match(/^[ \t]+(?!function\b)([a-zA-Z_]\w*)/)?.[1]
        if (name) {
          const start = token.value === 'function' && previous?.value === 'local' ? previous : token
          result.push({
            kind: token.value === 'local' ? 'variable' : callbacks.has(name) ? 'callback' : 'function',
            label: name,
            line: start.line,
            endLine: start.line,
            column: start.range[0] - start.lineStart,
            endColumn: Number.MAX_SAFE_INTEGER,
            children: [],
          })
        }
      }
      previous = token
    }
  } catch {
    // The current string or comment may itself be incomplete.
  }
  return result
}

export function containingItem(
  items: OutlineItem[],
  line: number,
  column: number,
  functionsOnly = false,
): OutlineItem | undefined {
  for (const node of items) {
    if (line < node.line) break
    if (
      line > node.endLine ||
      (line === node.line && column - 1 < node.column) ||
      (line === node.endLine && column - 1 > node.endColumn)
    )
      continue
    return (
      containingItem(node.children, line, column, functionsOnly) ??
      (!functionsOnly || node.kind === 'function' || node.kind === 'callback' ? node : undefined)
    )
  }
}
