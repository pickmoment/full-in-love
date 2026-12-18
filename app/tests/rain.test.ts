import 'fake-indexeddb/auto'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { materialState, rainPractice } from '../src/course/rain.ts'
import { courseInfo, materials, rainLessons } from '../src/course/rain-lessons.ts'
import { blank, png, raster } from '../src/project/png.ts'
import { file, encode, project } from '../src/project/model.ts'
import { artPresets, artPresetFrames } from '../src/project/asset-presets.ts'
import { built, frame, putArt, recolor, strip } from '../src/project/art.ts'
import { newEffect, putEffect } from '../src/project/effects.ts'
import { substitute } from '../src/recipes/merge.ts'
import { backup, restore } from '../src/archive/backup.ts'
import { read, write } from '../src/storage/database.ts'

test('recolor preserves alpha, transparency, original frames and selection scope', () => {
  const image = blank(3, 1)
  image.data.set([15, 20, 30, 255, 15, 20, 30, 75, 15, 20, 30, 0])
  const clip = strip('animation', 'assets/test.png', png(image))
  clip.frames.push(frame(png(image)))
  for (const all of [false, true]) {
    const next = recolor(clip, 1, all, [15, 20, 30, 75], [130, 40, 90])
    assert.equal(next.frames[0] === clip.frames[0], !all)
    assert.equal(next.frames[1].id, clip.frames[1].id)
    assert.deepEqual(
      [...raster(next.frames[1].bytes).data],
      [15, 20, 30, 255, 130, 40, 90, 75, 15, 20, 30, 0],
    )
    assert.deepEqual(raster(clip.frames[1].bytes).data, image.data)
  }
})

test('rain course checks generated resources and restores progress with editable originals', async () => {
  const p = project('비', [file('main.lua', encode(''))])
  const gem = strip(
    'pixel',
    materials.gem.path,
    artPresetFrames(artPresets.pixel.find((item) => item.id === 'gem')!)[0],
  )
  assert.equal(materialState(await built(putArt(p, gem)), 'gem').ready, false)
  const changed = putArt(p, recolor(gem, 0, false, [32, 53, 93, 255], [180, 12, 34]))
  assert.equal(materialState(changed, 'gem').ready, false)
  const ready = await built(changed)
  assert.ok(materialState(ready, 'gem').ready)
  const hero = strip('animation', materials.hero.path, gem.frames[0].bytes)
  hero.frames.push(frame(gem.frames[0].bytes))
  assert.equal(materialState(await built(putArt(ready, hero)), 'hero').ready, false)
  hero.frames[1] = frame(rasterToGem())
  function rasterToGem() {
    const image = blank(16, 16)
    image.data.fill(255)
    return png(image)
  }
  assert.equal(materialState(await built(putArt(ready, { ...hero, fps: 8 })), 'hero').ready, false)
  const art = await built(putArt(ready, hero))
  assert.ok(materialState(art, 'hero').ready)
  const sound = newEffect('sfx', materials.sound.path, 'pickup')
  assert.equal(materialState(await built(putEffect(art, sound)), 'sound').ready, false)
  const course = { ...(await built(putEffect(art, { ...sound, pitchHz: 600 }))), rainCourse: 7 }
  const head = await write(course)
  assert.equal(courseInfo(head)?.completed, 7)
  for (const saved of [(await read(head.projectId)).project, await restore(await backup(course))]) {
    assert.equal(courseInfo(saved)?.completed, 7)
    for (const key of ['gem', 'hero', 'sound'] as const) assert.ok(materialState(saved, key).ready)
  }
})

test('rain practice distinguishes preparation, movement, collision, sound and a learner-written difficulty rule', () => {
  let source = readFileSync('templates/rain/main.lua', 'utf8') + '\n-- speed = speed + 15\n'
  for (const i of [1, 3, 4, 5, 7, 7]) {
    const { ready, edit } = rainPractice(source, i)
    assert.ok(!ready && edit, rainLessons[i].title)
    source = substitute(source, [edit])
  }
  for (const i of [1, 3, 4, 5, 7]) assert.ok(rainPractice(source, i).ready)
  assert.ok(rainPractice(source.replace('x - player', 'player - x'), 5).ready)
  assert.equal(rainPractice(source.replace('sound:play()', '-- sound:play()'), 7).ready, false)
  assert.equal(rainPractice(source, 8).edit, undefined)
  assert.equal(rainPractice(source, 8).ready, false)
  assert.equal(rainPractice(source + 'speed = speed + 15', 8).ready, false)
  for (const n of [4, 5, 10, 30, 31])
    assert.equal(
      rainPractice(source.replace('sound:play()', 'sound:play()\n      speed = speed + ' + n), 8).ready,
      n >= 5 && n <= 30,
    )
  assert.ok(rainPractice(source + 'if', 8).error)
})

test('rain finale accepts bounded random increases only when catching a gem', () => {
  const source = readFileSync('templates/rain/main.lua', 'utf8').replace(
    'x = math.random(36, 604)',
    rainLessons[5].code + '\n    x = math.random(36, 604)',
  )
  const check = (expression: string) =>
    rainPractice(source.replace('score = score + 1', 'score = score + 1\n      speed = ' + expression), 8)
  for (const expression of [
    'speed + math.random(5, 30)',
    'math.random(8, 20) + speed',
    '(speed + 10)',
    'speed + math.random(5, 5)',
  ])
    assert.equal(check(expression).ready, true, expression)
  for (const expression of [
    'speed + math.random(4, 30)',
    'speed + math.random(5, 31)',
    'speed + math.random(30, 5)',
    'speed + math.random(5.5, 20)',
    'speed + math.random(30)',
    'speed + math.random(5, 30, 30)',
    'speed + other.random(5, 30)',
    'speed - math.random(5, 30)',
    'math.random(5, 30)',
    'speed + 10\n      speed = speed + 25',
  ])
    assert.equal(check(expression).ready, false, expression)
  const miss = source.replace('y = 64', 'speed = speed + math.random(5, 30)\n    y = 64')
  assert.equal(rainPractice(miss, 8).ready, false)
})
