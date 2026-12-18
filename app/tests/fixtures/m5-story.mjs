import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { raster } from '../../src/project/png.ts'

export const manifestPath = '.fullinlove/project.json'
export const lockPath = '.fullinlove/packages.lock.json'
export const sheet = 'assets/hero_walk.png'
export const frameTable = 'assets/hero_walk_frames.lua'
export const coin = 'assets/coin.wav'
export const music = 'assets/meadow_loop.wav'
export const spark = 'assets/spark.png'
export const returnLine = '초원에 남자.'
export const pixel = [255, 112, 153, 128]

export const text = (bytes) => new TextDecoder('utf-8', { fatal: true }).decode(bytes)
export const json = (bytes) => JSON.parse(text(bytes))
export const hash = (bytes) => createHash('sha256').update(bytes).digest('hex')
export const hashes = (files) =>
  Object.fromEntries(Object.entries(files).map(([path, bytes]) => [path, hash(bytes)]))

export function source(files, output) {
  const group = json(files[manifestPath]).assets.find(({ outputPaths }) => outputPaths.includes(output))
  assert.ok(group, output)
  return json(files[group.sourcePaths[0]])
}

export function wave(bytes) {
  const wav = Buffer.from(bytes)
  assert.equal(wav.toString('ascii', 0, 4), 'RIFF')
  assert.equal(wav.readUInt32LE(4) + 8, wav.length)
  assert.equal(wav.toString('ascii', 8, 12), 'WAVE')
  let format, data
  for (let offset = 12; offset + 8 <= wav.length;) {
    const name = wav.toString('ascii', offset, offset + 4)
    const size = wav.readUInt32LE(offset + 4)
    const start = offset + 8
    assert.ok(start + size <= wav.length)
    if (name === 'fmt ') format = wav.subarray(start, start + size)
    if (name === 'data') data = wav.subarray(start, start + size)
    offset = start + size + (size % 2)
  }
  assert.ok(format && data && data.length % 2 === 0)
  assert.equal(format.readUInt16LE(0), 1)
  assert.equal(format.readUInt16LE(2), 1)
  assert.equal(format.readUInt16LE(12), 2)
  assert.equal(format.readUInt16LE(14), 16)
  const sampleRate = format.readUInt32LE(4)
  let crossings = 0
  for (let i = 2; i < data.length; i += 2)
    if (data.readInt16LE(i - 2) <= 0 && data.readInt16LE(i) > 0) crossings++
  return { frames: data.length / 2, sampleRate, crossings }
}

export function verifyStoryBackup(files, { speed, pitch, bpm, ids }) {
  const meta = json(files[manifestPath])
  assert.equal(meta.schemaVersion, 1)
  assert.equal(hash(files[lockPath]), meta.packageLockHash)
  const { packages } = json(files[lockPath])
  assert.deepEqual(
    packages.map(({ name, version }) => [name, version]),
    [['anim8', '2.3.0']],
  )
  for (const { files: paths } of packages)
    for (const [path, sha] of Object.entries(paths)) assert.equal(hash(files[path]), sha, path)
  for (const file of meta.files) assert.equal(hash(files[file.path]), file.hash, file.path)
  assert.equal(text(files['main.lua']).match(/player.speed = (\d+)/)?.[1], String(speed))
  assert.match(text(files['game/dialogue.lua']), /return "초원에 남자\.", "meadow"/)
  assert.doesNotMatch(text(files['game/dialogue.lua']), /초원으로 가자!/)
  const animation = source(files, sheet)
  assert.deepEqual(
    animation.frames.map(({ id }) => id),
    ids,
  )
  assert.equal(animation.fps, 4)
  assert.deepEqual([animation.pivotX, animation.pivotY], [16, 32])
  const sceneFile = meta.files.find(
    ({ path, owner }) => owner === 'source' && path === '.fullinlove/sources/scene/placement.json',
  )
  assert.ok(sceneFile, 'scene source is missing')
  const { items, logicalW, logicalH } = json(files[sceneFile.path])
  assert.deepEqual([logicalW, logicalH], [640, 360])
  const character = items.find(({ role }) => role === 'character')
  assert.deepEqual(
    [character.x, character.y, character.pivotX, character.pivotY, character.scale],
    [100, 220, 16, 32, 1],
  )
  const atlas = raster(files[sheet])
  assert.deepEqual([atlas.width, atlas.height], [128, 32])
  assert.deepEqual([...atlas.data.slice(0, 4)], pixel)
  for (const [index, { pngPath }] of animation.frames.entries()) {
    const frame = raster(files[pngPath])
    for (let y = 0; y < 32; y++) {
      const start = 4 * (128 * y + 32 * index)
      assert.deepEqual(atlas.data.slice(start, start + 128), frame.data.slice(128 * y, 128 * (y + 1)))
    }
  }
  assert.match(text(files[frameTable]), /fps = 4/)
  assert.equal(source(files, spark).count, 24)
  assert.match(text(files['assets/spark.lua']), /count = 24/)
  const sfx = source(files, coin)
  assert.deepEqual([sfx.pitchHz, sfx.durationSec, sfx.sampleRateHz], [pitch, 0.12, 48000])
  const track = source(files, music)
  assert.deepEqual(
    [track.bpm, track.loopStartBeat, track.loopEndBeat, track.sampleRateHz],
    [bpm, 1, 3, 48000],
  )
  const sound = wave(files[coin])
  const loop = wave(files[music])
  assert.equal(sound.frames, 5760)
  assert.ok(Math.abs(sound.crossings - pitch * 0.12) < 2)
  assert.equal(loop.frames, bpm === 120 ? 48000 : 96000)
  assert.equal(sound.sampleRate, 48000)
  assert.equal(loop.sampleRate, 48000)
  return {
    projectId: meta.projectId,
    revision: meta.revision,
    ids,
    speed,
    pitch,
    bpm,
    character,
    sound,
    loop,
  }
}
