import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium, firefox, webkit } from 'playwright'
import { unzipSync } from 'fflate'
import png from 'pngjs'

const url = 'http://localhost:4173/m0/'
const out = process.env.M0_RESULTS || 'test-output'
const engine = process.env.M0_BROWSER || 'chrome'
mkdirSync(out, { recursive: true })
const save = (name, content) => writeFileSync(join(out, name), content)
const json = (name, value) => save(name, JSON.stringify(value, null, 2) + '\n')
const hash = (data) => createHash('sha256').update(data).digest('hex')
const browser = await { chromium, chrome: chromium, firefox, webkit }[engine].launch(
  engine === 'chrome' ? { channel: 'chrome' } : {},
)
const report = {
  url,
  engine,
  version: browser.version(),
  date: new Date().toISOString(),
  cold: [],
  warm: [],
  enable: [],
  hangs: [],
  memory: {},
  tests: [],
  console: [],
  network: [],
  runs: [],
}
let page, cdp
const source = readFileSync('fixture/main.lua', 'utf8')
const speed = (n) => source.replace('speed = 120', 'speed = ' + n)
const screenshot = (name) => page.screenshot({ path: join(out, name + '.png') })
function passed(id) {
  report.tests.push(id)
  console.log('PASS', id)
}

// Observe the actual structured-clone input and the real Web Audio nodes.
// The test never supplies a frame, an audio buffer, or an execution result.
function observe() {
  const workers = new Set()
  const starts = []
  const audio = []
  window.probe = { workers, starts, audio, stops: 0, disconnects: 0 }
  const digest = async (data) =>
    Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', data)), (n) =>
      n.toString(16).padStart(2, '0'),
    ).join('')
  window.Worker = class extends Worker {
    postMessage(command, ...args) {
      super.postMessage(command, ...args)
      if (command.type !== 'Start') return
      workers.add(this)
      const { runId, revision, saveScope, files } = command
      const start = { runId, revision, saveScope, hashes: {} }
      starts.push(start)
      for (const [path, bytes] of Object.entries(files)) {
        digest(bytes).then((hex) => (start.hashes[path] = hex))
      }
    }
    terminate() {
      workers.delete(this)
      super.terminate()
    }
  }
  const start = AudioBufferSourceNode.prototype.start
  AudioBufferSourceNode.prototype.start = function (...args) {
    start.apply(this, args)
    audio.push({
      loop: this.loop,
      duration: this.buffer.duration,
      state: this.context.state,
      peak: Math.max(...this.buffer.getChannelData(0)),
    })
  }
  const stop = AudioBufferSourceNode.prototype.stop
  AudioBufferSourceNode.prototype.stop = function (...args) {
    window.probe.stops++
    stop.apply(this, args)
  }
  const disconnect = GainNode.prototype.disconnect
  GainNode.prototype.disconnect = function (...args) {
    window.probe.disconnects++
    return disconnect.apply(this, args)
  }
}

