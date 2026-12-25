import type { Result } from './assessment.ts'
import { readLog, type Log } from './design.ts'
export const stages = ['자유 실험', '예측과 원리', '목표 도전', '혼자 풀기', '완료']
export type RecordCard = {
  step: number
  mistakes: number
  completed: number
  reviewed: boolean
  reviews?: number
  lastReview?: number
  score?: number
  weak?: string[]
  seen?: Record<string, number>
  pending?: string[]
  results?: Result
  log?: Log
}
export const empty: RecordCard = { step: 0, mistakes: 0, completed: 0, reviewed: false }
const intervals = [1, 3, 7, 30]
export const reviewDelay = (card: RecordCard) => intervals[card.reviews ?? (card.reviewed ? 1 : 0)]
export function due(card: RecordCard, now = Date.now()) {
  const delay = reviewDelay(card)
  return (
    card.step === 4 && delay !== undefined && now - (card.lastReview ?? card.completed) >= delay * 86400000
  )
}
export function reviewed(card: RecordCard): Partial<RecordCard> {
  return {
    reviewed: true,
    reviews: Math.min(4, (card.reviews ?? (card.reviewed ? 1 : 0)) + 1),
    lastReview: Date.now(),
  }
}
export const activityId = (grade: number, kind: 'quiz' | 'mission', index: number) =>
  kind + '-' + grade + '-' + index
const activities = [1, 2, 3].flatMap((g) => [
  'game' + g,
  ...Array.from({ length: 6 }, (_, i) => activityId(g, 'quiz', i)),
  ...Array.from({ length: 3 }, (_, i) => activityId(g, 'mission', i)),
])
export type Book = { last: string; cards: Record<string, RecordCard> }
export function readBook(raw: string | null, lessons: { id: string }[]): Book {
  const book: Book = { last: '', cards: {} }
  if (!raw) return book
  const data = JSON.parse(raw)
  for (const id of [...lessons.map((l) => l.id), ...activities]) {
    const c = data?.cards?.[id]
    if (
      !c ||
      !Number.isInteger(c.step) ||
      c.step < 0 ||
      c.step > 4 ||
      !Number.isInteger(c.mistakes) ||
      c.mistakes < 0 ||
      !Number.isFinite(c.completed) ||
      typeof c.reviewed !== 'boolean'
    )
      continue
    book.cards[id] = { step: c.step, mistakes: c.mistakes, completed: c.completed, reviewed: c.reviewed }
    const card = book.cards[id]
    if (c.log && typeof c.log === 'object') card.log = readLog(c.log)
    if (Number.isInteger(c.reviews) && c.reviews >= 0 && c.reviews <= 4) card.reviews = c.reviews
    if (Number.isFinite(c.lastReview) && c.lastReview >= 0) card.lastReview = c.lastReview
    if (Number.isInteger(c.score) && c.score >= 0 && c.score <= 100) card.score = c.score
    if (Array.isArray(c.weak))
      card.weak = c.weak.filter((k: unknown) => lessons.some((l) => l.id === k)).slice(0, 12)
    if (Array.isArray(c.pending)) card.pending = lessons.map((l) => l.id).filter((k) => c.pending.includes(k))
    if (c.seen && typeof c.seen === 'object') {
      card.seen = {}
      for (const { id: key } of lessons)
        if (Number.isSafeInteger(c.seen[key]) && c.seen[key] > 0) card.seen[key] = c.seen[key]
    }
    if (c.results) {
      const { first, fixed, attempted, applied } = c.results
      if (
        [first, fixed, attempted, applied].every((n) => Number.isInteger(n) && n >= 0 && n <= 12) &&
        applied <= attempted
      )
        card.results = { first, fixed, attempted, applied }
    }
    if (data.last === id) book.last = id
  }
  return book
}
export function parseAnswer(raw: string) {
  const text = raw
    .trim()
    .replaceAll('−', '-')
    .replaceAll('×', '*')
    .replaceAll('÷', '/')
    .replaceAll('sqrt', '√')
    .replaceAll('²', '^2')
    .replaceAll('³', '^3')
  if (!text || text.length > 100) return
  const tokens = text.match(/\d+(?:\.\d*)?|\.\d+|\S/g) ?? []
  let i = 0
  function atom(): number {
    const t = tokens[i++]
    if (t === '(') {
      const n = sum()
      return tokens[i++] === ')' ? n : NaN
    }
    if (t === '√') return Math.sqrt(atom())
    if (t === 'π') return Math.PI
    if (!t || !/^\d|^\.\d/.test(t)) return NaN
    return Number(t)
  }
  function power(): number {
    if (tokens[i] === '-' || tokens[i] === '+') return (tokens[i++] === '-' ? -1 : 1) * power()
    const n = atom()
    if (tokens[i] !== '^') return n
    i++
    const exp = power()
    return Number.isFinite(n) && Number.isFinite(exp) ? n ** exp : NaN
  }
  function product() {
    let n = power()
    while (tokens[i] === '*' || tokens[i] === '/') {
      const op = tokens[i++],
        v = power()
      if (!Number.isFinite(v) || (op === '/' && v === 0)) return NaN
      n = op === '*' ? n * v : n / v
    }
    return n
  }
  function sum() {
    let n = product()
    while (tokens[i] === '+' || tokens[i] === '-') n += (tokens[i++] === '+' ? 1 : -1) * product()
    return n
  }
  const n = sum()
  return i === tokens.length && Number.isFinite(n) ? n : undefined
}
export function numericAnswer(raw: string, answer: number) {
  const value = parseAnswer(raw)
  return (
    value !== undefined &&
    (Math.abs(value - answer) < 1e-8 || Math.abs(value - Number(answer.toFixed(4))) < 1e-9)
  )
}
