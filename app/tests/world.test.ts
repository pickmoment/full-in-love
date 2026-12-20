import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { parse } from '../src/recipes/merge.ts'
import { project, file, change } from '../src/project/model.ts'
import { blank, png } from '../src/project/png.ts'
import { putArt, strip, frame, built, scene, tableLua } from '../src/project/art.ts'
import {
  cameraAt,
  makeWorld,
  paintWorld,
  terrainFor,
  validateWorld,
  worldDependencies,
  worldLua,
} from '../src/project/world.ts'

const empty = project('월드 테스트', [])
test('world presets reproduce terrain, have passable starts and connected dungeon floors', () => {
  for (const preset of ['world', 'dungeon', 'scene']) {
    const d = makeWorld(empty, preset)
    validateWorld(d)
    assert.deepEqual(makeWorld(empty, preset), d)
    assert.equal(d.blocked[Math.floor(d.start.y / 20)][Math.floor(d.start.x / 20)], '0')
    parse(worldLua(d))
    if (preset === 'dungeon') {
      const flood = paintWorld(d, 'fill', 1, Math.floor(d.start.x / 20), Math.floor(d.start.y / 20))
      assert.ok(flood.terrain.every((row) => !row.includes('6')))
    }
  }
  assert.notDeepEqual(terrainFor(48, 27, 100, 'world').terrain, terrainFor(48, 27, 101, 'world').terrain)
  const max = { ...makeWorld(empty), ...terrainFor(160, 120, 999999, 'dungeon') }
  validateWorld(max)
  assert.deepEqual(cameraAt(max, -1, -1), { x: 0, y: 0 })
  assert.deepEqual(cameraAt(max, 9999, 9999), { x: 2560, y: 2040 })
})
test('terrain and collision edits are immutable with interpolated strokes and four-neighbour fill', () => {
  const d = makeWorld(empty, 'scene')
  const line = paintWorld(d, 'paint', 3, 3, d.rows - 1, { x: 3, y: 0 })
  assert.ok(d.terrain.every((row) => row === '0'.repeat(d.cols)))
  assert.ok(line.terrain.every((row) => row[3] === '3'))
  assert.ok(line.blocked.every((row) => row[3] === '1'))
  const filled = paintWorld(line, 'fill', 4, 0, 0)
  assert.ok(filled.terrain.every((row) => row.startsWith('44430')))
  assert.ok(filled.blocked.every((row) => row.startsWith('11110')))
  const pass = paintWorld(filled, 'clear', 0, 1, 0)
  assert.deepEqual(pass.terrain, filled.terrain)
  assert.equal(pass.blocked[0].slice(0, 5), '10110')
  assert.equal(paintWorld(pass, 'clear', 0, 1, 0), pass)
  assert.equal(paintWorld(pass, 'block', 0, -1, 0), pass)
  assert.deepEqual(paintWorld(pass, 'block', 0, 1, 0), filled)
})
test('world rejects invalid tile paths, sizes, masks, positions and scales', () => {
  const d = makeWorld(empty)
  for (const invalid of [
    { ...d, cols: 33 },
    { ...d, rows: -1 },
    { ...d, camera: { x: 321, y: 0 } },
    { ...d, start: { x: -1, y: 0 } },
    { ...d, tiles: d.tiles.map((t) => ({ ...t, path: '../outside.png' })) },
    { ...d, tiles: d.tiles.map((t) => ({ ...t, size: 0 })) },
    { ...d, blocked: d.blocked.map((s) => '2' + s.slice(1)) },
    { ...d, terrain: d.terrain.map((s) => '9' + s.slice(1)) },
    {
      ...d,
      objects: [
        { path: 'ok.png', role: 'character' as const, x: 0, y: 0, pivotX: 0, pivotY: 0, frames: 2, scale: 0 },
      ],
    },
    { ...d, exits: [{ target: 'door', x: 960, y: 0 }] },
  ])
    assert.throws(() => validateWorld(invalid))
})
test('legacy placements import separately, honor renamed paths and can play or freeze animations', async () => {
  const backdrop = file('background.png', png(blank()))
  const doc = strip('animation', 'assets/hero.png')
  doc.frames.push(frame(png(blank())))
  let p = await built(putArt(project('산책', [backdrop]), doc))
  const hero = p.files.find((f) => f.path === doc.path)!
  p = putArt(p, {
    kind: 'scene',
    items: [backdrop, hero].map((f, i) => ({
      id: 'item' + i,
      assetId: f.id,
      lastPath: f.path,
      role: i ? 'character' : 'background',
      x: 123 + i,
      y: 125,
      pivotX: 16,
      pivotY: 32,
      scale: 1.5,
    })),
  })
  p = change(p, backdrop.id, { path: 'sky.png', data: backdrop.data })
  const d = makeWorld(p, 'scene')
  validateWorld(d)
  assert.equal(d.objects[0].path, 'sky.png')
  assert.equal(d.objects[1].frames, 2)
  d.tiles[1].path = 'sky.png'
  assert.equal(d.objects[1].animated, true)
  assert.deepEqual(worldDependencies(d), ['sky.png', 'assets/hero.png', 'assets/hero_frames.lua'])
  assert.match(worldLua(d), /require\("assets.hero_frames"\)/)
  d.objects[1].animated = false
  assert.deepEqual(worldDependencies(d), ['sky.png', 'assets/hero.png'])
  assert.doesNotMatch(worldLua(d), /assets.hero_frames/)

  d.objects[1].x = 777
  assert.equal(scene(p).items[1].x, 124)
})