async function open(scope = '') {
  page = await browser.newPage({ viewport: { width: 1360, height: 830 } })
  page.setDefaultTimeout(8000)
  await page.addInitScript(observe)
  page.on('pageerror', (error) => report.console.push({ error: String(error) }))
  page.on('console', (msg) => report.console.push({ type: msg.type(), text: msg.text() }))
  page.on('response', (res) => {
    const headers = res.headers()
    report.network.push({
      url: res.url(),
      status: res.status(),
      mime: headers['content-type'],
      length: Number(headers['content-length']),
      coop: headers['cross-origin-opener-policy'] ?? null,
      coep: headers['cross-origin-embedder-policy'] ?? null,
    })
  })
  cdp = engine === 'chrome' || engine === 'chromium' ? await page.context().newCDPSession(page) : null
  await page.goto(url + scope)
  await page.waitForSelector('#run:enabled')
  report.environment = await page.evaluate(() => ({
    userAgent: navigator.userAgent,
    isolated: crossOriginIsolated,
    worker: !!window.Worker,
    offscreen: !!window.OffscreenCanvas,
    visible: document.visibilityState,
  }))
  return page.evaluate(() => performance.getEntriesByName('m0-enabled')[0].startTime)
}
async function record() {
  const data = await page.evaluate(() => ({
    starts: probe.starts,
    audio: probe.audio,
    stops: probe.stops,
    disconnects: probe.disconnects,
    logs: [...document.querySelectorAll('.row')].map((r) => [
      r.dataset.run,
      r.querySelector('span').textContent,
    ]),
  }))
  report.runs.push(data)
  return data
}
async function memory(name) {
  if (cdp) report.memory[name] = await cdp.send('Runtime.getHeapUsage')
}
function row(id, kind = '') {
  return page.locator(`.row[data-run="${id}"]` + (kind ? `[data-kind="${kind}"]` : ''))
}
async function logged(id, text) {
  const match = row(id).filter({ hasText: text }).last()
  await match.waitFor()
  return match.locator('span').textContent()
}
async function launch(id, mode = 'normal', wait = true) {
  if ((await page.inputValue('#mode')) !== mode) await page.selectOption('#mode', mode)
  await page.click(id === 1 ? '#run' : '#restart')
  if (wait) {
    await row(id, 'ready').waitFor()
    return Number(await row(id, 'ready').getAttribute('data-ms'))
  }
}
async function stop(id, forced = false) {
  await page.click('#stop')
  await row(id, 'stop').waitFor()
  assert.match(await row(id, 'stop').textContent(), forced ? /강제 종료/ : /정지 완료/)
  assert.equal(await page.locator('canvas').count(), 0)
  assert.equal(await page.evaluate(() => probe.workers.size), 0)
  return Number(await row(id, 'stop').getAttribute('data-ms'))
}
async function download(name) {
  const pending = page.waitForEvent('download')
  await page.click('#download')
  const dl = await pending
  await dl.saveAs(join(out, name))
  const bytes = readFileSync(join(out, name))
  assert.ok((await page.getAttribute('#download', 'title')).endsWith(hash(bytes)))
  const zip = unzipSync(bytes)
  const files = Object.fromEntries(Object.entries(zip).map(([path, data]) => [path, hash(data)]))
  const web = await page.evaluate(() => probe.starts.at(-1))
  assert.deepEqual(files, web.hashes)
  assert.equal(Object.keys(files).length, 9)
  return { files, digest: hash(bytes), web, source: new TextDecoder().decode(zip['main.lua']) }
}
const screen = async (name) => {
  const data = await page.locator('canvas').screenshot()
  if (name) save(name + '.png', data)
  return png.PNG.sync.read(data)
}
function pixel(image, x, y) {
  const index = (image.width * y + x) * 4
  return [...image.data.subarray(index, index + 3)]
}

