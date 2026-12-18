import 'fake-indexeddb/auto'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { unzipSync, zipSync } from 'fflate'
import { game } from '../src/build/game.ts'
import { analyze, propose } from '../src/analysis/lua.ts'
import { backup, restore } from '../src/archive/backup.ts'
import { blank, brushBounds, dimensions, fill, line, png, raster, shape } from '../src/project/png.ts'
import {
  bounds,
  built,
  buildGroup,
  frame,
  generateArt,
  indexAt,
  publish,
  putArt,
  readStrip,
  reorder,
  scene,
  scenePath,
  sourceFiles,
  strip,
  type Strip,
} from '../src/project/art.ts'
import { change, decode, encode, file, paths, project, sha, type Bytes } from '../src/project/model.ts'
import { story } from '../src/project/story.ts'
import { metaPath, type Manifest } from '../src/project/manifest.ts'
import { write, read } from '../src/storage/database.ts'
import { Session } from '../src/storage/session.ts'
import { viewport, windowPoint } from '../src/runtime/viewport.ts'
import { vectors } from './fixtures/viewports.ts'

const demo = () => story(async (path) => new Uint8Array(readFileSync(path)))
const empty = () => project('art', [file('main.lua', encode(''))])
const clip = (): Strip => ({
  ...strip('animation', 'assets/run.png'),
  fps: 4,
  frames: [11, 22, 0].map((c) => {
    const r = blank()
    if (c) r.data.set([c, 0, 0, 50])
    return frame(png(r))
  }),
})
test('M3-02,03 exact RGBA, 4-way fill, transparent and interpolated strokes', () => {
  const r = blank(3, 3)
  r.data.set([1, 2, 3, 80])
  r.data.set([1, 2, 3, 80], 16)
  r.data.set([1, 2, 3, 81], 4)
  fill(r, { x: 0, y: 0 }, [3, 2, 1, 255])
  assert.equal(r.data[0], 3)
  assert.equal(r.data[16], 1)
  assert.equal(r.data[4], 1)
  line(r, { x: 0, y: 2 }, { x: 2, y: 2 }, [12, 13, 14, 0])
  assert.deepEqual([...r.data.slice(28, 32)], [12, 13, 14, 0])
  fill(r, { x: 0, y: 2 }, [12, 13, 14, 0])
  assert.deepEqual(raster(png(r)), r)
  const irregular = blank(37, 13)
  irregular.data.set([255, 1, 53, 3])
  const data = png(irregular)
  assert.deepEqual(raster(data), irregular)
  data[45] ^= 1
  assert.throws(() => raster(data), /37×13/)
  assert.throws(() => dimensions(32, 32, 257), /1장/)
  assert.throws(() => blank(65535, 65535))
})
test('Shared paint brush clipping and reversible inclusive shape bounds preserve exact RGBA', () => {
  const color = [41, 87, 155, 93]
  const origin = { x: 0, y: 0 }
  const brush = blank(5, 4)
  assert.deepEqual(brushBounds(brush, origin, 3), { left: 0, right: 1, top: 0, bottom: 1 })
  line(brush, origin, { x: 3, y: 0 }, color, 3)
  assert.deepEqual([...brush.data.slice(0, 40)], Array(10).fill(color).flat())
  assert.ok(brush.data.slice(40).every((value) => value === 0))
  line(brush, { x: 3, y: 0 }, { x: 3, y: 0 }, [0, 0, 0, 0], 2)
  assert.deepEqual([...brush.data.slice(12, 20)], Array(8).fill(0))

  const mask = (image: ReturnType<typeof blank>) =>
    Array.from({ length: image.height }, (_, y) =>
      Array.from({ length: image.width }, (_, x) =>
        image.data[4 * (y * image.width + x) + 3] ? '#' : '.',
      ).join(''),
    )
  const rectangle = blank(5, 5)
  shape(rectangle, { x: 3, y: 3 }, { x: 1, y: 1 }, color, 'rectangle', false)
  assert.deepEqual(mask(rectangle), ['.....', '.###.', '.#.#.', '.###.', '.....'])
  const end = { x: 4, y: 4 }
  const outline = blank(5, 5)
  shape(outline, end, origin, color, 'ellipse', false)
  assert.deepEqual(mask(outline), ['.###.', '#...#', '#...#', '#...#', '.###.'])
  const filled = blank(5, 5)
  shape(filled, origin, end, color, 'ellipse', true)
  assert.deepEqual(mask(filled), ['.###.', '#####', '#####', '#####', '.###.'])
  assert.deepEqual([...raster(png(filled)).data.slice(48, 52)], color)
  const degenerate = blank(5, 1)
  shape(degenerate, { x: 0, y: 0 }, { x: 4, y: 0 }, color, 'ellipse', false)
  assert.deepEqual(mask(degenerate), ['#####'])
})
test('M3-04 same-ID ownership conversion, path conflict, reservation and restoration during build', async () => {
  const source = file('image.png', png(blank()))
  const main = file('main.lua', encode('local img = love.graphics.newImage("image.png")'))
  const p = project('image', [main, source])
  const d = strip('pixel', source.path, source.data)
  assert.throws(() => putArt(p, d), /경로 충돌/)
  assert.throws(() => putArt(p, { ...d, path: 'IMAGE.png' }), /경로 충돌/)
  const pending = putArt(p, d, source)
  assert.equal(pending.revision, 2)
  assert.equal(source.owner, 'user')
  assert.throws(() => change(pending, null, { path: source.path, data: source.data }), /경로 충돌/)
  for (const next of [await built(pending), await restore(await backup(pending))]) {
    assert.equal(next.files.find((f) => f.id === source.id)?.owner, 'generated')
    assert.deepEqual((await game(next))[main.path], main.data)
  }
})
test('M3-05~07 sheet, Lua, duration and limits', async () => {
  const a = clip(),
    d = reorder(a, a.frames[2].id, 1)
  assert.equal(d.frames[1], a.frames[2])
  const p = empty()
  for (const fps of [Infinity, Number.MIN_VALUE, 0, -1, NaN]) assert.throws(() => putArt(p, { ...a, fps }))
  assert.throws(() => putArt(p, { ...a, frames: [] }))
  assert.throws(() => putArt(p, { ...a, frames: [...a.frames, a.frames[0]] }))
  assert.throws(() => putArt(p, { ...a, frames: [frame(png(blank(10, 9)))] }), /32×32.*10×9/)
  assert.deepEqual(
    [0, 0.25, 0.5, 0.75].map((t) => indexAt(d, t)),
    [0, 1, 2, 0],
  )
  assert.equal(indexAt({ ...d, loop: false }, 0.75), 2)
  const ready = await built(putArt(p, d))
  const files = await game(ready)
  const sheet = raster(files[d.path])
  assert.deepEqual([sheet.width, sheet.height], [96, 32])
  assert.deepEqual(
    [0, 1, 2].map((i) => sheet.data[4 * i * 32]),
    [11, 0, 22],
  )
  const table = decode(files['assets/run_frames.lua'])
  assert.match(table, /x = 64, y = 0, w = 32, h = 32/)
  assert.match(table, /pivotX = 16, pivotY = 32/)
  assert.equal(table.match(/duration = 0.25/g)?.length, 3)
  const proposal = propose(
    ready,
    p.files[0],
    'load',
    ready.files.find((f) => f.path === d.path),
  )
  assert.match(proposal.after!, /require\("assets.run_frames"\)/)
  assert.ok(!analyze({ source: proposal.after!, path: 'main.lua', paths: paths(ready) }).error)
  assert.equal(decode(p.files[0].data), '')
})
test('M3-08 placement is editor-only, rename keeps ID, deletion never reconnects by name', async () => {
  const p = await demo(),
    doc = scene(p),
    hero = { ...doc.items[1], x: 320, y: 180 }
  assert.deepEqual(bounds(hero, 32, 32), { left: 304, top: 148, width: 32, height: 32 })
  assert.deepEqual(bounds({ ...hero, scale: 2 }, 32, 32), { left: 288, top: 116, width: 64, height: 64 })
  const bg = p.files.find((f) => f.id === doc.items[0].assetId)!
  const renamed = change(p, bg.id, { path: 'night.png', data: bg.data })
  assert.equal(scene(renamed).items[0].assetId, bg.id)
  assert.equal(scene(renamed).items[0].lastPath, 'night.png')
  const replaced = change(change(renamed, bg.id), null, { path: 'night.png', data: bg.data })
  assert.ok(!replaced.files.find((f) => f.id === scene(replaced).items[0].assetId))
  assert.ok(!(scenePath in (await game(p))))
})
test('M3-10 shared vectors and CSS outside content', () => {
  assert.equal(vectors.length, 80)
  for (let i = 0; i < vectors.length; i += 10) {
    assert.deepEqual(vectors[i].result, { x: 320, y: 180 })
    assert.deepEqual(vectors[i + 1].result, { x: 0, y: 0 })
    assert.ok(vectors.slice(i + 2, i + 5).every((v) => v.result))
    assert.ok(vectors.slice(i + 5, i + 9).every((v) => !v.result))
  }
  const screen = { width: 1024, height: 768, integer: false }
  const v = viewport(screen)
  assert.equal(v.logical(0, 95), undefined)
  assert.equal(v.logical(0, 672), undefined)
  assert.deepEqual(v.logical(0, 96), { x: 0, y: 0 })
  assert.equal(viewport({ width: 360, height: 800, integer: true }).fallback, true)
  const rect = { left: 51, top: 10, width: 640, height: 360 } as DOMRect
  assert.deepEqual(windowPoint(rect, screen, 371, 190), { x: 512, y: 384 })
  assert.ok(windowPoint(rect, screen, 55, 190)!.x < 0)
})
test('M3-13 failed final output never publishes partial bytes; stale result cannot replace new source or Lua', async () => {
  const a = clip(),
    p = putArt(empty(), a),
    group = p.assets[0]
  const failure = await buildGroup(p, group, async (g, s) => ({
    [a.path]: (await generateArt(g, s))[a.path],
  }))
  const failed = publish(p, group, failure)
  assert.equal(failed.assets[0].status, 'failed')
  assert.ok(!failed.files.some((f) => f.owner === 'generated'))
  await assert.rejects(game(failed), /run_frames.lua/)
  assert.throws(() => change(failed, null, { path: 'assets/run_frames.lua', data: encode('') }))
  const next = putArt(failed, { ...a, fps: 6 })
  assert.equal(publish(next, group, failure), next)
  const run = game(next)
  const later = putArt(next, { ...a, fps: 12 })
  const job = buildGroup(later, later.assets[0])
  const edited = change(later, later.files[0].id, { path: 'main.lua', data: encode('return 30') })
  const result = await game(publish(edited, later.assets[0], await job))
  assert.equal(decode(result['main.lua']), 'return 30')
  assert.match(decode(result['assets/run_frames.lua']), /fps = 12/)
  assert.match(decode((await run)['assets/run_frames.lua']), /fps = 6/)
})
test('M3-14,15 pending save, quota, conflict, missing outputs and invalid sources', async () => {
  const p = await demo(),
    a = p.assets[0]
  const d = readStrip(a, sourceFiles(p, a))
  const changed = putArt(p, { ...d, loop: false, fps: 2 })
  const first = await write(p)
  await write(changed, first.headId)
  const conflict = new Session(changed, first)
  assert.equal(await conflict.flush(), false)
  assert.ok(conflict.conflict)
  const full = new Session(changed, undefined, async () => {
    throw new DOMException('full', 'QuotaExceededError')
  })
  assert.equal(await full.flush(), false)
  const recovered = await restore(await backup(full.project))
  assert.notEqual(recovered.projectId, p.projectId)
  assert.deepEqual(await game(recovered), await game((await read(p.projectId)).project))
  const expected = await game(changed)
  const files = unzipSync(await backup(recovered))
  delete files[a.outputPaths[0]]
  files[a.outputPaths[1]] = encode('broken')
  const packed = () => new Uint8Array(zipSync(files))
  assert.deepEqual(await game(await restore(packed())), expected)
  for (const path of [a.sourcePaths[0], scenePath]) {
    const saved = files[path],
      meta = files[metaPath]
    const manifest: Manifest = JSON.parse(decode(meta as Bytes))
    const bytes = encode('{"schemaVersion":1}')
    files[path] = bytes
    const hash = await sha(bytes)
    manifest.files.find((f) => f.path === path)!.hash = hash
    if (path !== scenePath) manifest.assets[0].sourceHashes[path] = hash
    files[metaPath] = encode(JSON.stringify(manifest))
    await assert.rejects(restore(packed()), /원본|animation.json/)
    files[path] = saved
    files[metaPath] = meta
  }
})
