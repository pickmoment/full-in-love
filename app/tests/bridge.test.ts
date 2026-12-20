import 'fake-indexeddb/auto'
import { test, mock } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { courseProject } from '../src/course/start.ts'
import { courseStatus, projectFromResult } from '../src/course/progress.ts'
import { orbit } from '../src/course/orbit.ts'
import { designPrompts, soloChecks } from '../src/course/solo.ts'
import { practiceCourses } from '../src/course/advanced.ts'
import { releaseChecks } from '../src/course/missions.ts'
import { missionChecks } from '../src/course/mission-checks.ts'
import { exercise } from '../src/course/exercise.ts'
import { program } from '../src/course/verify.ts'
import { backup, restore } from '../src/archive/backup.ts'
import { game } from '../src/build/game.ts'
import { parse, substitute } from '../src/recipes/merge.ts'
import { decode, change, encode, type Project } from '../src/project/model.ts'
import { write, read } from '../src/storage/database.ts'

test.before(() => mock.method(globalThis, 'fetch', async (path: string) => new Response(readFileSync(path))))
test.after(() => mock.restoreAll())

test('orbit starter, incremental edits, review, backup and standalone game', async () => {
  let p: Project = await courseProject('orbit')
  const main = p.files.find((f) => f.path === 'main.lua')!
  let source = decode(main.data)
  parse(source)
  assert.equal(orbit.lessons.length, 10)
  for (const [i, lesson] of orbit.lessons.entries()) {
    const edit = exercise(source, lesson).edit!
    assert.ok(edit, lesson.title)
    source = substitute(source, [edit])
    assert.ok(exercise(source, lesson).ready)
    const test = missionChecks.orbit![i]!
    parse(program(source, test, false))
    for (const earlier of orbit.lessons.slice(0, i + 1)) assert.ok(test.includes(earlier.test))
    p = {
      ...change(p, main.id, { path: main.path, data: encode(source) }),
      advancedCourse: { id: 'orbit', completed: i + 1 },
    }
    assert.equal(courseStatus(p)?.done, i === 9)
  }
  const saved = await restore(await backup(p))
  const copy = projectFromResult(saved, '내 수비대')
  assert.equal(courseStatus(copy), undefined)
  const files = await game(copy)
  assert.equal(decode(files['main.lua']), source)
  parse(decode(files['pilot.lua']))
  await assert.rejects(
    restore(await backup({ ...p, advancedCourse: { id: 'orbit', completed: 11 } })),
    /진도/,
  )
})

for (const id of ['solo', 'release'] as const)
  test(id + ' keeps planning notes in the learning backup only', async () => {
    const steps = practiceCourses[id].lessons.length
    assert.equal(steps, designPrompts[id].length)
    assert.equal(steps, id === 'solo' ? soloChecks.length : releaseChecks.length)
    const p = {
      ...(await courseProject(id)),
      advancedCourse: { id, completed: steps },
      practiceNotes: { step0: '테스트 기록' },
    }
    const head = await write(p)
    assert.equal(courseStatus(head)?.done, true)
    const saved = await restore(await backup((await read(head.projectId)).project))
    assert.deepEqual(saved.practiceNotes, p.practiceNotes)
    assert.equal(projectFromResult(saved, '내 게임').practiceNotes, undefined)
    assert.deepEqual(await game(saved), await game({ ...saved, practiceNotes: undefined }))
    await assert.rejects(restore(await backup({ ...p, practiceNotes: { step0: 'x'.repeat(8193) } })), /진도/)
  })

test('a graduation copy has a fresh identity and no competing course metadata', async () => {
  for (const progress of [
    { genreCourse: { id: 'breaker', completed: 9 } },
    { masterCourse: { id: 'reels', completed: 16 } },
  ] as const) {
    const p = await courseProject('solo')
    const source: Project = { ...p, advancedCourse: undefined, ...progress }
    const copy = await courseProject('release', source)
    assert.notEqual(source.projectId, copy.projectId)
    assert.equal(copy.masterCourse, undefined)
    assert.equal(copy.genreCourse, undefined)
    assert.deepEqual(courseStatus(copy), courseStatus({ advancedCourse: { id: 'release', completed: 0 } }))
    assert.deepEqual(await game(await restore(await backup(copy))), await game(source))
  }
})
