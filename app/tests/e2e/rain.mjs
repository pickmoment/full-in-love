import assert from 'node:assert/strict'
import { mkdirSync, readFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { unzipSync, strFromU8 } from 'fflate'
import { decode } from 'fast-png'

const dir = 'test-output/rain'
mkdirSync(dir, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const url = process.env.EDITOR_URL || 'http://localhost:4174/'
  const page = await browser.newPage({
    viewport: { width: 1366, height: 830 },
    hasTouch: true,
    acceptDownloads: true,
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.setDefaultTimeout(9000)
  await page.addInitScript(() => {
    const start = AudioBufferSourceNode.prototype.start
    window.played = 0
    AudioBufferSourceNode.prototype.start = function (...args) {
      window.played++
      return start.apply(this, args)
    }
  })
  const by = (s) => page.locator(s)
  const button = (name, root = page) => root.getByRole('button', { name, exact: true })
  const click = (name, root) => button(name, root).click()
  const field = (name, root = page) => root.getByLabel(name, { exact: true })
  const shot = async (name) => {
    await page.waitForTimeout(180)
    await page.screenshot({ path: dir + '/' + name + '.png' })
  }
  const dialog = by('dialog')
  const studio = by('.studio')
  const course = by('.course')
  const next = async () => {
    await click('확인했어요 · 다음 단계')
    console.log(await by('.courseCount').innerText())
  }
  async function set(name, value) {
    await field(name, studio).fill(String(value))
    await field(name, studio).press('Enter')
  }
  const save = () => by('.save').filter({ hasText: '로컬 저장됨' }).waitFor()
  const hint = () => by('.courseHint summary').click()
  async function play() {
    await by('#run').click()
    await by('.workspace[data-state=Running]').waitFor()
    await page.waitForTimeout(200)
  }
  async function add() {
    assert.equal(await button('코드에 넣기').isVisible(), false)
    await hint()
    await click('코드에 넣기')
    await play()
    await next()
  }
  const exportAs = async (label, name) => {
    await click('내보내기')
    const download = page.waitForEvent('download')
    await dialog.locator('.choice').filter({ hasText: label }).click()
    await (await download).saveAs(dir + '/' + name)
  }
  await page.goto(url)
  await click('게임 제작 과정')
  await page.getByText('이전 연습 과정', { exact: true }).click()
  await click('에셋 과정 시작')
  await click('완성 게임 플레이')
  await click('소리와 함께 예제 실행')
  await dialog.locator('[data-state=Running] canvas').waitFor()
  await page.waitForFunction(() => window.played > 0)
  await click('수업으로 돌아가기')
  assert.equal(await by('.workspace').getAttribute('data-state'), 'Idle')
  await click('보석 그림 만들기')
  assert.equal(await field('출력 경로', dialog).inputValue(), 'assets/gem.png')
  await click('픽셀 만들기', dialog)
  await shot('pixel')
  assert.equal(await button('확인했어요 · 다음 단계').count(), 0)
  await click('같은 색 바꾸기')
  await shot('recolor')
  await click('색 변경 적용', dialog)
  await button('확인했어요 · 다음 단계').waitFor()
  await click('실행 취소', studio)
  await course.getByText(/기본 보석에서/).waitFor()
  await click('다시 적용', studio)
  await next()
  await add()
  await click('슬라임 애니메이션 만들기')
  await click('애니메이션 만들기', dialog)
  await click('같은 색 바꾸기')
  await dialog.getByRole('checkbox').check()
  await click('색 변경 적용', dialog)
  await set('FPS', 5)
  await click('재생', studio)
  await studio.getByText(/한 바퀴 0.8초/).waitFor()
  await shot('clip')
  await next()
  await add()
  await save()
  await page.reload()
  await click('게임 제작 과정')
  await page.getByText('이전 연습 과정', { exact: true }).click()
  await click('5단계 이어하기')
  await add()
  await add()
  await click('획득 효과음 만들기')
  await click('듣기', dialog)
  await page.waitForFunction(() => window.played > 0)
  await click('효과음 만들기', dialog)
  await set('음높이 (Hz)', 600)
  for (const name of ['기본음 듣기', '이전 설정 듣기', '듣기']) {
    const before = await page.evaluate(() => window.played)
    await click(name, studio)
    await page.waitForFunction((n) => window.played > n, before)
  }
  await shot('audio')
  await next()
  await hint()
  await click('코드에 넣기')
  await course.getByText(/소리를 불러왔어요/).waitFor()
  await click('코드에 넣기')
  await play()
  await next()
  assert.equal(await button('보석비 완성').count(), 0)
  const editor = by('.cm-content')
  const code = await editor.evaluate((el) => el.cmTile.root.view.state.doc.toString())
  const final = code.replace('sound:play()', 'sound:play()\n      speed = speed + math.random(5, 30)')
  await editor.focus()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.insertText(final)
  await play()
  await shot('game')
  const played = await page.evaluate(() => window.played)
  await page.waitForFunction((n) => window.played > n, played)
  await page.waitForTimeout(200)
  await shot('caught')
  await click('보석비 완성')
  await save()
  await exportAs('편집용 백업', 'backup.zip')
  await exportAs('실행용 .love', 'rain.love')
  const files = unzipSync(readFileSync(dir + '/rain.love'))
  assert.equal(strFromU8(files['main.lua']), final)
  assert.ok(files['assets/gem.png'] && files['assets/slime.png'] && files['assets/pickup.wav'])
  assert.match(strFromU8(files['assets/slime_frames.lua']), /fps = 5/)
  const sheet = decode(files['assets/slime.png'])
  for (let i = 0; i < 4; i++) {
    let count = 0
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++) {
        const k = (sheet.width * y + i * 16 + x) * 4
        if (sheet.data[k] === 255 && sheet.data[k + 1] === 175 && sheet.data[k + 2] === 89) count++
      }
    assert.ok(count > 0)
  }
  await click('슬라임의 생존기 시작')
  await course.getByText('세 번 놓치면 한 판 끝').waitFor()
  await play()
  await exportAs('실행용 .love', 'survival.love')
  const survival = unzipSync(readFileSync(dir + '/survival.love'))
  for (const path of ['assets/gem.png', 'assets/slime.png', 'assets/slime_frames.lua', 'assets/pickup.wav']) {
    assert.deepEqual(survival[path], files[path], path)
  }
  assert.notEqual(strFromU8(survival['main.lua']), final)
  const restored = await browser.newPage({ viewport: { width: 390, height: 844 } })
  await restored.goto(url)
  await restored.locator('input[type=file]').setInputFiles(dir + '/backup.zip')
  await restored.locator('.cm-content').waitFor()
  await click('수업', restored)
  await restored.getByText('보석비를 완성했어요!').waitFor()
  await click('수업', restored)
  await click('실행', restored)
  await restored.locator('.workspace[data-state=Running]').waitFor()
  await restored.screenshot({ path: dir + '/mobile.png' })
  assert.deepEqual(errors, [])
  console.log('Rain course passed')
} finally {
  await browser.close()
}
