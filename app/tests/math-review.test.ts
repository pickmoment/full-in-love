import test from 'node:test'
import assert from 'node:assert/strict'
import { curriculum as high } from '../src/math/high/curriculum.ts'
import { curriculum as middle } from '../src/math/middle/curriculum.ts'
import { allLessons, exercises } from '../src/math/course.ts'
import { gradeAssessment, assessment, assessmentRecord, assessmentRound } from '../src/math/assessment.ts'
import { numericAnswer, empty, readBook, type Book } from '../src/math/progress.ts'
import { display } from '../src/math/lesson.ts'
import { checkpoints, direction } from '../src/math/comparisons.ts'
import { reviewProblem, observation } from '../src/math/inquiry.ts'
import { launch, gate, bellTime, deck, park, trial, checkpoint, readLog, checks } from '../src/math/design.ts'

for (const curriculum of [middle, high]) {
  const lessons = allLessons(curriculum)
  const school = curriculum === middle ? 'middle' : 'high'
  test(
    school +
      ' grade exam rotates across every topic before repeating, then prioritises missed and due topics',
    () => {
      for (const [i, chapters] of curriculum.entries()) {
        const id = 'quiz-' + (i + 1) + '-5'
        let book: Book = { last: id, cards: {} }
        const seen = new Set<string>()
        for (let n = 0; n < 4; n++) {
          const card = book.cards[id] ?? empty
          const topics = gradeAssessment(chapters, card, book)
          assert.equal(topics.length, 10)
          topics.forEach((l) => seen.add(l.id))
          chapters.forEach(({ lessons }) =>
            assert.equal(lessons.filter((l) => seen.has(l.id)).length, Math.min(lessons.length, (n + 1) * 2)),
          )
          const next = assessmentRecord(card, topics, [1], { first: 9, fixed: 1, applied: 1, attempted: 1 })
          book.cards[id] = { ...card, ...next }
          book = readBook(JSON.stringify(book), lessons)
        }
        assert.equal(seen.size, chapters.flatMap((c) => c.lessons).length)
        book.cards[id].seen = Object.fromEntries([...seen].map((id) => [id, 1]))
        book.cards[id].pending = [chapters[0].lessons[1].id]
        const target = chapters[1].lessons.at(-1)!
        book.cards[target.id] = { ...empty, step: 4, completed: 1 }
        const next = gradeAssessment(chapters, book.cards[id], book, 2 * 86400000)
        assert.equal(next[0], chapters[0].lessons[1])
        assert.equal(next[2], target)
        assert.equal(assessmentRound(book, next[0].id), 2)
        assert.equal(book.cards[id].results?.applied, 1)
        assert.equal(book.cards[id].score, 90)
      }
    },
  )
  test(school + ' every topic has separate assessment and transfer tasks with gradable answers', () => {
    for (const lesson of lessons) {
      const seen = new Set([...exercises(lesson), lesson.transfer].map((p) => p[0]))
      for (let n = 0; n < 6; n++) {
        const [q, a, h, s] = assessment(lesson, n)
        assert.ok(q && h && s && numericAnswer(display(a), a), lesson.id)
        assert.ok(!seen.has(q), lesson.id + ' ' + n)
        seen.add(q)
      }
    }
  })
  test(school + ' guided comparison pairs are different, reachable and use visible precision', () => {
    for (const l of lessons) {
      const [a, b] = checkpoints(l)
      assert.notDeepEqual(a, b, l.id)
      for (const point of [a, b])
        point.forEach((n, i) => assert.ok(l.dials[i][1] <= n && n <= l.dials[i][2], l.id))
      const d = direction(l)
      assert.equal(observation(l, ...b, a).changed, d !== 0, l.id)
    }
  })
}

test('guided invariants and next-day buses', () => {
  const probability = allLessons(high).find((l) => l.id === 'conditional')!
  const clock = allLessons(middle).find((l) => l.id === 'lcm')!
  assert.deepEqual(
    checkpoints(probability).map((p) => probability.value(...p)),
    [40, 40],
  )
  assert.equal(direction(probability), 0)
  assert.deepEqual(
    checkpoints(clock).map((p) => bellTime(...p)),
    [30, 6],
  )
  assert.equal(reviewProblem(clock, 0)[1], 36)
})

test('two distinct bell schedules, the two tangent constraints, and both design games', () => {
  const first = gate({}, 3, 8)
  assert.equal(first.solved, undefined)
  assert.deepEqual(gate(first, 8, 3).gates, first.gates)
  const next = gate(first, 6, 8)
  assert.ok(next.solved)
  assert.equal(gate(next, 6, 6).failed, true)
  assert.deepEqual(launch(4, -1), { slope: true, point: true, target: true })
  assert.deepEqual(launch(3, 1), { slope: false, point: true, target: false })
  assert.deepEqual(launch(4, 1), { slope: true, point: false, target: false })
  assert.equal(launch(4, 1, 5).target, true)
  assert.equal(park(1, 4).success, true)
  assert.equal(park(3, 3).success, true)
  assert.equal(park(4, 3).success, false)
  assert.equal(deck(5, 20).success, true)
  assert.equal(deck(10, 10).success, true)
  assert.equal(deck(4, 25).success, false)
})

test('local voluntary retries and no-hint checks have distinct time windows', () => {
  const start = trial({}, [1, 1], false, 1)
  const failed = trial(start, [1, 1], false, 2)
  assert.equal(failed.retries, 0)
  const solved = trial(failed, [2, 3], true, 3)
  assert.equal(solved.retries, 1)
  assert.equal(checkpoint(solved, 4), 'immediate')
  assert.equal(checkpoint(solved, 86400003), undefined)
  const replay = trial(solved, [3, 4], true, 5)
  assert.equal(replay.voluntary, 1)
  assert.equal(replay.solved, 3)
  const log = { ...replay, immediate: { correct: false, reason: 2 }, pause: '복습' }
  assert.deepEqual(readLog(log), log)
  assert.equal(checkpoint(log, 7 * 86400000 + 2), undefined)
  assert.equal(checkpoint(log, 7 * 86400000 + 3), 'delayed')
  for (const { immediate, delayed } of Object.values(checks)) assert.notEqual(immediate[0][0], delayed[0][0])
})
