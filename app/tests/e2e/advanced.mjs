import assert from 'node:assert/strict'
import { mkdirSync, readFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { unzipSync } from 'fflate'
import { decode } from 'fast-png'
import { advanced } from '../../src/course/advanced.ts'

const dir = 'test-output/advanced'
const url = process.env.EDITOR_URL || 'http://localhost:4174/'
mkdirSync(dir, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 1366, height: 830 }, acceptDownloads: true })
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
page.setDefaultTimeout(8500)
const by = (s) => page.locator(s)
const click = (name) => page.getByRole('button', { name, exact: true }).click()
const shot = (name) => page.screenshot({ path: dir + '/' + name + '.png', fullPage: true })
const saved = () => by('.save').filter({ hasText: '로컬 저장됨' }).waitFor()
async function play() {
  await by('#run').click()
  await by('.workspace[data-state=Running]').waitFor()
  await page.waitForTimeout(180)
  assert.equal(await by('.workspace').getAttribute('data-state'), 'Running')
}
async function download(label, name) {
  const event = page.waitForEvent('download')
  await by('dialog .choice').filter({ hasText: label }).click()
  await (await event).saveAs(dir + '/' + name)
}
try {
  await page.goto(url)
  await click('게임 제작 과정')
  await page.getByText('이전 연습 과정', { exact: true }).click()
  await by('[data-course="release"]').waitFor()
  await shot('roadmap')
  await by('[data-course="survival"]').getByRole('button', { name: '시작하기' }).click()
  for (const [id, course] of Object.entries(advanced)) {
    await by('.courseCount').filter({ hasText: course.title }).waitFor()
    if (id !== 'release') {
      await click('완성 게임 플레이')
      const demo = page.getByRole('dialog', { name: '완성 게임 · ' + course.title })
      if (id === 'survival' || id === 'magic') await click('소리와 함께 예제 실행')
      await demo.locator('[data-state=Running] canvas').waitFor()
      await click('수업으로 돌아가기')
      assert.equal(await by('.workspace').getAttribute('data-state'), 'Idle')
    }
    await shot(id + '-start')
    if (id === 'release') {
      await by('.project').click()
      await click('실습 이름 변경')
      await page.getByLabel('실습 이름', { exact: true }).fill('한 번 누르기')
      await click('변경')
    }
    for (const [i, lesson] of course.lessons.entries()) {
      console.log(id, i + 1, lesson.title)
      await by('.course h2').filter({ hasText: lesson.title }).waitFor()
      if (lesson.resource) {
        await page.getByRole('button', { name: /^(장면 배치|반짝임 편집하기|음악 편집하기)/ }).click()
        await by('.studio').waitFor()
        if (id === 'forest') {
          await page.getByLabel('배치 선택').selectOption({ index: 1 })
          for (const [axis, value] of [
            ['X', '120'],
            ['Y', '230'],
          ]) {
            const field = page.getByLabel(axis, { exact: true })
            await field.fill(value)
            await field.press('Enter')
          }
        }
        await click('main.lua 열기')
      }
      if (id === 'release') {
        const editor = by('.cm-content')
        let code = await editor.evaluate((el) => el.cmTile.root.view.state.doc.toString())
        const changes = [
          () => '-- 한 번 누르면 성공\n' + code.replace('안녕, LÖVE!', '한 번 누르기'),
          () => 'local done = false\n' + code + '\nfunction love.mousepressed() done = true end',
          () =>
            code
              .replace('done = true', 'done = not done')
              .replace('"한 번 누르기"', 'done and "성공! 다시 누르기" or "한 번 누르기"'),
          () => code.replace('1, 0.6, 0.75', '1, done and 1 or 0.6, 0.75'),
          () => code.replace('한 번 누르기"', '화면을 한 번 누르기"'),
        ]
        if (changes[i]) {
          await editor.focus()
          await page.keyboard.press('ControlOrMeta+a')
          await page.keyboard.insertText(changes[i]())
        }
      } else if (lesson.code) {
        const insert = page.getByRole('button', { name: '코드에 넣기', exact: true })
        assert.equal(await insert.isVisible(), false)
        if (id === 'forest' && lesson.fn === 'blocked') {
          await click('바꿀 부분 선택')
          await page.keyboard.insertText('return true')
          await play()
          await by('.courseCheck')
            .getByText(/벽 경계 259, 200.*예상 false.*실제 true/)
            .waitFor()
          assert.equal(
            await by('.courseCheck').getByRole('button', { name: '확인했어요 · 다음 단계' }).count(),
            0,
          )
          await click('실행 취소')
        }
        if (lesson.fn === 'record') {
          await by('.courseWhy summary').click()
          await by('.courseWhy')
            .getByText(/getInfo/)
            .waitFor()
          await by('.courseWhy')
            .getByText(/tonumber/)
            .waitFor()
          await shot('filesystem-explanation')
          await by('.courseWhy summary').click()
        }
        await by('.courseHint summary').click()
        await insert.waitFor()
        if (lesson.fn === 'record') {
          await by('.courseHint pre')
            .getByText(/love.filesystem.write/)
            .waitFor()
          await insert.scrollIntoViewIfNeeded()
          await shot('filesystem-example')
        }
        await insert.click()
        assert.equal(await insert.count(), 0)
        if (lesson.fn === 'record') {
          const code = () => by('.cm-content').evaluate((el) => el.cmTile.root.view.state.doc.toString())
          const applied = await code()
          assert.match(applied, /love\.filesystem\.write\("best.txt", tostring\(best\)\)/)
          await click('실행 취소')
          assert.ok(!(await code()).includes('love.filesystem.write'))
          await insert.waitFor()
          await click('다시 적용')
          assert.equal(await code(), applied)
        }
      } else {
        await click('바꿀 부분 선택')
        await page.keyboard.insertText(lesson.code ?? '120, 230')
      }
      await play()
      if (id === 'release' && i < 5) {
        assert.equal(await page.getByRole('button', { name: '확인했어요 · 다음 단계' }).count(), 0)
        for (const box of await by('.releaseChecks input').all()) await box.check()
      }
      if (i === 5) {
        if (id === 'magic') {
          for (let k = 0; k < 5; k++) {
            await by('.screen canvas').click()
            await page.waitForTimeout(1000)
          }
        }
        if (id === 'post') {
          for (let k = 0; k < 8; k++) {
            await page.keyboard.press('1')
            await page.waitForTimeout(90)
          }
        }
        if (id === 'survival') {
          // Compare only the best-score label, excluding the clock and moving sprites.
          const bestLabel = async () => {
            const { width, height, channels, data } = decode(await by('.screen canvas').screenshot())
            const ink = []
            for (let y = 0; y < height * 0.09; y++)
              for (let x = Math.floor(width * 0.82); x < width * 0.91; x++)
                if (data[(y * width + x) * channels] > 180) ink.push(y * width + x)
            assert.ok(ink.length > 10)
            return ink.join(',')
          }
          const zero = await bestLabel()
          let earned = zero
          for (let i = 0; i < 35 && earned === zero; i++) {
            await page.waitForTimeout(100)
            earned = await bestLabel()
          }
          assert.notEqual(earned, zero, '첫 보석을 받으면 최고점이 올라가야 합니다.')
          await by('#stop').click()
          await by('[data-state=Idle]').waitFor()
          await play()
          assert.equal(
            await bestLabel(),
            earned,
            '다시 실행하면 첫 보석을 받기 전에 최고점이 복원되어야 합니다.',
          )
        }
        await shot(id + '-game')
        if (id === 'release') {
          assert.equal(await by('.courseCheck .primary').innerText(), '다시 실행하기')
          await click('최종본 내보내기')
          await download('실행용 .love', id + '.love')
          await by('.releaseChecks').waitFor()
          for (const box of await by('.releaseChecks input').all()) await box.check()
        }
        await click('과정 마치기')
      } else {
        await click('확인했어요 · 다음 단계')
      }
      if (id === 'survival' && i === 0) {
        await saved()
        await page.reload()
        await click('게임 제작 과정')
        await page.getByText('이전 연습 과정', { exact: true }).click()
        await click('2단계 이어하기')
      }
    }
    await saved()
    if (id !== 'release') {
      await click('내 게임 내보내기')
      await download('실행용 .love', id + '.love')
      const next = Object.values(advanced)[Object.keys(advanced).indexOf(id) + 1]
      await click(next.title + ' 시작')
    }
    const files = unzipSync(readFileSync(dir + '/' + id + '.love'))
    assert.ok(files['main.lua'])
    assert.ok(!Object.keys(files).some((path) => path.startsWith('.fullinlove/')))
  }
  await click('내 게임 내보내기')
  await download('편집용 백업', 'final.zip')
  await page.reload()
  await click('게임 제작 과정')
  await click('완성작')
  await by('.finishedGames .learningOpen').nth(4).waitFor()
  await shot('gallery')
  await page.setViewportSize({ width: 390, height: 844 })
  await click('게임 제작 과정')
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await shot('mobile')
  const restored = await browser.newPage({ viewport: { width: 390, height: 844 } })
  await restored.goto(url)
  await restored.locator('input[type=file]').setInputFiles(dir + '/final.zip')
  await restored.getByRole('button', { name: '수업', exact: true }).click()
  await restored.getByText('나만의 게임 출시하기 완료!').waitFor({ timeout: 7500 })
  assert.deepEqual(errors, [])
  console.log('All advanced courses passed')
} catch (e) {
  if (await by('.workspace').count()) {
    await click('보기').catch(() => {})
    await page
      .getByText('콘솔', { exact: true })
      .first()
      .click({ timeout: 1000 })
      .catch(() => {})
    console.log((await by('.rows').allTextContents()).join('').slice(0, 500))
  }
  await shot('failure')
  console.log(
    errors,
    await by('body')
      .innerText()
      .then((s) => s.slice(0, 1100)),
  )
  throw e
} finally {
  await browser.close()
}
