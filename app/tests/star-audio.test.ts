import assert from 'node:assert/strict'
import test from 'node:test'
import { starCues, starSounds, starTheme } from '../src/course/master/star-audio.ts'
import { encodeWav, renderPCM } from '../src/project/pcm-core.ts'
import { musicTracks } from '../src/project/music.ts'

test('유리별 관측소 · 다섯 효과음과 다섯 트랙의 반복 음악은 2MB 안에 들어간다', () => {
  const sounds = starSounds()
  assert.deepEqual(
    sounds.map((s) => s.path),
    Object.values(starCues).map((c) => c.path),
  )
  const theme = starTheme('assets/theme.wav')
  assert.equal(musicTracks(theme).length, 5)
  let bytes = 0
  for (const sound of [...sounds, theme]) {
    const pcm = renderPCM(sound)
    bytes += encodeWav(pcm).length
    const peak = pcm.samples.reduce((max, sample) => Math.max(max, Math.abs(sample)), 0)
    assert.ok(peak > 8000 && peak < 32767, sound.path)
    assert.equal(pcm.samples[0], 0)
    assert.equal(pcm.samples.at(-1), 0)
    if (sound.kind === 'music')
      assert.equal(pcm.samples.length, Math.round((32 * 60 * pcm.sampleRateHz) / theme.bpm))
    else assert.ok(pcm.samples.length < pcm.sampleRateHz)
  }
  assert.ok(bytes < 2_000_000)
})

test('유리별 관측소 · 90ms 간격의 8단계 연쇄에서 세 음성이면 잔향까지 재생된다', () => {
  const sounds = starSounds()
  const steps = [0, 3, 5, 7, 10, 12, 15, 17]
  for (const cue of [starCues.count, starCues.multiply]) {
    const sound = sounds.find((s) => s.path === cue.path)!
    const { samples, sampleRateHz } = renderPCM(sound)
    const duration = samples.length / sampleRateHz
    const gap = 0.09
    assert.ok(cue.gap < gap)
    const freeAt = [0, 0, 0]
    let lastRate = 0
    let overlap = false
    steps.forEach((semitones, index) => {
      const rate = 2 ** ((semitones * cue.rise) / 12)
      assert.ok(rate > lastRate)
      const at = index * gap
      if (freeAt.some((end) => end > at)) overlap = true
      const voice = freeAt.findIndex((end) => end <= at)
      assert.ok(voice >= 0)
      freeAt[voice] = at + duration / rate
      lastRate = rate
    })
    assert.ok(overlap)
  }
})
