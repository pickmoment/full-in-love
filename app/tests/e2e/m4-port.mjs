import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium, firefox } from 'playwright'
import { backup } from '../../src/archive/backup.ts'
import { change, decode, encode } from '../../src/project/model.ts'
import { putEffect, readEffect } from '../../src/project/effects.ts'
import { story } from '../../src/project/story.ts'

const engine = process.env.M4_BROWSER || 'chrome'
const output = process.env.M4_PORT_RESULTS || `test-output/m4-port-${engine}`
mkdirSync(output, { recursive: true })
const browser = await (engine === 'firefox' ? firefox : chromium).launch(
  engine === 'chrome' ? { channel: 'chrome' } : {},
)
const report = { browser: engine, version: browser.version(), errors: [] }
const p = await browser.newPage({ viewport: { width: 1360, height: 840 } })
p.on('pageerror', (e) => report.errors.push(String(e)))
p.setDefaultTimeout(15000)
await p.addInitScript(() => {
  const audit = (window.m4Port = { starts: [], stops: [], disconnects: [], serial: 0 })
  const start = AudioBufferSourceNode.prototype.start
  const stop = AudioBufferSourceNode.prototype.stop
  const connect = AudioNode.prototype.connect
  const disconnect = GainNode.prototype.disconnect
  AudioNode.prototype.connect = function (next, ...args) {
    if (this instanceof AudioBufferSourceNode && next instanceof GainNode) this.m4Gain = next.gain.value
    return connect.call(this, next, ...args)
  }
  AudioBufferSourceNode.prototype.start = function (when, offset) {
    const { duration, length, sampleRate } = this.buffer
    this.m4Id = ++audit.serial
    audit.starts.push({
      id: this.m4Id,
      when,
      offset,
      duration,
      length,
      sampleRate,
      gain: this.m4Gain,
      now: this.context.currentTime,
      wallTime: performance.now(),
    })
    return start.call(this, when, offset)
  }
  AudioBufferSourceNode.prototype.stop = function (...args) {
    audit.stops.push({ id: this.m4Id, at: this.context.currentTime })
    return stop.apply(this, args)
  }
  GainNode.prototype.disconnect = function (...args) {
    audit.disconnects.push({ value: this.gain.value, at: this.context.currentTime })
    return disconnect.apply(this, args)
  }
  const message = Object.getOwnPropertyDescriptor(MessagePort.prototype, 'onmessage')
  Object.defineProperty(MessagePort.prototype, 'onmessage', {
    ...message,
    set(callback) {
      message.set.call(
        this,
        callback &&
          function (event) {
            if (event.data?.type === 'Play') audit.replay = () => callback.call(this, event)
            return callback.call(this, event)
          },
      )
    },
  })
  const resume = AudioContext.prototype.resume
  AudioContext.prototype.resume = function () {
    const resumed = resume.call(this)
    if (!audit.deferUnlock) return resumed
    audit.deferUnlock = false
    resumed.catch(() => {})
    return new Promise((_, reject) => {
      audit.rejectUnlock = () => reject(Error('M4 test permission'))
    })
  }
})

async function fixture(short = false) {
  let project = await story(async (path) => new Uint8Array(readFileSync(path)))
  const main = project.files.find((f) => f.path === 'main.lua')
  const source = decode(main.data) + '\n' + readFileSync('tests/fixtures/m4-story.lua', 'utf-8')
  project = change(project, main.id, { path: main.path, data: encode(source) })
  if (short) {
    const spark = readEffect(
      project,
      project.files.find((f) => f.path === 'assets/spark.png'),
    )
    const music = readEffect(
      project,
      project.files.find((f) => f.path === 'assets/meadow_loop.wav'),
    )
    project = putEffect(project, { ...spark, count: 24, speedPxPerSec: 0, colorRGBA: [0.2, 0.6, 0.9, 0.5] })
    project = putEffect(project, {
      ...music,
      bpm: 240,
      loopStartBeat: 0,
      loopEndBeat: 0.25,
      notes: [{ midiNote: 69, startBeat: 0, lengthBeats: 0.25 }],
    })
  }
  const path = join(output, `story-${short ? '3000' : '96000'}.backup.zip`)
  writeFileSync(path, await backup(project))
  return path
}

const state = (s) => p.locator('[data-state="' + s + '"]').waitFor()
const logs = () => p.locator('.rows').innerText()
const scope = () =>
  p.evaluate(() => {
    const { starts, stops, disconnects } = window.m4Port
    return { starts, stops, disconnects }
  })
