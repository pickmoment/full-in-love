import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync } from 'node:fs'
import { unzipSync } from 'fflate'
import { restore } from '../../src/archive/backup.ts'
import { game } from '../../src/build/game.ts'
import { kitFor, readKit } from '../../src/project/kit.ts'

const url = process.env.EDITOR_URL || 'http://localhost:4174/'
const dir = 'test-output/workshop'
mkdirSync(dir, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome' })
let page
const errors = []
async function init() {
  page = await browser.newPage({ viewport: { width: 1460, height: 960 }, acceptDownloads: true })
  page.setDefaultTimeout(8000)
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(url)
}
const button = (name, scope = page) => scope.getByRole('button', { name, exact: true })
const click = (name, scope) => button(name, scope).click()
const dialog = () => page.locator('dialog')
const studio = () => page.locator('.kitStudio')
async function create(name) {
  await click('새 에셋 만들기')
  await click(name, dialog())
  await dialog().locator('button.primary').click()
  await dialog().waitFor({ state: 'hidden' })
  console.log('created', name)
}
async function link() {
  await click('Lua로 사용', studio())
  await click('적용', dialog())
  await page.locator('.cm-content').waitFor()
}
async function download(name, path) {
  const [d] = await Promise.all([
    page.waitForEvent('download'),
    dialog().getByRole('button', { name }).click(),
  ])
  await d.saveAs(dir + '/' + path)
}
async function run() {
  await page.locator('#run').click()
  await page.locator('[data-state=Running]').waitFor({ timeout: 15000 })
  await page.keyboard.press('Space')
  await page.waitForTimeout(450)
  assert.equal(await page.locator('.workspace').getAttribute('data-state'), 'Running')
  await page.screenshot({ path: dir + '/game.png' })
  await page.locator('#stop').click()
  await page.locator('[data-state=Idle]').waitFor()
}
try {
  await init()
  await click('빈 프로젝트')
  await click('에셋')
  await click('새 에셋 만들기')
  await page.screenshot({ path: dir + '/library.png' })
  await click('아이콘', dialog())
  await click('픽셀 만들기', dialog())
  await click('새 에셋 만들기')
  await click('아틀라스 내보내기', dialog())
  await dialog().getByRole('checkbox').first().check()
  await click('배치 미리보기 · 1장', dialog())
  await download('아틀라스 ZIP 저장', 'atlas.zip')
  assert.deepEqual(Object.keys(unzipSync(readFileSync(dir + '/atlas.zip'))), [
    'assets/atlas.png',
    'assets/atlas.lua',
  ])
  await click('닫기', dialog())
  await create('밤바람')
  await create('시각 효과')
  await create('월드맵')
  await studio().getByLabel('월드 캔버스').waitFor()
  await click('충돌 추가', studio())
  await studio()
    .getByLabel('월드 캔버스')
    .click({ position: { x: 30, y: 30 } })
  await page.screenshot({ path: dir + '/world.png' })
  await click('Lua 보기', studio())
  await click('편집 원본 열기')
  await link()
  await create('조명')
  await link()
  await create('상태 표시줄')
  const input = studio().getByLabel('위젯 문구')
  await input.fill('LIFE')
  await click('실행 취소', studio())
  assert.equal(await input.inputValue(), 'HP')
  await click('다시 적용', studio())
  assert.equal(await input.inputValue(), 'LIFE')
  await page.screenshot({ path: dir + '/hud.png' })
  await link()
  await create('몬스터 능력치')
  await studio().getByLabel('연결할 그림').selectOption('assets/icon.png')
  await studio().getByLabel('연결할 소리').selectOption('assets/breeze.wav')
  await link()
  await create('대화와 선택지')
  await link()
  await create('이벤트 연결')
  await studio().getByLabel('이벤트 소리').selectOption('assets/breeze.wav')
  await studio().getByLabel('이벤트 효과').selectOption('assets/explosion.lua')
  await click('이벤트 테스트')
  await page.waitForTimeout(200)
  await page.screenshot({ path: dir + '/cue.png' })
  await link()
  await click('사용처 확인')
  await dialog().getByText('assets/cue.lua', { exact: true }).first().waitFor()
  await page.screenshot({ path: dir + '/links.png' })
  await click('닫기', dialog())
  await run()
  await click('내보내기')
  await download(/^편집용 백업 ZIP/, 'game.backup.zip')
  await click('내보내기')
  await download(/^실행용/, 'game.love')
  const restored = await restore(readFileSync(dir + '/game.backup.zip'))
  assert.equal(readKit(restored, kitFor(restored, 'assets/hud.lua')).data.widgets[0].label, 'LIFE')
  const entries = unzipSync(readFileSync(dir + '/game.love'))
  assert.deepEqual(Object.keys(entries).sort(), Object.keys(await game(restored)).sort())
  for (const [path, bytes] of Object.entries(await game(restored))) assert.deepEqual(entries[path], bytes)
  await page.close()
  await init()
  await page
    .locator('input[type=file]')
    .first()
    .setInputFiles(dir + '/game.backup.zip')
  await click('에셋')
  await click('UI · hud.lua', page.locator('.assetNav'))
  assert.equal(await studio().getByLabel('위젯 문구').inputValue(), 'LIFE')
  await run()
  await page.close()
  await init()
  await page.getByRole('button', { name: /달빛 섬의 보석 열기/ }).click()
  await page.locator('#run').click()
  await page.locator('[data-state=Running]').waitFor({ timeout: 15000 })
  await page.waitForTimeout(300)
  await page.locator('.game canvas').screenshot({ path: dir + '/moon.png' })
  await page.locator('.game canvas').click()
  await page.keyboard.down('ArrowLeft')
  await page.waitForTimeout(1200)
  await page.keyboard.up('ArrowLeft')
  assert.equal(await page.locator('.workspace').getAttribute('data-state'), 'Running')
  await page.locator('.game canvas').screenshot({ path: dir + '/moon-move.png' })
  await page.locator('#stop').click()
  await page.locator('[data-state=Idle]').waitFor()
  await click('내보내기')
  await download(/^편집용 백업 ZIP/, 'moon.backup.zip')
  await click('내보내기')
  await download(/^실행용/, 'moon.love')
  const moon = await restore(readFileSync(dir + '/moon.backup.zip'))
  assert.equal(moon.assets.length, 11)
  const exportFiles = unzipSync(readFileSync(dir + '/moon.love'))
  for (const [path, bytes] of Object.entries(await game(moon))) assert.deepEqual(exportFiles[path], bytes)
  assert.deepEqual(errors, [])
  console.log(
    'PASS launcher, atlas, combined game, references, editable backup in new profile, identical LÖVE output',
  )
} catch (e) {
  console.error(
    errors,
    await page
      ?.locator('body')
      .innerText()
      .catch(() => ''),
  )
  await page?.screenshot({ path: dir + '/error.png' }).catch(() => {})
  throw e
} finally {
  await browser.close()
}
