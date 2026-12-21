import assert from 'node:assert/strict'
import { mkdir, readFile } from 'node:fs/promises'
import { decode as decodePng } from 'fast-png'
import { strFromU8, unzipSync } from 'fflate'
import { chromium } from 'playwright'
import { masters } from '../../src/course/master/index.ts'
import { masterIds } from '../../src/project/model.ts'

const dir = 'test-output/master'
await mkdir(dir, { recursive: true })
const base = process.env.EDITOR_URL || 'http://localhost:4174/'
const webOnly = process.argv.includes('--web-only')
const selected = process.argv.slice(2).filter((value) => value !== '--web-only')
for (const id of selected) assert.ok(masterIds.includes(id), 'Unknown master course ' + id)
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({
  viewport: { width: 1280, height: 850 },
  hasTouch: true,
  acceptDownloads: true,
})
page.setDefaultTimeout(15000)
const errors = []
page.on('pageerror', (error) => errors.push(String(error)))
const button = (name) => page.getByRole('button', { name, exact: true })
const click = (name) => button(name).click()
const course = page.locator('.course')
const passed = async () => {
  const result = course.locator('.courseCheck [role=status]:is(.passed,.warning)')
  await result.waitFor()
  assert.match(await result.innerText(), /결과 .*개가 예상과 일치/)
}
async function play() {
  await page.locator('#run').click()
  await page.locator('.workspace[data-state=Running]').waitFor()
  await passed()
}

async function firstPlay(id, screen) {
  await screen.press('Enter')
  await page.waitForTimeout(120)
  await screen.press({ arena: 'Enter', constellation: '1', expedition: '1', reels: '1' }[id])
  await page.waitForTimeout(id === 'reels' ? 900 : 300)
}

async function confirmRelease(id, spec) {
  await course.getByRole('heading', { name: /과정 완료/ }).waitFor()
  await course.getByText('출시 패키지 만들기 · 선택').click()
  await passed()
  await firstPlay(id, page.locator('.game .screen'))
  await click('현재 화면을 ZIP에 추가')
  await button('화면 1 제외').waitFor()
  await click('상점 정보 프리셋 적용')
  assert.equal(await button('출시 패키지 다운로드').isEnabled(), false)
  await course.getByLabel('배포에 사용할 에셋의 이용 조건을 확인했어요.').check()
  await play()
  const downloading = page.waitForEvent('download')
  await click('출시 패키지 다운로드')
  const download = await downloading
  const output = dir + '/' + id + '-release.zip'
  await download.saveAs(output)
  const files = unzipSync(await readFile(output))
  const screenshot = decodePng(files['screenshots/play-1.png'])
  assert.equal(screenshot.width, 1280)
  assert.equal(screenshot.height, 720)
  assert.ok(new Set(screenshot.data).size > 10)
  const love = files[id + '-1.0.0.love']
  const game = unzipSync(love)
  for (const path of [
    'main.lua',
    'rules.lua',
    'save.lua',
    'assets/catalog.lua',
    'assets/action.wav',
    'assets/reward.wav',
    'assets/theme.wav',
    'assets/ko.ttf',
    'assets/hero.png',
    'assets/object.png',
  ]) {
    assert.ok(game[path]?.length, id + ' · ' + path)
  }
  assert.ok(strFromU8(game['edition.lua']).includes(spec.title))
  assert.ok(strFromU8(files['STORE.txt']).includes(spec.title))
  assert.ok(files['cover.png']?.length)
  const web = unzipSync(files['web.zip'])
  assert.deepEqual(web['game.love'], love)
  assert.ok(web['index.html']?.length)
  await webGame(id, web)
}

