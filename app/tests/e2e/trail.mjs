import assert from 'node:assert/strict'
import { mkdirSync, readFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { unzipSync } from 'fflate'
import { restore } from '../../src/archive/backup.ts'
import { game } from '../../src/build/game.ts'

const dir = 'test-output/sidewalk/'
mkdirSync(dir, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 1510, height: 990 }, hasTouch: true })
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
page.setDefaultTimeout(7000)
const screen = page.locator('.screen canvas')
const shot = (name) => screen.screenshot({ path: dir + name + '.png' })
const log = (text) =>
  page
    .locator('.rows')
    .getByText(text, { exact: typeof text === 'string' })
    .waitFor()
async function download(label, path) {
  await page.getByRole('button', { name: '내보내기', exact: true }).click()
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('dialog .choice').filter({ hasText: label }).click(),
  ])
  await file.saveAs(dir + path)
}
try {
  await page.goto(process.env.EDITOR_URL || 'http://localhost:4174/')
  await page.getByRole('button', { name: '별을 모으는 산책 열기' }).click()
  await page.locator('[data-state=Idle]').waitFor()
  await download(/^편집용 백업 ZIP/, 'walk.backup.zip')
  await download(/^실행용/, 'walk.love')
  const restored = await restore(readFileSync(dir + 'walk.backup.zip'))
  assert.deepEqual(unzipSync(readFileSync(dir + 'walk.love')), await game(restored))
  await page.locator('#run').click()
  await page.locator('[data-state=Running]').waitFor({ timeout: 15000 })
  await log('속도 120')
  await page.waitForTimeout(400)
  await shot('meadow')
  const rect = await screen.boundingBox()
  function tap(x, y, mouse = false) {
    const px = rect.x + (x * rect.width) / 640
    const py = rect.y + (y * rect.height) / 360
    return mouse ? page.mouse.click(px, py) : page.touchscreen.tap(px, py)
  }
  let previous = 100
  async function go(x, jump = false) {
    const camera = Math.max(0, Math.min(2240, previous - 240))
    await tap(x - camera, jump ? 70 : 266)
    await page.waitForTimeout(Math.max(jump ? 1200 : 0, (Math.abs(x - previous) * 1000) / 120 + 350))
    previous = x
  }
  await go(372)
  await log(/별\s+3/)
  await page.keyboard.press('Space')
  await log(/별\s+4/)
  await page.waitForTimeout(850)
  await go(520)
  await shot('gate')
  await page.keyboard.press('Enter')
  await log('숲으로 가자!')
  await tap(320, 300, true)
  await log('forest')
  previous = 610
  await go(746)
  await go(854, true)
  await go(944, true)
  await log(/별\s+6/)
  await go(998)
  await go(1110, true)
  await go(1180)
  await go(1290, true)
  await go(1365)
  await go(1510, true)
  await log(/깃발 1/)
  await go(1810)
  await log(/다시 도전/)
  previous = 1490
  await go(1548)
  await go(1624, true)
  await shot('river')
  await go(1710)
  await go(1820, true)
  await go(1864)
  await go(1970, true)
  await go(2016)
  await go(2140, true)
  await log(/깃발 2/)
  await go(2240, true)
  await go(2360)
  await go(2480, true)
  await go(2520)
  await go(2640, true)
  await log(/별\s+14/)
  await shot('cabin')
  await go(2780)
  await log(/산장 도착\s+14\s+1/)
  await shot('finish')
  await tap(320, 240)
  await log('다시 출발')
  await shot('replay')
  assert.deepEqual(errors, [])
  console.log('PASS 산책 14개 수집 · 깃발 2개 · 추락 복귀 · 산장 도착 · 재시작 · 백업과 .love 일치')
} catch (e) {
  console.log(
    await page
      .locator('body')
      .innerText()
      .then((s) => s.slice(-1200)),
  )
  await page.screenshot({ path: dir + 'failure.png' })
  throw e
} finally {
  await browser.close()
}
