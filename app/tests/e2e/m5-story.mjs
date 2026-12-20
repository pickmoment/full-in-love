import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { unzipSync } from 'fflate'
import { chromium, firefox } from 'playwright'
import {
  coin,
  hash,
  hashes,
  json,
  lockPath,
  manifestPath,
  music,
  returnLine,
  sheet,
  source,
  text,
  verifyStoryBackup,
  wave,
} from '../fixtures/m5-story.mjs'

const engine = process.env.M5_BROWSER ?? 'chrome'
assert.ok(['chrome', 'firefox'].includes(engine))
const incoming = process.env.M5_RESTORE_FROM
const dir = process.env.M5_RESULTS ?? `test-output/m5-story-${engine}`
const url = process.env.EDITOR_URL || 'http://localhost:4174/'
const viewport = { width: 1420, height: 960 }
const browser = await (engine === 'firefox' ? firefox.launch() : chromium.launch({ channel: 'chrome' }))
const evidence = {
  engine,
  version: browser.version(),
  origin: url,
  viewport,
  checks: {},
  errors: [],
  runs: [],
}
mkdirSync(dir, { recursive: true })
const save = (name, data) => writeFileSync(join(dir, name), data)

async function newPage() {
  const page = await browser.newPage({ viewport })
  page.setDefaultTimeout(12000)
  page.on('pageerror', (error) => evidence.errors.push(String(error)))
  await page.addInitScript(() => {
    window.Worker = class extends Worker {
      postMessage(message, ...rest) {
        if (message.type === 'Start') {
          const { files, projectId, revision, runId } = message
          window.lastStarted = { files, projectId, revision, runId }
        }
        if (message.kind === 'music' && message.bpm === window.failMusicAt) {
          setTimeout(() =>
            this.dispatchEvent(new MessageEvent('message', { data: { error: 'M5 injected PCM failure' } })),
          )
          return
        }
        super.postMessage(message, ...rest)
      }
    }
    const add = IDBObjectStore.prototype.add
    IDBObjectStore.prototype.add = function (...args) {
      if (this.name === 'blobs' && window.failSave)
        throw new DOMException('M5 injected quota', 'QuotaExceededError')
      return add.apply(this, args)
    }
  })
  await page.goto(url)
  return page
}

let page
const button = (name, scope = page) => scope.getByRole('button', { name, exact: true })
const click = (name, scope) => button(name, scope).click()
const field = (name) => page.getByLabel(name, { exact: true })
const dialog = () => page.locator('dialog')
const state = (value) => page.locator(`[data-state=${value}]`).waitFor()
const saved = () => page.locator('.save').filter({ hasText: '로컬 저장됨' }).waitFor()
const ready = () => page.locator('.effectStudio').getByText('생성 완료', { exact: true }).waitFor()
const rows = () => page.locator('.rows')
const visibleLog = (name) =>
  rows()
    .getByText(name, { exact: typeof name === 'string' })
    .waitFor()
const edit = () => page.locator('.cm-content')
const code = () => edit().evaluate((el) => el.cmTile.root.view.state.doc.toString())

async function updateCode(before, after) {
  const old = await code()
  assert.ok(old.includes(before), before)
  await edit().focus()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.insertText(old.replace(before, after))
}

async function asset(name) {
  if (!(await button(name, page.locator('.assetNav')).isVisible())) await click('에셋')
  await click(name, page.locator('.assetNav'))
}

async function set(name, value) {
  await field(name).fill(String(value))
  await field(name).press('Enter')
}

async function restore(path) {
  await page.locator('.home input[type=file]').setInputFiles(path)
  await state('Idle')
}

async function receive(action) {
  const [download] = await Promise.all([page.waitForEvent('download'), action()])
  return readFileSync(await download.path())
}

async function archive(label) {
  await click('내보내기')
  return receive(() =>
    dialog()
      .locator('.choice')
      .filter({ hasText: new RegExp('^' + label) })
      .click(),
  )
}

