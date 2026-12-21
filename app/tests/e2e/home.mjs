import { chromium } from 'playwright'
import { preview } from 'vite'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import { backup } from '../../src/archive/backup.ts'
import { project, file, encode } from '../../src/project/model.ts'

const dir = 'test-output/home'
mkdirSync(dir, { recursive: true })
const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
let browser
try {
  browser = await chromium.launch({ channel: 'chrome' })
  const page = await browser.newPage()
  const errors = []
  const requests = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('request', (req) => requests.push(new URL(req.url()).pathname))
  page.setDefaultTimeout(10000)
  const by = (s) => page.locator(s)
  const click = (name) => page.getByRole('button', { name, exact: true }).click()
  const id = () => by('.workspace').getAttribute('data-project')
  const shot = async (name, width) => {
    await page.setViewportSize({ width, height: width < 600 ? 840 : 900 })
    await page.evaluate(async () => {
      await document.fonts.ready
      await Promise.all([...document.images].map((i) => i.decode()))
    })
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name)
    assert.ok(await by('.landingBar nav').evaluate((nav) => nav.scrollWidth <= nav.clientWidth), name)
    await page.screenshot({ path: dir + '/' + name + '.png', fullPage: true })
  }
  await page.goto('http://127.0.0.1:' + server.httpServer.address().port + '/')
  await by('.recentList .empty').waitFor()
  for (const width of [1360, 1024, 820, 650, 390, 320]) await shot('start-' + width, width)
  assert.ok(
    !requests.some((r) =>
      /\/assets\/(math-middle|math-high|roadmap|codemirror|workspace)-|\/runner\//.test(r),
    ),
  )
  await click('중등수학 실험실 열기')
  await by('.mathGrades').waitFor()
  await shot('math', 390)
  await click('Full in Love 홈')
  await click('고등수학 실험실 열기')
  await by('.mathLab[data-school="고"] .mathGrades').waitFor()
  await shot('high', 320)
  await click('Full in Love 홈')
  await click('게임 제작 배우기 열기')
  await by('.roadmap').waitFor()
  await page.getByRole('heading', { name: '게임 제작 과정', exact: true }).waitFor()
  await shot('roadmap-mobile', 320)
  await shot('roadmap', 1280)
  await click('기본기 시작')
  const course = await id()
  await click('게임 제작 과정')
  await click('프로젝트')
  await click('최근 실습 이어하기')
  assert.equal(await id(), course)
  await click('게임 제작 과정')
  await click('프로젝트')
  for (const name of ['별을 모으는 산책 열기', '달빛 섬의 보석 열기', '빈 프로젝트']) {
    await click(name)
    await by('.workspace').waitFor()
    await click('프로젝트 목록')
  }
  const chooser = page.waitForEvent('filechooser')
  await click('백업 복원')
  const custom = project('직접 만든 게임을 저장하고 이름을 길게 붙여도 읽기 편해야 합니다', [
    file('main.lua', encode('function love.draw() end')),
  ])
  await (
    await chooser
  ).setFiles({ name: 'sample.zip', mimeType: 'application/zip', buffer: Buffer.from(await backup(custom)) })
  const restored = await id()
  await click('프로젝트 목록')
  await by('.recentOpen').nth(2).waitFor()
  await shot('return', 1280)
  await shot('return-mobile', 360)
  await click('전체 보기 (4)')
  assert.equal(await by('.recentOpen').count(), 4)
  await click('접기')
  assert.equal(await by('.recentOpen').count(), 3)
  await by('.recentOpen').first().click()
  assert.equal(await id(), restored)
  await by('.workspace button.project').click()
  await click('프로젝트 목록')
  await by('.recentDelete').first().click()
  await click('취소')
  await by('.recentDelete').first().click()
  await click('삭제')
  await by('.recentOpen').filter({ hasText: '직접 만든' }).waitFor({ state: 'detached' })
  assert.equal(await by('.recentOpen').count(), 3)
  assert.deepEqual(errors, [])
  console.log('PASS home layouts, course links and resume, templates, restore, recents and deletion')
} finally {
  await browser?.close()
  await server.close()
}
