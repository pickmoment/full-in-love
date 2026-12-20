import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { mkdirSync, readFileSync } from 'node:fs'
import { blank, png, raster } from '../../src/project/png.ts'
import { restore } from '../../src/archive/backup.ts'
import { artEntry, readArt } from '../../src/project/art.ts'

const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 1366, height: 850 } })
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
page.setDefaultTimeout(6000)
const dialog = page.getByRole('dialog')
const click = (name, root = page) => root.getByRole('button', { name, exact: true }).click()
const width = dialog.getByLabel('너비 (px)')
const height = dialog.getByLabel('높이 (px)')
const file = dialog.locator('input[type=file]')
const preview = dialog.getByLabel('변환 결과')
const canvas = page.getByLabel('픽셀 캔버스')
const size = async (w, h) =>
  page.locator('canvas[aria-label="픽셀 캔버스"][width="' + w + '"][height="' + h + '"]').waitFor()
const read = async () => {
  const [download] = await Promise.all([page.waitForEvent('download'), click('PNG 저장')])
  return raster(readFileSync(await download.path()))
}
const photo = async (type = 'jpeg', w = 240, h = 120) => ({
  name: 'cloud.sun.' + type,
  mimeType: 'image/' + type,
  buffer: Buffer.from(
    await page.evaluate(
      ([type, w, h]) => {
        const c = document.createElement('canvas')
        c.width = w
        c.height = h
        const ctx = c.getContext('2d')
        const sky = ctx.createLinearGradient(0, 0, 0, h)
        sky.addColorStop(0, '#244481')
        sky.addColorStop(1, '#ffd190')
        ctx.fillStyle = sky
        ctx.fillRect(0, 0, w, h)
        ctx.fillStyle = '#ffdb88'
        ctx.beginPath()
        ctx.arc(w * 0.64, h * 0.5, h * 0.34, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = '#40295c'
        ctx.beginPath()
        for (let x = 0; x < w; x++)
          ctx.lineTo(x, h * (0.69 + 0.1 * Math.sin((16 * x) / w) + 0.04 * Math.sin((40 * x) / w)))
        ctx.lineTo(w, h)
        ctx.lineTo(0, h)
        ctx.fill()
        return c.toDataURL('image/' + type).split(',')[1]
      },
      [type, w, h],
    ),
    'base64',
  ),
})
mkdirSync('test-output/assets', { recursive: true })
const screen = (name) => page.screenshot({ path: 'test-output/assets/' + name + '.png' })
try {
  await page.goto(process.env.EDITOR_URL || 'http://localhost:4174/')
  await click('빈 프로젝트')
  await click('에셋')
  await click('+ 픽셀')
  await file.setInputFiles(await photo())
  await preview.waitFor()
  assert.equal(await width.inputValue(), '64')
  assert.equal(await height.inputValue(), '32')
  await click('32px')
  await dialog.getByLabel('색상 수').selectOption('4')
  await screen('pixelize')
  await click('픽셀 만들기', dialog)
  await size(32, 16)
  const initial = await read()
  assert.ok(initial.data.every((v) => v % 85 === 0))
  await canvas.click({ position: { x: 2, y: 2 } })
  assert.notDeepEqual((await read()).data, initial.data)
  await click('실행 취소')
  await click('크기 조절')
  await height.fill('24')
  assert.equal(await width.inputValue(), '48')
  await dialog.getByLabel('비율 고정').uncheck()
  await height.fill('40')
  await click('크기 적용')
  await size(48, 40)
  const padded = await read()
  assert.equal(padded.data[3], 0)
  assert.equal(padded.data[48 * 8 * 4 + 3], 255)
  await click('실행 취소')
  assert.deepEqual(await read(), initial)
  await click('다시 적용')
  assert.deepEqual(await read(), padded)
  await click('이미지 픽셀화')
  await file.setInputFiles(await photo('webp', 80, 80))
  await preview.waitFor()
  await click('그림 교체')
  await size(48, 40)
  assert.equal((await read()).data[4 * 4 + 3], 255)
  await click('실행 취소')
  assert.deepEqual(await read(), padded)
  console.log('PASS JPEG → editable pixels, color reduction, centered padding, WebP replacement, undo/redo')
  await click('+ 애니메이션')
  const image = blank(37, 13)
  image.data.set([5, 80, 200, 96])
  await file.setInputFiles({ name: 'dot.png', mimeType: 'image/png', buffer: Buffer.from(png(image)) })
  await preview.waitFor()
  await click('애니메이션 만들기', dialog)
  assert.deepEqual(await read(), image)
  await click('이미지로 추가')
  await file.setInputFiles(await photo())
  await preview.waitFor()
  assert.equal(await width.inputValue(), '37')
  await click('프레임 추가', dialog)
  const second = await read()
  assert.equal(second.data[3], 0)
  assert.equal(second.data[4 * 7 + 3], 255)
  await click('크기 조절')
  await width.fill('4097')
  await dialog.getByRole('alert').waitFor()
  assert.ok(await dialog.locator('.primary').isDisabled())
  await width.fill('74')
  assert.equal(await height.inputValue(), '26')
  await page.setViewportSize({ width: 375, height: 760 })
  assert.ok(await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth))
  await screen('resize-mobile')
  await page.setViewportSize({ width: 1366, height: 850 })
  await click('크기 적용')
  await size(74, 26)
  await click('프레임 1')
  assert.deepEqual([...(await read()).data.slice(0, 4)], [5, 80, 200, 96])
  await click('실행 취소')
  await size(37, 13)
  assert.deepEqual(await read(), second)
  await click('다시 적용')
  await size(74, 26)
  await click('이미지 픽셀화')
  await dialog.getByLabel('가져올 위치').selectOption('replace')
  await file.setInputFiles(await photo('webp', 3000, 1800))
  await preview.waitFor()
  await click('그림 교체')
  assert.equal(await page.locator('.timeline button').count(), 2)
  await click('실행 취소')
  await click('내보내기')
  const [backup] = await Promise.all([
    page.waitForEvent('download'),
    dialog.getByRole('button', { name: /^편집용 백업 ZIP/ }).click(),
  ])
  const p = await restore(readFileSync(await backup.path()))
  const group = p.assets.find((a) => a.outputPaths[0] === 'assets/dot.png')
  const doc = readArt(p, artEntry(p, group))
  assert.deepEqual(
    doc.frames.map((f) => raster(f.bytes).width),
    [74, 74],
  )
  assert.equal(raster(p.files.find((f) => f.path === doc.path).data).width, 148)
  assert.deepEqual(errors, [])
  console.log(
    'PASS animation PNG fidelity, insert/replace, limits, all-frame resize, backup sheet and mobile width',
  )
} catch (e) {
  await screen('image-failure')
  console.log(errors, await dialog.allTextContents())
  throw e
} finally {
  await browser.close()
}
