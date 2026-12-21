export type Dial = [name: string, min: number, max: number, start: number]
type Problem = [question: string, answer: number, hint: string, solution: string]
export type Lesson = {
  id: string
  title: string
  explore: string
  context: string
  example: string
  dials: [Dial, Dial]
  label?: (index: number, value: number) => string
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

export type DiagramProps = { lesson: Lesson; a: number; b: number; reveal: boolean }
export type GameProps = {
  grade: number
  title: string
  step: number
  save: (step: number) => void
  back: () => void
}
