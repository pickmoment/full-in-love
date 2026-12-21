import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import { assetSteps } from '../../src/course/asset-practice.ts'
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 1366, height: 830 } })
page.setDefaultTimeout(8000)
const base = process.env.EDITOR_URL || 'http://localhost:4174/'
const click = (name) => page.getByRole('button', { name, exact: true }).click()
const course = page.locator('.course')
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
mkdirSync('test-output/assets', { recursive: true })
try {
  await page.goto(base)
  await click('게임 제작 과정')
  await click('기본기 3부 시작')
  for (const [i, step] of assetSteps.entries()) {
    await course.getByRole('heading', { name: step.title, exact: true }).waitFor()
    console.log(step.title)
    if (!step.path) break
    await click('프리셋 적용')
    await course.locator('.passed').waitFor()
    if (i === 0) {
      await page.locator('.studio summary').filter({ hasText: '이동' }).click()
      await click('오른쪽 90°')
      await click('실행 취소')
      await page.screenshot({ path: 'test-output/assets/editor.png' })
    }
    if (i === 3) await click('반음 올리기')
    await click('다음 · ' + assetSteps[i + 1].title)
    if (i === 1) {
      await page.locator('.save').filter({ hasText: '로컬 저장됨' }).waitFor()
      await page.reload()
      await click('게임 제작 과정')
      await click('3단계 이어하기')
      const preset = page.getByLabel('교체할 프리셋', { exact: true })
      await click('이전 단계')
      assert.equal(await preset.inputValue(), assetSteps[1].preset)
      await page.setViewportSize({ width: 390, height: 844 })
      await click('수업')
      await click('이전 단계')
      await course.getByRole('heading', { name: assetSteps[0].title }).waitFor()
      assert.ok(await course.getByRole('button', { name: '이전 단계' }).isDisabled())
      assert.equal(await preset.inputValue(), assetSteps[0].preset)
      await course.screenshot({ path: 'test-output/assets/mobile-review.png' })
      await click('다음 단계')
      assert.equal(await preset.inputValue(), assetSteps[1].preset)
      await click('현재 진도로 돌아가기')
      assert.equal(await preset.inputValue(), assetSteps[2].preset)
      await page.setViewportSize({ width: 1366, height: 830 })
    }
  }
  await click('현재 게임 실행')
  await course.locator('.passed').waitFor()
  await page.screenshot({ path: 'test-output/assets/game.png' })
  await click('기본기 3부 마치기')
  await course.getByRole('button', { name: '이전 단계' }).click()
  await course.getByRole('heading', { name: assetSteps.at(-1).title }).waitFor()
  await click('완료 화면')
  await click('1과정 · 성층권 반사대 시작')
  await course.getByText('연습판에서 조작 익히기').waitFor()
  assert.deepEqual(errors, [])
} catch (e) {
  console.log(await course.allTextContents(), errors)
  await page.screenshot({ path: 'test-output/assets/failure.png' })
  throw e
} finally {
  await browser.close()
}
