import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { EditorState } from '@codemirror/state'
import { StreamLanguage } from '@codemirror/language'
import { lua } from '@codemirror/legacy-modes/mode/lua'
import { CompletionContext } from '@codemirror/autocomplete'
import { walk } from './fixtures/project.ts'
import { change, decode, encode, project, file, checkPaths, luaFiles, paths } from '../src/project/model.ts'
import { game } from '../src/build/game.ts'
import { matches, task, analyze, propose, references } from '../src/analysis/lua.ts'
import { api } from '../src/editor/api.ts'
import { completion } from '../src/editor/code.ts'
import { locate } from '../src/runtime/location.ts'
test('M1-01,02 independent templates, revisions and frozen game input', async () => {
  const p = walk(),
    main = p.files.find((f) => f.path === 'main.lua')!
  const exportNow = game(p)
  const edited = change(p, main.id, { path: main.path, data: encode('return 42') })
  assert.equal(edited.revision, 2)
  assert.notEqual(p.projectId, walk().projectId)
  assert.match(decode((await exportNow)['main.lua']), /player.speed = 120/)
  assert.equal(decode((await game(edited))['main.lua']), 'return 42')
  assert.equal(Object.keys(await game(p)).length, 8)
  await assert.rejects(game(change(p, main.id)), /main.lua/)
  for (const name of ['/a', '../a', 'a//b', 'a/./b', 'C:/a', 'a\\b']) assert.throws(() => checkPaths([name]))
  for (const pair of [
    ['가.png', '가.png'],
    ['a/b', 'a'],
    ['A/b', 'a/c'],
    ['x', 'X'],
    ['a', 'a'],
  ])
    assert.throws(() => checkPaths(pair))
})
test('M1-03 exact literals, unresolved dynamic paths, stale worker replies and renamed file identity', async () => {
  const p = walk(),
    f = p.files.find((f) => f.path === 'game/move.lua')!
  const main = p.files.find((f) => f.path === 'main.lua')!
  const before = task(p, main)
  const renamed = change(p, f.id, { path: 'game/이동.lua', data: f.data })
  assert.equal(renamed.files.find((item) => item.id === f.id)?.path, 'game/이동.lua')
  assert.equal(matches(renamed, before), false)
  for (const key of ['projectId', 'fileId', 'version', 'pathsVersion'])
    assert.equal(matches(p, { ...before, [key]: -1 }), false)
  assert.equal(references(renamed).find((r) => r.state === 'missing')?.line, 5)
  await assert.rejects(game(renamed), /main.lua:5/)
  assert.deepEqual(
    analyze({
      ...before,
      source:
        '-- require("fake")\nrequire "game.move"\nrequire("game." .. name)\nlove.graphics.newImage("파일 이름.png")',
    }).refs.map((r) => r.state),
    ['found', 'unknown', 'missing'],
  )
  assert.equal(
    analyze({ ...before, source: 'require("game.move")', paths: [...before.paths, 'game/move/init.lua'] })
      .refs[0].state,
    'unknown',
  )
})
test('M1-04 help covers both templates, parse all snippets and limit path suggestions', () => {
  const p = walk()
  const texts = [...luaFiles(p).map((f) => decode(f.data)), readFileSync('templates/blank/main.lua', 'utf8')]
  for (const text of texts) {
    for (const [, fn] of text.matchAll(/(love\.[\w.]+|tone:\w+)\(/g))
      assert.ok(api[fn.replace('tone:', 'Source:')], fn)
  }
  for (const item of Object.values(api)) {
    const examplePaths = [
      ...paths(p),
      'assets/particle.png',
      'assets/walk.png',
      'assets/walk.wav',
      'libs/anim8.lua',
    ]
    const a = analyze({ source: item.example, path: 'main.lua', paths: examplePaths })
    assert.equal(a.error, undefined, item.example)
    assert.ok(a.refs.every((r) => r.state === 'found'))
  }
  const suggest = (doc: string, pos = doc.length) => {
    const state = EditorState.create({ doc, extensions: [StreamLanguage.define(lua)] })
    return completion(new CompletionContext(state, pos, true), paths(p))?.options
  }
  assert.equal(suggest('-- love.graphics.'), undefined)
  assert.equal(suggest('print("love.graphics.'), undefined)
  assert.ok(suggest('love.graphics.')?.some((o) => o.label === 'love.graphics.newImage'))
  assert.equal(suggest('require("game.")', 14)?.[0].apply, 'game.move')
  assert.deepEqual(
    suggest('love.graphics.newImage("assets/h')?.map((o) => o.label),
    ['assets/hero.png'],
  )
})
test('callback declarations offer LÖVE signatures without changing references or existing parameters', () => {
  function suggest(doc: string, pos = doc.length) {
    const state = EditorState.create({ doc, extensions: [StreamLanguage.define(lua)] })
    return completion(new CompletionContext(state, pos, true), [])?.options
  }
  const options = suggest('function love.')!
  assert.equal(options.length, 36)
  for (const option of options) {
    assert.equal(typeof option.apply, 'function')
    assert.equal(option.detail, api[option.label].signatures![0].split(' → ')[0])
  }
  assert.ok(!options.some((o) => ['love.graphics', 'love.getVersion'].includes(o.label)))
  assert.equal(suggest('function ')?.find((o) => o.label === 'love.load')?.detail, '(arg, unfilteredArg)')
  for (const doc of ['local tick = love.up', 'function love.up(seconds)\n  move(seconds)\nend']) {
    const opt = suggest(doc, doc.indexOf('love.up') + 'love.up'.length)!.find(
      (o) => o.label === 'love.update',
    )
    assert.ok(opt && !opt.apply)
  }
  assert.equal(suggest('-- function love.'), undefined)
  assert.equal(suggest('local s = "function love.'), undefined)
})
test('M1-05 callback insertion is conservative and can combine load and playback', () => {
  function insert(text: string) {
    const f = file('main.lua', encode(text))
    return propose(project('p', [f]), f, 'draw')
  }
  assert.match(insert('').after!, /function love.draw/)
  assert.equal(insert('function love.draw() print(4) end').after!.match(/love.draw/g)?.length, 1)
  for (const code of [
    'love.draw=x',
    'love[name]=cb',
    'function love.draw(',
    'function love.draw() end function love.draw() end',
    'if x then function love.draw() end end',
    'return {}',
  ])
    assert.ok(insert(code).reason, code)
  const p = walk(),
    f = p.files.find((f) => f.path === 'main.lua')!
  const plan = propose(
    p,
    f,
    'load',
    p.files.find((f) => f.path.endsWith('.wav')),
  )
  assert.match(plan.after!, /resource:play/)
  assert.equal(plan.after!.match(/function love.load/g)?.length, 1)
})
test('M1-07 locate only confirmed paths and valid lines, including Unicode and spaces', () => {
  const f = file('한 글/a.lua', encode('a\nb\nc'))
  const p = project('p', [f])
  assert.equal(locate('Error: 한 글/a.lua:2: error', p)?.file, f)
  assert.equal(locate('Error: [string "한 글/a.lua"]:2: error', p)?.line, 2)
  assert.equal(locate('Error: missing/한 글/a.lua:2: error', p), undefined)
  assert.equal(locate('한 글/a.lua:20: error', p), undefined)
})
