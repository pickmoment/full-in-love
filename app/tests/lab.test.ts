import 'fake-indexeddb/auto'
import { test, mock } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { lab, labChapters } from '../src/course/lab.ts'
import { exercise } from '../src/course/exercise.ts'
import { courseInfo } from '../src/course/rain-lessons.ts'
import { parse, substitute } from '../src/recipes/merge.ts'
import { template } from '../src/project/model.ts'
import { backup, restore } from '../src/archive/backup.ts'
import { read, write } from '../src/storage/database.ts'
import { game } from '../src/build/game.ts'

test('all lab lessons edit one function and preserve the surrounding Lua and comments', () => {
  assert.equal(lab.length, labChapters.length * 3)
  assert.equal(new Set(lab.map((l) => l.fn)).size, lab.length)
  let source = readFileSync('templates/lab/main.lua', 'utf8') + '\n-- 탐사 일지\n'
  for (const lesson of lab) {
    const plan = exercise(source, lesson)
    assert.ok(!plan.ready && plan.edit, lesson.title)
    assert.equal(source.slice(plan.edit.from, plan.edit.to), lesson.initial)
    source = substitute(source, [plan.edit])
    assert.ok(exercise(source, lesson).ready)
    assert.ok(source.endsWith('-- 탐사 일지\n'))
    parse(source)
  }
  assert.match(source, /elseif rover.x < 420/)
  assert.match(source, /while left > 0 do/)
  assert.match(source, /until n \* 100 >= left/)
  assert.match(source, /break/)
})

test('lab progress restores independently of first flight and all main courses', async () => {
  mock.method(globalThis, 'fetch', async (path: string) => new Response(readFileSync(path)))
  try {
    const first = { ...(await template('basics')), basicsCourse: 12 }
    const labProject = { ...(await template('lab')), labCourse: 10 }
    await write(first)
    const head = await write(labProject)
    assert.equal(courseInfo(head)?.completed, 10)
    const copy = await restore(await backup((await read(labProject.projectId)).project))
    assert.notEqual(copy.projectId, labProject.projectId)
    assert.equal(copy.labCourse, 10)
    assert.equal(courseInfo((await read(first.projectId)).project)?.completed, 12)
    assert.deepEqual(Object.keys(await game(copy)).sort(), [
      'assets/ko.ttf',
      'conf.lua',
      'licenses/NotoSansKR.txt',
      'main.lua',
      'rules.lua',
      'station.lua',
    ])
    for (const conflict of [
      { labCourse: -1 },
      { basicsCourse: 0 },
      { starCourse: 0 },
      { rainCourse: 0 },
      { advancedCourse: { id: 'forest' as const, completed: 0 } },
    ])
      await assert.rejects(restore(await backup({ ...copy, ...conflict })), /진도/)
  } finally {
    mock.restoreAll()
  }
})
