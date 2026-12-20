import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium, firefox } from 'playwright'

const engine = process.env.M4_BROWSER ?? 'chrome'
const dir = process.env.M4_RESULTS ?? 'test-output/m4-interactions'
const browser = await (engine === 'firefox' ? firefox.launch() : chromium.launch({ channel: 'chrome' }))
const page = await browser.newPage({ viewport: { width: 1420, height: 960 } })
const evidence = { engine, version: browser.version(), checks: [], errors: [] }
mkdirSync(dir, { recursive: true })
page.on('pageerror', (error) => evidence.errors.push(String(error)))
page.setDefaultTimeout(9000)
await page.addInitScript(() => {
  const capture = Element.prototype.setPointerCapture
  Element.prototype.setPointerCapture = function (id) {
    if (this.matches('.musicNoteHandle, .musicLoopHandle')) window.musicCapture = { target: this, id }
    return capture.call(this, id)
  }
  const fill = CanvasRenderingContext2D.prototype.fillRect
  CanvasRenderingContext2D.prototype.fillRect = function (x, y, w, h) {
    if (this.canvas.matches('.sparkView canvas')) {
      if (w === this.canvas.width && h === this.canvas.height) window.sparkDraw = []
      if (w === 3 && h === 1)
        window.sparkDraw.push({ x: x + 1, y, alpha: this.globalAlpha, color: this.fillStyle })
    }
    return fill.call(this, x, y, w, h)
  }
  const start = AudioBufferSourceNode.prototype.start
  const stop = AudioBufferSourceNode.prototype.stop
  const sources = new WeakMap()
  window.audioEvents = []
  AudioBufferSourceNode.prototype.start = function (...args) {
    const id = window.audioEvents.length + 1
    sources.set(this, id)
    window.audioEvents.push({ id, kind: 'start', loop: this.loop })
    return start.apply(this, args)
  }
  AudioBufferSourceNode.prototype.stop = function (...args) {
    window.audioEvents.push({ id: sources.get(this), kind: 'stop' })
    return stop.apply(this, args)
  }
})

const studio = page.locator('.effectStudio')
const button = (name, scope = page) => scope.getByRole('button', { name, exact: true })
const field = (name) => studio.getByLabel(name, { exact: true })
const note = (midi, step) => studio.locator(`[data-midi="${midi}"][data-step="${step}"]`)
const rev = async () => Number(await page.locator('.workspace').getAttribute('data-revision'))
const ready = () => studio.getByText('생성 완료', { exact: true }).waitFor()
const asset = (name) => button(name, page.locator('.assetNav')).click()
const state = (name) => page.locator(`[data-state="${name}"]`).waitFor()
const value = (slider) => slider.getAttribute('aria-valuenow').then(Number)

function pass(id, details) {
  evidence.checks.push({ id, ...details })
  console.log('PASS', id, details)
}

async function set(name, next) {
  const input = field(name)
  await input.fill(String(next))
  await input.press('Enter')
}

async function beginDrag(slider) {
  await slider.scrollIntoViewIfNeeded()
  const { x, y, width, height } = await slider.boundingBox()
  const track = await slider.evaluate(
    (el) => el.closest('.musicGridSteps, .musicLoop').getBoundingClientRect().width,
  )
  const center = { x: x + width / 2, y: y + height / 2 }
  await page.mouse.move(center.x, center.y)
  await page.mouse.down()
  return (steps) => page.mouse.move(center.x + (steps * track) / 16, center.y)
}

