import { dialText, display, relation, resultText, type Guide, type Lesson, type Problem } from './lesson.ts'

type Range = [min: number, max: number, initial?: number]
type Pair = [number, number]
export type Chapter = [title: string, topics: (Model | string)[]]
export type Activity = 'predict' | 'order' | 'repair' | 'match'
// Select by the useful comparison: scale/order, common sign or operation errors,
// or correspondence between two representations.
const preferred = {
  order: new Set(
    'lcm absolute direct reciprocal polygon arc pyramid cone histogram exponent limit integerRange slope similar distance chance radicalProduct width vertex sinRatio chord spread compareBox permutation length range power expLess logLess arithmetic geoSum sumSquares seqGeo bounce expectation sample estimate area travel infiniteGeo'.split(
      ' ',
    ),
  ),
  repair: new Set(
    'coprime minus times divide reverse eliminate parallelLines sumCases rationalize difference complete axisOfSymmetry touch polyProduct dividePoly complex vieta absIneq matrixOrder counter inverse logRule cosWave induction oneSided derivative tangent fundamental repComb complement binVar squeeze productDiff quotient chain subInt projection'.split(
      ' ',
    ),
  ),
  match: new Set(
    'groups terms quadrant construct congruent sector cylinder repeat system intercept rhombus productCases zeros translate trig box paired factorRule discriminant combination matrixSize section normal circleLine reflection composition irrationalFn waveEq recursive stationary conditional binDist normalDist telescope vector ellipse'.split(
      ' ',
    ),
  ),
}
function chooseActivity({ id, dials }: Model, previous?: Activity): Activity {
  for (const kind of ['order', 'repair', 'match'] as const) {
    if (preferred[kind].has(id) && previous !== kind) return kind
  }
  if (previous !== 'predict') return 'predict'
  return dials.some((d) => d[1] < 0) ? 'repair' : 'match'
}

export type Concept = [definition: string, background: string]
export type Guided = Lesson & Pick<Guide, 'why' | 'transfer'> & { activity: Activity; concept: Concept }
export type Unit = { title: string; lessons: Guided[] }
export function course(
  {
    lessons,
    guides,
    concepts,
  }: { lessons: Lesson[]; guides: Record<string, Guide>; concepts: Record<string, Concept> },
  grades: Chapter[][],
): Unit[][] {
  let previous: Activity | undefined
  const byId = new Map(lessons.map((l) => [l.id, l]))
  return grades.map((units) =>
    units.map(([title, topics]) => ({
      title,
      lessons: topics.map((t) => {
        const id = typeof t === 'string' ? t : t.id
        const { explore, why, transfer, labels } = guides[id]
        const core = byId.get(id)
        const topic = typeof t === 'string' ? core : t
        if (!topic) throw Error(id)
        const activity = chooseActivity(topic, previous)
        previous = activity
        const guide = { explore, why, transfer, activity, concept: concepts[id] }
        if (core) return { ...core, ...guide }
        if (!labels) throw Error('조절값 이름이 없는 주제 ' + id)
        const [[, ...a], [, ...b]] = topic.dials
        const model: Model = {
          ...topic,
          dials: [
            [labels[0], ...a],
            [labels[1], ...b],
          ],
          metric: labels[2],
        }
        const initial = start(model)
        const example =
          conditions(model, initial) +
          ' → ' +
          model.formula(...initial) +
          ' → ' +
          resultText(model, model.value(...initial))
        const [first, second] = samples(model)
        const problems: [Problem, Problem] = [direct(model, first), direct(model, second)]
        return { ...model, ...guide, example, problems }
      }),
    })),
  )
}
export const allLessons = (grades: Unit[][]) => grades.flat().flatMap((u) => u.lessons)

