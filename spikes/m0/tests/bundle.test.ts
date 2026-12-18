import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { unzipSync } from 'fflate'
import { build, paths, sha256, snapshot } from '../src/bundle.ts'
import { failure } from '../src/protocol.ts'

test('UTF-8 snapshot is immutable across edits and ZIP roundtrip, including binary assets', async () => {
  const files = Object.fromEntries(
    paths.map((path) => [path, new Uint8Array(readFileSync('fixture/' + path))]),
  )
  const original = new TextDecoder().decode(files['main.lua'])
  const copy = snapshot(files, original.replace('120', '240'), 'hang-draw')
  const run = { runId: 1, revision: 2, files: copy, started: 0, saveScope: 'test' }
  const result = await build(run)
  files['assets/ko.ttf'].fill(0)
  assert.equal(new TextDecoder().decode(files['main.lua']), original)
  assert.equal(new TextDecoder().decode(copy['mode.lua']), 'return "hang-draw"\n')
  assert.equal((await build(run)).digest, result.digest)
  const unpacked = unzipSync(result.archive)
  assert.deepEqual(Object.keys(unpacked).sort(), [...paths].sort())
  for (const path of paths) {
    assert.equal(await sha256(new Uint8Array(unpacked[path])), result.hashes[path])
    if (path !== 'mode.lua' && path !== 'main.lua')
      assert.deepEqual(unpacked[path], new Uint8Array(readFileSync('fixture/' + path)))
  }
  assert.equal(new TextDecoder().decode(unpacked['main.lua']), original.replace('120', '240'))
})

test('report only a matching one-based Lua location', () => {
  const raw = 'Error: game/move.lua:6: M0_ERROR\nstack traceback:'
  assert.deepEqual(failure(raw), { type: 'Error', raw, path: 'game/move.lua', line: 6 })
  for (const value of ['abort', 'loader.js:22: error', 'main.lua:0:']) {
    assert.deepEqual(failure(value), { type: 'Error', raw: value })
  }
})