const stream = (row) => Math.abs(row.gain - 0.45) < 0.0001
function timing(rows) {
  const music = rows.filter(stream)
  assert.ok(music.length > 1, 'Expected consecutively scheduled music buffers')
  const gaps = music
    .slice(1)
    .map(({ when }, i) => when - (music[i].when + music[i].duration - music[i].offset))
  return {
    buffers: music.length,
    samples: music.map((chunk) => chunk.length),
    firstOffset: music[0]?.offset,
    maxOffset: Math.max(...music.map(({ offset }) => offset)),
    maxGap: Math.max(...gaps.map(Math.abs)),
    coverage: music.at(-1).when + music.at(-1).duration - music[0].when,
  }
}

function checkPeriods(rows, frames) {
  const music = rows.filter(stream)
  const frameSec = 1 / 48000
  let samples = 0
  let periods = 0
  for (const row of music) {
    assert.equal(row.sampleRate, 48000)
    assert.equal(row.offset, 0)
    if (samples === frames) {
      samples = 0
      periods++
      assert.ok(Math.abs(row.when - music[0].when - periods * frames * frameSec) <= frameSec)
    }
    samples += row.length
    assert.ok(samples <= frames)
  }
  assert.ok(periods >= 2)
  assert.ok(timing(rows).maxGap <= frameSec)
}

async function restore(path) {
  await p.goto(process.env.EDITOR_URL || 'http://localhost:4174/')
  await p.locator('input[type=file]').setInputFiles(path)
  await p.locator('#run').waitFor()
}

async function run() {
  await p.locator('#run').click()
  const restart = p.getByRole('button', { name: '정지 후 실행' })
  if (await restart.isVisible()) await restart.click()
  await state('Running')
  await p.locator('.rows').getByText('M4 probe story verified', { exact: true }).waitFor()
}

async function stop(forced = false) {
  const before = await scope()
  await p.locator('#stop').click()
  if (forced) await p.evaluate(() => window.m4Port.replay?.())
  await state('Idle')
  const after = await scope()
  assert.ok(after.disconnects.slice(before.disconnects.length).some((entry) => entry.value === 1))
  if (forced) {
    assert.match(await logs(), /강제 종료/)
    assert.equal(before.starts.length, after.starts.length)
    const scheduled = new Set(before.starts.filter(stream).map((row) => row.id))
    assert.ok(after.stops.slice(before.stops.length).some(({ id }) => scheduled.has(id)))
  }
  return after
}

try {
  await restore(await fixture())
  await run()
  await p.waitForFunction(() => {
    const entries = window.m4Port.starts.filter((row) => Math.abs(row.gain - 0.45) < 0.0001)
    return entries.at(-1)?.when - entries[0]?.when >= 4.125
  })
  report.story = { log: await logs(), audio: await stop() }
  report.story.timing = timing(report.story.audio.starts)
  assert.match(report.story.log, /M4 probe music samples 96000/)
  assert.match(report.story.log, /assets\/coin\.wav · meadow-2 · .*재생 시작 실패/)
  checkPeriods(report.story.audio.starts, 96000)
  assert.ok(report.story.timing.coverage > 4)

  await restore(await fixture(true))
  await run()
  let start = await scope()
  report.short = { log: await logs(), audio: start, timing: timing(start.starts) }
  assert.match(report.short.log, /M4 probe music samples 3000/)
  checkPeriods(start.starts, 3000)
  assert.ok(report.short.timing.samples.every((value) => value === 3000))
  assert.ok(report.short.timing.coverage >= 0.25)
  await p.locator('.screen').focus()
  await p.keyboard.press('f')
  await p.locator('.rows').getByText('M4 probe forced', { exact: true }).waitFor()
  report.forced = { audio: await stop(true), log: await logs() }

  await p.evaluate(() => {
    window.m4Port.deferUnlock = true
  })
  start = await scope()
  await run()
  const secondRun = await scope()
  report.restart = { log: await logs(), timing: timing(secondRun.starts.slice(start.starts.length)) }
  assert.equal(report.restart.timing.firstOffset, 0)
  await stop()
  await run()
  await p.evaluate(() => window.m4Port.rejectUnlock())
  assert.doesNotMatch(await logs(), /M4 test permission/)
  await stop()

  await p.evaluate(() => {
    window.m4Port.deferUnlock = true
  })
  await run()
  await p.evaluate(() => window.m4Port.rejectUnlock())
  await p
    .locator('.rows')
    .getByText(/소리 재생 실패 · .*M4 test permission/)
    .first()
    .waitFor()
  report.unlockLog = await logs()
  await stop()
  assert.deepEqual(report.errors, [])
  console.log(
    JSON.stringify({
      story: report.story.timing,
      short: report.short.timing,
      restart: report.restart.timing,
    }),
  )
} catch (error) {
  report.failure = String(error)
  report.lastLog = await logs().catch(() => '')
  report.lastAudio = await scope().catch(() => undefined)
  throw error
} finally {
  writeFileSync(join(output, 'port.json'), JSON.stringify(report, null, 2))
  await browser.close()
}
