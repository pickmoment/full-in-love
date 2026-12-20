import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium, firefox } from 'playwright'
import { unzipSync } from 'fflate'

const engine = process.env.M4_BROWSER ?? 'chrome'
const dir = process.env.M4_RESULTS ?? 'test-output/m4'
const incoming = process.env.M4_RESTORE_FROM
const url = process.env.EDITOR_URL || 'http://localhost:4174/'
const browser = await (engine === 'firefox' ? firefox.launch() : chromium.launch({ channel: 'chrome' }))
const page = await browser.newPage({ viewport: { width: 1420, height: 960 }, hasTouch: true })
const evidence = { engine, version: browser.version(), origin: url, checks: [], errors: [], runs: [] }
mkdirSync(dir, { recursive: true })
const save = (name, data) => writeFileSync(join(dir, name), data)
const pass = (id, details) => {
  evidence.checks.push({ id, ...details })
  console.log('PASS', id, details)
}
page.setDefaultTimeout(9000)
page.on('pageerror', (error) => evidence.errors.push(String(error)))
await page.addInitScript(() => {
  const WorkerClass = window.Worker
  window.Worker = class extends WorkerClass {
    postMessage(c, ...args) {
      if (c.type === 'Start') {
        window.started = { files: c.files, runId: c.runId, revision: c.revision, projectId: c.projectId }
      }
      if (c.kind === 'music' && c.bpm === window.holdBpm) {
        window.heldMessages ??= []
        window.heldMessages.push(() => super.postMessage(c, ...args))
        return
      }
      super.postMessage(c, ...args)
    }
  }
  window.audioEvents = []
  const start = AudioBufferSourceNode.prototype.start
  const stop = AudioBufferSourceNode.prototype.stop
  const ids = new WeakMap()
  AudioBufferSourceNode.prototype.start = function (...args) {
    const id = window.audioEvents.length + 1
    ids.set(this, id)
    const { sampleRate, length } = this.buffer
    window.audioEvents.push({
      type: 'start',
      id,
      sampleRate,
      length,
      loop: this.loop,
      samples: Array.from(this.buffer.getChannelData(0)),
    })
    return start.apply(this, args)
  }
  AudioBufferSourceNode.prototype.stop = function (...args) {
    window.audioEvents.push({ type: 'stop', id: ids.get(this) })
    return stop.apply(this, args)
  }
  const resume = AudioContext.prototype.resume
  AudioContext.prototype.resume = function () {
    if (window.denyAudioOnce) {
      window.denyAudioOnce = false
      return Promise.reject(new DOMException('test audio permission', 'NotAllowedError'))
    }
    if (window.delayAudioOnce) {
      window.delayAudioOnce = false
      return new Promise((resolve, reject) => {
        window.finishAudio = () => resume.call(this).then(resolve, reject)
      })
    }
    return resume.call(this)
  }
})

const button = (name, scope = page) => scope.getByRole('button', { name, exact: true })
const click = (name, scope = page) => button(name, scope).click()
const studio = page.locator('.effectStudio')
const dialog = page.locator('dialog')
const field = (name, scope = studio) => scope.getByLabel(name, { exact: true })
const asset = (name) => click(name, page.locator('.assetNav'))
const rev = async () => Number(await page.locator('.workspace').getAttribute('data-revision'))
const code = () => page.locator('.cm-content').evaluate((el) => el.cmTile.root.view.state.doc.toString())
const hash = (data) => createHash('sha256').update(data).digest('hex')
const hashes = (files) => Object.fromEntries(Object.entries(files).map(([path, data]) => [path, hash(data)]))
const state = (name) => page.locator('[data-state=' + name + ']').waitFor()
const ready = () => studio.getByText('생성 완료', { exact: true }).waitFor()
const shaStart = async () => {
  const runner = page.frames().find((f) => f.url() === new URL('runner/', url).href)
  return runner.evaluate(async () => {
    const { files, ...id } = window.started
    const hashes = Object.fromEntries(
      await Promise.all(
        Object.entries(files).map(async ([p, data]) => {
          const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', data))
          return [p, Array.from(bytes, (v) => v.toString(16).padStart(2, '0')).join('')]
        }),
      ),
    )
    return { ...id, hashes }
  })
}
const note = (midi, step) => studio.locator('[data-midi="' + midi + '"][data-step="' + step + '"]')
async function set(name, value) {
  const input = field(name)
  await input.fill(String(value))
  await input.press('Enter')
}
async function newAsset(buttonLabel, name, path, preset) {
  await click(buttonLabel)
  if (preset) await field('프리셋', dialog).selectOption(preset)
  await field('출력 경로', dialog).fill(path)
  await click(name, dialog)
  await ready()
}
async function receive(action) {
  const [dl] = await Promise.all([page.waitForEvent('download'), action()])
  return readFileSync(await dl.path())
}
async function archive(label) {
  await click('내보내기')
  return receive(() =>
    dialog
      .locator('.choice')
      .filter({ hasText: new RegExp('^' + label) })
      .click(),
  )
}
async function holdGeneration(bpm) {
  await page.evaluate((value) => {
    window.heldMessages = []
    window.holdBpm = value
  }, bpm)
  await set('BPM', bpm)
  await page.waitForFunction(() => window.heldMessages.length > 0)
  await click('내보내기')
  await dialog
    .locator('.choice')
    .filter({ hasText: /^프로젝트 ZIP/ })
    .click()
  await button('내보내기 취소').waitFor()
  await dialog.waitFor({ state: 'hidden' })
}
const releaseGeneration = () =>
  page.evaluate(() => {
    window.holdBpm = undefined
    for (const work of window.heldMessages.splice(0)) work()
  })
