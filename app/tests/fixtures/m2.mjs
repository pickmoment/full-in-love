import { readFileSync } from 'node:fs'
import { recipes } from '../../src/recipes/catalog.ts'

export const expected = [
  ['이동', 'movement'],
  ['장면 전환', 'scene'],
  ['대화 분기', 'dialogue'],
  ['이미지', 'image'],
  ['걷기 애니메이션', 'animation'],
  ['화면 크기 대응', 'fit'],
  ['파티클', 'particles'],
  ['효과음', 'sound'],
  ['음악 반복', 'music'],
]
export function trial(recipe, modified, packaged) {
  const descriptor = packaged ? recipe.package.main : recipe.files['main.lua']
  const main = readFileSync('catalog/' + descriptor.source, 'utf8')
  const edited = modified
    ? recipe.edits.reduce(
        (text, { symbol, initial, suggested }) =>
          text.replace(symbol + ' = ' + initial, symbol + ' = ' + suggested),
        main,
      )
    : main
  let checks
  switch (recipe.id) {
    case 'R01':
      checks = `local real = love.keyboard.isDown
love.keyboard.isDown = function(key) return key == "right" end
love.update(0.5)
assert(x == ${modified ? 220 : 160} and y == 160)
love.keyboard.isDown = function() return false end
local stopped = x
love.update(0.5)
assert(x == stopped)
love.keyboard.isDown = real`
      break
    case 'R02':
      checks = `love.keypressed("return", nil, false)
love.update(0.5)
assert(forest == ${!modified})
love.keypressed("return", nil, true)
love.update(0.5)
assert(forest and not remaining)`
      break
    case 'R03':
      checks = `assert(font:hasGlyphs("별 3개를 모았어요.← 남기 → 가기 닫기 숲으로 가자! 조금 더 걸어 볼까? 초원에 남자."))
love.keypressed("right", nil, false)
assert(branch == "${modified ? '조금 더 걸어 볼까?' : '숲으로 가자!'}" and forest == ${!modified})
love.keypressed("return", nil, false)
assert(closed)
branch, forest, closed = nil, nil, nil
love.keypressed("left", nil, false)
assert(branch == "초원에 남자." and not forest)`
      break
    case 'R04':
      checks = `local w, h = hero:getDimensions()
assert(hero and w * scale == ${modified ? 64 : 32} and h * scale == ${modified ? 64 : 32})`
      break
    case 'R05':
      checks = `assert(${packaged ? 'animation.position' : 'frame'} == 1)
love.update(0.25)
assert(${packaged ? 'animation.position' : 'frame'} == ${modified ? 3 : 2})
love.update(${modified ? 0.25 : 0.75})
assert(${packaged ? 'animation.position' : 'frame'} == 1)`
      break
    case 'R06':
      checks = `assert(fit == ${modified ? 1.6 : 2} and left == 0 and top == ${modified ? 96 : 0})
assert(left + 320 * fit == outputWidth / 2 and top + 180 * fit == outputHeight / 2)`
      break
    case 'R07':
      checks = `love.keypressed("space", nil, false)
love.keypressed("space", nil, true)
assert(particles:getCount() == ${modified ? 16 : 8})
love.update(0.6)
assert(particles:getCount() == 0)`
      break
    case 'R08':
      checks = `assert(math.abs(tone:getDuration() - ${modified ? 0.5 : 0.25}) < 0.01)
love.keypressed("space", nil, false)
assert(tone:isPlaying())
love.keypressed("space", nil, true)
love.keypressed("space", nil, false)
assert(tone:isPlaying())`
      break
    case 'R09':
      checks = `assert(music:getType() == "stream" and music:isLooping() == ${!modified})
assert(music:isPlaying())
local dtSum, done = 0, false
for i = 1, 3 do love.keypressed("return", nil, false) end
assert(forest)
local update = love.update
love.update = function(dt)
  if update then update(dt) end
  dtSum = dtSum + dt
  if dtSum >= 2.5 and not done then
    done = true
    assert(music:isPlaying() == ${!modified}, "unexpected stream state at 2.5s")
    print("M2 probe OK")
    io.flush()
  end
end`
      break
  }
  const probe = `
local start, draw = love.load, love.draw
local checked = false
function love.load()
  if start then start() end
${checks}
end
${
  recipe.id === 'R09'
    ? ''
    : `function love.draw()
  if draw then draw() end
  if not checked then
    checked = true
    print("M2 probe OK")
    io.flush()
  end
end`
}
`
  return { edited, probe }
}
export function fixture(recipe, modified, packaged, instrument = true) {
  const files = { ...recipe.files, ...Object.fromEntries(recipe.assets.map((a) => [a.path, a.file])) }
  if (packaged) Object.assign(files, recipe.package.spec.files)
  const { edited, probe } = trial(recipe, modified, packaged)
  return {
    ...Object.fromEntries(
      Object.entries(files).map(([path, f]) => [path, readFileSync('catalog/' + f.source)]),
    ),
    'main.lua': Buffer.from(edited + (instrument ? probe : '')),
  }
}
export { recipes }
