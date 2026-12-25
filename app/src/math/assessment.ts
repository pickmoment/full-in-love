import { assessmentInputs, type Unit } from './course.ts'
import { dialText, display, type Lesson, type Problem } from './lesson.ts'
import { due, type Book, type RecordCard } from './progress.ts'

export function gradeAssessment(chapters: Unit[], quiz: RecordCard, book: Book, now = Date.now()) {
  const pending = new Set(Object.values(book.cards).flatMap((card) => card.pending ?? card.weak ?? []))
  const priority = ({ id }: Lesson) => {
    const card = book.cards[id]
    return (
      Number(pending.has(id)) * 2 + Number(!!card && (due(card, now) || (card.mistakes && !card.reviewed)))
    )
  }
  return chapters.flatMap(({ lessons }) => {
    const count = (l: Lesson) => quiz.seen?.[l.id] ?? 0
    const firstRound = lessons.some((l) => !count(l))
    // After coverage, a missed topic can recur twice as often, while every topic still advances.
    const frequency = (l: Lesson) => (firstRound ? count(l) : count(l) / (1 + Math.min(2, priority(l)) / 2))
    return lessons.toSorted((a, b) => frequency(a) - frequency(b)).slice(0, 2)
  })
}

export type Result = { first: number; fixed: number; applied: number; attempted: number }
export function assessmentRound(book: Book, id: string) {
  return 2 * Object.values(book.cards).reduce((n, card) => n + (card.seen?.[id] ?? 0), 0)
}
export function assessmentRecord(card: RecordCard, topics: Lesson[], missed: number[], results: Result) {
  const seen = { ...card.seen }
  const pending = new Set(card.pending ?? card.weak)
  const weak = missed.map((i) => topics[i].id)
  for (const { id } of topics) {
    seen[id] = (seen[id] ?? 0) + 1
    if (weak.includes(id)) pending.add(id)
    else pending.delete(id)
  }
  return {
    seen,
    pending: [...pending],
    weak,
    results,
    step: 4,
    score: Math.round((100 * results.first) / topics.length),
  }
}

// A few topics benefit from asking for a decision in a different setting.
const stories: Record<string, Problem[]> = {
  lcm: [
    [
      '두 경비원이 8분, 14분 간격으로 같은 문을 돌아요. 함께 출발한 뒤 1시간 동안 다시 만나는 첫 시각은 몇 분 뒤인가요?',
      56,
      '각자의 순찰 주기를 비교해요.',
      '8과 14의 최대공약수는 2이므로 8×14÷2=56분이에요.',
    ],
    [
      '두 조명이 9초와 12초마다 빛나요. 지금 동시에 빛났다면 앞으로 100초 동안 몇 번 더 함께 빛날까요?',
      2,
      '첫 동시 점등의 배수를 세어요.',
      '최소공배수 36초마다 만나므로 36초와 72초, 두 번이에요.',
    ],
  ],
  tangent: [
    [
      'y=x²+6 위 x=−3인 지점에서 출발하는 접선이 x=1을 지날 때의 높이는?',
      -9,
      '접점과 기울기를 구해요.',
      '접점 (−3,15)에서 기울기가 −6이므로 네 칸 오른쪽 높이는 15−24=−9예요.',
    ],
    [
      'y=x²+c에 접하는 항로 y=4x+5에서 c는?',
      9,
      '기울기로 접점을 찾으세요.',
      '2t=4에서 t=2, y절편 c−4가 5이므로 c=9예요.',
    ],
  ],
  conditional: [
    [
      '결승에 오른 18명 중 6명이 신입이에요. 결승 진출자 한 명을 무작위로 뽑을 때 신입이 아닐 확률은? 분수로 쓰세요.',
      2 / 3,
      '결승 진출자만 세요.',
      '신입이 아닌 12명을 18명으로 나누면 2/3이에요.',
    ],
    [
      '파란 표 15장 중 6장이 당첨이고 빨간 표 25장 중 4장이 당첨이에요. 무작위로 뽑은 당첨표가 파란색일 확률은 몇 %인가요?',
      60,
      '당첨표만 모아요.',
      '당첨표 10장 중 6장이 파란색이므로 60%예요.',
    ],
  ],
  induction: [
    [
      '처음 n개 홀수의 합이 n²이라는 주장을 n=k에서 가정해요. 다음 합을 만들 때 k²에 더할 식이 ak+1이면 a는?',
      2,
      '다음 제곱에서 직전 제곱을 빼요.',
      '(k+1)²−k²=2k+1이므로 계수는 2예요.',
    ],
    [
      '첫 n개 3의 배수의 합이 3n(n+1)/2예요. k단계의 합에 3(k+1)을 더해 3(k+1)(k+a)/2를 만들 때 a는?',
      2,
      '공통 인수를 먼저 묶어요.',
      '3k(k+1)/2+3(k+1)=3(k+1)(k+2)/2예요.',
    ],
  ],
}

export function assessment(l: Lesson, round = 0): Problem {
  const story = stories[l.id]?.[round]
  if (story) return story
  const pool = assessmentInputs(l)
  const offset = (round + l.id.length) % pool.length
  const a = pool[offset]
  const b = pool[(offset + Math.ceil(pool.length / 2)) % pool.length]
  const av = l.value(...a),
    bv = l.value(...b)
  const rows = [a, b]
    .map((pair, i) => (i ? '㉡ ' : '㉠ ') + pair.map((n, k) => dialText(l.dials[k], n)).join(', '))
    .join(' / ')
  const choices: [string, number][] = [
    ['두 기록 중 큰 값은? 같으면 그 값을 쓰세요.', Math.max(av, bv)],
    ['두 기록 사이의 차이(큰 값 − 작은 값)는?', Math.abs(av - bv)],
    ['두 기록 중 작은 값은? 같으면 그 값을 쓰세요.', Math.min(av, bv)],
    ['두 기록을 합한 값은?', av + bv],
  ]
  const [prompt, answer] = choices[(round + l.id.charCodeAt(0)) % choices.length]
  return [
    (l.model ? '' : l.context + ' ') +
      '「' +
      l.question +
      '」에 대한 두 기록을 비교하세요. ' +
      rows +
      ' · ' +
      prompt +
      ' 계산을 마친 뒤 반올림하세요.',
    answer,
    l.rule,
    '㉠ ' +
      l.formula(...a) +
      ' → ' +
      display(av) +
      ', ㉡ ' +
      l.formula(...b) +
      ' → ' +
      display(bv) +
      '. ' +
      l.rule,
  ]
}
