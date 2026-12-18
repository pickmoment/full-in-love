import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const p = await browser.newPage({ hasTouch: true, deviceScaleFactor: 2 })
  p.setDefaultTimeout(6000)
  p.on('pageerror', console.error)
  await p.goto('http://localhost:4174/')
  await p.getByText('빈 프로젝트', { exact: true }).click()
  await p.locator('.cm-content').focus()
  await p.keyboard.press('ControlOrMeta+a')
  await p.keyboard.insertText(`
function love.load(a)
 print("args "..table.concat(a,","))
 love.window.setMode(tonumber(a[1]),tonumber(a[2]))
 local w,h=love.graphics.getDimensions()
 print("size "..w.."x"..h.." texture "..love.graphics.getSystemLimits().texturesize)
end
function love.mousepressed(x,y,b,t) print("mouse_down",x,y,t) end
function love.mousereleased(x,y,b,t) print("mouse_up",x,y,t) end
function love.touchpressed(id,x,y) print("touch_down",x,y) end
function love.touchreleased(id,x,y) print("touch_up",x,y) end
`)
  for (const size of ['1024×768', '1280×720', '3440×1440', '360×800']) {
    await p.getByLabel('출력 크기').selectOption(size)
    await p.locator('#run').click()
    const log = p.locator('.rows')
    await p
      .locator('[data-state=Running]')
      .waitFor({ timeout: 4500 })
      .catch(() => {})
    await p.locator('.screen').click()
    await p.locator('.screen').tap()
    await log.getByText(/touch_up/).waitFor()
    const text = await log.innerText()
    console.log(size, text)
    for (const event of ['mouse_down', 'mouse_up', 'touch_down', 'touch_up'])
      assert.match(text, new RegExp(event))
    assert.match(text, new RegExp('size ' + size.replace('×', 'x')))
    await p.locator('#stop').click()
    await p.locator('[data-state=Idle]').waitFor()
  }
} finally {
  await browser.close()
}
