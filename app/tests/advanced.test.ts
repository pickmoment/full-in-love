import 'fake-indexeddb/auto'
import { test, mock } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { advanced } from '../src/course/advanced.ts'
import { exercise } from '../src/course/exercise.ts'
import { advancedProject } from '../src/course/projects.ts'
import { advancedIds, change, decode, encode, type Project } from '../src/project/model.ts'
import { courseInfo } from '../src/course/rain-lessons.ts'
import { parse, substitute } from '../src/recipes/merge.ts'
import { backup, restore } from '../src/archive/backup.ts'
import { read, write } from '../src/storage/database.ts'
import { game } from '../src/build/game.ts'
import { artEntry, built, readArt, putArt, scene } from '../src/project/art.ts'
import { readEffect, putEffect } from '../src/project/effects.ts'

const nativeFetch = globalThis.fetch

test.before(() => {
  mock.method(globalThis, 'fetch', async (path: string) =>
    path.startsWith('data:') ? nativeFetch(path) : new Response(readFileSync(path)),
  )
})
test.after(() => mock.restoreAll())
test('all 97 lessons have distinct questions, tasks and hints with worked explanations', () => {
  const lessons = [
    ...courseInfo({ basicsCourse: 0 })!.lessons,
    ...courseInfo({ labCourse: 0 })!.lessons,
    ...courseInfo({ starCourse: 0 })!.lessons,
    ...courseInfo({ rainCourse: 0 })!.lessons,
    ...advancedIds.flatMap((id) => advanced[id].lessons),
  ]
  assert.equal(lessons.length, 97)
  for (const lines of [
    lessons.map((lesson) => lesson.why[0]),
    lessons.map((lesson) => lesson.task),
    lessons.map((lesson) => lesson.hint),
  ]) {
    assert.equal(new Set(lines.map((line) => line.trim())).size, lessons.length)
  }
  for (const lesson of lessons) {
    assert.match(lesson.why[0], /\?$/)
    assert.ok(lesson.hint.trim() && lesson.hint !== lesson.task, lesson.title)
    assert.ok(lesson.why.length >= 3 && lesson.why.every((line) => line.trim()), lesson.title)
  }
})
test('record example fills an empty function without replacing notes or learner code', () => {
  const record = advanced.survival.lessons.find((lesson) => lesson.fn === 'record')!
  for (const source of ['local function record() end', 'local function record()\n  -- 내 메모\nend']) {
    const edit = exercise(source, record).edit!
    assert.equal(edit.from, edit.to)
    const next = substitute(source, [edit])
    assert.ok(next.startsWith(source.slice(0, -3)))
    assert.ok(next.includes('love.filesystem.write("best.txt", tostring(best))'))
    assert.ok(exercise(next, record).ready)
    assert.equal(exercise(next, record).edit, undefined)
  }
  assert.equal(exercise('local function record() best = score end', record).edit, undefined)
})
for (const id of advancedIds)
  test(id + ' · starter, edits, progress and restored game', async () => {
    let p: Project = await advancedProject(id)
    assert.equal(courseInfo(p)?.completed, 0)
    assert.ok((await game(p))['main.lua'])
    if (id === 'forest') assert.equal(scene(p).items.length, 2)
    const file = p.files.find((f) => f.path === (id === 'post' ? 'letter.lua' : 'main.lua'))!
    let source = decode(file.data)
    for (const [index, lesson] of advanced[id].lessons.entries()) {
      if (!lesson.fn) continue
      const original = exercise(source, lesson)
      assert.ok(!original.ready && original.edit, lesson.title)
      const edit = original.edit
      const comment = substitute(source, [
        { ...edit, insert: source.slice(edit.from, edit.to) + ' -- ' + lesson.fn },
      ])
      assert.equal(exercise(comment, lesson).ready, false)
      assert.equal(exercise(source + '\nfunction broken(', lesson).ready, false)
      const next = substitute(source, [{ ...edit, insert: lesson.code ? edit.insert : '120, 230' }])
      assert.ok(exercise(next, lesson).ready)
      assert.equal(exercise(next, lesson).edit, undefined)
      parse(next)
      for (const later of advanced[id].lessons.slice(index + 1))
        assert.equal(exercise(next, later).ready, false)
      source = next
    }
    p = {
      ...change(p, file.id, { path: file.path, data: encode(source) }),
      advancedCourse: { id, completed: 4 },
    }
    const head = await write(p)
    assert.equal(courseInfo(head)?.completed, 4)
    for (const copy of [(await read(head.projectId)).project, await restore(await backup(p))]) {
      assert.deepEqual(copy.advancedCourse, p.advancedCourse)
      const outputs = await game(copy)
      assert.equal(decode(outputs[file.path]), source)
      assert.ok(!Object.keys(outputs).some((name) => name.startsWith('.fullinlove/')))
      for (const [path, data] of Object.entries(outputs)) if (path.endsWith('.lua')) parse(decode(data))
    }
  })
test('survival carries editable rain assets without sharing the project or replacing scripts', async () => {
  let rain: Project = await advancedProject('survival')
  const anim = readArt(rain, artEntry(rain, rain.assets[1]))
  assert.ok(anim.kind === 'animation')
  const sfx = readEffect(rain, artEntry(rain, rain.assets[2]))
  assert.ok(sfx.kind === 'sfx')
  rain = await built(putEffect(putArt(rain, { ...anim, fps: 5 }), { ...sfx, pitchHz: 680 }))
  const p = await advancedProject('survival', rain)
  assert.notEqual(p.projectId, rain.projectId)
  assert.deepEqual(readArt(p, artEntry(p, p.assets[1])), { ...anim, fps: 5 })
  assert.deepEqual(readEffect(p, artEntry(p, p.assets[2])), { ...sfx, pitchHz: 680 })
  assert.ok((await game(p))['rain.lua'])
})
test('invalid or conflicting progress cannot activate a course from backup', async () => {
  const p = await advancedProject('post')
  await assert.rejects(restore(await backup({ ...p, rainCourse: 0 })), /진도/)
  await assert.rejects(
    restore(await backup({ ...p, advancedCourse: { id: 'magic', completed: -1 } })),
    /진도/,
  )
})
test('release can branch from the training game with a new project identity and editable assets', async () => {
  const magic = {
    ...(await advancedProject('magic')),
    advancedCourse: { id: 'magic', completed: 6 },
  } as const
  const release = await advancedProject('release', magic)
  assert.notEqual(release.projectId, magic.projectId)
  assert.deepEqual(release.advancedCourse, { id: 'release', completed: 0 })
  const original = magic.files.find((file) => file.path === 'main.lua')!
  const modified = change(release, original.id, { path: original.path, data: encode('-- 내 게임') })
  assert.deepEqual(magic.advancedCourse, { id: 'magic', completed: 6 })
  assert.match(decode(magic.files.find((file) => file.id === original.id)!.data), /local function flight/)
  const restored = await restore(await backup(modified))
  assert.equal(courseInfo(restored)?.title, advanced.release.title)
  assert.deepEqual(
    restored.assets.map((asset) => asset.sourcePaths),
    release.assets.map((asset) => asset.sourcePaths),
  )
  assert.equal(decode((await game(restored))['main.lua']), '-- 내 게임')
})
