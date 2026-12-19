import 'fake-indexeddb/auto'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { flight, expedition, foundationProgress, sectionsOf } from '../src/course/foundation.ts'
import { probe } from '../src/course/checks.ts'
import { program } from '../src/course/verify.ts'
import { basicsPractice } from '../src/course/basics-practice.ts'
import { parse } from '../src/recipes/merge.ts'
import { courseInfo } from '../src/course/rain-lessons.ts'
import { backup, restore } from '../src/archive/backup.ts'
import { file, encode, project, decode } from '../src/project/model.ts'
import { read, write } from '../src/storage/database.ts'
import { game } from '../src/build/game.ts'

test('49 steps have result probes and all 14 chapters end with a separate challenge', () => {
  for (const [steps, chapters, projects] of [
    [flight, 6, 12],
    [expedition, 8, 24],
  ] as const) {
    assert.equal(sectionsOf(steps).length, chapters)
    assert.deepEqual(
      steps.flatMap((s) => s.original ?? []),
      Array.from({ length: projects }, (_, i) => i),
    )
    for (const [i, s] of steps.entries()) {
      assert.ok(probe(s), s.title)
      parse(program(s.drill?.code ?? '', probe(s), !!s.drill))
      assert.equal(!!s.challenge, s.chapter !== steps[i + 1]?.chapter, s.title)
      if (s.challenge) parse(program(s.challenge.starter, s.challenge.test, true))
    }
  }
  assert.deepEqual([flight.length, expedition.length], [20, 29])
})

test('old saves resume after the last game edit and completed games remain complete', async () => {
  for (const [key, steps, total] of [
    ['basicsCourse', flight, 12],
    ['labCourse', expedition, 24],
  ] as const) {
    for (let n = 0; n <= total; n++) {
      const legacy = { [key]: n }
      const completed = courseInfo(legacy)!.completed
      assert.equal(steps.slice(0, completed).filter((s) => s.original !== undefined).length, n)
      if (n === total) assert.equal(completed, steps.length)
      assert.equal(foundationProgress({ [key]: n, foundationVersion: 2 }), n)
    }
    const legacy = { ...project('기존 게임', [file('main.lua', encode('-- 내 코드'))]), [key]: total }
    const copy = await restore(await backup(legacy))
    assert.equal(courseInfo(copy)?.completed, steps.length)
    assert.equal(decode(copy.files[0].data), '-- 내 코드')
  }
})

test('practice drafts survive storage and backups but stay out of game files', async () => {
  const p = {
    ...project('연습', [file('main.lua', encode('-- 게임'))]),
    basicsCourse: 2,
    foundationVersion: 2 as const,
    practiceNotes: { step2: 'local x = 80' },
  }
  const head = await write(p)
  assert.equal(head.foundationVersion, 2)
  const copy = await restore(await backup((await read(p.projectId)).project))
  assert.deepEqual(copy.practiceNotes, p.practiceNotes)
  assert.equal(courseInfo(copy)?.completed, 2)
  assert.deepEqual(await game(copy), { 'main.lua': encode('-- 게임') })
  await assert.rejects(restore(await backup({ ...p, practiceNotes: { step2: 'a'.repeat(8193) } })), /진도/)
})

test('flight edits accept equivalent expressions and parameter names without overwriting them', () => {
  assert.ok(basicsPractice('local x = 80\nx = 40 + x', 2).ready)
  const custom = 'local speed = 0\nlocal function boost(n) return 60 + n end\nspeed = boost(speed)'
  assert.ok(basicsPractice(custom, 3).ready)
  assert.equal(basicsPractice(custom, 3).edit, undefined)
  const launch = basicsPractice('local flying=false\nif 120 <= speed then flying=true end', 8)
  assert.match(launch.edit!.insert, /120 <= speed/)
})
