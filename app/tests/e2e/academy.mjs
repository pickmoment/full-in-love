import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import { academy } from '../../src/course/academy/index.ts'
import { decode } from 'fast-png'

const dir = 'test-output/academy'
mkdirSync(dir, { recursive: true })
const url = process.env.EDITOR_URL || 'http://localhost:4174/'
const browser = await chromium.launch({ channel: 'chrome' })
const failed = []
const ids = process.argv.slice(2)
try {
  for (const id of ids.length
    ? ids
    : ['gallery', 'vault', 'tunnel', 'motion', 'routes', 'systems', 'swarm', 'transfer']) {
    const page = await browser.newPage({ viewport: { width: 1366, height: 840 } })
    page.setDefaultTimeout(10000)
    const errors = []
    page.on('pageerror', (e) => errors.push(String(e)))
    const by = (s) => page.locator(s)
    const click = (name) => page.getByRole('button', { name, exact: true }).click()
    const course = academy[id]
    const run = async () => {
      await by('#run').click()
      await by('.workspace[data-state=Running]').waitFor()
    }
    try {
      await page.goto(url)
      await click('게임 제작 과정')
      if (id === 'gallery') {
        await page.setViewportSize({ width: 390, height: 844 })
        await click('3D 기본기')
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
        await page.screenshot({ path: dir + '/mobile.png' })
        await page.setViewportSize({ width: 1366, height: 840 })
      }
      const row = by('[data-course=' + id + ']')
      await row.locator('button').last().click()
      if (id === 'tunnel') {
        await by('.projection summary').click()
        const diagram = by('.projection')
        assert.match(await diagram.locator('output').innerText(), /130px/)
        await diagram.locator('input').first().fill('8')
        assert.match(await diagram.locator('output').innerText(), /65px/)
        await click('실험 초기화')
        assert.ok((await diagram.locator(':scope > svg').boundingBox()).height > 80)
        assert.ok((await diagram.locator('svg svg').boundingBox()).width > 95)
        await page.screenshot({ path: dir + '/projection.png' })
      }
      await click('완성 게임 플레이')
      const demo = by('dialog [data-state=Running] canvas')
      await demo.waitFor()
      await demo.screenshot({ path: dir + '/' + id + '-demo.png' })
      await click('수업으로 돌아가기')
      for (const [i, s] of course.lessons.entries()) {
        console.log(id, i + 1, s.title)
        await by('.course h2').filter({ hasText: s.title }).waitFor()
        if (i === 0) {
          await run()
          assert.equal(await by('.courseCheck .passed').count(), 0)
        }
        if (id === 'gallery' && i === 3) {
          await click('바꿀 부분 선택')
          await page.keyboard.insertText('return "180.0*p.x"')
          await run()
          await by('.courseCheck .warning').filter({ hasText: '130픽셀' }).waitFor()
          await click('실행 취소')
        }
        if (id === 'motion' && i === 0) {
          await click('바꿀 부분 선택')
          await page.keyboard.insertText('return 0,0')
          await run()
          await by('.courseCheck .warning').filter({ hasText: '왼쪽' }).waitFor()
          await click('실행 취소')
        }
        await by('.courseBody > .courseHint summary').click()
        await click('코드에 넣기')
        await run()
        await by('.courseCheck .passed, .courseCheck .warning').first().waitFor()
        assert.equal(await by('.courseCheck .passed').count(), 1, await by('.courseCheck').innerText())
        const last = i + 1 === course.lessons.length
        if (last) {
          const canvas = by('.screen canvas')
          if (id === 'gallery' || id === 'tunnel' || id === 'transfer') {
            await by('.game .screen').press('Space')
            await page.waitForTimeout(300)
          }
          const image = decode(await canvas.screenshot({ path: dir + '/' + id + '.png' }))
          const { data, width, height, channels } = image
          const colors = new Set()
          let tinted = 0
          for (let y = Math.round(height / 4); y < height * 0.75; y += 3)
            for (let x = Math.round(width / 5); x < width * 0.8; x += 3) {
              const n = (y * width + x) * channels
              colors.add(data[n] * 65536 + data[n + 1] * 256 + data[n + 2])
              if (Math.abs(data[n] - data[n + 2]) > 45) tinted++
            }
          assert.ok(colors.size >= 3, 'scene has visible geometry')
          if (id === 'gallery' || id === 'vault') assert.ok(tinted > 200, '3D mesh has visible vertex colors')
          await page.screenshot({ path: dir + '/' + id + '-work.png' })
        }
        await click(last ? '과정 마치기' : '확인했어요 · 다음 단계')
        if (id === 'routes' && i === 2) {
          await by('.save').filter({ hasText: '로컬 저장됨' }).waitFor()
          await page.reload()
          await click('게임 제작 과정')
          await click('4단계 이어하기')
        }
      }
      await by('.course h2')
        .filter({ hasText: course.title + ' 완료!' })
        .waitFor()
      if (id === 'vault') {
        await click('이 게임의 복사본으로 졸업 프로젝트 시작')
        await by('.course h2').filter({ hasText: '게임을 한 문장으로 정해요' }).waitFor()
        await run()
      }
      assert.deepEqual(errors, [])
      console.log('PASS', id)
    } catch (e) {
      console.log('FAIL', id, String(e).slice(0, 540), errors)
      console.log((await by('body').innerText()).slice(-600))
      await page.screenshot({ path: dir + '/' + id + '-failure.png' })
      failed.push(id)
    } finally {
      await page.close()
    }
  }
  assert.deepEqual(failed, [])
} finally {
  await browser.close()
}
