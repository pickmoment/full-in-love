import assert from 'node:assert/strict'
import { mkdir, readFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { strFromU8, unzipSync } from 'fflate'
import { restore } from '../../src/archive/backup.ts'
import { game } from '../../src/build/game.ts'
import { reels } from '../../src/course/master/reels.ts'
import { catalogLua, starterReels } from '../../src/project/catalog.ts'
import { kitFor, readKit } from '../../src/project/kit.ts'

const dir = 'test-output/catalog'
await mkdir(dir, { recursive: true })
const url = process.env.EDITOR_URL || 'http://localhost:4174/'
const browser = await chromium.launch({ channel: 'chrome' })
const errors = []
let page
const modulePath = 'assets/catalog.lua'
const copy = { ...reels.rows[0], id: 'sample_blade', name: '쌍작살', power: 19, weight: 3 }
const expected = {
  kind: 'catalog',
  reels: starterReels(reels.rows),
  labels: ['타격력', ...reels.labels.slice(1)],
  rows: reels.rows.slice(),
}
expected.rows.splice(expected.rows.length - 1, 0, copy)

async function freshProfile() {
  page = await browser.newPage({ viewport: { width: 1460, height: 960 }, acceptDownloads: true })
  page.setDefaultTimeout(15000)
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(url)
}
const button = (name, scope = page) => scope.getByRole('button', { name, exact: true })
const click = (name, scope) => button(name, scope).click()
const studio = () => page.locator('.kitStudio')
const catalog = () => studio().locator('.ruleCatalog')
const input = (name) => catalog().getByLabel(name, { exact: true })
const rows = () => catalog().locator('tbody tr')
const ids = () => rows().locator('td:first-child button').allTextContents()
const field = async (name, value) => {
  await input(name).fill(String(value))
  await input(name).blur()
}
async function openCatalog() {
  const guide = page.locator('.course')
  await guide.getByText('규칙 표로 게임 조정하기', { exact: true }).click()
  await click('규칙 표 열기', guide)
  await catalog().waitFor()
}
async function download(button, path) {
  const [file] = await Promise.all([page.waitForEvent('download'), button.click()])
  await file.saveAs(dir + '/' + path)
  return readFile(dir + '/' + path)
}
async function exportProject(name, path) {
  await click('내보내기')
  return download(page.getByRole('dialog').getByRole('button', { name }), path)
}
try {
  await freshProfile()
  await click('게임 제작 과정')
  await click('시작하기', page.locator('[data-course=reels]'))
  await openCatalog()
  assert.deepEqual(
    await ids(),
    reels.rows.map((r) => r.id),
  )
  const openReels = catalog().getByText('시작 릴 편집', { exact: true })
  await openReels.click()
  assert.match(await catalog().locator('.reelReadout').innerText(), /공격 69/)
  await input('1번 릴 1번 칸').selectOption('ward')
  expected.reels[0][0][0] = 'ward'
  assert.match(await catalog().locator('.reelReadout').innerText(), /방어 7/)
  await click('1번 릴 고정', catalog())
  await click('한 번 돌리기', catalog())
  assert.equal(await button('1번 릴 다음 칸', catalog()).isEnabled(), false)
  assert.equal(await catalog().locator('.reelWindow strong').first().innerText(), '갑판')
  await page.screenshot({ path: dir + '/reels.png' })
  await openReels.click()
  await catalog().getByText('열 이름과 Lua 연결', { exact: true }).click()
  await field('power', expected.labels[0])
  await catalog().getByRole('columnheader', { name: '타격력' }).waitFor()
  await click('행 복제', catalog())
  assert.equal(await rows().count(), reels.rows.length + 1)
  assert.equal(await input('이름').inputValue(), reels.rows[0].name)
  assert.equal(await input('타격력').inputValue(), String(reels.rows[0].power))
  await field('ID', reels.rows[0].id)
  await studio().getByRole('alert').filter({ hasText: '서로 달라야' }).waitFor()
  assert.equal((await ids()).filter((id) => id === reels.rows[0].id).length, 1)
  await field('ID', copy.id)
  await studio().getByRole('alert').waitFor({ state: 'hidden' })
  await field('이름', copy.name)
  await field('타격력', -1)
  assert.equal(await input('타격력').getAttribute('aria-invalid'), 'true')
  assert.equal(await input('타격력').inputValue(), String(reels.rows[0].power))
  await field('타격력', copy.power)
  await field(reels.labels[2], 0)
  await click('가중치 분포', catalog())
  await input('규칙 검색').fill(copy.id)
  assert.equal(await rows().count(), 1)
  assert.match(await catalog().locator('p.readout').innerText(), /합계 0 .*양수를 입력/)
  assert.equal(
    await rows()
      .locator('td:last-child')
      .innerText()
      .then((s) => s.trim()),
    '—',
  )
  await field(reels.labels[2], copy.weight)
  await input('규칙 검색').fill('blade')
  const filtered = expected.rows.filter((r) =>
    [r.name, r.tag, r.id].some((v) => v.toLowerCase().includes('blade')),
  )
  const sum = filtered.reduce((total, r) => total + r.weight, 0)
  assert.equal(await rows().count(), filtered.length)
  assert.ok((await catalog().locator('p.readout').innerText()).includes('합계 ' + sum + ' ·'))
  assert.equal(
    (await rows().filter({ hasText: copy.id }).locator('td:last-child').innerText()).trim(),
    ((100 * copy.weight) / sum).toFixed(1) + '%',
  )
  await input('규칙 검색').clear()
  await click('위로', catalog())
  const order = expected.rows.map((r) => r.id)
  assert.deepEqual(await ids(), order)
  await click('행 삭제', catalog())
  assert.deepEqual(
    await ids(),
    reels.rows.map((r) => r.id),
  )
  await click('실행 취소', studio())
  assert.deepEqual(await ids(), order)
  await click('다시 적용', studio())
  assert.deepEqual(
    await ids(),
    reels.rows.map((r) => r.id),
  )
  await click('실행 취소', studio())
  await click(copy.id, catalog())
  assert.deepEqual(await ids(), order)
  assert.equal(await input('타격력').inputValue(), String(copy.power))
  await page.screenshot({ path: dir + '/distribution.png' })
  const module = await download(button('Lua 저장', studio()), 'catalog.lua')
  assert.equal(module.toString(), catalogLua(expected))
  await click('Lua 보기', studio())
  await page.locator('.cm-content').waitFor()
  await click('편집 원본 열기')
  await catalog().waitFor()
  assert.deepEqual(await ids(), order)
  const backup = await exportProject(/^편집용 백업 ZIP/, 'reels.backup.zip')
  const restored = await restore(backup)
  assert.equal(restored.masterCourse.id, 'reels')
  assert.equal(restored.masterCourse.completed, 0)
  assert.deepEqual(readKit(restored, kitFor(restored, modulePath)).data, expected)
  const files = unzipSync(await exportProject(/^실행용/, 'reels.love'))
  assert.equal(strFromU8(files[modulePath]), module.toString())
  assert.deepEqual(files[modulePath], (await game(restored))[modulePath])
  assert.ok(!Object.keys(files).some((p) => p.startsWith('.fullinlove/')))
  await page.close()
  await freshProfile()
  await page
    .locator('input[type=file]')
    .first()
    .setInputFiles(dir + '/reels.backup.zip')
  await openCatalog()
  assert.deepEqual(await ids(), order)
  await click(copy.id, catalog())
  assert.equal(await input('타격력').inputValue(), String(copy.power))
  assert.equal(await input(reels.labels[2]).inputValue(), String(copy.weight))
  await page.locator('#run').click()
  await page.locator('.workspace[data-state=Running]').waitFor()
  await page.locator('.game .screen').press('Enter')
  await page.locator('.game .screen').press('1')
  await page.locator('#stop').click()
  await page.locator('.workspace[data-state=Idle]').waitFor()
  assert.deepEqual(errors, [])
  console.log('PASS 규칙 표 편집·검증·분포·이력·Lua 출력·새 프로필 복원과 실행')
} catch (error) {
  console.error(
    errors,
    await page
      ?.locator('body')
      .innerText()
      .catch(() => ''),
  )
  await page?.screenshot({ path: dir + '/failure.png' }).catch(() => {})
  throw error
} finally {
  await browser.close()
}
