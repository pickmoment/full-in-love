import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright'
import { orbit } from '../../src/course/orbit.ts'
import { solo } from '../../src/course/solo.ts'
import { genres, genreLessons } from '../../src/course/genres.ts'
import { backup } from '../../src/archive/backup.ts'
import { project, file, encode } from '../../src/project/model.ts'
import { expedition, flight } from '../../src/course/foundation.ts'

const dir = 'test-output/bridge'
mkdirSync(dir, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 1366, height: 830 } })
page.setDefaultTimeout(12000)
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
const by = (s) => page.locator(s)
const button = (name) => page.getByRole('button', { name, exact: true })
const click = (name) => button(name).click()
const shot = (name) => page.screenshot({ path: dir + '/' + name + '.png' })
const next = '확인했어요 · 다음 단계'
const saved = () => by('.save').filter({ hasText: '로컬 저장됨' }).waitFor()
async function run() {
  await by('#run').click()
  await by('.workspace[data-state=Running]').waitFor()
}
async function write(text) {
  await by('.cm-content').focus()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.insertText(text)
}
try {
  await page.goto(process.env.EDITOR_URL || 'http://localhost:4174/')
  await click('게임 제작 과정')
  await by('[data-course=orbit]').scrollIntoViewIfNeeded()
  await shot('roadmap')
  await click('기본기 4부 시작')
  await click('수업 최대화')
  assert.deepEqual(await by('.course').boundingBox(), { x: 0, y: 0, ...page.viewportSize() })
  await click('수업 복원')
  await click('완성 게임 플레이')
  await by('dialog [data-state=Running] canvas').waitFor()
  await click('수업으로 돌아가기')
  for (const [i, lesson] of orbit.lessons.entries()) {
    console.log(i + 1, lesson.title)
    await by('.course h2').filter({ hasText: lesson.title }).waitFor()
    if (i === 1) {
      await click('바꿀 부분 선택')
      await page.keyboard.insertText('return {rock(120,60,2)}')
      await run()
      await by('.courseCheck .warning').filter({ hasText: '운석 수' }).waitFor()
      assert.equal(await button(next).count(), 0)
      await click('실행 취소')
    }
    await by('.courseHint summary').click()
    await click('코드에 넣기')
    await run()
    await by('.courseCheck .passed').waitFor()
    if (i === 9) {
      await by('.screen canvas').click()
      await shot('orbit')
    }
    await click(i === 9 ? '과정 마치기' : next)
  }
  await click(solo.title + ' 시작')
  const note = '화면을 누르면 등불이 켜진다.'
  const notes = by('.course textarea')
  await notes.fill(note)
  await saved()
  await page.reload()
  await click('게임 제작 과정')
  await by('[data-course=solo]').getByRole('button', { name: '1단계 이어하기' }).click()
  assert.equal(await notes.inputValue(), note)
  const main = `-- Light all three lamps
local n=0
function love.draw()
  love.graphics.print(n==3 and "Done! Click to reset" or "Click each lamp",10,20)
  for i=1,3 do love.graphics.circle(i<=n and "fill" or "line",100*i,150,24) end
end
function love.mousepressed(x,y)
  if n==3 then n=0 return end
  if (x-100*(n+1))^2+(y-150)^2<=576 then n=n+1 end
end`
  await write(main)
  for (const [i, lesson] of solo.lessons.entries()) {
    console.log(lesson.title)
    await by('.course h2').filter({ hasText: lesson.title }).waitFor()
    if (i === 2) {
      await run()
      await by('.courseCheck')
        .getByText(/Lua 파일을 하나/)
        .waitFor()
      await by('.course').getByRole('button', { name: '파일', exact: true }).click()
      await click('Lua 만들기')
      await by('dialog input').fill('rules.lua')
      await by('dialog .primary').click()
      await by('.tabs .active').filter({ hasText: 'rules.lua' }).waitFor()
      await write('return {inside=function(d) return d<=576 end}')
      await click('수업으로 돌아가기')
      await click('main.lua 열기')
      await write(
        'local rules=require("rules")\n' +
          main.replace('(x-100*(n+1))^2+(y-150)^2<=576', 'rules.inside((x-100*(n+1))^2+(y-150)^2)'),
      )
    }
    await run()
    await by('.releaseChecks').waitFor()
    for (const box of await by('.releaseChecks input').all()) await box.check()
    await click(i === 4 ? '과정 마치기' : next)
  }
  await page.getByText('제작 기록 모아 보기').click()
  await by('.course p').filter({ hasText: note }).waitFor()
  await click('1과정 · 성층권 반사대 시작')
  await by('.course h2').filter({ hasText: '연습판에서 조작 익히기' }).waitFor()
  await run()
  await click(next)
  const layout = genres.breaker.lessons[0].code
  for (const [bad, reason] of [
    ['76+(col-1)*80', '가로 위치'],
    ['76', '겹친 장애물'],
  ]) {
    await click('바꿀 부분 선택')
    await page.keyboard.insertText(layout.replace('76+(col-1)*81', bad))
    await run()
    await by('.courseCheck .warning').filter({ hasText: reason }).waitFor()
    await click('실행 취소')
  }
  await by('.courseHint summary').click()
  await click('코드에 넣기')
  await run()
  await click(next)
  const remaining = genreLessons('breaker').slice(1)
  for (const step of remaining) {
    await by('.course h2').filter({ hasText: step.title }).waitFor()
    await by('.courseHint summary').click()
    await click('코드에 넣기')
    await run()
    await click(step === remaining.at(-1) ? '과정 마치기' : next)
  }
  const original = await by('.workspace').getAttribute('data-project')
  await click('이 게임의 복사본으로 졸업 프로젝트 시작')
  await by('.course h2').filter({ hasText: '게임을 한 문장으로 정해요' }).waitFor()
  assert.notEqual(await by('.workspace').getAttribute('data-project'), original)
  await notes.fill('새 판의 각도를 바꾼다.')
  await run()
  await saved()
  await click('게임 제작 과정')
  await click('완성작')
  await by('.learningOpen').filter({ hasText: '성층권 반사대' }).click()
  assert.equal(await by('.workspace').getAttribute('data-project'), original)
  await click('수업으로 돌아가기')
  await by('.course h2').filter({ hasText: '과정 완료' }).waitFor()
  for (const [key, steps, bad, good] of [
    [
      'labCourse',
      expedition,
      'local function count() return 6 end',
      'local function count(rows,cols) local n=0 for i=1,rows do for j=1,cols do n=n+1 end end return n end',
    ],
    [
      'basicsCourse',
      flight,
      'local function ready() return true end',
      'local function ready(times,amount) local speed=0 for i=1,times do speed=speed+amount end return speed>=120 end',
    ],
  ]) {
    await page.reload()
    const index = steps.findIndex((s) => s.chapter === 3 && s.challenge)
    const p = {
      ...project('도전 연습', [file('main.lua', encode('-- practice'))]),
      [key]: index,
      foundationVersion: 2,
    }
    await by('input[type=file]').setInputFiles({
      name: 'practice.zip',
      mimeType: 'application/zip',
      buffer: Buffer.from(await backup(p)),
    })
    await by('.chapterChallenge summary').click()
    await page.getByLabel('도전 코드').fill(bad)
    await click('도전 검사')
    await by('.chapterChallenge .warning').waitFor()
    await page.getByLabel('도전 코드').fill(good)
    await click('도전 검사')
    await by('.chapterChallenge .passed').waitFor()
  }
  assert.deepEqual(errors, [])
  console.log('Bridge and layout checks passed')
} catch (error) {
  await shot('failure')
  console.log(
    await by('body')
      .innerText()
      .then((s) => s.slice(0, 950)),
    errors,
  )
  throw error
} finally {
  await browser.close()
}
