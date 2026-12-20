export type Lesson = {
  title: string
  why: string
  task: string
  hint: string
  check: string
  fn: string // 'game.func' at top level in the completed Lua template
  initial: string // simpler runnable starter body
  code: string // completed body matching Lua template
  test: string // Lua assertions using expect(label, actual, wanted), local rules, ui
}
export type Master = {
  title: string
  genre: string
  pitch: string
  controls: string
  play: string[] // 3 instructions (short single lines)
  accent: [number, number, number] // 0..1
  tuning: string
  labels: [string, string, string] // Korean titles for power, cost, weight
  rows: { id: string; name: string; tag: string; power: number; cost: number; weight: number }[]
  lessons: Lesson[]
  finalTest: string // cumulative Lua gameplay checks
}
