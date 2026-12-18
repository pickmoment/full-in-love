import assert from 'node:assert/strict'
import { test } from 'node:test'
import { analyze, task } from '../src/analysis/lua.ts'
import { file, encode, project } from '../src/project/model.ts'
import { proposeEffectUsage } from '../src/recipes/effect-usage.ts'
import { substitute } from '../src/recipes/merge.ts'

const sparkPaths = ['assets/custom spark.png', 'assets/custom spark.lua']
const soundPath = ['assets/loop.wav']
function sample(source: string) {
  const main = file('main.lua', encode(source))
  const p = project('effects', [
    main,
    ...[...sparkPaths, ...soundPath].map((path) => file(path, encode(''), 'generated')),
  ])
  return { p, main }
}

test('M4-11 offers scoped particle callbacks and copies the event for a selected collision branch', () => {
  const before = `local spark = "user variable"
function love.load() print(spark) end
function love.update(seconds)
  if touching and not collected then
    collected = true
    score = score + 1
  end
end
function love.draw() print(score) end`
  const { p, main } = sample(before)
  const proposal = proposeEffectUsage(p, main, 'spark', sparkPaths)
  assert.ok(proposal.after && proposal.changes)
  assert.equal(substitute(before, proposal.changes), proposal.after)
  assert.ok(proposal.changes.every(({ from, to }) => from === to))
  assert.match(proposal.after, /local spark_ = \{\}/)
  assert.match(proposal.after, /spark_\.particles:update\(seconds\)/)
  assert.match(proposal.after, /collected = true\n    score = score \+ 1/)
  assert.doesNotMatch(proposal.after, /:emit\(/)
  const info = analyze({ ...task(p, main), source: proposal.after })
  assert.equal(info.error, undefined)
  assert.deepEqual(info.refs.map((ref) => ref.target).sort(), [...sparkPaths].sort())
  assert.match(proposal.fragments.find((part) => part.target === 'selection')!.text, /star\.x, star\.y/)
})

test('M4-11 preserves dynamic callbacks and early returns with copyable fragments', () => {
  for (const source of [
    'love["draw"] = function() end',
    'local api = love\napi.draw = function() end',
    'function love.update(dt) if paused then return end end',
    'function love.update(...) end',
    'function love.draw() love.graphics.scale(2) end',
  ]) {
    const { p, main } = sample(source)
    const result = proposeEffectUsage(p, main, 'spark', sparkPaths)
    assert.equal(result.after, undefined, source)
    assert.ok(result.reason)
    assert.match(result.copy, /assets\/custom spark\.png/)
    assert.equal(result.fragments.length, 5)
  }
})

test('M4-11 separates static event playback from game-wide stream initialization', () => {
  const { p, main } = sample('')
  const sound = proposeEffectUsage(p, main, 'sfx', soundPath)
  assert.match(sound.after!, /love\.audio\.newSource\("assets\/loop\.wav", "static"\)/)
  assert.match(sound.copy, /coinSound:stop\(\)\ncoinSound:play\(\)/)
  assert.doesNotMatch(sound.after!, /coinSound:play/)
  const music = proposeEffectUsage(p, main, 'music', soundPath)
  assert.match(
    music.after!,
    /newSource\("assets\/loop\.wav", "stream"\)\n  music:setLooping\(true\)\n  music:play\(\)/,
  )
  assert.equal(music.fragments.length, 2)
  const n = { ...main, data: encode(music.after!) }
  const duplicate = proposeEffectUsage({ ...p, files: [n, ...p.files.slice(1)] }, n, 'music', soundPath)
  assert.equal(duplicate.after, undefined)
  assert.match(duplicate.reason!, /이미/)
})

test('M4-11 reopening a linked effect reuses its applied event binding', () => {
  for (const [kind, outputPaths, variable] of [
    ['spark', sparkPaths, 'spark'],
    ['sfx', soundPath, 'coinSound'],
  ] as const) {
    const { p, main } = sample('local ' + variable + ' = "user variable"')
    const proposal = proposeEffectUsage(p, main, kind, outputPaths)
    assert.ok(proposal.after)
    const applied = { ...main, data: encode(proposal.after) }
    const reopened = proposeEffectUsage(
      { ...p, files: [applied, ...p.files.slice(1)] },
      applied,
      kind,
      outputPaths,
    )
    assert.equal(reopened.after, undefined)
    assert.equal(
      reopened.fragments.find((part) => part.target === 'selection')?.text,
      proposal.fragments.find((part) => part.target === 'selection')!.text,
    )
    assert.doesNotMatch(reopened.copy, new RegExp('\\b' + variable + '__\\b'))
  }

  const { p, main } = sample(
    'function love.load() use(love.audio.newSource("assets/loop.wav", "static")) end',
  )
  const manual = proposeEffectUsage(p, main, 'sfx', soundPath)
  assert.equal(manual.after, undefined)
  assert.ok(!manual.fragments.some((part) => part.target === 'selection'))
  assert.doesNotMatch(manual.copy, /coinSound:play/)
})
