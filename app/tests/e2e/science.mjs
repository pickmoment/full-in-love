import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { subjects, guides, lessons, storageKey } from '../../src/science/course.ts'
import { actualPrediction, investigation, predictions } from '../../src/science/investigations.ts'
import { assessment } from '../../src/science/assessment.ts'
import { transferDelay } from '../../src/science/game-model.ts'
import { applications, reasonNames } from '../../src/science/game-study.ts'

const dir = 'test-output/science'
mkdirSync(dir, { recursive: true })
const server = process.env.EDITOR_URL ? null : await preview({ preview: { host: '127.0.0.1', port: 0 } })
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
  await page.goto(process.env.EDITOR_URL ?? 'http://127.0.0.1:' + server.httpServer.address().port + '/')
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
  const pause = async (game, retries, voluntary) => {
    await game.getByText('나의 도전 기록', { exact: true }).click()
    await game
      .getByText(`실패 후 조건을 바꾼 재도전 ${retries}회 · 성공 후 다른 조건으로 시험 ${voluntary}회`, {
        exact: true,
      })
      .waitFor()
    await game.getByRole('textbox', { name: '멈춘 이유 (선택)' }).fill('비교를 마쳐서 탐구 정리로 이동해요.')
    await click('이유 기록')
  }
  const bike = async () => {
    const game = el('[data-science-game=brake]')
    await game.waitFor()
    await shot('braking', 320)
    await click('8 m/s')
    await click('달리기')
    await game.getByText(/정지선을 9 m 지났어요/).waitFor()
    await click('6 m/s')
    await click('다시 달리기')
    await game.getByText(/반응 6 m \+ 제동 9 m = 정지 거리 15 m/).waitFor()
    await click('다음 구간')
    await click('달리기')
    await game.getByText(/정지선을 6 m 지났어요/).waitFor()
    await click('4 m/s')
    await click('다시 달리기')
    await game.getByText(/반응 8 m \+ 제동 4 m = 정지 거리 12 m/).waitFor()
    await click('두 구간 완료')
    await game.getByText(/자유 주행/).waitFor()
    await game.getByText('내 게임 만들기 · 정지선 도전', { exact: true }).waitFor()
    await click('달리기')
    await game.getByRole('slider', { name: /정지선 거리/ }).press('ArrowRight')
    await click('달리기')
    await pause(game, 2, 1)
    await click('탐구 정리')
  }
  const city = async () => {
    const game = el('[data-science-game=city]')
    await game.waitFor()
    await shot('city-power', 320)
    for (let i = 0; i < 3; i++) {
      await click('전력 보내기')
      if (i < 2) await click('다음 시간대')
    }
    await game.getByText(/전기 1 kWh가 부족해 불이 꺼졌어요/).waitFor()
    await click('계획 다시 짜기')
    const supply = async (backupPhase) => {
      for (let phase = 0; phase < 4; phase++) {
        if (phase === 1) await game.getByRole('checkbox', { name: /저녁 물 펌프/ }).check()
        if (phase === backupPhase) await game.getByRole('checkbox', { name: /예비 전력/ }).check()
        await click('전력 보내기')
        if (phase < 3) await click('다음 시간대')
      }
      await game.getByText(/모든 시간대에 전기를 공급했어요/).waitFor()
    }
    await supply(3)
    await click('새 예보 받기')
    await supply(2)
    await click('이틀 운영 완료')
    await game.getByText('자유 운영 예보', { exact: true }).waitFor()
    await click('맑은 낮, 바람이 약한 밤')
    await supply(3)
    await pause(game, 1, 1)
    await click('탐구 정리')
  }
  const checkpoint = async (id, when, choice, reason) => {
    const item = applications[id][when]
    if (when === 'immediate') await page.getByText('수업 직후 새 상황에 적용 (선택)', { exact: true }).click()
    await click(item.answers[choice])
    assert.equal(await page.getByRole('button', { name: item.reasons[reason], exact: true }).count(), 0)
    await click('답 확정')
    await click(item.reasons[reason])
    await click('첫 답과 근거 기록')
    await page
      .getByText(`첫 답 ${choice === item.correct ? '정답' : '오답'} · ${reasonNames[reason]}`, {
        exact: true,
      })
      .waitFor()
  }
  const advanceWeek = async (id) => {
    await page.evaluate(
      ({ storageKey, transferDelay, id }) => {
        const book = JSON.parse(localStorage.getItem(storageKey))
        book.notes[id].gamePassedAt = Date.now() - transferDelay - 1000
        localStorage.setItem(storageKey, JSON.stringify(book))
      },
      { storageKey, transferDelay, id },
    )
    await page.reload()
    await topic(id)
  }
  const submitReport = async (conclusion) => {
    await click('자료가 가설을 뒷받침해요')
    const citations = el('.scCitations input')
    for (let i = 0; i < Math.min(2, await citations.count()); i++) await citations.nth(i).check()
    await page.getByLabel('결론', { exact: true }).fill(conclusion)
    await page.getByLabel('한계와 오차', { exact: true }).fill('지정된 모형에서 비교했어요.')
    await click('보고서 작성 완료')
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
    if (id === 'brake') await bike()
    else if (id === 'battery') await city()
    else {
      await el('.scChallenge').waitFor()
      if (id === 'echo') {
        await answer(guide.activity, true)
        await el('.scChallenge .warning').waitFor()
        await click('힌트')
      }
      await answer(guide.activity)
      await click('탐구 정리')
    }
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
  await page.getByText('첫 시도 정답 7 / 8', { exact: true }).waitFor()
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
  await page.getByLabel('가설', { exact: true }).fill('?')
  await page.getByLabel('통제 조건', { exact: true }).fill('?')
  assert.equal(await page.getByRole('button', { name: '자료 탐구하기', exact: true }).isDisabled(), true)
  await page.getByLabel('가설', { exact: true }).fill('질량이 달라도 시간이 같을 것이다.')
  await page.getByLabel('통제 조건', { exact: true }).fill('높이 20 m')
  await solve('tower')
  assert.equal(await el('.scNext').count(), 0)
  await click('자료가 가설을 뒷받침해요')
  await page.getByLabel('결론', { exact: true }).fill('같')
  assert.equal(await el('.scNext').count(), 0)
  await submitReport('1 kg과 5 kg 모두 2초였다.')
  await el('.scCitations').getByText('근거 검토 대기', { exact: true }).waitFor()
  await page.getByRole('checkbox', { name: /인용한 값이 결론을 뒷받침하는지/ }).check()
  await page.reload()
  await topic('tower')
  await page.getByText('주제 완료', { exact: true }).waitFor()
  assert.equal(await page.getByLabel('결론', { exact: true }).inputValue(), '1 kg과 5 kg 모두 2초였다.')
  await el('.scCitations').getByText('근거 자기 검토 기록', { exact: true }).waitFor()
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
  await topic('battery')
  await solve('battery')
  await page.getByRole('heading', { name: '7일 뒤 새 상황에 적용' }).waitFor()
  await page.getByText(/에 새 문제가 열려요/).waitFor()
  await checkpoint('battery', 'immediate', 0, 2)
  await advanceWeek('battery')
  await page.getByText('수업 직후 새 상황에 적용 (선택)', { exact: true }).click()
  await page.getByText('첫 답 오답 · 관찰과 원리 연결', { exact: true }).waitFor()
  await checkpoint('battery', 'delayed', 1, 1)
  await click('다시 풀기')
  await click(applications.battery.delayed.answers[0])
  await click('다시 답 확인')
  await page.getByText(/해설을 본 뒤 다른 조건의 판단을 고쳤어요/).waitFor()
  await page.getByText('첫 답 오답 · 관찰 사실', { exact: true }).waitFor()
  await back()
  await subject(3)
  await topic('brake')
  await page.getByLabel('가설', { exact: true }).fill('속력을 줄이면 정지 거리가 짧아진다.')
  await page.getByLabel('통제 조건', { exact: true }).fill('같은 노면에서 제동한다.')
  await solve('brake')
  await checkpoint('brake', 'immediate', 1, 1)
  await submitReport('속력이 낮을 때 정지 거리가 더 짧았어요.')
  await page.getByText('주제 완료', { exact: true }).waitFor()
  await advanceWeek('brake')
  await checkpoint('brake', 'delayed', 2, 0)
  await page.getByText('나의 도전 기록', { exact: true }).click()
  assert.equal(
    await page.getByRole('textbox', { name: '멈춘 이유 (선택)' }).inputValue(),
    '비교를 마쳐서 탐구 정리로 이동해요.',
  )
  await back()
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
          if (s.inquiry) await submitReport(t.why)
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
  console.log('PASS science investigations, assessments, report recovery, two games and delayed transfer')
} finally {
  await browser?.close()
  await server?.close()
}