function wave(data) {
  assert.equal(data.toString('ascii', 0, 4), 'RIFF')
  assert.equal(data.readUInt32LE(4), data.length - 8)
  assert.equal(data.toString('ascii', 8, 12), 'WAVE')
  let sampleRate, frames, pcm
  for (let pos = 12; pos + 8 <= data.length;) {
    const id = data.toString('ascii', pos, pos + 4),
      size = data.readUInt32LE(pos + 4)
    const start = pos + 8
    assert.ok(start + size <= data.length)
    if (id === 'fmt ') {
      assert.equal(data.readUInt16LE(start), 1)
      assert.equal(data.readUInt16LE(start + 2), 1)
      sampleRate = data.readUInt32LE(start + 4)
      assert.equal(data.readUInt32LE(start + 8), sampleRate * 2)
      assert.equal(data.readUInt16LE(start + 12), 2)
      assert.equal(data.readUInt16LE(start + 14), 16)
    } else if (id === 'data') {
      assert.equal(size % 2, 0)
      frames = size / 2
      pcm = Array.from({ length: frames }, (_, i) => data.readInt16LE(start + 2 * i))
    }
    pos = start + size + (size % 2)
  }
  assert.ok(sampleRate && frames)
  return { sampleRate, frames, pcm }
}
async function startedSources() {
  return page.evaluate(() => window.audioEvents.filter((event) => event.type === 'start').length)
}
async function listen() {
  const before = await startedSources()
  await click('듣기', studio)
  await page.waitForFunction(
    (n) => window.audioEvents.filter((event) => event.type === 'start').length > n,
    before,
  )
  return page.evaluate(() => window.audioEvents.findLast((event) => event.type === 'start'))
}
async function compareAudio(path, frames, sampleRate, { loop = false, zeros = true } = {}) {
  await ready()
  const output = await receive(() => click(path + ' 다운로드', studio))
  const wav = wave(output)
  assert.equal(wav.frames, frames)
  assert.equal(wav.sampleRate, sampleRate)
  if (zeros) assert.equal(wav.pcm[0] | wav.pcm.at(-1), 0)
  const heard = await listen()
  assert.equal(heard.loop, loop)
  assert.equal(heard.length, frames)
  assert.equal(heard.sampleRate, sampleRate)
  // Accept either of the standard PCM denominators while requiring every sample to round-trip.
  const scale = [32768, 32767].find((scale) =>
    heard.samples.every((sample, i) => Math.round(sample * scale) === wav.pcm[i]),
  )
  assert.ok(scale, 'preview and exported PCM differ')
  save(path.split('/').at(-1), output)
  return { frames, sampleRate, sha256: hash(output), previewPCM: true, loop }
}
async function exportsForRun() {
  await page.locator('#run').click()
  await state('Running')
  const start = await shaStart()
  evidence.runs.push(start)
  if (!incoming) {
    const audition = await listen()
    assert.equal(audition.loop, true)
    await click('정지', studio)
    const count = await startedSources()
    await page.waitForFunction(
      ({ count, id }) =>
        window.audioEvents.filter((event) => event.type === 'start').length > count &&
        window.audioEvents.some((event) => event.type === 'stop' && event.id === id),
      { count, id: audition.id },
    )
    pass('M4-06 게임 음악과 미리 듣기 분리', { audition: audition.id, gameRun: start.runId })
  }
  await page.locator('#stop').click()
  await state('Idle')
  const backup = await archive('편집용 백업 ZIP')
  save('walk.backup.zip', backup)
  for (const [name, label] of [
    ['zip', '프로젝트 ZIP'],
    ['love', '실행용'],
  ]) {
    const bytes = await archive(label)
    const files = unzipSync(bytes)
    assert.deepEqual(hashes(files), start.hashes)
    assert.ok(!Object.keys(files).some((k) => k.startsWith('.fullinlove/')))
    save('walk.' + name, bytes)
  }
  return start
}

