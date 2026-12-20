import assert from 'node:assert/strict'
import test from 'node:test'
import { analyze } from '../src/analysis/lua.ts'
import { containingItem } from '../src/analysis/outline.ts'
const read = (source: string) => analyze({ source, path: 'main.lua', paths: [] }, true)

test('Lua outline follows nested definitions, methods, branches and exact source positions', () => {
  const source = [
    '-- function fake()',
    'local msg = [=[local invalid = "x"]=]',
    'local rules = require("game.rules")',
    'local hp, score = 5, 0',
    'local hero = {x=1, stats={hp=3}, draw=function(self) end}',
    'function hero:move(dt)',
    '  local function advance(x) return x + dt end',
    '  if hp > 0 then',
    '    for i=1, 5 do',
    '      local n = advance(i)',
    '    end',
    '  elseif score > 0 then',
    '    repeat score=score-1 until score==0',
    '  else',
    '    while hp < 0 do hp=hp+1 end',
    '  end',
    'end',
    'love.draw = function() hero:draw() end',
    'function love.update(dt) hero:move(dt) end',
    'return {start = function(a, ...) print(a) end}',
  ].join('\n')
  const result = read(source)
  assert.equal(result.error, undefined)
  const list = result.outline!
  assert.deepEqual(
    list.map((n) => n.label),
    [
      'msg',
      'rules ← "game.rules"',
      'hp',
      'score',
      'hero',
      'hero:move(dt)',
      'love.draw()',
      'love.update(dt)',
      'return',
    ],
  )
  assert.equal(list[1].kind, 'module')
  assert.equal(list[6].kind, 'callback')
  assert.equal(list[7].kind, 'callback')
  assert.equal(list[8].children[0].label, 'start(a, ...)')
  assert.deepEqual(
    list[4].children.map((n) => n.label),
    ['x', 'stats', 'draw(self)'],
  )
  assert.equal(list[4].children[1].children[0].label, 'hp')
  assert.equal(containingItem(list, 4, 11)?.label, 'score')
  assert.equal(containingItem(list, 7, 12, true)?.label, 'advance(x)')
  assert.equal(containingItem(list, 10, 11, true)?.label, 'hero:move(dt)')
  assert.equal(containingItem(list, 10, 11)?.label, 'n')
  assert.equal(containingItem(list, 9, 6)?.label, 'for i = 1, 5')
  assert.equal(containingItem(list, 13, 12)?.kind, 'loop')
  assert.equal(containingItem(list, 14, 5)?.label, 'else')
  assert.equal(containingItem(list, 15, 7)?.label, 'while hp < 0')
  assert.equal(containingItem(list, 1, 2), undefined)
})
test('unfinished code still offers navigation without treating comments or strings as declarations', () => {
  const source =
    '--[[ function phantom() end ]]\nlocal x = "function hidden()"\nlocal function tick()\nend\nfunction love.draw()\n  if x then\n'
  const result = read(source)
  assert.ok(result.error)
  assert.deepEqual(
    result.outline?.map((n) => [n.label, n.line]),
    [
      ['x', 2],
      ['tick', 3],
      ['love.draw', 5],
    ],
  )
  assert.equal(read(source + '  end\nend').error, undefined)
  assert.equal(analyze({ source, path: 'main.lua', paths: [] }).outline, undefined)
  assert.deepEqual(read('print("안녕")').outline, [])
})
