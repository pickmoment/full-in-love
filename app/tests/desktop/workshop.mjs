import { spawn } from 'node:child_process'
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs'
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { unzipSync } from 'fflate'
import { zip } from '../../src/archive/backup.ts'
import { decode, encode } from '../../src/project/model.ts'

const dir = mkdtempSync(join(tmpdir(), 'workshop-'))
const original = readFileSync('test-output/workshop/game.love')
const files = unzipSync(original)
const resources = unzipSync(readFileSync('test-output/workshop/atlas.zip'))
const love = process.argv[2] || 'love'
async function launch(path, probe) {
  const child = spawn(love, [path], { stdio: ['ignore', 'pipe', 'pipe'] })
  let output = ''
  child.stdout.on('data', (data) => (output += data))
  child.stderr.on('data', (data) => (output += data))
  const stop = setTimeout(() => child.kill('SIGTERM'), probe ? 8000 : 1700)
  const exit = await new Promise((resolve, reject) => {
    child.on('error', reject)
    child.on('close', resolve)
  }).finally(() => clearTimeout(stop))
  console.log(output)
  assert.doesNotMatch(output, /Error:|stack traceback:/)
  if (probe) {
    assert.equal(exit, 0)
    assert.match(output, /WORKSHOP PASS/)
  }
}
const raw = join(dir, 'original.love')
writeFileSync(raw, original)
await launch(raw, false)
files['main.lua'] = encode(
  decode(files['main.lua']) +
    `
local load,draw,update=love.load,love.draw,love.update
local atlas=require("assets.atlas")
local frames=0
function love.load(...)
  load(...)
  assert(light.shader, "light shader unavailable")
  assert(hud:setValue("health", 53))
  assert(hud.byId.health.value==53)
  assert(records:get("slime").image=="assets/icon.png")
  assert(world:isBlocked(-1,0))
  atlas:load()
  love.keypressed("space")
  assert(story.current.id=="forest" and cue.age==0)
  records:play("slime")
end
function love.draw()
  draw()
  atlas:draw("assets/icon.png",240,160)
  records:draw("slime",200,180)
  frames=frames+1
end
function love.update(dt)
  update(dt)
  if frames>=8 then print("WORKSHOP PASS",love.getVersion()) love.event.quit() end
end
`,
)
const instrumented = join(dir, 'checks.love')
writeFileSync(instrumented, zip({ ...files, ...resources }))
await launch(instrumented, true)
const moon = unzipSync(readFileSync('test-output/workshop/moon.love'))
moon['main.lua'] = encode(
  decode(moon['main.lua']) +
    `
local originalLoad = love.load
function love.load()
  originalLoad()
  love.keypressed("return")
  assert(not guide.current)
  for i, gem in ipairs(island.objects) do
    local middle = island.start
    local function walkTo(point)
      local a,b = island:toScreen(point.x,point.y)
      love.mousepressed(a,b,1)
      for j=1,100 do love.update(0.02) end
    end
    walkTo(middle)
    walkTo(gem)
    assert(count==i, "gem "..i)
  end
  assert(finished and guide.current.id=="win")
  love.keypressed("return")
  assert(not finished and count==0 and guide.current.id=="welcome")
  assert(island.objects[1].image)
  print("WORKSHOP PASS", "moon island")
  love.event.quit()
end
`,
)
const example = join(dir, 'moon-check.love')
writeFileSync(example, zip(moon))
await launch(example, true)
