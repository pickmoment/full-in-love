// These are instrumented copies of the five local fixtures made by test:advanced.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'

const checks = {
  survival: `
  for i=1,3 do player=x land() end
  assert(score==7 and combo==3 and best==7 and kind=="bomb")
  player=x land()
  assert(lives==2 and combo==0 and score==7)
  miss() miss()
  assert(over())
  press()
  assert(lives==3 and score==0 and best==7)
  best=0
  original()
  assert(best==7)
  tick(30)
  assert(over() and speed==340)
  love.filesystem.remove("best.txt")
`,
  forest: `
  assert(x==120 and y==230)
  assert(move(120,1,0.5)==200)
  assert(blocked(260,150) and not blocked(259,150))
  x,y=916,198
  portal()
  assert(map==1)
  for i,s in ipairs(stars) do
    x,y=s.x,s.y
    collect() collect()
    assert(count==i)
  end
  assert(follow()==320)
  x,y=916,198
  portal()
  assert(map==2)
  love.draw()
  point()
  assert(map==1 and count==0 and x==120)
`,
  post: `
  assert(letter.reveal("안녕!",1/16)=="안")
  assert(letter.reveal("안녕!",2)=="안녕!")
  local function choose(i)
    love.update(10)
    selectOption(i)
    love.draw()
  end
  choose(1) choose(1)
  assert(bag.mail)
  choose(1)
  assert(not bag.mail and delivered)
  choose(1)
  local first=text
  choose(1) choose(1) choose(2) choose(1)
  assert(not delivered and stage=="finish" and first~=text)
`,
  magic: `
  assert(hp==5 and music:isPlaying())
  for i=1,5 do
    cast()
    for j=1,60 do love.update(1/60) if not bolt then break end end
    assert(hp==5-i and spark:getCount()>0 and shake>0)
    love.draw()
  end
  for i=1,40 do love.update(1/60) end
  assert(fade==0.85 and not music:isPlaying())
  cast()
  assert(hp==5 and fade==0)
`,
  release: `
  assert(not done)
  love.mousepressed()
  assert(done)
  love.draw()
  love.mousepressed()
  assert(not done)
`,
}
for (const [id, check] of Object.entries(checks)) {
  const base = 'test-output/advanced/' + id
  const files = unzipSync(readFileSync(base + '.love'))
  const identity = 'full-in-love-advanced-test-' + process.pid
  files['main.lua'] = strToU8(
    strFromU8(files['main.lua']) +
      `
local original=love.load
function love.load()
  love.filesystem.setIdentity("${identity}")
  local ok,err=pcall(function()
    original()
    love.draw()
    ${check}
    love.draw()
  end)
  if ok then print("PASS ${id}",love.getVersion()) else print("FAIL ${id}",err) end
  love.event.quit()
end
`,
  )
  const path = base + '-test.love'
  writeFileSync(path, zipSync(files))
  const result = spawnSync(process.argv[2] ?? 'love', [path], { encoding: 'utf8', timeout: 9000 })
  console.log(result.stdout, result.stderr)
  assert.equal(result.status, 0)
  assert.match(result.stdout, new RegExp('PASS ' + id + '\\s+11\\s+5'))
}
