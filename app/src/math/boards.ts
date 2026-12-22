import { dialText, type Lesson } from './lesson.ts'
import type { Unit } from './course.ts'

const routes = [
  [
    ['times', 'minus', 'absolute'],
    ['lcm', 'collect', 'sector'],
    ['pyramid', 'cylinder', 'cone'],
  ],
  [
    ['monomial', 'polynomial', 'distribute'],
    ['eliminate', 'substitute', 'intercept'],
    ['sumCases', 'productCases', 'trapezoid'],
  ],
  [
    ['difference', 'radicalProduct', 'radicalSum'],
    ['width', 'translate', 'axisOfSymmetry'],
    ['box', 'compareBox', 'paired'],
  ],
  [
    ['polySum', 'polyProduct', 'dividePoly'],
    ['vieta', 'absIneq', 'quadIneq'],
    ['matrixOrder', 'matrixAdd', 'matrixSize'],
  ],
  [
    ['expEq', 'logRule', 'logEq'],
    ['geoSum', 'sigma', 'induction'],
    ['polyDiff', 'stationary', 'extrema'],
  ],
  [
    ['repPerm', 'repComb', 'samePerm'],
    ['partial', 'expDiff', 'chain'],
    ['vector', 'sphereEq', 'parts'],
  ],
]
const names = [
  ['수직선 징검다리', '약속의 시계', '입체 블록 공방'],
  ['다항식 계단', '교점 신호소', '경우의 수 창고'],
  ['근호 징검다리', '포물선 관측소', '자료의 균형'],
  ['다항식 탑', '방정식 신호소', '행렬 발전소'],
  ['로그 계단', '수열 관측소', '미분 발전소'],
  ['배열의 탑', '변화율 신호소', '공간 연구소'],
]
export const gameNames = {
  order: '크기 순서',
  target: '목표 찾기',
  sum: '두 수의 합',
  gap: '두 수의 차',
  median: '중앙값',
  interval: '구간 찾기',
}
export type Mode = keyof typeof gameNames
const modes: Mode[][] = [
  ['order', 'target', 'sum'],
  ['interval', 'gap', 'order'],
  ['gap', 'target', 'median'],
  ['order', 'interval', 'sum'],
  ['median', 'target', 'gap'],
  ['interval', 'median', 'sum'],
]
export function missions(units: Unit[], school: string, grade: number) {
  const row = (school === '중' ? 0 : 3) + grade - 1
  const topics = units.flatMap((u) => u.lessons)
  return routes[row].map((ids, i) => ({
    name: names[row][i],
    mode: modes[row][i],
    levels: ids.map((id) => topics.find((l) => l.id === id)!),
  }))
}
export function board(l: Lesson) {
  const [[, x, X], [, y, Y]] = l.dials
  const unique = new Map<number, [number, number]>()
  for (let a = x; a <= X; a++)
    for (let b = y; b <= Y; b++) {
      const n = l.value(a, b)
      if (Number.isInteger(n)) unique.set(n, [a, b])
    }
  const entries = Array.from(unique, ([v, p]) => ({
    v,
    label: p.map((n, i) => dialText(l.dials[i], n)).join(' · '),
  })).sort((p, q) => p.v - q.v)
  return Array.from({ length: 5 }, (_, i) => entries[Math.round(((entries.length - 1) * i) / 4)])
}
