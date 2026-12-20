import { test } from 'node:test'
import assert from 'node:assert/strict'
import { backup, restore } from '../src/archive/backup.ts'
import { game } from '../src/build/game.ts'
import { change, project, encode, decode, file } from '../src/project/model.ts'
import { built } from '../src/project/generation.ts'
import {
  makeKit,
  putKit,
  readKit,
  kitFor,
  kitDependencies,
  readKitSource,
  kitNames,
  type KitKind,
} from '../src/project/kit.ts'
import { assetLinks, kitReferences } from '../src/project/asset-links.ts'
import { packAtlas } from '../src/project/atlas.ts'
import { blank, png, raster } from '../src/project/png.ts'
import { luaValue } from '../src/project/kit-utils.ts'
import { parse } from '../src/recipes/merge.ts'
import { proposeKitUsage } from '../src/recipes/kit-usage.ts'
import { analyze, task } from '../src/analysis/lua.ts'

const empty = (code = '') => project('작업실', [file('main.lua', encode(code))])

test('All kit kinds reopen and regenerate a standalone Lua module from pending or saved work', async () => {
  let p = empty('function love.draw() print("keep") end')
  for (const kind of Object.keys(kitNames) as KitKind[]) {
    const doc = makeKit(p, kind, 'assets/' + kind + '.lua')
    p = putKit(p, doc)
    const restored = await restore(await backup(p))
    const group = kitFor(restored, doc.path)!
    assert.deepEqual(readKit(restored, group), doc)
    const generated = restored.files.find((f) => f.path === doc.path)!
    assert.equal(group.status, 'ready')
    parse(decode(generated.data))
    const main = restored.files.find((f) => f.path === 'main.lua')!
    const proposal = proposeKitUsage(restored, main, doc)
    assert.ok(proposal.after, proposal.reason)
    assert.ok(proposal.after.includes('print("keep")'))
    parse(proposal.after)
    const next = change(restored, main.id, { path: main.path, data: encode(proposal.after) })
    assert.match(
      proposeKitUsage(
        next,
        next.files.find((f) => f.id === main.id)!,
        doc,
      ).reason!,
      /이미 연결/,
    )
    p = next
  }
  const output = await game(p)
  assert.equal(Object.keys(output).length, Object.keys(kitNames).length + 1)
  assert.deepEqual(await game(await restore(await backup(p))), output)
  assert.match(decode(output['main.lua']), /world:draw\(\)\s+print/)
})

test('Linked cues survive edits, and a user-defined key or module is never silently rewritten', async () => {
  const p = empty('local cue = {}\nfunction love.keypressed(key) print(key) end')
  const doc = makeKit(p, 'cue', 'assets/cue.lua')
  assert.ok(doc.data.kind === 'cue')
  const old = await built(putKit(p, doc))
  const oldFile = old.files.find((f) => f.path === doc.path)!
  const proposal = proposeKitUsage(old, p.files[0], doc)
  assert.match(proposal.after!, /local cue_ = require/)
  const next = change(old, p.files[0].id, { path: 'main.lua', data: encode(proposal.after!) })
  const changed = { ...doc, data: { ...doc.data, key: 'manual', text: '여행\\길 "별"\n\t💡' } }
  const result = await built(putKit(next, changed))
  assert.equal(result.files.find((f) => f.path === doc.path)?.id, oldFile.id)
  const main = result.files.find((f) => f.path === 'main.lua')!
  assert.equal(decode(main.data), proposal.after)
  const again = proposeKitUsage(result, main, changed)
  assert.equal(again.after, undefined)
  assert.equal(again.fragments.find((f) => f.target === 'selection')?.text, 'cue_:play(320, 180)')
  parse(decode((await game(result))[doc.path]))
  for (const code of [
    'function love.draw() return end',
    'love.load = function() end',
    'function love.update(delta) end',
    'function love.draw() end function love.draw() end',
    'function love.draw() love.graphics.scale(2) end',
  ]) {
    const q = await built(putKit(empty(code), doc))
    const unsafe = proposeKitUsage(
      q,
      q.files.find((f) => f.path === 'main.lua')!,
      doc,
    )
    assert.equal(unsafe.after, undefined)
    assert.ok(unsafe.reason)
    assert.ok(unsafe.fragments.length >= 4)
  }
})

test('Usage, missing dependencies and output names match the editable source', async () => {
  const p = empty('local s = require("game.hud")')
  const doc = makeKit(p, 'ui', 'game/hud.lua')
  assert.ok(doc.data.kind === 'ui')
  doc.data.widgets[0].image = 'missing.png'
  const q = await built(putKit(p, doc))
  const generated = q.files.find((f) => f.path === doc.path)!
  const refs = analyze(task(q, generated)).refs
  assert.deepEqual(
    kitReferences(q, doc.path, refs).map((r) => r.target),
    ['missing.png'],
  )
  assert.deepEqual(kitDependencies(doc.data), ['missing.png'])
  assert.ok(assetLinks(q).links.some((l) => l.from === doc.path && l.target === 'missing.png'))
  assert.ok(assetLinks(q).links.some((l) => l.from === 'main.lua' && l.target === doc.path))
  await assert.rejects(game(q), /missing.png/)
  const fixed = change(q, null, { path: 'missing.png', data: png(blank()) })
  assert.deepEqual(kitReferences(fixed, doc.path, refs), [])
  await game(fixed)
  const a = kitFor(q, doc.path)!
  assert.throws(() =>
    readKitSource(
      { ...a, outputPaths: ['other.lua'] },
      { [a.sourcePaths[0]]: q.files.find((f) => f.path === a.sourcePaths[0])!.data },
    ),
  )
  for (const path of ['main.lua', 'conf.lua', 'test.a.lua', 'assets/ui.png', '../item.lua'])
    assert.throws(() => putKit(p, { ...doc, path }))
  assert.throws(() => putKit(q, { ...doc, id: crypto.randomUUID() }), /충돌/)
  assert.throws(() =>
    putKit(p, { ...doc, data: { kind: 'light', x: 1, y: 1, color: 'no', radius: 5, strength: 5 } }),
  )
})

test('Atlas keeps source names, RGBA, and independent Lua coordinates', () => {
  assert.throws(() => packAtlas([]))
  const a = blank(4, 1),
    b = blank(1, 3)
  a.data.fill(255)
  b.data.fill(72)
  const files = packAtlas([file('images/별.png', png(a)), file('test.png', png(b))])
  const sheet = raster(files['assets/atlas.png'])
  assert.equal(sheet.data.filter((v) => v === 255).length, 16)
  assert.equal(sheet.data.filter((v) => v === 72).length, 12)
  assert.match(decode(files['assets/atlas.lua']), /images\/별.png/)
  parse(decode(files['assets/atlas.lua']))
  assert.throws(() => luaValue(Infinity))
  parse('return ' + luaValue({ ['end']: '"\n\t\u00001', list: [false, 1, -1, null] }))
})
