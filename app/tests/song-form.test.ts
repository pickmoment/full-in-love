import assert from 'node:assert/strict'
import { test } from 'node:test'
import { backup, restore } from '../src/archive/backup.ts'
import {
  orderedNotes,
  newEffect,
  putEffect,
  readEffect,
  validateAudio,
  type Music,
} from '../src/project/effects.ts'
import { project, encode, file, decode } from '../src/project/model.ts'
import { changeRange, labelRange, copyRange, insertRange } from '../src/project/song-form.ts'
import { barNotes, musicTracks, arrange } from '../src/project/music.ts'
import { arrangedPresets } from '../src/project/music-patterns.ts'
import { built } from '../src/project/generation.ts'
import { renderPCM } from '../src/project/pcm.ts'
import { proposeEffectUsage } from '../src/recipes/effect-usage.ts'
import { game } from '../src/build/game.ts'
const song: Music = { ...newEffect('music', 'assets/form.ogg'), ...arrangedPresets[0].settings }
const pair = { start: 0, end: 2 }
test('range copy, move, repeat, delete and labels cover every track and preserve loop positions', () => {
  const a = labelRange(song, pair, 'A파트')
  const b = labelRange(a, { start: 2, end: 4 }, '후렴')
  const inserted = insertRange(b, { start: 2, end: 4 }, copyRange(b, pair))
  assert.equal(inserted.bars, 6)
  assert.equal(inserted.loopEndBeat, 24)
  assert.deepEqual(
    inserted.sections?.map((s) => s.name),
    ['A파트', '후렴', 'A파트'],
  )
  const moved = changeRange(inserted, pair, { kind: 'move', to: 4 })
  assert.deepEqual(
    moved.sections?.map((s) => s.name),
    ['후렴', 'A파트', 'A파트'],
  )
  const repeated = changeRange(moved, pair, { kind: 'duplicate', times: 2 })
  assert.equal(repeated.bars, 10)
  for (const [k, t] of musicTracks(repeated).entries()) {
    for (let i = 0; i < 6; i++)
      assert.deepEqual(barNotes(t, i), orderedNotes(barNotes(musicTracks(b)[k], 2 + (i % 2))))
  }
  const restored = changeRange(repeated, { start: 0, end: 6 }, { kind: 'remove' })
  assert.equal(restored.loopEndBeat, 16)
  validateAudio(restored)
  assert.deepEqual(
    labelRange(b, { start: 1, end: 3 }, '브리지').sections?.map((s) => s.name),
    ['A파트', '브리지', '후렴'],
  )
  const full = changeRange(b, pair, { kind: 'duplicate', times: 62 })
  assert.equal(full.bars, 128)
  assert.equal(changeRange(full, pair, { kind: 'blank', count: 1 }), full)
  const max = arrange(full, Array(16).fill(musicTracks(full)[3]))
  validateAudio(max)
  assert.ok(renderPCM({ ...max, loopStartBeat: 508 }).samples.some(Boolean))
  assert.throws(() => validateAudio({ ...b, sections: [{ start: 1, end: 5, name: 'bad' }] }))
  assert.throws(() => validateAudio({ ...b, introOnce: true }))
})
test('one-time intro splits generated files, keeps source and bootstraps game playback', async () => {
  for (const ext of ['ogg', 'wav']) {
    const path = 'assets/score.' + ext
    const intro = 'assets/score-intro.' + ext
    const main = file('main.lua', encode('function love.load() end\nfunction love.update(dt) end'))
    const p = project('test', [main])
    const d = labelRange({ ...song, path, introOnce: true, loopStartBeat: 4 }, { start: 0, end: 1 }, '인트로')
    const plain = putEffect(p, { ...song, path })
    const prepared = await built(putEffect(plain, d))
    const restored = await restore(await backup(prepared))
    const outputs = await game(restored)
    const source = restored.files.find((f) => f.path.endsWith('/music.json'))!
    assert.equal(JSON.parse(decode(source.data)).schemaVersion, 3)
    const read = readEffect(restored, source) as Music
    assert.deepEqual(read.sections, d.sections)
    assert.equal(read.introOnce, true)
    const pcm = renderPCM(read)
    assert.equal(pcm.introFrames, 120000)
    const frames = (name: string) => {
      const data = outputs[name]
      if (ext === 'wav') return (data.length - 44) / 2
      let pos = 0,
        frames = 0
      while (pos < data.length) {
        frames = Number(new DataView(data.buffer, data.byteOffset + pos).getBigUint64(6, true))
        const n = data[pos + 26]
        pos += 27 + n + data.subarray(pos + 27, pos + 27 + n).reduce((a, b) => a + b, 0)
      }
      return frames
    }
    assert.equal(frames(intro), 120000)
    assert.equal(frames(path), 360000)
    const code = proposeEffectUsage(prepared, main, 'music', [path, intro]).after!
    assert.ok(
      code.includes(intro) &&
        code.includes('musicIntro:isPlaying()') &&
        code.includes('music:setLooping(true)'),
    )
    const removed = putEffect(restored, { ...read, introOnce: undefined })
    assert.equal(removed.assets[0].outputPaths.length, 1)
    assert.ok(!removed.files.some((f) => f.path === intro))
    assert.throws(() => putEffect(project('collision', [main, file(intro, encode('keep'))]), d), /경로 충돌/)
  }
})
test('short sampled loops remain audible and one-time intro releases stay out of the loop', () => {
  const piano: Music = {
    ...newEffect('music', 'assets/piano.ogg'),
    instrument: 'piano',
    bars: 16,
    bpm: 240,
    loopEndBeat: 0.25,
    notes: [{ startBeat: 0, lengthBeats: 1, midiNote: 60 }],
  }
  assert.ok(renderPCM(piano).samples.some(Boolean))
  const split = renderPCM({ ...piano, loopStartBeat: 1, loopEndBeat: 1.25, introOnce: true })
  assert.ok(split.samples.slice(0, split.introFrames).some(Boolean))
  assert.ok(!split.samples.slice(split.introFrames).some(Boolean))
})
