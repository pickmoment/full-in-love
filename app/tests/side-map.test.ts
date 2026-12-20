import assert from 'node:assert/strict'
import test from 'node:test'
import {
  cameraX,
  jumpPath,
  makeSideMap,
  mapIssues,
  startRun,
  stepRun,
  validateSideMap,
  type SideMap,
} from '../src/project/side-map.ts'

test('side maps keep a playable empty road and an independent three-screen coast', () => {
  const plain = makeSideMap('blank')
  const coast = makeSideMap()
  for (const d of [plain, coast]) {
    validateSideMap(d)
    assert.deepEqual(mapIssues(d), [])
  }
  assert.equal(cameraX(plain, 640), 0)
  assert.deepEqual(
    [0, 240, 240.7, 860, 1920].map((x) => cameraX(coast, x)),
    [0, 0, 1, 620, 1280],
  )
  const player = startRun(plain)
  for (let i = 0; i < 5 * 60; i++) stepRun(plain, player, 1, false, 1 / 60)
  assert.ok(player.won)
  assert.equal(player.falls, 0)
  assert.deepEqual(player.collected, [])
  coast.platforms.length = 0
  assert.equal(makeSideMap().platforms.length, 6)
})

test('malformed map geometry, movement settings and duplicate IDs are rejected before serialization', () => {
  const cases: ((d: SideMap) => void)[] = [
    (d) => (d.width = 639),
    (d) => (d.fallY = 359),
    (d) => (d.speed = NaN),
    (d) => (d.jump = Infinity),
    (d) => (d.gravity = 0),
    (d) => (d.platforms[0].w = 0),
    (d) => (d.platforms[0].y = 220.5),
    (d) => (d.platforms.at(-1)!.w += 1),
    (d) => (d.markers[0].x = -1),
    (d) => (d.markers[0].y = 361),
    (d) => (d.markers[0].id = 'space here'),
    (d) => (d.markers[1].id = d.markers[2].id),
    (d) => (d.platforms[0].id = d.markers[2].id),
    (d) => (d.markers[0].type = 'boat' as never),
    (d) => (d.platforms[0] = null as never),
    (d) => (d.markers = Array.from({ length: 513 }, (_, i) => ({ ...d.markers[0], id: 'm' + i }))),
  ]
  for (const change of cases) {
    const d = makeSideMap()
    change(d)
    assert.throws(() => validateSideMap(d))
  }
})

test('an unfinished edit can be saved and its unsupported or extra markers can be located', () => {
  const d = makeSideMap()
  d.markers = d.markers.filter((m) => m.type !== 'start')
  d.markers.push({ id: 'second', type: 'goal', x: 1820, y: 220 })
  d.markers.find((m) => m.type === 'flag')!.x = 550
  validateSideMap(d)
  const problems = mapIssues(d)
  assert.match(problems[0].message, /시작점/)
  assert.deepEqual(
    problems.map((issue) => ('id' in issue ? issue.id : issue.missing)),
    ['start', 'second', 'flag'],
  )
  d.markers = []
  assert.deepEqual(
    mapIssues(d).map((i) => 'missing' in i && i.missing),
    ['start', 'goal'],
  )
})

test('the coast is traversable on both routes at 30, 60 and 120 fps with one-way platforms', () => {
  const d = makeSideMap()
  const original = structuredClone(d)
  for (const fps of [30, 60, 120]) {
    for (const high of [false, true]) {
      const r = startRun(d)
      const jumps = high ? [500, 920, 1140, 1260, 1540] : [500, 920, 1260, 1540]
      let vertical = false
      for (let i = 0; i < 20 * fps && !r.won; i++) {
        const jump = r.grounded && r.x === jumps[0]
        if (jump) vertical = jumps.shift() === 1140
        stepRun(d, r, vertical ? 0 : 1, jump, 1 / fps)
        if (r.support === 'high') vertical = false
      }
      assert.deepEqual(jumps, [])
      assert.equal(r.won, true)
      assert.equal(r.falls, 0)
      assert.equal(r.checkpoint, 'flag')
      assert.deepEqual(r.collected, high ? ['gem-a', 'gem-b', 'gem-c'] : ['gem-a', 'gem-b'])
      const last = structuredClone(r)
      stepRun(d, r, -1, true, 0.2)
      assert.deepEqual(r, last)
    }
  }
  assert.deepEqual(d, original)
})

