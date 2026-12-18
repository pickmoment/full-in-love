import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { game } from '../../src/build/game.ts'
import { buildGroup, publish } from '../../src/project/generation.ts'
import { change, checkUserPath, decode, encode, file } from '../../src/project/model.ts'
import { raster } from '../../src/project/png.ts'
import { anim8, prepareRecipe, recipes } from '../../src/recipes/catalog.ts'
import { editedTemplate, resourceSlots, verifyResource } from '../../src/recipes/merge.ts'
import { trial as legacyTrial } from './m2.mjs'

export const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex')
export const hashFiles = (files) =>
  Object.fromEntries(Object.entries(files).map(([path, bytes]) => [path, sha256(bytes)]))

export const editorOutputs = {
  'assets/hero.png': 'assets/m5-hero.png',
  'assets/walk.png': 'assets/m5-sheet.png',
  'assets/particle.png': 'assets/m5-spark.png',
  'assets/tone.wav': 'assets/m5-coin.wav',
  'assets/chime.wav': 'assets/m5-click.wav',
  'assets/walk.wav': 'assets/m5-music.wav',
}
export const heroColor = [35, 160, 210, 160]
export const frameColors = [
  [225, 45, 75, 255], // A
  [63, 105, 226, 200], // C after the reorder
  [33, 195, 96, 255], // B
  [252, 197, 49, 255], // D
]
const expectedPng = {
  'assets/hero.png': [32, 32],
  'assets/walk.png': [128, 32],
  'assets/particle.png': [3, 3],
}
const expectedWav = {
  'assets/tone.wav': 5760,
  'assets/chime.wav': 3840,
  'assets/walk.wav': 96000,
}
const expectedSettings = {
  R01: [{ speed: 120 }, { speed: 240 }],
  R02: [{ delay: 0.25 }, { delay: 1 }],
  R03: [{ requiredStars: 3 }, { requiredStars: 4 }],
  R04: [{ scale: 1 }, { scale: 2 }],
  R05: [{ fps: 4 }, { fps: 8 }],
  R06: [
    { outputWidth: 1280, outputHeight: 720 },
    { outputWidth: 1024, outputHeight: 768 },
  ],
  R07: [{ count: 8 }, { count: 16 }],
  R08: [{ soundPath: 'assets/tone.wav' }, { soundPath: 'assets/chime.wav' }],
  R09: [{ looping: true }, { looping: false }],
}

// Node has no document URL for the relative URLs in readStatic. Resolve those
// requests at the transport boundary and leave prepareRecipe's pin checks in place.
export async function withCatalogFiles(run, read = readFile) {
  const fetch = globalThis.fetch
  const catalogRoot = new URL('../../catalog/', import.meta.url)
  globalThis.fetch = async (request, init) => {
    if (typeof request !== 'string' || !request.startsWith('./catalog/')) return fetch(request, init)
    init?.signal?.throwIfAborted()
    const path = new URL(request.slice('./catalog/'.length), catalogRoot)
    assert.ok(path.href.startsWith(catalogRoot.href), request)
    try {
      return new Response(await read(path), { status: 200 })
    } catch (error) {
      if (error.code !== 'ENOENT') throw error
      return new Response(null, { status: 404 })
    }
  }
  try {
    return await run()
  } finally {
    globalThis.fetch = fetch
  }
}

