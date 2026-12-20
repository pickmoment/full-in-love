import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { backup, restore } from '../src/archive/backup.ts'
import { game } from '../src/build/game.ts'
import { coastProject, coastStatus, coastSteps } from '../src/course/coast-practice.ts'
import { courseStatus, projectFromResult } from '../src/course/progress.ts'
import { built } from '../src/project/generation.ts'
import { kitFor, putKit, readKit } from '../src/project/kit.ts'
import { assetLabIds, genreIds, type Project } from '../src/project/model.ts'
import { jumpPath, mapIssues, makeSideMap, type SideMap } from '../src/project/side-map.ts'

const path = 'assets/coast.lua'
const start = () => coastProject(async (file) => new Uint8Array(await readFile(file)))
function edit(p: Project, update: (d: SideMap) => void) {
  const doc = readKit(p, kitFor(p, path)!)
  assert.ok(doc.data.kind === 'side')
  update(doc.data)
  return putKit(p, doc)
}

test('A4 · 두 화면의 시작 지도가 기존 횡스크롤 예제와 레이싱 진도에 영향을 주지 않는다', async () => {
  assert.ok(assetLabIds.every((id) => !genreIds.some((genre) => String(genre) === id)))
  const p = await start()
  const d = readKit(p, kitFor(p, path)!).data
  assert.ok(d.kind === 'side')
  assert.equal(d.width, 1280)
  assert.deepEqual(mapIssues(d), [])
  assert.equal(jumpPath(d, { x: 400, y: 220 }, 1).landed, undefined)
  assert.equal(makeSideMap().platforms[0].w, 520)
  assert.ok((await game(p))[path])
})

test('A4 · 단계별 편집을 생성 후 검사하고 완성한 지도를 복원해 독립 게임으로 등록한다', async () => {
  let p: Project = await start()
  const edits: ((d: SideMap) => void)[] = [
    (d) => (d.width = 1920),
    (d) => (d.platforms[0].w = 520),
    (d) => (d.jump = 405),
    (d) => d.markers.push({ type: 'flag', id: 'flag-1', x: 860, y: 220 }),
    (d) => d.platforms.push({ id: 'platform-1', x: 1080, y: 100, w: 120, floating: true }),
    (d) => d.markers.push({ type: 'gem', id: 'gem-1', x: 1140, y: 86 }),
    (d) => d.platforms.push({ id: 'platform-2', x: 1340, y: 220, w: 220, floating: true }),
    (d) => d.platforms.push({ id: 'platform-3', x: 1620, y: 220, w: 300, floating: false }),
    (d) =>
      Object.assign(
        d.markers.find((m) => m.type === 'goal')!,
        { x: 1800, y: 220 },
      ),
  ]
  assert.equal(edits.length + 1, coastSteps.length)
  for (const [i, update] of edits.entries()) {
    assert.equal(coastStatus(p, i).ready, false)
    const pending = edit(p, update)
    assert.equal(coastStatus(pending, i).ready, false)
    p = await built(pending)
    for (let j = 0; j <= i; j++) {
      const status = coastStatus(p, j)
      assert.ok(status.ready, status.message)
    }
  }
  const restored = await restore(
    await backup({ ...p, assetLab: { id: 'harbor', completed: coastSteps.length } }),
  )
  assert.ok(courseStatus(restored)?.done)
  const registered = projectFromResult(restored, '나의 해안')
  assert.equal(registered.assetLab, undefined)
  assert.deepEqual(await game(registered), await game(p))
  const mistakes: [number, (d: SideMap) => void][] = [
    [1, (d) => d.platforms.push({ id: 'block', x: 560, y: 160, w: 80, floating: true })],
    [2, (d) => (d.gravity = 900)],
    [3, (d) => d.markers.push({ id: 'extra', type: 'flag', x: 700, y: 220 })],
    [4, (d) => (d.platforms[3].floating = false)],
    [5, (d) => (d.markers.find((m) => m.id === 'gem-1')!.y = 100)],
    [6, (d) => (d.platforms[4].x += 20)],
    [7, (d) => (d.platforms[5].floating = true)],
    [8, (d) => (d.markers = d.markers.filter((m) => m.type !== 'start'))],
  ]
  for (const [index, mutate] of mistakes) {
    const wrong = await built(edit(registered, mutate))
    assert.equal(coastStatus(wrong, index).ready, false, coastSteps[index].title)
    assert.equal(coastStatus(registered, index).ready, true)
  }
})
