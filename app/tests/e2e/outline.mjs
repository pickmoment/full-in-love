import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright'
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 1366, height: 850 } })
const root = 'test-output/outline/'
mkdirSync(root, { recursive: true })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.setDefaultTimeout(5500)
const click = (name) => page.getByRole('button', { name, exact: true }).click()
const pane = page.locator('.codeOutline')
const input = page.locator('.cm-content')
const row = (text) => pane.getByText(text, { exact: true })
const search = page.getByLabel('코드 구조 검색')
const press = (key) => page.keyboard.press(key)
const shot = (name) => page.screenshot({ path: root + name + '.png' })
const write = async (text) => {
  await input.focus()
  await press('ControlOrMeta+a')
  await page.keyboard.insertText(text)
}
try {
  const base = process.env.EDITOR_URL || 'http://localhost:4174/'
  await page.goto(base)
  await click('별을 모으는 산책 열기')
  await click('안내 닫기')
  const revision = () => page.locator('.workspace').getAttribute('data-revision')
  const original = await revision()
  await click('코드 구조')
  await row('love.update(dt)').click()
  await page
    .locator('.foot')
    .getByText(/Lua · 173행/)
    .waitFor()
  await pane.locator('[aria-current]').getByText('love.update(dt)').waitFor()
  await page
    .locator('.helpBody code')
    .first()
    .getByText(/love.update/)
    .waitFor()
  await shot('desktop')
  await click('love.update(dt) 접기')
  assert.equal(await row('dx').count(), 0)
  await click('모두 접기')
  await click('모두 펼치기')
  await row('dx').waitFor()
  await click('함수만')
  assert.equal(await row('dx').count(), 0)
  assert.ok((await pane.locator('.outlineJump').count()) > 6)
  await click('전체')
  await search.fill('dx')
  await search.press('Enter')
  await page
    .locator('.foot')
    .getByText(/Lua · 177행/)
    .waitFor()
  assert.equal(await revision(), original)
  await search.fill('화면 그리기')
  await search.press('Enter')
  await page
    .locator('.foot')
    .getByText(/Lua · 228행/)
    .waitFor()
  await click('코드 구조 닫기')
  await page.getByLabel('파일 검색').fill('game/move.lua')
  await page.locator('.file[title="game/move.lua"]').click()
  await input.focus()
  await press('ControlOrMeta+Shift+o')
  await row('game/move.lua').waitFor()
  assert.equal(await row('love.update(dt)').count(), 0)
  await page.locator('.tabs').getByRole('button', { name: 'main.lua', exact: true }).click()
  await row('love.draw()').waitFor()
  const source =
    'local score = 0\nfunction love.update(dt)\n  if score < 100 then\n    local points = 1\n    score = score + points\n  end\nend'
  await write(source)
  await row('points').click()
  await page
    .locator('.foot')
    .getByText(/Lua · 4행 5열/)
    .waitFor()
  await shot('nested')
  await write(source + '\nfunction love.draw()')
  await pane.locator('.outlineWarning').waitFor()
  await row('love.draw').waitFor()
  await pane.locator('.outlineWarning').click()
  await page
    .locator('.foot')
    .getByText(/Lua · 8행/)
    .waitFor()
  await write(source + '\nfunction love.draw() end')
  await row('love.draw()').waitFor()
  assert.equal(await pane.locator('.outlineWarning').count(), 0)
  await click('코드 구조 닫기')
  await page.setViewportSize({ width: 390, height: 844 })
  await click('코드')
  await click('코드 구조')
  await row('points').waitFor()
  await shot('mobile')
  await row('points').click()
  await pane.waitFor({ state: 'hidden' })
  await page
    .locator('.foot')
    .getByText(/Lua · 4행 5열/)
    .waitFor()
  await page.goto(base)
  await click('학습 로드맵')
  await click('기본기 시작')
  await click('코드')
  await click('코드 구조')
  await pane.waitFor()
  await click('수업')
  await page.locator('.course:visible').waitFor()
  assert.deepEqual(errors, [])
  console.log(
    'Outline navigation, folds, filtering, live edits, file switches, recovery and mobile course passed',
  )
} catch (e) {
  console.log(errors, (await pane.allInnerTexts()).join().slice(0, 300))
  await shot('failure')
  throw e
} finally {
  await browser.close()
}