// Smoke-test the actual exported game in an isolated static origin, including save persistence.
async function webGame(id, web) {
  const site = await browser.newPage({ viewport: { width: 960, height: 540 }, hasTouch: true })
  const origin = 'https://release.test/' + id + '/'
  site.setDefaultTimeout(10000)
  site.on('pageerror', (e) => errors.push(String(e)))
  await site.route('**/*', (route) => {
    const path = route
      .request()
      .url()
      .split('?')[0]
      .slice(origin.length)
      .replace(/(^|\/)$/, '$1index.html')
    if (!web[path]) return route.abort()
    return route.fulfill({
      body: Buffer.from(web[path]),
      contentType: path.endsWith('.html')
        ? 'text/html; charset=utf-8'
        : path.endsWith('.js')
          ? 'text/javascript'
          : 'application/octet-stream',
    })
  })
  try {
    const launch = async () => {
      await site.getByRole('button', { name: '게임 열기' }).click()
      await site.locator('canvas').waitFor()
    }
    await site.goto(origin)
    await launch()
    const canvas = site.locator('canvas')
    if (id === 'constellation') {
      // Play through the independent title-screen tutorial with touch input.
      const tap = (x, y) => site.touchscreen.tap(x * 1.5, y * 1.5)
      await tap(320, 220)
      for (const x of [47, 105, 163]) await tap(x, 130)
      await tap(510, 295)
      await tap(105, 130)
      await site.waitForTimeout(140)
      await canvas.screenshot({ path: dir + '/guide-cross.png' })
      await tap(510, 295)
      await tap(250, 320)
      await tap(450, 320)
      await tap(450, 320)
      assert.equal(
        await site.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('fil-play-')).length),
        0,
      )
      await canvas.press('Enter')
      await canvas.press('f')
      await canvas.press('Space')
      await site.waitForTimeout(1800)
      await canvas.screenshot({ path: dir + '/lens-lab.png' })
      await canvas.press('f')
      await canvas.press('1')
      await canvas.press('g')
      await canvas.press('g')
    } else if (id === 'expedition') {
      const tap = (x, y) => site.touchscreen.tap(x * 1.5, y * 1.5)
      await tap(320, 215)
      await tap(108, 245)
      await canvas.screenshot({ path: dir + '/expedition-practice.png' })
      for (const x of [261, 312, 267]) await tap(x, 245)
      await tap(545, 330)
      await tap(111, 245)
      await tap(320, 280)
      assert.equal(
        await site.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('fil-play-')).length),
        0,
      )
      await canvas.press('Enter')
      await tap(568, 140)
      await tap(104, 224)
      await canvas.press('h')
      await canvas.press('ArrowRight')
      await canvas.press('h')
      await canvas.press('d')
      await canvas.press('r')
      await canvas.press('d')
    } else if (id === 'reels') {
      const tap = (x, y) => site.touchscreen.tap(x * 1.5, y * 1.5)
      await tap(321, 215)
      await tap(84, 158)
      await tap(90, 325)
      await tap(402, 118)
      await tap(511, 323)
      await site.waitForTimeout(450)
      await canvas.screenshot({ path: dir + '/reels-practice.png' })
      await tap(511, 323)
      await tap(85, 156)
      await tap(304, 292)
      assert.equal(
        await site.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('fil-play-')).length),
        0,
      )
      await firstPlay(id, canvas)
      await tap(61, 159)
      await canvas.press('r')
      await canvas.press('i')
      await site.waitForTimeout(160)
      await canvas.screenshot({ path: dir + '/insignia.png' })
      await canvas.press('i')
      await tap(533, 355)
      await canvas.press('Space')
      await site.waitForTimeout(180)
    } else await firstPlay(id, canvas)
    await canvas.press('p')
    // Enter also writes run.txt. Wait for the played state, not the opening menu.
    const phase = { arena: 'field', constellation: 'play', expedition: 'fight', reels: 'fight' }[id]
    await site.waitForFunction(
      (expected) => {
        const key = Object.keys(localStorage).find((k) => k.startsWith('fil-play-'))
        if (!key) return false
        const entry = JSON.parse(localStorage.getItem(key)).find((e) => e.path.endsWith('run.txt'))
        return entry?.data && new TextDecoder().decode(new Uint8Array(entry.data)).includes(expected)
      },
      'S5:phaseS' + phase.length + ':' + phase,
    )
    await site.reload()
    await launch()
    await canvas.press('c')
    await site.waitForTimeout(id === 'reels' ? 1800 : 180)
    await canvas.screenshot({ path: dir + '/' + id + '-web.png' })
    assert.equal(await site.locator('small').isVisible(), false)
  } finally {
    await site.close()
  }
}
let current
try {
  for (const id of selected.length ? selected : masterIds) {
    current = id
    const spec = masters[id]
    if (webOnly) {
      const files = unzipSync(await readFile(dir + '/' + id + '-release.zip'))
      await webGame(id, unzipSync(files['web.zip']))
      assert.deepEqual(errors, [])
      console.log(id, '웹 저장 복원 통과')
      continue
    }
    console.log(id, spec.title, spec.lessons.length + '개 실습')
    await page.goto(base)
    await click('게임 제작 과정')
    await page
      .locator('[data-course=' + id + ']')
      .getByRole('button', { name: '시작하기' })
      .click()
    await click('완성 게임 플레이')
    const demo = page.getByRole('dialog', { name: '완성 게임 · ' + spec.title })
    await demo.getByRole('button', { name: '소리와 함께 예제 실행' }).click()
    const canvas = demo.locator('[data-state=Running] canvas')
    await canvas.waitFor()
    await firstPlay(id, demo.getByLabel('게임 화면', { exact: true }))
    await canvas.waitFor()
    await canvas.screenshot({ path: dir + '/' + id + '.png' })
    await click('수업으로 돌아가기')
    assert.equal(await page.locator('.workspace').getAttribute('data-state'), 'Idle')
    await play()
    await click('확인했어요 · 다음 단계')
    for (const [index, step] of spec.lessons.entries()) {
      console.log(id, index + 1, step.fn)
      await course.getByRole('heading', { name: step.title, exact: true }).waitFor()
      await page.locator('.tabs .active').filter({ hasText: 'rules.lua' }).waitFor()
      const clue = course.locator('.lessonClue')
      await clue.locator('summary').click()
      assert.equal(await clue.locator('p').textContent(), step.hint)
      const code = course.locator('.courseHint')
      assert.equal(await code.locator('pre').isVisible(), false)
      if (index === 0) {
        await page.locator('#run').click()
        await course.locator('.courseCheck .warning').waitFor()
        assert.equal(await button('확인했어요 · 다음 단계').count(), 0)
      }
      await code.locator('summary').click()
      assert.equal(await code.locator('pre').textContent(), step.code)
      await code.getByRole('button', { name: '코드에 넣기', exact: true }).click()
      await play()
      await click(index === spec.lessons.length - 1 ? '과정 마치기' : '확인했어요 · 다음 단계')
    }
    await confirmRelease(id, spec)
    await course.getByText('만들 게임과 완성 예제', { exact: true }).click()
    await click('완성 예제를 새 프로젝트로 열기')
    await course.waitFor({ state: 'detached' })
    await page.locator('#run').click()
    await page.locator('.workspace[data-state=Running]').waitFor()
    await firstPlay(id, page.locator('.game .screen'))
    await page.locator('.game .screen').press('p')
    await page.locator('.game .screen').press('t')
    await page.locator('.game .screen').press('c')
    await page.waitForTimeout(150)
    assert.equal(await page.locator('.workspace').getAttribute('data-state'), 'Running')
    assert.deepEqual(errors, [])
    console.log(id, '완성 게임, 모든 수업, 출시 ZIP 통과')
  }
} catch (error) {
  console.error(
    current,
    await course.locator('[role=status]').allTextContents(),
    await page.locator('.rows').allInnerTexts(),
    errors,
  )
  await page.screenshot({ path: dir + '/' + current + '-failure.png' })
  throw error
} finally {
  await browser.close()
}