test('LuaJIT executes the map module, boundary checks and camera transform', (t) => {
  const d = paintWorld(makeWorld(empty), 'paint', 7, 0, 0)
  d.exits = [{ x: 10, y: 10, target: '산책 "마을"' }]
  d.tiles[7].path = 'stone.png'
  d.objects.push({
    path: 'hero.png',
    role: 'character',
    frames: 2,
    x: 10,
    y: 10,
    pivotX: 0,
    pivotY: 0,
    scale: 1,
  })
  const result = spawnSync('luajit', ['-'], {
    encoding: 'utf8',
    input: `
local world=(function()
${worldLua(d)}
end)()
local noop=function() end
local draws = 0
love = { filesystem={getInfo=function() return true end}, graphics={
  push=noop, pop=noop, rectangle=noop, setColor=noop, translate=noop,
  transformPoint=function(x,y) return x,y end, intersectScissor=noop,
  newImage=function() return {setFilter=noop,getDimensions=function() return 64,32 end} end,
  newQuad=function(x,y,w,h) return {w,h} end, draw=function() draws=draws+1 end
}}
world:load()
assert(world.tiles[8].quad[1]==16 and world.objects[1].quad[1]==32)
assert(world:isBlocked(0,0) and world:isBlocked(-1,0) and world:isBlocked(960,0))
assert(not world:isBlocked(world.start.x,world.start.y))
assert(world:terrainAt(0,0)=="wall" and not world:terrainAt(0,540))
assert(world:exitAt(19,0)=='산책 "마을"' and not world:exitAt(20,0))
world:lookAt(-1,-1)
world:draw()
assert(draws>=2)
world:lookAt(2000,2000)
local x,y=world:toScreen(960,540)
assert(x==640 and y==360)
world:draw()
`,
  })
  if ((result.error as NodeJS.ErrnoException | undefined)?.code === 'ENOENT') t.skip('LuaJIT unavailable')
  else assert.equal(result.status, 0, result.stderr)
})

test('animated placements share metadata, respect FPS, loop and pivot, and keep static copies still', (t) => {
  const doc = strip('animation', 'assets/hero.png')
  doc.fps = 4
  doc.frames.push({ ...frame(png(blank())), pivot: { x: 4, y: 8 }, hitbox: { x: 3, y: 5, w: 6, h: 12 } })
  const d = makeWorld(empty, 'scene')
  const base = {
    path: doc.path,
    role: 'character' as const,
    frames: 2,
    x: 100,
    y: 100,
    pivotX: 16,
    pivotY: 32,
    scale: 2,
  }
  d.objects = [
    { ...base, animated: true },
    { ...base, animated: false },
    { ...base, animated: true },
  ]
  const module = worldLua(d)
  parse(module)
  assert.equal(module.match(/require\("assets.hero_frames"\)/g)?.length, 1)
  const result = spawnSync('luajit', ['-'], {
    encoding: 'utf8',
    input: `
package.preload["assets.hero_frames"]=function()
${tableLua(doc)}
end
local w=(function()
${module}
end)()
local noop=function() end
local drawn={}
love={filesystem={getInfo=function()return true end},graphics={
  push=noop,pop=noop,rectangle=noop,setColor=noop,translate=noop,
  transformPoint=function(x,y)return x,y end,intersectScissor=noop,
  newImage=function()return {setFilter=noop,getDimensions=function()return 64,32 end} end,
  newQuad=function(x,y,w,h)return {x=x,w=w} end,
  draw=function(img,q,x,y,rot,sx,sy,px,py)table.insert(drawn,{q.x,px,py}) end
}}
w:load()
assert(w.objects[1].animation==w.objects[3].animation)
assert(not w:hitbox(1))
w:update(0.25)
w:draw()
assert(drawn[1][1]==32 and drawn[1][2]==4 and drawn[1][3]==8)
assert(drawn[2][1]==0 and drawn[2][2]==16 and drawn[2][3]==32)
local box=w:hitbox(1)
assert(box.x==98 and box.y==94 and box.w==12 and box.h==24)
assert(not w:hitbox(2))
w:update(0.25)
assert(not w:hitbox(1))
w.objects[1].animation.clip.loop=false
w:update(10)
assert(w:hitbox(1))
`,
  })
  if ((result.error as NodeJS.ErrnoException | undefined)?.code === 'ENOENT') t.skip('LuaJIT unavailable')
  else assert.equal(result.status, 0, result.stderr)
})
