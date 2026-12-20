import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import test, { type TestContext } from 'node:test'
import { sideLua } from '../src/project/side-lua.ts'
import { cameraX, makeSideMap, startRun, stepRun, type SideMap } from '../src/project/side-map.ts'
import { parse } from '../src/recipes/merge.ts'

function execute(t: TestContext, map: SideMap, checks: string) {
  const source = sideLua(map)
  parse(source)
  const result = spawnSync('luajit', ['-'], {
    encoding: 'utf8',
    timeout: 5000,
    input: `
local map = (function()
${source}
end)()
${checks}`,
  })
  if ((result.error as NodeJS.ErrnoException | undefined)?.code === 'ENOENT') {
    t.skip('LuaJIT unavailable')
    return
  }
  assert.equal(result.status, 0, result.stderr)
  return result.stdout.trim()
}

test('the coast Lua module and editor agree on every frame through jumps, a fall, the flag and the finish', (t) => {
  const map = makeSideMap()
  const output = execute(
    t,
    map,
    `
map:load()
local r = map.runner
for i=1,1500 do
  local dt = (i % 3 == 0 and 1/30 or i % 3 == 1 and 1/120 or 1/60)
  local jump = r.grounded and (
    (r.x >= 500 and r.x < 510) or
    (r.x >= 920 and r.x < 930 and r.falls > 0) or
    (r.x >= 1260 and r.x < 1270) or
    (r.x >= 1540 and r.x < 1550))
  map:step(1, jump, dt)
  print(r.x, r.y, r.vy, tostring(r.support), r.checkpoint, #r.collected, r.falls, tostring(r.won), map:cameraX(r.x))
  if r.won then break end
end
assert(r.won and r.falls == 1)
assert(table.concat(r.collected, ",") == "gem-a,gem-b")
map:keypressed("return")
assert(not map.runner.won and #map.runner.collected == 0 and map.runner.falls == 0)
`,
  )
  if (!output) return
  const r = startRun(map)
  const lines = output.split(/\r?\n/)
  for (const [i, line] of lines.entries()) {
    const dt = [1 / 120, 1 / 60, 1 / 30][i % 3]
    const jump =
      r.grounded && [500, ...(r.falls ? [920] : []), 1260, 1540].some((x) => r.x >= x && r.x < x + 10)
    stepRun(map, r, 1, jump, dt)
    const [x, y, vy, ...state] = line.split('\t')
    for (const [actual, expected] of [
      [Number(x), r.x],
      [Number(y), r.y],
      [Number(vy), r.vy],
    ])
      assert.ok(Math.abs(actual - expected) < 1e-7, 'frame ' + i + ': ' + actual + ' / ' + expected)
    assert.deepEqual(state, [
      r.support ?? 'nil',
      r.checkpoint,
      String(r.collected.length),
      String(r.falls),
      String(r.won),
      String(cameraX(map, r.x)),
    ])
  }
  assert.ok(r.won)
})

test('letterboxed taps use the camera, keyboard movement cancels the destination, and drawing restores state', (t) => {
  execute(
    t,
    makeSideMap(),
    `
local pressed = {}
local width, height, depth, boxes = 1280, 960, 0, 0
local noop = function() end
love = {
  graphics=setmetatable({
    getDimensions=function() return width, height end,
    push=function() depth=depth+1 end, pop=function() depth=depth-1 end,
    rectangle=function(_,x,y,w,h) assert(w>=0 and h>=0) boxes=boxes+1 end,
    newFont=function(size) assert(size==14) return {} end
  }, {__index=function() return noop end}),
  keyboard={isDown=function(key) return pressed[key] end},
  filesystem={getInfo=function() return nil end}
}
map:load()
map:draw()
assert(depth==0 and boxes>100)
map:mousepressed(750, 110, 1)
map:mousepressed(750, 560, 2)
map:update(0.2)
assert(map.runner.x==100 and map.runner.grounded)
map:mousepressed(700, 560, 1)
for _=1,180 do map:update(1/60) end
assert(map.runner.x==350 and map.runner.grounded and #map.runner.collected==1)
assert(map:cameraX(map.runner.x)==110)
width, height = 1600, 720
map:mousepressed(100, 100, 1)
map:update(1/60)
assert(map.runner.x==350 and map.runner.grounded)
map:mousepressed(780, 320, 1)
assert(map.target==420)
map:update(1/60)
assert(map.runner.x==352 and map.runner.vy<0)
pressed.a=true
map:update(1/60)
assert(map.runner.x==350 and map.target==nil)
pressed.a=nil
map:keypressed("r")
map:keypressed("space")
map:update(1/240)
assert(map.runner.grounded)
map:update(1/240)
assert(map.runner.vy<0 and #map.runner.collected==0)
map:draw()
assert(depth==0)
`,
  )
})

test('a blank map can be finished and restarted by touch with a Korean HUD', (t) => {
  const blank = makeSideMap('blank')
  blank.platforms[0].y = 350
  for (const m of blank.markers) m.y = 350
  execute(
    t,
    blank,
    `
local noop=function() end
local won=false
love={
  keyboard={isDown=function() return false end},
  graphics=setmetatable({
    getDimensions=function() return 640,360 end,
    rectangle=function(_,x,y,w,h) assert(w>=0 and h>=0) end,
    newFont=function(path,size) assert(path=="assets/ko.ttf" and size==14) return {} end,
    printf=function(text) if text:find("도착") then won=true end end
  }, {__index=function() return noop end}),
  filesystem={getInfo=function() return {} end}
}
map:load()
map:mousepressed(590,220,1)
for _=1,300 do map:update(1/60) end
map:draw()
assert(map.runner.won and won)
map:mousepressed(320, 180, 1)
assert(map.runner.x==80 and not map.runner.won)
`,
  )
})

test('incomplete layouts remain serializable and report the missing marker before play', (t) => {
  const map = makeSideMap()
  map.markers = map.markers.filter((m) => m.type !== 'goal')
  execute(
    t,
    map,
    `
local ok, message = pcall(function() map:load() end)
assert(not ok and message:find("도착점"))
`,
  )
})
