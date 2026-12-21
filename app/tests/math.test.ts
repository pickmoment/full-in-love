import test from 'node:test'
import assert from 'node:assert/strict'
import { lessons, display, capacityNote, share } from '../src/math/middle/lessons.ts'
import { due, unpack, empty, numericAnswer, storageKey } from '../src/math/middle/progress.ts'

import { lessons as high } from '../src/math/high/lessons.ts'
import { storageKey as highKey, unpack as highUnpack } from '../src/math/high/progress.ts'
import { dialText, resultText, relation } from '../src/math/lesson.ts'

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
    assert.ok(l.question.includes('?'), l.id)
    for (const [j, n] of l.predict.entries()) {
      const d = l.dials[j]
      assert.ok(n >= d[1] && n <= d[2], l.id)
      assert.doesNotMatch(dialText(d, n), /undefined|NaN/)
    }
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

test('capacity and the minimum size per bottle for 24 L are separate quantities', () => {
  const lesson = lessons.find((l) => l.id === 'ratio')!
  assert.equal(resultText(lesson, lesson.value(4, 2)), '전체 용량 = 8L')
  assert.equal(share(4), '6')
  assert.equal(share(7), '24/7')
  assert.match(capacityNote(4, 2), /16L 부족/)
  assert.match(capacityNote(4, 6), /가득/)
  assert.match(capacityNote(8, 4), /8L를 더/)
})
test('coefficient labels show the variable, equality and value together', () => {
  for (const id of ['remainder', 'composition', 'derivative']) {
    assert.equal(dialText(high.find((l) => l.id === id)!.dials[0], 2), 'x의 계수 a = 2')
  }
})
test('angles display degrees, and probabilities display percentages', () => {
  const trig = lessons.find((l) => l.id === 'trig')!
  const sine = high.find((l) => l.id === 'sine')!
  assert.equal(dialText(trig.dials[0], 2), '경사각 = 45°')
  assert.equal(dialText(sine.dials[1], 7), '회전각 θ = 210°')
  assert.equal(sine.value(6, 7), -3)
  assert.equal(relation(trig.value(2, 7)), '= 7')
  assert.equal(relation(Math.sqrt(2)), '≈ 1.4142')
  for (const l of [lessons.find((l) => l.id === 'chance')!, high.find((l) => l.id === 'conditional')!]) {
    assert.match(resultText(l, l.value(1, 3)), /= 25%$/)
    assert.match(resultText(l, l.value(1, 2)), /≈ 33\.3333%$/)
  }
})
test('experiment outputs agree with the geometric and statistical definitions', () => {
  const check = (
    course: typeof lessons,
    id: string,
    verify: (a: number, b: number, y: number) => boolean,
  ) => {
    const l = course.find((l) => l.id === id)!
    const [[, a0, a1], [, b0, b1]] = l.dials
    for (let a = a0; a <= a1; a++)
      for (let b = b0; b <= b1; b++) assert.ok(verify(a, b, l.value(a, b)), id + ' ' + a + ' ' + b)
  }
  check(lessons, 'balance', (a, b, x) => x > 0 && 2 * x + a === b)
  check(
    lessons,
    'spread',
    (a, b, v) => [5 - a, 5 + a, 5 - b, 5 + b].reduce((s, n) => s + (n - 5) ** 2, 0) / 4 === v,
  )
  check(lessons, 'curve', (p, q, y) => q - y === Math.abs(p) ** 2)
  check(high, 'logarithm', (a, n, x) => Math.abs(a ** x - n) < 1e-8)
  check(high, 'tangent', (c, t, k) => 2 * t * t + k === t * t + c)
  check(high, 'integral', (a, t, d) => d === (t * (0 + a * t)) / 2)
  check(high, 'varianceX', (a, b, v) => v === (a * a + b * b) / 2 - ((a + b) / 2) ** 2)
  check(high, 'focus', (p, t, y) => Math.abs(Math.hypot(t, y - p) - (y + p)) < 1e-8)
})
