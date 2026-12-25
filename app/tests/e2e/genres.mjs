import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { mkdirSync } from 'node:fs'
import { decode as decodePng } from 'fast-png'
import { chromium } from 'playwright'
import { strFromU8, unzipSync } from 'fflate'
import { genres, genreLessons, genreIntro } from '../../src/course/genres.ts'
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
    if (process.argv.includes('--trial') && id !== 'breaker') continue
    console.log(genres[id].genre, genres[id].title)
    await page.goto(base)
    await click('게임 제작 과정')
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
    if (id === 'breaker') {
      // The starter brick is on the ball's path. Win before editing so the next run reads progress.txt.
      await page.locator('.game .screen').press('Enter')
      await page.evaluate(async () => {
        const result = (request) =>
          new Promise((resolve, reject) => {
            request.onsuccess = () => resolve(request.result)
            request.onerror = () => reject(request.error)
          })
        const db = await result(indexedDB.open('full-in-love'))
        try {
          const until = performance.now() + 8000
          while (performance.now() < until) {
            const rows = await result(db.transaction('gameSaves').objectStore('gameSaves').getAll())
            const record = rows.find((row) => row.path?.endsWith('/progress.txt'))
            if (record && new TextDecoder().decode(record.data) === '1') return
            await new Promise((resolve) => setTimeout(resolve, 100))
          }
          throw Error('연습판의 첫 라운드 기록이 저장되지 않았어요.')
        } finally {
          db.close()
        }
      })
    }
    await click('확인했어요 · 다음 단계')
    if (id === 'breaker') {
      await click('이전 단계')
      await course.getByRole('heading', { name: genreIntro }).waitFor()
      await click('다음 단계')
      assert.equal(await button('확인했어요 · 다음 단계').count(), 0)
    }
    const lessons = genreLessons(id)
    for (const step of lessons) {
      await course.getByRole('heading', { name: step.title, exact: true }).waitFor()
      const exampleCode = course.locator('.courseHint')
      const clue = course.locator('.lessonClue')
      await clue.locator('summary').click()
      assert.equal(await clue.locator('p').innerText(), step.hint)
      assert.equal(await exampleCode.locator('pre').isVisible(), false)
      assert.equal(await button('프리셋 적용').count(), 0)
      assert.ok((await page.locator('.tabs .active').innerText()).includes(step.file))
      // Every starter must leave a real problem to solve, including the final task.
      await page.locator('#run').click()
      await course.locator('.courseCheck .warning').waitFor()
      assert.equal(await button('확인했어요 · 다음 단계').count(), 0)
      assert.equal(await button('과정 마치기').count(), 0)
      if (step.links.length) {
        await course.getByText('연결 코드 따라가기').click()
        const links = course.locator('.courseWhy button')
        assert.equal(await links.count(), step.links.length)
        if (id === 'breaker' && step.fn === 'game.steps') {
          await course.locator('.courseCheck .warning').filter({ hasText: '고속 이동 분할' }).waitFor()
          await links.nth(1).click()
          await page.locator('.tabs .active').filter({ hasText: 'main.lua' }).waitFor()
          await click('이전 단계')
          await click('다음 단계')
          await page.locator('.tabs .active').filter({ hasText: 'rules.lua' }).waitFor()
          await page.screenshot({ path: dir + '/code-step.png' })
        }
      }
      assert.equal(await button('규칙 프리셋 적용').count(), 0)
      assert.equal(await button('코드에 넣기').isVisible(), false)
      if (id === 'breaker' && step.fn === 'game.rebound') {
        await click('바꿀 부분 선택')
        await page.keyboard.insertText('return 0, -200')
        await page.locator('#run').click()
        await course.locator('.courseCheck .warning').filter({ hasText: '반사 위치' }).waitFor()
      }
      await exampleCode.locator('summary').click()
      assert.equal(await exampleCode.locator('pre').innerText(), step.code)
      if (id === 'breaker' && step.fn === 'game.rebound')
        await exampleCode.getByText(/직접 작성한 game.rebound/).waitFor()
      await exampleCode.getByRole('button', { name: '코드에 넣기', exact: true }).click()
      await play()
      await click(step === lessons.at(-1) ? '과정 마치기' : '확인했어요 · 다음 단계')
    }
    await course.getByRole('heading', { name: /과정 완료/ }).waitFor()
    assert.equal(await button('출시 패키지 다운로드').isVisible(), false)
    await course.getByText('출시 패키지 만들기 · 선택').click()
    await passed()
    assert.equal(await button('확인했어요 · 다음 단계').count(), 0)
    await page.locator('.game .screen').press('Enter')
    await page.waitForTimeout(180)
    await click('현재 화면을 ZIP에 추가')
    await button('화면 1 제외').waitFor()
    await click('상점 정보 프리셋 적용')
    if (id === 'breaker') {
      await course.getByLabel('제작자', { exact: true }).fill('테스트 스튜디오')
      await click('이전 단계')
      await course.getByRole('heading', { name: lessons.at(-1).title }).waitFor()
      await click('현재 진도로 돌아가기')
      await course.getByText('출시 패키지 만들기 · 선택').click()
      assert.equal(await course.getByLabel('제작자', { exact: true }).inputValue(), '테스트 스튜디오')
      await button('화면 1 제외').waitFor()
    }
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
    await course.getByRole('heading', { name: /과정 완료/ }).waitFor()
    if (id === 'breaker') {
      const trial = course.locator('.ruleTrial')
      await trial.locator('summary').click()
      await trial.getByLabel('두 판에서 시도할 조작').fill('첫 판에서 오른쪽 이동')
      await click('현재 게임을 기준으로')
      for (const version of ['기준판 시험', '수정판 시험']) {
        await page.locator('#stop').click()
        await page.locator('.workspace[data-state=Idle]').waitFor()
        if (version === '수정판 시험') {
          await page.locator('.cm-content:visible').first().click()
          await page.keyboard.press('Control+Home')
          await page.keyboard.insertText('print("trial version")\n')
          await trial.getByText(/변경한 원본 1개/).waitFor()
        }
        await click(version)
        await page.locator('.workspace[data-state=Running]').waitFor()
        await page.locator('.game .screen').press('Enter')
        await page.locator('.game .screen').press('ArrowRight')
      }
      await trial.locator('textarea').fill('화면 오른쪽에서 공을 놓쳤다')
      await click('비교 기록 남기기')
      await trial.locator('p').filter({ hasText: '화면 오른쪽에서 공을 놓쳤다' }).waitFor()
    }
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
      if (id === 'pulse') {
        await site.waitForTimeout(250)
        await site.screenshot({ path: dir + '/pulse-title.png' })
      }
      await canvas.press('Enter')
      await site.waitForTimeout(280)
      await canvas.waitFor()
      await site.screenshot({ path: dir + '/' + id + '-web.png' })
      if (id === 'pulse') {
        assert.ok(love['score.lua'] && love['platform.lua'])
        await site.waitForTimeout(1750)
        await canvas.press('f')
        await site.waitForTimeout(120)
        await site.screenshot({ path: dir + '/pulse-play.png' })
        await canvas.press('p')
        await canvas.press('t')
        await canvas.press('6')
        await site.waitForTimeout(2700)
        await site.screenshot({ path: dir + '/pulse-final.png' })
      }
      if (id === 'lighthouse') {
        assert.ok(love['watch.lua'] && love['assets/knock.wav'])
        const scene = async (name, ...keys) => {
          for (const key of keys) {
            await canvas.press(key)
            await site.waitForTimeout(55)
          }
          await site.waitForTimeout(200)
          await site.screenshot({ path: dir + '/lighthouse-' + name + '.png' })
        }
        await site.waitForTimeout(1600)
        await scene('desk', 'Enter')
        await scene('lamp', '1', '2', '3', 'Enter', '2', '1', '3')
        await scene('radio', 'Enter', 'Enter', '1', '2', '3', 'Enter', '2', '1')
        await scene('choice', '2', '2', '1')
        await site.touchscreen.tap(480, 355)
        const savedStory = (progress, route, journal) =>
          site.waitForFunction(
            ([progress, route, journal]) => {
              const key = Object.keys(localStorage).find((k) => k.startsWith('fil-play-'))
              if (!key) return false
              const entries = JSON.parse(localStorage.getItem(key))
              const saved = (name) =>
                new TextDecoder().decode(
                  new Uint8Array(entries.find((row) => row.path.endsWith(name))?.data ?? []),
                )
              return (
                saved('progress.txt') === progress &&
                saved('rescue.txt') === route &&
                saved('journal.txt') === journal
              )
            },
            [progress, route, journal],
          )
        await savedStory('2', '21', '12')
        await site.reload()
        await site.getByRole('button', { name: '게임 열기' }).click()
        await canvas.waitFor()
        await scene('resumed', 'c')
        await scene('clock', 'Enter', '1', '2', '3', 'Enter', '2', '2', '2', '2')
        await scene('time', '3')
        await scene('map', 'Enter', 'Enter', '1', '2', '3', 'Enter', 'ArrowRight', 'ArrowRight')
        await scene('port', 'ArrowUp', 'ArrowRight', 'ArrowRight', 'ArrowUp', 'ArrowUp')
        await scene('witness', 'Enter', 'Enter', '1', '2', '3', 'Enter', '3')
        await scene('plan', '2')
        await scene('dispatch', '2')
        await scene('light', 'Enter', 'Enter', '1', '2', '3', 'Enter', '1', '2', '2', '2', '3', '3')
        await scene('journal', 'l')
        await canvas.press('Enter')
        await site.waitForTimeout(110)
        await site.touchscreen.tap(429, 149)
        await scene('ending')
        await savedStory('6', '22', '123456')
      }
      if (id === 'greenhouse') {
        assert.ok(love['field.lua'] && love['hud.lua'])
        await canvas.press('Space')
        await site.touchscreen.tap(230 * 1.5, 218 * 1.5)
        await site.touchscreen.tap(275 * 1.5, 335 * 1.5)
        await site.touchscreen.tap(400 * 1.5, 335 * 1.5)
        await canvas.press('Enter')
        await site.touchscreen.tap(550 * 1.5, 335 * 1.5)
        await site.waitForTimeout(2700)
        await canvas.waitFor()
        await site.screenshot({ path: dir + '/greenhouse-battle.png' })
      }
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
        await site.reload()
        await site.getByRole('button', { name: '게임 열기' }).click()
        await canvas.waitFor()
        await canvas.press('c')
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
  console.log(
    await course.locator('[role=status]').allTextContents(),
    await page.locator('.rows').allInnerTexts(),
    errors,
  )
  await page.screenshot({ path: dir + '/failure.png' })
  throw error
} finally {
  await browser.close()
}
