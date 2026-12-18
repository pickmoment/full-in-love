// Run from app/ with the local static runner server active. This is a stand-alone test fixture.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, writeFileSync, mkdtempSync } from 'node:fs'
import { tmpdir, arch, release } from 'node:os'
import { join } from 'node:path'
import { chromium, firefox } from 'playwright'
import { zipSync } from 'fflate'

const dir = import.meta.dirname
const native = process.argv[2] || 'love'
const output = process.env.M5_ASSESSMENT_OUTPUT || join(dir, 'assessment.json')
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex')
const source = readFileSync(join(dir, 'assessment-main.lua'), 'utf8')
const config = 'function love.conf(t) t.version="11.4" t.window.width=640 t.window.height=360 end'
const files = { 'main.lua': source, 'conf.lua': config }
const runner = 'http://localhost:4175/runner/'
const workerFile = readdirSync('dist/runner/assets').find((path) => path.startsWith('runner.worker-'))
const workerUrl = 'assets/' + workerFile
const lock = JSON.parse(readFileSync('runtime.lock.json'))
const wasm = readFileSync('dist/runner/runtime/love.wasm')
const evidence = {
  startedUTC: new Date().toISOString(),
  node: process.version,
  arch: arch(),
  kernel: release(),
  expectedSHA256: {
    [workerUrl]: hash(readFileSync('dist/runner/' + workerUrl)),
    'runtime/love.js': lock.preparedLoaderSha256,
    'runtime/love.wasm': lock.sha256['vendor/love.wasm'],
  },
  lovejs: lock.version + ' ' + lock.variant,
  exports: WebAssembly.Module.exports(new WebAssembly.Module(wasm)),
  fixtureSHA256: Object.fromEntries(Object.entries(files).map(([path, text]) => [path, hash(text)])),
  resolution: '640x360',
  runner,
  runs: {},
}
const save = () => writeFileSync(output, JSON.stringify(evidence, null, 2) + '\n')

async function runWeb(name) {
  const observe = name.endsWith('-observed')
  const run = (evidence.runs[name] = { errors: [] })
  const browser = await (name.startsWith('chrome')
    ? chromium.launch({ channel: 'chrome' })
    : firefox.launch())
  try {
    run.version = browser.version()
    const page = await browser.newPage()
    page.on('pageerror', (err) => run.errors.push(String(err)))
    await page.goto(runner)
    // Work directly with the compiled game Worker to see the order of Lua log and Ready messages.
    run.data = await page.evaluate(
      async ({ files, workerUrl, paths, observe }) => {
        const sha256 = {}
        for (const path of paths) {
          const response = await fetch(path)
          if (!response.ok) throw Error(path + ' ' + response.status)
          const digest = await crypto.subtle.digest('SHA-256', await response.arrayBuffer())
          sha256[path] = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
        }
        // Only the second run adds an observer. Import the original compiled Worker, and wrap
        // its callback at the Love factory boundary, without changing either locked file.
        let url = workerUrl
        if (observe) {
          const observer = `
            const load = self.importScripts.bind(self)
            self.importScripts = (...args) => {
              load(...args)
              const factory = self.Love
              self.Love = (options) => {
                const post = options.postMainLoop
                let frame = 0
                options.postMainLoop = function (...args) {
                  self.postMessage({ type: 'ObservedPostMainLoop', frame: ++frame })
                  return post.apply(this, args)
                }
                return factory(options)
              }
            }
            load(${JSON.stringify(new URL(workerUrl, location.href).href)})
          `
          url = URL.createObjectURL(new Blob([observer], { type: 'text/javascript' }))
        }
        const worker = new Worker(url)
        const surface = document.createElement('canvas')
        surface.width = 640
        surface.height = 360
        document.body.append(surface)
        const canvas = surface.transferControlToOffscreen()
        const id = { projectId: 'm5-graphics-assessment', revision: 1, runId: observe ? 2 : 1 }
        const start = {
          ...id,
          type: 'Start',
          canvas,
          width: 640,
          height: 360,
          integer: false,
          runtimeURL: new URL('runtime/', location.href).href,
          saveScope: 'm5-graphics-assessment',
          files: Object.fromEntries(
            Object.entries(files).map(([path, text]) => [path, new TextEncoder().encode(text)]),
          ),
        }
        const data = { sha256, id, observe, hidden: document.hidden, events: [] }
        return await new Promise((resolve) => {
          const finish = (failure) => {
            clearTimeout(timer)
            worker.terminate()
            if (observe) URL.revokeObjectURL(url)
            if (failure) data.failure = failure
            resolve(data)
          }
          const timer = setTimeout(() => finish('timeout'), 12000)
          worker.onerror = (e) => finish(e.message || 'worker error')
          worker.onmessage = ({ data: signal }) => {
            const { type, text, frame, capabilities, raw } = signal
            data.events.push({ type, text, frame, capabilities, raw })
            if (type === 'Error') finish(raw)
            if (text === 'PROBE-DONE') finish()
          }
          worker.postMessage(start, [canvas])
        })
      },
      { files, workerUrl, paths: Object.keys(evidence.expectedSHA256), observe },
    )
    run.lines = run.data.events.filter((event) => event.text).map((event) => event.text)
  } finally {
    await browser.close()
  }
}

