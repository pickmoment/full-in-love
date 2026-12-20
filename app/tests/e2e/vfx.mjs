import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { backup, restore } from '../../src/archive/backup.ts'
import { project, encode, file } from '../../src/project/model.ts'
import { built } from '../../src/project/generation.ts'
import { newEffect, putEffect, readEffect } from '../../src/project/effects.ts'
import { vfxPresets } from '../../src/project/vfx-presets.ts'
import { settings, layer } from '../../src/project/vfx.ts'
import { frame, strip, putArt } from '../../src/project/art.ts'
import { artPresetFrames, artPresets } from '../../src/project/asset-presets.ts'
const root = 'test-output/vfx/'
mkdirSync(root, { recursive: true })
const url = process.env.EDITOR_URL || 'http://localhost:4174/'
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
const errors = []
page.setDefaultTimeout(9000)
page.on('pageerror', (e) => errors.push(String(e)))
await page.addInitScript(() => {
  const start = AudioBufferSourceNode.prototype.start
  window.cues = 0
  AudioBufferSourceNode.prototype.start = function (...args) {
    window.cues++
    return start.apply(this, args)
  }
})
const dialog = page.getByRole('dialog'),
  studio = page.locator('.effectStudio'),
  fx = studio.locator('.fxEditor')
const button = (name, at = fx) => at.getByRole('button', { name, exact: true })
const click = (name, at) => button(name, at).click()
const field = (name) => fx.getByLabel(name, { exact: true })
const screen = (name) => page.screenshot({ path: root + name + '.png' })
const ready = () => studio.getByText('생성 완료', { exact: true }).waitFor()
try {
  await page.goto(url)
  await click('빈 프로젝트', page)
  await click('에셋', page)
  await click('+ 애니메이션', page)
  await dialog.getByLabel('프리셋', { exact: true }).selectOption('star-twinkle')
  await click('애니메이션 만들기', dialog)
  await click('+ 효과', page)
  const presets = dialog.getByLabel('프리셋', { exact: true })
  await presets.waitFor()
  assert.equal(await presets.locator('option').count(), vfxPresets.length)
  await screen('new')
  await presets.selectOption('rain')
  await click('다시 보기', dialog)
  await click('일시정지', dialog)
  await presets.selectOption('explosion')
  await click('효과 만들기', dialog)
  await ready()
  await screen('editor')
  assert.equal(await fx.locator('.fxTrack').count(), 8)
  await click('다시 보기')
  await page.waitForFunction(() => window.cues > 0)
  await click('일시정지')
  await field('효과 재생 위치').fill('0.17')
  await screen('burst')
  await click('3번 단독')
  assert.equal(await field('레이어 이름').inputValue(), '화염')
  await click('전체 보기')
  await click('3번 적용')
  assert.equal(await button('3번 적용').getAttribute('aria-pressed'), 'false')
  await click('실행 취소', studio)
  assert.equal(await button('3번 적용').getAttribute('aria-pressed'), 'true')
  await field('3번 시작').press('Shift+ArrowRight')
  assert.equal(await field('시작 (초)').inputValue(), '0.1')
  const handle = field('3번 수명')
  await handle.scrollIntoViewIfNeeded()
  const rect = await handle.boundingBox()
  await page.mouse.move(rect.x + 5, rect.y + 8)
  await page.mouse.down()
  await page.mouse.move(rect.x + 55, rect.y + 8, { steps: 6 })
  await page.mouse.up()
  assert.ok(Number(await field('수명 (초)').inputValue()) > 0.45)
  await click('복제')
  await click('위로')
  await click('아래로')
  await click('삭제')
  await field('새 레이어 종류').selectOption('sprite')
  await click('레이어 추가')
  await field('레이어 그림').selectOption('assets/star-twinkle.png')
  await field('미리보기 배경').selectOption('light')
  await click('9번 설정 ↓')
  await screen('picture')
  await click('타임라인 ↑')
  await page.setViewportSize({ width: 1040, height: 820 })
  await screen('narrow')
  assert.ok(await fx.evaluate((el) => el.scrollWidth <= el.clientWidth + 1))
  await page.setViewportSize({ width: 1440, height: 1000 })
  await ready()
  await click('Lua로 사용', studio)
  assert.match(await dialog.innerText(), /:play\(320, 180\)/)
  await click('닫기', dialog)
  await studio.locator('.fxLesson summary').click()
  await click('다음 단계', studio)
  await click('이 단계로 효과 교체', studio)
  assert.equal(await fx.locator('.fxTrack').count(), 4)
  await click('실행 취소', studio)
  await studio.locator('.fxLesson summary').click()
  await click('내보내기', page)
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    dialog.getByRole('button', { name: /^편집용 백업 ZIP/ }).click(),
  ])
  const saved = await restore(readFileSync(await download.path()))
  const d = readEffect(
    saved,
    saved.files.find((f) => f.path === 'assets/explosion.png'),
  )
  assert.equal(d.layers.length, 9)
  assert.equal(d.layers[8].animation, true)
  assert.equal(d.layers[2].start, 0.1)
  console.log('Timeline, sound, solo, layer edits, tutorial, sprites, Lua and backup passed')
  const names = [...vfxPresets.map((v) => v.id), 'custom']
  const code = `local ids={${names.map((v) => JSON.stringify(v)).join(',')}}
function love.load()
  for _,id in ipairs(ids) do
    local v=require("fx."..id)
    v:load()
    v:play(325,170)
    assert(#v.bursts==1)
    for _,t in ipairs({.04,.18,.3,.5}) do
      local dt=v:update(t)
      assert(dt<=t and dt>=0)
      v:beginScene()
      love.graphics.circle("fill",30,40,6)
      v:draw()
    end
    v:stop()
    assert(#v.bursts==0)
  end
  print("VFX runtime passed")
end`
  let p = project('VFX runner', [file('main.lua', encode(code))])
  for (const item of vfxPresets)
    p = putEffect(p, { ...newEffect('spark', 'fx/' + item.id + '.png'), ...item.settings })
  const images = artPresetFrames(artPresets.animation.find((a) => a.id === 'star-twinkle'))
  const a = strip('animation', 'fx/art.png', images[0])
  a.frames.push(...images.slice(1).map(frame))
  p = putArt(p, a)
  p = putEffect(p, newEffect('sfx', 'fx/pop.wav', 'click'))
  p = putEffect(p, {
    ...newEffect('spark', 'fx/custom.png'),
    ...settings([
      layer('sprite', '별', { sprite: a.path, animation: true }),
      layer('sound', '음', { sound: 'fx/pop.wav' }),
    ]),
  })
  writeFileSync(root + 'runner.zip', await backup(await built(p)))
  const runner = await browser.newPage()
  runner.on('pageerror', (e) => errors.push(String(e)))
  await runner.goto(url)
  await runner.locator('input[type=file]').setInputFiles(root + 'runner.zip')
  await runner.locator('#run').click({ timeout: 15000 })
  try {
    await runner.locator('.rows').getByText('VFX runtime passed', { exact: true }).waitFor({ timeout: 15000 })
  } catch (e) {
    console.log(await runner.locator('.rows').innerText())
    await runner.screenshot({ path: root + 'runner-error.png' })
    throw e
  }
  assert.deepEqual(errors, [])
  console.log('LÖVE web runtime passed all presets, animation and custom sound')
} catch (e) {
  console.log(errors)
  await screen('failure')
  throw e
} finally {
  await browser.close()
}
