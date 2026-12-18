import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { unzipSync, zipSync } from 'fflate'
import { fixture, recipes } from '../fixtures/m2.mjs'

const exe = process.argv[2] || 'love'
const out = process.env.M2_RESULTS || 'test-output/m2'
const temp = mkdtempSync(join(tmpdir(), 'full-in-love-m2-'))
const report = []
mkdirSync(out, { recursive: true })
const sha = (data) => createHash('sha256').update(data).digest('hex')
async function launch(path, expectation, seconds = 7, liveSeconds = 0) {
  const child = spawn(exe, [path], { stdio: ['ignore', 'pipe', 'pipe'] })
  let log = '',
    stderr = ''
  const timer = setTimeout(() => child.kill('SIGTERM'), seconds * 1000)
  child.stdout.on('data', (buf) => {
    log += buf
    if (expectation.test(log) && !liveSeconds) child.kill('SIGTERM')
    if (/Error:|stack traceback:/.test(log)) child.kill('SIGTERM')
  })
  child.stderr.on('data', (buf) => {
    stderr += buf
  })
  const outcome = await new Promise((ok, no) => {
    child.on('error', no)
    child.on('close', (code, signal) => ok({ code, signal }))
  }).finally(() => clearTimeout(timer))
  assert.match(log, expectation, log + stderr)
  assert.doesNotMatch(log + stderr, /Error:|stack traceback:/)
  return { ...outcome, log: log.trim(), stderr: stderr.trim() }
}
for (const recipe of recipes) {
  for (const packaged of recipe.package ? [false, true] : [false]) {
    for (const modified of [false, true]) {
      const name = [recipe.id, packaged ? 'anim8' : 'basic', modified ? 'changed' : 'initial'].join('-')
      const archive = join(temp, name + '.love')
      const files = fixture(recipe, modified, packaged)
      const bytes = zipSync(files, { mtime: new Date(2000, 0, 1) })
      writeFileSync(archive, bytes)
      const outcome = await launch(archive, /M2 probe OK/)
      report.push({ name, ...outcome, sha256: sha(bytes) })
      console.log('PASS', name)
    }
  }
}

if (process.env.M2_PROJECT_RESULTS) {
  const sourceDir = process.env.M2_PROJECT_RESULTS
  const love = readFileSync(join(sourceDir, 'walk-m2.love'))
  const folder = unzipSync(readFileSync(join(sourceDir, 'walk-m2.zip')))
  const files = unzipSync(love)
  assert.deepEqual(Object.keys(folder).sort(), Object.keys(files).sort())
  for (const path of Object.keys(files)) assert.equal(sha(files[path]), sha(folder[path]), path)
  assert.ok(files['libs/anim8.lua'] && files['licenses/anim8.txt'] && files['assets/walk.png'])
  const archive = join(temp, 'walk-m2.love')
  const target = join(temp, 'walk-m2')
  writeFileSync(archive, love)
  for (const [path, bytes] of Object.entries(folder)) {
    const destination = join(target, path)
    mkdirSync(join(destination, '..'), { recursive: true })
    writeFileSync(destination, bytes)
  }
  for (const path of [archive, target]) {
    report.push({ name: path.split('/').at(-1), ...(await launch(path, /속도 240/, 2, 2)) })
    console.log('PASS', path.split('/').at(-1))
  }
}
writeFileSync(join(out, 'desktop.json'), JSON.stringify(report, null, 2) + '\n')