try {
  await page.goto(process.env.EDITOR_URL || 'http://localhost:4174/')
  await button('별을 모으는 산책 열기').click()
  await state('Idle')
  await button('에셋').click()
  await asset('효과 · spark.png')
  await set('개수', 24)
  await set('속도 (px/s)', 0)
  await set('알파', 0.75)
  const canvas = studio.getByRole('img', { name: /^반짝임 미리보기/ })
  const spark = await canvas.evaluate((el) => {
    const r = el.getBoundingClientRect()
    const clientX = Math.floor(r.x + r.width / 4)
    const clientY = Math.floor(r.y + r.height / 3)
    const emit = () => el.dispatchEvent(new MouseEvent('click', { clientX, clientY, bubbles: true }))
    emit()
    const first = [...window.sparkDraw]
    for (let i = 0; i < 4; i++) emit()
    return { first, saturated: window.sparkDraw.length }
  })
  assert.equal(spark.first.length, 24)
  assert.equal(spark.saturated, 96)
  const { x, y } = spark.first[0]
  assert.ok(Math.abs(x - 160) <= 2 && Math.abs(y - 120) <= 2)
  assert.ok(spark.first.every((p) => p.x === x && p.y === y && p.alpha === 0.75 && p.color === '#ffd470'))
  const replay = await button('다시 보기', studio).evaluate((el) => {
    el.click()
    return window.sparkDraw
  })
  assert.equal(replay.length, 24)
  assert.ok(replay.every((p) => p.x === x && p.y === y))
  await page.waitForFunction(() => window.sparkDraw.length > 0 && window.sparkDraw[0].alpha < 0.75)
  const beforeExpiry = Date.now()
  await page.waitForFunction(() => window.sparkDraw.length === 0)
  assert.ok(Date.now() - beforeExpiry <= 700)
  pass('M4-03 방출·페이드·재생·포화', { emitted: 24, saturated: 96, origin: { x, y }, expired: 0 })

  await asset('음악 · meadow_loop.wav')
  await ready()
  await note(70, 0).press('Space')
  await note(70, 4).click()
  const length = studio.getByRole('slider', { name: 'A♯4, 0박 음표 길이' })
  let before = await rev()
  let move = await beginDrag(length)
  await move(7)
  assert.equal(await value(length), 1, 'length is clamped to the next note')
  assert.equal(await rev(), before, 'dragged note stays staged')
  await page.evaluate(() => {
    const { target, id } = window.musicCapture
    target.releasePointerCapture(id)
  })
  await move(5)
  await page.mouse.up()
  assert.equal(await value(length), 0.25, 'capture loss restores the committed length')
  assert.equal(await rev(), before)
  move = await beginDrag(length)
  await move(7)
  await page.mouse.up()
  assert.equal(await value(length), 1)
  assert.equal(await rev(), before + 1)
  await button('실행 취소', studio).click()
  assert.equal(await value(length), 0.25)
  pass('M4-02/07 음표 길이 캡처 손실·확정·취소', { draft: 1, cancelled: 0.25, committed: 1 })

  const start = studio.getByRole('slider', { name: '반복 시작 손잡이' })
  const end = studio.getByRole('slider', { name: '반복 끝 손잡이' })
  await set('반복 끝 (박)', 2)
  await ready()
  before = await rev()
  move = await beginDrag(start)
  await move(4)
  assert.equal(await value(start), 1)
  assert.equal(await field('반복 시작 (박)').inputValue(), '0')
  await page.locator('#run').evaluate((el) => el.click())
  await page.getByText(/현재 조작을 마치거나 Esc로 취소한 뒤/).waitFor()
  await button('내보내기').evaluate((el) => el.click())
  assert.equal(await page.locator('dialog[open]').count(), 0)
  const downloads = []
  page.on('download', (download) => downloads.push(download))
  await button('assets/meadow_loop.wav 다운로드', studio).evaluate((el) => el.click())
  await move(8)
  assert.equal(await value(start), 0, 'touching the other endpoint reverts the staged value')
  assert.equal(await rev(), before)
  await move(4)
  await page.mouse.up()
  assert.equal(await field('반복 시작 (박)').inputValue(), '1')
  assert.equal(await rev(), before + 1)
  assert.equal(downloads.length, 0)
  await state('Idle')
  await start.press('End')
  assert.equal(await field('반복 시작 (박)').inputValue(), '1.75')
  before = await rev()
  await start.press('ArrowRight')
  await end.press('ArrowLeft')
  assert.equal(await rev(), before, 'keyboard cannot close a one-step loop')
  await end.press('End')
  assert.equal(await field('반복 끝 (박)').inputValue(), '4')
  pass('M4-02/07 반복 확정·키보드 경계·출력 차단', { successfulDrag: 1, minWidth: 0.25, downloads: 0 })

  const octave = field('옥타브')
  await octave.selectOption('-1')
  await note(0, 0).press('Enter')
  assert.equal(await note(0, 0).getAttribute('aria-pressed'), 'true')
  await note(0, 0).press('ArrowUp')
  assert.equal(await note(1, 0).evaluate((el) => el === document.activeElement), true)
  await octave.selectOption('9')
  await note(127, 15).press('Space')
  assert.equal(await note(127, 15).getAttribute('aria-pressed'), 'true')
  await note(127, 15).press('Shift+ArrowRight')
  const high = studio.getByRole('slider', { name: /^G9, 3.75박 음표 길이/ })
  assert.equal(await value(high), 0.25)
  pass('M4-07 MIDI 양끝·키보드', { midi: [0, 127], maxStep: 15 })

  await page.setViewportSize({ width: 390, height: 850 })
  const scroll = studio.locator('.musicScroll')
  const scrollLeft = await scroll.evaluate((el) => {
    el.scrollLeft = 60
    return new Promise((done) =>
      requestAnimationFrame(() => requestAnimationFrame(() => done(el.scrollLeft))),
    )
  })
  assert.equal(scrollLeft, 60)
  const tabs = page.locator('.tabs')
  await button('효과 · spark.png', tabs).click()
  const restoredSpark = await button('다시 보기', studio).evaluate((el) => {
    el.click()
    return window.sparkDraw
  })
  assert.equal(restoredSpark.length, 24)
  assert.ok(restoredSpark.every((p) => p.x === x && p.y === y))
  await button('음악 · meadow_loop.wav', tabs).click()
  assert.equal(await octave.inputValue(), '9')
  assert.equal(await note(127, 15).getAttribute('tabindex'), '0')
  assert.equal(await scroll.evaluate((el) => el.scrollLeft), 60)
  await page.setViewportSize({ width: 1420, height: 960 })
  pass('M4-02 탭 상태', { octave: 9, midi: 127, step: 15, scrollLeft, sparkOrigin: { x, y } })

  const listen = async () => {
    const index = await page.evaluate(() => window.audioEvents.length)
    await button('듣기', studio).click()
    await page.waitForFunction((i) => window.audioEvents.slice(i).some((e) => e.kind === 'start'), index)
    return page.evaluate((i) => window.audioEvents.slice(i).find((e) => e.kind === 'start').id, index)
  }
  const stopped = (id) =>
    page.waitForFunction((id) => window.audioEvents.some((e) => e.kind === 'stop' && e.id === id), id)
  const edited = await listen()
  await set('BPM', 144)
  await stopped(edited)
  const onRun = await listen()
  await page.locator('#run').click()
  await stopped(onRun)
  await state('Running')
  await page.locator('#stop').click()
  await state('Idle')
  pass('M4-06 확정 편집·게임 실행 미리 듣기 정지', { edited, onRun })
  assert.deepEqual(evidence.errors, [])
} catch (error) {
  await page.screenshot({ path: join(dir, 'failure.png') }).catch(() => {})
  console.error(
    await page
      .locator('body')
      .innerText()
      .catch(() => ''),
  )
  throw error
} finally {
  writeFileSync(join(dir, engine + '.json'), JSON.stringify(evidence, null, 2))
  await browser.close()
}
