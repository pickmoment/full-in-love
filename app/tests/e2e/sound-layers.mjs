import assert from 'node:assert/strict'
import { readFileSync, mkdirSync } from 'node:fs'
import { chromium } from 'playwright'
import { restore } from '../../src/archive/backup.ts'
import { readEffect, soundVoices } from '../../src/project/effects.ts'
import { renderPCM } from '../../src/project/pcm.ts'

const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 1366, height: 880 } })
page.setDefaultTimeout(8000)
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
await page.addInitScript(() => {
  const start = AudioBufferSourceNode.prototype.start
  window.heard = []
  AudioBufferSourceNode.prototype.start = function (...args) {
    window.heard.push(Array.from(this.buffer.getChannelData(0), (n) => Math.round(n * 32768)))
    return start.apply(this, args)
  }
})
const studio = page.locator('.effectStudio')
const dialog = page.getByRole('dialog')
const button = (name, root = studio) => root.getByRole('button', { name, exact: true })
const click = (name, root) => button(name, root).click()
const field = (name) => studio.getByLabel(name, { exact: true })
const revision = () => page.locator('.workspace').getAttribute('data-revision')
const play = async (name, root) => {
  const count = await page.evaluate(() => window.heard.length)
  await click(name, root)
  await page.waitForFunction((n) => window.heard.length > n, count)
  return page.evaluate(() => window.heard.at(-1))
}
const download = async (locator) => {
  const [dl] = await Promise.all([page.waitForEvent('download'), locator.click()])
  return readFileSync(await dl.path())
}
mkdirSync('test-output/sounds', { recursive: true })
const screen = (name) => page.screenshot({ path: 'test-output/sounds/' + name + '.png' })
try {
  await page.goto(process.env.EDITOR_URL || 'http://localhost:4174/')
  await click('빈 프로젝트', page)
  await click('에셋', page)
  await click('+ 효과음', page)
  assert.equal(await dialog.getByLabel('프리셋').inputValue(), 'treasure')
  const all = await play('듣기', dialog)
  assert.equal(all.length, 17040)
  const solo = await play('2 · 사인파 1047 Hz', dialog)
  assert.equal(solo.length, 12480)
  await click('효과음 만들기', dialog)
  await studio.getByText('생성 완료', { exact: true }).waitFor()
  await screen('lesson')
  const before = await revision()
  const a = await play('사인파')
  const b = await play('삼각파')
  assert.notDeepEqual(a, b)
  await click('다음 · 음높이 →')
  await play('도 → 솔 ↗')
  await click('다음 · 끝맺음 →')
  await play('부드럽게 95ms')
  await click('다음 · 겹치기 →')
  assert.deepEqual(await play('세 겹'), all)
  assert.deepEqual(await play('2번만 듣기'), solo)
  await field('따라 만들기').selectOption('slam')
  await click('3. 잡음')
  assert.notDeepEqual(await play('사각파만'), await play('노이즈 86%'))
  await click('다음 · 겹치기 →')
  await play('떨림까지')
  await field('따라 만들기').selectOption('treasure')
  await click('4. 겹치기')
  assert.equal(await revision(), before)
  await play('두 겹')
  await click('이 예시로 전체 교체')
  assert.equal(await studio.locator('.voiceRow').count(), 2)
  await click('실행 취소')
  assert.equal(await studio.locator('.voiceRow').count(), 3)
  await studio.locator('.soundLesson summary').click()
  const wave = (n) => studio.getByRole('img', { name: n + '번 레이어 파형' })
  const readyWave = async (n) => {
    await studio.locator('.voiceClip canvas[aria-label="' + n + '번 레이어 파형"][aria-busy=false]').waitFor()
    assert.ok(
      await wave(n).evaluate((node) => {
        const clip = node.closest('.voiceTrack').getBoundingClientRect()
        const box = node.getBoundingClientRect()
        return box.height === clip.height && box.top === clip.top
      }),
    )
    assert.ok(
      await wave(n).evaluate((c) =>
        c
          .getContext('2d')
          .getImageData(0, 0, c.width, c.height)
          .data.some((v, i) => i % 4 === 0 && v > 85),
      ),
    )
  }
  const times = (n, name) => studio.getByRole('slider', { name: n + '번 ' + name, exact: true })
  const values = async (n) =>
    Promise.all(
      ['시작 지연', '길이'].map(async (name) => Number(await times(n, name).getAttribute('aria-valuenow'))),
    )
  const drag = async (n, name, delta) => {
    const handle = times(n, name)
    await handle.scrollIntoViewIfNeeded()
    const { x, y, width, height } = await handle.boundingBox()
    const track = await handle.evaluate((node) => node.closest('.voiceTrack').getBoundingClientRect().width)
    const span = Number.parseFloat(await studio.locator('.soundRuler span').last().innerText())
    await page.mouse.move(x + width / 2, y + height / 2)
    await page.mouse.down()
    await page.mouse.move(x + width / 2 + (delta * track) / span, y + height / 2, { steps: 5 })
  }
  await readyWave(1)
  await studio.locator('.soundTimeline').scrollIntoViewIfNeeded()
  await studio.evaluate(
    (el) =>
      (el.scrollTop =
        el.querySelector('.soundTimeline').getBoundingClientRect().top -
        el.getBoundingClientRect().top +
        el.scrollTop -
        56),
  )
  await studio.locator('.soundTimeline').screenshot({ path: 'test-output/sounds/timeline.png' })
  const initial = Number(await revision())
  await field('파형 표시').selectOption('selected')
  await click('2번 레이어 편집')
  await readyWave(2)
  assert.equal(await wave(1).count(), 0)
  await field('파형 표시').selectOption('none')
  assert.equal(await studio.locator('.voiceClip canvas').count(), 0)
  await field('파형 표시').selectOption('all')
  assert.equal(await studio.locator('.voiceClip canvas').count(), 3)
  assert.equal(Number(await revision()), initial)
  await drag(1, '길이', 50)
  assert.deepEqual(await values(1), [0, 210])
  assert.equal(Number(await revision()), initial)
  await page.keyboard.press('Escape')
  await page.mouse.up()
  assert.deepEqual(await values(1), [0, 160])
  await drag(1, '길이', 50)
  await page.mouse.up()
  assert.equal(Number(await revision()), initial + 1)
  assert.equal(await field('길이 (초)').inputValue(), '0.21')
  await drag(1, '왼쪽 끝', 30)
  await page.mouse.up()
  assert.deepEqual(await values(1), [30, 180])
  await drag(1, '시작 지연', 40)
  await page.mouse.up()
  assert.deepEqual(await values(1), [70, 180])
  await times(1, '길이').press('Shift+ArrowLeft')
  assert.deepEqual(await values(1), [70, 170])
  await times(1, '길이').press('Home')
  assert.deepEqual(await values(1), [70, 20])
  await field('1번 길이 (ms)').fill('360')
  await field('1번 길이 (ms)').press('Enter')
  assert.deepEqual(await values(1), [70, 360])
  assert.equal((await play('전체 듣기')).length, 20640)
  for (let i = 0; i < 6; i++) await click('실행 취소')
  assert.deepEqual(await values(1), [0, 160])
  assert.deepEqual(await play('전체 듣기'), all)
  console.log('PASS waveform modes, layer duration field, drag, cancel, keyboard, undo and timing')
  await click('2번 레이어 편집')
  await field('시작 지연 (ms)').fill('180')
  await field('시작 지연 (ms)').press('Enter')
  const shifted = await play('전체 듣기')
  assert.equal(shifted.length, 21120)
  await click('2번 음소거')
  assert.notDeepEqual(await play('듣기'), shifted)
  assert.deepEqual(await play('이 소리만 듣기'), solo)
  await click('실행 취소')
  assert.deepEqual(await play('듣기'), shifted)
  await field('음계 적용 위치').selectOption('end')
  const note = await play('라')
  assert.notDeepEqual(note, solo)
  assert.equal(await field('끝 음높이 (Hz)').inputValue(), '440')
  await field('추가할 소리').selectOption('2')
  await click('+ 레이어 추가')
  assert.ok(await button('+ 레이어 추가').isDisabled())
  assert.equal(await field('노이즈 (%)').inputValue(), '100')
  await click('레이어 삭제')
  await click('복제')
  await field('파형').selectOption('saw')
  await click('1번 음소거')
  await readyWave(1)
  assert.match(await button('1번 음소거').innerText(), /제외/)
  await screen('layers')
  const mix = await play('전체 듣기')
  const bytes = await download(button('assets/treasure.wav 다운로드'))
  assert.deepEqual(
    mix,
    Array.from({ length: (bytes.length - 44) / 2 }, (_, i) => bytes.readInt16LE(44 + 2 * i)),
  )
  await click('내보내기', page)
  const project = await restore(await download(dialog.getByRole('button', { name: /^편집용 백업 ZIP/ })))
  const doc = readEffect(
    project,
    project.files.find((f) => f.path.endsWith('/sfx.json')),
  )
  assert.equal(soundVoices(doc).length, 4)
  assert.equal(doc.layers[2].waveform, 'saw')
  assert.equal(doc.muted, true)
  assert.deepEqual([...renderPCM(doc).samples], mix)
  await field('프리셋').selectOption('coin')
  assert.equal(await studio.locator('.voiceRow').count(), 1)
  assert.equal(await button('1번 음소거').getAttribute('aria-pressed'), 'false')
  await click('1번 음소거')
  await studio.getByText(/모든 소리가 꺼졌어요/).waitFor()
  await page.setViewportSize({ width: 375, height: 810 })
  assert.ok(await studio.evaluate((n) => n.scrollWidth <= n.clientWidth))
  await readyWave(1)
  await screen('mobile')
  assert.deepEqual(errors, [])
  console.log('PASS sound lesson, layer editing, audition, undo, WAV and backup PCM, mobile layout')
} catch (e) {
  console.log(errors, await studio.innerText().catch(() => ''))
  await screen('failure')
  throw e
} finally {
  await browser.close()
}
