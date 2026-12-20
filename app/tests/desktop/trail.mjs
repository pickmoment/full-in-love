import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { unzipSync, zipSync } from 'fflate'

const dir = 'test-output/sidewalk/'
const files = unzipSync(readFileSync(dir + 'walk.love'))
const probe = dir + 'keyboard-test.love'
files['main.lua'] = Buffer.from(
  new TextDecoder().decode(files['main.lua']) +
    '\n' +
    readFileSync('tests/fixtures/trail.lua', 'utf8') +
    `
local load, draw = love.load, love.draw
function love.load(args)
  load(args)
  runTrail(1/60)
  assert(music:isPlaying() and music:isLooping())
end
function love.draw()
  draw()
  print("TRAIL PASS", love.getVersion())
  love.event.quit()
end
`,
)
writeFileSync(probe, zipSync(files))
const execution = spawnSync(process.argv[2] || 'love', [probe], { encoding: 'utf8', timeout: 10000 })
console.log(execution.stdout, execution.stderr)
assert.equal(execution.status, 0)
assert.match(execution.stdout, /TRAIL PASS\s+11\s+5/)
assert.doesNotMatch(execution.stdout + execution.stderr, /Error:|stack traceback:|재생 시작 실패/)
