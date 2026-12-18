import 'fake-indexeddb/auto'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { practice } from '../src/course/practice.ts'
import { lessons } from '../src/course/lessons.ts'
import { parse, substitute } from '../src/recipes/merge.ts'
import { file, project, encode } from '../src/project/model.ts'
import { backup, restore } from '../src/archive/backup.ts'
import { read, write } from '../src/storage/database.ts'

const starter = readFileSync('templates/star/main.lua', 'utf8')

test('star course builds playable Lua incrementally, preserving manual changes and leaving the last rule to the learner', () => {
  let source = starter.replace('160', '426') + '\n-- 내 첫 게임\n'
  assert.ok(practice(source, 0).ready)
  assert.ok(practice(source, 1).ready)
  for (let i = 2; i < lessons.length - 1; i++) {
    const { edit, ready } = practice(source, i)
    assert.equal(ready, false, lessons[i].title)
    assert.ok(edit, lessons[i].title)
    source = substitute(source, [edit])
    parse(source)
    assert.ok(practice(source, i).ready, lessons[i].title)
    assert.equal(practice(source, i).edit, undefined)
    assert.match(source, /local x = 426/)
    assert.match(source, /-- 내 첫 게임/)
  }
  const last = lessons.length - 1
  assert.equal(practice(source, last).ready, false)
  assert.equal(practice(source, last).edit, undefined)
  for (const reward of [2, 3]) {
    assert.ok(practice(source.replace('score + 1', 'score + ' + reward), last).ready)
  }
})

test('star course ignores example code inside comments and strings, and does not suggest ambiguous edits', () => {
  assert.ok(practice(starter + 'if', 1).error)
  assert.equal(practice(starter + '-- sky.text("점수 " .. score)', 2).ready, false)
  assert.equal(practice(starter + 'local label = [[sky.text("점수 " .. score)]]', 2).ready, false)
  assert.equal(practice(starter + 'local x = 200', 1).edit, undefined)
  assert.equal(practice(starter + 'function love.draw() end', 2).edit, undefined)
  assert.equal(
    practice(starter + 'function love.mousepressed() end\nfunction love.mousepressed() end', 3).edit,
    undefined,
  )
  const wrong = starter.replace('sky.star(x, y)', 'sky.star(x, y)\n  if score >= 5 then sky.win() return end')
  assert.equal(practice(wrong, 6).ready, false)
  assert.equal(practice(wrong, 6).edit, undefined)
})

test('star progress survives save and backup, and is absent on ordinary projects', async () => {
  const p = project('별콩 잡기', [file('main.lua', encode(starter))])
  assert.equal((await restore(await backup(p))).starCourse, undefined)
  for (const starCourse of [0, 4, lessons.length]) {
    const course = { ...p, projectId: crypto.randomUUID(), starCourse }
    const head = await write(course)
    assert.equal(head.starCourse, starCourse)
    assert.equal((await read(head.projectId)).project.starCourse, starCourse)
    const restored = await restore(await backup(course))
    assert.notEqual(restored.projectId, course.projectId)
    assert.equal(restored.starCourse, starCourse)
  }
})
