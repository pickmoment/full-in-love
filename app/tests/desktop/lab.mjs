import { spawnSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'

// Run the exported game in a separate test save directory.
const path = 'test-output/lab/lab'
const files = unzipSync(readFileSync(path + '.love'))
files['conf.lua'] = strToU8(
  strFromU8(files['conf.lua']).replace(
    'full-in-love-moon-lab',
    'full-in-love-moon-lab-test-' + crypto.randomUUID(),
  ),
)
files['main.lua'] = strToU8(
  strFromU8(files['main.lua']) +
    `
local load = love.load
function love.load()
  local ok, err = pcall(function()
    load()
    assert(rover.x == 100 and best == 0 and #samples == 3)
    assert(inBase() and signal() == "충전 중" and direction() == 0)
    assert(blocks() == 0 and pings() == 1)
    for _, x in ipairs({40,140,141,219,220,419,420,600}) do
      rover.x = x
      assert(inBase() == (x<=140))
      assert(sector() == (x<220 and "서쪽" or x<420 and "중앙" or "동쪽"))
    end
    reset()
    love.mousepressed(350,180,1,false)
    assert(blocks()==3 and pings()==3 and direction()==1)
    love.update(0.1)
    assert(rover.x == 112)
    love.keypressed("left")
    assert(direction()==-1 and signal()=="진입 중")
    love.update(1)
    assert(rover.x==40)
    love.draw()
    love.touchpressed(1,590,315)
    for i=1,300 do love.update(1/60) end
    assert(cleared() and score == 30 and best == 30)
    love.draw()
    love.mousepressed(42,100,1,false)
    assert(score==0 and #samples==3 and best==30)
    load()
    assert(best==30)
  end)
  if ok then print("PASS lab", love.getVersion()) else print("FAIL",err) end
  love.event.quit()
end
`,
)
writeFileSync(path + '-test.love', zipSync(files))
const result = spawnSync(process.argv[2] ?? 'love', [path + '-test.love'], {
  encoding: 'utf8',
  timeout: 9000,
})
console.log(result.stdout, result.stderr)
assert.equal(result.status, 0)
assert.match(result.stdout, /PASS lab\s+11\s+5/)
