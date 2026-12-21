import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright'
import { backup } from '../../src/archive/backup.ts'
import { flight } from '../../src/course/foundation.ts'
import { encode, file, project } from '../../src/project/model.ts'

const url = process.env.EDITOR_URL || 'http://localhost:4174/'
const dir = 'test-output/library'
mkdirSync(dir, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
page.setDefaultTimeout(9000)
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
const by = (s) => page.locator(s)
const button = (name) => page.getByRole('button', { name, exact: true })
const click = (name) => button(name).click()
const shot = (name) => page.screenshot({ path: dir + '/' + name + '.png' })
const id = () => by('.workspace').getAttribute('data-project')
const code = () => by('.cm-content').evaluate((el) => el.cmTile.root.view.state.doc.toString())
try {
  await page.goto(url)
  await click('게임 제작 과정')
  await click('기본기 시작')
  const first = await id()
  await click('게임 제작 과정')
  await by('.ongoingCourses .learningOpen').waitFor()
  assert.equal(await button('프로젝트로 등록').count(), 0)
  await click('전체 과정')
  await click('새 실습')
  const second = await id()
  assert.notEqual(second, first)
  await click('게임 제작 과정')
  await by('.learningOpen').nth(1).waitFor()
  await shot('ongoing')
  await by('.learningOpen').nth(1).click()
  assert.equal(await id(), first)
  await click('게임 제작 과정')
  await click('프로젝트')
  await by('.recentList .empty').waitFor()
  assert.equal(await by('[data-course]').count(), 0)

  const source = 'function love.draw() love.graphics.print("hello") end'
  const result = {
    ...project('내 우주선', [file('main.lua', encode(source))]),
    foundationVersion: 2,
    basicsCourse: flight.length,
    practiceNotes: { step3: 'return 80' },
  }
  await by('input[type=file]').setInputFiles({
    name: 'result.backup.zip',
    mimeType: 'application/zip',
    buffer: Buffer.from(await backup(result)),
  })
  const original = await id()
  await click('게임 제작 과정')
  await by('.finishedGames .learningOpen').waitFor()
  await click('프로젝트')
  await by('.recentList .empty').waitFor()
  await click('게임 제작 과정')
  await click('완성작')
  await click('프로젝트로 등록')
  await click('취소')
  await page.setViewportSize({ width: 390, height: 844 })
  await shot('gallery-mobile')
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await click('프로젝트로 등록')
  await page.getByLabel('프로젝트 이름').fill('새 우주선')
  await shot('register-mobile')
  await click('등록하고 열기')
  await by('.project').filter({ hasText: '새 우주선' }).waitFor()
  const copy = await id()
  assert.notEqual(copy, original)
  assert.equal(await by('.course').count(), 0)
  assert.equal(await code(), source)
  await page.setViewportSize({ width: 1280, height: 800 })
  await click('내보내기')
  const download = page.waitForEvent('download')
  await by('dialog .choice').filter({ hasText: '편집용 백업 ZIP' }).click()
  const fresh = await browser.newPage()
  await fresh.goto(url)
  await fresh.locator('input[type=file]').setInputFiles(await (await download).path())
  await fresh.locator('.project').filter({ hasText: '새 우주선' }).waitFor()
  assert.equal(await fresh.locator('.course').count(), 0)
  await fresh.getByRole('button', { name: '프로젝트 목록' }).click()
  await fresh.locator('.recentOpen').filter({ hasText: '새 우주선' }).waitFor()
  await fresh.close()
  await by('#run').click()
  await by('.workspace[data-state=Running]').waitFor()
  await click('정지')
  await by('.cm-content').focus()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.insertText('-- changed')
  await click('프로젝트 목록')
  await by('.recentOpen').filter({ hasText: '새 우주선' }).waitFor()
  assert.equal(await by('.recentOpen').count(), 1)
  await shot('projects')
  await click('게임 제작 과정')
  await click('완성작')
  await shot('gallery')
  await by('.learningOpen').click()
  assert.equal(await id(), original)
  assert.equal(await code(), source)
  await by('.cm-content').focus()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.insertText('-- latest edit')
  await click('수업으로 돌아가기')
  await click('프로젝트로 등록')
  await click('등록하고 열기')
  await button('프로젝트 목록').waitFor()
  assert.notEqual(await id(), copy)
  assert.equal(await code(), '-- latest edit')
  await click('프로젝트 목록')
  await click('게임 제작 과정')
  await click('완성작')
  await click('내 우주선 삭제')
  await click('삭제')
  await by('.finishedGames .empty').waitFor()
  await click('프로젝트')
  await by('.recentOpen').nth(1).waitFor()
  await by('.recentOpen').filter({ hasText: '새 우주선' }).click()
  assert.equal(await id(), copy)
  assert.equal(await code(), '-- changed')
  assert.deepEqual(errors, [])
} catch (e) {
  console.log(errors, (await by('body').innerText()).slice(0, 650))
  await shot('failure')
  throw e
} finally {
  await browser.close()
}
