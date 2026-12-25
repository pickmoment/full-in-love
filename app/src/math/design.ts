import type { Point } from './comparisons.ts'
import type { Lesson, Problem } from './lesson.ts'

export const pilots = {
  lcm: '두 종으로 성문 열기',
  tangent: '혜성의 두 번째 항로',
  budget: '놀이공원 예산 설계',
  expectation: '보석 카드 설계',
} as const
export type Pilot = keyof typeof pilots
export function pilotFor(l: Lesson): Pilot | undefined {
  if (l.id === 'limit' && l.unit === '개') return 'budget'
  if (l.id === 'conditional') return 'expectation'
  if (l.id === 'lcm' || l.id === 'tangent' || l.id === 'expectation') return l.id
}

export type Check = { correct: boolean; reason: number }
export type Log = {
  solved?: number
  last?: Point
  failed?: boolean
  retries?: number
  voluntary?: number
  pause?: string
  gates?: Point[]
  immediate?: Check
  delayed?: Check
}
const validPoint = (p: unknown): p is Point =>
  Array.isArray(p) && p.length === 2 && p.every((n) => Number.isInteger(n) && Math.abs(n) <= 100)
export function readLog(c: Log) {
  const log: Log = {}
  if (c.solved && Number.isFinite(c.solved) && c.solved > 0) log.solved = c.solved
  if (validPoint(c.last)) log.last = c.last
  if (typeof c.failed === 'boolean') log.failed = c.failed
  for (const key of ['retries', 'voluntary'] as const)
    if (Number.isSafeInteger(c[key]) && c[key]! >= 0) log[key] = c[key]
  for (const key of ['immediate', 'delayed'] as const) {
    const check = c[key]
    if (check && typeof check.correct === 'boolean' && [0, 1, 2].includes(check.reason))
      log[key] = { correct: check.correct, reason: check.reason }
  }
  if (typeof c.pause === 'string') log.pause = c.pause.slice(0, 80)
  if (Array.isArray(c.gates))
    log.gates = c.gates
      .filter(validPoint)
      .filter(([a, b]) => a >= 2 && a <= 10 && b >= 3 && b <= 12 && bellTime(a, b) === 24)
      .slice(0, 2)
  return log
}
export function trial(log: Log, point: Point, success: boolean, now = Date.now()): Log {
  const changed = !!log.last && log.last.some((n, i) => n !== point[i])
  return {
    ...log,
    last: point,
    failed: !success,
    retries: (log.retries ?? 0) + Number(changed && log.failed === true),
    voluntary: (log.voluntary ?? 0) + Number(changed && !!log.solved),
    solved: log.solved ?? (success ? now : undefined),
  }
}
export function bellTime(a: number, b: number) {
  if (!Number.isSafeInteger(a) || !Number.isSafeInteger(b) || a <= 0 || b <= 0)
    throw Error('양의 정수 간격을 고르세요.')
  for (let t = a; t <= a * b; t += a) if (t % b === 0) return t
  throw Error('양의 정수 간격을 고르세요.')
}
export function gate(log: Log, a: number, b: number) {
  const gates = log.gates ?? []
  const added =
    bellTime(a, b) === 24 &&
    gates.length < 2 &&
    !gates.some(([x, y]) => (x === a && y === b) || (x === b && y === a))
  const next = added ? [...gates, [a, b] as Point] : gates
  return {
    ...trial(log, [a, b], added || (!!log.solved && bellTime(a, b) === 24)),
    gates: next,
    solved: log.solved ?? (next.length === 2 ? Date.now() : undefined),
  }
}

export function launch(m: number, k: number, c = 3) {
  return { point: 2 * m + k === 4 + c, slope: m === 4, target: 3 * m + k === 8 + c }
}

export function park(a: number, b: number) {
  const cost = 3 * a + 5 * b
  const time = 10 * a + 15 * b
  const stars = 4 * a + 7 * b
  return { cost, time, stars, success: a >= 1 && b >= 1 && cost <= 24 && time <= 75 && stars >= 32 }
}
export function deck(wins: number, payout: number) {
  const probability = wins / 20
  const mean = probability * payout
  return { probability, mean, success: probability >= 0.25 && probability <= 0.5 && wins * payout === 100 }
}

