import { lessons } from './lessons.ts'
export const stages = ['자유 실험', '예측과 원리', '목표 도전', '혼자 풀기', '완료']
export type RecordCard = { step: number; mistakes: number; completed: number; reviewed: boolean }
export const empty: RecordCard = { step: 0, mistakes: 0, completed: 0, reviewed: false }
export const due = (card: RecordCard, now = Date.now()) =>
  card.step === 4 && !card.reviewed && now - card.completed >= 2 * 86400000
// This original key belongs to middle school. Keep existing learning records readable.
export const storageKey = 'full-in-love.math.v1'
export type Book = { last: string; cards: Record<string, RecordCard> }
export function unpack(raw: string | null): Book {
  const book: Book = { last: '', cards: {} }
  if (!raw) return book
  const data = JSON.parse(raw)
  for (const id of [...lessons.map((l) => l.id), 'game1', 'game2', 'game3']) {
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
    if (data.last === id) book.last = id
  }
  return book
}
export function numericAnswer(raw: string, answer: number) {
  const n = raw.trim().replaceAll('−', '-')
  return /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(n) && Math.abs(Number(n) - answer) < 1e-8
}
