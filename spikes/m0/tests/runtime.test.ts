import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync, existsSync, writeFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

test('prepare refuses a changed binary before publishing any assets', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'm0-check-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  cpSync('runtime.lock.json', join(dir, 'runtime.lock.json'))
  cpSync('vendor', join(dir, 'vendor'), { recursive: true })
  writeFileSync(join(dir, 'vendor/love.wasm'), 'corrupt')
  const prepare = spawnSync(process.execPath, [join(process.cwd(), 'scripts/prepare.mjs')], {
    cwd: dir,
    encoding: 'utf8',
  })
  assert.notEqual(prepare.status, 0)
  assert.match(prepare.stderr, /SHA-256 mismatch: vendor\/love.wasm/)
  assert.equal(existsSync(join(dir, 'public')), false)
})

test('prepared runtime uses scoped memory storage with no IDBFS mount or script evaluation', () => {
  const loader = readFileSync('public/runtime/love.js', 'utf8')
  assert.doesNotMatch(loader, /FS\.mount\(IDBFS|eval\(UTF8ToString|IDBFS_sync/)
  assert.match(loader, /HOME:Module.saveHome/)
})
