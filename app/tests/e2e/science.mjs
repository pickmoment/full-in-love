import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { subjects, guides, lessons } from '../../src/science/course.ts'

const dir = 'test-output/science'
mkdirSync(dir, { recursive: true })
const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
let browser
try {
  browser = await chromium.launch({ channel: 'chrome' })
  const page = await browser.newPage()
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
  const mark = async (i) => {
    await el('.scChart button').nth(i).click()
    await click('관찰값 기록')
  }
  const solve = async (id) => {
    const t = lessons.find((l) => l.topic.id === id).topic
    const { evidence, activity: a } = guides[id]
    await click('자료 탐구하기')
    for (const x of evidence) await mark(t.settings.indexOf(x))
    await click('기록 확인')
    await el('.scExplain .primary').click()
    await el('.scChallenge').waitFor()
    if (a.kind === 'calculate') {
      if (id === 'echo') {
        await page.getByLabel('숫자 답').fill('740')
        await click('답 확인')
        await el('.scChallenge .warning').waitFor()
        await click('힌트')
      }
      await page.getByLabel('숫자 답').fill(String(a.answer))
    } else if (a.kind === 'match') {
      for (const [i, [, s]] of a.pairs.entries()) await el('.scMatch select').nth(i).selectOption(s)
    } else {
      for (const s of a.kind === 'sequence' ? a.steps : a.correct) await click(s)
    }
    await click('답 확인')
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
  await el('.scChart button').nth(1).click()
  assert.match(await el('.scFeedback').innerText(), /1,500 × 2/)
  await solve('echo')
  await page.getByText('주제 완료', { exact: true }).waitFor()
  await shot('next', 1280)
  await page.getByRole('button', { name: /다음 주제.*우주를 보는 시간/ }).click()
  await page.getByRole('heading', { name: '우주를 보는 시간', exact: true }).waitFor()
  await page.reload()
  await el('[data-topic="echo"][data-done=true]').waitFor()
  await topic('echo')
  await click('단원 평가')
  const echo = subjects[0].units[0].topics[0]
  for (const [i, t] of subjects[0].units[0].topics.entries()) await click(i ? t.principle : t.misconception)
  await click('오답 다시 풀기')
  await click(echo.principle)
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
  await mark(0)
  await click('기록 확인')
  await el('.scExplain .warning').waitFor()
  await click('기록에서 빼기')
  await mark(2)
  await shot('neutralization', 320)
  await page.reload()
  await hero()
  await el('.scMark').waitFor()
  assert.equal(await el('.scMark').textContent(), '기록에서 빼기')
  await back()
  await subject(3)
  await shot('list', 320)
  await click('고등수학')
  await el('.mathLab:not(.science)').waitFor()
  assert.match(page.url(), /#math-high$/)
  await click('고등과학')
  await el('.science .mathGrades').waitFor()
  assert.deepEqual(errors, [])
  console.log('PASS science overview, lesson stages, five task types, assessment and report recovery')
} finally {
  await browser?.close()
  await server.close()
}
