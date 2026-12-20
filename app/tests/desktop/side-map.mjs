import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { unzipSync } from 'fflate'
import { zip } from '../../src/archive/backup.ts'
import { decode, encode } from '../../src/project/model.ts'

const dir = 'test-output/side-map'
const files = unzipSync(readFileSync(dir + '/coast.love'))
files['main.lua'] = encode(
  decode(files['main.lua']) +
    `
local update, draw = love.update, love.draw
local phase = 0
function love.update(dt)
  update(0)
  local r = coast.runner
  if phase == 1 then
    assert(coast.total == 4 and not r.won)
    love.mousepressed(love.graphics.getWidth()/2, love.graphics.getHeight()/2, 1)
    update(1/60)
    assert(r.x > 100)
    for i=1,1500 do
      local jump = r.grounded and (r.x==500 or r.x==920 or r.x==1260 or r.x==1540)
      coast:step(1, jump, 1/60)
      if r.won then break end
    end
    assert(r.won and r.falls==0 and r.checkpoint=='flag' and #r.collected==2)
  elseif phase == 2 then
    love.keypressed('return')
    assert(coast.runner.x==100 and not coast.runner.won and #coast.runner.collected==0)
    print('SIDE MAP PASS', love.getVersion())
    love.event.quit()
  end
end
function love.draw()
  draw()
  phase = phase + 1
end
`,
)
const path = dir + '/check.love'
writeFileSync(path, zip(files))
const result = spawnSync(process.argv[2] || 'love', [path], { encoding: 'utf8', timeout: 10000 })
if (result.error) throw result.error
assert.equal(result.status, 0, result.stderr + result.stdout)
assert.match(result.stdout, /SIDE MAP PASS/)
console.log(result.stdout)
