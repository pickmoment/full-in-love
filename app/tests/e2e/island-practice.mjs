import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright'
import { islandSteps, islandTitle } from '../../src/course/island-practice.ts'

const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 1440, height: 940 } })
page.setDefaultTimeout(10000)
const errors = []
page.on('pageerror', (error) => errors.push(String(error)))
const course = page.locator('.course')
const click = (name) => page.getByRole('button', { name, exact: true }).click()
const field = (name) => page.getByLabel(name, { exact: true })
async function number(name, value) {
  await field(name).fill(String(value))
  await field(name).press('Enter')
}
async function advance(index) {
  await course.locator('.passed').waitFor()
  await click('다음 · ' + islandSteps[index + 1].title)
  await course.getByRole('heading', { name: islandSteps[index + 1].title }).waitFor()
}
const dir = 'test-output/island-practice'
mkdirSync(dir, { recursive: true })
try {
  await page.goto(process.env.EDITOR_URL || 'http://localhost:4174/')
  await click('게임 제작 과정')
  await page.locator('[data-course=island] .roadActions button').last().click()
  await course.getByText(islandTitle, { exact: true }).waitFor()
  await number('이동 속도', 180)
  await advance(0)
  await click('흙길')
  await page.locator('.worldFold summary').filter({ hasText: '흙길 타일 그림' }).click()
  await field('타일 그림').selectOption('assets/autumn.png')
  await number('열', 1)
  await advance(1)
  await click('충돌 해제')
  const canvas = field('월드 캔버스')
  const size = await canvas.boundingBox()
  await canvas.click({ position: { x: (size.width * 490) / 960, y: (size.height * 330) / 540 } })
  await advance(2)
  await click('기준점 · 판정 영역')
  for (const [name, value] of [
    ['W', 10],
    ['H', 10],
    ['X', 3],
    ['Y', 3],
  ])
    await number('영역 ' + name, value)
  await click('모든 프레임에 복사')
  await advance(3)
  await click('그림 배치')
  await field('월드에 놓을 그림').selectOption('assets/gems.png')
  await click('캐릭터 추가')
  await number('Y', 390)
  await number('배율', 1.75)
  await course.locator('.passed').waitFor()
  await page.screenshot({ path: dir + '/world.png' })
  await advance(4)
  await number('최댓값', 4)
  await advance(5)
  await field('대사').fill('물길 건너까지 보석 네 개를 찾아주세요.')
  await field('편집할 장면').selectOption('1')
  await field('대사').fill('달빛 축제가 시작돼요!')
  await advance(6)
  await field('표시 문구').fill('달빛 +1')
  await click('이벤트 테스트')
  await advance(7)
  await page.getByRole('slider', { name: /빛 반경/ }).fill('160')
  await advance(8)
  await click('현재 게임 실행')
  await course.locator('.passed').waitFor({ timeout: 20000 })
  await page.screenshot({ path: dir + '/game.png' })
  await click('월드와 이벤트 마치기')
  await course.getByRole('heading', { name: islandTitle }).waitFor()
  await click('고급 에셋 편집 · 규칙 표와 시작 릴 시작')
  await page.locator('.ruleCatalog').waitFor()
  assert.deepEqual(errors, [])
  console.log('PASS', islandTitle, islandSteps.length)
} catch (error) {
  console.error(await course.allTextContents(), errors)
  await page.screenshot({ path: dir + '/failure.png' })
  throw error
} finally {
  await browser.close()
}