export function inspectPCM(input) {
  const bytes = Buffer.from(input)
  assert.ok(bytes.length >= 12, 'truncated RIFF')
  assert.equal(bytes.toString('ascii', 0, 4), 'RIFF')
  assert.equal(bytes.readUInt32LE(4) + 8, bytes.length, 'RIFF length')
  assert.equal(bytes.toString('ascii', 8, 12), 'WAVE')
  let format, frames, pcm
  let pos = 12
  while (pos + 8 <= bytes.length) {
    const id = bytes.toString('ascii', pos, pos + 4)
    const size = bytes.readUInt32LE(pos + 4)
    const start = pos + 8
    const end = start + size
    pos = end + (size % 2)
    assert.ok(pos <= bytes.length, 'truncated WAV chunk ' + id)
    if (id === 'fmt ') {
      assert.ok(!format && size >= 16, 'invalid fmt chunk')
      assert.equal(bytes.readUInt16LE(start), 1, 'integer PCM')
      const channels = bytes.readUInt16LE(start + 2)
      const sampleRate = bytes.readUInt32LE(start + 4)
      const bits = bytes.readUInt16LE(start + 14)
      assert.ok([1, 2].includes(channels) && [8, 16].includes(bits) && sampleRate > 0, 'PCM format')
      const blockAlign = (channels * bits) / 8
      assert.equal(bytes.readUInt16LE(start + 12), blockAlign, 'PCM block alignment')
      assert.equal(bytes.readUInt32LE(start + 8), sampleRate * blockAlign, 'PCM byte rate')
      format = { channels, sampleRate, bits, blockAlign }
    } else if (id === 'data') {
      assert.ok(format && !pcm && size > 0 && size % format.blockAlign === 0, 'invalid PCM data')
      frames = size / format.blockAlign
      pcm = bytes.subarray(start, end)
    }
  }
  assert.ok(pos === bytes.length && format && pcm, 'incomplete WAV')
  return { ...format, frames, pcm }
}

/**
 * @typedef {{slotPath: string, sourcePath: string, sha256: string}} TestResourceBinding
 * @param {import('../../src/recipes/catalog.ts').Recipe} recipe
 * @param {import('../../src/recipes/catalog.ts').Variant} variant
 * @param {string} editedLua
 * @param {import('../../src/project/model.ts').Project} sourceSnapshot
 * @param {readonly TestResourceBinding[]} bindings
 * @returns {Promise<import('../../src/project/model.ts').Project>}
 */
export async function buildRecipeTrial(recipe, variant, editedLua, sourceSnapshot, bindings) {
  const pinned = await prepareRecipe(recipe, variant)
  const main = pinned.files.find(({ path }) => path === 'main.lua')
  editedTemplate(decode(main.data), editedLua, recipe.edits)
  const slots = allowedSlots(recipe, editedLua)
  const paths = bindings.map(({ slotPath }) => slotPath)
  assert.deepEqual([...paths].sort(), [...slots.keys()].sort(), recipe.id + ' resource slots')

  const prepared = await game(sourceSnapshot)
  const replacements = new Map()
  for (const { slotPath, sourcePath, sha256: expectedHash } of bindings) {
    checkUserPath(slotPath)
    checkUserPath(sourcePath)
    const bytes = Object.hasOwn(prepared, sourcePath) ? prepared[sourcePath] : undefined
    assert.ok(bytes, 'prepared source missing · ' + sourcePath)
    const entry = file(sourcePath, bytes)
    await verifyResource(slots.get(slotPath), entry)
    if (expectedPng[slotPath]) {
      const { width, height } = raster(bytes)
      assert.deepEqual([width, height], expectedPng[slotPath], 'PNG size · ' + sourcePath)
    }
    if (expectedWav[slotPath]) inspectPCM(bytes)
    assert.equal(sha256(bytes), expectedHash, 'source SHA-256 · ' + sourcePath)
    replacements.set(slotPath, bytes.slice())
  }

  const edited = change(pinned, main.id, { path: main.path, data: encode(editedLua) })
  const projectId = crypto.randomUUID()
  assert.notEqual(projectId, sourceSnapshot.projectId)
  return {
    ...edited,
    projectId,
    files: edited.files.map((entry) =>
      replacements.has(entry.path) ? { ...entry, data: replacements.get(entry.path) } : entry,
    ),
  }
}

