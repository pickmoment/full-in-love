import { built } from '../src/project/generation.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { makeSideMap, validateSideMap } from '../src/project/side-map.ts'
import { dragMap, pick, placeMarker, type Drag } from '../src/workspace/side-tools.ts'
import { project, file, encode } from '../src/project/model.ts'
import { makeKit, putKit } from '../src/project/kit.ts'
import { proposeKitUsage } from '../src/recipes/kit-usage.ts'

test('drawing either way and resizing preserve the fixed edge and map limits', () => {
  const data = makeSideMap()
  const piece = data.platforms[1]
  const drag: Drag = {
    action: 'draw',
    from: piece,
    piece: { ...piece, id: 'new' },
    camera: 0,
    pointer: 0,
    data,
  }
  const to = (x: number) => ({ x, y: 220 })
  assert.deepEqual(dragMap(drag, to(421), 20, false).platforms.at(-1), { ...drag.piece, x: 420, w: 160 })
  assert.deepEqual(dragMap(drag, to(701), 1, false).platforms.at(-1), { ...drag.piece, w: 121 })
  drag.piece = piece
  drag.action = 'left'
  const left = dragMap(drag, to(680), 20, true)
  assert.deepEqual(left.platforms[1], { ...piece, x: 680, w: 260 })
  assert.equal(left.markers, data.markers)
  drag.action = 'right'
  const max = dragMap(drag, to(2400), 20, true)
  assert.equal(max.platforms[1].w, data.width - piece.x)
  assert.equal(dragMap(drag, to(-900), 20, true).platforms[1].w, 10)
  validateSideMap(max)
})

test('only markers resting on the moved ledge travel with it, unless locked', () => {
  const data = makeSideMap()
  const piece = data.platforms[1]
  const drag: Drag = { action: 'move', from: piece, piece, camera: 320, pointer: 1, data }
  const point = { x: 620, y: 200 }
  const moved = dragMap(drag, point, 20, true)
  assert.deepEqual(
    moved.markers.filter((m) => m.id === 'flag' || m.id === 'gem-b'),
    [
      { id: 'gem-b', type: 'gem', x: 800, y: 186 },
      { id: 'flag', type: 'flag', x: 900, y: 200 },
    ],
  )
  assert.equal(moved.markers[0], data.markers[0])
  assert.equal(dragMap(drag, point, 20, false).markers, data.markers)
  assert.deepEqual(data, makeSideMap())
  validateSideMap(moved)
})

test('stacked platforms have distinct snap targets and locked objects do not block selection', () => {
  const d = makeSideMap()
  assert.deepEqual(placeMarker(d, 'flag', { x: 1141, y: 166 }, 20), { x: 1140, y: 180 })
  assert.deepEqual(placeMarker(d, 'gem', { x: 1141, y: 88 }, 20), { x: 1140, y: 86 })
  const point = { x: 1140, y: 86 }
  assert.equal(pick(d, point, true, true, 16)?.id, 'gem-c')
  assert.equal(pick(d, point, true, false, 16)?.id, 'high')
  assert.equal(pick(d, point, false, false, 16), undefined)
})

test('side map usage respects the existing mouse callback signature', async () => {
  for (const args of ['mx, my, button', 'x, y', 'x, y, button, istouch']) {
    const p = project('해변', [
      file('main.lua', encode('function love.mousepressed(' + args + ') print(42) end')),
    ])
    const doc = makeKit(p, 'side', 'assets/coast.lua')
    const result = proposeKitUsage(await built(putKit(p, doc)), p.files[0], doc)
    if (args.startsWith('x, y, button')) {
      assert.match(result.after!, /print\(42\)\s+coast:mousepressed\(x, y, button\)/)
      assert.equal(result.after!.match(/function love.mousepressed/g)?.length, 1)
    } else {
      assert.equal(result.after, undefined)
      assert.match(result.reason!, /mousepressed/)
    }
  }
})
