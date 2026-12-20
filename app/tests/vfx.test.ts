import { references } from '../src/analysis/lua.ts'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { backup, restore } from '../src/archive/backup.ts'
import { game } from '../src/build/game.ts'
import { newEffect, putEffect, readEffect } from '../src/project/effects.ts'
import { vfxPresets } from '../src/project/vfx-presets.ts'
import { upgrade, settings, freshLayer, pose, validateLayers, layer } from '../src/project/vfx.ts'
import { project, file, encode, decode } from '../src/project/model.ts'
import { built } from '../src/project/generation.ts'
import { parse } from '../src/recipes/merge.ts'
import { proposeEffectUsage } from '../src/recipes/effect-usage.ts'
const empty = () => project('효과', [file('main.lua', encode(''))])
const legacy = newEffect('spark', 'assets/fx.png')
test('layered effects preserve all presets through game generation and backup', async () => {
  let p = empty()
  assert.ok(new Set(vfxPresets.map((v) => v.id)).size >= 40)
  for (const preset of vfxPresets)
    p = putEffect(p, { ...newEffect('spark', 'assets/' + preset.id + '.png'), ...preset.settings })
  const saved = await built(p)
  const restored = await restore(await backup(saved))
  const files = await game(restored)
  assert.deepEqual(
    references(restored).filter((r) => r.state !== 'found'),
    [],
  )
  for (const preset of vfxPresets) {
    const d = readEffect(
      restored,
      restored.files.find((f) => f.path === 'assets/' + preset.id + '.png')!,
    )
    assert.equal(d.kind, 'spark')
    assert.deepEqual(d.layers, preset.settings.layers)
    const text = decode(files['assets/' + preset.id + '.lua'])
    parse(text)
    assert.match(text, /function fx:play\(x,y\)/)
  }
})
test('upgrade keeps the old output paths, validates layers and catches missing dependencies', async () => {
  const original = putEffect(empty(), legacy)
  const d = upgrade(legacy)
  const upgraded = putEffect(original, d)
  assert.deepEqual(upgraded.assets[0].outputIds, original.assets[0].outputIds)
  assert.equal(d.layers[0].speed, legacy.speedPxPerSec)
  assert.equal(d.layers[0].color, '#ffd470')
  for (const layers of [
    [],
    Array(13).fill(layer('dot')),
    [layer('ring', '깨짐', { count: -2 })],
    [layer('ring', '깨짐', { gravity: Infinity })],
    [layer('ring', '깨짐', { color: 'red' })],
  ])
    assert.throws(() => validateLayers(layers))
  const sprite = { ...freshLayer('sprite'), sprite: 'assets/heart.png' }
  await assert.rejects(game(putEffect(upgraded, { ...d, ...settings([sprite]) })), /heart.png/)
  const muted = await game(putEffect(upgraded, { ...d, ...settings([{ ...sprite, enabled: false }]) }))
  assert.doesNotMatch(decode(muted['assets/fx.lua']), /heart.png/)
  assert.deepEqual(putEffect(upgraded, legacy).assets[0].outputPaths, original.assets[0].outputPaths)
})
test('layer timing and forces are deterministic when seeking', () => {
  const l = layer('dot', '점', {
    life: 1,
    count: 2,
    speed: 100,
    gravity: 200,
    accel: 20,
    start: 0.25,
    emit: 1,
  })
  assert.equal(pose(l, 1, 0.74, false), undefined)
  const v = pose(l, 0, 0.75, false)!
  assert.equal(v.x, 52.5)
  assert.equal(v.y, 25)
  assert.equal(v.alpha, 0.5)
  assert.equal(pose(l, 0, 1.25, false), undefined)
  assert.deepEqual(pose(l, 0, 1.75, true), v)
})
test('Lua usage wraps existing drawing, preserves dt name and reconnects a single event call', async () => {
  for (const source of [
    '',
    'function love.load() end\nfunction love.update(seconds) tick(seconds) end\nfunction love.draw() paint() end',
  ]) {
    const main = file('main.lua', encode(source))
    const p = await built(putEffect(project('fx', [main]), upgrade(legacy)))
    const paths = p.assets[0].outputPaths
    const recipe = proposeEffectUsage(p, main, 'spark', paths)
    assert.ok(recipe.after, recipe.reason)
    parse(recipe.after)
    assert.match(recipe.copy, /spark:play\(320, 180\)/)
    if (source) {
      assert.match(recipe.after, /seconds = spark:update\(seconds\)[\s\S]*tick\(seconds\)/)
      assert.match(recipe.after, /spark:beginScene\(\)[\s\S]*paint\(\)[\s\S]*spark:draw\(\)/)
    }
    const linked = { ...main, data: encode(recipe.after) }
    const second = proposeEffectUsage({ ...p, files: [linked, ...p.files.slice(1)] }, linked, 'spark', paths)
    assert.equal(second.after, undefined)
    assert.match(second.copy, /spark:play\(320, 180\)/)
  }
})
