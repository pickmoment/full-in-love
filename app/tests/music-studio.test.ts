import assert from 'node:assert/strict'
import { test } from 'node:test'
import { backup, restore } from '../src/archive/backup.ts'
import { project, file, encode, decode } from '../src/project/model.ts'
import { newEffect, putEffect, readEffect, validateAudio, type Music } from '../src/project/effects.ts'
import { built } from '../src/project/generation.ts'
import { stations, stationLanes } from '../src/project/music-scores.ts'
import { musicPresets } from '../src/project/asset-presets.ts'
import {
  arrange,
  barNotes,
  editBar,
  instrumentNames,
  isKit,
  instrumentGroups,
  musicTracks,
  oneNote,
  replaceBar,
  type Instrument,
  type MusicTrack,
} from '../src/project/music.ts'
import {
  arrangedPresets,
  chordNames,
  pattern,
  patterns,
  suggestChord,
} from '../src/project/music-patterns.ts'
import { renderPCM, encodeWav } from '../src/project/pcm.ts'

const empty = newEffect('music', 'assets/empty.wav')
const song = { ...empty, ...arrangedPresets[0].settings }
const tracks = musicTracks(song)
test('all templates, chord shapes and drum grooves are valid, playable and deterministic', () => {
  for (const preset of musicPresets) validateAudio({ ...empty, ...preset.settings })
  for (const chord of chordNames)
    for (const shape of Object.keys(patterns) as (keyof typeof patterns)[]) {
      validateAudio({ ...empty, notes: pattern(shape, chord) })
    }
  for (const { settings } of arrangedPresets) {
    const d = { ...empty, ...settings }
    const audio = renderPCM(d).samples
    assert.equal(audio.length, Math.round((16 * 60 * 48000) / d.bpm))
    assert.ok(audio.some(Boolean) && audio.every((x) => Math.abs(x) <= 31130))
    assert.deepEqual(renderPCM(d).samples, audio)
    for (const t of musicTracks(d)) for (let i = 0; i < 4; i++) assert.ok(barNotes(t, i).length)
  }
  assert.deepEqual(
    [0, 1, 2, 3].map((i) => suggestChord(tracks, i)),
    ['C', 'G', 'Am', 'F'],
  )
  assert.equal(suggestChord([tracks[3]], 0), undefined)
})
test('insert, duplicate, paste and remove keep notes and loop points aligned across all tracks', () => {
  const twice = editBar(song, 1, 'duplicate')
  assert.equal(twice.loopEndBeat, 20)
  musicTracks(twice).forEach((t, i) => {
    assert.deepEqual(barNotes(t, 2), barNotes(tracks[i], 1))
    assert.deepEqual(barNotes(t, 3), barNotes(tracks[i], 2))
  })
  assert.deepEqual(editBar(twice, 2, 'remove'), song)
  const shifted = editBar({ ...song, loopStartBeat: 4, loopEndBeat: 8 }, 0, 'add')
  assert.equal(shifted.loopStartBeat, 8)
  assert.equal(shifted.loopEndBeat, 12)
  assert.ok(musicTracks(shifted).every((t) => !barNotes(t, 1).length))
  const removed = editBar(shifted, 2, 'remove')
  assert.deepEqual([removed.loopStartBeat, removed.loopEndBeat], [0, 16])
  const pasted = replaceBar(tracks[0], 2, barNotes(tracks[0], 0))
  assert.deepEqual(barNotes(pasted, 2), barNotes(tracks[0], 0))
  assert.deepEqual(barNotes(pasted, 1), barNotes(tracks[0], 1))
  assert.equal(editBar(empty, 0, 'remove'), empty)
})
test('voice color, drum keys, note intensity, mute and loop cropping reach the rendered mix', () => {
  const samples = (instrument: Instrument, midi = 60, velocity = 100) =>
    renderPCM(oneNote(empty, instrument, midi, velocity)).samples
  const voices = (Object.keys(instrumentNames) as Instrument[])
    .filter((i) => !isKit(i))
    .map((i) => samples(i))
  for (let i = 36; i <= 41; i++) voices.push(samples('drums', i), samples('kit', i))
  voices.forEach((v, i) => {
    assert.ok(v.some(Boolean))
    for (const other of voices.slice(0, i)) assert.notDeepEqual(v, other)
  })
  const soft = samples('bell', 60, 50),
    normal = samples('bell')
  assert.ok(soft.every((v, i) => Math.abs(v * 2 - normal[i]) <= 1))
  assert.deepEqual(
    renderPCM(
      arrange(
        song,
        tracks.map((t, i) => ({ ...t, muted: i !== 1 })),
      ),
    ).samples,
    renderPCM(arrange(song, [tracks[1]])).samples,
  )
  assert.ok(
    renderPCM(
      arrange(
        song,
        tracks.map((t) => ({ ...t, gainPercent: 0 })),
      ),
    ).samples.every((x) => !x),
  )
  assert.deepEqual(
    renderPCM({ ...song, loopStartBeat: 2.25, loopEndBeat: 8 }).samples,
    renderPCM(song).samples.slice(67500, 240000),
  )
  const longest = { ...empty, bars: 128, loopEndBeat: 512, bpm: 40 }
  assert.equal(editBar(longest, 2, 'add'), longest)
  assert.equal(renderPCM(longest).samples.length, 36864000)
})
test('reject invalid multi-track input before synthesis or saving', () => {
  for (const patch of [
    { bars: 129 },
    { bars: 0 },
    { loopEndBeat: 16.25 },
    { tracks: Array(16).fill(tracks[0]) },
    { tracks: [] },
  ])
    assert.throws(() => validateAudio({ ...song, ...patch }))
  for (const change of [
    { instrument: 'guitar' },
    { gainPercent: 101 },
    { muted: 1 },
    { instrument: 'drums', notes: tracks[0].notes },
    { notes: [...tracks[0].notes, ...tracks[0].notes] },
  ]) {
    assert.throws(() => validateAudio(arrange(song, [tracks[0], { ...tracks[1], ...change } as MusicTrack])))
  }
  for (const change of [
    { velocity: 0 },
    { velocity: 151 },
    { lengthBeats: 0.3 },
    { startBeat: 3.75 },
    { startBeat: 16 },
  ]) {
    assert.throws(() => validateAudio({ ...song, notes: [{ ...tracks[0].notes[0], ...change }] }))
  }
})
test('original and extended music sources keep editable tracks and matching output through backup', async () => {
  const docs: Music[] = [
    { ...empty, notes: pattern('tune', 'C') },
    { ...newEffect('music', 'assets/bell.wav'), ...arrangedPresets[0].settings, muted: true },
    {
      ...newEffect('music', 'assets/soft.wav'),
      notes: [{ midiNote: 60, startBeat: 0, lengthBeats: 1, velocity: 55 }],
    },
  ]
  let p = project('songs', [file('main.lua', encode('return 1'))])
  for (const doc of docs) p = putEffect(p, doc)
  const saved = await restore(await backup(await built(p)))
  for (const [i, d] of docs.entries()) {
    const path = saved.assets.find((a) => a.outputPaths[0] === d.path)!.sourcePaths[0]
    const source = saved.files.find((f) => f.path === path)!
    assert.equal(JSON.parse(decode(source.data)).schemaVersion, i === 0 ? 1 : 2)
    const restored = readEffect(saved, source) as Music
    assert.deepEqual(encodeWav(renderPCM(restored)), saved.files.find((f) => f.path === d.path)!.data)
    assert.deepEqual(renderPCM(restored).samples, renderPCM(d).samples)
    assert.equal(musicTracks(restored).length, musicTracks(d).length)
    assert.equal(putEffect(saved, restored), saved)
  }
})

