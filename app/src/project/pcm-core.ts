import {
  orderedNotes,
  audible,
  soundVoices,
  type SfxVoice,
  validateAudio,
  type AudioEffect,
  type Music,
  type SampleRate,
  type SfxShape,
  type Waveform,
} from './effects.ts'
import { beatsIn, maxBars, musicTracks, trackOn, isSampled, type Instrument, type Sampled } from './music.ts'
import { anchorsFor, mixSample, type Bank } from './instrument-samples.ts'
import type { Bytes } from './model.ts'

export type PCM = {
  sampleRateHz: SampleRate
  samples: Int16Array<ArrayBuffer>
  introFrames?: number
  voiceSamples?: Int16Array<ArrayBuffer>[]
}
const maxFrames = 288000 * maxBars
const headerSize = 44

// MIDI 0 through 127, frozen for the effects v1 generator.
const midiHz = [
  8.175798915643707, 8.661957218027252, 9.177023997418988, 9.722718241315029, 10.300861153527183,
  10.913382232281373, 11.562325709738575, 12.249857374429663, 12.978271799373287, 13.75, 14.567617547440307,
  15.433853164253883, 16.351597831287414, 17.323914436054505, 18.354047994837977, 19.445436482630058,
  20.601722307054366, 21.826764464562746, 23.12465141947715, 24.499714748859326, 25.956543598746574, 27.5,
  29.13523509488062, 30.86770632850775, 32.70319566257483, 34.64782887210901, 36.70809598967594,
  38.890872965260115, 41.20344461410875, 43.653528929125486, 46.2493028389543, 48.999429497718666,
  51.91308719749314, 55, 58.27047018976124, 61.7354126570155, 65.40639132514966, 69.29565774421802,
  73.41619197935188, 77.78174593052023, 82.4068892282175, 87.30705785825097, 92.4986056779086,
  97.99885899543733, 103.82617439498628, 110, 116.54094037952248, 123.47082531403103, 130.8127826502993,
  138.59131548843604, 146.8323839587038, 155.56349186104046, 164.81377845643496, 174.61411571650194,
  184.9972113558172, 195.99771799087463, 207.65234878997256, 220, 233.08188075904496, 246.94165062806206,
  261.6255653005986, 277.1826309768721, 293.6647679174076, 311.1269837220809, 329.6275569128699,
  349.2282314330039, 369.9944227116344, 391.99543598174927, 415.3046975799451, 440, 466.1637615180899,
  493.8833012561241, 523.2511306011972, 554.3652619537442, 587.3295358348151, 622.2539674441618,
  659.2551138257398, 698.4564628660078, 739.9888454232688, 783.9908719634985, 830.6093951598903, 880,
  932.3275230361799, 987.7666025122483, 1046.5022612023945, 1108.7305239074883, 1174.6590716696303,
  1244.5079348883237, 1318.5102276514797, 1396.9129257320155, 1479.9776908465376, 1567.981743926997,
  1661.2187903197805, 1760, 1864.6550460723597, 1975.533205024496, 2093.004522404789, 2217.4610478149766,
  2349.31814333926, 2489.0158697766474, 2637.02045530296, 2793.825851464031, 2959.955381693075,
  3135.9634878539946, 3322.437580639561, 3520, 3729.3100921447194, 3951.066410048992, 4186.009044809578,
  4434.922095629953, 4698.63628667852, 4978.031739553295, 5274.04091060592, 5587.651702928062,
  5919.91076338615, 6271.926975707989, 6644.875161279122, 7040, 7458.620184289437, 7902.132820097988,
  8372.018089619156, 8869.844191259906, 9397.272573357044, 9956.06347910659, 10548.081821211836,
  11175.303405856126, 11839.8215267723, 12543.853951415975,
]

function checkFrames(frames: number) {
  if (
    !Number.isSafeInteger(frames) ||
    frames < 1 ||
    frames > maxFrames ||
    frames * 2 + headerSize > 0xffffffff
  )
    throw Error('지원하지 않는 PCM 길이 · ' + frames)
}

