import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { game } from '../src/build/game.ts'
import { story } from '../src/project/story.ts'
import { decode } from '../src/project/model.ts'

test('산책 완주, 점프 유예와 착지 입력, 재시작', async (t) => {
  const files = await game(await story(async (path) => new Uint8Array(readFileSync(path))))
  const modules = Object.keys(files)
    .filter((f) => f.startsWith('game/') && f.endsWith('.lua'))
    .map(
      (f) =>
        `package.preload["${f.slice(0, -4).replaceAll('/', '.')}"] = function()\n${decode(files[f])}\nend`,
    )
  const result = spawnSync('luajit', ['-'], {
    encoding: 'utf8',
    input: `
love = { graphics = {}, keyboard = {} }
${modules.join('\n')}
${decode(files['main.lua'])}
${readFileSync('tests/fixtures/trail.lua', 'utf8')}
trail.spawn(player, startX, startY)
for _, hz in ipairs({30, 60, 120}) do runTrail(1/hz) end
local p = {}
trail.spawn(p, 768, 220)
for i=1,9 do trail.step(p, p.x+1, 1/120) end
assert(not p.grounded)
p.buffer = 0.12
assert(trail.step(p, p.x, 1/120) and p.vy < 0)
p.buffer = 0.12
assert(not trail.step(p, p.x, 1/120))
trail.spawn(p, 100, 217)
p.buffer = 0.12
while not p.grounded do trail.step(p, p.x, 1/120) end
assert(trail.step(p, p.x, 1/120))
`,
    timeout: 5000,
  })
  if ((result.error as NodeJS.ErrnoException | undefined)?.code === 'ENOENT')
    return t.skip('LuaJIT unavailable')
  assert.equal(result.status, 0, result.stdout + result.stderr)
})
