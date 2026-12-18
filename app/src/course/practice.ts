import type { FunctionDeclaration, Node, Statement } from 'luaparse'
import { parse, bounds, type CodeChange } from '../recipes/merge.ts'
import { lessons } from './lessons.ts'

type Practice = { ready: boolean; edit?: CodeChange; error?: string }

// Only suggest edits at unambiguous statements in the learner's own program.
// The runtime and the learner check the actual behavior together.
export function practice(source: string, index: number): Practice {
  let root: ReturnType<typeof parse>
  try {
    root = parse(source)
  } catch (error) {
    const line = (error as { line?: number }).line
    return {
      ready: false,
      error:
        (line ? line + '행 근처의 ' : '') +
        '괄호와 따옴표, end를 확인하세요. 마지막 수정은 실행 취소로 되돌릴 수 있어요.',
    }
  }
  const raw = (node: Node) => source.slice(...bounds(node))
  const name = (node: Node) => raw(node).replace(/\s/g, '')
  function unique<T>(items: T[]) {
    return items.length === 1 ? items[0] : undefined
  }
  function callbacks(key: string) {
    return root.body.filter(
      (n): n is FunctionDeclaration =>
        n.type === 'FunctionDeclaration' && !!n.identifier && name(n.identifier) === 'love.' + key,
    )
  }
  const draw = unique(callbacks('draw'))?.body ?? []
  const mouse = unique(callbacks('mousepressed'))
  const press = mouse?.body ?? []
  function calls(body: Statement[], key: string) {
    return body.filter((n) => n.type === 'CallStatement' && name(n.expression.base) === key)
  }
  const star = unique(calls(draw, 'sky.star'))
  const hits = press.filter(
    (n) =>
      n.type === 'IfStatement' &&
      n.clauses.some(
        (c) =>
          c.type === 'IfClause' &&
          c.condition.type === 'CallExpression' &&
          name(c.condition.base) === 'sky.hit',
      ),
  )
  const hit = unique(hits)
  const inside = hit?.type === 'IfStatement' ? hit.clauses[0].body : []
  const assignments = (body: Statement[], key: string) =>
    body.filter((n) => n.type === 'AssignmentStatement' && n.variables.some((v) => name(v) === key))
  const gain = unique(
    assignments(hit ? inside : press, 'score').filter((n) => /^score=score\+[123]$/.test(name(n))),
  )
  const code = lessons[index]?.code ?? ''
  function replace(node: Node, insert: string): CodeChange {
    const [from, to] = bounds(node)
    const indent = source.slice(source.lastIndexOf('\n', from - 1) + 1, from).match(/^\s*/)?.[0] ?? ''
    return { from, to, insert: insert.replaceAll('\n', '\n' + indent) }
  }
  function before(node?: Node) {
    if (!node) return
    const edit = replace(node, code + '\n')
    return { ...edit, to: edit.from }
  }
  function result(ready: boolean, edit?: CodeChange) {
    return { ready, edit: ready ? undefined : edit }
  }
  switch (index) {
    case 0:
      return result(!!star)
    case 1: {
      const x = unique(root.body.filter((n) => n.type === 'LocalStatement' && n.variables[0]?.name === 'x'))
      const value = x?.type === 'LocalStatement' && x.init[0]
      if (!value || value.type !== 'NumericLiteral') return result(false)
      return result(value.value > 160 && value.value <= 608, replace(value, code))
    }
    case 2: {
      const labels = calls(draw, 'sky.text')
      return result(
        labels.some(
          (n) =>
            n.type === 'CallStatement' &&
            n.expression.type === 'CallExpression' &&
            n.expression.arguments.some(
              (arg) =>
                arg.type === 'BinaryExpression' && arg.operator === '..' && name(arg.right) === 'score',
            ),
        ),
        !labels.length ? before(star) : undefined,
      )
    }
    case 3: {
      const end = source.trimEnd().length
      return result(
        !!gain,
        !callbacks('mousepressed').length ? { from: end, to: end, insert: '\n\n' + code } : undefined,
      )
    }
    case 4:
      return result(
        !!hit && !!gain,
        !hits.length && gain ? replace(gain, code.replace('score = score + 1', raw(gain))) : undefined,
      )
    case 5: {
      const moves = ['x', 'y'].map((key) => assignments(inside, key))
      const ready = moves.every((rows) =>
        rows.some(
          (n) =>
            n.type === 'AssignmentStatement' &&
            n.init.some((a) => a.type === 'CallExpression' && name(a.base) === 'math.random'),
        ),
      )
      if (!gain || moves.some((rows) => rows.length)) return result(ready)
      const edit = replace(gain, '\n' + code)
      return result(false, { ...edit, from: edit.to })
    }
    case 6:
    case 7: {
      const body = index === 6 ? draw : press
      const target = index === 6 ? star : hit
      const finish = body.find(
        (n) =>
          n.type === 'IfStatement' &&
          n.clauses.some((c) => c.type === 'IfClause' && /^score[>=]/.test(name(c.condition))),
      )
      const actions = finish?.type === 'IfStatement' ? finish.clauses[0].body : []
      const correct =
        index === 6
          ? calls(actions, 'sky.win').length > 0
          : assignments(actions, 'score').some((n) => name(n) === 'score=0')
      return result(
        !!target &&
          !!finish &&
          body.indexOf(finish) < body.indexOf(target) &&
          finish.type === 'IfStatement' &&
          finish.clauses[0].type === 'IfClause' &&
          name(finish.clauses[0].condition) === 'score>=5' &&
          correct &&
          actions.at(-1)?.type === 'ReturnStatement',
        finish ? undefined : before(target),
      )
    }
    case 8:
      return result(!!hit && !!gain && /^score=score\+[23]$/.test(name(gain)))
    default:
      return result(false)
  }
}
