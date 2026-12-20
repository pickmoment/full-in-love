import 'fake-indexeddb/auto'
import test from 'node:test'
import assert from 'node:assert/strict'
import { backup, restore } from '../src/archive/backup.ts'
import { courseStatus, projectFromResult, splitLibrary } from '../src/course/progress.ts'
import { flight } from '../src/course/foundation.ts'
import { genreCount } from '../src/course/genres.ts'
import { change, encode, type CourseProgress } from '../src/project/model.ts'
import { gameSaves, read, removeProject, write } from '../src/storage/database.ts'
import { fixture, walk } from './fixtures/project.ts'

test('all course families, including zero progress and multiple attempts, stay out of projects', async () => {
  const progress: CourseProgress[] = [
    { basicsCourse: 0 },
    { basicsCourse: 2, foundationVersion: 2 },
    { labCourse: 0 },
    { assetCourse: 0 },
    { starCourse: 0 },
    { rainCourse: 0 },
    { advancedCourse: { id: 'release', completed: 0 } },
    { genreCourse: { id: 'breaker', completed: 0 } },
    { genreCourse: { id: 'breaker', completed: genreCount('breaker'), curriculum: 3 } },
  ]
  const attempts = await Promise.all(progress.map((value) => write({ ...walk(), ...value })))
  const ordinary = await write(walk())
  const { projects, records } = splitLibrary([attempts[0], ordinary, ...attempts.slice(1)])
  assert.deepEqual(projects, [ordinary])
  assert.deepEqual(
    records.map((item) => item.head),
    attempts,
  )
  assert.deepEqual(
    records.filter((item) => item.done).map((item) => item.id),
    ['breaker'],
  )
  assert.throws(() => projectFromResult({ ...walk(), basicsCourse: 0 }, '게임'))
})

test('registering a result copies editable content without course data, history or browser game saves', async () => {
  const result = {
    ...(await fixture()),
    revision: 12,
    basicsCourse: flight.length,
    foundationVersion: 2 as const,
    practiceNotes: { step3: 'return 123' },
  }
  const original = await write(result)
  const saves = await gameSaves(original.projectId)
  await saves.commit({
    entries: [{ path: 'best.txt', mtime: 1, data: encode('100') }],
    removed: [],
  })
  const copy = projectFromResult((await read(original.projectId)).project, '  나의 게임  ')
  assert.equal(copy.name, '나의 게임')
  assert.equal(copy.revision, 1)
  assert.notEqual(copy.projectId, original.projectId)
  assert.equal(courseStatus(copy), undefined)
  assert.equal(copy.practiceNotes, undefined)
  assert.equal(copy.foundationVersion, undefined)
  const registered = await write(copy)
  assert.deepEqual((await gameSaves(registered.projectId)).entries, [])
  const restored = await restore(await backup(copy))
  assert.equal(courseStatus(restored), undefined)
  for (const key of ['files', 'assets', 'licenses', 'packages'] as const)
    assert.deepEqual(restored[key], result[key])
  const main = copy.files.find((file) => file.path === 'main.lua')!
  const changed = change(copy, main.id, { path: main.path, data: encode('-- new game') })
  await write(changed, registered.headId)
  assert.deepEqual((await read(original.projectId)).project.files, result.files)
  await removeProject(original)
  assert.deepEqual((await read(registered.projectId)).project.files, changed.files)
})
