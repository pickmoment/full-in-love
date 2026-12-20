import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { OutputChunk } from 'rollup'
import { initialScripts } from '../scripts/bundle-budget.ts'
import { assetLabs } from '../src/course/asset-labs.ts'
import { assetSteps } from '../src/course/asset-practice.ts'
import { masterCount } from '../src/course/master/index.ts'
import { genreCount } from '../src/course/genres.ts'
import { assetLabIds, masterIds, genreIds, practiceIds } from '../src/project/course-ids.ts'
import { courseInfo } from '../src/course/rain-lessons.ts'
import { courseStatus } from '../src/course/records.ts'
import index from '../src/course/course-index.json' with { type: 'json' }

test('entry size counts shared static imports once and excludes lazy modules', () => {
  const chunk = (imports: string[], isEntry = false) => ({ type: 'chunk', imports, isEntry }) as OutputChunk
  const home = { ...chunk(['shared', 'storage'], true), dynamicImports: ['workspace'] }
  const shared = chunk(['icons'])
  const storage = chunk(['shared'])
  const icons = chunk(['shared'])
  assert.deepEqual(initialScripts({ home, shared, storage, icons, workspace: chunk(['shared']) }), [
    home,
    shared,
    icons,
    storage,
  ])
})

test('roadmap and saved progress agree with the lesson sources', () => {
  for (const progress of [
    { basicsCourse: 0 },
    { labCourse: 0 },
    { starCourse: 0 },
    { rainCourse: 0 },
    ...practiceIds.map((id) => ({ advancedCourse: { id, completed: 0 } })),
  ]) {
    const info = courseInfo(progress)!
    const record = courseStatus(progress)!
    assert.equal(record.title, info.title)
    assert.equal(index[record.id].total, info.lessons.length, record.id)
  }
  for (const id of masterIds) assert.equal(index[id].total, masterCount(id), id)
  for (const id of genreIds) assert.equal(index[id].total, genreCount(id), id)
  for (const id of assetLabIds)
    assert.deepEqual(
      index[id].paths,
      assetLabs[id].steps.map((step) => step.path),
    )
  assert.deepEqual(
    index.assets.paths,
    assetSteps.map((step) => step.path),
  )
  assert.deepEqual(
    index.assets.presets,
    assetSteps.map((step) => step.preset),
  )
})
