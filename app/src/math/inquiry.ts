import { exercises } from './course.ts'
import { dialText, display, type Lesson, type Problem } from './lesson.ts'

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
  if (same) return { changed: false, text: '원하는 조건을 시험하거나 가와 나의 기록을 비교하세요.' }
  return { changed: false, text: '조건이 달라도 결과는 같아요. 어떤 관계가 유지됐나요?' }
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

export function reviewProblem(l: Lesson, count: number): Problem {
  if (l.id === 'lcm' && count === 0)
    return [
      '시내버스와 마을버스는 각각 12분과 18분마다 출발해요. 지금 함께 떠났다면 다음 동시 출발은 몇 분 뒤일까요?',
      36,
      '두 노선의 시간표가 처음 겹치는 때를 구해요.',
      '두 간격을 곱하면 공통 인수 6을 두 번 세요. 12×18÷6=36분 뒤에 다시 함께 출발해요.',
    ]
  const extra = exercises(l).filter((p) => l.problems.every((q) => p[0] !== q[0]))
  const bank = [l.problems[1], ...extra]
  return bank[count % bank.length]
}
