import assert from 'node:assert/strict'
import { mkdirSync, readFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { restore } from '../../src/archive/backup.ts'
import { readEffect } from '../../src/project/effects.ts'
import { renderPCM } from '../../src/project/pcm.ts'
import { musicTracks, barNotes } from '../../src/project/music.ts'

const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 1400, height: 950 } })
page.setDefaultTimeout(9000)
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
await page.addInitScript(() => {
  window.heard = []
  const start = AudioBufferSourceNode.prototype.start
  AudioBufferSourceNode.prototype.start = function (...args) {
    window.heard.push(Int16Array.from(this.buffer.getChannelData(0), (n) => Math.round(n * 32768)))
    return start.apply(this, args)
  }
})
const studio = page.locator('.effectStudio'),
  dialog = page.getByRole('dialog')
const button = (name, root = studio) => root.getByRole('button', { name, exact: true })
const click = (name, root) => button(name, root).click()
const field = (name) => studio.getByLabel(name, { exact: true })
const revision = () => page.locator('.workspace').getAttribute('data-revision')
const hear = async (action) => {
  const n = await page.evaluate(() => window.heard.length)
  await action()
  await page.waitForFunction((n) => window.heard.length > n, n)
  return page.evaluate(() => window.heard.at(-1).length)
}
const play = (name, root) => hear(() => click(name, root))
const download = async (control) => {
  const [dl] = await Promise.all([page.waitForEvent('download'), control.click()])
  return readFileSync(await dl.path())
}
mkdirSync('test-output/music', { recursive: true })
const screen = (name) => page.screenshot({ path: 'test-output/music/' + name + '.png' })
try {
  await page.goto(process.env.EDITOR_URL || 'http://localhost:4174/')
  await click('빈 프로젝트', page)
  await click('에셋', page)
  await click('+ 음악', page)
  assert.equal(await dialog.getByLabel('프리셋').inputValue(), 'music')
  assert.equal(await dialog.getByLabel('출력 경로', { exact: true }).inputValue(), 'assets/music.ogg')
  await dialog.getByLabel('프리셋').selectOption('moonlit')
  const format = dialog.getByLabel('음악 출력 형식', { exact: true })
  const output = dialog.getByLabel('출력 경로', { exact: true })
  assert.equal(await format.inputValue(), 'ogg')
  assert.equal(await output.inputValue(), 'assets/moonlit.ogg')
  await format.selectOption('wav')
  assert.equal(await output.inputValue(), 'assets/moonlit.wav')
  await format.selectOption('ogg')
  assert.equal(await play('드럼', dialog), 120000)
  await screen('new')
  await click('음악 만들기', dialog)
  await studio.getByText('생성 완료', { exact: true }).waitFor()
  const before = await revision()
  await studio.locator('.presetShelf summary').click()
  await field('교체할 프리셋').selectOption('explore')
  assert.equal(await play('프리셋 듣기'), 4096000)
  await studio.locator('.presetShelf summary').click()
  assert.equal(await field('새 악기').locator('option').count(), 28)
  for (const id of ['piano', 'flute', 'finger', 'kit']) {
    await field('새 악기').selectOption(id)
    assert.equal(await play('새 악기 듣기'), 106667)
  }
  assert.equal(await revision(), before)
  await studio.locator('.musicStudio .soundLesson summary').click()
  for (const name of ['1. 드럼', '2. + 베이스', '3. + 화음', '4. + 멜로디'])
    assert.equal(await play(name), 480000)
  await screen('lesson')
  await click('1. 드럼')
  await click('이 단계로 곡 교체')
  assert.equal(await studio.locator('.trackName').count(), 1)
  await click('실행 취소')
  assert.equal(await field('편집 마디').locator('option').count(), 16)
  await click('4. + 멜로디')
  await click('이 단계로 곡 교체')
  await studio.locator('.musicStudio .soundLesson summary').click()
  const rev = await revision()
  assert.equal(Number(rev), Number(before) + 3)
  await click('편곡표 ↑')
  await click('4번 트랙 2마디')
  assert.equal(await field('편집 트랙').inputValue(), '3')
  assert.equal(await field('편집 마디').inputValue(), '1')
  assert.equal(await field('악기').inputValue(), 'kit')
  const selected = studio.locator('.songClip[aria-pressed=true]')
  assert.equal(await selected.locator('rect').count(), await studio.locator('.musicNote').count())
  await screen('selection')
  assert.equal(await play('이 칸만 듣기'), 120000)
  await click('악보 ↓')
  await screen('selection-roll')
  assert.ok(
    await studio.evaluate(
      (el) =>
        el.querySelector('.selectionDock').getBoundingClientRect().bottom <=
        el.querySelector('.musicHeading').getBoundingClientRect().top + 1,
    ),
  )
  assert.ok(await button('정지').isEnabled())
  await field('편집 트랙').selectOption('0')
  assert.ok(await button('정지').isDisabled())
  assert.equal(await selected.getAttribute('aria-label'), '1번 트랙 2마디')
  assert.equal(await field('악기').inputValue(), 'celesta')
  await play('듣기')
  await field('편집 마디').selectOption('2')
  assert.ok(await button('정지').isEnabled())
  await click('정지')
  assert.equal(await selected.getAttribute('aria-label'), '1번 트랙 3마디')
  await click('편곡표 ↑')
  await studio.locator('.trackName button:last-child').nth(3).click()
  assert.equal(await selected.getAttribute('aria-label'), '4번 트랙 3마디')
  await studio.locator('.songLine:first-child .songBars button').first().click()
  assert.equal(await selected.getAttribute('aria-label'), '4번 트랙 1마디')
  assert.equal(await revision(), rev)
  const oldCount = await selected.locator('rect').count()
  await click('4번 트랙 1마디')
  assert.equal(await play('이 트랙만 듣기'), 480000)
  await page.waitForFunction(
    () => document.querySelector('.musicStudio').style.getPropertyValue('--song-head') !== '',
  )
  await screen('tracks')
  assert.equal(await play('이 마디 듣기'), 120000)
  assert.equal(await play('킥 듣기'), 15000)
  assert.equal(await revision(), rev)
  await hear(() => studio.locator('[data-midi="36"][data-step="3"]').click())
  assert.equal(Number(await revision()), Number(rev) + 1)
  assert.equal(await selected.locator('rect').count(), oldCount + 1)
  assert.equal(await studio.locator('.selectedClip rect').count(), oldCount + 1)
  await field('드럼 패턴').selectOption('rush')
  await click('이 칸에 패턴 적용')
  await click('4번 트랙 음소거')
  assert.equal(await button('4번 트랙 음소거').getAttribute('aria-pressed'), 'true')
  await click('마디 복제')
  assert.equal(await field('반복 끝 (박)').inputValue(), '20')
  await click('이 마디만 반복')
  assert.equal(await field('반복 시작 (박)').inputValue(), '4')
  assert.equal(await play('듣기'), 120000)
  await click('전체 반복')
  await field('새 악기').selectOption('pluck')
  await click('트랙 추가')
  await field('코드').selectOption('G')
  await field('연주 패턴').selectOption('arp')
  await play('패턴 듣기')
  await click('이 칸에 패턴 적용')
  await click('음표 복사')
  await click('5번 트랙 3마디')
  await click('붙여넣기')
  await click('음표 순서 뒤집기')
  await click('트랙 복제')
  assert.ok(await button('트랙 추가').isEnabled())
  await click('트랙 삭제')
  await field('음량 (%)').fill('24')
  await field('음량 (%)').press('Enter')
  await field('새 음표 길이').selectOption('2')
  await field('옥타브').selectOption('4')
  await studio.locator('[data-midi="60"][data-step="0"]').click()
  assert.equal(
    await studio.getByRole('slider', { name: 'C4, 0박 음표 길이' }).getAttribute('aria-valuenow'),
    '2',
  )
  await studio.getByText('생성 완료', { exact: true }).waitFor()
  await click('이동·강약')
  await studio.locator('[data-midi="60"][data-step="0"]').click()
  await field('선택한 음 세기').selectOption('65')
  await studio.locator('[data-midi="62"][data-step="15"]').click()
  await studio.getByText(/마디를 벗어나요/).waitFor()
  await studio.locator('[data-midi="62"][data-step="2"]').click()
  assert.equal(
    await studio.getByRole('slider', { name: 'D4, 0.5박 음표 길이' }).getAttribute('aria-valuenow'),
    '2',
  )
  await studio.getByText('생성 완료', { exact: true }).waitFor()
  await screen('roll')
  assert.equal(await play('듣기'), 600000)
  const ogg = await download(button('assets/moonlit.ogg 다운로드'))
  assert.equal(ogg.subarray(0, 4).toString(), 'OggS')
  assert.equal(ogg.subarray(29, 35).toString(), 'vorbis')
  const wav = await download(button('WAV로 다운로드'))
  assert.ok(ogg.length < wav.length / 3)
  const decoded = await page.evaluate(async (base64) => {
    const ctx = new OfflineAudioContext(1, 1, 48000)
    const audio = await ctx.decodeAudioData(Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)).buffer)
    const left = audio.getChannelData(0)
    const raw = window.heard.at(-1)
    let dot = 0,
      aa = 0,
      bb = 0
    for (let i = 0; i < Math.min(raw.length, left.length); i++) {
      dot += left[i] * raw[i]
      aa += raw[i] * raw[i]
      bb += left[i] * left[i]
    }
    return { samples: audio.length, correlation: dot / Math.sqrt(aa * bb) }
  }, ogg.toString('base64'))
  console.log('OGG playback', decoded, 'bytes', ogg.length, 'WAV bytes', wav.length)
  assert.ok(Math.abs(decoded.samples - 600000) < 1024)
  assert.ok(decoded.correlation > 0.95)
  const pcm = await page.evaluate(() => Array.from(window.heard.at(-1)))
  assert.deepEqual(
    pcm,
    Array.from({ length: (wav.length - 44) / 2 }, (_, i) => wav.readInt16LE(44 + 2 * i)),
  )
  await click('내보내기', page)
  const project = await restore(await download(dialog.getByRole('button', { name: /^편집용 백업 ZIP/ })))
  const doc = readEffect(
    project,
    project.files.find((f) => f.path.endsWith('/music.json')),
  )
  assert.equal(doc.path, 'assets/moonlit.ogg')
  assert.ok(ogg.equals(project.files.find((f) => f.path === doc.path).data))
  assert.equal(doc.bars, 5)
  const tracks = musicTracks(doc)
  assert.equal(tracks.length, 5)
  assert.equal(tracks[3].muted, true)
  assert.deepEqual(barNotes(tracks[3], 0), barNotes(tracks[3], 1))
  assert.equal(tracks[4].gainPercent, 24)
  assert.equal(barNotes(tracks[4], 1).length, 8)
  assert.equal(barNotes(tracks[4], 2).length, 9)
  assert.equal(barNotes(tracks[4], 2).find((n) => n.midiNote === 62).velocity, 65)
  assert.deepEqual([...renderPCM(doc).samples], pcm)
  await page.setViewportSize({ width: 375, height: 810 })
  await click('1번 트랙 1마디')
  await studio.evaluate((n) => (n.scrollTop = 0))
  await screen('mobile')
  await click('악보 ↓')
  await screen('mobile-roll')
  await field('편집 마디').selectOption('4')
  assert.ok(
    await selected.evaluate(
      (el) => el.getBoundingClientRect().right <= el.closest('.songScroll').getBoundingClientRect().right + 1,
    ),
  )
  await click('편곡표 ↑')
  assert.ok(await studio.evaluate((n) => n.scrollWidth <= n.clientWidth))
  await page.setViewportSize({ width: 1400, height: 950 })
  await click('복사본 만들기')
  await format.selectOption('wav')
  assert.equal(await output.inputValue(), 'assets/moonlit_copy.wav')
  await click('복사본 만들기', dialog)
  await studio.getByText('생성 완료', { exact: true }).waitFor()
  const copy = await download(button('assets/moonlit_copy.wav 다운로드'))
  assert.ok(wav.equals(copy))
  assert.ok(ogg.equals(await download(button('OGG로 다운로드'))))
  assert.deepEqual(errors, [])
  console.log(
    'PASS composition lesson, solo, drum audition, bars, tracks, loop, patterns, piano roll, OGG, WAV, backup and mobile',
  )
} catch (e) {
  console.log(errors, await studio.innerText().catch(() => ''))
  await screen('failure')
  throw e
} finally {
  await browser.close()
}
