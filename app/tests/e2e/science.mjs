import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { subjects, guides, lessons } from '../../src/science/course.ts'
import { actualPrediction, investigation, predictions } from '../../src/science/investigations.ts'
import { assessment } from '../../src/science/assessment.ts'

const dir = 'test-output/science'
mkdirSync(dir, { recursive: true })
const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
let browser
try {
  browser = await chromium.launch({ channel: 'chrome' })
  let page = await browser.newPage()
  page.setDefaultTimeout(6500)
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  const el = (s) => page.locator(s)
  const click = (name) => page.getByRole('button', { name, exact: true }).click()
  const shot = async (name, width) => {
    await page.setViewportSize({ width, height: 880 })
    await page.evaluate(() => document.fonts.ready)
    assert.ok(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth <= innerWidth &&
          document.querySelector('nav').scrollWidth <= document.querySelector('nav').clientWidth,
      ),
      name + ' overflow',
    )
    await page.screenshot({ path: dir + '/' + name + '.png', fullPage: true })
  }
  await page.goto('http://127.0.0.1:' + server.httpServer.address().port + '/')
  await click('고등과학 실험실 열기')

  const topic = (id) => el('[data-topic="' + id + '"]').click()
  const hero = () => el('.mathHero button').click()
  const back = () => el('.mathBetween button').first().click()
  const subject = (i) => el('.mathGrades button').nth(i).click()
  const sample = async (i) => {
    const slider = page.getByRole('slider')
    await slider.press('Home')
    for (let j = 0; j < i; j++) await slider.press('ArrowRight')
    await click('이 조건 측정하기')
  }
  const evidence = (setting) => page.getByRole('checkbox', { name: '근거 ' + setting, exact: true })
  const answer = async (a, wrong = false) => {
    if (a.kind === 'calculate') {
      await page.getByLabel('숫자 답').fill(String(a.answer + (wrong ? 1 : 0)))
    } else if (a.kind === 'match') {
      for (const [i, [, s]] of a.pairs.entries()) await el('.scMatch select').nth(i).selectOption(s)
    } else {
      for (const s of a.kind === 'sequence' ? a.steps : a.correct) await click(s)
    }
    await click('답 확인')
  }
  const solve = async (id) => {
    const t = lessons.find((l) => l.topic.id === id).topic
    const guide = guides[id]
    const task = investigation(t, guide)
    await click('자료 탐구하기')
    const panel = el('.scInvestigation')
    assert.equal(await panel.getAttribute('data-investigation'), task.kind)
    if (task.kind === 'measure') {
      assert.equal(await panel.locator('.scEvidence').count(), 0)
      for (const i of task.rows) {
        await sample(i)
        await evidence(t.settings[i]).check()
      }
      await click('근거 확인')
    } else if (task.kind === 'read') {
      for (const i of task.rows) await evidence(t.settings[i]).check()
      await click('근거 확인')
    } else if (task.kind === 'compare') {
      await panel.getByRole('combobox', { name: '조건 A' }).selectOption({ value: String(task.rows[0]) })
      await panel.getByRole('combobox', { name: '조건 B' }).selectOption({ value: String(task.rows[1]) })
      await page.getByText(/두 결과의 차이/).waitFor()
      await click('비교 결과 확인')
    } else if (task.kind === 'predict') {
      assert.equal(await panel.locator('table').count(), 0)
      await click(id === 'light' ? '작아진다' : predictions[actualPrediction(t, task.rows)])
      await click('두 조건 실험하기')
      if (id === 'light') await panel.getByText('예측과 다른 결과가 나왔어요.', { exact: true }).waitFor()
    } else {
      if (id === 'tower') {
        await click(task.plan.choices[1])
        await click('설계대로 실험하기')
        await panel.locator('.warning').waitFor()
      }
      await click(task.plan.choices[0])
      await click('설계대로 실험하기')
    }
    await panel.getByText(/· 관찰 결과/).waitFor()
    await panel.locator('.primary').click()
    await el('.scChallenge').waitFor()
    if (id === 'echo') {
      await answer(guide.activity, true)
      await el('.scChallenge .warning').waitFor()
      await click('힌트')
    }
    await answer(guide.activity)
    await click('탐구 정리')
    await el('.scWriting').first().waitFor()
  }
  await el('.science .mathHero').waitFor()
  assert.match(page.url(), /#science$/)
  assert.equal(await el('[data-topic]').count(), 40)
  await click('과학의 기초')
  assert.equal(await el('[data-topic]').count(), 8)
  await shot('overview', 1280)
  await hero()
  await shot('intro', 1280)
  assert.equal(await el('.scChart button').count(), 0)
  await solve('echo')
  await page.getByText('주제 완료', { exact: true }).waitFor()
  await shot('next', 1280)
  await page.getByRole('button', { name: /다음 주제.*우주를 보는 시간/ }).click()
  await page.getByRole('heading', { name: '우주를 보는 시간', exact: true }).waitFor()
  await page.reload()
  await el('[data-topic="echo"][data-done=true]').waitFor()
  await topic('echo')
  await click('단원 평가')
  const questions = subjects[0].units[0].topics
  for (const [i, t] of questions.entries()) {
    await answer(assessment(t, guides[t.id]).task, i === 0)
    if (i === 0) await page.getByText(/왕복 거리입니다/).waitFor()
    await click(i === questions.length - 1 ? '평가 결과' : '다음 문항')
  }
  await click('오답 다시 풀기')
  await answer(assessment(questions[0], guides[questions[0].id]).task)
  await click('평가 결과')
  await page.getByText('모든 문항을 맞혔습니다.').waitFor()
  await click('평가 닫기')
  for (const id of ['light', 'area', 'resolution', 'spectrum']) {
    await topic(id)
    await solve(id)
    await back()
  }
  await topic('code')
  await solve('code')
  await page.getByRole('button', { name: /통합과학1 목록으로 돌아가기/ }).click()
  await el('.mathHero').waitFor()
  await subject(2)
  await hero()
  await shot('inquiry', 390)
  assert.equal(await page.getByRole('button', { name: '자료 탐구하기', exact: true }).isDisabled(), true)
  await page.getByLabel('가설', { exact: true }).fill('질량이 달라도 시간이 같을 것이다.')
  await page.getByLabel('통제 조건', { exact: true }).fill('높이 20 m')
  await solve('tower')
  assert.equal(await el('.scNext').count(), 0)
  await click('자료가 가설을 뒷받침해요')
  await page.getByLabel('결론', { exact: true }).fill('같')
  assert.equal(await el('.scNext').count(), 0)
  await page.getByLabel('결론', { exact: true }).fill('1 kg과 5 kg 모두 2초였다.')
  await page.reload()
  await topic('tower')
  await page.getByText('주제 완료', { exact: true }).waitFor()
  assert.equal(await page.getByLabel('결론', { exact: true }).inputValue(), '1 kg과 5 kg 모두 2초였다.')
  await shot('phone', 320)
  await page.emulateMedia({ media: 'print' })
  await el('.scReport').waitFor()
  assert.equal(await el('.mathPair').isVisible(), false)
  assert.ok((await page.pdf({ format: 'A4' })).length > 1000)
  await page.emulateMedia({ media: 'screen' })
  await click('다시 실험')
  await click('기록 지우기')
  await back()
  await subject(1)
  await topic('heat')
  await click('자료 탐구하기')
  await sample(0)
  await evidence(0).check()
  await click('근거 확인')
  await el('.scExplain .warning').waitFor()
  await evidence(0).uncheck()
  await sample(2)
  await evidence(10).check()
  await shot('neutralization', 320)
  await page.reload()
  await hero()
  assert.equal(await evidence(10).isChecked(), true)
  assert.equal(await page.getByRole('slider').getAttribute('aria-valuetext'), '10')
  await back()
  await subject(3)
  await shot('list', 320)
  await click('고등수학')
  await el('.mathLab:not(.science)').waitFor()
  assert.match(page.url(), /#math-high$/)
  await click('고등과학')
  await el('.science .mathGrades').waitFor()
  if (process.argv.includes('--all')) {
    const url = page.url()
    await page.close()
    page = await browser.newPage({ viewport: { width: 360, height: 780 } })
    page.setDefaultTimeout(7500)
    page.on('pageerror', (e) => errors.push(String(e)))
    await page.goto(url)
    for (const [i, s] of subjects.entries()) {
      await subject(i)
      for (const u of s.units) {
        for (const t of u.topics) {
          await topic(t.id)
          if (s.inquiry) {
            await page.getByLabel('가설', { exact: true }).fill(t.principle)
            await page.getByLabel('통제 조건', { exact: true }).fill(t.setup)
          }
          try {
            await solve(t.id)
          } catch (error) {
            console.error(t.id, errors, await page.locator('body').innerText())
            throw error
          }
          if (s.inquiry) {
            await click('자료가 가설을 뒷받침해요')
            await page.getByLabel('결론', { exact: true }).fill(t.why)
          }
          await el('.scNext').waitFor()
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), t.id)
          await back()
          await el('[data-topic="' + t.id + '"][data-done=true]').waitFor()
        }
        await topic(u.topics[0].id)
        await click('단원 평가')
        for (const t of u.topics) {
          await answer(assessment(t, guides[t.id]).task)
          await click(t === u.topics.at(-1) ? '평가 결과' : '다음 문항')
        }
        await page.getByText('모든 문항을 맞혔습니다.').waitFor()
        await back()
        console.log('Passed', u.name, u.topics.length)
      }
    }
  }
  assert.deepEqual(errors, [])
  console.log('PASS science overview, five investigation modes, application, assessment and report recovery')
} finally {
  await browser?.close()
  await server.close()
}
