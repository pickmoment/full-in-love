import type { Exercise } from '../advanced.ts'

export type LabStep = Exercise & {
  signature: string
  fn: string
  initial: string
  code: string
  test: string
}
export type Lab = {
  title: string
  topic: string
  controls: string
  goal: string
  reuse: string
  play: string[]
  challenge: string
  engines: [string, string, string]
  lessons: LabStep[]
}

// Keep the editable declaration, example and runtime contract together.
export function step(
  signature: string,
  title: string,
  concept: string,
  why: [string, string, string],
  task: string,
  hint: string,
  check: string,
  initial: string,
  code: string,
  test: string,
): LabStep {
  return {
    signature,
    fn: signature.split('(')[0],
    title,
    concept,
    why,
    task,
    hint,
    check,
    initial,
    code,
    test,
  }
}

export function starter(course: Lab) {
  return (
    '-- ' +
    course.title +
    ' · ' +
    course.controls +
    '\n\n' +
    course.lessons
      .map(
        (s, i) =>
          '-- ' +
          (i + 1) +
          '. ' +
          s.title +
          '\nlocal function ' +
          s.signature +
          '\n  ' +
          s.initial.replaceAll('\n', '\n  ') +
          '\nend\n',
      )
      .join('\n')
  )
}