try {
  for (let i = 0; i < 3; i++) {
    report.enable.push(await open())
    if (i === 2) {
      await screenshot('idle')
      await memory('before')
    }
    report.cold.push(await launch(1))
    await logged(1, 'LOVE 11.4.0')
    if (i < 2) {
      await stop(1)
      await record()
      await page.context().close()
    }
  }
  await memory('first')
  await screenshot('running')
  const baseline = await screen('normal')
  assert.deepEqual(await page.locator('canvas').evaluate((c) => [c.width, c.height]), [640, 360])
  assert.notDeepEqual(pixel(baseline, 300, 150), pixel(baseline, 320, 200))
  assert.ok(report.network.some((r) => r.url.endsWith('love.wasm') && r.mime === 'application/wasm'))
  assert.ok(report.network.every((r) => r.status === 200 && r.url.startsWith(url)))
  assert.ok(!report.console.some((c) => c.error || c.type === 'error'))
  passed('M0-01')
  let id = 1
  for (let n = 0; n < 5; n++) report.warm.push(await launch(++id))
  await logged(id, 'step=160')
  await page.keyboard.down('ArrowRight')
  await page.waitForTimeout(200)
  await page.focus('#source')
  await page.keyboard.up('ArrowRight')
  const movement = await logged(id, 'up right')
  const x = Number(movement.match(/x=(\d+)/)[1])
  assert.ok(x > 100)
  await page.waitForTimeout(180)
  await page.fill('#source', speed(240))
  assert.ok(await page.isVisible('#modified'))
  await page.click('canvas')
  await page.keyboard.down('Space')
  await page.keyboard.down('Space')
  await page.keyboard.up('Space')
  assert.ok((await logged(id, 'up space')).includes('x=' + x + ' '))
  assert.equal(await row(id).filter({ hasText: 'tone=play' }).count(), 1)
  const old = await download('m0.love')
  assert.equal(old.source, source)
  for (const [path, digest] of Object.entries(old.files)) {
    assert.equal(hash(readFileSync(join('fixture', path))), digest)
  }
  json('hashes.json', { ...old, source: undefined })
  const audio = await page.evaluate(() => probe.audio)
  assert.equal(audio.length, 1)
  assert.ok(audio[0].peak > 0 && audio[0].duration === 0.25 && audio[0].state === 'running')
  await launch(++id)
  await logged(id, 'step=220')
  await logged(id, 'speed=240')
  await screenshot('edited')
  passed('M0-02')
  await launch(++id, 'error', false)
  const line =
    readFileSync('fixture/game/move.lua', 'utf8')
      .split('\n')
      .findIndex((l) => l.includes('error("M0_ERROR")')) + 1
  await logged(id, `game/move.lua:${line}: M0_ERROR`)
  await row(id, 'stop').waitFor()
  assert.match(await row(id, 'error').textContent(), /stack traceback:/)
  assert.equal(await row(id, 'ready').count(), 0)
  await screenshot('error')
  await launch(++id)
  await logged(id, 'speed=240')
  passed('M0-03')

  for (const [phase, suffix] of [
    ['load', 'a'],
    ['update', 'b'],
    ['draw', 'c'],
  ]) {
    const mode = 'hang-' + phase
    for (let n = 0; n < 3; n++) {
      await launch(++id, mode, false)
      await logged(id, 'ENTER ' + mode)
      assert.equal(await row(id, 'ready').count(), phase === 'load' ? 0 : 1)
      const value = 241 + report.hangs.length
      await page.fill('#source', speed(value))
      if (n === 0) {
        await page.getByText('응답이 없습니다.', { exact: false }).waitFor()
        // Firefox waits on the blocked OffscreenCanvas when taking a screenshot.
        if (engine !== 'firefox') await screenshot(mode)
      }
      const ms = await stop(id, true)
      if (engine === 'firefox' && n === 0) await screenshot(mode + '-stopped')
      assert.equal(await page.inputValue('#source'), speed(value))
      const ready = await launch(++id)
      await logged(id, 'speed=' + value)
      await page.keyboard.press('Space')
      await logged(id, 'tone=play')
      report.hangs.push({ phase, id: id - 1, ms, recovery: id, ready, value })
    }
    passed('M0-04' + suffix)
  }
  await memory('afterHangs')
  await page.keyboard.press('l')
  await logged(id, 'loop=true')
  const before = await page.evaluate(() => [probe.stops, probe.disconnects])
  await page.evaluate(() => {
    const restart = document.querySelector('#restart')
    const editor = document.querySelector('#source')
    restart.click()
    restart.click()
    editor.value = editor.value.replace('speed = 249', 'speed = 310')
    editor.dispatchEvent(new Event('input'))
    restart.click()
  })
  id += 3
  await row(id, 'ready').waitFor()
  await logged(id, 'speed=310')
  assert.deepEqual(await page.evaluate(() => probe.starts.slice(-2).map((r) => r.runId)), [id - 3, id])
  const after = await page.evaluate(() => [probe.stops, probe.disconnects])
  assert.ok(after[0] > before[0] && after[1] > before[1])
  await page.evaluate(() => {
    const worker = [...probe.workers][0]
    const { runId, revision } = probe.starts.at(-2)
    for (const msg of [
      { type: 'Error', raw: 'late-error' },
      { type: 'Log', text: 'late-log' },
      { type: 'Play', id: 123 },
    ]) {
      worker.dispatchEvent(new MessageEvent('message', { data: { ...msg, runId, revision } }))
    }
  })
  assert.doesNotMatch(await page.locator('#logs').innerText(), /late-error|late-log|TypeError/)
  assert.equal(await page.evaluate(() => probe.workers.size), 1)
  await stop(id)
  await page.route('**/love.wasm', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 400))
    await route.continue().catch(() => {})
  })
  await launch(++id, 'normal', false)
  await logged(id, 'WASM 초기화')
  await stop(id)
  await page.waitForTimeout(500)
  assert.equal(await row(id, 'ready').count(), 0)
  assert.equal(await page.getAttribute('#state', 'data-state'), 'Idle')
  await page.unroute('**/love.wasm')
  passed('M0-05')

  const isolated = source.replace(
    'local fs = love.filesystem',
    `local fs = love.filesystem
  print("editor visible=" .. tostring(fs.getInfo("editor-only.txt") ~= nil))
  assert(fs.write("editor-only.txt", "game"))`,
  )
  await page.fill('#source', isolated)
  await page.evaluate(() => localStorage.setItem('editor-only.txt', 'editor'))
  await launch(++id)
  await logged(id, 'editor visible=false')
  await logged(id, 'probe=absent')
  await page.keyboard.press('f')
  await logged(id, 'probe match=true M0 120')
  assert.equal(await page.inputValue('#source'), isolated)
  assert.equal(await page.evaluate(() => localStorage.getItem('editor-only.txt')), 'editor')
  assert.equal(await page.evaluate(() => probe.starts.at(-1).hashes['main.lua']), hash(isolated))
  await stop(id)
  await record()
  await page.goto(url + '?saveScope=other')
  await page.waitForSelector('#run:enabled')
  await launch((id = 1))
  await logged(id, 'save=/home/other/love/full-in-love-m0')
  await logged(id, 'probe=absent')
  assert.equal(await page.evaluate(() => localStorage.getItem('editor-only.txt')), 'editor')
  assert.equal(await page.inputValue('#source'), source)
  passed('M0-06')
  const normal = await screen()
  await page.keyboard.press('s')
  await logged(id, 'shader=true')
  const invert = await screen('inverted')
  await page.keyboard.press('s')
  await logged(id, 'shader=false')
  const restored = await screen('restored')
  const channels = [normal, invert, restored].map((img) => pixel(img, 317, 150))
  assert.deepEqual(channels[0], channels[2])
  assert.deepEqual(
    channels[1],
    channels[0].map((c) => 255 - c),
  )
  report.shader = channels
  passed('M0-07')
  await page.fill('#source', 'local = error')
  await launch(++id, 'normal', false)
  await row(id, 'stop').waitFor()
  assert.match(await row(id, 'error').textContent(), /main.lua:1:/)
  await page.fill('#source', 'print("Error: ordinary output")\n' + source)
  await launch(++id)
  await logged(id, 'Error: ordinary output')
  await stop(id)
  passed('edited Lua syntax and recovery')
  await record()
  assert.ok(!report.console.some((c) => c.error || c.type === 'error'))
  console.log(
    'Cold',
    report.cold,
    'Warm',
    report.warm,
    'Stop',
    report.hangs.map((h) => h.ms),
  )
} catch (error) {
  if (page && !page.isClosed()) {
    console.error((await page.locator('body').innerText()).slice(-1200))
    if (engine !== 'firefox') await screenshot('failed')
    await record()
  }
  throw error
} finally {
  json('measurements.json', report)
  await browser.close()
}
