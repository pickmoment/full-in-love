import test from 'node:test'
import assert from 'node:assert/strict'
import { lessons, display } from '../src/math/middle/lessons.ts'
import { due, unpack, empty, numericAnswer } from '../src/math/middle/progress.ts'

test('27 experiments have finite outcomes, reachable goals and solvable predictions', () => {
  assert.equal(new Set(lessons.map((l) => l.id)).size, 27)
  const expected = [
    4, -3, 23, 6, 30, 70, 900, 48, 7, 3, 64, 4, 2.5, -3, 52, 27, 61, 75, 5, 64, 18, -1, 4, 7, 62, 10, -16,
  ]
  for (const [i, l] of lessons.entries()) {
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
})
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
