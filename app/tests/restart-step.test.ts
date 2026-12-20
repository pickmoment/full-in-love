import 'fake-indexeddb/auto'
import assert from 'node:assert/strict'
import test from 'node:test'
import { backup, restore } from '../src/archive/backup.ts'
import { currentStep } from '../src/course/progress.ts'
import { flight } from '../src/course/foundation.ts'
import { change, encode, type Project } from '../src/project/model.ts'
import { Conflict, gameSaves, read, restartStep, write } from '../src/storage/database.ts'
import { Session } from '../src/storage/session.ts'
import { fixture, walk } from './fixtures/project.ts'

function edit(p: Project, value: string) {
  const main = p.files.find((f) => f.path === 'main.lua')!
  return change(p, main.id, { path: main.path, data: encode(value) })
}

test('entry survives immediate edits, reopen, multiple resets and advancing to a new step', async () => {
  const start: Project = { ...walk(), basicsCourse: 1, foundationVersion: 2 }
  const session = new Session(start)
  session.update(edit(start, '-- before autosave'))
  assert.ok(await session.flush())
  const first = await restartStep(session.head!)
  assert.deepEqual(first.project.files, start.files)
  session.dispose()

  const s = new Session(first.project, first.head)
  const done = edit(first.project, '-- my solution')
  const entry = { ...done, basicsCourse: 2, revision: done.revision + 1 }
  s.update(done)
  s.update(entry)
  s.update({ ...edit(entry, '-- wrong'), practiceNotes: { step2: 'mistake' } })
  assert.ok(await s.flush())
  s.dispose()
  const reopened = await read(entry.projectId)
  assert.notEqual(reopened.head.stepStart?.headId, first.head.stepStart?.headId)
  const reset = await restartStep(reopened.head)
  assert.equal(reset.project.revision, reopened.project.revision + 1)
  assert.equal(reset.project.basicsCourse, 2)
  assert.deepEqual(reset.project.files, done.files)
  assert.equal(reset.project.practiceNotes, undefined)
  const newer = await write(edit(reset.project, '-- try again'), reset.head.headId)
  const again = await restartStep(newer)
  assert.deepEqual(again.project.files, done.files)
  assert.deepEqual(again.head.stepStart, reset.head.stepStart)
  assert.deepEqual((await read(entry.projectId)).project, again.project)
})

test('restore all files and asset sources without changing saved gameplay, even across tabs', async () => {
  const p: Project = { ...(await fixture()), assetCourse: 2 }
  const original = await write(p)
  const saves = await gameSaves(p.projectId)
  await saves.commit({ entries: [{ path: 'best.txt', mtime: 1, data: encode('25') }], removed: [] })
  const changed = change(
    { ...p, assets: [], files: p.files.filter((f) => f.owner === 'user'), licenses: [], packages: [] },
    null,
    { path: 'extra.lua', data: encode('return 42') },
  )
  const head = await write(changed, original.headId)
  await assert.rejects(restartStep(original), Conflict)
  assert.deepEqual((await read(p.projectId)).project.files, changed.files)
  const reset = await restartStep(head)
  assert.deepEqual(reset.project, { ...p, revision: changed.revision + 1 })
  assert.equal((await gameSaves(p.projectId)).entries.length, 1)
})

test('a backup starts its own history, and review or ordinary projects cannot reset', async () => {
  const p: Project = { ...walk(), genreCourse: { id: 'breaker', completed: 2, curriculum: 3 } }
  const base = await write(p)
  const current = edit(p, '-- personal changes')
  await write(current, base.headId)
  const imported = await restore(await backup(current))
  const initial = await write(imported, undefined, 'backup')
  assert.equal(initial.stepStart?.resumed, true)
  const modified = await write(edit(imported, '-- new edit'), initial.headId)
  const reset = await restartStep(modified)
  assert.deepEqual(reset.project.files, imported.files)
  assert.notEqual(reset.project.projectId, p.projectId)
  assert.equal(reset.head.stepStart?.headId, initial.headId)
  for (const item of [walk(), { ...walk(), basicsCourse: flight.length, foundationVersion: 2 as const }]) {
    const head = await write(item)
    assert.equal(head.stepStart, undefined)
    await assert.rejects(restartStep(head), /단계/)
  }
})

test('legacy foundation migration keeps the displayed step and the original draft', async () => {
  const start: Project = { ...walk(), basicsCourse: 2 }
  const head = await write(start)
  const draft = {
    ...start,
    foundationVersion: 2 as const,
    basicsCourse: 2,
    practiceNotes: { step2: '-- draft' },
    revision: 2,
  }
  assert.equal(currentStep(start), currentStep(draft))
  const next = await write(draft, head.headId)
  assert.equal(next.stepStart?.headId, head.headId)
  const reset = await restartStep(next)
  assert.deepEqual(reset.project, { ...start, revision: 3 })
})