function allowedSlots(recipe, editedLua) {
  const slots = resourceSlots(recipe, editedLua)
  if (recipe.id === 'R08')
    assert.ok(
      recipe.assets.some(({ path }) => path === slots[0].path),
      'unknown R08 slot · ' + slots[0].path,
    )
  return new Map(
    slots.filter(({ path }) => Object.hasOwn(editorOutputs, path)).map((slot) => [slot.path, slot]),
  )
}

export function editorBindings(recipe, editedLua, observedHashes) {
  return [...allowedSlots(recipe, editedLua).keys()].map((slotPath) => {
    const sourcePath = editorOutputs[slotPath]
    const hash = observedHashes[sourcePath]
    assert.match(hash, /^[a-f0-9]{64}$/, 'editor output SHA-256 · ' + sourcePath)
    return { slotPath, sourcePath, sha256: hash }
  })
}

const pixel = ({ data, width }, x, y) => [...data.slice((y * width + x) * 4, (y * width + x) * 4 + 4)]
const clear = [0, 0, 0, 0]
const white = [255, 255, 255, 255]

export function inspectEditorOutputs(source, files) {
  const images = Object.fromEntries(
    Object.entries(expectedPng).map(([slot, [width, height]]) => {
      const sourcePath = editorOutputs[slot]
      const image = raster(files[sourcePath])
      assert.deepEqual([image.width, image.height], [width, height], sourcePath)
      return [slot, image]
    }),
  )
  const hero = images['assets/hero.png']
  assert.deepEqual(pixel(hero, 0, 0), heroColor)
  assert.deepEqual(pixel(hero, 1, 0), clear)
  const sheet = images['assets/walk.png']
  const sheetPixels = frameColors.map((color, i) => {
    const actual = pixel(sheet, i * 32, 0)
    assert.deepEqual(actual, color)
    assert.deepEqual(pixel(sheet, i * 32 + 1, 0), clear)
    return actual
  })
  const spark = images['assets/particle.png']
  for (let y = 0; y < 3; y++)
    for (let x = 0; x < 3; x++) assert.deepEqual(pixel(spark, x, y), x === 1 || y === 1 ? white : clear)

  const waves = Object.fromEntries(
    Object.entries(expectedWav).map(([slot, count]) => {
      const sourcePath = editorOutputs[slot]
      const { pcm, ...wave } = inspectPCM(files[sourcePath])
      assert.deepEqual(wave, { channels: 1, sampleRate: 48000, bits: 16, blockAlign: 2, frames: count })
      assert.ok(
        pcm.some((byte) => byte !== 0),
        sourcePath + ' produced silent PCM',
      )
      return [sourcePath, { ...wave, pcmSha256: sha256(pcm), sha256: sha256(files[sourcePath]) }]
    }),
  )
  const original = (slot) => {
    const group = source.assets.find(({ outputPaths }) => outputPaths.includes(editorOutputs[slot]))
    assert.ok(group, 'editor asset group · ' + slot)
    const settings = source.files.find(({ path }) => path === group.sourcePaths[0])
    return JSON.parse(decode(settings.data))
  }
  const animation = original('assets/walk.png')
  assert.deepEqual([animation.cellW, animation.cellH, animation.fps], [32, 32, 4])
  assert.equal(new Set(animation.frames.map(({ id }) => id)).size, 4)
  for (const [i, { pngPath }] of animation.frames.entries()) {
    const frame = source.files.find(({ path }) => path === pngPath)
    assert.deepEqual(pixel(raster(frame.data), 0, 0), frameColors[i])
  }
  const coin = original('assets/tone.wav')
  const click = original('assets/chime.wav')
  assert.deepEqual(
    [coin.preset, coin.waveform, coin.pitchHz, coin.durationSec],
    ['coin', 'triangle', 660, 0.12],
  )
  assert.deepEqual(
    [click.preset, click.waveform, click.pitchHz, click.durationSec],
    ['click', 'triangle', 1440, 0.08],
  )
  const music = original('assets/walk.wav')
  assert.deepEqual(
    [music.bpm, music.loopStartBeat, music.loopEndBeat, music.sampleRateHz],
    [120, 0, 4, 48000],
  )
  assert.deepEqual(
    music.notes,
    [60, 64, 67, 71].map((midiNote, startBeat) => ({ midiNote, startBeat, lengthBeats: 0.25 })),
  )
  const sparkSettings = original('assets/particle.png')
  assert.equal(sparkSettings.count, 24)
  return {
    hero: heroColor,
    sheetPixels,
    animation,
    sparkCross: true,
    sparkSettings,
    coin,
    click,
    music,
    waves,
  }
}

