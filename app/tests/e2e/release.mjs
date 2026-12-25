import { chromium } from 'playwright'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { strFromU8, unzipSync } from 'fflate'
import { backup } from '../../src/archive/backup.ts'
import { project, file, encode } from '../../src/project/model.ts'
import { blank, png } from '../../src/project/png.ts'

const server =
  !process.env.EDITOR_URL &&
  (await (
    await import('vite')
  ).createServer({ server: { port: 4193, host: '127.0.0.1', hmr: false, watch: null } }))
if (server) await server.listen()
const base = process.env.EDITOR_URL || server.resolvedUrls.local[0]
const browser = await chromium.launch({ channel: 'chrome' })
const fixture = project('작은 달', [
  file(
    'main.lua',
    encode(
      'function love.load()\n local n=tonumber((love.filesystem.read("count.txt"))) or 0\n assert(love.filesystem.write("count.txt",tostring(n+1)))\nend\nfunction love.draw() love.graphics.rectangle("fill", 10, 10, 60, 40) end',
    ),
  ),
  file('conf.lua', encode('function love.conf(t)\n  t.window.resizable = true\nend')),
])
const page = await browser.newPage({ acceptDownloads: true })
const site = await browser.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
site.on('pageerror', (e) => errors.push(String(e)))
page.setDefaultTimeout(15000)
site.setDefaultTimeout(12000)
const click = (name) => page.getByRole('button', { name, exact: true }).click()
const field = (name) => page.locator('dialog').getByLabel(name, { exact: true })
const origin = 'https://release.test/'
let web
await site.route('**/*', (route) => {
  const path = route
    .request()
    .url()
    .split('?')[0]
    .slice(origin.length)
    .replace(/(^|\/)$/, '$1index.html')
  const bytes = web[path]
  return bytes
    ? route.fulfill({
        body: Buffer.from(bytes),
        contentType: path.endsWith('html')
          ? 'text/html; charset=utf-8'
          : path.endsWith('.js')
            ? 'text/javascript'
            : 'application/octet-stream',
      })
    : route.abort()
})
async function open(data, run) {
  await page.goto(base)
  await page
    .locator('input[type=file]')
    .setInputFiles({ name: 'game.backup.zip', mimeType: 'application/zip', buffer: Buffer.from(data) })
  await page.locator('.cm-content').waitFor()
  if (run) {
    await page.locator('#run').click()
    await page.locator('[data-state=Running]').waitFor()
  }
  await click('내보내기')
  await page.locator('dialog .choice').filter({ hasText: '출시 패키지' }).click()
  await page.locator('dialog .releasePanel').waitFor()
}
async function receive(action) {
  const download = page.waitForEvent('download')
  await action()
  return readFile(await (await download).path())
}
async function play(version, expected) {
  await field('버전').fill(version)
  await field('배포에 사용할 에셋의 이용 조건을 확인했어요.').check()
  const files = unzipSync(await receive(() => click('출시 패키지 다운로드')))
  if (process.env.LOVE_WIN64_ZIP && version === '1.0.2') {
    const win = unzipSync(files['windows.zip'])
    assert.ok(win['license.txt'] && win['love.dll'] && win['documents/PLAY.txt'])
    const love = files['game-' + version + '.love']
    assert.deepEqual(win['game-' + version + '.exe'].slice(-love.length), love)
  } else assert.ok(!files['windows.zip'])
  web = unzipSync(files['web.zip'])
  assert.deepEqual(web['game.love'], files['game-' + version + '.love'])
  assert.ok(files['screenshots/play-1.png'])
  assert.ok(files['cover.png'])
  assert.match(strFromU8(files['CREDITS.txt']), /그림 작가/)
  assert.ok(strFromU8(web['index.html']).includes('data-version="' + version + '"'))
  assert.match(strFromU8(unzipSync(web['game.love'])['conf.lua']), /t.window.resizable = true/)
  await site.goto(origin)
  await site.getByRole('button', { name: '게임 열기' }).click()
  await site.locator('canvas').waitFor()
  await site.waitForFunction((value) => {
    const key = 'fil-play-' + document.body.dataset.game
    const entry = JSON.parse(localStorage.getItem(key) || '[]').find((row) => row.path.endsWith('/count.txt'))
    return entry && new TextDecoder().decode(new Uint8Array(entry.data)) === String(value)
  }, expected)
  return site.locator('body').getAttribute('data-game')
}
try {
  await open(await backup(fixture), true)
  for (const [name, text] of [
    ['제작자', '토끼'],
    ['상점 소개', '점프 도전'],
    ['조작법', 'Z 점프'],
    ['에셋 출처·이용 조건', '직접 제작'],
  ])
    await field(name).fill(text)
  await field('커버 PNG 가져오기').setInputFiles({
    name: 'cover.png',
    mimeType: 'image/png',
    buffer: Buffer.from(png(blank())),
  })
  await click('현재 화면을 ZIP에 추가')
  await page.getByRole('button', { name: '화면 1 제외' }).waitFor()
  const dialog = page.locator('dialog')
  await dialog.getByText(/파일별 출처 검토 · 미확인 1개/).click()
  await dialog.locator('summary').filter({ hasText: 'cover.png' }).click()
  for (const [label, text] of [
    ['원작자', '그림 작가'],
    ['출처 또는 링크', '직접 제작'],
    ['상업 이용 조건', '허용'],
    ['재배포 조건', '허용'],
  ])
    await field(label).fill(text)
  await field('이 조건으로 배포할 수 있어요.').check()
  await dialog.getByText(/파일별 출처 검토 · 미확인 0개/).click()
  await dialog.locator('summary').filter({ hasText: '플레이 시험' }).click()
  await field('작품별 시험').fill('재실행 횟수 확인')
  await field('재실행 횟수 확인').check()
  await field('기기와 재현 입력').fill('Chrome · 열기')
  await field('발생한 문제와 재시험 결과').fill('저장 성공')
  await click('이 버전에 기록')
  assert.equal(await play('1.0.0', 1), fixture.projectId)
  await page.locator('dialog button.close').click()
  await click('내보내기')
  const bytes = await receive(() => page.locator('dialog .choice').filter({ hasText: '편집용 백업' }).click())
  await open(bytes, false)
  assert.equal(await page.locator('dialog').getByRole('textbox', { name: '조작법' }).inputValue(), 'Z 점프')
  await dialog.locator('summary').filter({ hasText: '플레이 시험' }).click()
  await dialog.getByText(/Chrome · 열기 → 저장 성공/).waitFor()
  assert.ok(await field('재실행 횟수 확인').isChecked())
  assert.equal(await play('1.0.1', 2), fixture.projectId)
  assert.ok(!(await field('재실행 횟수 확인').isChecked()))
  await page.getByText('업데이트와 신작 · 출시 ID').click()
  await click('신작으로 분리')
  await click('새 출시 ID 발급')
  assert.notEqual(await play('1.0.0', 1), fixture.projectId)
  await field('이전 출시본 ID').fill('full-in-love-' + fixture.projectId)
  await click('이전 출시 ID 이어받기')
  if (process.env.LOVE_WIN64_ZIP) {
    await dialog.getByLabel(/Windows x64용 windows.zip/).check()
    await field('Windows 실행기 ZIP').setInputFiles(process.env.LOVE_WIN64_ZIP)
  }
  assert.equal(await play('1.0.2', 3), fixture.projectId)
  assert.deepEqual(errors, [])
  console.log('Web release restore, fork and adoption passed')
} catch (error) {
  console.log(errors, await page.locator('dialog').allInnerTexts(), await site.locator('body').innerText())
  throw error
} finally {
  await browser.close()
  if (server) await server.close()
}
