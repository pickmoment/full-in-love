import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { arch, release } from 'node:os'
import { join } from 'node:path'
import { unzipSync } from 'fflate'
import { chromium, firefox } from 'playwright'
import { backup } from '../../src/archive/backup.ts'
import { change, decode, encode, file, project } from '../../src/project/model.ts'
import { story } from '../../src/project/story.ts'

const engine = process.env.M5_BROWSER ?? 'chrome'
assert.ok(['chrome', 'firefox'].includes(engine))
const output = process.env.M5_RESULTS ?? `test-output/m5-performance-${engine}`
const url = process.env.M5_EDITOR_URL ?? 'http://localhost:4174/'
const runner = process.env.M5_RUNNER_URL ?? 'http://localhost:4175/runner/'
const smoke = process.env.M5_SMOKE
const loops = smoke === 'lifecycle' ? 0 : smoke ? 1 : 3
mkdirSync(output, { recursive: true })
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex')
const hashes = (files) =>
  Object.fromEntries(
    Object.keys(files)
      .sort()
      .map((p) => [p, sha(files[p])]),
  )
const build = (dir) =>
  Object.fromEntries(
    readdirSync('dist/' + dir + '/assets')
      .sort()
      .map((p) => [p, sha(readFileSync('dist/' + dir + '/assets/' + p))]),
  )
const evidence = {
  engine,
  url,
  runner,
  smoke,
  arch: arch(),
  kernel: release(),
  node: process.version,
  startedUTC: new Date().toISOString(),
  build: {
    editor: build('editor'),
    runner: build('runner'),
    runtime: JSON.parse(readFileSync('runtime.lock.json')),
  },
  methodology: {
    game: 'default story, stationary opening meadow, no input or random effects',
    clock:
      'same test-only independent performance.now bracket around each static postMainLoop callback in both modes',
    warmupAfterFirst: 120,
    measureIntervals: 600,
    repetitionsPerMode: loops,
    viewport: { width: 1400, height: 900 },
    output: '640×360 Fit, logical 640×360',
    refresh: 'headless browser loop cadence recorded; physical monitor refresh not measured',
  },
  attempts: [],
  lifecycle: {},
  errors: [],
}
const save = () => writeFileSync(join(output, 'browser.json'), JSON.stringify(evidence, null, 2) + '\n')
const browser = await (engine === 'chrome' ? chromium.launch({ channel: 'chrome' }) : firefox.launch())
evidence.version = browser.version()
const context = await browser.newContext({ viewport: evidence.methodology.viewport })
const clock = readFileSync('tests/fixtures/m5-clock.js', 'utf-8')
class Interrupted extends Error {}