function runNative() {
  const path = join(mkdtempSync(join(tmpdir(), 'full-in-love-m5-assessment-')), 'assessment.love')
  writeFileSync(path, zipSync(Object.fromEntries(Object.entries(files).map(([p, t]) => [p, Buffer.from(t)]))))
  const result = spawnSync(native, [path], { encoding: 'utf8', timeout: 12000 })
  evidence.runs.desktop = {
    executable: native,
    code: result.status,
    signal: result.signal,
    stderr: result.stderr,
    error: result.error?.message,
    lines: result.stdout?.split(/\r?\n/).filter(Boolean) || [],
  }
}

function check(run) {
  assert.ok(run.lines.includes('PROBE-DONE'))
  if (run.data) {
    assert.deepEqual(run.errors, [])
    assert.equal(run.data.failure, undefined)
    assert.deepEqual(run.data.sha256, evidence.expectedSHA256)
    const ready = run.data.events.findIndex((e) => e.type === 'Ready' && e.frame === 1)
    // Initial run showed a startup loop before the first Lua draw in this port.
    assert.ok(ready >= 0 && ready < run.data.events.findIndex((e) => e.text?.startsWith('PROBE|1|start|')))
    if (run.data.observe) {
      for (const frame of [1, 2, 3]) {
        const after = run.data.events.findIndex((e) =>
          e.text?.startsWith('PROBE|' + frame + '|after-present|'),
        )
        const next = run.data.events.findIndex((e) => e.text?.startsWith('PROBE|' + (frame + 1) + '|start|'))
        const callback = run.data.events.findIndex(
          (e) => e.type === 'ObservedPostMainLoop' && e.frame === frame + 1,
        )
        assert.ok(after >= 0 && after < callback && callback < next)
      }
    }
  } else assert.equal(run.code, 0)
  const sample = (frame, phase) => {
    const line = run.lines.find((text) => text.startsWith('PROBE|' + frame + '|' + phase + '|'))
    assert.ok(line, 'missing ' + frame + ' ' + phase)
    const [drawcalls, batched, bytes] = line.split('|').slice(3).map(Number)
    assert.ok([drawcalls, bytes].every((n) => Number.isSafeInteger(n) && n >= 0))
    return { drawcalls, batched, bytes }
  }
  const baseline = sample(1, 'before-present')
  assert.equal(baseline.drawcalls, 0)
  assert.equal(baseline.bytes, 0)
  assert.equal(sample(2, 'allocated').bytes - baseline.bytes, 16 * 8 * 4)
  assert.deepEqual(sample(2, 'eight-draws'), { drawcalls: 1, batched: 7, bytes: 512 })
  assert.equal(sample(2, 'flushed').drawcalls, 1)
  assert.equal(sample(2, 'before-present').drawcalls, 1)
  assert.equal(sample(2, 'after-present').drawcalls, 0)
  assert.equal(sample(3, 'before-present').drawcalls, 1)
  assert.equal(sample(3, 'after-present').drawcalls, 0)
  // This observed field is an engine statistic. It need not drop when a Lua handle is released.
  assert.equal(sample(4, 'released').bytes, 512)
  assert.equal(sample(4, 'after-present').bytes, 512)
  run.passed = true
}

try {
  for (const name of ['chrome', 'firefox', 'desktop', 'chrome-observed', 'firefox-observed']) {
    try {
      if (name === 'desktop') runNative()
      else await runWeb(name)
      check(evidence.runs[name])
    } catch (error) {
      evidence.runs[name] ??= {}
      evidence.runs[name].failure = String(error)
      process.exitCode = 1
    }
    console.log(name, evidence.runs[name].failure || 'PASS', evidence.runs[name].lines)
    save()
  }
} finally {
  evidence.finishedUTC = new Date().toISOString()
  save()
}
