import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 1400, height: 950 } })
page.setDefaultTimeout(12000)
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
await page.addInitScript(() => {
  const start = AudioBufferSourceNode.prototype.start
  AudioBufferSourceNode.prototype.start = function (...args) {
    window.latest = [this.loop, this.loopStart, this.buffer.duration]
    return start.apply(this, args)
  }
})
const studio = page.locator('.effectStudio')
const dialog = page.getByRole('dialog')
const button = (name, root = studio) => root.getByRole('button', { name, exact: true })
const click = (name, root) => button(name, root).click()
const field = (name) => studio.getByRole(name === '구간 이름' ? 'textbox' : 'combobox', { name, exact: true })
const bars = () => field('편집 마디').locator('option').count()
const range = async (start, end) => {
  assert.equal(await field('시작 마디').inputValue(), String(start))
  assert.equal(await field('끝 마디').inputValue(), String(end))
}
const headers = studio.locator('.barHead .songBars button')
const screen = (name) => page.screenshot({ path: 'test-output/music/' + name + '.png' })
try {
  await page.goto(process.env.EDITOR_URL || 'http://localhost:4174/')
  await click('빈 프로젝트', page)
  await click('에셋', page)
  await click('+ 음악', page)
  await dialog.getByLabel('프리셋').selectOption('moonlit')
  await click('음악 만들기', dialog)
  await headers.first().click()
  await headers.nth(3).click({ modifiers: ['Shift'] })
  await range(1, 4)
  await click('구간 복사')
  await click('뒤에 붙여넣기')
  await range(5, 8)
  assert.equal(await bars(), 20)
  await field('이동 후 첫 마디').selectOption('17')
  await click('구간 이동')
  await range(17, 20)
  await field('복제 횟수').selectOption('2')
  await click('구간 복제')
  await range(21, 28)
  await click('구간 삭제')
  assert.equal(await bars(), 20)
  await studio.locator('.formLine button').first().click()
  await range(1, 4)
  await click('이름 붙이기')
  await field('구간 이름').fill('숲의 새벽')
  await click('이름 적용')
  assert.equal(await studio.locator('.formLine button').first().textContent(), '숲의 새벽')
  await click('인트로·반복')
  await click('선택 구간을 인트로로')
  await studio.getByText('생성 완료', { exact: true }).waitFor()
  for (const path of ['assets/moonlit.ogg', 'assets/moonlit-intro.ogg']) {
    assert.ok(await button(path + ' 다운로드').isEnabled())
  }
  await click('듣기')
  await page.waitForFunction(() => window.latest)
  assert.deepEqual(await page.evaluate(() => window.latest), [true, 10, 50])
  await click('정지')
  await click('편곡표 확대')
  await click('편곡표 축소')
  await click('편곡표 ↑')
  await screen('form')
  await click('인트로 빼고 본편만 반복')
  assert.equal(await field('편집 마디').inputValue(), '0')
  assert.equal(await button('assets/moonlit-intro.ogg 다운로드').count(), 0)
  await click('+ 음악', page)
  assert.equal(await dialog.getByLabel('출력 경로', { exact: true }).inputValue(), 'assets/music.ogg')
  await click('음악 만들기', dialog)
  await studio.locator('.songForm summary').click()
  assert.equal(await bars(), 8)
  await field('추가할 마디 수').selectOption('120')
  await click('빈 구간 추가')
  assert.equal(await bars(), 128)
  assert.ok(await button('빈 구간 추가').isDisabled())
  for (let i = 1; i < 16; i++) await click('트랙 복제')
  assert.equal(await studio.locator('.trackName').count(), 16)
  assert.ok(await button('트랙 복제').isDisabled())
  await studio.locator('.songForm summary').click()
  await page.setViewportSize({ width: 1040, height: 840 })
  await field('편집 마디').selectOption('127')
  await click('편곡표 ↑')
  const selected = studio.locator('.songClip[aria-pressed=true]')
  assert.equal(await selected.getAttribute('aria-label'), '16번 트랙 128마디')
  assert.ok(
    await selected.evaluate((el) => {
      const scroll = el.closest('.songScroll')
      return (
        scroll.scrollLeft > 0 &&
        el.getBoundingClientRect().right <= scroll.getBoundingClientRect().right + 1 &&
        document.documentElement.scrollWidth <= innerWidth
      )
    }),
  )
  assert.ok(
    await selected.evaluate(
      (el) =>
        getComputedStyle(el).getPropertyValue('--voice').trim() && getComputedStyle(el).boxShadow !== 'none',
    ),
  )
  await screen('max-song')
  assert.deepEqual(errors, [])
  console.log('Passed arrangement edits, intro playback, OGG outputs and 128 bars with 16 tracks')
} catch (error) {
  console.log(errors)
  await screen('form-error')
  throw error
} finally {
  await browser.close()
}
