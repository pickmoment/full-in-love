export type Dial = [
  name: string,
  min: number,
  max: number,
  start: number,
  unit?: string | ((value: number) => string),
]
export type Problem = [question: string, answer: number, hint: string, solution: string]
export type Guide = {
  explore: string
  why: string
  transfer: Problem
  labels?: [string, string, string]
}
export type Lesson = {
  id: string
  model?: boolean
  title: string
  explore: string
  context: string
  example: string
  dials: [Dial, Dial]
  question: string
  unit?: string
  metric: string
  value: (a: number, b: number) => number
  formula: (a: number, b: number) => string
  predict: [number, number]
  rule: string
  trap: string
  goal: number
  problems: [Problem, Problem]
}
export const display = (n: number) => String(Number(n.toFixed(4)))

export const signed = (n: number) => (n < 0 ? '− ' + -n : '+ ' + n)
export function relation(n: number) {
  const shown = display(n)
  return (Math.abs(n - Number(shown)) > 1e-8 ? '≈ ' : '= ') + shown
}
export function dialText(dial: Dial, n: number) {
  const unit = dial[4]
  return dial[0] + ' = ' + (typeof unit === 'function' ? unit(n) : display(n) + (unit ?? ''))
}
export const resultText = (l: Pick<Lesson, 'metric' | 'unit'>, n: number) =>
  l.metric + ' ' + relation(n) + (l.unit ?? '')

export type DiagramProps = { lesson: Lesson; a: number; b: number; reveal: boolean }
export type GameProps = {
  grade: number
  title: string
  step: number
  save: (step: number) => void
  back: () => void
}
