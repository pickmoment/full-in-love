import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { restore } from '../../src/archive/backup.ts'
import { artEntry, readArt } from '../../src/project/art.ts'
import { readEffect } from '../../src/project/effects.ts'
import { raster } from '../../src/project/png.ts'

const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1420, height: 960 }, acceptDownloads: true })
  page.setDefaultTimeout(8000)
  await page.addInitScript(() => {
    const start = AudioBufferSourceNode.prototype.start
    window.playedPresets = 0
    AudioBufferSourceNode.prototype.start = function (...args) {
      window.playedPresets++
      return start.apply(this, args)
    }
  })
  const dialog = page.getByRole('dialog')
  const button = (name, root = page) => root.getByRole('button', { name, exact: true })
  const click = (name, root) => button(name, root).click()
  const outputPath = dialog.getByLabel('출력 경로', { exact: true })
  const studio = page.locator('.studio')
  async function choose(kind, preset, path) {
    await click('+ ' + kind)
    await dialog.getByLabel('프리셋', { exact: true }).selectOption(preset)
    assert.equal(await outputPath.inputValue(), path)
  }
  await page.goto(process.env.EDITOR_URL || 'http://localhost:4174/')
  await click('빈 프로젝트')
  await click('에셋')

  await choose('픽셀', 'gem', 'assets/gem.png')
  await dialog.getByRole('img', { name: '보석 · 1프레임' }).waitFor()
  await click('픽셀 만들기', dialog)
  const canvas = studio.getByLabel('픽셀 캔버스', { exact: true })
  await canvas.click({ position: { x: 4, y: 4 } })
  await choose('픽셀', 'gem', 'assets/gem_2.png')
  await click('픽셀 만들기', dialog)

  await choose('애니메이션', 'slime-hop', 'assets/slime-hop.png')
  await dialog.getByRole('img', { name: '슬라임 점프 · 4프레임' }).waitFor()
  await click('애니메이션 만들기', dialog)
  await click('프레임 4', studio)
  await click('복사본 만들기', studio)
  assert.equal(await outputPath.inputValue(), 'assets/slime-hop_copy.png')
  await click('복사본 만들기', dialog)
  await click('프레임 4', studio)
  await canvas.click({ position: { x: 4, y: 4 } })

  await choose('효과', 'dust', 'assets/dust.png')
  await click('다시 보기', dialog)
  await click('효과 만들기', dialog)
  assert.equal(await studio.getByLabel('개수', { exact: true }).inputValue(), '18')

  await choose('효과음', 'pickup', 'assets/pickup.wav')
  await click('듣기', dialog)
  await page.waitForFunction(() => window.playedPresets === 1)
  await click('효과음 만들기', dialog)
  const pitch = studio.getByLabel('끝 음높이 (Hz)', { exact: true })
  assert.equal(await pitch.inputValue(), '1430')
  await pitch.fill('1550')
  await pitch.press('Enter')
  await click('복사본 만들기', studio)
  assert.equal(await outputPath.inputValue(), 'assets/pickup_copy.wav')
  await click('복사본 만들기', dialog)
  await pitch.fill('960')
  await pitch.press('Enter')

  await choose('음악', 'explore', 'assets/explore.ogg')
  await click('듣기', dialog)
  await page.waitForFunction(() => window.playedPresets === 2)
  await click('음악 만들기', dialog)
  assert.equal(await studio.getByLabel('BPM', { exact: true }).inputValue(), '90')

  await click('내보내기')
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    dialog.getByRole('button', { name: /^편집용 백업 ZIP/ }).click(),
  ])
  const project = await restore(await readFile(await download.path()))
  const source = (path) =>
    artEntry(
      project,
      project.assets.find((group) => group.outputPaths[0] === path),
    )
  const editedGem = readArt(project, source('assets/gem.png'))
  const freshGem = readArt(project, source('assets/gem_2.png'))
  assert.notEqual(editedGem.id, freshGem.id)
  assert.notEqual(raster(editedGem.frames[0].bytes).data[3], raster(freshGem.frames[0].bytes).data[3])
  assert.ok(raster(freshGem.frames[0].bytes).data.some((value, i) => i % 4 === 3 && value > 0))
  const hop = readArt(project, source('assets/slime-hop.png'))
  const variant = readArt(project, source('assets/slime-hop_copy.png'))
  assert.equal(variant.fps, hop.fps)
  assert.equal(variant.frames.length, 4)
  assert.deepEqual(variant.frames[0].bytes, hop.frames[0].bytes)
  assert.notEqual(variant.frames[0].id, hop.frames[0].id)
  assert.notDeepEqual(variant.frames[3].bytes, hop.frames[3].bytes)
  assert.equal(readEffect(project, source('assets/pickup.wav')).shape.endPitchHz, 1550)
  assert.equal(readEffect(project, source('assets/pickup_copy.wav')).shape.endPitchHz, 960)
  assert.equal(readEffect(project, source('assets/dust.png')).count, 18)
  const explore = readEffect(project, source('assets/explore.ogg'))
  assert.equal(explore.bars, 32)
  assert.equal(explore.introOnce, true)
  assert.ok(project.files.some((f) => f.path === 'assets/explore-intro.ogg'))
  assert.equal(explore.instrument, 'flute')
  assert.equal(explore.tracks.length, 4)
  assert.ok(explore.notes.some((n) => n.startBeat >= 28))
  console.log('PASS asset preset preview, edited variants, animation frames and backup restore')
} finally {
  await browser.close()
}
