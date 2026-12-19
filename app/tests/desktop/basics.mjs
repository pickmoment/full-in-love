// Use the downloaded local test fixture, preserving the student's original .love.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'

const base = 'test-output/basics/basics'
const files = unzipSync(readFileSync(base + '.love'))
files['main.lua'] = strToU8(
  strFromU8(files['main.lua']) +
    `
local original = love.load
function love.load()
  local ok, err = pcall(function()
    original()
    assert(name == "우주호" and x == 120 and speed == 120 and not flying)
    love.update(0.5)
    assert(x == 120)
    love.draw()
    love.mousepressed(320, 180, 1, false, 1)
    love.update(0.5)
    assert(x == 180 and flying)
    love.mousepressed(600, 100, 1, false, 1)
    assert(x == 180)
    love.update(3)
    assert(x == 520 and not flying)
    love.draw()
    love.mousepressed(10, 30, 1, false, 1)
    assert(x == 120 and flying)
    love.update(4)
    assert(x == 520 and not flying)
    love.touchpressed()
    assert(x == 120 and flying)
  end)
  if ok then print("PASS basics", love.getVersion()) else print("FAIL", err) end
  love.event.quit()
end
`,
)
const path = base + '-test.love'
writeFileSync(path, zipSync(files))
const result = spawnSync(process.argv[2] ?? 'love', [path], { encoding: 'utf8', timeout: 9000 })
console.log(result.stdout, result.stderr)
assert.equal(result.status, 0)
assert.match(result.stdout, /PASS basics\s+11\s+5/)