await context.addInitScript(
  ({ clock, runnerOrigin, editorOrigin }) => {
    if (location.origin === runnerOrigin) {
      const RealWorker = window.Worker
      window.Worker = class extends RealWorker {
        constructor(path, options) {
          const url = new URL(path, location.href)
          if (!url.pathname.includes('/runner.worker-')) {
            super(path, options)
            return
          }
          const source = clock + '\nimportOriginal(' + JSON.stringify(url.href) + ')'
          const blob = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }))
          super(blob, options)
          this.addEventListener('message', ({ data }) => {
            if (data.type === 'M5Clock') parent.postMessage({ ...this.m5Run, ...data }, editorOrigin)
          })
          window.addEventListener('message', ({ origin, source, data }) => {
            if (source === parent && origin === editorOrigin && data?.type === 'M5ResizeCanvas')
              this.postMessage(data)
          })
        }
        postMessage(data, ...rest) {
          if (data?.type === 'Start') {
            const { projectId, revision, runId } = data
            this.m5Run = { projectId, revision, runId }
          }
          return super.postMessage(data, ...rest)
        }
      }
    }
    if (location.origin !== editorOrigin) return
    const audit = (window.m5 = { runs: [], hidden: [], audio: [], attempts: [], active: null })
    document.addEventListener('visibilitychange', () => audit.hidden.push(document.hidden))
    window.addEventListener('message', ({ origin, data }) => {
      if (origin !== runnerOrigin || data?.type !== 'M5Clock') return
      audit.runs.find((r) => r.runId === data.runId)?.frames.push(...data.batch)
    })

    const startAudio = AudioBufferSourceNode.prototype.start
    const stopAudio = AudioBufferSourceNode.prototype.stop
    AudioBufferSourceNode.prototype.start = function (...args) {
      const outcome = startAudio.apply(this, args)
      audit.audio.push({ type: 'start', runId: audit.active?.runId })
      return outcome
    }
    AudioBufferSourceNode.prototype.stop = function (...args) {
      const outcome = stopAudio.apply(this, args)
      audit.audio.push({ type: 'stop', runId: audit.active?.runId })
      return outcome
    }

    const onmessage = Object.getOwnPropertyDescriptor(MessagePort.prototype, 'onmessage')
    Object.defineProperty(MessagePort.prototype, 'onmessage', {
      ...onmessage,
      set(callback) {
        onmessage.set.call(
          this,
          callback &&
            function (event) {
              const data = event.data
              const run = data?.runId && audit.runs.find((r) => r.runId === data.runId)
              if (
                run &&
                ['Performance', 'Heartbeat', 'Ready', 'Size', 'Stopped', 'Error', 'Play', 'Silence'].includes(
                  data.type,
                )
              ) {
                if (data.type === 'Play')
                  run.events.push({ type: data.type, channels: data.channels.length, rate: data.rate })
                else run.events.push(data)
                if (data.type === 'Performance')
                  audit.inject = (message) => callback.call(this, { data: message })
              }
              return callback.call(this, event)
            },
        )
      },
    })
    const post = MessagePort.prototype.postMessage
    MessagePort.prototype.postMessage = function (data, ...rest) {
      if (data?.type === 'Start' && data.files) {
        const { projectId, runId, revision, width, height, integer } = data
        const run = {
          projectId,
          runId,
          revision,
          width,
          height,
          integer,
          events: [],
          commands: [],
          frames: [],
        }
        audit.runs.push(run)
        audit.active = run
        const sha256 = async (bytes) =>
          [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))]
            .map((b) => b.toString(16).padStart(2, '0'))
            .join('')
        Promise.all(
          Object.keys(data.files)
            .sort()
            .map(async (path) => [path, await sha256(data.files[path])]),
        ).then((pairs) => (run.files = Object.fromEntries(pairs)))
      } else if (data?.seq && audit.active?.runId === data.runId) {
        audit.active.commands.push(data)
      }
      return post.call(this, data, ...rest)
    }
  },
  { clock, runnerOrigin: new URL(runner).origin, editorOrigin: new URL(url).origin },
)
const page = await context.newPage()
page.on('pageerror', (error) => evidence.errors.push(String(error)))
page.setDefaultTimeout(12000)
const button = (name) => page.getByRole('button', { name, exact: true })
const panel = page.locator('.gamePerformance')
const screen = page.locator('.screen')
const toggle = panel.getByRole('checkbox', { name: '성능 측정' })
const state = (name) => page.locator(`.workspace[data-state="${name}"]`).waitFor()
const metricsState = (name) => page.locator(`[data-metrics-state="${name}"]`).waitFor()
const getRun = () => page.evaluate(() => window.m5.active)
const frameLabel = async () => (await panel.innerText()).match(/프레임 (\d+)/)?.[1]
const start = async () => {
  await page.locator('#run').click()
  await state('Running')
  await page.waitForFunction(() => window.m5.active?.files)
}
const stop = async () => {
  await page.locator('#stop').click()
  await state('Idle')
}
async function setMetrics(enabled) {
  await toggle.setChecked(enabled)
}
const metricCommand = (run) => run.commands.findLast(({ type }) => type === 'SetMetrics')
const reports = (run) => run.events.filter(({ type }) => type === 'Performance')

function summary(intervals) {
  const ordered = [...intervals].sort((a, b) => a - b)
  const count = ordered.length
  const elapsedMs = intervals.reduce((t, n) => t + n, 0)
  return {
    elapsedMs,
    fps: (1000 * count) / elapsedMs,
    median: (ordered[Math.floor((count - 1) / 2)] + ordered[Math.floor(count / 2)]) / 2,
    p95: ordered[Math.ceil(0.95 * count) - 1],
  }
}

