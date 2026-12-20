import type { FunctionDeclaration } from 'luaparse'
import { parse, bounds } from '../recipes/merge.ts'
import type { Exercise } from './advanced.ts'
import type { Result } from './rain.ts'

// Compare syntax, ignoring offsets, whitespace and comments. The learner checks the behavior.
function syntax(body: FunctionDeclaration['body']) {
  return JSON.stringify(body, (key, value) => (key === 'range' || key === 'isLocal' ? undefined : value))
}

export function exercise(
  source: string,
  lesson: Pick<Exercise, 'fn' | 'initial' | 'code'>,
  replaceEdited = false,
): Result {
  try {
    const root = parse(source)
    if (!lesson.fn) return { ready: true }
    const matches = root.body.filter((node): node is FunctionDeclaration => {
      if (node.type !== 'FunctionDeclaration' || !node.identifier) return false
      const [from, to] = bounds(node.identifier)
      return source.slice(from, to) === lesson.fn
    })
    if (matches.length !== 1) return { ready: false, error: lesson.fn + ' 함수를 파일에 한 번만 정의하세요.' }
    const body = matches[0].body
    if (!body.length) {
      // The learner may have already removed the placeholder. Keep comments intact.
      const end = bounds(matches[0])[1] - 3
      const indent = source.slice(source.lastIndexOf('\n', end - 1) + 1, end)
      const insert =
        lesson.code && (/^\s*$/.test(indent) ? '' : '\n') + '  ' + lesson.code.replaceAll('\n', '\n  ') + '\n'
      return {
        ready: false,
        tip: lesson.fn + ' 함수 안에 규칙을 작성하세요.',
        edit: insert ? { from: end, to: end, insert } : undefined,
      }
    }
    if (!replaceEdited && syntax(body) !== syntax(parse(lesson.initial!).body)) return { ready: true }
    // Scene coordinates are copied as "x, y", without the Lua return keyword.
    const first = body[0]
    const start = lesson.fn === 'start' && first.type === 'ReturnStatement' ? first.arguments[0] : first
    const from = bounds(start)[0],
      to = bounds(body.at(-1)!)[1]
    if (source.slice(from, to).includes('--'))
      return { ready: false, tip: lesson.fn + ' 안의 주석을 유지하려면 규칙을 직접 편집하세요.' }
    const edit = { from, to, insert: (lesson.code ?? '').replaceAll('\n', '\n  ') }
    return { ready: false, edit, tip: lesson.fn + ' 함수 안의 기본 코드를 바꾸세요.' }
  } catch (e) {
    return { ready: false, error: 'Lua 문법을 확인하세요. ' + String(e) }
  }
}