// Fixed range reduction and odd polynomial avoid implementation-dependent Math.sin.
function sine(phase: number) {
  let turn = phase - Math.floor(phase)
  if (turn > 0.5) turn -= 1
  if (turn > 0.25) turn = 0.5 - turn
  if (turn < -0.25) turn = -0.5 - turn
  const x = turn * (2 * Math.PI)
  const t = x * x
  return (
    x *
    (1 +
      t *
        (-1 / 6 + t * (1 / 120 + t * (-1 / 5040 + t * (1 / 362880 + t * (-1 / 39916800 + t / 6227020800))))))
  )
}

function wave(phase: number, waveform: Waveform) {
  if (waveform === 'sine') return sine(phase)
  const turn = phase - Math.floor(phase)
  if (waveform === 'saw') return turn * 2 - 1
  if (waveform === 'square') return turn < 0.5 ? 1 : -1
  return 1 - 4 * Math.abs(turn - 0.25 - Math.floor(turn + 0.25))
}

function envelope(frames: number, sampleRateHz: SampleRate, shape?: SfxShape) {
  const quarter = Math.floor(frames / 4)
  const attack =
    shape?.attackMs === undefined
      ? Math.min(quarter, Math.floor(sampleRateHz * 0.005))
      : Math.max(1, Math.round((shape.attackMs * sampleRateHz) / 1000))
  const release =
    shape?.releaseMs === undefined
      ? Math.min(quarter, Math.floor(sampleRateHz * 0.01))
      : Math.max(1, Math.round((shape.releaseMs * sampleRateHz) / 1000))
  return (offset: number) => Math.min(1, offset / attack, (frames - 1 - offset) / release)
}

const quantize = (v: number) => Math.round(32767 * Math.max(-1, Math.min(1, v)))

// Each note starts at phase zero. Percussion uses repeatable noise and a falling pitch.
function instrumentSample(
  instrument: Exclude<Instrument, Sampled>,
  midi: number,
  phase: number,
  t: number,
  noise: number,
) {
  switch (instrument) {
    case 'sine':
      return sine(phase)
    case 'keys':
      return (sine(phase) + 0.24 * sine(phase * 2) + 0.1 * sine(phase * 3)) / (1 + 4 * t)
    case 'bell':
      return (0.78 * sine(phase) + 0.3 * sine(phase * 2.01) + 0.16 * sine(phase * 3.97)) / (1 + 3 * t)
    case 'pluck':
      return (wave(phase, 'triangle') + 0.25 * sine(phase * 2)) / (1 + 11 * t)
    case 'chip':
      return 0.56 * wave(phase, 'square')
    case 'pad':
      return 0.36 * (sine(phase) + sine(phase * 1.006) + 0.6 * wave(phase * 0.997, 'triangle'))
    case 'bass':
      return 0.88 * sine(phase) + 0.24 * wave(2 * phase, 'triangle')
    case 'drums': {
      const body = t / (1 + 26 * t)
      switch (midi) {
        case 36:
          return (sine(48 * t + 135 * body) + (0.16 * noise) / (1 + 160 * t)) / (1 + 8 * t)
        case 37:
          return (0.75 * noise + 0.42 * sine(176 * t + 42 * body)) / (1 + 18 * t)
        case 38:
          return (0.58 * noise) / (1 + 80 * t)
        case 39:
          return (0.45 * noise) / (1 + 14 * t)
        case 40:
          return sine(102 * t + 89 * body) / (1 + 10 * t)
        default:
          return ((0.75 * noise) / (1 + 22 * t)) * (t < 0.038 ? (Math.floor(t * 150) % 2 ? 0.3 : 1) : 0.8)
      }
    }
  }
}

