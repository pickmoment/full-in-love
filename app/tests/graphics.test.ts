import { test } from 'node:test'
import assert from 'node:assert/strict'
import { backup, restore } from '../src/archive/backup.ts'
import { game } from '../src/build/game.ts'
import {
  artEntry,
  frame,
  putArt,
  readArt,
  strip,
  transformStrip,
  validateStrip,
  type Strip,
} from '../src/project/art.ts'
import {
  checkDesign,
  designFor,
  enlarge,
  illustration,
  subjects,
  type Purpose,
} from '../src/project/illustration.ts'
import { project, file, encode, decode } from '../src/project/model.ts'
import { png, raster } from '../src/project/png.ts'
import { resizeStrip } from '../src/project/resample.ts'

const empty = () => project('이미지', [file('main.lua', encode(''))])

test('Generators are deterministic and integer scaling keeps transparent pixel edges', () => {
  for (const purpose of Object.keys(subjects) as Purpose[]) {
    const settings = designFor(purpose)
    const designs = subjects[purpose].styles.map((_, style) => {
      const d = { ...settings, style }
      const original = illustration(d)
      assert.deepEqual(illustration(d), original)
      assert.notDeepEqual(illustration({ ...d, palette: 2 }), original)
      const scaled = enlarge(original, 2)
      assert.equal(scaled.width, original.width * 2)
      assert.equal(scaled.height, original.height * 2)
      for (let x = 0; x < original.width; x += 7) {
        const j = (scaled.width + 2 * x + 1) * 4
        assert.deepEqual(scaled.data.slice(j, j + 4), original.data.slice(4 * x, 4 * x + 4))
      }
      return png(original)
    })
    assert.notDeepEqual(designs[0], designs[1])
    assert.notDeepEqual(designs[0], designs[2])
  }
  assert.throws(() => checkDesign({ ...designFor('icon'), seed: -1 }))
  assert.throws(() => checkDesign({ ...designFor('background'), scale: 5000 }))
  assert.throws(() => checkDesign({ ...designFor('texture'), style: 3 }))
})

test('A painting retains original generator settings and manual edits across backup and game export', async () => {
  const design = { ...designFor('background'), scale: 2, palette: 2, style: 1, seed: 854 }
  const image = enlarge(illustration(design), design.scale)
  image.data.set([0, 1, 2, 0])
  const doc = { ...strip('pixel', 'assets/lake.png', png(image)), design }
  const restored = await restore(await backup(putArt(empty(), doc)))
  const result = readArt(restored, artEntry(restored, restored.assets[0]))
  assert.ok(result.kind === 'pixel')
  assert.deepEqual(result.design, design)
  const files = await game(restored)
  assert.deepEqual(raster(files[doc.path]), image)
  assert.ok(!Object.keys(files).some((path) => path.includes('pixel.json')))
})

test('Animation carries per-frame pivots and boxes across backup, game, rotations and aspect-padded resizing', async () => {
  const clip = strip('animation', 'assets/run.png')
  const box = { x: 3, y: 5, w: 9, h: 10 }
  const anchor = { x: 2, y: 21 }
  clip.frames.push({ ...frame(clip.frames[0].bytes), pivot: anchor, hitbox: box })
  const restored = await restore(await backup(putArt(empty(), clip)))
  const result = readArt(restored, artEntry(restored, restored.assets[0]))
  assert.ok(result.kind === 'animation')
  assert.deepEqual(result.frames, clip.frames)
  const lua = decode((await game(restored))['assets/run_frames.lua'])
  assert.match(lua, /pivotX = 16, pivotY = 32/)
  assert.match(lua, /pivotX = 2, pivotY = 21, hitbox = \{ x = 3, y = 5, w = 9, h = 10 \}/)
  assert.equal(lua.match(/hitbox/g)?.length, 1)
  const resized = resizeStrip(result, { width: 80, height: 64 }, 'nearest')
  assert.deepEqual(resized.frames[1].pivot, { x: 12, y: 42 })
  assert.deepEqual(resized.frames[1].hitbox, { x: 14, y: 10, w: 18, h: 20 })
  assert.equal(resized.frames[0].pivot, undefined)
  const rotated = transformStrip(resized, 1, false, 'rotate')
  assert.deepEqual(rotated.frames[1].pivot, { x: 22, y: 12 })
  assert.deepEqual(rotated.frames[1].hitbox, { x: 34, y: 14, w: 20, h: 18 })
  assert.deepEqual(transformStrip(result, 1, false, 'flipX').frames[1].hitbox, { ...box, x: 20 })
  for (const bad of [
    { pivot: { x: NaN, y: 0 } },
    { hitbox: { ...box, x: -1 } },
    { hitbox: { ...box, w: 0 } },
    { hitbox: { ...box, y: 30 } },
  ]) {
    const invalid: Strip = { ...clip, frames: [{ ...clip.frames[1], ...bad }] }
    assert.throws(() => validateStrip(invalid))
  }
})
