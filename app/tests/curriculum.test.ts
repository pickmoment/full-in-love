import test from 'node:test'
import assert from 'node:assert/strict'
import { curriculum as middle } from '../src/math/middle/curriculum.ts'
import { curriculum as high } from '../src/math/high/curriculum.ts'
import { allLessons, exercises } from '../src/math/course.ts'
import { display } from '../src/math/lesson.ts'
import { missions, board } from '../src/math/boards.ts'
import { due, reviewed, readBook, empty, numericAnswer, parseAnswer } from '../src/math/progress.ts'
import { lessons as oldMiddle } from '../src/math/middle/lessons.ts'
import { lessons as oldHigh } from '../src/math/high/lessons.ts'

for (const [school, grades, original, total] of [
  ['중', middle, oldMiddle, 90],
  ['고', high, oldHigh, 120],
] as const) {
  const lessons = allLessons(grades)
  test(school + ' curriculum retains old topics and supplies five units per grade', () => {
    assert.deepEqual(
      grades.map((g) => g.length),
      [5, 5, 5],
    )
    assert.equal(lessons.length, total)
    assert.equal(new Set(lessons.map((l) => l.id)).size, total)
    for (const l of original) assert.ok(lessons.includes(l))
    const record = { ...empty, step: 4, completed: 5, score: 70, weak: [lessons[0].id] }
    const cards = Object.fromEntries(
      [...lessons.map((l) => l.id), 'quiz-1-0', 'mission-3-2'].map((id) => [id, record]),
    )
    const data = { last: 'quiz-1-0', cards }
    assert.deepEqual(readBook(JSON.stringify(data), lessons), data)
  })
  test(school + ' tasks have reachable targets and separate, gradable exercises', () => {
    for (const l of lessons) {
      const [[, x, X, a], [, y, Y, b]] = l.dials
      assert.notEqual(l.value(a, b), l.goal, l.id)
      let hit = false
      for (let i = x; i <= X; i++)
        for (let j = y; j <= Y; j++) {
          const result = l.value(i, j)
          if (Math.abs(result - l.goal) < 1e-8) hit = true
          assert.ok(Number.isFinite(result), l.id)
          assert.doesNotMatch(l.formula(i, j), /undefined|NaN|Infinity/)
        }
      assert.ok(hit, l.id)
      const questions = exercises(l)
      assert.ok(questions.length >= 10)
      assert.equal(new Set(questions.map((p) => p[0])).size, questions.length, l.id)
      for (const [q, answer, hint, solution] of questions) {
        assert.ok(q && hint && solution && numericAnswer(display(answer), answer), q)
      }
    }
  })
  test(school + ' card game boards offer five distinct choices at every stage', () => {
    for (const [i, g] of grades.entries()) {
      const games = missions(g, school, i + 1)
      assert.equal(games.length, 3)
      for (const game of games) {
        assert.equal(game.levels.length, 3)
        for (const l of game.levels) assert.equal(new Set(board(l).map((t) => t.v)).size, 5, l.id)
      }
    }
  })
}
test('math input supports precedence, fractions, powers, roots, and four-place approximation', () => {
  for (const [raw, n] of [
    ['−2^2', -4],
    ['1/3 + 2/3', 1],
    ['√(3² + 4²)', 5],
    ['3×(1+2)÷9', 1],
    ['0.3333', 1 / 3],
    ['sqrt(2)/2', Math.SQRT1_2],
  ] as const)
    assert.ok(numericAnswer(raw, n), raw)
  for (const raw of [
    '1/0',
    '0/0',
    '√(-1)',
    '3+',
    '2...4',
    '1 2',
    '(5',
    'Infinity',
    '1/0+1',
    '()',
    'alert(1)',
    '2^10000',
    '1'.repeat(300),
  ])
    assert.equal(parseAnswer(raw), undefined, raw)
  assert.equal(numericAnswer('0.33', 1 / 3), false)
})
test('review spacing is relative to last successful review', () => {
  let card = { ...empty, step: 4, completed: 23 }
  for (const days of [1, 3, 7, 30]) {
    const start = card.lastReview ?? card.completed
    assert.equal(due(card, start + days * 86400000 - 1), false)
    assert.equal(due(card, start + days * 86400000), true)
    card = { ...card, ...reviewed(card) }
  }
  assert.equal(due(card, Number.MAX_SAFE_INTEGER), false)
})
test('representative new models satisfy independent identities', () => {
  const value = (id: string, a: number, b: number) =>
    allLessons([...middle, ...high])
      .find((l) => l.id === id)!
      .value(a, b)
  assert.equal(value('lcm', 6, 8), 24)
  assert.equal(value('reverse', 2, -4), 2)
  assert.equal(value('pyramid', 6, 3), 36)
  assert.equal(value('quadratic', -2, 9), 1)
  assert.equal(value('box', 3, 4), 9)
  assert.equal(value('binDist', 5, 2), 10 / 32)
  assert.equal(value('ellipse', 10, 6), 8)
  assert.equal(value('projection', 6, 9), 0)
  assert.equal(value('subInt', 2, 2), 16)
  assert.equal(value('area', 3, 2), 4)
  assert.equal(value('estimate', 3, 6), 1.96)
})
