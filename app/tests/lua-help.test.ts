import { test } from 'node:test'
import assert from 'node:assert/strict'
import { EditorState } from '@codemirror/state'
import { StreamLanguage } from '@codemirror/language'
import { lua } from '@codemirror/legacy-modes/mode/lua'
import { CompletionContext } from '@codemirror/autocomplete'
import { completion } from '../src/editor/code.ts'
import { topicAt } from '../src/editor/lua-assist.ts'
import { luaReference } from '../src/editor/lua-reference.ts'
import { callAt } from '../src/editor/calls.ts'
import { parse } from '../src/recipes/merge.ts'

const stateFor = (doc: string) => EditorState.create({ doc, extensions: [StreamLanguage.define(lua)] })
function suggest(text: string, explicit = false) {
  const pos = text.includes('|') ? text.indexOf('|') : text.length
  return completion(new CompletionContext(stateFor(text.replace('|', '')), pos, explicit), [])?.options ?? []
}
function topic(text: string) {
  return topicAt(stateFor(text.replace('|', '')), text.indexOf('|'))?.key
}
test('all Lua 5.1 keywords, comparison operators and standard function topics have parseable examples', () => {
  for (const key of 'and break do else elseif end false for function if in local nil not or repeat return then true until while == ~= >= <= = # ..'.split(
    ' ',
  )) {
    assert.ok(luaReference[key], key)
    assert.equal(topic(key + '|'), key)
  }
  for (const [key, entry] of Object.entries(luaReference)) {
    assert.match(entry.text, /[가-힣]/)
    assert.doesNotThrow(() => parse(entry.example), key)
    if (entry.variants) {
      const call = callAt(stateFor(key + '('), key.length + 1)
      assert.equal(call?.api, key)
      assert.equal(call?.count, entry.variants.length)
    }
  }
})
test('Lua topics follow tokens without leaking through strings, comments or object fields', () => {
  assert.equal(topic('if score ~|= 0 then'), '~=')
  assert.equal(topic('local t = {|}'), '{}')
  assert.equal(topic('print(items[|2])'), '[]')
  assert.equal(topic('print(math.ra|ndom(10))'), 'math.random')
  assert.equal(topic('local g = love.graphics\ng.rect|angle()'), 'love.graphics.rectangle')
  for (const source of [
    '-- wh|ile',
    'local s = "if| then"',
    'local x = [=[\nif| then\n]=]',
    'player.pri|nt()',
    '--[[ foo\n fo|r ]]',
  ])
    assert.equal(topic(source), undefined, source)
})
test('completion adapts to declarations, expressions, language blocks and existing text', () => {
  for (const [text, label] of [
    ['if', 'if else'],
    ['fo', 'for ipairs'],
    ['fo', 'for reverse'],
    ['loc', 'local table'],
    ['local fu', 'function'],
    ['x = fu', 'function'],
    ['wh', 'while'],
    ['if ok th', 'then'],
    ['for i=1,4 do', 'do'],
    ['re', 'repeat'],
  ]) {
    assert.equal(typeof suggest(text).find((o) => o.label === label)?.apply, 'function', text)
  }
  assert.equal(suggest('if| hp > 0 then', true).find((o) => o.label === 'if')?.apply, undefined)
  assert.deepEqual(suggest('score = wh'), [])
  assert.deepEqual(
    suggest('local item = table.ins').map((o) => o.label),
    ['table.insert'],
  )
  assert.ok(suggest('print("x" ..to').some((o) => o.label === 'tostring'))
  assert.ok(suggest('local x = math.').some((o) => o.label === 'math.pi'))
  for (const source of ['-- if', 'local text = "wh', 'local t = [=[\nfo', 'obj.if', 'end', 'x = do']) {
    assert.deepEqual(suggest(source), [], source)
  }
})
