import { spawn } from 'node:child_process'
import { join, resolve } from 'node:path'
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { unzipSync, zipSync } from 'fflate'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { target } from '../../src/project/model.ts'

const dir = resolve(process.env.M1_RESULTS || 'test-output')
const exe = process.argv[2] || 'love'
const input = readFileSync(join(dir, 'walk.love'))
const folder = unzipSync(readFileSync(join(dir, 'walk.zip')))
const files = unzipSync(input)
const temp = mkdtempSync(join(tmpdir(), 'm1-'))
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex')
const report = { date: new Date().toISOString(), sha256: digest(input), desktop: [], probes: [] }
const reference = readdirSync('templates/walk', { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile())
  .map((f) => join(f.parentPath, f.name).slice('templates/walk/'.length))
  .sort()
for (const set of [folder, files]) {
  // Only run our known restored template. Never launch arbitrary downloaded projects.
  assert.deepEqual(Object.keys(set).sort(), reference)
  for (const name of reference) {
    let expected = readFileSync(join('templates/walk', name))
    if (name === 'main.lua') expected = Buffer.from(expected.toString().replace('speed = 120', 'speed = 240'))
    assert.equal(digest(set[name]), digest(expected))
  }
}
for (const name of reference) {
  mkdirSync(join(temp, 'walk', name, '..'), { recursive: true })
  writeFileSync(join(temp, 'walk', name), folder[name])
}
writeFileSync(join(temp, 'walk.love'), input)
async function launch(name, probe = false) {
  const stdout = [],
    stderr = []
  const child = spawn(exe, [join(temp, name)], {
    env: { ...process.env, HOME: temp },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  child.stdout.on('data', (buf) => stdout.push(buf))
  child.stderr.on('data', (buf) => stderr.push(buf))
  const timer = setTimeout(() => child.kill('SIGTERM'), probe ? 5000 : 1800)
  const limit = setTimeout(() => child.kill('SIGKILL'), 7500)
  const status = await new Promise((ok, no) => {
    child.on('error', no)
    child.on('close', (code, signal) => ok({ code, signal }))
  })
  clearTimeout(timer)
  clearTimeout(limit)
  const log = Buffer.concat(stdout).toString()
  const row = { name, ...status, log, stderr: Buffer.concat(stderr).toString() }
  console.log(row)
  if (probe) report.probes.push(row)
  else report.desktop.push(row)
  assert.match(log, /속도 240/)
  assert.doesNotMatch(log, /Error:/)
  if (probe) {
    assert.equal(log.match(/^LOVE (\d+\.\d+)\.\d+$/m)?.[1], target.loveVersion)
    assert.match(log, /M1 verified/)
    assert.equal(status.code, 0)
  }
}
await launch('walk.love')
await launch('walk')
// Two additional instrumented copies verify native callbacks without OS keyboard automation.
const extra = readFileSync('tests/desktop/probe.lua', 'utf8')
files['main.lua'] = Buffer.concat([files['main.lua'], Buffer.from('\n' + extra)])
writeFileSync(join(temp, 'probe.love'), zipSync(files))
writeFileSync(join(temp, 'walk', 'main.lua'), files['main.lua'])
await launch('probe.love', true)
await launch('walk', true)
writeFileSync(join(dir, 'desktop.json'), JSON.stringify(report, null, 2) + '\n')
