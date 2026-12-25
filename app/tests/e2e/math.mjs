import { chromium } from 'playwright'
import { preview } from 'vite'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import { cases, names, hasGrid } from '../../src/math/inquiry.ts'
import { direction } from '../../src/math/comparisons.ts'
import { assessment } from '../../src/math/assessment.ts'
import { display, dialText, resultText } from '../../src/math/lesson.ts'
const high = process.argv.includes('--high')
import { curriculum as middle } from '../../src/math/middle/curriculum.ts'
import { curriculum as upper } from '../../src/math/high/curriculum.ts'
import { missions } from '../../src/math/boards.ts'
import { allLessons, exercises } from '../../src/math/course.ts'
const curriculum = high ? upper : middle
const lessons = allLessons(curriculum).filter((l) =>
  process.argv.includes('--pilot')
    ? ['lcm', 'limit', 'tangent', 'induction', 'conditional', 'expectation'].includes(l.id)
    : process.argv.includes('--all') ||
      !l.model ||
      [
        'prime',
        'polySum',
        'times',
        'polyProduct',
        'lcm',
        'coprime',
        'induction',
        'binDist',
        'rational',
        'quadrant',
      ].includes(l.id),
)
const school = high ? '고' : '중'
const chunk = high ? 'math-high' : 'math-middle'
const dir = 'test-output/' + chunk
mkdirSync(dir, { recursive: true })
const server = await preview({
  build: { outDir: process.env.MATH_DIST ?? 'dist' },
  preview: { host: '127.0.0.1', port: 0 },
})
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
const checkPlane = async (id) => {
  const { dx, dy, clipped, slope } = await el('.mathPaper .mathDiagram').evaluate((svg) => {
    const rect = (selector) => svg.querySelector(selector).getBoundingClientRect()
    const bounds = rect('[data-plane]')
    const dx = rect('[data-x="1"]').x - rect('[data-x="0"]').x
    const dy = rect('[data-y="0"]').y - rect('[data-y="1"]').y
    const clipped = [...svg.querySelectorAll('[data-plot] circle')].some((dot) => {
      const box = dot.getBoundingClientRect()
      return (
        box.left < bounds.left ||
        box.top < bounds.top ||
        box.right > bounds.right ||
        box.bottom > bounds.bottom
      )
    })
    const points = svg.querySelector('[data-plot] polyline')?.points
    const first = points?.[0],
      last = points?.[points.length - 1]
    const slope = first && (first.y - last.y) / (last.x - first.x)
    return { dx, dy, clipped, slope }
  })
  assert.ok(dx > 0 && Math.abs(dx - dy) < 0.01, id + ' grid ' + dx + ' × ' + dy)
  assert.ok(!clipped, id + ' marker outside plot')
  if (id === 'system') assert.ok(Math.abs(slope - 1) < 1e-5)
}
const submit = async (n) => {
  await el('.mathInput input').fill(String(n))
  await click('답 확인')
}
async function playCards(l) {
  const options = el('.mathCases button')
  const bank = cases(l)
  const rows = (
    await options.locator('div').evaluateAll((ds) => ds.map((d) => d.firstChild.textContent))
  ).map((label) => bank.find((r) => r.label === label))
  assert.equal(rows.length, bank.length)
  assert.ok(rows.every(Boolean))
  if (l.activity === 'repair') {
    const records = await options.locator('small').allTextContents()
    const wrong = rows.findIndex((r, i) => records[i] !== resultText(l, r.value))
    assert.notEqual(wrong, -1)
    await options.nth((wrong + 1) % rows.length).click()
    await el('.mathQuestion .warning').waitFor()
    await options.nth(wrong).click()
    await submit(display(rows[wrong].value))
    await click('풀이 마치기')
    return
  }
  const sorted = [...rows].sort((a, b) => a.value - b.value)
  for (const [i, r] of sorted.entries()) {
    const prompt = l.activity === 'match' ? await el('.mathTarget').innerText() : ''
    const wanted = l.activity === 'match' ? rows.find((row) => prompt.endsWith(resultText(l, row.value))) : r
    const k = rows.indexOf(wanted)
    assert.notEqual(k, -1)
    if (!i) {
      await options.nth((k + 1) % rows.length).click()
      await el('.mathQuestion .warning').waitFor()
      await layout()
    }
    await options.nth(k).click()
    assert.ok(await options.nth(k).isDisabled())
  }
  await click('목표에 도전하기')
}
try {
  await page.goto('http://127.0.0.1:' + server.httpServer.address().port + '/')
  assert.deepEqual(mathChunks(), [])
  await click(school + '등수학')
  await el('.mathUnits:not(.mathAssess,.mathMissions)').waitFor()
  assert.deepEqual(mathChunks(), [chunk])
  assert.equal(new URL(page.url()).hash, high ? '#math-high' : '#math')
  await shot('home')
  if (process.argv.includes('--design')) {
    for (const [g, id, values, action] of high
      ? [
          [1, 'tangent', [[4, -1]], '혜성 발사'],
          [2, 'expectation', [[5, 20]], '100번 뽑고 평가하기'],
        ]
      : [
          [
            0,
            'lcm',
            [
              [3, 8],
              [6, 8],
            ],
            '종 울리기',
          ],
          [1, 'limit', [[3, 3]], '공원 출발'],
        ]) {
      await grade(g)
      const entry = el('[data-design="' + id + '"]')
      await entry.click()
      await page.setViewportSize({ width: 360, height: 780 })
      await click(action)
      const range = el('.mathQuestion > label input[type=range]')
      for (const pair of values) {
        await range.first().fill(String(pair[0]))
        await range.last().fill(String(pair[1]))
        await click(action)
      }
      await el('[aria-label="적용 답"]').fill('0')
      await click('답 확정')
      await el('.mathWhy .mathFilters button').first().click()
      await click('첫 답 기록')
      await page.getByText(/직후 · 오답/).waitFor()
      await layout()
      await page.reload()
      await entry.click()
      await page.getByText(/직후 · 오답/).waitFor()
      await click(school + (g + 1) + ' 목록')
    }
    assert.deepEqual(errors, [])
  } else if (process.argv.includes('--assess')) {
    for (const [g, units] of curriculum.entries()) {
      await grade(g)
      await page.setViewportSize({ width: 360, height: 780 })
      for (let i = 0; i <= units.length; i++) {
        const entry = el('[data-quiz="' + i + '"]')
        const topics = units[i]?.lessons ?? units.flatMap((u) => u.lessons.slice(0, 2))
        if (i < units.length) {
          await el('.mathFilters button')
            .nth(i + 1)
            .click()
          assert.equal(await el('[data-topic]').count(), topics.length)
        }
        await entry.click()
        let retry
        for (const [j, l] of topics.entries()) {
          const q = await el('.mathQuestion form p').first().textContent()
          const task = assessment(l, i === units.length ? 2 : 0)
          assert.equal(task[0], q, l.id)
          if (!j) {
            retry = task
            await submit('1/0')
            await page.getByText('입력 형식을 확인하세요.').waitFor()
            await submit(display(task[1] + 1))
          } else await submit(display(task[1]))
          await click('다음으로')
        }
        const score = Math.round((100 * (topics.length - 1)) / topics.length) + '%'
        assert.ok((await el('.mathQuestion h3').innerText()).includes(score))
        await click('오답 1개 다시 풀기')
        assert.equal(await el('.mathQuestion form p').first().textContent(), retry[0])
        await submit(display(retry[1]))
        await click('다음으로')
        await page.getByText('오답 풀이 완료', { exact: true }).waitFor()
        await click('다른 상황 1문제 풀기')
        const other = assessment(topics[0], i === units.length ? 3 : 1)
        assert.equal(await el('.mathQuestion form p').first().textContent(), other[0])
        await submit(display(other[1]))
        await click('다음으로')
        await page.getByText('다른 상황 풀이 완료', { exact: true }).waitFor()
        await click('목록으로')
        await page.reload()
        const record = await entry.innerText()
        assert.ok(
          record.includes(score) &&
            record.includes(topics[0].title) &&
            record.includes('다른 상황에서 해결 1/1'),
          record,
        )
        await layout()
        console.log('Passed assessment', g + 1, i)
      }
    }
    assert.deepEqual(errors, [])
  } else {
    let planes = 0
    for (const [i, l] of lessons.entries()) {
      if (process.argv.includes('--games')) break
      const g = curriculum.findIndex((units) => units.some((u) => u.lessons.includes(l)))
      await grade(g)
      await el('[data-topic="' + l.id + '"]').click()
      await el('.mathPaper .mathDiagram').waitFor()
      const concept = el('.mathConcept')
      assert.deepEqual(await concept.locator('dd').allTextContents(), l.concept)
      assert.ok(await concept.locator('dl').isVisible())
      const graph = !l.model && (await el('[data-plane]').count())
      if (graph) {
        planes++
        await checkPlane(l.id)
      }
      if (['quadrant', 'rational'].includes(l.id)) {
        await el('.mathExample summary').filter({ hasText: '좌표 찍기' }).click()
        await el('[aria-label="좌표 답"]').fill(l.id === 'quadrant' ? '(-1, -1)' : '(3,2)')
        await click('좌표 확인')
        await page.getByText('정확한 위치예요!').waitFor()
      }
      if (['chance', 'binDist'].includes(l.id)) {
        await el('.mathExample summary').filter({ hasText: '확률 실험' }).click()
        await click('1,000회 시행')
        await page.getByText(/1000회 중/).waitFor()
      }
      await shot(l.id)
      await page.setViewportSize({ width: 360, height: 780 })
      await layout()
      const range = el('.mathPair input[type=range]')
      const [[, x0, x1, x], [, y0, y1, y]] = l.dials
      if (l.id === 'polySum') {
        const equations = el('.mathPolySum strong')
        assert.deepEqual(await equations.allTextContents(), ['y = 3x² + 3x', 'y = −2x² − x', 'y = x² + 2x'])
        assert.equal(await el('[data-plot] circle').count(), 3)
        await range.last().fill('-3')
        assert.equal(await equations.last().textContent(), 'y = 2x')
        assert.match(await el('.mathPolyValues').textContent(), /6 \+ \(−4\) = 2/)
        await layout()
        await shot('polySum-line')
        await range.last().fill('-4')
        assert.equal(await equations.last().textContent(), 'y = −x² + 2x')
        await range.first().fill('0')
        await range.last().fill('0')
        assert.deepEqual(await equations.allTextContents(), ['y = 3x', 'y = −x', 'y = 2x'])
        for (const n of [-4, 4]) {
          await range.first().fill(String(n))
          await range.last().fill(String(n))
          await checkPlane(l.id)
        }
        await click('초기화')
      }
      if (graph) {
        for (const [a, b] of [
          [x0, y0],
          [x0, y1],
          [x1, y1],
          [x1, y0],
          [x, y],
        ]) {
          await range.first().fill(String(a))
          await range.last().fill(String(b))
          await checkPlane(l.id)
        }
      }
      assert.deepEqual(
        await el('.mathPanel label').allTextContents(),
        l.dials.map((d) => dialText(d, d[3])),
      )
      assert.equal(
        await el('.mathExplore')
          .innerText()
          .then((s) => s.endsWith(l.explore)),
        true,
      )
      assert.ok((await el('.mathWhy').innerText()).includes(l.why))
      const action = l.activity === 'predict' ? l.metric + ' 예측하기' : names[l.activity]
      const advance = page.getByRole('button', { name: action, exact: true })
      const conditions = l.predict.map((n, i) => dialText(l.dials[i], n)).join(' · ')
      if (l.activity === 'predict') {
        assert.ok((await el('.mathPrediction').innerText()).endsWith(conditions))
      } else assert.equal(await el('.mathPrediction').count(), 0)
      await click('초기화')
      assert.ok(await advance.isDisabled())
      await click('현재 값을 기준으로 설정')
      await range.first().fill(String(x === x0 ? x1 : x0))
      assert.match(await el('.mathCompare').innerText(), /기준값/)
      await layout()
      if (display(l.value(x === x0 ? x1 : x0, y)) === display(l.value(x, y))) {
        assert.ok(await advance.isDisabled())
        const other = cases(l).find((r) => r.shown !== display(l.value(x, y)))
        await range.first().fill(String(other.point[0]))
        await range.last().fill(String(other.point[1]))
      }
      assert.ok(await advance.isDisabled())
      if (l.id === 'lcm') await click('더 빨리 열린다')
      if (l.id === 'tangent') await click('기울기의 부호만 다르고 절편은 같다')
      await el('[data-record="0"]').click()
      await el('[data-record="1"]').click()
      await el('[data-change="' + direction(l) + '"]').click()
      await advance.click()
      assert.ok(await concept.locator('dl').isHidden())
      if (!i) {
        await concept.locator('summary').click()
        assert.ok(await concept.locator('dl').isVisible())
        await concept.locator('summary').click()
      }
      if (l.activity !== 'predict') await playCards(l)
      else {
        assert.equal(await el('.mathQuestion h3').innerText(), action)
        assert.ok((await el('.mathQuestion form').innerText()).includes(conditions))
        assert.equal(await el('.mathQuestion strong').innerText(), l.question)
        const prompt = await el('.mathQuestion').innerText()
        for (const [j, n] of l.predict.entries()) assert.ok(prompt.includes(dialText(l.dials[j], n)))
        if (i === 0) {
          const mistakes = () =>
            page.evaluate(
              (key) => {
                const data = JSON.parse(localStorage.getItem(key))
                return data.cards[data.last].mistakes
              },
              high ? 'full-in-love.math.high.v1' : 'full-in-love.math.v1',
            )
          await submit('4개')
          assert.match(await el('.mathQuestion .error').innerText(), /입력 형식/)
          assert.equal(await mistakes(), 0)
          await submit(123)
          await el('.mathQuestion .error').waitFor()
          assert.equal(await mistakes(), 1)
          await page.reload()
          await click('이어서 학습')
        }
        await submit(display(l.value(...l.predict)))
        assert.equal(await el('.mathQuestion strong').innerText(), resultText(l, l.value(...l.predict)))
        await click(l.trap)
        await el('.mathQuestion .warning').waitFor()
        assert.ok((await el('.mathQuestion .warning').innerText()).includes(l.rule))
        assert.match(await el('.mathOption:disabled').innerText(), /오답/)
        if (i === 0) await shot('feedback')
        await layout()
        await click(l.rule)
      }
      assert.ok((await el('.mathPanel h3').innerText()).includes(resultText(l, l.goal)))
      if (l.id === 'polySum') assert.equal(await el('.mathPolySum').count(), 0)
      await click('목표 확인')
      await el('.mathPanel .warning').waitFor()
      let pair
      for (let a = x0; a <= x1; a++)
        for (let b = y0; b <= y1; b++) if (Math.abs(l.value(a, b) - l.goal) < 1e-8) pair = [a, b]
      if (hasGrid(l)) {
        assert.ok((await el('.mathGrid').innerText()).match(/큼|작음/))
        await layout()
        await click(pair.map((n, i) => dialText(l.dials[i], n)).join(', '))
      } else {
        await range.first().fill(String(pair[0]))
        await range.last().fill(String(pair[1]))
      }
      await click('목표 확인')
      await click('혼자 풀기')
      if (l.id === 'induction') {
        await click('n=1이면 2=1×2이다.')
        await click('k(k+1)+2(k+1)=(k+1)(k+2)를 보인다.')
        await click('임의의 k에서 k+1로 넘어가는 근거가 빠졌다.')
      }
      assert.equal(await el('.mathQuestion form p').first().textContent(), l.transfer[0])
      await submit(display(l.transfer[1]))
      await click('풀이 마치기')
      await click('복습 문제')
      await submit(display(l.id === 'lcm' ? 36 : l.problems[1][1]))
      await click('풀이 마치기')
      await layout()
      await click(school + (g + 1) + ' 목록')
      await page.setViewportSize({ width: 1280, height: 875 })
      console.log('Passed', l.id)
    }
    // The three grades share one course chunk. The runtime stays out of the experiments.
    if (!process.argv.includes('--games') && !process.argv.includes('--pilot'))
      assert.equal(planes, high ? 14 : 5)
    assert.deepEqual(mathChunks(), [chunk])
    assert.ok(!scripts.has('game') && !scripts.has('codemirror'))
    if (!process.argv.includes('--games') && !process.argv.includes('--pilot')) {
      await grade(0)
      const unit = curriculum[0][0]
      const topic = unit.lessons.find((l) => l.model)
      await el('[data-topic="' + topic.id + '"]').click()
      const problems = exercises(topic)
      await click('집중 연습 ' + problems.length + '문제')
      for (const [, answer] of problems) {
        await submit(display(answer))
        await click('다음으로')
      }
      assert.match(await el('.mathQuestion').innerText(), /100%/)
      await click('목록으로')
      await el('[data-quiz="0"]').click()
      for (const l of unit.lessons) {
        const q = await el('.mathQuestion form p').first().textContent()
        const task = assessment(l)
        assert.equal(task[0], q)
        await submit(display(task[1]))
        await click('다음으로')
      }
      await click('목록으로')
      await page.reload()
      assert.match(await el('[data-quiz="0"]').innerText(), /100%/)
    }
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
    for (let i = 0; i < 3 && !process.argv.includes('--pilot'); i++) {
      await grade(i)
      for (const [mode, mission] of missions(curriculum[i], school, i + 1).entries()) {
        const entry = el('[data-mission="' + mode + '"]')
        await entry.click()
        for (const [r, l] of mission.levels.entries()) {
          const buttons = el('.mathTiles button')
          await buttons.first().waitFor()
          if (!r) {
            await page.setViewportSize({ width: 360, height: 780 })
            await layout()
          }
          const values = (await buttons.allTextContents()).map((label) => {
            const [a, b] = [...label.matchAll(/= (-?\d+)/g)].map((m) => Number(m[1]))
            return l.value(a, b)
          })
          const [target, high] = [
            ...(await el('.mathQuestion p.mathLabel').innerText()).matchAll(/-?\d+/g),
          ].map((m) => Number(m[0]))
          let picks = []
          const sorted = values.map((_, k) => k).sort((x, y) => values[x] - values[y])
          if (mission.mode === 'order') picks = sorted
          else if (mission.mode === 'target') picks = [values.indexOf(target)]
          else if (mission.mode === 'median') picks = [sorted[2]]
          else if (mission.mode === 'interval')
            picks = sorted.filter((k) => values[k] > target && values[k] < high)
          else {
            for (let j = 0; j < values.length; j++) {
              const k = values.findIndex(
                (v, k) =>
                  k !== j && (mission.mode === 'gap' ? Math.abs(v - values[j]) : v + values[j]) === target,
              )
              if (k >= 0) {
                picks = [j, k]
                break
              }
            }
          }
          assert.ok(picks.length && !picks.includes(-1), l.id)
          for (const k of picks) await buttons.nth(k).click()
          await click(r === 2 ? '목록으로' : '다음 판')
          if (!r) {
            await page.reload()
            await entry.click()
          }
        }
        assert.match(await entry.innerText(), /완료/)
        console.log('Passed mission', mission.name)
      }
      await page.setViewportSize({ width: 1280, height: 875 })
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
        for (const [k, val] of pair.entries()) {
          assert.ok((await el('.mathCounter span').nth(k).innerText()).endsWith(' = ' + val))
        }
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
    await el('.mathLab[data-school="' + other + '"] .mathUnits:not(.mathAssess,.mathMissions)').waitFor()
    assert.equal(new URL(page.url()).hash, high ? '#math' : '#math-high')
    assert.equal(await el('.mathUnits [data-done=true]').count(), 0)
    assert.match(await el('.mathGameEntry').innerText(), /0 \/ 3/)
    await click(school + '등수학')
    await el('.mathLab[data-school="' + school + '"] .mathUnits:not(.mathAssess,.mathMissions)').waitFor()
    if (!process.argv.includes('--pilot')) assert.match(await el('.mathGameEntry').innerText(), /완료/)
    await click('프로젝트')
    await page.getByRole('heading', { name: '나만의 게임 만들기' }).waitFor()
    assert.equal(new URL(page.url()).hash, '')
    assert.deepEqual(errors, [])
  }
} catch (e) {
  console.error(errors, await page.locator('body').innerText())
  await shot('failure')
  throw e
} finally {
  await browser.close()
  await server.close()
}
