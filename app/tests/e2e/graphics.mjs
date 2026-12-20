import { chromium } from 'playwright'
import { mkdirSync, readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { restore } from '../../src/archive/backup.ts'
import { artEntry, readArt } from '../../src/project/art.ts'
import { decode } from '../../src/project/model.ts'

async function checkDropdown(field) {
  await field.hover()
  const colors = await field.evaluate((select) =>
    [select, ...select.querySelectorAll('option, optgroup')].map((item) => {
      const { color, backgroundColor } = getComputedStyle(item)
      return [color, backgroundColor]
    }),
  )
  const luminance = (rgb) => {
    assert.match(rgb, /^rgb\(/, 'Native menus need opaque colors')
    const [r, g, b] = rgb.match(/\d+/g).map((n) => {
      const v = Number(n) / 255
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  for (const pair of colors) {
    const [low, high] = pair.map(luminance).sort((a, b) => a - b)
    assert.ok((high + 0.05) / (low + 0.05) >= 4.5, 'Low dropdown contrast: ' + pair)
  }
}

const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 970 } })
  page.setDefaultTimeout(8000)
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  const dialog = page.getByRole('dialog')
  const studio = page.locator('.studio')
  const click = (name, scope = page) => scope.getByRole('button', { name, exact: true }).click()
  const field = (name, scope = page) => scope.getByLabel(name, { exact: true })
  const shot = (name) => page.screenshot({ path: 'test-output/assets/' + name + '.png' })
  mkdirSync('test-output/assets', { recursive: true })
  await page.goto(process.env.EDITOR_URL || 'http://localhost:4174/')
  await click('빈 프로젝트')
  await checkDropdown(field('출력 크기'))
  await checkDropdown(field('화면 맞춤'))
  await click('에셋')
  await click('새 에셋 만들기')
  await click('배경', dialog)
  await dialog.getByRole('img', { name: '배경 생성 미리보기' }).waitFor()
  await checkDropdown(field('프리셋', dialog))
  await checkDropdown(field('색감', dialog))
  await field('색감', dialog).selectOption('2')
  await field('형태', dialog).selectOption('1')
  await click('다음 시드', dialog)
  await shot('graphics-design')
  await click('픽셀 만들기', dialog)
  const canvas = field('픽셀 캔버스', studio)
  await canvas.waitFor()
  assert.equal(await canvas.getAttribute('width'), '1280')
  await page.waitForFunction(() => document.querySelector('.pixels')?.clientWidth < 1280)
  const zoom = field('확대율', studio)
  await checkDropdown(zoom)
  assert.equal(await zoom.inputValue(), '0')
  await shot('graphics-fit')
  const fitWidth = (await canvas.boundingBox()).width
  const pixelCanvas = await canvas.elementHandle()
  await click('편집기 최대화')
  await page.waitForFunction((w) => document.querySelector('.pixels').clientWidth > w, fitWidth)
  assert.deepEqual(await studio.boundingBox(), { x: 0, y: 0, ...page.viewportSize() })
  await shot('graphics-maximized')
  await click('편집기 복원')
  await page.waitForFunction((w) => Math.abs(document.querySelector('.pixels').clientWidth - w) < 1, fitWidth)
  assert.ok(await pixelCanvas.evaluate((el) => el.isConnected))
  await zoom.selectOption('1')
  await click('화면 이동', studio)
  const paper = studio.locator('.paper')
  const box = await paper.boundingBox()
  await page.mouse.move(box.x + 200, box.y + 200)
  await page.mouse.down()
  await page.mouse.move(box.x + 100, box.y + 120, { steps: 4 })
  await page.mouse.up()
  assert.ok(await paper.evaluate((el) => el.scrollLeft > 90 && el.scrollTop > 70))
  await click('미니맵', studio)
  await studio.getByRole('button', { name: '전체 그림에서 이동' }).click({ position: { x: 143, y: 76 } })
  assert.ok(await paper.evaluate((el) => el.scrollLeft > 300 && el.scrollTop > 150))
  await shot('graphics-overview')
  await click('미니맵', studio)
  await zoom.selectOption('0.25')
  assert.equal((await canvas.boundingBox()).width, 320)
  await click('사각형', studio)
  await checkDropdown(field('도형 모드', studio))
  await click('연필', studio)
  const brush = field('브러시 크기', studio)
  await checkDropdown(brush)
  await brush.selectOption('4')
  assert.equal(await brush.inputValue(), '4')
  await brush.selectOption('1')
  await canvas.click({ position: { x: 2, y: 2 } })
  await click('생성 설정으로 새 그림')
  assert.equal(await field('색감', dialog).inputValue(), '2')
  assert.equal(await field('형태', dialog).inputValue(), '1')
  assert.equal(await field('출력 경로', dialog).inputValue(), 'assets/background_2.png')
  await field('프리셋', dialog).selectOption('draw-character')
  await field('장비', dialog).selectOption('0')
  await shot('graphics-character')
  await field('프리셋', dialog).selectOption('draw-tileset')
  assert.equal(await field('출력 경로', dialog).inputValue(), 'assets/tileset.png')
  await shot('graphics-tiles')
  await click('픽셀 만들기', dialog)
  await click('+ 애니메이션')
  await click('애니메이션 만들기', dialog)
  await click('기준점 · 판정 영역')
  const checkerSize = () =>
    studio.locator('.pixels').evaluate((el) => parseFloat(getComputedStyle(el).backgroundSize) / 2)
  for (const scale of [8, 12, 16, 24, 32]) {
    await zoom.selectOption(String(scale))
    const size = await checkerSize()
    assert.ok(size > 0 && size % scale === 0, 'Transparent squares align to whole canvas pixels')
  }
  await zoom.selectOption('4')
  assert.equal(await checkerSize(), 20)
  await click('편집기 최대화')
  assert.equal(await zoom.inputValue(), '4')
  await click('편집기 복원')
  await click('기준점 찍기')
  await canvas.click({ position: { x: 22, y: 34 } })
  assert.equal(await field('기준점 X').inputValue(), '5')
  assert.equal(await field('기준점 Y').inputValue(), '8')
  await click('판정 영역 그리기')
  const rect = await canvas.boundingBox()
  await page.mouse.move(rect.x + 14, rect.y + 22)
  await page.mouse.down()
  await page.mouse.move(rect.x + 42, rect.y + 66, { steps: 4 })
  await page.mouse.up()
  assert.equal(await field('영역 W').inputValue(), '8')
  assert.equal(await field('영역 H').inputValue(), '12')
  await shot('graphics-frame')
  await click('복제', studio)
  assert.equal(await field('영역 W').inputValue(), '8')
  await click('영역 지우기')
  await click('실행 취소', studio)
  assert.equal(await field('영역 W').inputValue(), '8')
  await click('내보내기')
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    dialog.getByRole('button', { name: /^편집용 백업 ZIP/ }).click(),
  ])
  const restored = await restore(readFileSync(await download.path()))
  const doc = (path) =>
    readArt(
      restored,
      artEntry(
        restored,
        restored.assets.find((a) => a.outputPaths[0] === path),
      ),
    )
  assert.equal(doc('assets/background.png').design.seed, 18)
  assert.equal(doc('assets/tileset.png').design.purpose, 'tileset')
  assert.deepEqual(doc('assets/walk.png').frames[1].hitbox, { x: 3, y: 5, w: 8, h: 12 })
  const lua = decode(restored.files.find((f) => f.path === 'assets/walk_frames.lua').data)
  assert.equal(lua.match(/hitbox =/g)?.length, 2)
  assert.deepEqual(errors, [])
  console.log('PASS generated artwork, source settings, fit, pan, hitbox drawing and backup')
} finally {
  await browser.close()
}
