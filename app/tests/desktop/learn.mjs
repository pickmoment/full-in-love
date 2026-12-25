import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { backup, restore, zip } from '../../src/archive/backup.ts'
import { game } from '../../src/build/game.ts'
import { gameProject } from '../../src/learn/game-project.ts'
import { normalized } from '../../src/learn/settings.ts'
import { decode, encode, target } from '../../src/project/model.ts'

const native = process.argv[2] ?? 'love'
assert.ok(execFileSync(native, ['--version'], { encoding: 'utf8' }).includes('LOVE ' + target.loveVersion))
const dir = 'test-output/learn/'
mkdirSync(dir, { recursive: true })
globalThis.fetch = async (path) => new Response(readFileSync('dist/' + path))
const checks = {
  cards: 'for i=1,10 do love.keypressed("left") end; assert(done and score==50)',
  jump: 'love.keypressed("right"); love.keypressed("space"); love.update(2); assert(done and score==1)',
  brake: 'love.touchpressed(1,320,310); love.update(5); assert(done and score==1)',
}
const examples = {}
for (const [kind, check] of Object.entries(checks)) {
  const p = await gameProject(normalized(kind))
  const bytes = await backup(p)
  const files = await game(await restore(bytes))
  examples[kind + '.backup.zip'] = bytes
  examples[kind + '.love'] = zip(files)
  const path = dir + kind + '-probe.love'
  files['main.lua'] = encode(
    decode(files['main.lua']) +
      `
local load = love.load
function love.load()
  local ok, reason = pcall(function()
    load()
    love.draw()
    ${check}
    love.draw()
  end)
  print(ok and "FIL_LEARN_PASS" or tostring(reason))
  io.stdout:flush()
  love.event.quit(ok and 0 or 1)
end`,
  )
  writeFileSync(path, zip(files))
  const output = execFileSync(native, [path], { encoding: 'utf8', timeout: 12000 })
  assert.match(output, /FIL_LEARN_PASS/)
  console.log('PASS', p.name)
}
examples['README.txt'] = encode(
  [
    '수업에서 만든 게임 세 가지',
    '작업실에서 고치려면 압축을 푼 뒤 홈의 백업 복원에서 원하는 .backup.zip을 선택하세요.',
    '데스크톱에서는 LÖVE 11.5로 .love 파일을 열어 플레이하세요.',
    'jump · 별빛 점프 · 좌우로 거리를 조절하고 Space로 점프하세요.',
    'cards · 보석 카드 · 왼쪽은 확정 보상, 오른쪽은 무작위 보상입니다. Space로 다시 시작하세요.',
    'brake · 정지선 도전 · 좌우로 속력을 바꾸고 Space로 출발하세요. 학습용 모형입니다.',
    '각 게임의 main.lua 둘째 줄에서 시작 조건을 바꿀 수 있습니다.',
    '글꼴 고지는 각 프로젝트의 licenses/NotoSansKR.txt에 있습니다.',
  ].join('\n'),
)
writeFileSync(dir + 'learning-games.zip', zip(examples))
