import { chromium } from 'playwright'
import { preview } from 'vite'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import { lessons as middleLessons, display } from '../../src/math/middle/lessons.ts'
import { lessons as highLessons } from '../../src/math/high/lessons.ts'
const high = process.argv.includes('--high')
const lessons = high ? highLessons : middleLessons
const school = high ? '고' : '중'
const chunk = high ? 'math-high' : 'math-middle'
const dir = 'test-output/' + chunk
mkdirSync(dir, { recursive: true })
const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 1280, height: 875 } })
page.setDefaultTimeout(7500)
const errors = []
const scripts = new Set()
page.on('request', (request) => {
  const chunk = new URL(request.url()).pathname.match(/\/assets\/(.+)-[\w-]{8}\.js$/)
  if (chunk) scripts.add(chunk[1])
})
const mathChunks = () => [...scripts].filter((name) => name.startsWith('math-')).sort()
page.on('pageerror', (e) => errors.push(String(e)))
const el = (s) => page.locator(s)
const click = (name) => page.getByRole('button', { name, exact: true }).click()
const shot = (name) => page.screenshot({ path: dir + '/' + name + '.png', fullPage: true })
const layout = async () =>
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
const grade = (i) => el('.mathGrades button').nth(i).click()
const submit = async (n) => {
  await el('.mathInput input').fill(String(n))
  await click('답 확인')
}
try {
  await page.goto('http://127.0.0.1:' + server.httpServer.address().port + '/')
  assert.deepEqual(mathChunks(), [])
  await click(school + '등수학')
  await el('.mathUnits').waitFor()
  assert.deepEqual(mathChunks(), [chunk])
  assert.equal(new URL(page.url()).hash, high ? '#math-high' : '#math')
  await shot('home')
  for (const [i, l] of lessons.entries()) {
    if (process.argv.includes('--games')) break
    if (i % 9 === 0) await grade(i / 9)
    await el('.mathUnits button')
      .nth(i % 9)
      .click()
    await el('.mathDiagram').waitFor()
    if (high || i === 0 || l.id === 'curve') await shot(l.id)
    await page.setViewportSize({ width: 360, height: 780 })
    await layout()
    const range = el('input[type=range]')
    const [[, x0, x1, x], [, y0, y1]] = l.dials
    await click('현재 값과 비교하기')
    await range.first().fill(String(x === x0 ? x1 : x0))
    assert.match(await el('.mathCompare').innerText(), /이전 값/)
    await layout()
    await click('예측해 보기')
    if (i === 0) {
      await submit(123)
      await el('.mathQuestion .error').waitFor()
      await page.reload()
      await click('이어서 학습')
    }
    await submit(display(l.value(...l.predict)))
    await click(l.trap)
    await el('.mathQuestion .warning').waitFor()
    await click(l.rule)
    await click('목표 확인')
    await el('.mathPanel .warning').waitFor()
    let pair
    for (let a = x0; a <= x1; a++)
      for (let b = y0; b <= y1; b++) if (Math.abs(l.value(a, b) - l.goal) < 1e-8) pair = [a, b]
    await range.first().fill(String(pair[0]))
    await range.last().fill(String(pair[1]))
    await click('목표 확인')
    await click('혼자 풀기')
    await submit(l.problems[0][1])
    await click('풀이 마치기')
    await click('복습 문제')
    await submit(l.problems[1][1])
    await click('풀이 마치기')
    await layout()
    await click(school + (1 + Math.floor(i / 9)) + ' 목록')
    await page.setViewportSize({ width: 1280, height: 875 })
    console.log('Passed', l.id)
  }
  // The three grades share one course chunk. The runtime stays out of the experiments.
  assert.deepEqual(mathChunks(), [chunk])
  assert.ok(!scripts.has('game') && !scripts.has('codemirror'))
  const answers = high
    ? [
        [
          [4, 3],
          [6, 8],
          [7, 6],
        ],
        [
          [2, 2],
          [3, 2],
          [3, 3],
        ],
        [
          [2, 1],
          [4, 3],
          [6, 7],
        ],
      ]
    : [
        [
          [3, 2],
          [3, 4],
          [6, 3],
        ],
        [
          [1, 2],
          [2, 2],
          [-1, 8],
        ],
        [
          [2, 4],
          [4, 8],
          [5, 9],
        ],
      ]
  for (let i = 0; i < 3; i++) {
    await grade(i)
    await el('.mathGameEntry').click()
    const running = () => el('.mathExpedition[data-state=Running] canvas').waitFor({ timeout: 20000 })
    await running()
    assert.deepEqual(mathChunks(), [chunk, chunk + '-game'])
    const play = (high ? ['궤도 시험', '불 밝히기', '혜성 발사'] : ['출항', '열차 출발', '물 뿌리기'])[i]
    await click(play)
    await el('.mathExpedition .warning:not(:empty)').waitFor()
    for (const [j, pair] of answers[i].entries()) {
      await page.waitForFunction(
        (round) =>
          document.querySelector('.mathExpedition small')?.textContent.trim().startsWith(String(round)),
        j + 1,
      )
      if (j === 1) {
        await page.reload()
        await click('이어서 학습')
        await running()
      }
      await page.setViewportSize(j === 1 ? { width: 360, height: 780 } : { width: 1280, height: 875 })
      for (const [k, val] of pair.entries()) {
        const buttons = el('.mathCounter').nth(k).locator('button')
        for (let n = 0; n < Math.abs(val); n++) await buttons.nth(val < 0 ? 0 : 1).click()
      }
      await page.waitForFunction(
        (pair) =>
          [...document.querySelectorAll('.mathCounter output')].every(
            (o, k) => Number(o.textContent) === pair[k],
          ),
        pair,
      )
      await layout()
      await click(play)
      await el('.mathExpedition .green').waitFor()
      if (j < 2) await shot('game' + i + '-' + j)
      await click(j === 2 ? '목록으로' : '다음 판')
      console.log('Game', i + 1, j + 1)
    }
    assert.match(await el('.mathGameEntry').innerText(), /완료/)
  }
  const other = high ? '중' : '고'
  await click(other + '등수학')
  await el('.mathLab[data-school="' + other + '"] .mathUnits').waitFor()
  assert.equal(new URL(page.url()).hash, high ? '#math' : '#math-high')
  assert.equal(await el('.mathUnits [data-done=true]').count(), 0)
  assert.match(await el('.mathGameEntry').innerText(), /0 \/ 3/)
  await click(school + '등수학')
  await el('.mathLab[data-school="' + school + '"] .mathUnits').waitFor()
  assert.match(await el('.mathGameEntry').innerText(), /완료/)
  await click('프로젝트')
  await page.getByRole('heading', { name: '나만의 게임 만들기' }).waitFor()
  assert.equal(new URL(page.url()).hash, '')
  assert.deepEqual(errors, [])
} catch (e) {
  console.error(errors, await page.locator('body').innerText())
  await shot('failure')
  throw e
} finally {
  await browser.close()
  await server.close()
}