test('each scene has a playable arrangement with a distinct second half', () => {
  assert.deepEqual(Object.values(instrumentGroups).flat().sort(), Object.keys(instrumentNames).sort())
  const choices = musicPresets.filter((p) => p.id !== 'music')
  assert.equal(choices.length, 21)
  const variants = choices.filter((p) => p.id.endsWith('-duet'))
  assert.equal(variants.length, 7)
  for (const p of choices) {
    const d = { ...empty, ...p.settings }
    const tracks = musicTracks(d)
    assert.ok(tracks.length >= 4 && tracks.every((t) => t.instrument !== 'sine'))
    assert.ok(isKit(tracks[3].instrument))
    if (p.id.startsWith('four-beat')) {
      assert.equal(d.loopEndBeat, 192)
      assert.equal(d.sections?.length, 6)
      assert.equal(d.bars, 48)
    }
    assert.ok(d.bars && d.bars >= 16 && d.bars <= 64)
    assert.equal(d.sections?.at(-1)?.end, d.bars)
    assert.notDeepEqual(barNotes(d, 0), barNotes(d, d.bars - 1))
    const pcm = renderPCM(d).samples
    assert.equal(pcm.length, Math.round((48000 * 60 * d.loopEndBeat) / d.bpm))
    assert.ok(pcm.some(Boolean) && pcm.every((x) => Math.abs(x) <= 31130))
    const loopFrame = d.introOnce ? Math.round((48000 * 60 * d.loopStartBeat) / d.bpm) : 0
    assert.ok(Math.abs(pcm[loopFrame] - pcm.at(-1)!) < 2000, p.id)
  }
  for (const p of variants) {
    const base = choices.find((o) => o.id === p.id.slice(0, -5))!
    assert.notEqual(base.settings?.instrument, p.settings?.instrument)
    assert.notEqual(base.settings?.bpm, p.settings?.bpm)
    assert.notDeepEqual(base.settings?.tracks, p.settings?.tracks)
  }
})
test('station charts follow the lead and chord onsets and leave enough time to release holds', () => {
  for (const preset of musicPresets.filter((p) => p.id.startsWith('four-beat'))) {
    const song = { ...empty, ...preset.settings }
    const tracks = musicTracks(song)
    assert.equal(tracks.length, 6)
    for (const [index, station] of stations.entries()) {
      assert.equal(station.bars.length, 8)
      assert.ok(station.bars.every((b) => b.length === 8))
      assert.equal(station.bars[0], '........')
      const grid = station.bars.join('')
      const start = index * 32
      for (const [step, mark] of [...grid].entries()) {
        const at = start + step / 2
        const notes = tracks[0].notes.filter((n) => n.startBeat === at)
        if (mark === '.') {
          assert.equal(notes.length, 0)
          continue
        }
        assert.equal(notes.length, 1)
        assert.equal(
          tracks[5].notes.some((n) => n.startBeat === at),
          stationLanes[mark].length === 2,
        )
        if ('DFJK'.includes(mark)) {
          assert.equal(notes[0].lengthBeats, 1.5)
          assert.equal(grid.slice(step + 1, step + 4), '...')
        }
      }
    }
  }
})

test('sustained instruments keep sounding past the sample and fade after release at either sample rate', () => {
  for (const sampleRateHz of [44100, 48000] as const) {
    const song = {
      ...empty,
      bpm: 40,
      sampleRateHz,
      instrument: 'violin' as const,
      notes: [{ midiNote: 72, startBeat: 0, lengthBeats: 3 }],
    }
    const s = renderPCM(song).samples
    assert.ok(s.slice(4 * sampleRateHz, 4.5 * sampleRateHz).some(Boolean))
    assert.ok(s.slice(4.5 * sampleRateHz, 4.6 * sampleRateHz).some(Boolean))
    assert.ok(!s.slice(5 * sampleRateHz).some(Boolean))
  }
})