function compare(report, samples) {
  const first = report.lastFrame - report.intervals
  const from = samples[first - 1]
  const to = samples[report.lastFrame - 1]
  assert.equal(from.frame, first)
  assert.equal(to.frame, report.lastFrame)
  const before = samples.slice(first - 1, report.lastFrame)
  const possible = before
    .slice(1)
    .map(({ before: now, after }, i) => [now - before[i].after, after - before[i].before])
  const lower = summary(possible.map(([lo]) => lo))
  const upper = summary(possible.map(([, hi]) => hi))
  lower.elapsedMs = to.before - from.after
  upper.elapsedMs = to.after - from.before
  const between = (value, min, max, field) =>
    assert.ok(
      value >= min - 1e-6 && value <= max + 1e-6,
      `${field} ${value} outside clock bracket [${min}, ${max}]`,
    )
  assert.equal(report.fps.source, 'postMainLoop')
  assert.equal(report.frameMs.source, 'postMainLoop')
  between(report.elapsedMs, lower.elapsedMs, upper.elapsedMs, 'elapsedMs')
  between(
    report.fps.value,
    (1000 * report.intervals) / upper.elapsedMs,
    (1000 * report.intervals) / lower.elapsedMs,
    'fps',
  )
  between(report.frameMs.value.median, lower.median, upper.median, 'median')
  between(report.frameMs.value.p95, lower.p95, upper.p95, 'p95')
  for (const field of ['drawCalls', 'textureBytes'])
    assert.deepEqual(report[field], { status: 'unavailable', reason: 'unsupported' })
}

async function download(label, path) {
  await button('내보내기').click()
  const [item] = await Promise.all([
    page.waitForEvent('download'),
    page
      .locator('dialog .choice')
      .filter({ hasText: new RegExp('^' + label) })
      .click(),
  ])
  await item.saveAs(join(output, path))
  const bytes = readFileSync(join(output, path))
  return { sha256: sha(bytes), files: hashes(unzipSync(bytes)) }
}

async function benchmark(enabled, repetition, retry) {
  const attempt = { enabled, repetition, retry }
  evidence.attempts.push(attempt)
  await page.bringToFront()
  const startHidden = await page.evaluate(() => document.hidden)
  assert.equal(startHidden, false)
  await setMetrics(enabled)
  const visibility = await page.evaluate(() => window.m5.hidden.length)
  await start()
  try {
    await page.waitForFunction(
      (visibility) => {
        const { active, hidden } = window.m5
        return (
          active.frames.length === 721 ||
          hidden.length !== visibility ||
          active.events.filter(({ type }) => type === 'Size').length > 1 ||
          document.querySelector('.workspace')?.dataset.state !== 'Running'
        )
      },
      visibility,
      { timeout: 55000, polling: 100 },
    )
    const run = await getRun()
    attempt.run = run
    assert.deepEqual([run.width, run.height, run.integer], [640, 360, false])
    if ((await page.evaluate(() => window.m5.hidden.length)) !== visibility)
      throw new Interrupted('visibility changed while sampling')
    if (run.events.filter(({ type }) => type === 'Size').length !== 1)
      throw new Interrupted('actual output size changed while sampling')
    if (run.frames.length !== 721)
      throw new Interrupted('game stopped before collecting 721 loop completions')
    assert.equal(run.events.filter(({ type }) => type === 'Ready').length, 1)
    assert.ok(run.events.filter(({ type }) => type === 'Heartbeat').length > 1)
    assert.equal(metricCommand(run)?.enabled, enabled)
    const product = reports(run).filter(({ lastFrame }) => lastFrame <= 721)
    if (enabled) {
      assert.ok(product.length >= 1)
      product.forEach((row) => compare(row, run.frames))
      await metricsState('reported')
    } else {
      assert.deepEqual(product, [])
      await metricsState('disabled')
    }
    const sampled = run.frames.slice(120)
    attempt.sample = summary(sampled.slice(1).map(({ before }, i) => before - sampled[i].before))
    assert.equal(sampled.length - 1, 600)
    assert.ok(attempt.sample.elapsedMs > 0)
    await stop()
    attempt.audio = await page.evaluate(
      (runId) => window.m5.audio.filter((event) => event.runId === runId),
      run.runId,
    )
    assert.ok(
      run.events.some(({ type }) => type === 'Play'),
      'music reached editor audio bridge',
    )
    assert.ok(
      attempt.audio.some(({ type }) => type === 'start'),
      'editor audio scheduled',
    )
    assert.ok(
      attempt.audio.some(({ type }) => type === 'stop'),
      'editor audio stopped',
    )
    if (repetition === 1 && !smoke) {
      attempt.archives = {
        zip: await download('프로젝트 ZIP', enabled ? 'enabled.zip' : 'disabled.zip'),
        love: await download('실행용', enabled ? 'enabled.love' : 'disabled.love'),
      }
      assert.deepEqual(attempt.archives.zip.files, run.files)
      assert.deepEqual(attempt.archives.love.files, run.files)
    }
    console.log('PASS timing', enabled ? 'enabled' : 'disabled', repetition, attempt.sample)
  } catch (error) {
    attempt.failure = String(error)
    attempt.run = await getRun()
    throw error
  } finally {
    save()
  }
}

