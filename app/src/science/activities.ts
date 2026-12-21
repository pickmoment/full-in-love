export function calculate(prompt: string, answer: number, unit: string, solution: string) {
  return { kind: 'calculate' as const, prompt, answer, unit, solution }
}
export function sequence(prompt: string, steps: string[], solution: string) {
  return { kind: 'sequence' as const, prompt, steps, solution }
}
export function select(prompt: string, correct: string[], others: string[], solution: string) {
  return { kind: 'select' as const, prompt, correct, others, solution }
}
export function match(prompt: string, pairs: [string, string][], solution: string) {
  return { kind: 'match' as const, prompt, pairs, solution }
}
export type Activity = ReturnType<typeof calculate | typeof sequence | typeof select | typeof match>
export function guide(
  question: string,
  concept: string,
  investigate: string,
  evidence: number[] | string[],
  activity: Activity,
) {
  return { question, concept, investigate, evidence, activity }
}
export type Guide = ReturnType<typeof guide>
export function activityName(task: Activity) {
  switch (task.kind) {
    case 'calculate':
      return '계산 도전'
    case 'sequence':
      return '순서 맞추기'
    case 'select':
      return task.correct.length === 1 ? '사례 판단' : '근거 고르기'
    case 'match':
      return '짝 연결하기'
  }
}