type Model = Omit<Lesson, 'problems' | 'explore' | 'example'>
const conditions = (l: Model, p: Pair) => p.map((n, i) => dialText(l.dials[i], n)).join(', ')
function direct(l: Model, p: Pair): Problem {
  const y = l.value(...p)
  return [
    (l.model ? '' : l.context + ' ') + conditions(l, p) + '. ' + l.question,
    y,
    l.rule,
    l.formula(...p) + ' → ' + resultText(l, y) + ' · ' + l.rule,
  ]
}
function pairs(l: Pick<Lesson, 'dials'>) {
  const [[, x, X], [, y, Y]] = l.dials
  const points: Pair[] = []
  for (let a = x; a <= X; a++) for (let b = y; b <= Y; b++) points.push([a, b])
  return points
}
const same = (p: Pair, q: Pair) => p[0] === q[0] && p[1] === q[1]
const start = (l: Model): Pair => [l.dials[0][3], l.dials[1][3]]
// Keep prediction, worked example and independent questions on different inputs.
function samples(l: Model) {
  const pool = pairs(l).filter((p) => !same(p, l.predict) && !same(p, start(l)))
  return Array.from(
    { length: 10 },
    (_, i) => pool[Math.floor(pool.length * [0.32, 0.76, 0.1, 0.45, 0.65, 0.9, 0.22, 0.55, 0.01, 0.99][i])],
  )
}
export function topic(
  id: string,
  title: string,
  question: string,
  expression: string,
  value: Lesson['value'],
  rule: string,
  trap: string,
  x: Range = [1, 6],
  y: Range = [1, 6],
  metric = '결과',
): Model {
  const [a, b] = [x, y].map(([lo, hi, initial]) => initial ?? Math.floor((lo + hi) / 2))
  const model = {
    id,
    title,
    model: true,
    context: title + ' · ' + question,
    question,
    metric,
    rule,
    trap,
    value,
    dials: [
      ['a', x[0], x[1], a],
      ['b', y[0], y[1], b],
    ],
    formula: (m, n) =>
      expression.replace(/[AB]/g, (s) => {
        const v = s === 'A' ? m : n
        return v < 0 ? '(' + v + ')' : String(v)
      }),
    predict: [x[0] + 1, y[1] - 1],
  } satisfies Omit<Model, 'goal'>
  const pool = pairs(model)
  const options = pool.filter((p) => Math.abs(value(...p) - value(a, b)) > 1e-6)
  if (!options.length) throw Error('변화가 없는 실험 ' + id)
  // Spread targets across the dial range, keeping the same challenge on reload.
  const seed = Array.from(id).reduce((n, c) => n + c.charCodeAt(0), 0)
  const target = options[seed % options.length]
  const different = options.filter((p) => display(value(...p)) !== display(value(...target)))
  if (different.length) model.predict = different[Math.floor(different.length * 0.34)]
  else if (same(target, model.predict)) model.predict = options.find((p) => !same(p, target)) ?? model.predict
  return { ...model, goal: value(...target) }
}

export function exercises(l: Lesson): Problem[] {
  const points = samples(l)
  const tasks = points.map((p, i): Problem => {
    const base = direct(l, p)
    if (i < 4) return base
    const [a, b] = p,
      v = l.value(a, b)
    const d = l.dials[0]
    const candidates = Array.from({ length: d[2] - d[1] + 1 }, (_, j) => j + d[1])
    if (
      i >= 7 &&
      typeof d[4] !== 'function' &&
      candidates.filter((n) => display(l.value(n, b)) === display(v)).length === 1
    ) {
      return [
        '조건 찾기 · 다음 질문의 답이 주어졌어요. 「' +
          (l.model ? l.question : l.context + ' ' + l.question) +
          '」 ' +
          dialText(l.dials[1], b) +
          ', ' +
          resultText(l, v) +
          '입니다. ' +
          d[0] +
          '의 값은? (' +
          d[1] +
          '~' +
          d[2] +
          ' 사이의 정수)',
        a,
        l.rule,
        conditions(l, p) + ' → ' + l.formula(a, b) + ' → ' + resultText(l, v),
      ]
    }
    const other = candidates.find((n) => Math.abs(l.value(n, b) - v) > 0.0001)
    if (other === undefined) return base
    const before = l.value(other, b)
    return [
      '변화량 구하기 · 「' +
        (l.model ? l.question : l.context + ' ' + l.question) +
        '」 ' +
        conditions(l, [other, b]) +
        '에서 ' +
        dialText(d, a) +
        '로 바꾸면 결과의 변화량(나중 값 − 처음 값)은?',
      v - before,
      l.rule,
      l.formula(a, b) +
        ' ← 이전 계산 ' +
        l.formula(other, b) +
        '. 변화량 ' +
        relation(v - before) +
        '입니다.',
    ]
  })
  // Interleave direct, change and inverse problems instead of blocks of near-identical prompts.
  const order = [0, 4, 7, 1, 5, 8, 2, 6, 9, 3]
  const mixed = order.map((i) => tasks[i])
  if (!l.model) {
    mixed.splice(5, 0, l.problems[1])
    mixed.unshift(l.problems[0])
  }
  return mixed
}

// Keep the assessment inputs outside the guided examples and the practice bank.
export function assessmentInputs(l: Lesson) {
  const used = [start(l), l.predict, ...samples(l)]
  return pairs(l).filter((p) => !used.some((q) => same(p, q)))
}
