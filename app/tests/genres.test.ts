import { test, mock } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { unzipSync } from 'fflate'
import { backup, restore } from '../src/archive/backup.ts'
import { genreAssetPaths, genreProject, genreRelease } from '../src/course/genre-project.ts'
import { genreCount, genres } from '../src/course/genres.ts'
import { decode, genreIds } from '../src/project/model.ts'
import { assetStatus, suggestedPreset } from '../src/course/asset-practice.ts'
import { readArt } from '../src/project/art.ts'
import { readEffect, soundVoices } from '../src/project/effects.ts'
import { isSampled, musicTracks } from '../src/project/music.ts'
import { raster } from '../src/project/png.ts'
import { parse } from '../src/recipes/merge.ts'

const nativeFetch = globalThis.fetch

test('all genre courses build distinctive, editable assets and a portable release package', async () => {
  const fetch = mock.method(globalThis, 'fetch', async (path: string) =>
    path.startsWith('data:') ? nativeFetch(path) : new Response(readFileSync(path)),
  )
  try {
    const packs = new Set<string>()
    for (const id of genreIds) {
      const draft = await genreProject(id)
      assert.deepEqual(draft.genreCourse, { id, completed: 0, curriculum: 3 })
      const p = await genreProject(id, true)
      for (const path of genreAssetPaths) {
        assert.ok(
          p.assets.some((asset) => asset.status === 'ready' && asset.outputPaths.includes(path)),
          path,
        )
      }
      assert.equal(genreCount, 14)
      assert.equal(p.assets.length, 7)
      for (const path of genreAssetPaths) {
        assert.ok(suggestedPreset(draft, path))
        assert.equal(assetStatus(draft, path).ready, false)
      }
      const motion = readArt(p, assetStatus(p, 'assets/motion.png').entry!)
      assert.ok(motion.kind === 'animation')
      assert.equal(motion.frames.length, 8)
      assert.ok(new Set(motion.frames.map((f) => Buffer.from(f.bytes).toString('base64'))).size >= 4)
      for (const name of ['hero', 'object']) {
        const doc = readArt(p, assetStatus(p, 'assets/' + name + '.png').entry!)
        assert.ok(doc.kind === 'pixel' && doc.w === 32 && doc.h === 32)
      }
      const sound = readEffect(p, assetStatus(p, 'assets/action.wav').entry!)
      assert.ok(sound.kind === 'sfx' && soundVoices(sound).length === 3)
      for (const name of ['impact', 'reward']) {
        const fx = readEffect(p, assetStatus(p, 'assets/' + name + '.png').entry!)
        assert.ok(fx.kind === 'spark' && !fx.loop && fx.layers && fx.layers.length >= 3)
      }
      const song = readEffect(p, assetStatus(p, 'assets/theme.ogg').entry!)
      assert.ok(song.kind === 'music' && musicTracks(song).length >= 4)
      assert.ok(draft.files.some((entry) => entry.owner === 'source'))
      const details = {
        title: genres[id].title + ' Edition',
        creator: 'Studio',
        version: '1.0.1',
        description: '세 구간을 클리어하는 게임',
        credits: 'Original pixels and music',
      }
      const restored = await restore(
        await backup({ ...p, genreCourse: { id, completed: genreCount, curriculum: 3, release: details } }),
      )
      assert.equal(restored.genreCourse?.id, id)
      assert.equal(restored.genreCourse?.curriculum, 3)
      assert.deepEqual(restored.genreCourse?.release, details)
      const result = await genreRelease(restored, details)
      const outer = unzipSync(result.bytes)
      const love = unzipSync(outer[id + '-1.0.1.love'])
      packs.add(decode(love['rules.lua']))
      for (const name of ['main.lua', 'conf.lua', 'edition.lua', 'rules.lua']) parse(decode(love[name]))
      assert.ok(decode(love['edition.lua']).includes(details.title))
      assert.deepEqual(love['licenses/NotoSansKR.txt'], outer['licenses/NotoSansKR.txt'])
      if (musicTracks(song).some((t) => isSampled(t.instrument) && t.notes.length)) {
        assert.match(decode(outer['FluidR3-LICENSE.txt']), /Frank Wen/)
        assert.deepEqual(love['FluidR3-LICENSE.txt'], outer['FluidR3-LICENSE.txt'])
        assert.ok(decode(outer['CREDITS.txt']).includes('FluidR3-LICENSE.txt'))
      } else {
        assert.equal(outer['FluidR3-LICENSE.txt'], undefined)
        assert.equal(love['FluidR3-LICENSE.txt'], undefined)
      }
      for (const name of ['CREDITS.txt', 'PLAY.txt', 'STORE.txt']) assert.ok(decode(outer[name]).length > 20)
      assert.ok(raster(outer['cover.png']).width >= 320)
      assert.ok(!Object.keys(love).some((name) => name.startsWith('.fullinlove/')))
      await assert.rejects(genreRelease(restored, { ...details, version: '../escape' }), /버전/)
    }
    assert.equal(packs.size, genreIds.length)
  } finally {
    fetch.mock.restore()
  }
})

test('asset workshop restores source files and rejects a conflicting course', async () => {
  const fetch = mock.method(globalThis, 'fetch', async (path: string) =>
    path.startsWith('data:') ? nativeFetch(path) : new Response(readFileSync(path)),
  )
  try {
    const { assetProject, assetSteps, assetStatus } = await import('../src/course/asset-practice.ts')
    const p = await assetProject()
    const { putEffect, readEffect } = await import('../src/project/effects.ts')
    const { built } = await import('../src/project/generation.ts')
    for (const { path } of assetSteps.slice(0, -1)) assert.equal(assetStatus(p, path).ready, false)
    const path = assetSteps[2].path
    const sfx = readEffect(p, assetStatus(p, path).entry!)
    assert.ok(sfx.kind === 'sfx')
    const silent = await built(putEffect(p, { ...sfx, shape: { gainPercent: 0 } }))
    assert.equal(assetStatus(silent, path).ready, false)
    const edited = await built(putEffect(silent, { ...sfx, pitchHz: 760 }))
    const restored = await restore(await backup({ ...edited, assetCourse: 3 }))
    assert.equal(restored.assetCourse, 3)
    assert.ok(assetStatus(restored, path).ready)
    assert.equal(restored.assets.length, 5)
    await assert.rejects(restore(await backup({ ...p, labCourse: 1 })), /에셋 과정/)
  } finally {
    fetch.mock.restore()
  }
})

test('rotations, mirrors and shifts preserve alpha and undoable frames', async () => {
  const { strip, frame, transformStrip } = await import('../src/project/art.ts')
  const { blank, png } = await import('../src/project/png.ts')
  const image = blank(3, 2)
  image.data.set([30, 40, 50, 150], 4)
  const doc = strip('animation', 'assets/test.png', png(image))
  doc.frames.push(frame(png(image)))
  const flipped = transformStrip(doc, 1, false, 'flipY')
  assert.equal(flipped.frames[0], doc.frames[0])
  assert.equal(raster(flipped.frames[1].bytes).data[19], 150)
  assert.throws(() => transformStrip(doc, 1, true, 'up'), /잘려요/)
  const turned = transformStrip(doc, 1, false, 'rotate')
  assert.deepEqual([turned.w, turned.h], [2, 3])
  for (const f of turned.frames) assert.equal(raster(f.bytes).data[15], 150)
  assert.equal(raster(doc.frames[1].bytes).data[7], 150)
})