async function visibility() {
  const other = await context.newPage()
  await other.bringToFront()
  const realHidden = await page.evaluate(() => document.hidden)
  evidence.lifecycle.visibility = realHidden
    ? 'native tab switch'
    : 'synthetic editor visibility event with controlled document.hidden'
  const simulate = (hidden) =>
    page.evaluate((value) => {
      Object.defineProperty(document, 'hidden', { configurable: true, value })
      document.dispatchEvent(new Event('visibilitychange'))
    }, hidden)
  if (!realHidden) await simulate(true)
  await metricsState('hidden')
  assert.equal(metricCommand(await getRun()).enabled, false)
  await page.bringToFront()
  await other.close()
  if (!realHidden) await simulate(false)
  await metricsState('pending')
  await metricsState('reported')
  assert.equal(metricCommand(await getRun()).enabled, true)
}

async function lifecycle() {
  const fixture = await story(async (path) => new Uint8Array(readFileSync(path)))
  const main = fixture.files.find(({ path }) => path === 'main.lua')
  const path = join(output, 'lifecycle-fixture.backup.zip')
  writeFileSync(
    path,
    await backup(
      change(fixture, main.id, {
        path: main.path,
        data: encode(
          decode(main.data) +
            `
local keypress = love.keypressed
function love.keypressed(key, ...)
  if key == "r" then
    assert(love.window.setMode(800, 600, {resizable = true}))
  elseif key == "e" then
    error("M5 lifecycle failure")
  elseif key == "q" then
    while true do end
  else
    return keypress(key, ...)
  end
end
print('{"type":"Performance","drawCalls":{"status":"measured","value":999,"source":"love.graphics.getStats"}}')
print('Error: M5 ordinary print')
`,
        ),
      }),
    ),
  )
  await page.reload()
  await page.locator('input[type=file]').setInputFiles(path)
  await state('Idle')
  await page.setViewportSize({ width: 360, height: 800 })
  await start()
  await metricsState('reported')
  const original = await getRun()
  assert.match(await page.locator('.rows').innerText(), /"type":"Performance".*"value":999/)
  assert.match(await page.locator('.rows').innerText(), /Error: M5 ordinary print/)
  assert.ok(!original.events.some(({ type }) => type === 'Error'))
  for (const label of ['드로우콜', '텍스처 메모리']) {
    const row = panel.locator('.metricValues > div').filter({ hasText: label })
    assert.match(await row.innerText(), /측정 불가 · 실행기 미지원/)
  }
  assert.doesNotMatch(await panel.innerText(), /999/)
  assert.ok(await page.locator('#stop').isVisible())
  assert.ok(await page.locator('#run').isVisible())
  await screen.focus()
  await page.waitForFunction(() => document.activeElement?.classList.contains('screen'))
  const frame = await frameLabel()
  await page.waitForFunction(
    (previous) => /프레임 (\d+)/.exec(document.querySelector('.gamePerformance').innerText)?.[1] !== previous,
    frame,
  )
  assert.equal(await screen.evaluate((el) => el === document.activeElement), true)
  await page.screenshot({ path: join(output, 'narrow.png') })

  await visibility()
  const afterVisibility = metricCommand(await getRun())
  assert.ok(afterVisibility.epoch > metricCommand(original).epoch)
  if (engine === 'firefox') {
    // This port's in-run Lua setMode attempts to recreate a failing WebGL context in Firefox.
    // Change the owned canvas itself in the test Worker; the real adapter observes and reports Size.
    await page.evaluate((origin) => {
      document.querySelector('iframe.relay').contentWindow.postMessage(
        {
          type: 'M5ResizeCanvas',
          width: 800,
          height: 600,
        },
        origin,
      )
    }, new URL(runner).origin)
    evidence.lifecycle.resize = 'test-only OffscreenCanvas dimension update; real adapter Size message'
  } else {
    await screen.press('r')
    evidence.lifecycle.resize = 'Lua love.window.setMode; real adapter Size message'
  }
  await page.waitForFunction(() =>
    window.m5.active.events.some(
      (event) => event.type === 'Size' && event.width === 800 && event.height === 600,
    ),
  )
  await metricsState('pending')
  const afterResize = metricCommand(await getRun())
  assert.ok(afterResize.epoch > afterVisibility.epoch)
  await metricsState('reported')

  const narrow = await page.evaluate(() => ({
    width: innerWidth,
    scrollWidth: document.documentElement.scrollWidth,
    canvas: document.querySelector('.screen canvas').getBoundingClientRect().height,
  }))
  assert.equal(narrow.scrollWidth, narrow.width)
  assert.ok(narrow.canvas > 0)
  const old = await getRun()
  evidence.lifecycle.old = old
  await stop()
  await page.getByLabel('출력 크기', { exact: true }).selectOption('1024×768')
  await start()
  await metricsState('reported')
  const restarted = await getRun()
  assert.equal(restarted.revision, old.revision)
  assert.notEqual(restarted.runId, old.runId)
  assert.deepEqual([restarted.width, restarted.height], [1024, 768])
  assert.ok(
    restarted.events.some(({ type, width, height }) => type === 'Size' && width === 1024 && height === 768),
  )
  assert.ok(metricCommand(restarted).epoch > afterResize.epoch)
  const report = reports(restarted).at(-1)
  await page.evaluate(
    ({ report, oldReport }) => {
      window.m5.inject({ ...oldReport, epoch: report.epoch, lastFrame: 999999 })
      window.m5.inject({ ...report, epoch: report.epoch - 1, lastFrame: 999998 })
      window.m5.inject({ ...report, lastFrame: report.lastFrame - 1 })
    },
    { report, oldReport: reports(old).at(-1) },
  )
  assert.doesNotMatch(await panel.innerText(), /99999/)
  const injectGraphics = (badTexture) =>
    page.evaluate(
      ({ timing, badTexture }) => {
        window.m5.inject({
          ...timing,
          lastFrame: timing.lastFrame + (badTexture ? 2 : 1),
          drawCalls: { status: 'measured', source: 'love.graphics.getStats', value: 0 },
          textureBytes: { status: 'measured', source: 'love.graphics.getStats', value: badTexture ? NaN : 0 },
        })
      },
      { timing: report, badTexture },
    )
  await injectGraphics(false)
  assert.match(await panel.innerText(), /드로우콜\s+0\b/)
  assert.match(await panel.innerText(), /텍스처 메모리\s+0\.0 KiB/)
  await injectGraphics(true)
  assert.match(await panel.innerText(), /드로우콜\s+0\b/)
  assert.match(await panel.innerText(), /텍스처 메모리\s+측정 불가 · 유효한 표본 부족/)
  evidence.lifecycle.injectedGraphicsFields =
    'synthetic reports exercised drawCalls 0 and textureBytes 0, then invalid textureBytes NaN'

  const capture = await screen.boundingBox()
  await page.mouse.move(capture.x + capture.width / 2, capture.y + capture.height / 2)
  await page.mouse.down()
  await page.waitForFunction(() =>
    window.m5.active.commands.some(({ type, phase }) => type === 'Pointer' && phase === 'down'),
  )
  await screen.press('e')
  await state('Idle')
  await page.mouse.up()
  await metricsState('idle')
  const failed = await getRun()
  const errors = failed.events.filter(({ type }) => type === 'Error')
  assert.equal(errors.length, 1)
  assert.match(errors[0].raw, /M5 lifecycle failure/)
  const errorLog = await page.locator('.rows').innerText()
  assert.match(errorLog, /M5 lifecycle failure/)
  const audio = await page.evaluate(
    (runId) => window.m5.audio.filter((event) => event.runId === runId),
    failed.runId,
  )
  assert.ok(audio.some(({ type }) => type === 'start'))
  assert.ok(audio.some(({ type }) => type === 'stop'))
  evidence.lifecycle.error = { errorLog, audio, errors }
  await start()
  await metricsState('reported')
  const nextScreen = await screen.boundingBox()
  await page.mouse.click(nextScreen.x + nextScreen.width / 2, nextScreen.y + nextScreen.height / 2)
  await page.waitForFunction(() =>
    window.m5.active.commands.some(({ type, phase }) => type === 'Pointer' && phase === 'up'),
  )
  evidence.lifecycle.pointerAfterFailure =
    'held pointer cleared when failing run released; next run accepted down and up'
  await screen.press('q')
  await page
    .locator('.hint')
    .getByText(/응답 없음/)
    .waitFor()
  await stop()
  await metricsState('idle')
  assert.match(await page.locator('.rows').innerText(), /강제 종료/)
  evidence.lifecycle = { ...evidence.lifecycle, narrow, old, restarted, force: await getRun() }
  await setMetrics(false)
  await start()
  await page.waitForFunction(() =>
    window.m5.audio.some(({ type, runId }) => type === 'start' && runId === window.m5.active?.runId),
  )
  await screen.press('e')
  await state('Idle')
  const disabled = await getRun()
  assert.equal(metricCommand(disabled)?.enabled, false)
  assert.deepEqual(reports(disabled), [])
  const disabledErrors = disabled.events.filter(({ type }) => type === 'Error')
  assert.equal(disabledErrors.length, 1)
  assert.match(disabledErrors[0].raw, /M5 lifecycle failure/)
  const disabledErrorLog = await page.locator('.rows').innerText()
  assert.match(disabledErrorLog, /M5 lifecycle failure/)
  evidence.lifecycle.errorWithCollectionDisabled = {
    errors: disabledErrors,
    errorLog: disabledErrorLog,
  }

  const simple = project('M5 traceback fixture', [
    file(
      'main.lua',
      encode(`
function love.keypressed(key)
  if key == 'e' then error('M5 plain Lua failure') end
end
function love.draw() love.graphics.circle('fill', 200, 120, 16) end
`),
    ),
  ])
  const simplePath = join(output, 'traceback-fixture.backup.zip')
  writeFileSync(simplePath, await backup(simple))
  await page.reload()
  await page.locator('input[type=file]').setInputFiles(simplePath)
  await state('Idle')
  await start()
  await metricsState('reported')
  await button('코드').click()
  const editor = page.locator('.cm-content')
  await editor.press('ControlOrMeta+End')
  await page.keyboard.insertText('\n-- M5 revision check')
  const running = await getRun()
  await page.waitForFunction(
    (revision) => Number(document.querySelector('.workspace').dataset.revision) > revision,
    running.revision,
  )
  await button('게임').click()
  assert.match(await panel.innerText(), new RegExp(`실행 v${running.revision} · 프레임`))
  await screen.press('e')
  await state('Idle')
  await metricsState('idle')
  const plainError = await page.locator('.rows').innerText()
  assert.match(plainError, /M5 plain Lua failure/)
  evidence.lifecycle.plainLuaError = plainError
  console.log(
    'PASS lifecycle, Lua spoof, resize, hide/resume, stale runs, Lua failure, forced stop, narrow input focus',
  )
}

