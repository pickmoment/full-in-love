import type { Statement, FunctionDeclaration, Node } from 'luaparse'
import { bounds, parse } from '../recipes/merge.ts'
import { basics } from './basics.ts'
import type { Result } from './rain.ts'

const unique = <T>(nodes: T[]) => (nodes.length === 1 ? nodes[0] : undefined)
const compact = (s: string) => s.replace(/\s+/g, '')
const same = (node: Node, expected: Node) => {
  // A snippet parsed in isolation has different positions and local-variable bindings.
  const syntax = (value: Node) =>
    JSON.stringify(value, (key, v) => {
      if (key === 'range' || key === 'isLocal') return undefined
      if (key === 'raw' && typeof v === 'string') {
        if (/^[0-9]/.test(v)) return undefined
        if (/^['"]/.test(v)) return v.slice(1, -1)
      }
      return v
    })
  return syntax(node) === syntax(expected)
}

// Edits are local to a single statement or callback, preserving the learner's other changes.
export function basicsPractice(source: string, index: number): Result & { shadowedX?: boolean } {
  let root
  try {
    root = parse(source)
  } catch (error) {
    const line = (error as { line?: number }).line
    return {
      ready: false,
      error:
        (line ? line + '행 근처의 ' : '') + '따옴표, 괄호와 end를 확인하세요. 실행 취소로 되돌릴 수 있어요.',
    }
  }
  const raw = (node: Node) => source.slice(...bounds(node))
  const top = root.body
  const functions = (name: string) =>
    top.filter(
      (node): node is FunctionDeclaration =>
        node.type === 'FunctionDeclaration' && !!node.identifier && compact(raw(node.identifier)) === name,
    )
  const body = (name: string) => unique(functions(name))?.body ?? []
  const draw = body('love.draw')
  const load = body('love.load')
  const update = body('love.update')
  const mouse = unique(functions('love.mousepressed'))
  const press = mouse?.body ?? []
  const calls = (nodes: Statement[], name: string) =>
    nodes.filter((n) => n.type === 'CallStatement' && compact(raw(n.expression.base)) === name)
  const variable = (name: string) =>
    unique(
      top.filter(
        (n) => n.type === 'LocalStatement' && n.variables.length === 1 && n.variables[0].name === name,
      ),
    )
  const assigns = (nodes: Statement[], name: string) =>
    nodes.filter((n) => n.type === 'AssignmentStatement' && n.variables.some((v) => raw(v) === name))
  const conditions = (nodes: Statement[], name: string) =>
    nodes.filter(
      (n) =>
        n.type === 'IfStatement' &&
        n.clauses[0].type === 'IfClause' &&
        compact(raw(n.clauses[0].condition)).startsWith(name),
    )
  const done = { ready: true }
  const blocked = {
    ready: false,
    tip: '바꿀 위치를 한 곳으로 정하기 어려워요. 힌트의 예시와 내 코드를 비교해 보세요.',
  }
  const code = basics[index]?.code ?? ''
  if (index === 0) return unique(calls(draw, 'space.draw')) ? done : blocked
  if (!code) return blocked
  const invalid = { ready: false, tip: '이번 단계의 숫자와 명령 순서를 힌트의 예시와 비교해 보세요.' }
  const replace = (node: Node, insert: string): Result => {
    const [from, to] = bounds(node)
    if (raw(node).includes('--')) return blocked
    return { ready: false, edit: { from, to, insert } }
  }
  if (index === 1) {
    const decl = variable('name')
    const name = decl?.type === 'LocalStatement' && decl.init[0]
    if (!name || name.type !== 'StringLiteral') return blocked
    const value = raw(name).slice(1, -1).trim()
    return value === '별호' ? replace(name, code) : value ? done : invalid
  }
  const expected = parse(code).body
  function add(anchor: Statement | undefined, nested = false, before = false): Result {
    if (!anchor) return blocked
    const [start, end] = bounds(anchor)
    const from = before ? start : end
    const indent = nested ? '  ' : ''
    const lines = code.replaceAll('\n', '\n' + indent)
    const insert = before ? lines + '\n' + indent : '\n' + indent + lines
    return { ready: false, edit: { from, to: from, insert } }
  }
  function check(nodes: Statement[], anchor: Statement | undefined, nested = false, before = false): Result {
    if (!anchor) return blocked
    if (!nodes.length) return add(anchor, nested, before)
    if (nodes.length !== 1 || !same(nodes[0], expected[0])) return invalid
    if (bounds(nodes[0])[0] < bounds(anchor)[0] !== before)
      return {
        ready: false,
        tip: before
          ? '새 조건을 기존 조건 앞으로 옮겨 보세요.'
          : '새 코드를 과제에서 안내한 줄 다음으로 옮겨 보세요.',
      }
    return done
  }
  if ((index === 8 || index === 11) && mouse) {
    const x = mouse.parameters.find((p) => p.type === 'Identifier' && p.name === 'x')
    if (x) {
      const warning = {
        ready: false,
        shadowedX: true,
        error:
          'love.mousepressed의 매개변수 x는 클릭 위치예요. 우주선 위치를 가리지 않도록 매개변수 이름을 mx로 바꾼 뒤 다시 실행하세요.',
      }
      // Only the lesson's launch and replay statements are known to use the ship's
      // position. A custom handler may intentionally read the pointer coordinate.
      const launch = press.at(-1)
      if (
        !launch ||
        !same(launch, parse(basics[5].code!).body[0]) ||
        (press.length !== 1 && !(index === 11 && press.length === 2 && same(press[0], expected[0]))) ||
        mouse.parameters.some((p) => p.type === 'Identifier' && p.name === 'mx')
      )
        return warning
      const [from, to] = bounds(mouse)
      const [start, end] = bounds(x)
      const pivot = bounds(launch)[0]
      const reset = index === 11 && press.length === 1 ? add(launch, true, true).edit!.insert : ''
      const insert =
        source.slice(from, start) + 'mx' + source.slice(end, pivot) + reset + source.slice(pivot, to)
      return { ...warning, snippet: insert, edit: { from, to, insert } }
    }
    if (
      index === 11 &&
      press.some((n) => n.type === 'LocalStatement' && n.variables.some((v) => v.name === 'x'))
    )
      return {
        ready: false,
        error:
          'love.mousepressed 안에서 local x를 새로 만들면 우주선 위치를 바꿀 수 없어요. 파일 위쪽의 x를 사용하세요.',
      }
  }
  switch (index) {
    case 2:
      return check(assigns(top, 'x'), variable('x'))
    case 3: {
      const boost = functions('boost')
      const speed = assigns(top, 'speed')
      if (!boost.length && !speed.length) return add(variable('speed'))
      return boost.length === 1 &&
        speed.length === 1 &&
        same(boost[0], expected[0]) &&
        same(speed[0], expected[1])
        ? done
        : invalid
    }
    case 4: {
      const loop = top.filter((n) => n.type === 'ForNumericStatement')
      const speed = assigns(top, 'speed')
      const call = unique(speed)
      if (loop.length)
        return loop.length === 1 && same(loop[0], expected[0]) && !speed.length ? done : invalid
      return call && same(call, parse(basics[3].code!).body[1]) ? replace(call, code) : blocked
    }
    case 5:
      return check(conditions(top, 'speed'), variable('flying'))
    case 6:
      return check(functions('love.update'), unique(functions('love.load')))
    case 7:
      return check(conditions(update, 'x'), unique(conditions(update, 'flying')), true)
    case 8: {
      const launch = conditions(top, 'speed')
      if (functions('love.mousepressed').length)
        return !launch.length && press.length === 1 && same(press[0], parse(basics[5].code!).body[0])
          ? done
          : invalid
      return launch.length === 1 && same(launch[0], parse(basics[5].code!).body[0])
        ? replace(launch[0], code)
        : blocked
    }
    case 9: {
      const colors = calls(load, 'love.graphics.setBackgroundColor')
      const setup = unique(calls(load, 'space.setup'))
      if (!setup) return blocked
      if (!colors.length) return add(setup, true)
      const call = unique(colors)
      if (call?.type !== 'CallStatement' || call.expression.type !== 'CallExpression') return invalid
      if (load.indexOf(call) < load.indexOf(setup))
        return { ready: false, tip: '배경색을 정하는 줄을 space.setup() 뒤로 옮겨 보세요.' }
      const values = call.expression.arguments
      return values.length === 3 &&
        values.every((v) => v.type === 'NumericLiteral' && v.value >= 0 && v.value <= 1)
        ? done
        : invalid
    }
    case 10:
      return check(calls(draw, 'love.graphics.print'), unique(calls(draw, 'space.draw')), true)
    case 11:
      return check(conditions(press, 'x'), unique(conditions(press, 'speed')), true, true)
    default:
      return blocked
  }
}
