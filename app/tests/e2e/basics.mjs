import assert from 'node:assert/strict'
import { mkdirSync, readFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { unzipSync, strFromU8 } from 'fflate'
import { decode } from 'fast-png'
import { flight, sectionsOf } from '../../src/course/foundation.ts'

const dir = 'test-output/basics'
mkdirSync(dir, { recursive: true })
const url = process.env.EDITOR_URL ?? 'http://localhost:4174/'
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({
  viewport: { width: 1366, height: 830 },
  hasTouch: true,
  acceptDownloads: true,
})
page.setDefaultTimeout(9000)
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
const by = (s) => page.locator(s)
const button = (name, p = page) => p.getByRole('button', { name, exact: true })
const click = (name, p) => button(name, p).click()
const shot = (name, p = page) => p.screenshot({ path: dir + '/' + name + '.png', fullPage: true })
const saved = () => by('.save').filter({ hasText: '로컬 저장됨' }).waitFor()
const screen = by('.screen canvas')
const code = () => by('.cm-content').evaluate((el) => el.cmTile.root.view.state.doc.toString())
async function write(text) {
  await by('.cm-content').focus()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.insertText(text)
}
async function download(label, name) {
  await click('내 게임 내보내기')
  const file = page.waitForEvent('download')
  await by('dialog .choice').filter({ hasText: label }).click()
  await (await file).saveAs(dir + '/' + name)
}
async function ship() {
  const { width, height, data, channels } = decode(await screen.screenshot())
  const reds = []
  for (let y = Math.floor(height * 0.4); y < height * 0.6; y++)
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * channels
      if (data[i] > 225 && data[i + 1] < 145 && data[i + 2] > 100) reds.push(x)
    }
  assert.ok(reds.length > 15, '우주선이 보여야 합니다.')
  return (((Math.max(...reds) + Math.min(...reds)) / 2) * 640) / width
}
try {
  await page.goto(url)
  await shot('home')
  await click('게임 제작 과정')
  await click('기본기 시작')
  await saved()
  const id = await by('.workspace').getAttribute('data-project')
  await click('수업 목록')
  for (const chapter of sectionsOf(flight))
    await by('.course h3').filter({ hasText: chapter }).first().waitFor()
  await shot('outline')
  await click('돌아가기')
  for (const [position, step] of flight.entries()) {
    const i = step.original
    const lesson = step
    console.log(position + 1, step.title)
    await by('.course h2').filter({ hasText: step.title }).waitFor()
    assert.ok((await by('.courseBody > strong').innerText()).includes(step.section))
    assert.equal(await button('코드에 넣기').isVisible(), false)
    if (step.drill) {
      const note = by('.notebook').first()
      const field = page.getByLabel('Lua 연습 코드', { exact: true })
      if (position === 2) {
        await click('연습장 검사')
        await note.getByText(/예상 number/).waitFor()
        await field.fill(step.drill.starter.replace('"80"', '80'))
        await saved()
        await page.reload()
        await click('게임 제작 과정')
        await click('3단계 이어하기')
        assert.equal(await field.inputValue(), step.drill.starter.replace('"80"', '80'))
        await click('이전 단계')
        await click('이전 단계')
        assert.ok(await button('이전 단계').isDisabled())
        await click('수업 목록')
        assert.ok(await by('.courseRow').nth(3).isDisabled())
        await click('돌아가기')
        await click('다음 단계')
        await click('다음 단계')
        assert.equal(await field.inputValue(), step.drill.starter.replace('"80"', '80'))
        await shot('notebook')
        await click('시작 코드로 되돌리기')
      }
      if (position === 11) {
        await click('누르고 출발')
        await click('다음 프레임')
        await by('.loopDemo')
          .getByText(/위치 100/)
          .waitFor()
        await shot('loop')
      }
      if (position === 18) {
        await click('연습장 검사')
        await note.getByText(/문법 오류/).waitFor()
        await field.fill(step.drill.starter + ')')
        await click('연습장 검사')
        await note.getByText(/실행 오류 · 2행/).waitFor()
        await field.fill(step.drill.starter.replace('local x', 'local x = 120') + ')')
        await click('연습장 검사')
        await note.getByText(/예상 400 .*실제 640/).waitFor()
        await shot('debug')
        await click('시작 코드로 되돌리기')
      }
      await by('.courseHint summary').click()
      await click('코드에 넣기')
      await click('연습장 검사')
      if (position === 2) {
        await by('.chapterChallenge summary').click()
        await page.getByLabel('도전 코드').fill('local name="나"\nlocal speed=90\nlocal ready=true')
        await click('도전 검사')
        await by('.chapterChallenge .passed').waitFor()
        await shot('challenge')
      }
      await click('확인했어요 · 다음 단계')
      continue
    }
    if (i === 4 || i === 5) {
      await by('.trace summary').click()
      await click(i === 4 ? '3' : '119')
      if (i === 4) assert.match(await by('.trace code').innerText(), /0 → 60 → 120 → 180/)
      else assert.match(await by('.taken').innerText(), /elseif/)
    }
    if (i === 1) {
      await click('바꿀 부분 선택')
      await page.keyboard.insertText('"우주호"')
    } else if (i === 2) {
      await click('입력할 줄 만들기')
      await page.keyboard.insertText('x = 40 + x')
    } else if (i === 8) {
      await click('바꿀 부분 선택')
      await page.keyboard.insertText('function love.mousep')
      await by('.cm-tooltip-autocomplete').getByText('love.mousepressed', { exact: true }).waitFor()
      await page.waitForTimeout(130)
      await page.keyboard.press('Enter')
      assert.match(await code(), /function love\.mousepressed\(mx, my, button, istouch, presses\)/)
      await page.keyboard.insertText('if speed >= 120 then\n    flying = true\n  end')
    } else if (lesson.code) {
      await by('.courseHint summary').click()
      await click('코드에 넣기')
      if (i === 3) {
        await click('실행 취소')
        assert.ok(!(await code()).includes('function boost'))
        await click('다시 적용')
      }
      if (i === 11) {
        // Reopen code written with the old callback completion and repair it in place.
        const broken = (await code()).replace('mousepressed(mx, my,', 'mousepressed(x, y,')
        await write(broken)
        await by('.courseCheck')
          .getByText(/클릭 위치예요/)
          .waitFor()
        await click('코드에 넣기')
        assert.equal(await code(), broken.replace('mousepressed(x,', 'mousepressed(mx,'))
      }
    }
    await by('#run').click()
    await by('[data-state=Running]').waitFor()
    await page.waitForTimeout(160)
    assert.equal(await by('.workspace').getAttribute('data-state'), 'Running')
    if (i === 0 || i === 5 || i === 11) await shot('step-' + (i + 1))
    if (i === 0) assert.ok(Math.abs((await ship()) - 80) < 12)
    if (i === 5) assert.ok(Math.abs((await ship()) - 120) < 12)
    if (i === 11) {
      assert.ok((await code()).includes('"우주호"'))
      assert.ok(Math.abs((await ship()) - 120) < 12)
      await screen.click()
      await page.waitForTimeout(630)
      const flight = await ship()
      assert.ok(flight > 145 && flight < 485)
      await shot('flight')
      await screen.click()
      assert.ok((await ship()) >= flight)
      await page.waitForTimeout(3200)
      assert.ok(Math.abs((await ship()) - 520) < 12)
      await shot('moon')
      await screen.click({ position: { x: 15, y: 30 } })
      await page.waitForTimeout(300)
      const restart = await ship()
      assert.ok(restart > 125 && restart < 300)
      await page.waitForTimeout(3300)
      assert.ok(Math.abs((await ship()) - 520) < 12)
      await screen.tap()
      await page.waitForTimeout(300)
      assert.ok((await ship()) < 300)
      await click('기본기 마치기')
      const finished = await code()
      await write(finished.replace('mousepressed(mx,', 'mousepressed(x,'))
      await by('.courseHint')
        .getByText(/재출발이 안 될 때/)
        .waitFor()
      await click('코드에 넣기')
      assert.equal(await code(), finished)
    } else await click('확인했어요 · 다음 단계')
    if (i === 3) {
      await saved()
      await page.reload()
      await click('게임 제작 과정')
      await by('[data-course="basics"] progress[value="8"]').waitFor()
      await shot('roadmap')
      await by('[data-course="basics"]').getByRole('button', { name: '9단계 이어하기' }).click()
      assert.equal(await by('.workspace').getAttribute('data-project'), id)
    }
  }
  await saved()
  await download('실행용 .love', 'basics.love')
  await download('편집용 백업', 'basics.zip')
  const files = unzipSync(readFileSync(dir + '/basics.love'))
  assert.equal(strFromU8(files['main.lua']), await code())
  assert.ok(files['space.lua'] && files['assets/ko.ttf'])
  await button('1과정 · 성층권 반사대 시작').waitFor()
  await page.getByText('이전 연습 과정', { exact: true }).click()
  await click('1과정 · 별콩 잡기 시작')
  await by('.course h2').filter({ hasText: '별콩을 화면에 띄워요' }).waitFor()
  assert.notEqual(await by('.workspace').getAttribute('data-project'), id)
  await saved()
  await click('게임 제작 과정')
  await click('완성작')
  await by('.finishedGames button').filter({ hasText: '달까지 첫 비행' }).waitFor()
  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true })
  mobile.setDefaultTimeout(9000)
  await mobile.goto(url)
  await shot('mobile', mobile)
  assert.ok(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await mobile.locator('input[type=file]').setInputFiles(dir + '/basics.zip')
  await mobile.locator('.cm-content').waitFor()
  await click('수업', mobile)
  await mobile.getByText('달까지 첫 비행 성공!').waitFor()
  await shot('mobile-finished', mobile)
  await click('수업 목록', mobile)
  await mobile.locator('.courseRow').filter({ hasText: flight[2].title }).click()
  assert.equal(await mobile.getByLabel('Lua 연습 코드').inputValue(), flight[2].code)
  assert.ok(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await shot('mobile-review', mobile)
  await click('현재 진도로 돌아가기', mobile)
  const original = await mobile.locator('.workspace').getAttribute('data-project')
  await click('기본기 2부 시작', mobile)
  await mobile.locator('.course h2').filter({ hasText: '탐사차의 위치와 속도를 묶어요' }).waitFor()
  assert.notEqual(await mobile.locator('.workspace').getAttribute('data-project'), original)
  assert.deepEqual(errors, [])
  console.log('Basics passed')
} catch (e) {
  console.log(await by('.rows').allInnerTexts(), await by('.courseBody').allInnerTexts())
  await shot('failure')
  throw e
} finally {
  await browser.close()
}
