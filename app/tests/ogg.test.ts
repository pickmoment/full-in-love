import assert from 'node:assert/strict'
import { test } from 'node:test'
import { backup, restore } from '../src/archive/backup.ts'
import { game } from '../src/build/game.ts'
import { assetStatus, courseAssetPath, suggestedPreset } from '../src/course/asset-practice.ts'
import { genreMusicReady } from '../src/course/genre-project.ts'
import { newEffect, putEffect, readEffect } from '../src/project/effects.ts'
import { built } from '../src/project/generation.ts'
import { encode, file, isVorbis, project, type Bytes } from '../src/project/model.ts'
import { arrangedPresets } from '../src/project/music-patterns.ts'
import { requestVorbis } from '../src/project/ogg.ts'
import { renderPCM, encodeWav } from '../src/project/pcm.ts'
import { proposeEffectUsage } from '../src/recipes/effect-usage.ts'
import { matchesResource } from '../src/recipes/merge.ts'

function endPosition(bytes: Bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let offset = 0
  while (offset < bytes.length) {
    assert.equal(view.getUint32(offset), 0x4f676753)
    const count = bytes[offset + 26]
    const end =
      offset + 27 + count + bytes.subarray(offset + 27, offset + 27 + count).reduce((a, b) => a + b, 0)
    if (end === bytes.length) {
      assert.ok(bytes[offset + 5] & 4)
      return Number(view.getBigUint64(offset + 6, true))
    }
    offset = end
  }
  throw Error('Missing final page')
}
test('Vorbis keeps the selected sample rate and exact loop boundaries including a single step', async () => {
  for (const sampleRateHz of [44100, 48000] as const) {
    for (const loopEndBeat of [1.5, 9.75]) {
      const song = {
        ...newEffect('music', 'assets/sound.ogg'),
        ...arrangedPresets[2].settings,
        bpm: 137,
        loopStartBeat: 1.25,
        loopEndBeat,
        sampleRateHz,
      }
      const bytes = await requestVorbis(song)
      assert.ok(isVorbis(bytes))
      assert.equal(bytes[39], 1)
      assert.equal(new DataView(bytes.buffer).getUint32(40, true), sampleRateHz)
      assert.equal(endPosition(bytes), renderPCM(song).samples.length)
      const wrong = bytes.slice()
      wrong.set(encode('OpusHead'), 28)
      assert.equal(isVorbis(wrong), false)
    }
  }
})
test('music compresses offline, survives backup unchanged and links into Lua while effects stay PCM', async () => {
  const main = file('main.lua', encode('function love.load() end'))
  const song = { ...newEffect('music', 'assets/score.ogg'), ...arrangedPresets[0].settings }
  const sound = newEffect('sfx', 'assets/hit.wav', 'hit')
  const p = await built(putEffect(putEffect(project('test', [main]), song), sound))
  const files = await game(p)
  assert.match(new TextDecoder().decode(files['FluidR3-LICENSE.txt']), /Frank Wen/)
  assert.ok(!Object.keys(files).some((name) => name.endsWith('.bin')))
  const compressed = files[song.path]
  assert.ok(isVorbis(compressed))
  assert.ok(compressed.length < renderPCM(song).samples.byteLength / 3)
  assert.deepEqual(files[sound.path], encodeWav(renderPCM(sound)))
  const proposal = proposeEffectUsage(p, main, 'music', [song.path])
  assert.match(proposal.after!, /love.audio.newSource\("assets\/score.ogg", "stream"\)/)
  assert.match(proposal.after!, /:setLooping\(true\)/)
  assert.ok(matchesResource('assets/walk.wav', song.path))
  assert.ok(!matchesResource('assets/tone.wav', song.path))
  const restored = await restore(await backup(p))
  assert.deepEqual((await game(restored))[song.path], compressed)
  const src = restored.files.find((f) => f.path.endsWith('/music.json'))!
  const doc = readEffect(restored, src)
  assert.ok(doc.kind === 'music' && doc.tracks?.length === 3)
  assert.throws(() => putEffect(p, newEffect('sfx', 'assets/no.ogg')), /wav/)
})
test('saved WAV course projects retain their lesson, generated file and Lua references', async () => {
  for (const name of ['loop', 'theme']) {
    const path = 'assets/' + name + '.wav'
    const original = project('existing', [
      file('main.lua', encode('local bg=love.audio.newSource("' + path + '","stream")')),
    ])
    if (name === 'loop') original.assetCourse = 3
    else original.genreCourse = { id: 'pulse', completed: 7, curriculum: 2 }
    const song = { ...newEffect('music', path), notes: [{ midiNote: 60, startBeat: 0, lengthBeats: 2 }] }
    const old = await built(putEffect(original, song))
    const restored = await restore(await backup(old))
    assert.equal(courseAssetPath(restored, 'assets/' + name + '.ogg'), path)
    assert.ok(suggestedPreset(restored, path))
    assert.equal(genreMusicReady(restored), name !== 'theme')
    const edited = await built(putEffect(restored, { ...song, bpm: 140 }))
    assert.equal(assetStatus(edited, 'assets/' + name + '.ogg').ready, name !== 'theme')
    assert.deepEqual((await game(edited))[path], encodeWav(renderPCM({ ...song, bpm: 140 })))
  }
})