export function assertPins(recipe, variant, project, files) {
  const packageSpec = variant === 'package' ? anim8 : undefined
  const notices = recipe.assets.filter(({ notice }) => notice).map(({ path }) => path)
  assert.deepEqual(project.licenses, notices)
  if (recipe.id === 'R03')
    for (const { path, file } of recipe.assets) assert.equal(sha256(files[path]), file.sha256, path)
  if (!packageSpec) {
    assert.deepEqual(project.packages, [])
    return
  }
  const packageHashes = Object.fromEntries(
    Object.entries(packageSpec.files).map(([path, { sha256: digest }]) => [path, digest]),
  )
  assert.deepEqual(project.packages, [
    {
      name: 'anim8',
      version: '2.3.0',
      url: 'https://github.com/kikito/anim8/tree/539cc26fee6517a37448ee70ee830e56921137be',
      files: packageHashes,
      license: 'licenses/anim8.txt',
      dependencies: [],
    },
  ])
  for (const [path, digest] of Object.entries(packageHashes)) {
    assert.equal(project.files.find((entry) => entry.path === path).owner, 'package')
    assert.equal(sha256(files[path]), digest, path)
  }
}

export const cases = function* () {
  for (const phase of ['pinned', 'editor'])
    for (const recipe of recipes)
      for (const variant of recipe.package ? ['basic', 'package'] : ['basic'])
        for (const modified of [false, true])
          yield {
            phase,
            recipe,
            variant,
            modified,
            name: [phase, recipe.id, variant, modified ? 'changed' : 'initial'].join('-'),
          }
}

export async function recipeCase(spec, source, sourceHashes) {
  const { recipe, variant, modified, phase } = spec
  const legacy = legacyTrial(recipe, modified, variant === 'package')
  const pinned = await prepareRecipe(recipe, variant)
  const main = pinned.files.find(({ path }) => path === 'main.lua')
  const input = decode(main.data)
  const { source: edited, values } = editedTemplate(input, legacy.edited, recipe.edits)
  const settings = Object.fromEntries(values.map(({ symbol, value }) => [symbol, value]))
  assert.deepEqual(settings, expectedSettings[recipe.id][+modified])
  const bindings = phase === 'pinned' ? [] : editorBindings(recipe, edited, sourceHashes)
  const project =
    phase === 'pinned'
      ? change(pinned, main.id, { path: main.path, data: encode(edited) })
      : await buildRecipeTrial(recipe, variant, edited, source, bindings)
  const files = await game(project)
  assertPins(recipe, variant, project, files)
  const hashes = hashFiles(files)
  for (const entry of pinned.files) {
    const binding = bindings.find(({ slotPath }) => slotPath === entry.path)
    if (binding) {
      assert.notEqual(hashes[entry.path], sha256(entry.data), 'using pinned bytes · ' + entry.path)
      assert.equal(hashes[entry.path], binding.sha256, entry.path)
    } else if (entry.path !== 'main.lua') {
      assert.equal(hashes[entry.path], sha256(entry.data), entry.path)
    }
  }

  const probe = phase === 'pinned' ? legacy.probe : editorProbe(recipe.id, variant, modified)
  const instrumented = change(project, project.files.find(({ path }) => path === 'main.lua').id, {
    path: 'main.lua',
    data: encode(edited + probe),
  })
  const instrumentedFiles = await game(instrumented)
  for (const [path, bytes] of Object.entries(instrumentedFiles))
    if (path !== 'main.lua') assert.equal(sha256(bytes), hashes[path], path)
  return {
    instrumented,
    files: instrumentedFiles,
    settings,
    bindings,
    locked: project.packages,
    hashes: hashFiles(instrumentedFiles),
    uninstrumentedLuaSha256: hashes['main.lua'],
    marker: phase === 'pinned' ? 'M2 probe OK' : 'M5 recipe OK',
  }
}

