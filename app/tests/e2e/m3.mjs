import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { unzipSync } from 'fflate'
import { blank, png, raster } from '../../src/project/png.ts'
import { viewport, sizes } from '../../src/runtime/viewport.ts'

const dir = (process.env.M3_RESULTS ?? 'test-output/m3') + '/'
mkdirSync(dir, { recursive: true })
const save = (name, bytes) => writeFileSync(dir + name, bytes)
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex')
const hashes = (files) => Object.fromEntries(Object.entries(files).map(([k, v]) => [k, sha(v)]))
const browser = await chromium.launch({ channel: 'chrome' })
const p = await browser.newPage({
  viewport: { width: 1420, height: 960 },
  hasTouch: true,
  permissions: ['clipboard-read', 'clipboard-write'],
})
const report = { version: browser.version(), runs: [], errors: [] }
const url = process.env.EDITOR_URL || 'http://localhost:4174/'
p.setDefaultTimeout(6000)
p.on('pageerror', (e) => {
  report.errors.push(String(e))
  console.log(String(e))
})
await p.addInitScript(() => {
  window.Worker = class extends Worker {
    postMessage(c, ...args) {
      if (c.type === 'Start') window.started = { files: c.files, runId: c.runId, revision: c.revision }
      super.postMessage(c, ...args)
    }
  }
})
const button = (name) => p.getByRole('button', { name, exact: true })
const click = (name) => button(name).click()
const input = (name) => p.getByLabel(name, { exact: true })
const state = async (name) => p.locator('[data-state=' + name + ']').waitFor()
const screen = (name) => p.screenshot({ path: dir + name + '.png' })
const code = () => p.locator('.cm-content').evaluate((n) => n.cmTile.root.view.state.doc.toString())
const logs = () => p.locator('.rows').innerText()
const rev = () => p.locator('.workspace').getAttribute('data-revision').then(Number)
async function write(text) {
  await p.locator('.cm-content').focus()
  await p.keyboard.press('ControlOrMeta+a')
  await p.keyboard.insertText(text)
}
async function set(label, n) {
  await input(label).fill(String(n))
  await input(label).press('Enter')
}
async function run() {
  await p.locator('#run').click()
  await state('Running')
  const runner = p.frames().find((f) => f.url() === new URL('runner/', url).href)
  const start = await runner.evaluate(async () => {
    const { files, ...id } = window.started
    const hashes = {}
    for (const [k, b] of Object.entries(files))
      hashes[k] = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', b)), (v) =>
        v.toString(16).padStart(2, '0'),
      ).join('')
    return { ...id, hashes }
  })
  report.runs.push(start)
  return start
}
async function stop() {
  await p.locator('#stop').click()
  await state('Idle')
}
async function download(label) {
  await click('내보내기')
  const [dl] = await Promise.all([
    p.waitForEvent('download'),
    p
      .locator('dialog .choice')
      .filter({ hasText: new RegExp('^' + label) })
      .click(),
  ])
  return readFileSync(await dl.path())
}
try {
  await p.goto(url)
  await click('별을 모으는 산책 열기')
  await state('Idle')
  const original = await code()
  await run()
  const gameCanvas = p.locator('.screen canvas')
  assert.equal(await gameCanvas.evaluate((canvas) => getComputedStyle(canvas).imageRendering), 'auto')
  await p.setViewportSize({ width: 2300, height: 1280 })
  await p.locator('.screen canvas.pixel-preview').waitFor()
  assert.equal(await gameCanvas.evaluate((canvas) => getComputedStyle(canvas).imageRendering), 'pixelated')
  await p.setViewportSize({ width: 1420, height: 960 })
  await p.locator('.screen canvas:not(.pixel-preview)').waitFor()
  await screen('walk')
  const initialScreen = await p.locator('.screen').boundingBox()
  await p.mouse.move(initialScreen.x + 120, initialScreen.y + 130)
  await p.mouse.down()
  await p.evaluate(() => window.dispatchEvent(new Event('blur')))
  await p.mouse.up()
  await p.waitForTimeout(200)
  await p.locator('.screen').focus()
  await p.keyboard.down('ArrowRight')
  await p
    .locator('.rows')
    .getByText(/별\s+3/)
    .waitFor()
  await p.waitForTimeout(1300)
  await p.keyboard.up('ArrowRight')
  await p.keyboard.press('Enter')
  await p.locator('.rows').getByText('숲으로 가자!').waitFor()
  await p.keyboard.press('Enter')
  await p.locator('.rows').getByText('forest', { exact: true }).waitFor()
  await stop()
  console.log('PASS 별 수집 · 초원 → 숲')
  await click('에셋')
  await p.locator('.assetLink').first().click()
  const canvas = input('픽셀 캔버스')
  await canvas.waitFor()
  await click('프레임 2')
  await click('복제')
  await click('앞으로')
  await set('FPS', 4)
  await input('이전 그림 겹치기').check()
  const r = await rev()
  const b = await canvas.boundingBox()
  await p.mouse.move(b.x + 4, b.y + 4)
  await p.mouse.down()
  await p.mouse.move(b.x + 140, b.y + 140)
  await p.keyboard.press('Escape')
  await p.mouse.up()
  assert.equal(await rev(), r)
  await canvas.press('ArrowLeft')
  assert.equal(await button('프레임 1').getAttribute('aria-pressed'), 'true')
  await canvas.press('ArrowRight')
  assert.equal(await button('프레임 2').getAttribute('aria-pressed'), 'true')
  await canvas.press('L')
  assert.equal(await button('직선').getAttribute('aria-pressed'), 'true')
  await p.mouse.move(b.x + 4, b.y + 4)
  await p.mouse.down()
  await p.mouse.move(b.x + 60, b.y + 4)
  await p.mouse.up()
  assert.equal(await rev(), r + 1)
  await click('실행 취소')
  await click('다시 적용')
  await click('재생')
  await p.waitForTimeout(270)
  await click('멈춤')
  await screen('art')
  await click('Lua로 사용')
  assert.match(await p.locator('dialog').innerText(), /walkSprite/)
  await click('닫기')
  await p.locator('.assetNav').getByText('장면 배치').click()
  const stage = await input('장면 캔버스').boundingBox()
  const origin = await rev()
  await p.mouse.move(stage.x + (stage.width * 100) / 640, stage.y + (stage.height * 205) / 360)
  await p.mouse.down()
  await p.mouse.move(stage.x + (stage.width * 180) / 640, stage.y + (stage.height * 190) / 360)
  await p.mouse.up()
  assert.equal(await rev(), origin + 1)
  assert.ok(Math.abs(Number(await input('X').inputValue()) - 180) <= 1)
  await click('실행 취소')
  assert.equal(await input('X').inputValue(), '100')
  await set('X', 320)
  await set('Y', 180)
  await set('에셋 배율', 2)
  await click('좌표 복사')
  const coords = await p.evaluate(() => navigator.clipboard.readText())
  assert.equal(coords, '320, 180')
  await screen('scene')
  await click('main.lua')
  await write(original.replace('100, 220', coords))
  await p.locator('.assetLink').first().click()
  assert.equal(await input('FPS').inputValue(), '4')
  assert.equal(await button('실행 취소').isEnabled(), true)
  await p.setViewportSize({ width: 390, height: 850 })
  await screen('narrow')
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await p.setViewportSize({ width: 1420, height: 960 })
  const started = await run()
  const archive = await download('편집용 백업 ZIP')
  save('walk.backup.zip', archive)
  for (const [format, label] of [
    ['zip', '프로젝트 ZIP'],
    ['love', '실행용'],
  ]) {
    const bytes = await download(label)
    const files = unzipSync(bytes)
    assert.deepEqual(hashes(files), started.hashes)
    assert.ok(!Object.keys(files).some((k) => k.startsWith('.fullinlove')))
    const sheet = raster(files['assets/hero_walk.png'])
    assert.equal(sheet.width, 160)
    assert.deepEqual([...sheet.data.slice(128, 132)], [255, 112, 153, 255])
    assert.match(Buffer.from(files['assets/hero_walk_frames.lua']).toString(), /fps = 4/)
    save('walk.' + format, bytes)
  }
  await stop()
  console.log('PASS 프레임 · 장면 · 웹/ZIP/love SHA-256')
  await click('main.lua')
  const probe = `
local update = love.update
function love.update(dt)
  if not initialized then
    assert(font:hasGlyphs("안녕하세요! 한글을 써 보세요. 값, 똠, 쀍"))
    initialized = true
    player.x, player.y, count = 532, 220, 3
  end
  update(dt)
end
local oldpointer=pointer
pointer=function(down,x,y)
  print("probe",down,x,y)
  oldpointer(down,x,y)
end
`
  await write(original + probe)
  for (const size of sizes.slice(1))
    for (const integer of [false, true]) {
      const [width, height] = size.split('×').map(Number)
      await input('출력 크기').selectOption(size)
      await input('화면 맞춤').selectOption(String(+integer))
      const start = await run()
      const rect = await p.locator('.screen canvas').boundingBox()
      const css = Math.min(rect.width / width, rect.height / height)
      const view = viewport({ width, height, integer })
      function location(x, y) {
        return [
          rect.x + rect.width / 2 + (x - 320) * view.scale * css,
          rect.y + rect.height / 2 + (y - 180) * view.scale * css,
        ]
      }
      assert.match(await logs(), new RegExp('출력\\s+' + width + '\\s+' + height))
      if (view.left || view.top) {
        await p.mouse.click(...location(view.left ? -12 : 228, view.top ? -15 : 300))
      }
      await p.mouse.move(...location(228, 300))
      await p.mouse.down()
      await p.mouse.move(...location(410, 300))
      await p.mouse.up()
      await p.mouse.move(...location(228, 300))
      await p.mouse.down()
      await p.evaluate(() => window.dispatchEvent(new Event('blur')))
      await p.mouse.up()
      await p.waitForTimeout(70)
      assert.doesNotMatch(await logs(), /숲으로 가자!|초원에 남자/)
      const go = location(228, 300),
        close = location(320, 300)
      if (integer) await p.touchscreen.tap(...go)
      else await p.mouse.click(...go)
      await p.locator('.rows').getByText('숲으로 가자!').waitFor()
      assert.doesNotMatch(await logs(), /forest/)
      if (integer) await p.mouse.click(...close)
      else await p.touchscreen.tap(...close)
      await p.locator('.rows').getByText('forest', { exact: true }).waitFor()
      const log = await logs()
      assert.equal(log.match(/forest/g)?.length, 1)
      const expected = [view.left + 228 * view.scale, view.top + 300 * view.scale]
      const [x, y] = log.split('probe\ttrue\t').at(-2).split('\n')[0].split('\t').map(Number)
      assert.ok(Math.abs(expected[0] - x) < 1.01 && Math.abs(expected[1] - y) < 1.01)
      Object.assign(start, {
        size,
        integer,
        css,
        dpr: await p.evaluate(() => devicePixelRatio),
        go,
        expected,
        actual: [x, y],
        log,
      })
      await stop()
      console.log('PASS', size, integer ? 'integer' : 'fit')
    }

  if (!(await button('+ 픽셀').isVisible())) await click('에셋')
  await click('+ 픽셀')
  await p.locator('dialog .primary').click()
  await canvas.waitFor()
  await set('A', 128)
  await canvas.click({ position: { x: 4, y: 4 } })
  const readPng = async () => {
    const [dl] = await Promise.all([p.waitForEvent('download'), click('PNG 저장')])
    return readFileSync(await dl.path())
  }
  const bytes = await readPng()
  assert.deepEqual([...raster(bytes).data.slice(0, 4)], [255, 112, 153, 128])
  await click('지우개')
  await canvas.click({ position: { x: 4, y: 4 } })
  assert.deepEqual([...raster(await readPng()).data.slice(0, 4)], [0, 0, 0, 0])
  await click('실행 취소')
  assert.deepEqual(raster(await readPng()), raster(bytes))
  await click('연필')
  const pixelRect = await canvas.boundingBox()
  await p.mouse.move(pixelRect.x + 4, pixelRect.y + 4)
  await p.mouse.down()
  await p.mouse.move(pixelRect.x + 4, pixelRect.y - 4)
  await p.mouse.move(pixelRect.x + 60, pixelRect.y - 4)
  await p.mouse.move(pixelRect.x + 60, pixelRect.y + 4)
  await p.mouse.up()
  const sampled = raster(await readPng()).data
  assert.equal(sampled[3], 128)
  assert.equal(sampled[7], 0)
  assert.equal(sampled[31], 128)

  await input('확대율').selectOption('4')
  const zoomed = await canvas.boundingBox()
  const at = (x, y) => [zoomed.x + (x + 0.5) * 4, zoomed.y + (y + 0.5) * 4]
  const alpha = (x, y) =>
    canvas.evaluate((node, [u, v]) => node.getContext('2d').getImageData(u, v, 1, 1).data[3], [x, y])
  const pencilColor = [255, 112, 153, 128]
  const colorName = 'RGBA ' + pencilColor.join(', ')
  await set('A', 255)
  const beforeTools = await rev()
  await click('스포이트')
  await p.mouse.click(...at(0, 0))
  assert.equal(await input('A').inputValue(), '128')
  assert.equal(await rev(), beforeTools)
  const inImage = p.getByRole('group', { name: '그림 색상' }).getByRole('button', { name: colorName })
  const recent = p.getByRole('group', { name: '최근 색상' }).getByRole('button', { name: colorName })
  await set('A', 255)
  await recent.click()
  assert.equal(await input('A').inputValue(), '128')
  await set('A', 255)
  await inImage.click()
  assert.equal(await input('A').inputValue(), '128')

  await canvas.press('R')
  await p.mouse.move(...at(6, 6))
  await p.mouse.down()
  await p.mouse.move(...at(12, 12))
  assert.equal(await alpha(12, 12), 128)
  await p.mouse.move(...at(10, 10))
  assert.equal(await alpha(12, 12), 0)
  assert.equal(await alpha(10, 10), 128)
  assert.equal(await rev(), beforeTools)
  await p.keyboard.press('Escape')
  await p.mouse.up()
  assert.equal(await alpha(10, 10), 0)
  assert.equal(await rev(), beforeTools)
  await p.mouse.move(...at(10, 10))
  await p.mouse.down()
  await p.mouse.move(...at(6, 6))
  await p.mouse.up()
  assert.equal(await rev(), beforeTools + 1)
  const readPixel = (r, x, y) => [...r.data.slice(4 * (y * r.width + x), 4 * (y * r.width + x + 1))]
  const rect = raster(await readPng())
  assert.deepEqual(readPixel(rect, 10, 10), pencilColor)
  assert.deepEqual(readPixel(rect, 8, 8), [0, 0, 0, 0])
  await click('실행 취소')
  assert.deepEqual(raster(await readPng()).data, sampled)

  await click('타원')
  await input('도형 모드').selectOption('filled')
  await p.mouse.move(...at(6, 6))
  await p.mouse.down()
  await p.mouse.move(...at(10, 10))
  await p.mouse.up()
  const ellipse = raster(await readPng())
  assert.deepEqual(readPixel(ellipse, 8, 8), pencilColor)
  assert.deepEqual(readPixel(ellipse, 6, 6), [0, 0, 0, 0])
  await click('지우개')
  await input('브러시 크기').selectOption('3')
  await p.mouse.move(...at(8, 8))
  assert.equal((await p.locator('.brushFootprint').boundingBox()).width, 12)
  await p.mouse.click(...at(8, 8))
  const erased = raster(await readPng())
  assert.deepEqual(readPixel(erased, 7, 7), [0, 0, 0, 0])
  assert.deepEqual(readPixel(erased, 6, 8), pencilColor)
  console.log('PASS 공통 도형 도구 · 미리보기와 취소 · RGBA 색상 · 브러시 범위')

  await click('+ 픽셀')
  const imported = blank(37, 13)
  imported.data.set([5, 80, 200, 96])
  await p
    .locator('dialog input[type=file]')
    .setInputFiles({ name: 'imported.png', mimeType: 'image/png', buffer: Buffer.from(png(imported)) })
  await p.waitForFunction(
    () => document.querySelector('dialog input:not([type])')?.value === 'assets/imported.png',
  )
  await p.locator('dialog .primary').click()
  assert.deepEqual(raster(await readPng()), imported)
  console.log('PASS 반투명 PNG · 지우개 · 경계 밖 재진입 · 37×13 가져오기')
  await click('+ 픽셀')
  await p
    .locator('dialog input[type=file]')
    .setInputFiles({ name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('broken') })
  await p.getByRole('alert').waitFor()
  await click('닫기')
  await canvas.waitFor()
  await click('assets/dusk.png')
  const userBefore = unzipSync(await download('편집용 백업 ZIP'))
  const byPath = (files, path) =>
    JSON.parse(Buffer.from(files['.fullinlove/project.json']).toString()).files.find((f) => f.path === path)
  await click('기존 파일을 픽셀 원본으로 전환')
  await click('닫기')
  await click('기존 파일을 픽셀 원본으로 전환')
  await click('전환 확인')
  await canvas.waitFor()
  await button('Lua로 사용').click()
  await click('닫기')
  const userAfter = unzipSync(await download('편집용 백업 ZIP'))
  const converted = byPath(userAfter, 'assets/dusk.png')
  assert.equal(converted.owner, 'generated')
  assert.equal(converted.id, byPath(userBefore, 'assets/dusk.png').id)
  assert.equal(sha(userBefore['main.lua']), sha(userAfter['main.lua']))
  assert.deepEqual(raster(userBefore['assets/dusk.png']), raster(userAfter['assets/dusk.png']))
  console.log('PASS 손상된 PNG 거부 · 기존 파일 ID 보존')
  assert.deepEqual(report.errors, [])
} catch (e) {
  await screen('failure')
  console.log(
    await logs().catch(() => ''),
    await p
      .locator('body')
      .innerText()
      .catch(() => ''),
  )
  throw e
} finally {
  save('chrome.json', JSON.stringify(report, null, 2))
  await browser.close()
}