export function checkpoint(log: Log, now = Date.now()) {
  if (!log.solved) return
  if (!log.delayed && now - log.solved >= 7 * 86400000) return 'delayed'
  if (!log.immediate && !log.delayed && now - log.solved < 86400000) return 'immediate'
}
type Test = [problem: Problem, observation: string, unsupported: string]
export const checks: Record<Pilot, Record<'immediate' | 'delayed', Test>> = {
  lcm: {
    immediate: [
      [
        '두 등대가 10초와 15초마다 빛나요. 같은 순간에 빛난 뒤 몇 초 만에 다시 함께 빛날까요?',
        30,
        '',
        '두 주기의 공통 인수 5를 한 번만 세면 10×15÷5가 돼요.',
      ],
      '10초에는 첫 등대만 빛나요.',
      '두 주기를 더하면 돼요.',
    ],
    delayed: [
      [
        '두 공장 로봇이 14분과 21분마다 충전해요. 함께 충전하고 다시 처음으로 충전 시각이 겹치는 건 몇 분 뒤인가요?',
        42,
        '',
        '공통 인수 7을 중복해서 세지 않도록 두 주기의 곱을 7로 나눠요.',
      ],
      '21분에는 둘째 로봇만 충전해요.',
      '더 긴 주기만 보면 돼요.',
    ],
  },
  tangent: {
    immediate: [
      [
        '램프의 높이가 y=x²+5예요. x=−1에서 접하는 직선의 y절편은?',
        4,
        '',
        '접점 (−1,6)과 기울기 −2를 이용해 x=0의 높이를 구해요.',
      ],
      '접점은 (−1,6)이에요.',
      '곡선의 y절편을 쓰면 돼요.',
    ],
    delayed: [
      [
        'y=x²−2인 언덕의 x=3에서 전방으로 접선을 그어요. x=4에서 직선의 높이는?',
        13,
        '',
        '접점 (3,7)에서 가로로 1 가면 기울기 6만큼 높아져요.',
      ],
      'x=3에서 높이는 7이에요.',
      '도착점에서 곡선의 높이를 구해요.',
    ],
  },
  budget: {
    immediate: [
      [
        '체험비 7개를 먼저 내고, 남은 토큰으로 4개짜리 음료를 사요. 토큰이 총 30개라면 최대 몇 잔일까요?',
        5,
        '',
        '남은 23개를 가격으로 나눈 몫만큼 온전히 살 수 있어요.',
      ],
      '23개가 남아요.',
      '남은 돈과 관계없이 반올림해요.',
    ],
    delayed: [
      [
        '연습실 기본료는 8천 원, 추가 1시간은 6천 원이에요. 총 32천 원 미만으로 쓸 수 있는 최대 추가 시간은? 정수로 답하세요.',
        3,
        '',
        '추가 4시간이면 32천 원과 같아져 미만 조건을 어겨요.',
      ],
      '4시간이면 32천 원이에요.',
      '한도까지 정확히 써야 해요.',
    ],
  },
  expectation: {
    immediate: [
      [
        '쿠폰 12장 중 3장은 16점, 나머지는 0점이에요. 한 장을 무작위로 뽑으면 기댓값은 몇 점인가요?',
        4,
        '',
        '16점에 당첨 확률 3/12를 곱하고 0점이 나오는 경우를 더해요.',
      ],
      '당첨 쿠폰은 3장이에요.',
      '두 점수의 평균만 구해요.',
    ],
    delayed: [
      [
        '열쇠를 쓰면 20% 확률로 18점, 나머지에는 3점이에요. 열쇠값 2점을 뺀 순이익의 기댓값은?',
        4,
        '',
        '두 점수에 각각 확률을 곱해 더하고 항상 내는 비용을 빼요.',
      ],
      '실패해도 3점을 받아요.',
      '가장 큰 점수에서 비용만 빼요.',
    ],
  },
}
