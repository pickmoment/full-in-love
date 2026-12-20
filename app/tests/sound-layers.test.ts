import { test } from 'node:test'
import assert from 'node:assert/strict'
import { backup, restore } from '../src/archive/backup.ts'
import {
  composeSfx,
  newEffect,
  putEffect,
  readEffect,
  soundVoices,
  type SfxVoice,
} from '../src/project/effects.ts'
import { project, file, encode, decode } from '../src/project/model.ts'
import { renderPCM, encodeWav } from '../src/project/pcm.ts'
import { soundLessons } from '../src/project/sound-lessons.ts'
import { built } from '../src/project/generation.ts'

const tone: SfxVoice = { waveform: 'triangle', pitchHz: 200, durationSec: 0.1, shape: { gainPercent: 30 } }
const doc = newEffect('sfx', 'assets/test.wav')

test('delayed layers overlap at the right sample and muting keeps the clip length', () => {
  for (const sampleRateHz of [44100, 48000] as const) {
    const base = { ...doc, sampleRateHz }
    const second: SfxVoice = { ...tone, waveform: 'saw', delayMs: 55 }
    const first = renderPCM(composeSfx(base, [tone])).samples
    const tail = renderPCM(composeSfx(base, [second])).samples
    const mix = renderPCM(composeSfx(base, [tone, second])).samples
    const delay = Math.round(sampleRateHz * 0.055)
    assert.equal(mix.length, first.length + delay)
    assert.ok(tail.slice(0, delay).every((s) => s === 0))
    assert.deepEqual(first.slice(0, delay), mix.slice(0, delay))
    assert.ok(mix.every((s, i) => Math.abs(s - (first[i] ?? 0) - tail[i]) <= 1))
    assert.deepEqual(renderPCM(composeSfx(base, [{ ...tone, muted: true }, second])).samples, tail)
    assert.ok(
      renderPCM(
        composeSfx(base, [
          { ...tone, muted: true },
          { ...second, muted: true },
        ]),
      ).samples.every((s) => !s),
    )
  }
})

test('overlapping peaks are scaled proportionally, with no flat clipped peaks', () => {
  const voice: SfxVoice = {
    waveform: 'triangle',
    durationSec: 0.15,
    pitchHz: 200,
    shape: { gainPercent: 100 },
  }
  const full = renderPCM(composeSfx(doc, [voice])).samples
  const mix = renderPCM(composeSfx(doc, Array(4).fill(voice))).samples
  assert.ok(mix.every((v, i) => Math.abs(v - full[i]) <= 1))
  assert.equal(Math.max(...mix), 32767)
  assert.throws(() => renderPCM(composeSfx(doc, Array(5).fill(voice))), /레이어/)
  for (const patch of [
    { delayMs: 2001 },
    { delayMs: -1 },
    { pitchHz: 0 },
    { shape: { gainPercent: 123 } },
    { waveform: 'bad' },
    { muted: 1 },
  ]) {
    assert.throws(
      () => renderPCM(composeSfx(doc, [voice, { ...voice, ...patch } as SfxVoice])),
      /효과음 설정/,
    )
  }
})

test('the final mix in both guided examples matches the corresponding preset', () => {
  for (const id of ['treasure', 'slam'] as const) {
    const sound = newEffect('sfx', doc.path, id)
    const steps = soundLessons[id]
    for (const step of steps) {
      const variants = step.choices.map((choice) => renderPCM(composeSfx(sound, choice.voices)).samples)
      assert.ok(variants.every((samples) => samples.some(Boolean)))
      assert.notDeepEqual(variants[0], variants.at(-1))
    }
    assert.deepEqual(steps.at(-1)!.choices.at(-1)!.voices, soundVoices(sound))
  }
})

test('legacy and layered sources keep the proper schema, waveform and WAV after restore', async () => {
  let p = project('layers', [file('main.lua', encode('return 1'))])
  const docs = (['coin', 'pickup', 'treasure', 'slam', 'warp', 'chime'] as const).map((id) =>
    newEffect('sfx', 'assets/' + id + '.wav', id),
  )
  for (const d of docs) p = putEffect(p, d)
  const saved = await restore(await backup(await built(p)))
  for (const [i, d] of docs.entries()) {
    const source = saved.assets.find((a) => a.outputPaths[0] === d.path)!.sourcePaths[0]
    const entry = saved.files.find((f) => f.path === source)!
    assert.equal(JSON.parse(decode(entry.data)).schemaVersion, Math.min(i + 1, 3))
    assert.deepEqual(readEffect(saved, entry), d)
    assert.deepEqual(saved.files.find((f) => f.path === d.path)!.data, encodeWav(renderPCM(d)))
  }
})

test('preview exposes isolated waveforms without delay or mute and preserves the WAV mix', () => {
  for (const id of ['treasure', 'slam', 'warp', 'chime'] as const) {
    const sound = { ...newEffect('sfx', doc.path, id), muted: true }
    const preview = renderPCM(sound, true)
    assert.deepEqual(preview.samples, renderPCM(sound).samples)
    const voices = soundVoices(sound)
    assert.equal(preview.voiceSamples?.length, voices.length)
    voices.forEach((voice, i) => {
      const solo = composeSfx(sound, [{ ...voice, muted: false, delayMs: 0 }])
      assert.deepEqual(preview.voiceSamples?.[i], renderPCM(solo).samples)
    })
  }
})