function editorProbe(id, variant, modified) {
  // The probe uses fixed expectations from M5 §4.1. Draw and source hooks call
  // through to LÖVE and keep the recipe's own image, quad and audio identities.
  let hooks = '',
    check,
    after = '',
    audioClock = false
  switch (id) {
    case 'R01':
      check = `local real = love.keyboard.isDown
assert(x == 100 and y == 160)
love.keyboard.isDown = function(key) return key == "right" end
for i = 1, 5 do step(0.1) end
assert(x == ${modified ? 220 : 160} and y == 160)
love.keyboard.isDown = function() return false end
local stopped = x
step(0.5)
assert(x == stopped)
love.keyboard.isDown = real
observe("x", 100, stopped, x)`
      break
    case 'R02':
      check = `assert(not forest and not remaining)
love.keypressed("return", nil, false)
step(0.5)
local halfway = forest and "Forest" or "Meadow"
assert(halfway == "${modified ? 'Meadow' : 'Forest'}")
love.keypressed("return", nil, true)
step(0.5)
assert(forest and not remaining)
observe("scenes", "Meadow", halfway, "Forest")`
      break
    case 'R03':
      check = `assert(stars == 3 and not branch and not forest and not closed)
assert(font:hasGlyphs("별 3개를 모았어요.← 남기 → 가기 닫기 숲으로 가자! 조금 더 걸어 볼까? 초원에 남자."))
love.keypressed("right", nil, false)
assert(branch == "${modified ? '조금 더 걸어 볼까?' : '숲으로 가자!'}" and forest == ${!modified})
love.keypressed("return", nil, false)
assert(closed)
local right, destination = branch, forest and "숲" or "초원"
branch, forest, closed = nil, nil, nil
love.keypressed("left", nil, false)
assert(branch == "초원에 남자." and not forest)
love.keypressed("return", nil, false)
assert(closed)
observe("dialogue", right, destination, branch, "초원", closed)`
      break
    case 'R04':
      hooks = `local newImage, realDraw = love.graphics.newImage, love.graphics.draw
local loaded, calls = nil, 0
love.graphics.newImage = function(path, ...)
  loaded = path
  return newImage(path, ...)
end
love.graphics.draw = function(image, x, y, angle, sx, sy, ...)
  local w, h = image:getDimensions()
  assert(image == hero and x == 100 and y == 100 and angle == 0)
  assert(w * sx == ${modified ? 64 : 32} and h * sy == ${modified ? 64 : 32})
  calls = calls + 1
  observe("image draw", loaded, x, y, w * sx, h * sy)
  return realDraw(image, x, y, angle, sx, sy, ...)
end`
      check = `draw()
assert(loaded == "assets/hero.png" and calls == 1)
love.graphics.newImage, love.graphics.draw = newImage, realDraw`
      break
    case 'R05':
      hooks = `local newImage, newQuad, realDraw = love.graphics.newImage, love.graphics.newQuad, love.graphics.draw
local images, quads, drawn = 0, {}, {}
love.graphics.newImage = function(path, ...)
  assert(path == "assets/walk.png")
  images = images + 1
  return newImage(path, ...)
end
love.graphics.newQuad = function(...)
  local quad = newQuad(...)
  local x, y, w, h = quad:getViewport()
  assert(y == 0 and w == 32 and h == 32)
  assert(not quads[quad])
  quads[quad] = x / 32 + 1
  return quad
end
love.graphics.draw = function(image, quad, x, y, a, sx, sy, ...)
  assert(image == sheet and quads[quad] and x == 220 and y == 212 and sx == 2 and sy == 2)
  drawn[#drawn + 1] = quads[quad]
  return realDraw(image, quad, x, y, a, sx, sy, ...)
end`
      check = `local w, h = sheet:getDimensions()
assert(w == 128 and h == 32)
draw()
step(0.25)
draw()
step(${modified ? 0.25 : 0.75})
draw()
assert(drawn[1] == 1 and drawn[2] == ${modified ? 3 : 2} and drawn[3] == 1)
local quadCount = 0
for _ in pairs(quads) do quadCount = quadCount + 1 end
assert(images == 1 and quadCount == 4)
for i = 1, 8 do step(0.125); draw() end
local afterCount = 0
for _ in pairs(quads) do afterCount = afterCount + 1 end
assert(images == 1 and afterCount == 4 and #drawn == 11)
observe("animation", "${variant}", drawn[1], drawn[2], drawn[3], images, afterCount, #drawn)
love.graphics.newImage, love.graphics.newQuad, love.graphics.draw = newImage, newQuad, realDraw`
      break
    case 'R06':
      check = `assert(fit == ${modified ? 1.6 : 2} and left == 0 and top == ${modified ? 96 : 0})
assert(outputWidth - left * 2 == 640 * fit and outputHeight - top * 2 == 360 * fit)
observe("fit", outputWidth, outputHeight, fit, left, top, 640 * fit, 360 * fit)`
      break
    case 'R07':
      hooks = `local newImage = love.graphics.newImage
local texturePath
love.graphics.newImage = function(path, ...)
  texturePath = path
  return newImage(path, ...)
end`
      check = `assert(texturePath == "assets/particle.png" and particles:getCount() == 0)
love.keypressed("space", nil, false)
local first = particles:getCount()
love.keypressed("space", nil, true)
assert(first == ${modified ? 16 : 8} and particles:getCount() == first)
step(0.6)
assert(particles:getCount() == 0)
love.keypressed("space", nil, false)
assert(particles:getCount() == first)
step(0.6)
assert(particles:getCount() == 0)
observe("particles", texturePath, first, particles:getCount())
love.graphics.newImage = newImage`
      break
    case 'R08':
    case 'R09':
      hooks = `local newSource = love.audio.newSource
local sources, sourcePath, sourceType = 0
love.audio.newSource = function(path, kind, ...)
  sources, sourcePath, sourceType = sources + 1, path, kind
  return newSource(path, kind, ...)
end`
      if (id === 'R08') {
        const count = modified ? 3840 : 5760
        audioClock = true
        check = `assert(sources == 1 and sourcePath == "assets/${modified ? 'chime' : 'tone'}.wav")
assert(sourceType == "static" and tone:getType() == "static")
assert(tone:getDuration("samples") == ${count} and not tone:isPlaying())
observe("sfx source", sourcePath, sourceType, tone:getDuration("samples"))`
        after = `local startedAt
function love.update(dt)
  if checked then return end
  if not startedAt then
    love.keypressed("space", nil, false)
    assert(tone:isPlaying())
    startedAt = love.timer.getTime()
  elseif love.timer.getTime() - startedAt >= 0.025 then
    local position = tone:tell("samples")
    assert(position > 0 and tone:isPlaying(), "first play did not advance")
    love.keypressed("space", nil, true)
    local held = tone:tell("samples")
    assert(held >= position, "autorepeat restarted the source")
    love.keypressed("space", nil, false)
    local restarted = tone:tell("samples")
    assert(tone:isPlaying() and restarted < position, "second key press did not restart at the beginning")
    observe("sfx restart", position, held, restarted)
    love.audio.newSource = newSource
    checked = true
    print("M5 recipe OK")
    io.flush()
  end
end`
      } else {
        audioClock = true
        check = `assert(sources == 1 and sourcePath == "assets/walk.wav" and sourceType == "stream")
assert(music:getType() == "stream" and music:isLooping() == ${!modified})
assert(music:getDuration("samples") == 96000 and music:isPlaying())
local initial = music
for i = 1, 6 do
  love.keypressed("return", nil, false)
  assert(forest == (i % 2 == 1))
  assert(sources == 1 and music == initial and music:isPlaying())
end
observe("stream start", sourcePath, sourceType, music:getDuration("samples"), sources, music:isLooping())`
        after = `local time = 0
function love.update(dt)
  if step then step(dt) end
  time = time + dt
  if time >= 2.5 and not checked then
    checked = true
    assert(sources == 1 and music:isPlaying() == ${!modified}, "stream state at 2.5s")
    observe("stream 2.5s", time, sources, music:isPlaying())
    print("M5 recipe OK")
    io.flush()
  end
end`
      }
      break
  }

  return `
local start, step, draw = love.load, love.update, love.draw
local checked = false
local function observe(...)
  print("M5 recipe observation", ...)
  io.flush()
end
${hooks}
${
  audioClock
    ? `function love.load(...)
  start(...)
${check}
end
${after}`
    : `function love.update(dt)
  if checked and step then step(dt) end
end
function love.draw()
  if checked then return draw() end
${check}
  checked = true
  print("M5 recipe OK")
  io.flush()
end`
}
`
}

