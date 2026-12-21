import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { mediaSteps, mediaTitle } from '../../src/course/media-practice.ts'

const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 1440, height: 950 } })
page.setDefaultTimeout(15000)
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
const course = page.locator('.course')
const studio = page.locator('.studio')
const click = (name, scope = page) => scope.getByRole('button', { name, exact: true }).click()
const select = (name, option) => studio.getByRole('combobox', { name, exact: true }).selectOption(option)
const set = async (name, value) => {
  const field = studio.getByRole('spinbutton', { name, exact: true })
  await field.fill(String(value))
  await field.press('Enter')
}
const at = (i) => course.getByRole('heading', { name: mediaSteps[i].title, exact: true }).waitFor()
const advance = async (i) => {
  await course.locator('.passed').waitFor()
  await click('다음 · ' + mediaSteps[i + 1].title, course)
  await at(i + 1)
}

try {
  await page.goto(process.env.EDITOR_URL || 'http://localhost:4174/')
  await click('게임 제작 과정')
  const row = page.locator('[data-course=media]')
  await click('연출 실습 시작', row)
  await at(0)
  await click('크기 조절', studio)
  await click('32px', page.getByRole('dialog'))
  await click('크기 적용')
  const canvas = studio.locator('canvas[aria-label="픽셀 캔버스"][width="32"]')
  await canvas.waitFor()
  assert.equal(await course.locator('.passed').count(), 0)
  await canvas.click()
  await advance(0)

  await click('프레임 3', studio)
  await click('복제', studio)
  await set('FPS', 10)
  await advance(1)

  await set('음높이 (Hz)', 440)
  await set('끝 음높이 (Hz)', 880)
  await set('길이 (초)', 0.16)
  await set('페이드 아웃 (ms)', 100)
  await advance(2)

  await select('추가할 소리', { label: '높은 울림' })
  await click('+ 레이어 추가', studio)
  await set('시작 지연 (ms)', 160)
  await set('음량 (%)', 25)
  await advance(3)

  await page.locator('.save').filter({ hasText: '로컬 저장됨' }).waitFor()
  await page.reload()
  await click('게임 제작 과정')
  await click('5단계 이어하기', row)
  await at(4)
  await select('악기', 'bell')
  await set('음량 (%)', 45)
  await select('편집 트랙', '3')
  await set('음량 (%)', 30)
  await advance(4)

  await studio.locator('.songForm summary').click()
  await select('시작 마디', '2')
  await select('끝 마디', '5')
  await click('인트로·반복', studio)
  await click('앞부분 1회 후 선택 구간 반복', studio)
  await studio.getByRole('button', { name: 'assets/loop-intro.ogg 다운로드', exact: true }).waitFor()
  await advance(5)

  await click('레이어 편집으로 전환', studio)
  await select('새 레이어 종류', 'sprite')
  await click('레이어 추가', studio)
  await select('레이어 그림', 'assets/glint.png')
  await set('수명 (초)', 0.5)
  await advance(6)

  await select('새 레이어 종류', 'ring')
  await click('레이어 추가', studio)
  await set('시작 (초)', 0.16)
  await set('끝 크기', 120)
  await advance(7)

  await click('현재 게임 실행', course)
  await course.locator('.passed').waitFor()
  await click('그림과 소리 마치기', course)
  await course.getByRole('heading', { name: mediaTitle, exact: true }).waitFor()
  await click('고급 에셋 편집 · 월드와 이벤트 시작', course)
  await page.getByLabel('이동 속도', { exact: true }).waitFor()
  await click('게임 제작 과정')
  await click('전체 과정')
  await page.locator('[data-course=media] progress[value="9"]').waitFor()
  await page.locator('[data-course=island] progress[value="0"]').waitFor()
  await page.setViewportSize({ width: 390, height: 844 })
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  assert.deepEqual(errors, [])
  console.log('Passed media editing, resume, intro export, sprite effect and live collection checks')
} catch (e) {
  console.log(await course.allTextContents(), errors)
  await page.screenshot({ path: 'test-output/assets/media-practice-failure.png' })
  throw e
} finally {
  await browser.close()
}
