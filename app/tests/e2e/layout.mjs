import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const browser = await chromium.launch({ channel: 'chrome' })
try {
  const desktop = { width: 1280, height: 800 }
  const page = await browser.newPage({ viewport: desktop, hasTouch: true })
  page.setDefaultTimeout(8000)
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  const by = (selector) => page.locator(selector)
  const button = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => button(name).click()
  const box = (selector) => by(selector).boundingBox()
  const dimensions = async () => [
    (await box('.tree'))?.width,
    (await box('.side'))?.width,
    (await box('.console'))?.height,
    (await box('.game'))?.height,
  ]
  const view = async (name) => {
    await click('보기')
    await click(name)
  }
  await page.goto(process.env.EDITOR_URL || 'http://localhost:4174/')
  await click('별을 모으는 산책 열기')
  await click('안내 닫기')
  assert.equal(await button('수업으로 돌아가기').count(), 0)
  await by('.divider-left').waitFor()
  // The active line sits above CodeMirror's selection layer, including the last line of a range.
  const background = (selector) =>
    by(selector)
      .first()
      .evaluate((el) => getComputedStyle(el).backgroundColor)
  await by('.cm-content').focus()
  await page.keyboard.press('Shift+ArrowRight')
  await by('.cm-selectionBackground').first().waitFor()
  assert.equal(await background('.cm-activeLine'), 'rgba(0, 0, 0, 0)')
  assert.equal(await background('.cm-selectionBackground'), 'rgb(66, 97, 162)')
  await page.keyboard.press('Shift+ArrowUp')
  await by('.cm-selectionBackground').nth(1).waitFor()
  assert.equal(await background('.cm-activeLine'), 'rgba(0, 0, 0, 0)')
  await by('#run').focus()
  await by('.cm-editor.cm-focused').waitFor({ state: 'detached' })
  assert.equal(await background('.cm-selectionBackground'), 'rgb(70, 71, 104)')
  await by('.cm-content').press('ArrowLeft')
  await by('.cm-selectionBackground').first().waitFor({ state: 'detached' })
  assert.notEqual(await background('.cm-activeLine'), 'rgba(0, 0, 0, 0)')
  const initial = await dimensions()
  for (const [size, key] of [
    ['left', 'ArrowRight'],
    ['right', 'ArrowLeft'],
    ['bottom', 'ArrowUp'],
    ['top', 'ArrowDown'],
  ])
    await by('.divider-' + size).press(key)
  // Before an explicit height is chosen, preview height follows its width.
  const adjusted = await dimensions()
  assert.deepEqual(
    adjusted.slice(0, 3),
    initial.slice(0, 3).map((n) => n + 10),
  )
  assert.ok(adjusted[3] >= initial[3] + 10)
  const { x, y, width, height } = await box('.divider-left')
  await page.mouse.move(x + width / 2, y + height / 2)
  await page.mouse.down()
  await page.mouse.move(x + width / 2 + 50, y + height / 2, { steps: 5 })
  await page.mouse.up()
  const cdp = await page.context().newCDPSession(page)
  const line = await box('.divider-bottom')
  for (const [type, delta] of [
    ['touchStart', 0],
    ['touchMove', -25],
    ['touchEnd', null],
  ]) {
    await cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: delta === null ? [] : [{ x: line.x + 30, y: line.y + 3 + delta }],
    })
  }
  const changed = await dimensions()
  assert.equal(changed[2], adjusted[2] + 25)
  assert.equal(changed[0], adjusted[0] + 50)
  await view('에셋 집중')
  assert.equal((await box('.editing')).width, desktop.width)
  await view('에셋 집중 해제')
  assert.deepEqual(await dimensions(), changed)
  await by('#run').click()
  await by('[data-state="Running"]').waitFor({ timeout: 30000 })
  const canvas = await by('.screen canvas').elementHandle()
  await page.keyboard.down('ArrowRight')
  await click('게임 닫기')
  await page.keyboard.up('ArrowRight')
  assert.equal(await box('.game'), null)
  assert.equal((await box('.help')).height, (await box('.grid')).height)
  assert.equal(await by('#stop').isEnabled(), true)
  assert.equal(await by('.input').innerText(), '편집 중')
  await click('보기')
  await page.getByRole('checkbox', { name: '게임 미리보기' }).check()
  await page.keyboard.press('Escape')
  await view('게임 집중')
  assert.equal((await box('.game')).width, desktop.width)
  assert.equal(await box('.editing'), null)
  await view('게임 집중 해제')
  assert.equal(await canvas.evaluate((el) => el === document.querySelector('.screen canvas')), true)
  assert.equal(await by('.workspace').getAttribute('data-state'), 'Running')
  await by('#stop').click()
  await click('탐색기 닫기')
  await click('콘솔 닫기')
  await click('도움말 닫기')
  await click('게임 닫기')
  assert.equal((await box('.editing')).width, desktop.width)
  const project = await by('.workspace').getAttribute('data-project')
  await page.reload()
  await click('빈 프로젝트')
  await click('안내 닫기')
  assert.deepEqual(await dimensions(), initial)
  await view('게임 집중')
  await by('#run').click()
  await page.getByText('현재 800×600 Fit', { exact: true }).waitFor()
  const display = await box('.game .display')
  const frame = await box('.screen')
  assert.deepEqual(await box('.screen canvas'), frame)
  assert.ok(Math.abs(frame.width - (frame.height * 4) / 3) < 0.1)
  const gutter = (display.width - frame.width) / 2
  assert.ok(gutter > 0 && Math.abs(frame.x - display.x - gutter) < 0.1)
  await page.mouse.click(frame.x + frame.width / 2, frame.y + frame.height / 2)
  assert.equal(await by('.screen').evaluate((node) => node.matches(':focus')), true)
  await page.mouse.click(display.x + gutter / 2, frame.y + frame.height / 2)
  assert.equal(await by('.screen').evaluate((node) => node.matches(':focus')), false)
  await by('#stop').click()
  await by('[data-state="Idle"]').waitFor()
  await page.reload()
  await page.locator('.recentOpen').filter({ hasText: '산책' }).click()
  assert.equal(await by('.workspace').getAttribute('data-project'), project)
  assert.deepEqual(await dimensions(), [undefined, undefined, undefined, undefined])
  await click('보기')
  for (const name of ['파일·에셋 탐색기', '게임 미리보기', 'API 도움말', '콘솔'])
    await page.getByRole('checkbox', { name, exact: true }).check()
  await page.keyboard.press('Escape')
  assert.deepEqual(await dimensions(), changed)
  await page.setViewportSize({ width: 980, height: 800 })
  await by('.tree').waitFor({ state: 'hidden' })
  await click('파일')
  await by('.tree').waitFor()
  await click('탐색기 닫기')
  await page.setViewportSize({ width: 390, height: 844 })
  await click('코드')
  await by('.side').waitFor({ state: 'hidden' })
  await click('게임')
  await by('.game').waitFor()
  assert.equal((await box('.game')).width, 390)
  assert.ok(Math.abs((await box('#run')).y - (await box('#stop')).y) < 3)
  await click('도움말')
  await by('.help').waitFor()
  assert.equal(await box('.game'), null)
  await page.setViewportSize(desktop)
  await by('.tree').waitFor()
  assert.deepEqual(await dimensions(), changed)
  await view('기본 배치로 복원')
  assert.deepEqual(await dimensions(), initial)
  const restored = await dimensions()
  await click('콘솔 닫기')
  await by('.cm-content').focus()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.insertText('-- probe\nerror("LAYOUT_PROBE")\n')
  await by('#run').click()
  await by('.viewButton .error').waitFor()
  assert.equal(await by('.viewButton .error').innerText(), '1')
  await click('보기')
  await page.getByRole('checkbox', { name: /콘솔/ }).check()
  await page.keyboard.press('Escape')
  await by('.rows')
    .getByText(/해당 줄 열기/)
    .click()
  await by('.foot').getByText(/2행/).waitFor()
  assert.deepEqual(errors, [])
  console.log({ initial, changed, restored })
} finally {
  await browser.close()
}
