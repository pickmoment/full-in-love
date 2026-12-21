import assert from 'node:assert/strict'
import test from 'node:test'
import { reading } from '../src/science/reading.ts'
import { blank, complete, guides, evidenceFits, lessons, readBook, subjects } from '../src/science/course.ts'

test('each science lesson has its own explanation, investigation and application problem', () => {
  assert.deepEqual(
    subjects.map((s) => s.units.flatMap((u) => u.topics).length),
    [40, 40, 15, 15],
  )
  assert.equal(new Set(lessons.map((l) => l.topic.id)).size, 110)
  const all = Object.values(guides)
  for (const fields of [
    all.map((g) => g.question),
    all.map((g) => g.concept),
    all.map((g) => g.investigate),
    all.map((g) => g.activity.prompt),
  ]) {
    assert.equal(new Set(fields).size, 110)
  }
  for (const { topic: t, subject } of lessons) {
    assert.equal(new Set<string | number>(t.settings).size, t.values.length, t.id)
    assert.ok(t.values.every(Number.isFinite) && t.values.some((v) => v !== 0), t.id)
    assert.notEqual(t.principle, t.misconception)
    const readings = t.values.map((_, i) => reading(t, i))
    assert.equal(new Set(readings).size, t.values.length, t.id)
    for (const line of readings) assert.doesNotMatch(line, /NaN|undefined|Infinity/, t.id)
    const { evidence, activity: a } = guides[t.id]
    const observations = t.settings.map((_, i) => i).filter((i) => evidence.some((v) => v === t.settings[i]))
    assert.ok(observations.length > 0 && evidenceFits(t, observations), t.id)
    assert.ok(!evidenceFits(t, observations.slice(1)))
    if (a.kind === 'calculate') assert.ok(Number.isFinite(a.answer))
    if (a.kind === 'match') assert.equal(new Set(a.pairs.map((p) => p[1])).size, a.pairs.length)
    if (a.kind === 'sequence') assert.equal(new Set(a.steps).size, a.steps.length)
    if (a.kind === 'select')
      assert.equal(new Set([...a.correct, ...a.others]).size, a.correct.length + a.others.length)
    const n = { ...blank, step: 3, hypothesis: '예측', control: '조건', conclusion: '결론', observations }
    assert.equal(complete(n, subject.inquiry), true)
    assert.equal(complete({ ...n, conclusion: ' ' }, subject.inquiry), !subject.inquiry)
    const saved = { active: t.id, notes: { [t.id]: n }, wrong: { [t.id]: false } }
    assert.deepEqual(readBook(JSON.stringify(saved)), saved)
  }
})
test('science recovers old completed reports, drops stale settings and blocks incomplete submissions', () => {
  const data = readBook(
    JSON.stringify({
      active: 'unknown',
      notes: {
        unknown: {},
        echo: {
          prediction: '같다',
          position: -3,
          observations: [0, 0, 7, '4', 2, 4],
          answer: lessons[0].topic.principle,
          conclusion: '이전 결론',
        },
        area: { step: 3, observations: [] },
        tower: { step: 3, observations: [0, 4] },
      },
    }),
  )
  assert.equal(data.active, 'echo')
  assert.deepEqual(data.notes.echo, {
    ...blank,
    step: 3,
    prediction: '같다',
    observations: [0, 2, 4],
    conclusion: '이전 결론',
  })
  assert.deepEqual(readBook(JSON.stringify(data)), data)
  assert.equal(data.notes.area.step, 1)
  assert.equal(data.notes.tower.step, 0)
  assert.equal(data.notes.unknown, undefined)
})
test('motion, echo and neutralization examples agree with their models', () => {
  for (const { topic: t } of lessons) {
    for (const [i, setting] of t.settings.entries()) {
      const x = Number(setting)
      if (t.id === 'fall') assert.equal(t.values[i], 5 * x * x)
      if (t.id === 'echo') assert.equal(t.values[i], 750 * x)
      if (t.id === 'heat') assert.equal(t.values[i], 20 + 0.6 * Math.min(x, 20 - x))
      if (t.id === 'throw') assert.equal(t.values[i], 2)
    }
  }
})
