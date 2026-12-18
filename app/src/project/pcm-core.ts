import {
  orderedNotes,
  validateAudio,
  type AudioEffect,
  type Music,
  type SampleRate,
  type SfxShape,
  type Waveform,
} from './effects.ts'
import type { Bytes } from './model.ts'

export type PCM = { sampleRateHz: SampleRate; samples: Int16Array<ArrayBuffer> }
const maxFrames = 288000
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

function renderMusic(d: Music) {
  const at = (beat: number) => Math.round((beat * 60 * d.sampleRateHz) / d.bpm)
  const first = at(d.loopStartBeat)
  const end = at(d.loopEndBeat)
  const barEnd = at(4)
  checkFrames(barEnd)
  if (first < 0 || end > barEnd) throw Error('반복 샘플 범위 오류')
  checkFrames(end - first)

  const timed = orderedNotes(d.notes).map((note) => ({
    frequency: midiHz[note.midiNote],
    first: at(note.startBeat),
    end: at(note.startBeat + note.lengthBeats),
  }))
  for (const n of timed) {
    if (n.first < 0 || n.end > barEnd) throw Error('음표 샘플 범위 오류')
    checkFrames(n.end - n.first)
  }
  const events = new Int16Array(barEnd + 1)
  const mix = new Float64Array(barEnd)
  for (const n of timed) {
    events[n.first]++
    events[n.end]--
    const amp = envelope(n.end - n.first, d.sampleRateHz)
    for (let i = n.first; i < n.end; i++) {
      const offset = i - n.first
      mix[i] += sine((offset * n.frequency) / d.sampleRateHz) * amp(offset)
    }
  }
  let voices = 0
  let peak = 1
  for (const change of events) {
    voices += change
    peak = Math.max(peak, voices)
  }
  const samples = new Int16Array(end - first)
  for (let i = first; i < end; i++) samples[i - first] = quantize((mix[i] / peak) * 0.55)
  return samples
}

export function renderPCM(d: AudioEffect): PCM {
  validateAudio(d)
  const { sampleRateHz } = d
  if (d.kind === 'music') return { sampleRateHz, samples: renderMusic(d) }
  const frames = Math.round(d.durationSec * sampleRateHz)
  checkFrames(frames)
  const amp = envelope(frames, sampleRateHz, d.shape)
  const gain = (d.shape?.gainPercent ?? 65) / 100
  const noiseAmount = (d.shape?.noisePercent ?? 0) / 100
  const pitchChange = (d.shape?.endPitchHz ?? d.pitchHz) - d.pitchHz
  // Integrate the linear pitch sweep to keep the oscillator phase continuous.
  const sweep = pitchChange / (2 * (frames - 1) * sampleRateHz)
  let seed = 1
  const samples = new Int16Array(frames)
  for (let i = 0; i < frames; i++) {
    const phase = (i * d.pitchHz) / sampleRateHz + sweep * i * i
    const tone = wave(phase, d.waveform)
    let signal = tone
    if (noiseAmount > 0) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      const noise = seed / 2147483648 - 1
      signal = tone * (1 - noiseAmount) + noise * noiseAmount
    }
    samples[i] = quantize(signal * amp(i) * gain)
  }
  return { sampleRateHz, samples }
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
