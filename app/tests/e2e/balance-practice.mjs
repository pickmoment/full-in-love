import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright'
import { balanceSteps, balanceTitle } from '../../src/course/balance-practice.ts'

const dir = 'test-output/balance-practice'
mkdirSync(dir, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 1440, height: 920 } })
page.setDefaultTimeout(14000)
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
const course = page.locator('.course')
const catalog = page.locator('.ruleCatalog')
const click = (name, scope = page) => scope.getByRole('button', { name, exact: true }).click()
const input = (name) => catalog.getByLabel(name, { exact: true })
async function field(name, value) {
  await input(name).fill(String(value))
  await input(name).blur()
}
async function next(i) {
  await click('다음 · ' + balanceSteps[i].title, course)
  await course.getByRole('heading', { name: balanceSteps[i].title }).waitFor()
  console.log(balanceSteps[i].title)
}
async function line(ids) {
  for (const [i, id] of ids.entries()) await input(i + 1 + '번 릴 1번 칸').selectOption(id)
  await click('실험 초기화', catalog)
}
try {
  await page.goto(process.env.EDITOR_URL || 'http://localhost:4174/')
  await click('게임 제작 과정')
  const order = await page
    .locator('[data-course]')
    .evaluateAll((rows) => rows.map((row) => row.dataset.course))
  assert.deepEqual(order.slice(2, 8), ['assets', 'media', 'island', 'balance', 'harbor', 'breaker'])
  await page.locator('[data-course=island]').scrollIntoViewIfNeeded()
  await page.screenshot({ path: dir + '/roadmap.png' })
  await click('규칙 표 실습 시작')
  await field('위력', 7)
  assert.equal(await course.locator('.passed').count(), 0)
  await field('구입 가격', 5)
  await next(1)
  await click('행 복제', catalog)
  await field('ID', 'tide')
  await field('이름', '파도창')
  await field('위력', 9)
  await field('구입 가격', 7)
  await next(2)
  await field('상점 가중치', 3)
  await click('가중치 분포', catalog)
  await field('규칙 검색', 'blade')
  assert.match(await catalog.locator('tbody tr').filter({ hasText: 'tide' }).innerText(), /16.7%/)
  await next(3)
  await page.locator('.save').filter({ hasText: '로컬 저장됨' }).waitFor()
  await page.reload()
  await click('게임 제작 과정')
  await click('4단계 이어하기', page.locator('[data-course=balance]'))
  await click('이전 단계', course)
  await course.locator('.passed').waitFor()
  await click('현재 진도로 돌아가기', course)
  await catalog.getByText('시작 릴 편집', { exact: true }).click()
  await line(['charge', 'blade', 'tide', 'echo'])
  assert.match(await catalog.locator('.reelReadout').innerText(), /공격 52/)
  await next(4)
  await input('3번 릴 2번 칸').selectOption('tide')
  await click('1번 릴 고정')
  await click('한 번 돌리기')
  await next(5)
  await catalog.getByRole('combobox', { name: '시작 장비', exact: true }).selectOption('1')
  await line(['ward', 'echo', 'smash', 'heal'])
  assert.match(await catalog.locator('.reelReadout').innerText(), /방어 20/)
  await next(6)
  // Undo a prerequisite while viewing the last lesson. It must block graduation until repaired.
  await input('4번 릴 1번 칸').selectOption('blade')
  await click(balanceSteps[5].title + ' 확인하기', course)
  await input('4번 릴 1번 칸').selectOption('heal')
  await course.locator('.passed').waitFor()
  await click('현재 진도로 돌아가기', course)
  await click('현재 게임 실행', course)
  await course.locator('.passed').waitFor()
  await page.screenshot({ path: dir + '/run.png' })
  await click('규칙 표와 시작 릴 마치기', course)
  await click('게임 제작 과정')
  await page.locator('.finishedGames').getByText(balanceTitle, { exact: false }).waitFor()
  await click('프로젝트로 등록')
  await click('등록하고 열기')
  await page.getByRole('button', { name: '프로젝트 목록', exact: true }).waitFor()
  assert.equal(await course.count(), 0)
  assert.deepEqual(errors, [])
} catch (e) {
  console.log(await course.allTextContents(), errors)
  await page.screenshot({ path: dir + '/failure.png' })
  throw e
} finally {
  await browser.close()
}
