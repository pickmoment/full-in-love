import { exercises } from './course.ts'
import { dialText, display, type Lesson } from './lesson.ts'

type Point = [number, number]
export function observation(l: Lesson, a: number, b: number, baseline: Point) {
  const value = display(l.value(a, b))
  const before = display(l.value(...baseline))
  if (value !== before) {
    return {
      changed: true,
      text: Number(value) > Number(before) ? '기준보다 커졌어요.' : '기준보다 작아졌어요.',
    }
  }
  const same = a === baseline[0] && b === baseline[1]
  if (same) return { changed: false, text: '탐구 질문에 맞춰 조건을 바꾸고 기준과 다른 결과를 찾아보세요.' }
  const prefix = '조건이 달라도 결과가 같네요.'
  for (const i of [0, 1]) {
    const d = l.dials[i]
    for (let n = d[1]; n <= d[2]; n++) {
      if (display(i ? l.value(a, n) : l.value(n, b)) !== value)
        return { changed: false, text: prefix + ' ' + dialText(d, n) + '일 때는 어떨까요?' }
    }
  }
  return { changed: false, text: prefix + ' 두 조건을 모두 바꿔 보세요.' }
}

// Prefer comparisons with one variable held constant. Some models have plateaus,
// so distinguish the actual values students can see, not floating point noise.
export function cases(l: Lesson) {
  const [a, b] = l.predict
  const rows = new Map<string, Point>()
  function add(x: number, y: number) {
    const key = display(l.value(x, y))
    if (!rows.has(key)) rows.set(key, [x, y])
  }
  add(a, b)
  const [[, x, X], [, y, Y]] = l.dials
  for (let i = x; i <= X && rows.size < 3; i++) add(i, b)
  for (let j = y; j <= Y && rows.size < 3; j++) add(a, j)
  for (let i = x; i <= X && rows.size < 3; i++) for (let j = y; j <= Y && rows.size < 3; j++) add(i, j)
  return Array.from(rows, ([shown, point]) => ({
    point,
    shown,
    value: l.value(...point),
    formula: l.formula(...point),
    label: point.map((n, i) => dialText(l.dials[i], n)).join(' · '),
  }))
}

export const names = { predict: '예측 문제', order: '순서 찾기', repair: '오류 수정', match: '짝 맞추기' }

export function hasGrid(l: Lesson) {
  return l.dials.every((d) => d[2] - d[1] < 6 && typeof d[4] !== 'function')
}

export function reviewProblem(l: Lesson, count: number) {
  const extra = exercises(l).filter((p) => l.problems.every((q) => p[0] !== q[0]))
  return [l.problems[1], ...extra][count]
}
