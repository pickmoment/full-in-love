import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync } from 'node:fs'
import { unzipSync, strFromU8 } from 'fflate'
import { decode } from 'fast-png'
import { expedition, sectionsOf } from '../../src/course/foundation.ts'
const dir = 'test-output/lab'
mkdirSync(dir, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({
  viewport: { width: 1366, height: 830 },
  hasTouch: true,
  acceptDownloads: true,
})
const by = (s) => page.locator(s)
const button = (name) => page.getByRole('button', { name, exact: true })
const click = (name) => button(name).click()
const shot = (name) => page.screenshot({ path: dir + '/' + name + '.png' })
const saved = () => by('.save').filter({ hasText: '로컬 저장됨' }).waitFor()
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
page.setDefaultTimeout(8000)
const run = async () => {
  await by('#run').click()
  await by('[data-state=Running]').waitFor()
  await page.waitForTimeout(170)
  assert.equal(await by('.workspace').getAttribute('data-state'), 'Running')
}
try {
  await page.goto(process.env.EDITOR_URL || 'http://localhost:4174/')
  await shot('home')
  await click('기본기 2부 시작')
  await saved()
  const id = await by('.workspace').getAttribute('data-project')
  await click('완성 게임 플레이')
  const demo = page.getByRole('dialog', { name: '완성 게임 · 달 기지 탐사' })
  await demo.locator('[data-state=Running]').waitFor()
  const canvas = demo.locator('canvas')
  const finishPanelPixel = async () => {
    const { width, height, channels, data } = decode(await canvas.screenshot())
    // The completion panel covers this spot above the rover and crystals.
    const offset = (Math.floor(width * 0.25) + width * Math.floor(height * 0.3)) * channels
    return [...data.slice(offset, offset + channels)]
  }
  const sky = await finishPanelPixel()
  await demo.getByLabel('게임 화면', { exact: true }).press('ArrowRight')
  await page.waitForTimeout(3500)
  assert.notDeepEqual(await finishPanelPixel(), sky)
  await canvas.click()
  await page.waitForTimeout(200)
  assert.deepEqual(await finishPanelPixel(), sky)
  await shot('completed-game-preview')
  await click('수업으로 돌아가기')
  await demo.waitFor({ state: 'hidden' })
  assert.equal(await by('.workspace').getAttribute('data-project'), id)
  assert.equal(await by('.workspace').getAttribute('data-state'), 'Idle')
  await click('실습 시작 화면 실행')
  await by('.workspace[data-state=Running]').waitFor()
  assert.equal(await button('확인했어요 · 다음 단계').count(), 0)
  await click('수업 목록')
  for (const chapter of sectionsOf(expedition))
    await by('.course h3').filter({ hasText: chapter }).first().waitFor()
  await shot('outline')
  await click('돌아가기')
  for (const [position, step] of expedition.entries()) {
    const i = step.original
    console.log(position + 1, step.title)
    await by('.course h2').filter({ hasText: step.title }).waitFor()
    assert.ok((await by('.courseBody > strong').innerText()).includes(step.section))
    assert.match(await by('.labBrief').innerText(), /이번 과제[\s\S]*확인할 결과/)
    assert.equal(await button('코드에 넣기').isVisible(), false)
    if (step.drill) {
      await by('.courseHint summary').click()
      await click('코드에 넣기')
      await click('연습장 검사')
      await click('확인했어요 · 다음 단계')
      continue
    }
    if (i === 6) {
      await by('.trace summary').click()
      assert.match(await by('.taken').innerText(), /서쪽/)
      await click('넓은 조건부터 검사하기')
      assert.match(await by('.taken').innerText(), /중앙/)
      await click('원래 순서로')
      await click('220')
      assert.match(await by('.taken').innerText(), /elseif.*420/)
      await shot('elseif')
      await click('420')
      assert.match(await by('.taken').innerText(), /동쪽/)
      await click('바꿀 부분 선택')
      await page.keyboard.insertText('return "중앙"')
      await run()
      await by('.courseCheck')
        .getByText(/위치 219 .*예상 서쪽 .*실제 중앙/)
        .waitFor()
      assert.equal(await button('확인했어요 · 다음 단계').count(), 0)
      await shot('wrong-sector')
      await click('실행 취소')
    }
    if (i === 11) {
      await by('.trace summary').click()
      assert.match(await by('.trace').innerText(), /while · 0번\s*repeat · 1번/)
      await click('250')
      assert.match(await by('.trace').innerText(), /while · 3번\s*repeat · 3번/)
    }
    assert.equal(await button('코드에 넣기').isVisible(), false)
    await by('.courseHint summary').click()
    await click('코드에 넣기')
    if (i === 0) {
      await click('실행 취소')
      await button('코드에 넣기').waitFor()
      await click('다시 적용')
    }
    await run()
    const screen = by('.screen canvas')
    if (i === 6 || i === 11 || i === 14) {
      await screen.click()
      await page.waitForTimeout(410)
      await shot('step-' + (i + 1))
    }
    if (i === 22) {
      await screen.focus()
      await page.keyboard.press('ArrowRight')
      await page.waitForTimeout(3800)
      await shot('finish')
      assert.match(await by('.rows').innerText(), /점수\s+30\s+남은 수\s+0/)
    }
    if (i === 23) {
      await shot('best')
      const box = await screen.boundingBox()
      await screen.tap({ position: { x: box.width * 0.91, y: box.height * 0.89 } })
      await page.waitForTimeout(1350)
      await shot('touch')
      assert.match(await by('.rows').innerText(), /점수\s+10/)
      await click('2부 마치기')
    } else await click('확인했어요 · 다음 단계')
    if (i === 8) {
      await saved()
      await page.reload()
      await button('2부 11단계 이어하기').waitFor()
      await click('학습 로드맵')
      await by('[data-course=lab] progress[value="10"]').waitFor()
      await shot('roadmap')
      await click('11단계 이어하기')
      assert.equal(await by('.workspace').getAttribute('data-project'), id)
    }
  }
  await saved()
  await click('내 게임 내보내기')
  const download = page.waitForEvent('download')
  await by('dialog .choice').filter({ hasText: '실행용 .love' }).click()
  await (await download).saveAs(dir + '/lab.love')
  const files = unzipSync(readFileSync(dir + '/lab.love'))
  assert.ok(files['station.lua'] && files['rules.lua'] && strFromU8(files['main.lua']).includes('elseif'))
  await button('1과정 · 성층권 반사대 시작').waitFor()
  await page.getByText('이전 연습 과정', { exact: true }).click()
  await click('1과정 · 별콩 잡기 시작')
  await by('.course h2').filter({ hasText: '별콩을 화면에 띄워요' }).waitFor()
  assert.notEqual(await by('.workspace').getAttribute('data-project'), id)
  await saved()
  await click('프로젝트 목록')
  await click('완성작')
  await by('.finishedGames button').filter({ hasText: '달 기지 탐사' }).waitFor()
  await page.setViewportSize({ width: 390, height: 844 })
  await click('프로젝트')
  await shot('mobile')
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  assert.deepEqual(errors, [])
  console.log('Lab passed')
} catch (e) {
  console.log(await by('.rows').allInnerTexts(), await by('.courseCheck').allInnerTexts(), errors)
  await shot('failure')
  throw e
} finally {
  await browser.close()
}