export async function negativeRecipeTrials(source, sourceHashes) {
  const observations = []
  const get = (id) => recipes.find((recipe) => recipe.id === id)
  const mainFor = async (recipe) =>
    decode((await prepareRecipe(recipe, 'basic')).files.find((f) => f.path === 'main.lua').data)
  const before = structuredClone(source)
  const animation = get('R05')
  const sound = get('R08')
  const music = get('R09')
  const animationLua = await mainFor(animation)
  const soundLua = await mainFor(sound)
  const musicLua = await mainFor(music)
  const sheet = editorBindings(animation, animationLua, sourceHashes)[0]
  const tone = editorBindings(sound, soundLua, sourceHashes)[0]
  const track = editorBindings(music, musicLua, sourceHashes)[0]
  const prior = await buildRecipeTrial(animation, 'basic', animationLua, source, [sheet])
  const boundBytes = prior.files.find(({ path }) => path === sheet.slotPath).data
  const originalBytes = source.files.find(({ path }) => path === sheet.sourcePath).data
  assert.notEqual(boundBytes.buffer, originalBytes.buffer)
  assert.deepEqual(boundBytes, originalBytes)
  const savedPrior = structuredClone(prior)

  async function rejects(name, recipe, lua, snapshot, bindings, expectation) {
    const input = structuredClone(snapshot)
    await assert.rejects(buildRecipeTrial(recipe, 'basic', lua, snapshot, bindings), (error) => {
      assert.match(String(error), expectation)
      observations.push({ name, bindings, error: String(error) })
      return true
    })
    assert.deepEqual(snapshot, input)
    assert.deepEqual(source, before)
    assert.deepEqual(prior, savedPrior)
  }
  await rejects(
    'R05 32×32 instead of 128×32',
    animation,
    animationLua,
    source,
    [
      {
        ...sheet,
        sourcePath: editorOutputs['assets/hero.png'],
        sha256: sourceHashes[editorOutputs['assets/hero.png']],
      },
    ],
    /128 × 32 PNG/,
  )
  await rejects(
    'R05 invalid path',
    animation,
    animationLua,
    source,
    [{ ...sheet, sourcePath: 'assets/../m5-sheet.png' }],
    /잘못된 경로/,
  )
  await rejects(
    'R05 SHA mismatch',
    animation,
    animationLua,
    source,
    [{ ...sheet, sha256: '0'.repeat(64) }],
    /source SHA-256/,
  )
  await rejects('R05 duplicate slot', animation, animationLua, source, [sheet, sheet], /resource slots/)
  await rejects(
    'R08 wrong asset format',
    sound,
    soundLua,
    source,
    [
      {
        ...tone,
        sourcePath: editorOutputs['assets/hero.png'],
        sha256: sourceHashes[editorOutputs['assets/hero.png']],
      },
    ],
    /파일 형식 불일치/,
  )
  const wrongPCM = await game(source)
  const badWav = wrongPCM[tone.sourcePath].slice()
  new DataView(badWav.buffer).setUint16(20, 3, true)
  const corrupt = { ...source, files: [...source.files, file('assets/non-pcm.wav', badWav)] }
  await rejects(
    'R08 matching extension with non-PCM WAV',
    sound,
    soundLua,
    corrupt,
    [{ ...tone, sourcePath: 'assets/non-pcm.wav', sha256: sha256(badWav) }],
    /PCM WAV/,
  )
  const malformedWav = wrongPCM[tone.sourcePath].slice()
  new DataView(malformedWav.buffer).setUint16(32, 4, true)
  const malformed = { ...source, files: [...source.files, file('assets/wrong-alignment.wav', malformedWav)] }
  await rejects(
    'R08 invalid PCM alignment',
    sound,
    soundLua,
    malformed,
    [{ ...tone, sourcePath: 'assets/wrong-alignment.wav', sha256: sha256(malformedWav) }],
    /PCM block alignment/,
  )
  await rejects(
    'R08 previous slot with edited slot selected',
    sound,
    soundLua.replace('assets/tone.wav', 'assets/chime.wav'),
    source,
    [tone],
    /resource slots/,
  )
  await rejects(
    'R09 missing game file',
    music,
    musicLua,
    source,
    [{ ...track, sourcePath: 'assets/missing.wav' }],
    /prepared source missing/,
  )
  await rejects('R09 missing binding', music, musicLua, source, [], /resource slots/)
  const missingOutput = { ...source, files: source.files.filter(({ path }) => path !== track.sourcePath) }
  await rejects(
    'R09 missing generated WAV',
    music,
    musicLua,
    missingOutput,
    [track],
    /생성 필요 · assets\/m5-music\.wav/,
  )
  const dialogue = get('R03')
  await rejects(
    'R03 pinned font is not a user slot',
    dialogue,
    await mainFor(dialogue),
    source,
    [{ slotPath: 'assets/ko.ttf', sourcePath: sheet.sourcePath, sha256: sheet.sha256 }],
    /resource slots/,
  )

  const group = source.assets.find((asset) => asset.outputPaths.includes(track.sourcePath))
  assert.ok(group, track.sourcePath)
  const failed = publish(
    source,
    group,
    await buildGroup(source, group, async () => {
      throw Error('M5 injected music generation failure')
    }),
  )
  await rejects(
    'R09 generation failure',
    music,
    musicLua,
    failed,
    [track],
    /M5 injected music generation failure/,
  )

  const retried = await buildRecipeTrial(music, 'basic', musicLua, source, [track])
  assert.equal(sha256((await game(retried))[track.slotPath]), track.sha256)
  assert.deepEqual(source, before)
  assert.deepEqual(prior, savedPrior)
  return observations
}

export async function negativeCatalogTrials() {
  const observations = []
  for (const [recipe, variant, suffix] of [
    [recipes[3], 'basic', '/assets/hero.png'],
    [recipes[2], 'basic', '/assets/NotoSansKR.txt'],
    [recipes[4], 'package', '/packages/anim8/anim8.lua'],
  ]) {
    await withCatalogFiles(
      async () => {
        await assert.rejects(prepareRecipe(recipe, variant), (error) => {
          assert.match(String(error), /카탈로그 해시 불일치/)
          observations.push({ name: 'changed catalog ' + suffix, error: String(error) })
          return true
        })
      },
      async (url) => {
        const bytes = await readFile(url)
        if (url.pathname.endsWith(suffix)) bytes[0] ^= 1
        return bytes
      },
    )
  }
  return observations
}
