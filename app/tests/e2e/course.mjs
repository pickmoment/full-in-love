import assert from 'node:assert/strict'
import { mkdirSync, readFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { unzipSync } from 'fflate'
import { decode } from 'fast-png'

const dir = 'test-output/course'
mkdirSync(dir, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const url = process.env.EDITOR_URL || 'http://localhost:4174/'
  const page = await browser.newPage({ viewport: { width: 1366, height: 830 }, hasTouch: true })
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.setDefaultTimeout(8000)
  const by = (selector) => page.locator(selector)
  const button = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => button(name).click()
  const shot = (name) => page.screenshot({ path: dir + '/' + name + '.png' })
  const code = () => by('.cm-content').evaluate((el) => el.cmTile.root.view.state.doc.toString())
  const saved = () => by('.save').filter({ hasText: '로컬 저장됨' }).waitFor()
  const screen = by('.screen canvas')
  async function run() {
    await by('#run').click()
    await by('[data-state=Running]').waitFor()
    await page.waitForTimeout(160)
  }
  const next = async () => {
    await click('확인했어요 · 다음 단계')
    await by('.courseCount').waitFor()
  }
  const apply = async () => {
    assert.equal(await button('코드에 넣기').isVisible(), false)
    await by('.courseHint summary').click()
    await click('코드에 넣기')
  }
  async function target() {
    const pic = decode(await screen.screenshot())
    let count = 0,
      x = 0,
      y = 0
    for (let i = 0; i < pic.width * pic.height; i++) {
      const j = i * pic.channels
      if (pic.data[j] > 248 && pic.data[j + 1] >= 222 && pic.data[j + 2] < 112) {
        count++
        x += i % pic.width
        y += Math.floor(i / pic.width)
      }
    }
    assert.ok(count > 50, '별을 찾을 수 없습니다.')
    return { x: x / count, y: y / count }
  }
  await page.goto(url)
  await shot('home')
  await click('게임 제작 과정')
  await page.getByText('이전 연습 과정', { exact: true }).click()
  await click('첫 게임 만들기')
  await saved()
  await click('완성 게임 플레이')
  const preview = page.getByRole('dialog', { name: '완성 게임 · 별콩 잡기' })
  await preview.locator('[data-state=Running] canvas').waitFor()
  await click('수업으로 돌아가기')
  assert.equal(await by('.workspace').getAttribute('data-state'), 'Idle')
  await shot('start')
  await click('기본기 복습 · 예시 없이 도전')
  assert.equal(await by('.courseHint').count(), 0)
  await click('예시 코드 다시 보기')
  const back = button('수업으로 돌아가기')
  await by('.courseWhy summary').click()
  await by('.course').getByRole('button', { name: '파일', exact: true }).click()
  assert.equal(await button('수업 열기').count(), 0)
  assert.ok(await back.evaluate((b) => b === b.parentElement.firstElementChild))
  await click('에셋')
  await shot('back-to-course')
  await back.click()
  await by('.courseWhy[open]').waitFor()
  await by('.courseWhy summary').click()
  await click('파일')
  await click('탐색기 닫기')
  await click('수업 열기')
  await by('.courseCount').waitFor()
  await run()
  await shot('running')
  const start = await target()
  await next()
  assert.equal(await by('.hint').getByText('변경 사항 있음').count(), 0)
  await click('바꿀 부분 선택')
  await page.keyboard.insertText('420')
  assert.ok((await code()).includes('local x = 420'))
  await run()
  assert.ok((await target()).x > start.x + 100)
  await next()
  await click('입력할 줄 만들기')
  await page.keyboard.insertText('sky.text("점수 " .. score)')
  assert.match(await code(), /sky.text\("점수 " \.\. score\)\n  sky.star/)
  await click('실행 취소')
  assert.ok(!(await code()).includes('sky.text'))
  await click('다시 적용')
  await run()
  await next()
  await saved()
  await page.reload()
  await click('게임 제작 과정')
  await page.getByText('이전 연습 과정', { exact: true }).click()
  await click('4단계 이어하기')
  assert.equal(await page.getByLabel('성능 측정').isChecked(), false)
  assert.ok((await code()).includes('local x = 420'))
  await click('수업 목록')
  await by('.courseRow').first().click()
  await click('현재 진도로 돌아가기')
  await by('.courseHint summary').click()
  await click('전체 예시와 비교')
  assert.match(await by('dialog').innerText(), /function love.mousepressed/)
  await click('닫기')
  await click('코드에 넣기')
  await click('실행 취소')
  assert.ok(!(await code()).includes('love.mousepressed'))
  await click('다시 적용')
  await run()
  await next()
  await apply()
  await run()
  const before = await screen.boundingBox()
  const score = async () => {
    const pic = decode(await screen.screenshot())
    const white = []
    for (let y = 10; y < 40; y++)
      for (let x = 12; x < 100; x++) {
        if (pic.data[(y * pic.width + x) * pic.channels] > 220) white.push(y * pic.width + x)
      }
    return white
  }
  const zero = await score()
  await screen.click({ position: { x: 16, y: 120 } })
  await page.waitForTimeout(120)
  assert.deepEqual(await score(), zero)
  await screen.click({ position: await target() })
  await page.waitForTimeout(120)
  const one = await score()
  assert.notDeepEqual(one, zero)
  await next()
  for (let i = 5; i < 8; i++) {
    await apply()
    await run()
    await shot('stage-' + (i + 1))
    await next()
  }
  assert.equal(await button('확인했어요 · 다음 단계').count(), 0)
  const changedReward = (await code()).replace('score = score + 1', 'score = score + 2')
  const editCode = async (source) => {
    await by('.cm-content').focus()
    await page.keyboard.press('ControlOrMeta+a')
    await page.keyboard.insertText(source)
    await run()
  }
  await editCode(changedReward)
  await by('.courseCheck')
    .getByText(/새 판에서 돌아온 가로 위치.*예상 420/)
    .waitFor()
  assert.equal(await button('첫 게임 완성').count(), 0)
  const edited = ('local reward = 2\n' + changedReward)
    .replace('score = score + 2', 'score = score + reward')
    .replace('score = 0\n    return', 'score = 0\n    x, y = 420, 180\n    return')
  await editCode(edited)
  for (let i = 0; i < 3; i++) {
    const position = await target()
    if (i === 0) await screen.tap({ position })
    else await screen.click({ position })
    await page.waitForTimeout(140)
    assert.notDeepEqual(await target(), position)
    await shot('catch-' + i)
  }
  const win = await target()
  assert.ok(Math.abs(win.x - before.width / 2) < 5 && Math.abs(win.y - (before.height * 128) / 360) < 6)
  await shot('win')
  await screen.click({ position: { x: 16, y: 120 } })
  await page.waitForTimeout(160)
  assert.deepEqual(await score(), zero)
  await click('첫 게임 완성')
  await saved()
  await shot('finish')
  const guidePopup = page.waitForEvent('popup')
  await page.getByRole('link', { name: /딱 멈춰/ }).click()
  const guide = await guidePopup
  await guide.locator('h1').waitFor()
  const example = (await guide.locator('pre').allTextContents()).join('\n\n')
  const blankPopup = guide.waitForEvent('popup')
  await guide.getByRole('link', { name: /작업실/ }).click()
  const blank = await blankPopup
  await blank.getByRole('button', { name: '빈 프로젝트' }).click()
  await blank.locator('.cm-content').focus()
  await blank.keyboard.press('ControlOrMeta+a')
  await blank.keyboard.insertText(example)
  await blank.locator('#run').click()
  await blank.locator('[data-state=Running]').waitFor()
  const ball = blank.locator('.screen canvas')
  let reachedRight = false
  let wrapped = false
  const deadline = Date.now() + 10000
  while (Date.now() < deadline && !wrapped) {
    const { width, height, data, channels } = decode(await ball.screenshot())
    for (let x = 4; x < width - 4; x++) {
      const offset = (Math.floor(height / 2) * width + x) * channels
      if (data[offset] < 240 || data[offset + 1] > 180) continue
      if (x > width * 0.9) reachedRight = true
      if (reachedRight && x < width * 0.2) wrapped = true
    }
  }
  assert.ok(wrapped, '공이 오른쪽 끝을 지나 왼쪽에서 다시 나타납니다.')
  await ball.click()
  await blank.waitForTimeout(180)
  await blank.screenshot({ path: dir + '/second-game.png' })
  assert.equal(await blank.locator('.workspace').getAttribute('data-state'), 'Running')
  await blank.close()
  await guide.close()
  for (const [label, file] of [
    ['실행용 .love', 'star.love'],
    ['편집용 백업 ZIP', 'backup.zip'],
  ]) {
    await click('내 게임 내보내기')
    const download = page.waitForEvent('download')
    await by('dialog .choice').filter({ hasText: label }).click()
    await (await download).saveAs(dir + '/' + file)
  }
  const files = unzipSync(readFileSync(dir + '/star.love'))
  assert.equal(new TextDecoder().decode(files['main.lua']), edited)
  assert.ok(!Object.keys(files).some((p) => p.includes('.fullinlove')))
  await click('에셋 과정 시작')
  await button('보석 그림 만들기').waitFor()
  await saved()
  await click('게임 제작 과정')
  await by('.ongoingCourses .learningOpen').filter({ hasText: '보석비' }).waitFor()
  await click('완성작')
  await by('.finishedGames .learningOpen').filter({ hasText: '별콩 잡기' }).waitFor()
  await click('프로젝트')
  assert.equal(await by('.recentOpen').count(), 1)
  await by('.recentOpen').filter({ hasText: '빈 프로젝트' }).waitFor()
  const fresh = await browser.newPage({ viewport: { width: 390, height: 844 } })
  await fresh.goto(url)
  await fresh.locator('input[type=file]').setInputFiles(dir + '/backup.zip')
  await fresh.locator('.cm-content').waitFor()
  await fresh.getByRole('button', { name: '수업', exact: true }).click()
  await fresh.getByText('첫 게임을 완성했어요!').waitFor()
  await fresh.reload()
  await fresh.getByRole('button', { name: '게임 제작 과정' }).click()
  await fresh.getByText('이전 연습 과정', { exact: true }).click()
  await fresh.locator('[data-course=star]').getByRole('button', { name: '다시 만들기' }).click()
  await fresh.locator('.courseCount').waitFor()
  await fresh.screenshot({ path: dir + '/mobile.png' })
  await fresh.locator('.course').getByRole('button', { name: '파일', exact: true }).click()
  const mobileBack = fresh.getByRole('button', { name: '수업으로 돌아가기', exact: true })
  await mobileBack.waitFor()
  await fresh.screenshot({ path: dir + '/mobile-files.png' })
  await mobileBack.click()
  await fresh.locator('.courseCount').waitFor()
  await fresh.getByRole('button', { name: '실행하기', exact: true }).click()
  await fresh.locator('[data-state=Running]').waitFor()
  await fresh.getByRole('button', { name: '수업', exact: true }).click()
  await fresh.getByRole('button', { name: '확인했어요 · 다음 단계' }).click()
  await fresh.getByRole('button', { name: '바꿀 부분 선택' }).click()
  await fresh.keyboard.insertText('350')
  assert.match(await fresh.locator('.cm-content').innerText(), /local x = 350/)
  assert.deepEqual(errors, [])
  console.log('Course passed')
} finally {
  await browser.close()
}