try {
  await page.goto(url)
  if (incoming) await page.locator('input[type=file]').setInputFiles(incoming)
  else await click('별을 모으는 산책 열기')
  await state('Idle')
  const original = await code()
  await click('에셋')

  if (incoming) {
    await asset('효과 · spark.png')
    assert.equal(await field('개수').inputValue(), '24')
    await set('수명 (초)', 0.8)
    await asset('효과음 · coin.wav')
    assert.equal(await field('음높이 (Hz)').inputValue(), '660')
    await set('음높이 (Hz)', 720)
    await asset('음악 · meadow_loop.wav')
    assert.equal(await field('BPM').inputValue(), '137')
    assert.equal(await note(60, 8).getAttribute('aria-pressed'), 'true')
    await note(62, 9).click()
    await set('BPM', 120)
    const result = await compareAudio('assets/meadow_loop.wav', 44100, 44100, { loop: true, zeros: false })
    pass('M4-13 복원 편집 PCM', result)
    assert.equal(hash(Buffer.from(original)), hash(unzipSync(readFileSync(incoming))['main.lua']))
  } else {
    await asset('효과 · spark.png')
    const sparkRev = await rev()
    await field('색').fill('#57ddbc')
    await set('알파', 0.75)
    await set('개수', 24)
    await set('속도 (px/s)', 0)
    assert.equal(await rev(), sparkRev + 4)
    await set('개수', 99)
    assert.equal(await field('개수').inputValue(), '24')
    assert.equal(await field('개수').getAttribute('aria-invalid'), 'true')
    assert.equal(await rev(), sparkRev + 4)
    await click('실행 취소', studio)
    assert.equal(await field('속도 (px/s)').inputValue(), '72')
    await click('다시 적용', studio)
    assert.equal(await field('속도 (px/s)').inputValue(), '0')
    await ready()
    await click('다시 보기', studio)
    await page.screenshot({ path: join(dir, 'spark.png') })
    const sparkLua = await receive(() => click('assets/spark.lua 다운로드', studio))
    assert.match(String(sparkLua), /count = 24/)
    assert.match(String(sparkLua), /speedPxPerSec = 0/)
    assert.match(String(sparkLua), /lifetimeSec = 0.5/)
    pass('M4-02/03 반짝임 확정·검증·취소', { edits: 4, invalidRevision: sparkRev + 4, lua: String(sparkLua) })

    await click('+ 효과')
    await field('출력 경로', dialog).fill('assets/spark.png')
    await click('효과 만들기', dialog)
    await dialog.getByRole('alert').waitFor()
    await click('닫기', dialog)

    await asset('효과음 · coin.wav')
    await field('파형').selectOption('triangle')
    await set('음높이 (Hz)', 660)
    await set('길이 (초)', 0.12)
    await page.evaluate(() => {
      window.denyAudioOnce = true
    })
    await click('듣기', studio)
    await studio.getByText(/test audio permission/).waitFor()
    const coin = await compareAudio('assets/coin.wav', 5760, 48000)
    await listen()
    const stops = await page.evaluate(
      () => window.audioEvents.filter((event) => event.type === 'stop').length,
    )
    assert.ok(stops > 0)
    await page.evaluate(() => {
      window.delayAudioOnce = true
    })
    const beforeDelayed = await startedSources()
    await click('듣기', studio)
    await page.waitForFunction(() => !!window.finishAudio)
    await asset('효과 · spark.png')
    await page.evaluate(() => window.finishAudio().catch(() => {}))
    assert.equal(await startedSources(), beforeDelayed)
    pass('M4-06 권한 재시도·재생 교체·탭 전환', { stops, beforeDelayed })

    await newAsset('+ 효과음', '효과음 만들기', 'assets/jump.wav', 'jump')
    assert.equal(await field('음높이 (Hz)').inputValue(), '440')
    await field('프리셋').selectOption('click')
    assert.equal(await field('길이 (초)').inputValue(), '0.06')
    await click('실행 취소', studio)
    assert.equal(await field('음높이 (Hz)').inputValue(), '440')
    await field('파형').selectOption('sine')
    await set('음높이 (Hz)', 480)
    await set('길이 (초)', 0.2)
    const jump = await compareAudio('assets/jump.wav', 9600, 48000)
    await newAsset('+ 효과음', '효과음 만들기', 'assets/click.wav', 'click')
    await field('파형').selectOption('triangle')
    await set('음높이 (Hz)', 1440)
    await set('길이 (초)', 0.08)
    const pop = await compareAudio('assets/click.wav', 3840, 48000)
    pass('M4-05 효과음 WAV와 미리 듣기', { coin, jump, click: pop })

    await click('Lua로 사용', studio)
    assert.match(await dialog.innerText(), /assets\/click\.wav/)
    assert.match(await dialog.innerText(), /이벤트 위치/)
    await click('적용', dialog)
    assert.match(await code(), /assets\/click\.wav/)
    await click('실행 취소', page.locator('.editing'))
    assert.equal(await code(), original)
    pass('M4-11 Lua 제안·적용·한 번 취소', { restoredSha256: hash(Buffer.from(original)) })

    await asset('음악 · meadow_loop.wav')
    await set('반복 시작 (박)', 1)
    await set('반복 끝 (박)', 3)
    const before = await rev()
    await set('반복 끝 (박)', 1)
    assert.equal(await rev(), before)
    assert.equal(await field('반복 끝 (박)').inputValue(), '3')
    const loop120 = await compareAudio('assets/meadow_loop.wav', 48000, 48000, { loop: true, zeros: false })
    await set('BPM', 60)
    const loop60 = await compareAudio('assets/meadow_loop.wav', 96000, 48000, { loop: true, zeros: false })
    await set('반복 끝 (박)', 4)
    await set('반복 시작 (박)', 2)
    await set('BPM', 137)
    await field('샘플레이트 (Hz)').selectOption('44100')
    if ((await note(60, 8).getAttribute('aria-pressed')) !== 'true') await note(60, 8).click()
    const length = studio.getByRole('slider', { name: /^C4, 2박 음표 길이/ })
    await length.press('ArrowRight')
    assert.equal(await length.getAttribute('aria-valuenow'), '0.5')
    await click('실행 취소', studio)
    await click('다시 적용', studio)
    const startHandle = studio.getByRole('slider', { name: '반복 시작 손잡이' })
    const grip = await startHandle.boundingBox()
    const beforeDrag = await rev()
    await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2)
    await page.mouse.down()
    await page.mouse.move(grip.x + 30, grip.y)
    await page.keyboard.press('Escape')
    await page.mouse.up()
    assert.equal(await rev(), beforeDrag)
    const loop137 = await compareAudio('assets/meadow_loop.wav', 38627, 44100, { loop: true, zeros: false })
    await page.setViewportSize({ width: 390, height: 850 })
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    assert.ok(await button('듣기', studio).isVisible())
    await page.screenshot({ path: join(dir, 'narrow.png') })
    await page.setViewportSize({ width: 1420, height: 960 })
    pass('M4-07/08 음표·반복 범위·좁은 창', { loop120, loop60, loop137, beforeDrag })

    await holdGeneration(138)
    const fixedVersion = await rev()
    await set('BPM', 139)
    assert.equal(await rev(), fixedVersion + 1)
    const fixed = unzipSync(await receive(releaseGeneration))
    assert.equal(wave(Buffer.from(fixed['assets/meadow_loop.wav'])).frames, 38348)
    await click('실행 취소', studio)
    await click('실행 취소', studio)
    assert.equal(await field('BPM').inputValue(), '137')

    await holdGeneration(141)
    let unexpected = false
    const watch = () => {
      unexpected = true
    }
    page.on('download', watch)
    try {
      await click('내보내기 취소')
      await releaseGeneration()
      await ready()
      assert.equal(unexpected, false)
    } finally {
      page.off('download', watch)
    }
    await click('실행 취소', studio)
    await ready()
    pass('M4-12 생성 대기 중 편집·고정 출력·취소', { fixedVersion, fixedFrames: 38348, restoredBpm: 137 })
  }

  const start = await exportsForRun()
  assert.equal(start.hashes['main.lua'], hash(Buffer.from(original)))
  pass('M4-13 웹 입력·ZIP·.love', {
    revision: start.revision,
    runId: start.runId,
    files: Object.keys(start.hashes).length,
  })
  if (!incoming) {
    const starts = await startedSources()
    await page.evaluate(() => {
      window.heldMessages = []
      window.holdBpm = 145
    })
    await set('BPM', 145)
    await click('듣기', studio)
    await studio.getByText('듣기 준비 중…').waitFor()
    await page.waitForFunction(() => window.heldMessages.length >= 2)
    await click('프로젝트 목록')
    await click('빈 프로젝트')
    await state('Idle')
    await releaseGeneration()
    assert.equal(await startedSources(), starts)
    pass('M4-06 합성 대기 중 프로젝트 전환', { startCount: starts, lateStarts: 0 })
  }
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
  save(engine + '.json', JSON.stringify(evidence, null, 2))
  await browser.close()
}