function renderMusic(d: Music, bank: Bank) {
  const at = (beat: number) => Math.round((beat * 60 * d.sampleRateHz) / d.bpm)
  const long = (d.bars ?? 1) > 8
  // A short preview from a long arrangement only needs one preceding bar of releases.
  const begin = d.introOnce ? 0 : d.loopStartBeat
  const skip = long ? at(Math.max(0, Math.floor(begin / 4) * 4 - 4)) : 0
  const first = at(begin) - skip,
    end = at(d.loopEndBeat) - skip
  const total = long || d.introOnce ? end : at(beatsIn(d))
  const wrap = d.introOnce ? at(d.loopStartBeat) : 0
  checkFrames(total)
  checkFrames(end - first)
  const tracks = musicTracks(d)
  const mix = long ? new Float32Array(total) : new Float64Array(total)
  // Retain the full-measure polyphony scaling of original sine projects.
  const original = tracks.length === 1 && d.instrument === 'sine'
  const events = original ? new Int16Array(total + 1) : undefined
  for (const track of tracks) {
    if (!trackOn(track) || !track.notes.length) continue
    const instrument = track.instrument
    const anchors = isSampled(instrument) ? anchorsFor(instrument, bank) : undefined
    const gain = (track.gainPercent ?? 100) / 100
    for (const n of orderedNotes(track.notes)) {
      const from = at(n.startBeat) - skip,
        until = at(n.startBeat + n.lengthBeats) - skip
      if (from < 0 || from >= total) continue
      const count = until - from
      checkFrames(count)
      if (events) {
        events[from]++
        events[Math.min(total, until)]--
      }
      const noteGain = gain * ((n.velocity ?? 100) / 100)
      if (isSampled(instrument)) {
        mixSample(
          mix,
          anchors!,
          n.midiNote,
          midiHz,
          d.sampleRateHz,
          from,
          count,
          noteGain,
          instrument === 'kit',
          wrap,
        )
        continue
      }
      const shape =
        instrument === 'pad'
          ? { attackMs: 65, releaseMs: 120 }
          : instrument === 'drums'
            ? { attackMs: 1, releaseMs: 18 }
            : undefined
      const amp = envelope(count, d.sampleRateHz, shape)
      const freq = midiHz[n.midiNote]
      let seed = (from + skip + 1) * 37 + n.midiNote
      for (let i = 0; i < count && from + i < total; i++) {
        if (instrument === 'drums') seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
        const phase = (i * freq) / d.sampleRateHz
        const sample = instrumentSample(
          instrument,
          n.midiNote,
          phase,
          i / d.sampleRateHz,
          seed / 2147483648 - 1,
        )
        mix[from + i] += sample * amp(i) * noteGain
      }
    }
  }
  // Subtle early reflections for room depth. Circular offsets keep the full loop seamless.
  if (tracks.some((t) => trackOn(t) && t.notes.length && isSampled(t.instrument) && t.instrument !== 'kit')) {
    const taps = [
      [31, 0.095],
      [53, 0.073],
      [89, 0.055],
      [137, 0.033],
    ].map(([ms, amount]) => [Math.round((d.sampleRateHz * ms) / 1000), amount])
    // Walk backwards so long scores need only a small dry tail, not a second full mix.
    const tail = mix.slice(Math.max(wrap, total - taps[taps.length - 1][0]))
    for (let i = total - 1; i >= 0; i--) {
      for (const [delay, amount] of taps) {
        if (i < wrap) {
          if (i >= delay) mix[i] += mix[i - delay] * amount
        } else if (i - delay >= wrap) mix[i] += mix[i - delay] * amount
        else if (!skip) {
          // A very short selection may be shorter than a single reflection.
          const offset = (wrap + delay - i - 1) % tail.length
          mix[i] += tail[tail.length - 1 - offset] * amount
        }
      }
    }
  }
  let peak = 1
  if (events) {
    let voices = 0
    for (const change of events) {
      voices += change
      peak = Math.max(peak, voices)
    }
  } else {
    for (const v of mix) peak = Math.max(peak, (Math.abs(v) * 0.55) / 0.95)
  }
  const samples = new Int16Array(end - first)
  for (let i = first; i < end; i++) samples[i - first] = quantize((mix[i] / peak) * 0.55)
  // At a cut, taper both sides of the join. This keeps the separate intro and body
  // playable independently, even when a held note crosses the split.
  if (wrap || (long && (begin > 0 || d.loopEndBeat < beatsIn(d)))) {
    const fade = Math.min(
      Math.round(d.sampleRateHz * 0.004),
      Math.floor((samples.length - wrap) / 2),
      wrap || Infinity,
    )
    for (let i = 0; i < fade; i++) {
      samples[wrap + i] *= i / fade
      samples[samples.length - 1 - i] *= i / fade
      if (wrap) samples[wrap - 1 - i] *= i / fade
    }
  }
  return samples
}

