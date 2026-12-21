import test from 'node:test'
import assert from 'node:assert/strict'
import { lessons, display } from '../src/math/middle/lessons.ts'
import { due, unpack, empty, numericAnswer } from '../src/math/middle/progress.ts'

import { lessons as high } from '../src/math/high/lessons.ts'
import { storageKey as highKey, unpack as highUnpack } from '../src/math/high/progress.ts'
import { storageKey } from '../src/math/middle/progress.ts'

test('high and middle records use independent keys and lesson lists', () => {
  assert.notEqual(storageKey, highKey)
  const raw = JSON.stringify({ last: 'remainder', cards: { remainder: empty, curve: empty, game2: empty } })
  assert.deepEqual(highUnpack(raw), { last: 'remainder', cards: { remainder: empty, game2: empty } })
  assert.deepEqual(unpack(raw), { last: '', cards: { curve: empty, game2: empty } })
})
test('27 high school experiments have reachable goals and exact answers', () => {
  checkLessons(
    high,
    [
      4, -7, -7, 120, 13, 8, 4, 13, 2.5, 81, 3, -3, 19, -1, -54, 30, -1, 5, -5, -7, 37.5, 20, 25, 2.1, 6.25,
      -5, 4.5,
    ],
  )
})
test('27 experiments have finite outcomes, reachable goals and solvable predictions', () => {
  const expected = [
    4, -3, 23, 6, 30, 70, 900, 48, 7, 3, 64, 4, 2.5, -3, 52, 27, 61, 75, 5, 64, 18, -1, 4, 7, 62, 10, -16,
  ]
  checkLessons(lessons, expected)
})
function checkLessons(list: typeof lessons, expected: number[]) {
  assert.equal(list.length, 27)
  assert.equal(new Set(list.map((l) => l.id)).size, 27)
  for (const [i, l] of list.entries()) {
    assert.ok(numericAnswer(display(l.value(...l.predict)), l.value(...l.predict)), l.id)
    assert.notEqual(l.problems[0][0], l.problems[1][0])
    let solvable = false
    const [[, x0, x1, x], [, y0, y1, y]] = l.dials
    assert.ok(x >= x0 && x <= x1 && y >= y0 && y <= y1)
    assert.notEqual(l.value(x, y), l.goal, l.id)
    for (let a = x0; a <= x1; a++)
      for (let b = y0; b <= y1; b++) {
        const v = l.value(a, b)
        assert.ok(Number.isFinite(v) && !l.formula(a, b).match(/NaN|undefined|Infinity/), l.id)
        if (Math.abs(v - l.goal) < 1e-8) solvable = true
      }
    assert.ok(solvable, l.id)
    assert.ok(numericAnswer(display(l.value(...l.predict)), expected[i]), l.id)
    for (const [, answer] of l.problems) assert.ok(numericAnswer(String(answer), answer))
  }
}
test('numeric input accepts negative decimals but rejects empty, expressions and overflow', () => {
  assert.ok(numericAnswer(' −2.5 ', -2.5))
  for (const n of ['', ' ', 'NaN', 'Infinity', '0x0', '2-2', '1e-100'])
    assert.equal(numericAnswer(n, 0), false)
})
test('only valid independent progress restores and review is due after two days', () => {
  const card = { ...empty, step: 4, completed: 300 }
  const book = unpack(
    JSON.stringify({ last: 'curve', cards: { curve: card, terms: { ...empty, step: 55 }, unknown: card } }),
  )
  assert.deepEqual(book, { last: 'curve', cards: { curve: card } })
  assert.equal(due(card, 300 + 172799999), false)
  assert.equal(due(card, 300 + 172800000), true)
  assert.equal(due({ ...card, reviewed: true }, 300 + 172800000), false)
})
