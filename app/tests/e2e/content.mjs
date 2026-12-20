import assert from 'node:assert/strict'
import { chromium } from 'playwright'
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 1440, height: 970 } })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.setDefaultTimeout(6000)
try {
  const dialog = page.getByRole('dialog'),
    studio = page.locator('.kitStudio'),
    field = (name, root = studio) => root.getByLabel(name, { exact: true })
  const click = (name, root = page) => root.getByRole('button', { name, exact: true }).click()
  const create = async (name) => {
    await click('새 에셋 만들기')
    await click(name, dialog)
    await click(name + ' 만들기', dialog)
    await studio.locator('.contentDesigner').waitFor()
  }
  const enter = async (name, value) => {
    await field(name).fill(String(value))
    await field(name).press('Enter')
  }
  const checkWidth = async (name) => {
    await studio.waitFor({ state: 'visible' })
    await page.waitForFunction(
      () =>
        document.querySelector('.kitStudio')?.clientWidth > 50 &&
        document.querySelector('.kitStudio').clientWidth <= window.innerWidth,
    )
    const size = await studio.evaluate((el) => [
      el.getBoundingClientRect().width,
      el.scrollWidth,
      el.clientWidth,
    ])
    console.log(name, size)
    assert.ok(size[0] > 0, 'Hidden editor')
    assert.ok(size[1] - size[2] < 3, 'width ' + size)
  }
  await page.goto(process.env.EDITOR_URL || 'http://localhost:4174/')
  await click('빈 프로젝트')
  await click('에셋')
  await click('+ 픽셀')
  await field('프리셋', dialog).selectOption('gem')
  await click('픽셀 만들기', dialog)
  await create('상태 표시줄')
  await checkWidth('hud')
  const board = studio.locator('.contentBoard')

  const b = await board.boundingBox()
  assert.ok(b && b.width > 0 && b.height > 0)
  await page.mouse.move(b.x + (b.width * 45) / 640, b.y + (b.height * 25) / 360)
  await page.mouse.down()
  await page.mouse.move(b.x + (b.width * 85) / 640, b.y + (b.height * 65) / 360, { steps: 4 })
  await page.mouse.up()
  assert.equal(await field('X').inputValue(), '60')
  await click('실행 취소', studio)
  assert.equal(await field('X').inputValue(), '20')
  await click('다시 적용', studio)
  assert.equal(await field('X').inputValue(), '60')
  await enter('현재값', 77)
  await field('위젯 문구').fill('생명')
  await click('위젯 추가', studio)
  await enter('항목 ID', 'inventory')
  assert.equal(await field('항목 ID').inputValue(), 'inventory')
  await field('위젯 그림').selectOption('assets/gem.png')
  await enter('9분할 테두리(px)', 3)
  const parts = board.locator('svg')
  await parts.nth(8).waitFor()
  assert.equal(await parts.count(), 9)
  assert.equal(await parts.first().getAttribute('viewBox'), '0 0 3 3')
  await enter('너비', 210)
  assert.equal(await parts.nth(8).getAttribute('x'), '207')
  await create('캐릭터 능력치')
  assert.equal(await field('항목 ID').inputValue(), 'knight')
  await field('연결할 그림').selectOption('assets/gem.png')
  await create('대화와 선택지')
  await checkWidth('story')
  await enter('항목 ID', 'intro')
  await field('대사').fill('다음 목적지를 정하세요.')
  await field('선택 2').fill('잠자러 가기')
  await click('처음부터 재생', studio)

  await click('2. 잠자러 가기', studio)
  assert.equal(await studio.locator('.contentSpeech').innerText(), '집으로 돌아왔다.')
  await click('편집으로 돌아가기', studio)
  await field('편집할 장면').selectOption('1')
  await enter('항목 ID', 'meadow')
  await field('편집할 장면').selectOption('0')
  assert.equal(await field('목적지 1').inputValue(), 'meadow')
  await create('몬스터 능력치')
  await checkWidth('data')
  await enter('공격력', 12)
  await click('몬스터 추가', studio)
  await enter('항목 ID', 'dragon')
  await field('항목 이름').fill('드래곤')
  await enter('체력', 420)
  assert.equal(await field('체력').inputValue(), '420')

  await click('UI · hud.lua', page.locator('.tabs'))
  await field('편집할 위젯').selectOption('0')
  assert.equal(await field('현재값').inputValue(), '77')
  assert.equal(await field('위젯 문구').inputValue(), '생명')
  await click('스토리 · dialogue.lua', page.locator('.tabs'))
  assert.equal(await field('목적지 1').inputValue(), 'meadow')
  assert.equal(await field('대사').inputValue(), '다음 목적지를 정하세요.')
  await click('게임 데이터 · monster.lua', page.locator('.tabs'))
  await click('dragon', studio)
  assert.equal(await field('체력').inputValue(), '420')
  await page.setViewportSize({ width: 740, height: 770 })
  await checkWidth('data narrow')
  await click('스토리 · dialogue.lua', page.locator('.tabs'))
  await checkWidth('story narrow')
  await click('UI · hud.lua', page.locator('.tabs'))
  await checkWidth('hud narrow')
  await page.setViewportSize({ width: 390, height: 800 })
  await checkWidth('hud mobile')
  await click('스토리 · dialogue.lua', page.locator('.tabs'))
  await checkWidth('story mobile')
  await click('게임 데이터 · monster.lua', page.locator('.tabs'))
  await checkWidth('data mobile')
  assert.deepEqual(errors, [])
  console.log('PASS HUD drag and undo, dialogue choices, ID redirects, data edits, tab state and mobile fit')
} finally {
  await browser.close()
}
