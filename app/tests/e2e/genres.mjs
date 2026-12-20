import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { mkdirSync } from 'node:fs'
import { decode as decodePng } from 'fast-png'
import { chromium } from 'playwright'
import { strFromU8, unzipSync } from 'fflate'
import { genres, genreRules, genreSteps } from '../../src/course/genres.ts'
import { genreIds } from '../../src/project/model.ts'

const dir = 'test-output/genres'
mkdirSync(dir, { recursive: true })
const base = process.env.EDITOR_URL || 'http://localhost:4174/'
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({
  viewport: { width: 1280, height: 850 },
  hasTouch: true,
  acceptDownloads: true,
})
const errors = []
page.on('pageerror', (error) => errors.push(String(error)))
page.setDefaultTimeout(10000)
const button = (name) => page.getByRole('button', { name, exact: true })
const click = (name) => button(name).click()
const course = page.locator('.course')
const passed = () =>
  course
    .locator('.passed')
    .getByText(/결과 .*개가 예상과 일치/)
    .waitFor()
async function play() {
  await page.locator('#run').click()
  await page.locator('.workspace[data-state=Running]').waitFor()
  await passed()
}
try {
  for (const id of genreIds) {
    console.log(genres[id].genre, genres[id].title)
    await page.goto(base)
    await click('학습 로드맵')
    await page
      .locator('[data-course=' + id + ']')
      .getByRole('button', { name: '시작하기' })
      .click()
    await click('완성 게임 플레이')
    const demo = page.getByRole('dialog', { name: '완성 게임 · ' + genres[id].title })
    await demo.getByRole('button', { name: '소리와 함께 예제 실행' }).click()
    const example = demo.locator('[data-state=Running] canvas')
    await example.waitFor()
    await demo.getByLabel('게임 화면', { exact: true }).press('Enter')
    await page.waitForTimeout(140)
    await example.waitFor()
    await page.screenshot({ path: dir + '/' + id + '.png' })
    await click('수업으로 돌아가기')
    assert.equal(await page.locator('.workspace').getAttribute('data-state'), 'Idle')
    await play()
    await click('확인했어요 · 다음 단계')
    for (const step of genreRules(id)) {
      await course.getByRole('heading', { name: step.title, exact: true }).waitFor()
      await click('규칙 프리셋 적용')
      await play()
      await click('확인했어요 · 다음 단계')
    }
    for (const title of genreSteps.slice(5, -2)) {
      await course.getByRole('heading', { name: title, exact: true }).waitFor()
      assert.equal(await button('확인했어요 · 다음 단계').count(), 0)
      const link = course.getByRole('button', { name: /연결 코드 보기/ })
      await link.waitFor()
      if (id === 'breaker' && title === '첫 번째 시각 효과') {
        await link.click()
        await page
          .locator('.cm-content:visible')
          .getByText(/ui.impact/)
          .first()
          .waitFor()
        await click(title + ' 편집')
      }
      const preset = page.getByLabel('교체할 프리셋', { exact: true })
      if (title === '움직임과 애니메이션') assert.equal(await preset.inputValue(), id + '-motion-plus')
      if (title === '첫 번째 시각 효과') assert.equal(await preset.inputValue(), id + '-impact')
      if (title === '두 번째 시각 효과') assert.equal(await preset.inputValue(), id + '-reward')
      await click('프리셋 적용')
      await click('확인했어요 · 다음 단계')
    }
    await course.getByRole('heading', { name: '플레이 테스트', exact: true }).waitFor()
    await play()
    assert.equal(await button('확인했어요 · 다음 단계').count(), 0)
    await page.locator('.game .screen').press('Enter')
    await page.waitForTimeout(180)
    await click('현재 화면을 ZIP에 추가')
    await button('화면 1 제외').waitFor()
    for (const box of await course.locator('.releaseChecks input').all()) await box.check()
    await click('확인했어요 · 다음 단계')
    await click('상점 정보 프리셋 적용')
    const downloadButton = button('출시 패키지 다운로드')
    assert.equal(await downloadButton.isEnabled(), false)
    await course.getByLabel('배포에 사용할 에셋의 이용 조건을 확인했어요.').check()
    await play()
    const event = page.waitForEvent('download')
    await downloadButton.click()
    const download = await event
    await download.saveAs(dir + '/' + id + '-release.zip')
    const packaged = unzipSync(await readFile(await download.path()))
    const screenshot = decodePng(packaged['screenshots/play-1.png'])
    assert.equal(screenshot.width, 1280)
    assert.ok(new Set(screenshot.data).size > 10)
    const love = unzipSync(packaged[id + '-1.0.0.love'])
    for (const path of [
      'motion.png',
      'motion_frames.lua',
      'impact.png',
      'impact.lua',
      'reward.png',
      'reward.lua',
      'action.wav',
    ])
      assert.ok(love['assets/' + path], path)
    assert.ok(strFromU8(love['edition.lua']).includes(genres[id].title))
    assert.ok(
      love['assets/theme.ogg'] && love['assets/object.png'] && packaged['STORE.txt'] && packaged['cover.png'],
    )
    await course.getByRole('heading', { name: /출시 패키지 완성/ }).waitFor()
    const web = unzipSync(packaged['web.zip'])
    assert.deepEqual(web['game.love'], packaged[id + '-1.0.0.love'])
    const site = await browser.newPage({ viewport: { width: 960, height: 540 }, hasTouch: true })
    site.setDefaultTimeout(9000)
    site.on('pageerror', (e) => errors.push(String(e)))
    const origin = 'https://release.test/' + id + '/'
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
    try {
      await site.goto(origin)
      await site.getByRole('button', { name: '게임 열기' }).click()
      const canvas = site.locator('canvas')
      await canvas.waitFor()
      await canvas.press('Enter')
      await site.waitForTimeout(280)
      await canvas.waitFor()
      await site.screenshot({ path: dir + '/' + id + '-web.png' })
      if (id === 'circuit') {
        for (const cell of [1, 6, 11]) {
          const x = (243 + ((cell - 1) % 4) * 50) * 1.5,
            y = (95 + Math.floor((cell - 1) / 4) * 50) * 1.5
          await site.touchscreen.tap(x, y)
        }
        await site.waitForFunction(() =>
          Object.keys(localStorage).some(
            (key) => key.startsWith('fil-play-') && localStorage.getItem(key).includes('progress.txt'),
          ),
        )
      }
    } catch (e) {
      console.log(await site.locator('body').innerText())
      throw e
    } finally {
      await site.close()
    }
  }
  assert.deepEqual(errors, [])
  console.log('All genres and release package passed')
} catch (error) {
  console.log(await course.locator('[role=status]').allTextContents(), errors)
  await page.screenshot({ path: dir + '/failure.png' })
  throw error
} finally {
  await browser.close()
}
