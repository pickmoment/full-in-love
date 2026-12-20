import { test, mock } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { academy, continuation } from '../src/course/academy/index.ts'
import { courseProject } from '../src/course/start.ts'
import { exercise } from '../src/course/exercise.ts'
import { missionChecks } from '../src/course/mission-checks.ts'
import { program } from '../src/course/verify.ts'
import { parse, substitute } from '../src/recipes/merge.ts'
import { courseStatus, projectFromResult } from '../src/course/progress.ts'
import { academyIds, change, decode, encode, type Project } from '../src/project/model.ts'
import { backup, restore } from '../src/archive/backup.ts'
import { game } from '../src/build/game.ts'

test.before(() => mock.method(globalThis, 'fetch', async (path: string) => new Response(readFileSync(path))))
test.after(() => mock.restoreAll())
test('common sequence and branches preserve the graduation course', () => {
  assert.equal(continuation.orbit, 'motion')
  assert.equal(continuation.routes, 'systems')
  assert.equal(continuation.systems, 'solo')
  assert.equal(continuation.tunnel, 'gallery')
  assert.equal(continuation.gallery, 'vault')
  assert.equal(continuation.release, 'transfer')
  assert.deepEqual(
    ['tunnel', 'gallery', 'vault'].map((k) => academy[k as keyof typeof academy].lessons.length),
    [8, 10, 10],
  )
})
for (const id of academyIds)
  test(id + ' · all edits, cumulative checks, restore and graduation copy', async () => {
    const course = academy[id]
    const p: Project = await courseProject(id)
    const entry = p.files.find((f) => f.path === 'main.lua')!
    let source = decode(entry.data)
    const tests = missionChecks[id]!
    assert.equal(tests.length, course.lessons.length)
    assert.equal(new Set(course.lessons.map((s) => s.fn)).size, tests.length)
    for (const [i, s] of course.lessons.entries()) {
      assert.match(s.why[0], /\?$/)
      assert.ok(s.task && s.check && s.hint && s.concept && s.test.includes('expect('))
      const edit = exercise(source, s).edit
      assert.ok(edit, s.title)
      source = substitute(source, [edit])
      assert.ok(exercise(source, s).ready, s.title)
      assert.ok(tests[i]!.includes(s.test))
      if (i) assert.ok(tests[i]!.startsWith(tests[i - 1]!))
      parse(program(source, tests[i]!, false))
    }
    const complete = {
      ...change(p, entry.id, { path: entry.path, data: encode(source) }),
      advancedCourse: { id, completed: tests.length },
    }
    const saved = await restore(await backup(complete))
    assert.ok(courseStatus(saved)?.done)
    const files = await game(projectFromResult(saved, course.title))
    assert.equal(decode(files['main.lua']), source)
    for (const [path, data] of Object.entries(files)) if (path.endsWith('.lua')) parse(decode(data))
    if (id !== 'transfer') {
      const copy = await courseProject('release', saved)
      assert.equal(courseStatus(copy)?.id, 'release')
      assert.equal(courseStatus(copy)?.completed, 0)
      assert.notEqual(copy.projectId, saved.projectId)
      assert.deepEqual(await game(copy), files)
    }
    await assert.rejects(
      restore(await backup({ ...p, advancedCourse: { id, completed: tests.length + 1 } })),
      /진도/,
    )
  })
