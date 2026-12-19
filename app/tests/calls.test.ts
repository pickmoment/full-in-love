import test from 'node:test'
import assert from 'node:assert/strict'
import { EditorState } from '@codemirror/state'
import { StreamLanguage } from '@codemirror/language'
import { lua } from '@codemirror/legacy-modes/mode/lua'
import { callAt } from '../src/editor/calls.ts'
import { parameters } from '../src/editor/love-signatures.ts'
import { api } from '../src/editor/api.ts'

function at(text: string) {
  const pos = text.indexOf('|')
  const state = EditorState.create({ doc: text.replace('|', ''), extensions: [StreamLanguage.define(lua)] })
  return callAt(state, pos < 0 ? text.length : pos)
}
function active(text: string) {
  const call = at(text)
  return call?.args[call.active]
}

test('call help counts only commas in the enclosing argument list', () => {
  assert.equal(active('love.graphics.rectangle(|)'), 'mode')
  assert.equal(active('love.graphics.print("a, b)", math.max(1, 2), |)'), 'y')
  assert.equal(active('love.graphics.print("a, b)", math.max(1, |2), 20)'), '...')
  assert.equal(active('love.graphics.print("a, |b", 3, 4)'), 'text')
  assert.equal(active('love.graphics.print({{1,0,0}, "red"},\n-- x, y\n  42, |'), 'y')
  assert.equal(active('love.graphics.print([=[one, (\ntwo]=], --[[ , ) ]] |'), 'x')
  assert.equal(active('love.graphics.print("a", (math.min(1,2) + 5|), 9)'), 'x')
  assert.equal(active('love.graphics.print("a", pos[lookup("a,b", 1)], |'), 'y')
  assert.equal(active('love.keyboard.isDown("left","right","up", |'), '...')
  for (const s of [
    '-- love.graphics.print(',
    '"love.graphics.print(',
    'function love.update(dt',
    'local function add(x, ',
    'love.graphics.draw(x)|',
    'love.graphics.draw(x, -- comment',
    'missing(',
  ])
    assert.equal(at(s), undefined, s)
})

test('call help resolves aliases, inherited methods, simple declarations and optional values', () => {
  const fs = at('local fs = love.filesystem\nfs.write("save", "a, b", |)')
  assert.equal(fs?.api, 'love.filesystem.write')
  assert.equal(fs?.type, 'number')
  assert.equal(fs?.fallback, 'all')
  assert.equal(
    at('local img = love.graphics.newImage("a.png")\nimg:setFilter("nearest", |)')?.api,
    'Texture:setFilter',
  )
  assert.equal(active('local function step(x, dt) return x + dt end\nstep(2, '), 'dt')
  assert.equal(active('ship.move = function(dx, dy) end\nship.move(1, '), 'dy')
  assert.equal(active('love.graphics.setColor({1, |0, 0})'), 'rgba')
  assert.equal(active('love.graphics.setColor(1, 0, 0, |)'), 'alpha')
  assert.equal(active('love.graphics.newFont(2|4)'), 'size')
  assert.equal(active('love.graphics.rectangle("fill", 1, 2, 3, 4, |)'), 'rx')
  assert.equal(active('love.math.random(|1, 5)'), 'min')
  assert.equal(active('love.filesystem.read("string", "|save")'), 'name')
})

test('generated argument types and defaults align with all LÖVE signatures', () => {
  for (const [key, entry] of Object.entries(api)) {
    entry.signatures?.forEach((variant, i) => {
      const args = variant.slice(1, variant.indexOf(')'))
      assert.equal(parameters[key]?.[i]?.length ?? 0, args ? args.split(', ').length : 0, key)
    })
  }
})