function mixVoice(
  mix: Float64Array,
  d: SfxVoice,
  sampleRateHz: SampleRate,
  first: number,
  frames: number,
  preview?: Int16Array,
) {
  const amp = envelope(frames, sampleRateHz, d.shape)
  const gain = (d.shape?.gainPercent ?? 65) / 100
  const noiseAmount = (d.shape?.noisePercent ?? 0) / 100
  const pitchChange = (d.shape?.endPitchHz ?? d.pitchHz) - d.pitchHz
  // Integrate the linear pitch sweep to keep the oscillator phase continuous.
  const sweep = pitchChange / (2 * (frames - 1) * sampleRateHz)
  let seed = 1
  for (let i = 0; i < frames; i++) {
    const phase = (i * d.pitchHz) / sampleRateHz + sweep * i * i
    const tone = wave(phase, d.waveform)
    let signal = tone
    if (noiseAmount > 0) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      const noise = seed / 2147483648 - 1
      signal = tone * (1 - noiseAmount) + noise * noiseAmount
    }
    const value = signal * amp(i) * gain
    if (preview) preview[i] = quantize(value)
    if (!d.muted) mix[first + i] += value
  }
}
export function renderPCM(d: AudioEffect, includeVoices = false, bank: Bank = {}): PCM {
  validateAudio(d)
  const { sampleRateHz } = d
  if (d.kind === 'music')
    return {
      sampleRateHz,
      samples: renderMusic(d, bank),
      ...(d.introOnce ? { introFrames: Math.round((d.loopStartBeat * 60 * sampleRateHz) / d.bpm) } : {}),
    }
  const voices = soundVoices(d).map((voice) => ({
    voice,
    first: Math.round(((voice.delayMs ?? 0) * sampleRateHz) / 1000),
    frames: Math.round(voice.durationSec * sampleRateHz),
  }))
  // Muting a layer leaves the timing of the clip intact.
  const length = Math.max(...voices.map((v) => v.first + v.frames))
  checkFrames(length)
  const mix = new Float64Array(length)
  // Show each voice before the mix, without leading silence, even when muted.
  const voiceSamples = includeVoices ? voices.map(({ frames }) => new Int16Array(frames)) : undefined
  for (const [i, { voice, first, frames }] of voices.entries()) {
    if (includeVoices || audible(voice)) mixVoice(mix, voice, sampleRateHz, first, frames, voiceSamples?.[i])
  }
  // Reduce the whole mix only when overlapping peaks would clip.
  let peak = 1
  if (voices.length > 1) for (const value of mix) peak = Math.max(peak, Math.abs(value))
  const samples = Int16Array.from(mix, (value) => quantize(value / peak))
  return voiceSamples ? { sampleRateHz, samples, voiceSamples } : { sampleRateHz, samples }
}

export function encodeWav({ sampleRateHz, samples }: PCM): Bytes {
  checkFrames(samples.length)
  if (sampleRateHz !== 44100 && sampleRateHz !== 48000) throw Error('지원하지 않는 WAV 샘플레이트')
  const dataSize = samples.length * 2
  const wav = new Uint8Array(headerSize + dataSize)
  const view = new DataView(wav.buffer)
  const tag = (offset: number, value: string) => {
    for (let i = 0; i < value.length; i++) wav[offset + i] = value.charCodeAt(i)
  }
  tag(0, 'RIFF')
  view.setUint32(4, wav.length - 8, true)
  tag(8, 'WAVE')
  tag(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, sampleRateHz, true)
  view.setUint32(28, sampleRateHz * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  tag(36, 'data')
  view.setUint32(40, dataSize, true)
  for (let i = 0; i < samples.length; i++) view.setInt16(headerSize + i * 2, samples[i], true)
  return wav
}