test('predicted jumps follow live movement, including a missed gap and a vertical landing', () => {
  const d = makeSideMap()
  const at = { x: 500, y: 220 }
  const path = jumpPath(d, at, 1)
  const r = startRun(d, at)
  assert.equal(path.landed, 'flag-road')
  assert.equal(jumpPath(d, { x: 1140, y: 180 }, 0).landed, 'high')
  assert.equal(jumpPath(d, { x: 600, y: 220 }, -1).landed, 'beach')
  for (const [i, p] of path.points.slice(1).entries()) {
    stepRun(d, r, 1, i === 0 || i === 28, 1 / 120)
    assert.deepEqual({ x: r.x, y: r.y }, p)
  }
  const next = d.platforms[1]
  next.x += 100
  next.w -= 100
  assert.equal(jumpPath(d, at, 1).landed, undefined)
  const local = startRun(d, at)
  for (let i = 0; i < 240 && local.falls === 0; i++) stepRun(d, local, 1, i === 0, 1 / 120)
  assert.equal(local.falls, 1)
  assert.deepEqual(local.spawn, at)
  assert.equal(local.x, at.x)
  assert.equal(local.checkpoint, '')
})

test('a fall preserves collected gems, resets jump input and returns to the most recent flag', () => {
  const d = makeSideMap()
  const r = startRun(d)
  for (let i = 0; i < 600 && !r.falls; i++) stepRun(d, r, 1, false, 1 / 60)
  assert.equal(r.falls, 1)
  assert.deepEqual({ x: r.x, y: r.y }, { x: 100, y: 220 })
  assert.deepEqual(r.collected, ['gem-a'])
  for (let i = 0; i < 600 && r.falls < 2; i++) stepRun(d, r, 1, r.x === 500, 1 / 60)
  assert.equal(r.falls, 2)
  assert.deepEqual(r.collected, ['gem-a', 'gem-b'])
  assert.equal(r.x, 860)
  assert.equal(r.support, 'flag-road')
  assert.equal(r.buffer, 0)
  assert.equal(r.vy, 0)
  assert.deepEqual(startRun(d).collected, [])
})

test('grace and input buffers work at the edge and just before landing, even for partial timesteps', () => {
  const d = makeSideMap()
  const r = startRun(d, { x: 520, y: 220 })
  stepRun(d, r, 1, false, 0.075)
  assert.equal(r.grounded, false)
  stepRun(d, r, 1, true, 1 / 240)
  assert.ok(r.vy > 0)
  stepRun(d, r, 1, false, 1 / 240)
  assert.ok(r.vy < 0)
  for (let i = 0; i < 105; i++) stepRun(d, r, 1, false, 1 / 120)
  assert.ok(r.vy > 0)
  stepRun(d, r, 1, true, 0.1)
  assert.ok(r.vy < 0)
})

test('a world-space click target stops at the closest step and clears on keyboard input or fall', () => {
  const d = makeSideMap()
  const r = startRun(d)
  r.target = 401.25
  for (let i = 0; i < 12; i++) stepRun(d, r, 0, false, 0.25)
  assert.equal(r.x, 401)
  assert.equal(r.target, undefined)
  assert.equal(cameraX(d, r.x), 161)
  r.target = 10
  stepRun(d, r, 1, false, 1 / 60)
  assert.equal(r.target, undefined)
  assert.equal(r.x, 403)
  r.target = 1000
  for (let i = 0; i < 10; i++) stepRun(d, r, 0, false, 0.25)
  assert.equal(r.falls, 1)
  assert.equal(r.target, undefined)
  assert.equal(r.x, 100)
})