try {
  await page.goto(url)
  evidence.browserContext = await page.evaluate(() => ({
    userAgent: navigator.userAgent,
    headless: true,
    viewport: [innerWidth, innerHeight],
    screen: [window.screen.width, window.screen.height],
    devicePixelRatio,
  }))
  if (loops) {
    await button('별을 모으는 산책 열기').click()
    await state('Idle')
  }
  // Opening the game panel can be necessary even before the first run in a narrow viewport.
  for (let i = 1; i <= loops; i++) {
    for (const enabled of i % 2 ? [false, true] : [true, false]) {
      try {
        await benchmark(enabled, i, false)
      } catch (error) {
        if (!(error instanceof Interrupted)) throw error
        if (!(await page.locator('#stop').isDisabled())) await stop()
        await benchmark(enabled, i, true)
      }
    }
  }
  const completed = evidence.attempts.filter((attempt) => !attempt.failure)
  const first = completed[0]
  for (const attempt of completed) {
    assert.equal(attempt.run.projectId, first.run.projectId)
    assert.equal(attempt.run.revision, first.run.revision)
    assert.deepEqual(attempt.run.files, first.run.files)
    if (attempt.archives) assert.deepEqual(attempt.archives, first.archives)
  }
  await lifecycle()
  assert.deepEqual(evidence.errors, [])
  evidence.passed = true
} catch (error) {
  evidence.failure = error.stack
  evidence.failureState = await page
    .evaluate(() => ({
      state: document.querySelector('.workspace')?.dataset.state,
      panel: document.querySelector('.gamePerformance')?.innerText,
      stopDisabled: document.querySelector('#stop')?.disabled,
      hidden: document.hidden,
    }))
    .catch(() => null)
  evidence.failureRun = await getRun().catch(() => null)
  await page.screenshot({ path: join(output, 'failure.png') }).catch(() => null)
  throw error
} finally {
  evidence.finishedUTC = new Date().toISOString()
  save()
  await browser.close()
}
