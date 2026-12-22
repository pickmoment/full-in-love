import assert from 'node:assert/strict'
import test from 'node:test'
import { reading } from '../src/science/reading.ts'
import { blank, complete, guides, evidenceFits, lessons, readBook, subjects } from '../src/science/course.ts'
import { actualPrediction, investigation, measuredChange } from '../src/science/investigations.ts'
import { assessment } from '../src/science/assessment.ts'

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
    const exercise = investigation(t, guides[t.id])
    const n = {
      ...blank,
      step: 3,
      hypothesis: '예측',
      control: '조건',
      conclusion: '측정한 값으로 가설을 검토했다.',
      trial: true,
      verdict: 'supports' as const,
      guess: exercise.kind === 'predict' ? actualPrediction(t, exercise.rows) : ('' as const),
      observations: [...exercise.rows],
    }
    assert.equal(complete(n, subject.inquiry), true)
    assert.equal(complete({ ...n, conclusion: ' ' }, subject.inquiry), !subject.inquiry)
    const saved = { active: t.id, notes: { [t.id]: n }, wrong: { [t.id]: false } }
    assert.deepEqual(readBook(JSON.stringify(saved)), saved)
  }
})
test('all subjects use different investigation mechanics and unit assessments use fresh tasks', () => {
  for (const subject of subjects) {
    const modes = new Set()
    const formats = new Set()
    for (const unit of subject.units) {
      const unitFormats = new Set()
      for (const t of unit.topics) {
        const guide = guides[t.id]
        const exercise = investigation(t, guide)
        modes.add(exercise.kind)
        assert.ok(exercise.rows.length && exercise.rows.every((i) => i in t.values), t.id)
        if (exercise.kind === 'compare' || exercise.kind === 'predict') {
          assert.equal(exercise.rows.length, 2, t.id)
          assert.notEqual(exercise.rows[0], exercise.rows[1], t.id)
        }
        if (exercise.kind === 'design') {
          assert.equal(new Set(exercise.plan.choices).size, 3, t.id)
          assert.ok(exercise.plan.reason.length > 20, t.id)
        }
        const item = assessment(t, guide)
        const a = item.task
        assert.notEqual(a.prompt, guide.activity.prompt, t.id)
        assert.ok(a.solution.length > 10, t.id)
        if (item.rows)
          assert.ok(
            item.rows.every((i) => i in t.values),
            t.id,
          )
        if (a.kind === 'calculate') assert.ok(Number.isFinite(a.answer), t.id)
        if (a.kind === 'match') assert.equal(new Set(a.pairs.map((p) => p[1])).size, a.pairs.length, t.id)
        if (a.kind === 'sequence') assert.equal(new Set(a.steps).size, a.steps.length, t.id)
        if (a.kind === 'select')
          assert.equal(new Set([...a.correct, ...a.others]).size, a.correct.length + a.others.length, t.id)
        formats.add(a.kind)
        unitFormats.add(a.kind)
      }
      assert.ok(unitFormats.size >= 2, unit.name)
    }
    assert.deepEqual(modes, new Set(['design', 'predict', 'measure', 'compare', 'read']), subject.name)
    assert.ok(formats.size >= 3, subject.name)
  }
})
test('investigation and assessment formats change within three consecutive topics', () => {
  const formats = lessons.map(({ topic: t }) => [
    investigation(t, guides[t.id]).kind,
    assessment(t, guides[t.id]).task.kind,
  ])
  for (let i = 2; i < formats.length; i++) {
    for (const column of [0, 1]) {
      const run = formats.slice(i - 2, i + 1).map((row) => row[column])
      assert.ok(new Set(run).size > 1, lessons[i].topic.id + ' · ' + run.join(', '))
    }
  }
})
test('prediction measures signed changes and keeps an incorrect guess as inquiry evidence', () => {
  for (const [id, result] of [
    ['area', 'up'],
    ['osmosis', 'down'],
    ['throw', 'same'],
  ] as const) {
    const { topic } = lessons.find((l) => l.topic.id === id)!
    const trial = investigation(topic, guides[id])
    assert.equal(trial.kind, 'predict')
    if (trial.kind !== 'predict') continue
    assert.equal(actualPrediction(topic, trial.rows), result)
    assert.equal(Math.sign(measuredChange(topic, trial.rows)), { up: 1, down: -1, same: 0 }[result])
    const guess = result === 'same' ? 'up' : 'same'
    const note = { ...blank, trial: true, step: 2, guess, observations: trial.rows }
    const load = (value: object) => readBook(JSON.stringify({ notes: { [id]: value } })).notes[id]
    assert.equal(load(note).step, 2)
    assert.equal(load(note).guess, guess)
    assert.equal(load({ ...note, observations: [trial.rows[0]] }).step, 1)
    assert.equal(load({ ...note, guess: ['up'] }).step, 1)
  }
})
test('inquiry reports preserve earned credit and new submissions require a judgment and conclusion', () => {
  const draft = { step: 3, hypothesis: '질량과 무관', control: '높이 20 m', observations: [0, 4] }
  const restore = (note: object) => readBook(JSON.stringify({ notes: { tower: note } })).notes.tower
  assert.equal(complete(restore({ ...draft, conclusion: '같다' }), true), true)
  const resumed = restore(draft)
  assert.equal(resumed.step, 3)
  assert.equal(complete({ ...resumed, conclusion: '같다' }, true), false)
  const note = restore({ ...blank, ...draft, trial: true })
  assert.equal(complete({ ...note, verdict: 'supports', conclusion: '같' }, true), false)
  assert.equal(complete({ ...note, conclusion: '두 공 모두 2초였습니다.' }, true), false)
  assert.equal(complete({ ...note, verdict: 'supports', conclusion: '두 공 모두 2초였습니다.' }, true), true)
  const data = readBook(
    JSON.stringify({
      notes: {
        echo: { ...blank, step: 1, trial: true, measured: [2, 1, 2, 80], observations: [2] },
        spectrum: { ...blank, step: 1, trial: true, comparison: [1, 0] },
      },
    }),
  )
  assert.deepEqual(data.notes.echo.measured, [1, 2])
  assert.deepEqual(data.notes.echo.observations, [2])
  assert.deepEqual(data.notes.spectrum.comparison, [1, 0])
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
