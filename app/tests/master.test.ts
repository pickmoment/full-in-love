import 'fake-indexeddb/auto'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { unzipSync } from 'fflate'
import { backup, restore } from '../src/archive/backup.ts'
import { game } from '../src/build/game.ts'
import { exercise } from '../src/course/exercise.ts'
import { assetStatus } from '../src/course/asset-practice.ts'
import { draftFor, genreRelease } from '../src/course/genre-project.ts'
import { postCues } from '../src/course/master/post-audio.ts'
import { oceanCues } from '../src/course/master/ocean-audio.ts'
import { starCues } from '../src/course/master/star-audio.ts'
import { arenaCues } from '../src/course/master/arena-audio.ts'
import { masterCount, masters } from '../src/course/master/index.ts'
import { masterAssets, masterProject } from '../src/course/master/project.ts'
import { courseStatus, currentStep, projectFromResult, splitLibrary } from '../src/course/progress.ts'
import { kitFor, readKit, putKit } from '../src/project/kit.ts'
import { change, decode, encode, masterIds, type Project } from '../src/project/model.ts'
import { parse, substitute } from '../src/recipes/merge.ts'
import { read, restartStep, write } from '../src/storage/database.ts'

const load = async (path: string) => new Uint8Array(readFileSync(path))
const rulesOf = (p: Project) => p.files.find((f) => f.path === 'rules.lua')!
const catalog = 'assets/catalog.lua'

for (const id of masterIds) {
  test(id + ' · 고급 실습을 단계별로 완성하고 저장·복원·등록·출시해요', async () => {
    const spec = masters[id]
    const count = masterCount(id)
    const starter = await masterProject(id, false, load)
    const demo = await masterProject(id, true, load)
    assert.equal(count, spec.lessons.length + 1)
    assert.ok(spec.lessons.length >= 12)
    assert.equal(new Set(spec.lessons.map((l) => l.fn)).size, spec.lessons.length)
    assert.deepEqual(courseStatus(starter), { id, title: spec.title, completed: 0, done: false })
    assert.equal(courseStatus(demo), undefined)
    assert.throws(() => projectFromResult(starter, '진행 중'), /완성작/)
    assert.notEqual(starter.projectId, demo.projectId)
    let source = decode(rulesOf(starter).data)
    assert.notEqual(source, decode(rulesOf(demo).data))
    for (const [index, step] of spec.lessons.entries()) {
      assert.ok(step.why && step.task && step.hint && step.check && step.test, step.fn)
      assert.equal(currentStep({ masterCourse: { id, completed: index + 1 } }), id + '/' + (index + 1))
      const edit = exercise(source, step).edit
      assert.ok(edit, step.fn)
      source = substitute(source, [edit])
      assert.ok(exercise(source, step).ready, step.fn)
    }
    assert.equal(source, decode(rulesOf(demo).data))
    const assets =
      id === 'arena'
        ? [
            ...masterAssets,
            'assets/hero2.png',
            'assets/hero3.png',
            'assets/foes.png',
            ...Object.values(arenaCues).map((cue) => cue.path),
          ]
        : id === 'constellation'
          ? [...masterAssets, ...Object.values(starCues).map((cue) => cue.path)]
          : id === 'expedition'
            ? [...masterAssets, ...Object.values(oceanCues).map((cue) => cue.path)]
            : [...masterAssets, 'assets/insignia.png', ...Object.values(postCues).map((cue) => cue.path)]
    for (const path of assets) assert.ok(assetStatus(starter, path).ready, path)
    const doc = readKit(starter, kitFor(starter, catalog)!)
    assert.ok(doc.data.kind === 'catalog')
    assert.deepEqual(doc.data.rows, spec.rows)
    assert.deepEqual(doc.data.labels, spec.labels)
    const initial = await write(starter)
    assert.deepEqual(splitLibrary([initial]).records[0].head.masterCourse, starter.masterCourse)
    const restoredStep = await restartStep(
      await write(
        change(starter, rulesOf(starter).id, { path: 'rules.lua', data: encode(source) }),
        initial.headId,
      ),
    )
    assert.deepEqual(rulesOf(restoredStep.project).data, rulesOf(starter).data)
    const release = { ...draftFor(starter, id), creator: '정원 작업실', version: '1.2.3' }
    const solved = change(restoredStep.project, rulesOf(starter).id, {
      path: 'rules.lua',
      data: encode(source),
    })
    const completed = { ...solved, masterCourse: { id, completed: count, release } }
    const head = await write(completed, restoredStep.head.headId)
    assert.equal(currentStep(head), undefined)
    assert.ok(courseStatus(head)?.done)
    const stored = await read(head.projectId)
    assert.deepEqual(stored.project.masterCourse, completed.masterCourse)
    const restored = await restore(await backup(stored.project))
    assert.notEqual(restored.projectId, completed.projectId)
    assert.deepEqual(restored.masterCourse, completed.masterCourse)
    assert.ok(courseStatus(restored)?.done)
    const copy = projectFromResult(restored, '내 게임')
    assert.equal(courseStatus(copy), undefined)
    assert.notEqual(copy.projectId, restored.projectId)
    const original = await game(restored)
    const nextDoc = readKit(copy, kitFor(copy, catalog)!)
    assert.ok(nextDoc.data.kind === 'catalog')
    nextDoc.data.rows[0].name = '편집한 항목'
    const edited = await restore(await backup(putKit(copy, nextDoc)))
    assert.ok(decode((await game(edited))[catalog]).includes('편집한 항목'))
    assert.ok(!decode(original[catalog]).includes('편집한 항목'))
    const output = await genreRelease(restored, release)
    const outer = unzipSync(output.bytes)
    const app = unzipSync(outer[id + '-1.2.3.love'])
    for (const path of ['main.lua', 'rules.lua', 'save.lua', 'edition.lua', 'conf.lua', catalog])
      parse(decode(app[path]))
    for (const path of ['main.lua', 'rules.lua', 'save.lua', catalog, ...assets])
      assert.deepEqual(app[path], original[path], path)
    if (id === 'reels') {
      for (const name of ['post_play.lua', 'post_view.lua', 'post_art.lua', 'post_fx.lua']) {
        assert.deepEqual(app[name], original[name])
        parse(decode(app[name]))
      }
      for (const cue of Object.values(postCues)) assert.ok(decode(app['edition.lua']).includes(cue.path))
    }
    if (id === 'expedition') {
      for (const name of ['ocean_view.lua', 'ocean_art.lua', 'ocean_fx.lua']) {
        assert.deepEqual(app[name], original[name])
        parse(decode(app[name]))
      }
      for (const cue of Object.values(oceanCues)) assert.ok(decode(app['edition.lua']).includes(cue.path))
    }
    if (id === 'constellation') {
      assert.deepEqual(app['guide.lua'], original['guide.lua'])
      parse(decode(app['guide.lua']))
      for (const cue of Object.values(starCues)) assert.ok(decode(app['edition.lua']).includes(cue.path))
    }
    assert.ok(!Object.keys(app).some((path) => path.startsWith('.fullinlove/')))
    assert.ok(decode(app['edition.lua']).includes(spec.title))
    assert.ok(decode(outer['PLAY.txt']).includes(spec.controls))
    assert.ok(decode(outer['STORE.txt']).includes(release.creator))
    assert.deepEqual(app['licenses/NotoSansKR.txt'], outer['licenses/NotoSansKR.txt'])
    assert.ok(outer['cover.png'].length)
    await assert.rejects(restore(await backup({ ...completed, assetCourse: 0 })), /과정 진도/)
  })
}