async function start() {
  await page.locator('#run').click()
  await state('Running')
  const runner = page.frames().find((frame) => frame.url() === new URL('runner/', url).href)
  const started = await runner.evaluate(async () => {
    const { files, ...id } = window.lastStarted
    const sums = await Promise.all(
      Object.entries(files).map(async ([path, data]) => {
        const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', data))
        return [path, Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')]
      }),
    )
    return { ...id, hashes: Object.fromEntries(sums) }
  })
  evidence.runs.push(started)
  return started
}

async function stop() {
  await page.locator('#stop').click()
  await state('Idle')
}

async function roundTrip(speed) {
  await visibleLog('속도 ' + speed)
  await page.locator('.screen').focus()
  await page.keyboard.down('ArrowRight')
  await visibleLog(/별\s+3/)
  await page.waitForTimeout(1250)
  await page.keyboard.up('ArrowRight')
  await page.keyboard.press('Enter')
  await visibleLog('숲으로 가자!')
  await page.keyboard.press('Enter')
  await visibleLog('forest')
  await page.keyboard.down('ArrowLeft')
  await page.waitForTimeout(800)
  await page.keyboard.up('ArrowLeft')
  await page.keyboard.press('Enter')
  await visibleLog(returnLine)
  await page.keyboard.press('Enter')
  await visibleLog('meadow')
  const log = await rows().innerText()
  assert.deepEqual(
    [...log.matchAll(/별\s+(\d)/g)].map((match) => +match[1]),
    [1, 2, 3],
  )
  return log
}

async function exportsForRun(started) {
  for (const [extension, label] of [
    ['zip', '프로젝트 ZIP'],
    ['love', '실행용'],
  ]) {
    const bytes = await archive(label)
    const files = unzipSync(bytes)
    assert.deepEqual(hashes(files), started.hashes)
    assert.ok(!Object.keys(files).some((path) => path.startsWith('.fullinlove/')))
    save(`walk.${extension}`, bytes)
  }
}

try {
  page = await newPage()
  let ids
  if (incoming) {
    await page.locator('.recentList .empty').waitFor()
    await restore(incoming)
    const original = unzipSync(readFileSync(incoming))
    ids = source(original, sheet).frames.map(({ id }) => id)
    const restored = unzipSync(await archive('편집용 백업 ZIP'))
    const originalMeta = json(original[manifestPath])
    const restoredMeta = json(restored[manifestPath])
    assert.notEqual(restoredMeta.projectId, originalMeta.projectId)
    for (const [path, bytes] of Object.entries(original))
      if (path !== manifestPath) assert.equal(hash(restored[path]), hash(bytes), path)
    assert.deepEqual(restored[lockPath], original[lockPath])
    evidence.checks.restore = {
      from: originalMeta.projectId,
      to: restoredMeta.projectId,
      paths: Object.keys(original).length - 1,
    }
    await updateCode('player.speed = 240', 'player.speed = 180')
    await asset('효과음 · coin.wav')
    await set('음높이 (Hz)', 720)
    await ready()
    await asset('음악 · meadow_loop.wav')
    await set('BPM', 60)
    await ready()
  } else {
    await click('별을 모으는 산책 열기')
    await state('Idle')
    const base = unzipSync(await archive('편집용 백업 ZIP'))
    const [a, b, c, d] = source(base, sheet).frames.map(({ id }) => id)
    ids = [a, c, b, d]
    await updateCode('player.speed = 120', 'player.speed = 240')
    await click('game', page.locator('.listing'))
    await page.getByTitle('game/dialogue.lua', { exact: true }).click()
    await updateCode('초원으로 가자!', returnLine)
    await click('패키지')
    await click('설치 검토', dialog())
    await click('패키지 추가 확정', dialog())
    await dialog().getByRole('status').filter({ hasText: '추가됨' }).waitFor()
    await click('닫기', dialog())
    await asset('애니메이션 · hero_walk.png')
    await click('프레임 3')
    await click('앞으로')
    await set('FPS', 4)
    await click('프레임 1')
    await set('A', 128)
    await field('픽셀 캔버스').click({ position: { x: 4, y: 4 } })
    await asset('효과 · spark.png')
    await set('개수', 24)
    await ready()
    await asset('효과음 · coin.wav')
    await set('음높이 (Hz)', 660)
    await set('길이 (초)', 0.12)
    await ready()
    await asset('음악 · meadow_loop.wav')
    await set('반복 시작 (박)', 1)
    await set('반복 끝 (박)', 3)
    await ready()
  }
  await saved()
  const version = incoming ? { speed: 180, pitch: 720, bpm: 60 } : { speed: 240, pitch: 660, bpm: 120 }
  const backup = await archive('편집용 백업 ZIP')
  const expected = verifyStoryBackup(unzipSync(backup), { ...version, ids })
  evidence.checks.backup = expected
  save('walk.backup.zip', backup)
  await click('프로젝트 목록')
  await page.locator('.recentList button').first().click()
  await state('Idle')
  assert.deepEqual(hashes(unzipSync(await archive('편집용 백업 ZIP'))), hashes(unzipSync(backup)))
  const first = await start()
  assert.equal(first.projectId, expected.projectId)
  assert.equal(first.revision, expected.revision)
  evidence.checks.play = await roundTrip(version.speed)
  await page.screenshot({ path: join(dir, 'story.png') })
  await stop()
  const again = await start()
  assert.notEqual(again.runId, first.runId)
  assert.equal(again.revision, first.revision)
  assert.deepEqual(again.hashes, first.hashes)
  await stop()
  await exportsForRun(again)

  if (!incoming) {
    await asset('음악 · meadow_loop.wav')
    await page.evaluate(() => {
      window.failMusicAt = 137
      window.failSave = true
    })
    await set('BPM', 137)
    await page.getByText(/생성 필요.*M5 injected PCM failure/).waitFor()
    await page.getByText(/저장 공간이 부족합니다/).waitFor()
    const broken = await receive(() => click('최신 작업 백업'))
    const files = unzipSync(broken)
    assert.equal(files[music], undefined)
    assert.equal(source(files, music).bpm, 137)
    assert.equal(
      json(files[manifestPath]).assets.find(({ outputPaths }) => outputPaths.includes(music)).status,
      'failed',
    )
    const path = join(dir, 'failed.backup.zip')
    save('failed.backup.zip', broken)
    await page.context().close()
    page = await newPage()
    await page.locator('.recentList .empty').waitFor()
    await restore(path)
    await asset('음악 · meadow_loop.wav')
    assert.equal(await field('BPM').inputValue(), '137')
    await ready()
    await set('BPM', 60)
    await ready()
    await saved()
    const recovered = await start()
    await stop()
    const recoveredZip = await archive('프로젝트 ZIP')
    const recoveredFiles = unzipSync(recoveredZip)
    assert.deepEqual(hashes(recoveredFiles), recovered.hashes)
    assert.equal(wave(recoveredFiles[music]).frames, 96000)
    assert.equal(text(recoveredFiles['main.lua']), text(files['main.lua']))
    save('recovered.zip', recoveredZip)
    evidence.checks.combinedFailure = { revision: json(files[manifestPath]).revision, recovered }
  }
  assert.deepEqual(evidence.errors, [])
  console.log('PASS M5 산책 저장·실행·복원·이식', evidence.checks.backup)
} catch (error) {
  evidence.failure = error.stack
  await page?.screenshot({ path: join(dir, 'failure.png') }).catch(() => {})
  console.error(
    await page
      ?.locator('body')
      .innerText({ timeout: 2000 })
      .catch(() => ''),
  )
  throw error
} finally {
  save('story.json', JSON.stringify(evidence, null, 2))
  await browser.close()
}
