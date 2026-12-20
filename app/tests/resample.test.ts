import assert from 'node:assert/strict'
import { test } from 'node:test'
import { blank, png, raster } from '../src/project/png.ts'
import { frame, putArt, strip, validateStrip } from '../src/project/art.ts'
import { built } from '../src/project/generation.ts'
import { decode, project } from '../src/project/model.ts'
import { longSide, proportionalSize, resample, resizeStrip } from '../src/project/resample.ts'

test('linked sizes use original ratio in either direction and preserve at least one pixel', () => {
  assert.deepEqual(longSide(blank(12, 8), 8), { width: 8, height: 5 })
  assert.deepEqual(proportionalSize(blank(9, 12), 'height', 16), { width: 12, height: 16 })
  assert.deepEqual(longSide(blank(1, 300), 16), { width: 1, height: 16 })
  const image = blank(2, 3)
  image.data.fill(255)
  assert.ok(resample(image, longSide(image, 8)).data.every((v) => v === 255))
})

test('downscaling uses alpha-weighted fractional coverage and nearest retains exact colors', () => {
  const image = blank(3, 1)
  image.data.set([210, 20, 25, 255, 0, 0, 255, 0, 15, 150, 45, 120])
  const before = image.data.slice()
  const size = { width: 2, height: 1 }
  assert.deepEqual([...resample(image, size).data], [210, 20, 25, 170, 15, 150, 45, 80])
  assert.deepEqual([...resample(image, size, 'nearest').data], [210, 20, 25, 255, 15, 150, 45, 120])
  assert.deepEqual([...resample(image, size, 'auto', 2).data], [255, 0, 0, 170, 0, 255, 0, 80])
  assert.deepEqual(image.data, before)
  assert.equal(resample(image, image), image)
})

test('enlarging keeps sharp blocks with centered transparent padding on either axis', () => {
  const image = blank(2, 1)
  image.data.set([255, 0, 0, 123, 0, 255, 0, 255])
  const out = resample(image, { width: 4, height: 4 })
  assert.deepEqual(
    [...out.data.slice(16, 32)],
    [255, 0, 0, 123, 255, 0, 0, 123, 0, 255, 0, 255, 0, 255, 0, 255],
  )
  assert.deepEqual(out.data.slice(16, 32), out.data.slice(32, 48))
  assert.ok(!out.data.slice(0, 16).some(Boolean) && !out.data.slice(48).some(Boolean))
  assert.deepEqual(resample(image, { width: 6, height: 1 }).data.slice(8, 16), image.data)
})

test('animation resize, insert and replacement keep frame identity and regenerate the whole sheet', async () => {
  const first = blank(2, 1)
  first.data.set([255, 40, 20, 100])
  const doc = strip('animation', 'assets/run.png', png(first))
  doc.frames.push(frame(png(blank(2, 1))))
  doc.fps = 9
  doc.loop = false
  const size = { width: 6, height: 3 }
  const resized = resizeStrip(doc, size, 'auto')
  assert.equal(resized.fps, 9)
  assert.equal(resized.loop, false)
  assert.deepEqual(
    resized.frames.map((f) => f.id),
    doc.frames.map((f) => f.id),
  )
  assert.equal(raster(doc.frames[0].bytes).width, 2)
  assert.equal(resizeStrip(doc, first, 'auto'), doc)
  const added = resizeStrip(resized, size, 'auto', { image: blank(6, 3), index: 0, insert: true })
  assert.equal(added.frames[2], resized.frames[1])
  const next = resizeStrip(added, size, 'auto', { image: resample(first, size), index: 1, insert: false })
  assert.equal(next.frames[1].id, added.frames[1].id)
  validateStrip(next)
  const p = await built(putArt(project('run', []), next))
  const sheet = raster(p.files.find((f) => f.path === doc.path)!.data)
  assert.equal(sheet.width, 18)
  assert.equal(sheet.height, 3)
  assert.equal(sheet.data[4 * 6 + 3], 100)
  assert.equal(sheet.data[4 * 12 + 3], 0)
  assert.match(
    decode(p.files.find((f) => f.path === 'assets/run_frames.lua')!.data),
    /x = 12, y = 0, w = 6, h = 3/,
  )
  assert.throws(() => resizeStrip(doc, { width: 4097, height: 1 }, 'auto'), /8192/)
  assert.throws(() => resample(first, { width: 0, height: 1 }), /양의 정수/)
  assert.throws(() => resample(first, { width: 4096, height: 4096 }), /4194304/)
})
