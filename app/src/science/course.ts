import { first } from './first.ts'
import { second } from './second.ts'
import { inquiry1, inquiry2 } from './inquiry.ts'
import type { Topic } from './topic.ts'

import { guides1 } from './guides1.ts'
import { guides2 } from './guides2.ts'
import { inquiryGuides } from './guides-inquiry.ts'
import type { Guide } from './activities.ts'
import { investigation, predictions, verdicts, type Prediction, type Verdict } from './investigations.ts'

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
  trial: boolean
  measured: number[]
  comparison: [number, number]
  guess: Prediction | ''
  verdict: Verdict | ''
  legacyCredit: boolean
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
  trial: false,
  measured: [],
  comparison: [-1, -1],
  guess: '',
  verdict: '',
  legacyCredit: false,
  prediction: undefined,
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
  if (n.step !== 3) return false
  if (!inquiry) return true
  if (!planned(n)) return false
  return n.legacyCredit || (!!n.verdict && (n.conclusion.match(/[\p{L}\p{N}]/gu)?.length ?? 0) >= 8)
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
    n.trial = saved.trial === true
    if (n.trial) {
      if (Array.isArray(saved.measured))
        n.measured = t.values.map((_, i) => i).filter((i) => saved.measured.includes(i))
      if (Array.isArray(saved.comparison)) {
        const pair = saved.comparison.slice(0, 2)
        const row = (i: number) =>
          Number.isInteger(pair[i]) && pair[i] >= 0 && pair[i] < t.values.length ? pair[i] : -1
        n.comparison = [row(0), row(1) === row(0) ? -1 : row(1)]
      }
      if (typeof saved.guess === 'string' && Object.hasOwn(predictions, saved.guess))
        n.guess = saved.guess as Prediction
    }
    if (typeof saved.verdict === 'string' && Object.hasOwn(verdicts, saved.verdict))
      n.verdict = saved.verdict as Verdict
    if (['커진다', '작아진다', '같다'].includes(saved.prediction)) n.prediction = saved.prediction
    if (!subject.inquiry || planned(n)) {
      if (n.prediction && saved.step === undefined) n.step = oldStep(t, n, saved.answer)
      else if ([1, 2, 3].includes(saved.step)) {
        const legacy = n.prediction && oldStep(t, n, t.principle) === 3
        const task = investigation(t, guides[t.id])
        const collected =
          n.trial && task.kind === 'predict'
            ? n.guess && task.rows.every((i, j) => n.observations[j] === i) && n.observations.length === 2
            : evidenceFits(t, n.observations)
        n.step = legacy || collected ? saved.step : 1
      }
    }
    n.legacyCredit =
      subject.inquiry &&
      n.step === 3 &&
      !n.trial &&
      (saved.legacyCredit === true || (saved.legacyCredit === undefined && !!n.conclusion.trim()))
    book.notes[t.id] = n
  }
  return book
}
