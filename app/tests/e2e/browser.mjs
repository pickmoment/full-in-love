import { chromium, firefox } from 'playwright'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { unzipSync } from 'fflate'

import { walk } from '../fixtures/project.ts'
import { backup } from '../../src/archive/backup.ts'
const engine = process.env.M1_BROWSER || 'chrome'
const url = process.env.EDITOR_URL ?? 'http://localhost:4174/'
const out = process.env.M1_RESULTS || 'test-output'
mkdirSync(out, { recursive: true })
const save = (path, value) => writeFileSync(join(out, path), value)
const hash = (data) => createHash('sha256').update(data).digest('hex')
const hashes = (files) => Object.fromEntries(Object.entries(files).map(([k, v]) => [k, hash(v)]))
const text = (bytes) => new TextDecoder().decode(bytes)
const source = readFileSync('templates/walk/main.lua', 'utf8')
const move = readFileSync('templates/walk/game/move.lua', 'utf8')
const speed = (n) => source.replace('speed = 120', 'speed = ' + n)
const browser = await (engine === 'firefox' ? firefox : chromium).launch(
  engine === 'chrome' ? { channel: 'chrome' } : {},
)
const report = {
  date: new Date().toISOString(),
  browser: engine,
  version: browser.version(),
  url,
  headers: {},
  runs: [],
  passed: [],
  errors: [],
  cold: [],
  warm: [],
  forced: [],
  memory: [],
}
const pass = (id) => {
  console.log('PASS', id)
  report.passed.push(id)
}
const screen = (name) => p.screenshot({ path: join(out, name + '.png') })
let p, cdp
// Observe real start payloads inside the relay. No synthetic frames or game results.
function observe() {
  window.probe = { starts: [], audio: [], stops: 0, terminated: 0, keys: [], disconnects: 0 }
  const record = window.probe
  window.Worker = class extends Worker {
    postMessage(cmd, ...args) {
      super.postMessage(cmd, ...args)
      if (cmd.type === 'Input') record.keys.push([cmd.key, cmd.down])
      if (cmd.type !== 'Start') return
      const { projectId, revision, runId, files } = cmd
      const start = { projectId, revision, runId, hashes: {} }
      record.starts.push(start)
      for (const [path, bytes] of Object.entries(files)) {
        crypto.subtle
          .digest('SHA-256', bytes)
          .then(
            (sum) =>
              (start.hashes[path] = Array.from(new Uint8Array(sum), (v) =>
                v.toString(16).padStart(2, '0'),
              ).join('')),
          )
      }
    }
    terminate() {
      record.terminated++
      super.terminate()
    }
  }
  const start = AudioBufferSourceNode.prototype.start
  AudioBufferSourceNode.prototype.start = function (...args) {
    record.audio.push({
      duration: this.buffer.duration,
      loop: this.loop,
      peak: Math.max(...this.buffer.getChannelData(0)),
    })
    return start.apply(this, args)
  }
  const stop = AudioBufferSourceNode.prototype.stop
  AudioBufferSourceNode.prototype.stop = function (...args) {
    record.stops++
    return stop.apply(this, args)
  }
  const disconnect = GainNode.prototype.disconnect
  GainNode.prototype.disconnect = function (...args) {
    record.disconnects++
    return disconnect.apply(this, args)
  }
  const add = IDBObjectStore.prototype.add
  IDBObjectStore.prototype.add = function (...args) {
    if (this.name === 'blobs' && window.failure === 'quota')
      throw new DOMException('test full', 'QuotaExceededError')
    const req = add.apply(this, args)
    if (this.name === 'blobs' && window.failure === 'abort')
      req.onsuccess = () => {
        if (window.failure === 'abort') {
          window.failure = ''
          this.transaction.abort()
        }
      }
    return req
  }
}
async function open(context) {
  p = await (context ?? (await browser.newContext({ viewport: { width: 1360, height: 830 } }))).newPage()
  p.setDefaultTimeout(6500)
  p.on('pageerror', (e) => {
    console.error(e)
    report.errors.push(String(e))
  })
  p.on('response', (r) => {
    if (!r.url().includes('/runner/runtime/') && !r.url().endsWith('/')) return
    report.headers[r.url()] = { status: r.status(), ...r.headers() }
  })
  await p.addInitScript(observe)
  cdp = engine !== 'firefox' ? await p.context().newCDPSession(p) : null
  await p.goto(url)
}
const button = (name) => p.getByRole('button', { name, exact: true })
const click = (name) => button(name).click()
const idle = () => p.locator('[data-state=Idle]').waitFor()
const saved = () => p.locator('.save').filter({ hasText: '로컬 저장됨' }).waitFor()
const logs = () => p.locator('.rows').innerText()
const workspace = () => p.locator('.workspace')
const id = () => workspace().getAttribute('data-project')
const frame = () => p.frames().find((f) => f.url() === new URL('runner/', url).href)
async function memory() {
  if (cdp) {
    await cdp.send('HeapProfiler.collectGarbage')
    report.memory.push(await cdp.send('Runtime.getHeapUsage'))
  }
}
async function write(value) {
  const input = p.locator('.cm-content')
  await input.focus()
  await p.keyboard.press('ControlOrMeta+a')
  await p.keyboard.insertText(value)
  await p.waitForFunction(
    (value) => document.querySelector('.cm-line')?.textContent === value.split('\n')[0],
    value,
  )
}
async function run() {
  const old = await p.evaluate(() => document.querySelector('.console select')?.value ?? null)
  await p.locator('#run').click()
  await p.waitForFunction(
    (old) =>
      document.querySelector('.workspace')?.dataset.state === 'Running' &&
      document.querySelector('.console select')?.value !== old,
    old,
  )
  const snapshot = await frame().evaluate(() => probe.starts[0])
  const trace = await logs()
  report.runs.push({ ...snapshot, trace })
  return Number(trace.match(/첫 화면 ([\d.]+)/)?.[1])
}
async function stop() {
  await p.locator('#stop').click()
  await idle()
  const trace = await logs()
  assert.doesNotMatch(trace, /종료 미확인/)
  assert.equal(await p.locator('iframe,canvas').count(), 0)
  return trace
}
async function download(name) {
  const quick = name.includes('작업 백업')
  if (!quick) await click('내보내기')
  const choice = quick
    ? button(name)
    : p.locator('dialog .choice').filter({ hasText: new RegExp('^' + name) })
  const [download] = await Promise.all([p.waitForEvent('download'), choice.click()])
  return readFileSync(await download.path())
}
async function restore(data) {
  await p
    .locator('input[type=file]')
    .setInputFiles({ name: 'walk.backup.zip', mimeType: 'application/zip', buffer: data })
}
async function file(path) {
  await p.getByRole('searchbox', { name: '파일 검색' }).fill(path)
  await p.locator('.file').filter({ hasText: path }).first().click()
  await p.getByRole('searchbox', { name: '파일 검색' }).fill('')
}
async function manage(name) {
  await click('파일 관리')
  await p.locator('dialog').getByText(name, { exact: true }).click()
}
async function create(path) {
  await click('Lua 만들기')
  await p.locator('dialog input').fill(path)
  await p.locator('dialog .primary').click()
}
async function home() {
  await click('프로젝트 목록')
  await p.locator('.home').waitFor()
}
async function start() {
  await restore(Buffer.from(await backup(walk())))
  await saved()
}
async function head() {
  return p.evaluate(async () => {
    const req = (r) =>
      new Promise((ok, no) => {
        r.onsuccess = () => ok(r.result)
        r.onerror = () => no(r.error)
      })
    const db = await req(indexedDB.open('full-in-love'))
    const row = await req(
      db
        .transaction('projects')
        .objectStore('projects')
        .get(document.querySelector('.workspace').dataset.project),
    )
    db.close()
    return row
  })
}
try {
  for (let i = 0; i < 3; i++) {
    await open()
    await screen('home')
    await start()
    await memory()
    report.cold.push(await run())
    await memory()
    if (i < 2) await p.context().close()
  }
  const firstId = await id()
  await screen('running')
  for (let i = 0; i < 5; i++) report.warm.push(await run())
  const runtimeFiles = await p.evaluate(() =>
    performance
      .getEntriesByType('resource')
      .map(({ name }) => new URL(name).pathname)
      .filter((path) => path.includes('/runner/runtime/'))
      .map((path) => path.split('/').at(-1))
      .sort(),
  )
  assert.deepEqual(runtimeFiles, ['love.js', 'love.wasm'])
  assert.equal(await frame().locator('script[src]').count(), 0)
  pass('Editor loads runtime once and relay has no external script')
  await p.keyboard.down('ArrowRight')
  await p.waitForTimeout(150)
  await click('편집기로 Esc')
  await p.keyboard.up('ArrowRight')
  await frame().waitForFunction(() => probe.keys.length === 2)
  assert.deepEqual(await frame().evaluate(() => probe.keys), [
    ['right', true],
    ['right', false],
  ])
  await write(speed(240))
  await saved()
  assert.match(await p.locator('.hint').innerText(), /변경 사항/)
  await p.setViewportSize({ width: 390, height: 820 })
  await click('게임')
  assert.equal(await frame().evaluate(() => probe.starts[0].runId), 6)
  await screen('narrow')
  for (const width of [360, 820, 1024, 1440, 1360]) {
    await p.setViewportSize({ width, height: 830 })
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  }
  await run()
  assert.match(await logs(), /속도 240/)
  await p.keyboard.press('Space')
  await p.waitForFunction(() => probe.audio.length > 0)
  report.audio = await p.evaluate(() => probe.audio)
  await p.keyboard.press('Escape')
  assert.ok(await p.locator('.cm-content').evaluate((n) => document.activeElement === n))
  for (const [v, x] of [
    [120, 160],
    [240, 220],
  ]) {
    await write(
      speed(v).replace('print("속도 "', 'print("step=" .. move(100, 1, player.speed, 0.5))\n  print("속도 "'),
    )
    await run()
    assert.ok((await logs()).includes('step=' + x))
  }
  await write(speed(240))
  await stop()
  pass('M1-06')
  await file('game/move.lua')
  await write('error("M1_ERROR")\n' + move)
  await p.locator('#run').click()
  await p.locator('.rows .error').waitFor()
  await idle()
  report.moduleStack = await p.locator('.rows details pre').textContent()
  assert.match(report.moduleStack, /stack traceback:/)
  report.moduleError = await logs()
  assert.match(report.moduleError, /game\/move.lua:1/)
  await p.locator('.rows .error button').click()
  await screen('error')
  await write('-- edited\n' + move)
  await p.locator('.rows .error button').click()
  await p.getByText('실행 당시 코드', { exact: false }).waitFor()
  await screen('compare')
  await click('현재 편집본 열기')
  await manage('파일 이름 변경')
  assert.match(await p.locator('dialog').innerText(), /main.lua:5/)
  await click('취소')
  await manage('파일 이름 변경')
  await p.locator('dialog input').fill('game/old.lua')
  await p.locator('dialog .primary').click()
  await create('game/move.lua')
  await write(move)
  await p.locator('.rows .error button').click()
  assert.match(await p.locator('dialog').innerText(), /game\/old.lua/)
  await click('닫기')
  await run()
  await stop()
  pass('M1-03,07')
  await file('main.lua')
  await click('콜백 삽입')
  await p.locator('dialog select').selectOption('update')
  await click('적용')
  await saved()
  assert.match(text(unzipSync(await download('편집용 백업'))['main.lua']), /여기에 코드를/)
  await click('실행 취소')
  assert.equal(text(unzipSync(await download('편집용 백업'))['main.lua']), speed(240))
  await saved()
  pass('M1-05')
  await p.reload()
  await p.locator('.recentList button').first().click()
  await saved()
  assert.equal(await id(), firstId)
  assert.equal(text(unzipSync(await download('편집용 백업'))['main.lua']), speed(240))
  pass('M1-10')
  await home()
  await start()
  const secondId = await id()
  assert.notEqual(secondId, firstId)
  await home()
  await click('빈 프로젝트')
  await saved()
  assert.equal(new Set([await id(), firstId, secondId]).size, 3)
  await run()
  assert.deepEqual(Object.keys(report.runs.at(-1).hashes).sort(), ['assets/ko.ttf', 'licenses/NotoSansKR.txt', 'main.lua'])
  await stop()
  await write(readFileSync('templates/blank/main.lua', 'utf8') + `
local loadBlank = love.load
function love.load()
  loadBlank()
  assert(love.graphics.getFont():hasGlyphs("안녕, LÖVE!"))
  print("한글 글리프 확인")
end
`)
  await run()
  assert.match(await logs(), /한글 글리프 확인/)
  await stop()
  pass('M1-01')
  await write('local = 12')
  await p.locator('#run').click()
  await p.locator('.rows .error button').waitFor()
  await idle()
  report.syntaxError = await p.locator('.rows details pre').textContent()
  assert.match(await p.locator('.rows .error button').innerText(), /main.lua:1/)
  await p.locator('.rows .error button').click()
  await write('function love.load() print("Error: main.lua:1: ordinary output") end')
  await run()
  assert.match(await logs(), /ordinary output/)
  assert.equal(await p.locator('.rows .error').count(), 0)
  await stop()
  pass('M1-07 syntax and ordinary print')
  await home()
  const removeBlank = p.getByRole('button', { name: '빈 프로젝트 삭제', exact: true })
  const confirmDelete = p.getByRole('dialog', { name: '프로젝트 삭제' })
  await removeBlank.click()
  await confirmDelete.getByRole('button', { name: '취소', exact: true }).click()
  await removeBlank.click()
  await confirmDelete.getByRole('button', { name: '삭제', exact: true }).click()
  await removeBlank.waitFor({ state: 'detached' })
  await p.reload()
  await p.locator('.recentOpen').first().waitFor()
  assert.equal(await removeBlank.count(), 0)
  assert.equal(await p.locator('.recentOpen').count(), 2)
  pass('Project delete confirmation, reload and other projects')
  await start()
  await more()
  await regression()
  assert.deepEqual(report.errors, [])
} catch (e) {
  console.error(
    await p
      ?.locator('body')
      .innerText()
      .then((x) => x.slice(-1100))
      .catch(() => ''),
  )
  await screen('failure').catch(() => {})
  throw e
} finally {
  save('measurements.json', JSON.stringify(report, null, 2) + '\n')
  await browser.close()
}
async function more() {
  await create('one/a.lua')
  await write('return 1')
  await create('two/a.lua')
  await write('return 2')
  await p.getByRole('searchbox', { name: '파일 검색' }).fill('a.lua')
  assert.equal(await p.locator('.file').count(), 2)
  await file('one/a.lua')
  assert.match(await p.locator('.cm-content').innerText(), /return 1/)
  for (const [type, name] of [
    ['png', 'hero.png'],
    ['wav', 'tone.wav'],
  ]) {
    const upload = async (buffer) => {
      await p
        .locator('.grid input[type=file]')
        .setInputFiles({ name: 'copy.' + type, mimeType: 'application/octet-stream', buffer })
    }
    const bytes = readFileSync('templates/walk/assets/' + name)
    await upload(bytes)
    await p.locator('dialog .primary').click()
    await p.locator('.asset').waitFor()
    await upload(Buffer.from('invalid'))
    await p.locator('.notice.error').waitFor()
    assert.equal(hash(unzipSync(await download('편집용 백업'))['assets/copy.' + type]), hash(bytes))
    await upload(type === 'png' ? readFileSync('templates/walk/assets/dusk.png') : bytes)
    await click('기존 파일 교체')
    await p.locator('dialog').waitFor({ state: 'hidden' })
    if (type === 'png') await p.getByText('320 × 180', { exact: false }).waitFor()
    await manage('파일 삭제')
    await p.locator('dialog .danger').click()
  }
  await file('main.lua')
  await p
    .locator('.cm-line')
    .filter({ hasText: 'assets/hero.png' })
    .locator('span')
    .filter({ hasText: 'assets/hero.png' })
    .click()
  await p.getByText('32 × 32', { exact: false }).waitFor()
  await click('Lua로 사용')
  await click('적용')
  await click('실행 취소')
  assert.equal(text(unzipSync(await download('편집용 백업'))['main.lua']), source)
  pass('M1-02')
  await write('love.graphics.')
  await p.keyboard.press('Control+Space')
  await p.locator('.cm-tooltip-autocomplete').waitFor()
  await p.keyboard.press('Escape')
  await write('require("game.")')
  await p.keyboard.press('ArrowLeft')
  await p.keyboard.press('ArrowLeft')
  await p.keyboard.press('Control+Space')
  await p.locator('.cm-tooltip-autocomplete').getByText('game.move', { exact: true }).waitFor()
  await p.waitForTimeout(120) // CodeMirror ignores acceptance for the first 75 ms.
  await p.keyboard.press('Enter')
  await p.locator('.cm-tooltip-autocomplete').waitFor({ state: 'hidden' })
  assert.equal((await p.locator('.cm-content').innerText()).trim(), 'require("game.move")')
  if (cdp) {
    await write('-- ')
    await cdp.send('Input.imeSetComposition', { text: '한글', selectionStart: 2, selectionEnd: 2 })
    await p
      .locator('.cm-content')
      .dispatchEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true })
    await cdp.send('Input.insertText', { text: '한글' })
    await saved()
    assert.equal(text(unzipSync(await download('편집용 백업'))['main.lua']).trim(), '-- 한글')
    await idle()
    pass('M1-04 CDP composition')
  }
  await write(source)
  await saved()
  await home()
  await start()
  const marker = await p.evaluate(async () => {
    return new Promise((ok, no) => {
      const req = indexedDB.open('editor-only', 1)
      req.onupgradeneeded = () => req.result.createObjectStore('test')
      req.onerror = () => no(req.error)
      req.onsuccess = () => {
        const db = req.result
        const tx = db.transaction('test', 'readwrite')
        tx.objectStore('test').put('private', 'marker.txt')
        tx.oncomplete = () => {
          db.close()
          ok('private')
        }
      }
    })
  })
  const probe =
    'function love.load()\n local fs=love.filesystem\n print("prior=" .. (fs.getInfo("marker.txt") and fs.read("marker.txt") or "none"))\n fs.write("marker.txt", "game")\n print("read=" .. fs.read("marker.txt"))\nend'
  for (let round = 0; round < 2; round++) {
    await write(probe)
    await saved()
    const before = await head()
    await run()
    assert.match(await logs(), /prior=none\s+read=game/)
    assert.equal(await frame().evaluate(() => self.origin), 'null')
    const access = await frame().evaluate(async () => {
      try {
        await new Promise((resolve, reject) => {
          const req = indexedDB.open('editor-only')
          req.onerror = () => reject(req.error)
          req.onsuccess = () => {
            req.result.close()
            resolve()
          }
        })
        return 'opened'
      } catch (error) {
        return error.name
      }
    })
    assert.equal(access, 'SecurityError')
    assert.equal(
      await p.evaluate(
        () =>
          new Promise((ok) => {
            const req = indexedDB.open('editor-only')
            req.onsuccess = () => {
              const db = req.result
              const r = db.transaction('test').objectStore('test').get('marker.txt')
              r.onsuccess = () => {
                db.close()
                ok(r.result)
              }
            }
          }),
      ),
      marker,
    )
    assert.deepEqual(await head(), before)
    assert.equal(report.runs.at(-1).hashes['main.lua'], hash(probe))
    await stop()
    await home()
    await start()
  }
  pass('M1-09')
  await memory()
  for (const phase of ['load', 'update', 'draw']) {
    for (let n = 0; n < 3; n++) {
      const guard = phase === 'load' ? 'true' : 'drawn'
      const stuck =
        'local drawn = false\nfunction love.' +
        phase +
        '()\n if ' +
        guard +
        ' then print("ENTER ' +
        phase +
        '") while true do end end\n drawn=true\nend'
      await write(stuck)
      await p.locator('#run').click()
      await p
        .locator('.rows')
        .getByText('ENTER ' + phase, { exact: true })
        .waitFor()
      if (!n) {
        await p.getByText('응답 없음', { exact: false }).waitFor()
        await screen('hang-' + phase)
      }
      const input = await frame().evaluate(() => probe.starts[0])
      const value = 241 + report.forced.length
      await write(speed(value))
      const trace = await stop()
      const ms = Number(trace.match(/강제 종료 · ([\d.]+)/)?.[1])
      assert.ok(ms > 0)
      report.forced.push({ phase, ...input, trace, ms })
      await run()
      assert.match(await logs(), new RegExp('속도 ' + value))
      await stop()
    }
    pass('M1-08 ' + phase)
  }
  await memory()
  await write(source.replace('print("속도 "', 'tone:setLooping(true) tone:play()\n  print("속도 "'))
  await run()
  await p.waitForFunction(() => probe.audio.some((a) => a.loop))
  await write(speed(310))
  const previous = await frame().evaluate(() => probe.starts[0].runId)
  await p.evaluate(() => {
    for (let i = 0; i < 3; i++) document.querySelector('#run').click()
  })
  await p.waitForFunction(
    (id) =>
      document.querySelector('[data-state=Running]') &&
      +document.querySelector('.console select').value === id + 3,
    previous,
  )
  assert.match(await logs(), /속도 310/)
  assert.ok(await p.evaluate(() => probe.stops > 0 && probe.disconnects > 0))
  await stop()
  await saved()
  const A = p
  await open(A.context())
  await p.locator('.recentList button').first().click()
  assert.equal(await id(), await A.locator('.workspace').getAttribute('data-project'))
  // Use a fresh page so the editor has no cached runtime.
  const runtimeWasm = /\/love\.wasm(?:\?|$)/
  await p.route(runtimeWasm, (route) => route.fulfill({ body: 'incomplete' }), { times: 1 })
  await p.locator('#run').click()
  await p.locator('.rows').getByText(/파일 해시 불일치/).first().waitFor()
  await idle()
  const pending = Promise.withResolvers()
  await p.route(runtimeWasm, (route) => pending.resolve(route), { times: 1 })
  const requested = p.waitForRequest(runtimeWasm)
  await p.locator('#run').click()
  await requested
  await p.locator('[data-state=Starting]').waitFor()
  await stop()
  await (await pending.promise).continue()
  await run()
  await stop()
  pass('M1-08 restart, audio, retry after bad runtime, stop during download')
  const B = p
  p = A
  await write(speed(400))
  await saved()
  p = B
  await write(speed(401))
  await p.locator('.save').filter({ hasText: '저장 충돌' }).waitFor()
  await screen('conflict')
  const conflict = await download('현재 작업 백업')
  assert.equal(text(unzipSync(conflict)['main.lua']), speed(401))
  await click('최신 저장본 열기')
  await click('변경 폐기 후 최신본 열기')
  await saved()
  assert.equal(text(unzipSync(await download('편집용 백업'))['main.lua']), speed(400))
  pass('M1-11')
  const before = await head()
  await p.evaluate(() => (window.failure = 'abort'))
  await write(speed(420))
  await p.locator('.save').filter({ hasText: '저장 실패' }).waitFor()
  assert.deepEqual(await head(), before)
  await p.evaluate(() => (window.failure = 'quota'))
  await write(speed(430))
  await click('저장 재시도')
  await p.getByText('저장 공간이 부족합니다.', { exact: false }).waitFor()
  await screen('quota')
  const latest = await download('최신 작업 백업')
  save('quota.backup.zip', latest)
  assert.equal(text(unzipSync(latest)['main.lua']), speed(430))
  assert.deepEqual(await head(), before)
  await p.evaluate(() => (window.failure = ''))
  await click('저장 재시도')
  await saved()
  assert.notEqual((await head()).headId, before.headId)
  await p.context().close()
  await open()
  await p.evaluate(() => (window.failure = 'quota'))
  await click('빈 프로젝트')
  await p.locator('.save').filter({ hasText: '저장 실패' }).waitFor()
  assert.ok(unzipSync(await download('최신 작업 백업'))['main.lua'])
  await click('프로젝트 목록')
  await click('변경 폐기 후 이동')
  assert.equal(await p.locator('.recentList button').count(), 0)
  pass('M1-12')
  await restore(latest)
  await p.locator('.home .error').waitFor()
  assert.equal(await p.locator('.recentList button').count(), 0)
  await p.reload()
  await p.locator('.empty').waitFor()
  pass('M1-14 registration rollback')
  await restore(latest)
  await saved()
  await idle()
  const original = await id()
  assert.equal(text(unzipSync(await download('편집용 백업'))['main.lua']), speed(430))
  await home()
  await restore(latest)
  await saved()
  assert.notEqual(await id(), original)
  pass('M1-15')
  await write(speed(240))
  const results = {}
  for (const [name, suffix] of [
    ['편집용 백업', 'backup.zip'],
    ['프로젝트 ZIP', 'zip'],
    ['실행용 .love', 'love'],
  ]) {
    const data = await download(name)
    save('walk.' + suffix, data)
    const files = unzipSync(data)
    assert.equal(text(files['main.lua']), speed(240))
    results[suffix] = hashes(files)
  }
  await run()
  const web = report.runs.at(-1).hashes
  assert.deepEqual(results.zip, web)
  assert.deepEqual(results.love, web)
  save('hashes.json', JSON.stringify({ web, ...results }, null, 2) + '\n')
  await screen('restored')
  await stop()
  pass('M1-16 web vs zip vs love')
}
async function regression() {
  const { m0 } = await import('../fixtures/regression.mjs')
  const fixture = Buffer.from(await m0())
  const stats = (report.m0 = { cold: [], warm: [], forced: [] })
  for (let i = 0; i < 3; i++) {
    await p.context().close()
    await open()
    await restore(fixture)
    await saved()
    stats.cold.push(await run())
    assert.match(await logs(), /step=160/)
  }
  for (let i = 0; i < 5; i++) stats.warm.push(await run())
  await stop()
  await file('mode.lua')
  for (const phase of ['load', 'update', 'draw']) {
    for (let i = 0; i < 3; i++) {
      await write('return "hang-' + phase + '"\n')
      await p.locator('#run').click()
      await p
        .locator('.rows')
        .getByText('ENTER hang-' + phase, { exact: true })
        .waitFor()
      const input = await frame().evaluate(() => probe.starts[0])
      const trace = await stop()
      const ms = Number(trace.match(/강제 종료 · ([\d.]+)/)?.[1])
      assert.ok(ms > 0)
      stats.forced.push({ phase, ...input, trace, ms })
      await write('return "normal"\n')
      await run()
      await stop()
    }
  }
  pass('M0 fixture: cold x3, warm x5, forced x9')
}
