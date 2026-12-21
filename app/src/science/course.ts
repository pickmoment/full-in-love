import { first } from './first.ts'
import { second } from './second.ts'
import { inquiry1, inquiry2 } from './inquiry.ts'
import type { Topic } from './topic.ts'

import { guides1 } from './guides1.ts'
import { guides2 } from './guides2.ts'
import { inquiryGuides } from './guides-inquiry.ts'
import type { Guide } from './activities.ts'

export const guides: Record<string, Guide> = { ...guides1, ...guides2, ...inquiryGuides }
export const subjects = [first, second, inquiry1, inquiry2]
export const lessons = subjects.flatMap((subject) =>
  subject.units.flatMap((unit) => unit.topics.map((topic) => ({ subject, unit, topic }))),
)
export const storageKey = 'full-in-love.science.v1'
export const stages = ['개념 탐색', '자료 탐구', '적용 도전', '탐구 정리']
export type Notes = {
  step: number
  hypothesis: string
  control: string
  conclusion: string
  limits: string
  position: number
  observations: number[]
  prediction?: string
}
export const blank: Notes = {
  step: 0,
  hypothesis: '',
  control: '',
  conclusion: '',
  limits: '',
  position: 0,
  observations: [],
}
export function evidenceFits(t: Topic, rows: number[]) {
  const required = guides[t.id].evidence
  return (
    rows.length === required.length &&
    required.every((setting) => rows.some((i) => t.settings[i] === setting))
  )
}
export const planned = (n: Notes) => !!(n.hypothesis.trim() && n.control.trim())
export function complete(n: Notes = blank, inquiry = false) {
  return n.step === 3 && (!inquiry || !!(planned(n) && n.conclusion.trim()))
}
export type Book = { active: string; notes: Record<string, Notes>; wrong: Record<string, boolean> }

// The first version used a direction prediction and a binary check. Keep its reports and credit.
function oldStep(t: Topic, n: Notes, answer: unknown) {
  const last = t.values.length - 1
  const sampled = t.values.every(
    (v, i) =>
      n.observations.includes(i) ||
      (i !== 0 &&
        i !== last &&
        i !== Math.floor(t.values.length / 2) &&
        (v - t.values[i - 1]) * (t.values[i + 1] - v) >= 0),
  )
  return sampled && answer === t.principle ? 3 : 1
}
export function readBook(raw: string | null): Book {
  const data = raw ? JSON.parse(raw) : null
  const book: Book = { active: lessons[0].topic.id, notes: {}, wrong: {} }
  for (const { topic: t, subject } of lessons) {
    if (data?.active === t.id) book.active = t.id
    if (typeof data?.wrong?.[t.id] === 'boolean') book.wrong[t.id] = data.wrong[t.id]
    const saved = data?.notes?.[t.id]
    if (!saved) continue
    const n = { ...blank }
    for (const key of ['hypothesis', 'control', 'conclusion', 'limits'] as const)
      if (typeof saved[key] === 'string') n[key] = saved[key].slice(0, 600)
    if (Number.isInteger(saved.position) && saved.position >= 0 && saved.position < t.values.length)
      n.position = saved.position
    if (Array.isArray(saved.observations))
      n.observations = t.values.map((_, i) => i).filter((i) => saved.observations.includes(i))
    if (['커진다', '작아진다', '같다'].includes(saved.prediction)) n.prediction = saved.prediction
    if (!subject.inquiry || planned(n)) {
      if (n.prediction && saved.step === undefined) n.step = oldStep(t, n, saved.answer)
      else if ([1, 2, 3].includes(saved.step)) {
        const legacy = n.prediction && oldStep(t, n, t.principle) === 3
        n.step = legacy || evidenceFits(t, n.observations) ? saved.step : 1
      }
    }
    book.notes[t.id] = n
  }
  return book
}
