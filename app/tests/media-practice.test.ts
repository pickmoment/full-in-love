import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { mediaProject, mediaStatus, mediaSteps, mediaTitle } from '../src/course/media-practice.ts'
import { frame, putArt, readArt } from '../src/project/art.ts'
import { composeSfx, putEffect, readEffect, sfxPresets, soundVoices } from '../src/project/effects.ts'
import { built } from '../src/project/generation.ts'
import { decode } from '../src/project/model.ts'
import { arrange, musicTracks } from '../src/project/music.ts'
import { png, raster } from '../src/project/png.ts'
import { resizeStrip } from '../src/project/resample.ts'
import { freshLayer, settings, upgrade } from '../src/project/vfx.ts'

test('the signal lab validates the actual image, animation, sound, score and reused animation in the effect', async (t) => {
  const fetch = globalThis.fetch
  t.mock.method(globalThis, 'fetch', async (url: string) =>
    url.startsWith('data:') ? fetch(url) : new Response(readFileSync(url)),
  )
  let p = await mediaProject()
  const status = (index: number) => mediaStatus(p, index)
  const entry = (index: number) => status(index).entry!
  assert.equal(p.name, mediaTitle)
  assert.equal(p.assetCourse, undefined)
  assert.equal(mediaSteps.at(-1)?.path, '')
  const edits = mediaSteps.slice(0, -1)
  for (const [i, step] of edits.entries()) {
    assert.equal(status(i).path, step.path)
    assert.equal(entry(i).owner, 'source')
    assert.equal(status(i).ready, false)
    assert.ok(p.assets.find((a) => a.outputPaths[0] === step.path)?.status === 'ready')
  }

  const star = readArt(p, entry(0))
  assert.equal(star.kind, 'pixel')
  const larger = resizeStrip(star, { width: 32, height: 32 }, 'nearest')
  p = await built(putArt(p, larger))
  assert.equal(status(0).ready, false)
  const image = raster(larger.frames[0].bytes)
  image.data.set([255, 255, 255, 255], (14 * 32 + 16) * 4)
  p = putArt(p, { ...larger, frames: [frame(png(image))] })
  assert.equal(status(0).ready, false, 'generation must finish before advancing')
  p = await built(p)
  assert.equal(status(0).ready, true)

  const gem = readArt(p, entry(1))
  assert.equal(gem.kind, 'animation')
  const frames = gem.frames.slice()
  frames.splice(3, 0, frame(frames[2].bytes.slice()))
  p = await built(putArt(p, { ...gem, frames }))
  assert.equal(status(1).ready, false)
  p = await built(putArt(p, { ...gem, frames, fps: 10 }))
  assert.equal(status(1).ready, true)

  const click = readEffect(p, entry(2))
  assert.equal(click.kind, 'sfx')
  const rise = { ...click, pitchHz: 440, durationSec: 0.16, shape: { endPitchHz: 880, releaseMs: 100 } }
  p = await built(putEffect(p, rise))
  assert.equal(status(2).ready, true)
  assert.equal(status(3).ready, false)
  const high = sfxPresets.treasure.layers![0]
  const echo = { ...high, delayMs: 160, shape: { ...high.shape, gainPercent: 25 } }
  const voices = soundVoices(rise)
  p = await built(putEffect(p, composeSfx(rise, [...voices, { ...echo, muted: true }])))
  assert.equal(status(3).ready, false)
  p = await built(putEffect(p, composeSfx(rise, [...voices, echo])))
  assert.equal(status(3).ready, true)

  const song = readEffect(p, entry(4))
  assert.equal(song.kind, 'music')
  const tracks = musicTracks(song)
  tracks[0] = { ...tracks[0], instrument: 'bell', gainPercent: 45 }
  tracks[3] = { ...tracks[3], gainPercent: 30 }
  const mix = arrange(song, tracks)
  p = await built(putEffect(p, mix))
  assert.equal(status(4).ready, true)
  assert.equal(status(5).ready, false)
  p = await built(putEffect(p, { ...mix, introOnce: true, loopStartBeat: 4, loopEndBeat: 20 }))
  assert.equal(status(5).ready, true)
  assert.ok(p.files.some((f) => f.path === 'assets/loop-intro.ogg' && f.data.length > 0))

  const spark = readEffect(p, entry(6))
  assert.equal(spark.kind, 'spark')
  const gemLayer = { ...freshLayer('sprite'), animation: true, sprite: gem.path, life: 0.5 }
  const layers = [...upgrade(spark).layers, gemLayer]
  p = await built(putEffect(p, { ...spark, ...settings(layers) }))
  assert.equal(status(6).ready, true)
  assert.equal(status(7).ready, false)
  layers.push({ ...freshLayer('ring'), start: 0.16, endSize: 120 })
  p = await built(putEffect(p, { ...spark, ...settings(layers, true) }))
  assert.equal(status(7).ready, false)
  p = await built(putEffect(p, { ...spark, ...settings(layers) }))
  assert.match(decode(p.files.find((f) => f.path === 'assets/spark.lua')!.data), /assets\.glint_frames/)
  for (const i of edits.keys()) assert.equal(status(i).ready, true, status(i).message)
})
