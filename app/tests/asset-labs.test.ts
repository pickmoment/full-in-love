import 'fake-indexeddb/auto'
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { backup, restore } from '../src/archive/backup.ts'
import { assetLabs, practiceEntry } from '../src/course/asset-labs.ts'
import { courseProject } from '../src/course/start.ts'
import { courseStatus, currentStep, projectFromResult, splitLibrary } from '../src/course/progress.ts'
import { describe, hydrate } from '../src/project/manifest.ts'
import { assetLabIds, type Project } from '../src/project/model.ts'
import { read, restartStep, write } from '../src/storage/database.ts'
import { walk } from './fixtures/project.ts'

for (const id of assetLabIds) {
  test(id + ' · 단계별 원본, 진도, 다시 하기와 백업 복원을 다른 과정과 분리한다', async (t) => {
    const fetch = globalThis.fetch
    t.mock.method(globalThis, 'fetch', async (url: string) =>
      url.startsWith('data:') ? fetch(url) : new Response(readFileSync(url)),
    )
    const p: Project = await courseProject(id)
    const { steps, title, status } = assetLabs[id]
    assert.equal(p.name, title)
    assert.equal(p.assetCourse, undefined)
    assert.equal(p.masterCourse, undefined)
    assert.deepEqual(courseStatus(p), { id, title, completed: 0, done: false })
    for (const [i, step] of steps.slice(0, -1).entries()) {
      const entry = practiceEntry(p, i)
      assert.equal(entry?.owner, 'source', step.title)
      assert.equal(entry, status(p, i).entry)
      assert.equal(status(p, i).ready, false, step.title)
    }
    assert.equal(steps.at(-1)?.path, '')
    assert.equal(practiceEntry(p, steps.length - 1), undefined)
    const start = await write(p)
    const second = { ...p, revision: p.revision + 1, assetLab: { id, completed: 1 } }
    const head = await write(second, start.headId)
    const changed = await write({ ...second, revision: second.revision + 1, name: '변경' }, head.headId)
    const restarted = await restartStep(changed)
    assert.equal(restarted.project.name, title)
    assert.equal(currentStep(restarted.head), id + '/1')
    const saved = await read(p.projectId)
    assert.equal(practiceEntry(saved.project)?.id, practiceEntry(p, 1)?.id)
    const restored = await restore(await backup(saved.project))
    assert.deepEqual(restored.assetLab, second.assetLab)
    assert.equal(practiceEntry(restored)?.id, practiceEntry(p, 1)?.id)
    const finished = { ...restored, assetLab: { id, completed: steps.length } }
    const completed = await write(finished)
    assert.deepEqual(
      splitLibrary([head, completed]).records.map((r) => r.done),
      [false, true],
    )
    assert.equal(courseStatus(projectFromResult(finished, '등록한 게임')), undefined)
  })
}

test('알 수 없는 고급 에셋 과정, 잘못된 진도와 다른 과정이 섞인 백업은 거절한다', async () => {
  const { manifest, bytes, lock } = await describe(walk())
  const assetLab = { id: 'media' as const, completed: 0 }
  for (const patch of [
    { assetLab: { id: 'unknown', completed: 1 } },
    { assetLab: { ...assetLab, completed: -1 } },
    { assetLab: { ...assetLab, completed: assetLabs.media.steps.length + 1 } },
    { assetLab, assetCourse: 0 },
    { assetLab, masterCourse: { id: 'reels', completed: 0 } },
  ]) {
    await assert.rejects(
      hydrate({ ...manifest, ...patch } as typeof manifest, lock, bytes),
      /고급 에셋 편집 과정 진도 오류/,
    )
  }
})
