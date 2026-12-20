import { validateLayers, settings as layerSettings, type Layer } from './vfx.ts'
import { vfxLua } from './vfx-runtime.ts'
import { introPath, validSections, type Section } from './song-form.ts'
import { assetSourceRoot, putGroup, sourceFiles } from './asset.ts'
import {
  checkUserPath,
  decode,
  encode,
  extension,
  type Asset,
  type Entry,
  type Files,
  type Project,
} from './model.ts'
import {
  beatsIn,
  drums,
  isKit,
  instrumentNames,
  maxBars,
  maxTracks,
  musicTracks,
  type MusicTrack,
} from './music.ts'
import { blank, png } from './png.ts'

export const effectVersion = 'fullinlove-effects-1/fast-png-8.0.0'
export const effectKinds = ['spark', 'sfx', 'music'] as const
export type EffectKind = (typeof effectKinds)[number]
type Source = { id: string; path: string }
export type Spark = Source & {
  kind: 'spark'
  layers?: Layer[]
  loop?: boolean
  colorRGBA: [number, number, number, number]
  count: number
  speedPxPerSec: number
  lifetimeSec: number
}
export type SfxPreset =
  | 'coin'
  | 'jump'
  | 'click'
  | 'failure'
  | 'land'
  | 'hit'
  | 'pickup'
  | 'bounce'
  | 'softLand'
  | 'reflector'
  | 'relay'
  | 'courier'
  | 'checkpoint'
  | 'turret'
  | 'beat'
  | 'holdTone'
  | 'holdClear'
  | 'holdDamp'
  | 'clue'
  | 'knock'
  | 'breeze'
  | 'drizzle'
  | 'treasure'
  | 'slam'
  | 'warp'
  | 'chime'
export type Waveform = 'sine' | 'triangle' | 'square' | 'saw'
export type SampleRate = 48000 | 44100
export type SfxShape = {
  endPitchHz?: number
  gainPercent?: number
  attackMs?: number
  releaseMs?: number
  noisePercent?: number
}
export type SfxVoice = {
  waveform: Waveform
  pitchHz: number
  durationSec: number
  shape?: SfxShape
  delayMs?: number
  muted?: boolean
}
// The first voice stays at the root so existing sources and WAVs remain unchanged.
export type Sfx = Source &
  SfxVoice & {
    kind: 'sfx'
    preset: SfxPreset
    sampleRateHz: SampleRate
    layers?: SfxVoice[]
  }
export const maxVoices = 4
export function soundVoices({ id, path, kind, preset, sampleRateHz, layers, ...first }: Sfx): SfxVoice[] {
  return [first, ...(layers ?? [])]
}
export function composeSfx(
  { id, path, kind, preset, sampleRateHz }: Sfx,
  [first, ...layers]: SfxVoice[],
): Sfx {
  return { id, path, kind, preset, sampleRateHz, ...first, ...(layers.length ? { layers } : {}) }
}
export function audible(voice: SfxVoice) {
  return !voice.muted && voice.shape?.gainPercent !== 0
}
export type Note = { midiNote: number; startBeat: number; lengthBeats: number; velocity?: number }
export type Music = Source &
  MusicTrack & {
    kind: 'music'
    bars?: number
    sections?: Section[]
    introOnce?: boolean
    tracks?: MusicTrack[]
    bpm: number
    loopStartBeat: number
    loopEndBeat: number
    sampleRateHz: SampleRate
  }
export type Effect = Spark | Sfx | Music
export type Effects = Effect
export type AudioEffect = Sfx | Music
export const sfxPresets: Readonly<Record<SfxPreset, SfxVoice & { layers?: SfxVoice[] }>> = {
  breeze: {
    waveform: 'sine',
    pitchHz: 92,
    durationSec: 2,
    shape: { endPitchHz: 74, gainPercent: 22, noisePercent: 84, attackMs: 480, releaseMs: 600 },
    layers: [
      {
        waveform: 'sine',
        pitchHz: 170,
        delayMs: 360,
        durationSec: 1.42,
        shape: { endPitchHz: 122, gainPercent: 10, noisePercent: 70, attackMs: 380, releaseMs: 760 },
      },
    ],
  },
  drizzle: {
    waveform: 'sine',
    pitchHz: 780,
    durationSec: 2,
    shape: { gainPercent: 15, noisePercent: 100, attackMs: 40, releaseMs: 60 },
    layers: [185, 760, 1380].map((delayMs, i) => ({
      waveform: 'sine',
      pitchHz: 740 + i * 215,
      delayMs,
      durationSec: 0.09,
      shape: { endPitchHz: 1120 + i * 460, gainPercent: 11, noisePercent: 30, attackMs: 4, releaseMs: 86 },
    })),
  },
  treasure: {
    waveform: 'triangle',
    pitchHz: 523,
    durationSec: 0.16,
    shape: { endPitchHz: 784, gainPercent: 40, attackMs: 3, releaseMs: 95 },
    layers: [
      {
        waveform: 'sine',
        pitchHz: 1047,
        durationSec: 0.26,
        delayMs: 95,
        shape: { gainPercent: 35, attackMs: 4, releaseMs: 225 },
      },
      {
        waveform: 'sine',
        pitchHz: 1568,
        durationSec: 0.18,
        delayMs: 135,
        shape: { gainPercent: 15, attackMs: 6, releaseMs: 160 },
      },
    ],
  },
  slam: {
    waveform: 'sine',
    pitchHz: 185,
    durationSec: 0.29,
    shape: { endPitchHz: 42, gainPercent: 68, attackMs: 2, releaseMs: 255 },
    layers: [
      {
        waveform: 'square',
        pitchHz: 260,
        durationSec: 0.065,
        shape: { noisePercent: 86, attackMs: 1, releaseMs: 56, gainPercent: 28 },
      },
      {
        waveform: 'triangle',
        pitchHz: 105,
        durationSec: 0.23,
        delayMs: 54,
        shape: { endPitchHz: 66, releaseMs: 210, gainPercent: 22 },
      },
    ],
  },
  warp: {
    waveform: 'saw',
    pitchHz: 160,
    durationSec: 0.34,
    shape: { endPitchHz: 960, attackMs: 90, releaseMs: 155, gainPercent: 24 },
    layers: [
      {
        waveform: 'sine',
        pitchHz: 320,
        durationSec: 0.34,
        shape: { endPitchHz: 1920, attackMs: 90, releaseMs: 170, gainPercent: 24 },
      },
      {
        waveform: 'triangle',
        pitchHz: 960,
        durationSec: 0.28,
        delayMs: 280,
        shape: { endPitchHz: 240, gainPercent: 23, releaseMs: 250 },
      },
    ],
  },
  chime: {
    waveform: 'sine',
    pitchHz: 523.25,
    durationSec: 0.4,
    shape: { gainPercent: 36, attackMs: 5, releaseMs: 370 },
    layers: [
      {
        waveform: 'sine',
        pitchHz: 659.25,
        durationSec: 0.4,
        delayMs: 110,
        shape: { gainPercent: 31, releaseMs: 370 },
      },
      {
        waveform: 'sine',
        pitchHz: 784,
        durationSec: 0.48,
        delayMs: 220,
        shape: { gainPercent: 27, releaseMs: 460 },
      },
      {
        waveform: 'sine',
        pitchHz: 1046.5,
        durationSec: 0.62,
        delayMs: 330,
        shape: { gainPercent: 25, releaseMs: 590 },
      },
    ],
  },
  coin: { waveform: 'sine', pitchHz: 880, durationSec: 0.18 },
  jump: { waveform: 'triangle', pitchHz: 440, durationSec: 0.25 },
  click: { waveform: 'square', pitchHz: 1320, durationSec: 0.06 },
  failure: {
    waveform: 'triangle',
    pitchHz: 560,
    durationSec: 0.24,
    shape: { endPitchHz: 180, releaseMs: 125 },
  },
  land: {
    waveform: 'sine',
    pitchHz: 125,
    durationSec: 0.17,
    shape: { endPitchHz: 48, releaseMs: 150, noisePercent: 28 },
  },
  hit: {
    waveform: 'triangle',
    pitchHz: 370,
    durationSec: 0.13,
    shape: { endPitchHz: 85, releaseMs: 110, noisePercent: 55 },
  },
  pickup: {
    waveform: 'sine',
    pitchHz: 760,
    durationSec: 0.15,
    shape: { endPitchHz: 1430, gainPercent: 45, attackMs: 3, releaseMs: 90 },
  },
  bounce: {
    waveform: 'triangle',
    pitchHz: 220,
    durationSec: 0.2,
    shape: { endPitchHz: 650, gainPercent: 45, attackMs: 3, releaseMs: 55 },
  },
  softLand: {
    waveform: 'sine',
    pitchHz: 150,
    durationSec: 0.2,
    shape: { endPitchHz: 55, gainPercent: 45, attackMs: 3, releaseMs: 160, noisePercent: 40 },
  },
  reflector: {
    waveform: 'triangle',
    pitchHz: 420,
    durationSec: 0.09,
    shape: { endPitchHz: 690, gainPercent: 48, releaseMs: 55 },
    layers: [
      {
        waveform: 'triangle',
        pitchHz: 195,
        durationSec: 0.06,
        delayMs: 0,
        shape: { endPitchHz: 84, gainPercent: 26, attackMs: 1, releaseMs: 51, noisePercent: 12 },
      },
      {
        waveform: 'sine',
        pitchHz: 1320,
        durationSec: 0.09,
        delayMs: 18,
        shape: { endPitchHz: 1380, gainPercent: 16, attackMs: 1, releaseMs: 76, noisePercent: 0 },
      },
    ],
  },
  relay: {
    waveform: 'square',
    pitchHz: 630,
    durationSec: 0.08,
    shape: { endPitchHz: 840, gainPercent: 30, releaseMs: 48 },
    layers: [
      {
        waveform: 'triangle',
        pitchHz: 114,
        durationSec: 0.055,
        delayMs: 0,
        shape: { endPitchHz: 62, gainPercent: 30, attackMs: 1, releaseMs: 46, noisePercent: 35 },
      },
      {
        waveform: 'square',
        pitchHz: 420,
        durationSec: 0.04,
        delayMs: 45,
        shape: { endPitchHz: 310, gainPercent: 9, attackMs: 1, releaseMs: 34, noisePercent: 0 },
      },
    ],
  },
  courier: {
    waveform: 'sine',
    pitchHz: 320,
    durationSec: 0.19,
    shape: { endPitchHz: 730, gainPercent: 52, releaseMs: 75 },
    layers: [
      {
        waveform: 'triangle',
        pitchHz: 174,
        durationSec: 0.14,
        delayMs: 0,
        shape: { endPitchHz: 362, gainPercent: 19, attackMs: 1, releaseMs: 119, noisePercent: 66 },
      },
      {
        waveform: 'sine',
        pitchHz: 680,
        durationSec: 0.15,
        delayMs: 48,
        shape: { endPitchHz: 1460, gainPercent: 16, attackMs: 1, releaseMs: 127, noisePercent: 0 },
      },
    ],
  },
  checkpoint: {
    waveform: 'triangle',
    pitchHz: 640,
    durationSec: 0.21,
    shape: { endPitchHz: 960, gainPercent: 45, releaseMs: 115 },
    layers: [
      {
        waveform: 'sine',
        pitchHz: 960,
        durationSec: 0.24,
        delayMs: 88,
        shape: { endPitchHz: 1280, gainPercent: 27, attackMs: 5, releaseMs: 204, noisePercent: 0 },
      },
      {
        waveform: 'triangle',
        pitchHz: 1280,
        durationSec: 0.29,
        delayMs: 170,
        shape: { endPitchHz: 1920, gainPercent: 19, attackMs: 5, releaseMs: 246, noisePercent: 0 },
      },
    ],
  },
  turret: {
    waveform: 'triangle',
    pitchHz: 200,
    durationSec: 0.14,
    shape: { endPitchHz: 330, gainPercent: 55, noisePercent: 18, releaseMs: 80 },
    layers: [
      {
        waveform: 'sine',
        pitchHz: 155,
        durationSec: 0.18,
        delayMs: 4,
        shape: { endPitchHz: 60, gainPercent: 36, attackMs: 5, releaseMs: 153, noisePercent: 10 },
      },
      {
        waveform: 'square',
        pitchHz: 420,
        durationSec: 0.065,
        delayMs: 80,
        shape: { endPitchHz: 250, gainPercent: 12, attackMs: 1, releaseMs: 55, noisePercent: 30 },
      },
    ],
  },
  beat: {
    waveform: 'sine',
    pitchHz: 980,
    durationSec: 0.055,
    shape: { endPitchHz: 610, gainPercent: 60, releaseMs: 42 },
    layers: [
      {
        waveform: 'triangle',
        pitchHz: 180,
        durationSec: 0.085,
        delayMs: 0,
        shape: { endPitchHz: 67, gainPercent: 29, attackMs: 1, releaseMs: 72, noisePercent: 0 },
      },
      {
        waveform: 'triangle',
        pitchHz: 2150,
        durationSec: 0.03,
        delayMs: 0,
        shape: { endPitchHz: 1550, gainPercent: 12, attackMs: 1, releaseMs: 25, noisePercent: 60 },
      },
    ],
  },
  // E4 reference. The game transposes the whole sound to the current melody note.
  holdTone: {
    waveform: 'sine',
    pitchHz: 330,
    durationSec: 0.36,
    shape: { gainPercent: 42, attackMs: 9, releaseMs: 339 },
    layers: [
      {
        waveform: 'sine',
        pitchHz: 660,
        durationSec: 0.24,
        shape: { gainPercent: 16, attackMs: 4, releaseMs: 231 },
      },
      {
        waveform: 'sine',
        pitchHz: 993,
        durationSec: 0.16,
        shape: { gainPercent: 7, attackMs: 3, releaseMs: 153 },
      },
      {
        waveform: 'triangle',
        pitchHz: 329,
        durationSec: 0.3,
        delayMs: 24,
        shape: { gainPercent: 10, attackMs: 85, releaseMs: 215 },
      },
    ],
  },
  holdClear: {
    waveform: 'sine',
    pitchHz: 660,
    durationSec: 0.22,
    shape: { gainPercent: 31, attackMs: 5, releaseMs: 209 },
    layers: [
      {
        waveform: 'sine',
        pitchHz: 1322,
        durationSec: 0.11,
        shape: { gainPercent: 9, attackMs: 3, releaseMs: 103 },
      },
      {
        waveform: 'sine',
        pitchHz: 990,
        durationSec: 0.18,
        delayMs: 42,
        shape: { gainPercent: 16, attackMs: 7, releaseMs: 170 },
      },
      {
        waveform: 'sine',
        pitchHz: 1320,
        durationSec: 0.21,
        delayMs: 82,
        shape: { gainPercent: 10, attackMs: 10, releaseMs: 199 },
      },
    ],
  },
  holdDamp: {
    waveform: 'sine',
    pitchHz: 220,
    durationSec: 0.105,
    shape: { endPitchHz: 146, gainPercent: 36, attackMs: 4, releaseMs: 99 },
    layers: [
      {
        waveform: 'triangle',
        pitchHz: 445,
        durationSec: 0.055,
        shape: { endPitchHz: 297, gainPercent: 9, attackMs: 3, releaseMs: 51, noisePercent: 9 },
      },
    ],
  },
  knock: {
    waveform: 'triangle',
    pitchHz: 285,
    durationSec: 0.098,
    shape: { endPitchHz: 132, gainPercent: 60, attackMs: 1, releaseMs: 96, noisePercent: 13 },
    layers: [
      {
        waveform: 'triangle',
        pitchHz: 266,
        durationSec: 0.085,
        delayMs: 230,
        shape: { endPitchHz: 129, gainPercent: 49, attackMs: 1, releaseMs: 83, noisePercent: 10 },
      },
      {
        waveform: 'triangle',
        pitchHz: 292,
        durationSec: 0.115,
        delayMs: 508,
        shape: { endPitchHz: 137, gainPercent: 63, attackMs: 1, releaseMs: 113, noisePercent: 12 },
      },
    ],
  },
  clue: {
    waveform: 'sine',
    pitchHz: 480,
    durationSec: 0.24,
    shape: { endPitchHz: 760, gainPercent: 42, attackMs: 14, releaseMs: 145 },
    layers: [
      {
        waveform: 'sine',
        pitchHz: 720,
        durationSec: 0.33,
        delayMs: 78,
        shape: { endPitchHz: 760, gainPercent: 23, attackMs: 5, releaseMs: 280, noisePercent: 0 },
      },
      {
        waveform: 'triangle',
        pitchHz: 960,
        durationSec: 0.38,
        delayMs: 145,
        shape: { endPitchHz: 1140, gainPercent: 13, attackMs: 5, releaseMs: 323, noisePercent: 0 },
      },
    ],
  },
}

export function newEffect(kind: 'spark', path: string): Spark
export function newEffect(kind: 'sfx', path: string, preset?: SfxPreset): Sfx
export function newEffect(kind: 'music', path: string): Music
export function newEffect(kind: EffectKind, path: string, preset?: SfxPreset): Effect
export function newEffect(kind: EffectKind, path: string, preset: SfxPreset = 'coin'): Effect {
  const source = { id: crypto.randomUUID(), path }
  switch (kind) {
    case 'spark':
      return {
        ...source,
        kind,
        colorRGBA: [1, 212 / 255, 112 / 255, 1],
        count: 12,
        speedPxPerSec: 72,
        lifetimeSec: 0.5,
      }
    case 'sfx':
      return { ...source, kind, preset, ...sfxPresets[preset], sampleRateHz: 48000 }
    case 'music':
      return {
        ...source,
        kind,
        instrument: 'sine',
        bpm: 120,
        notes: [],
        loopStartBeat: 0,
        loopEndBeat: 4,
        sampleRateHz: 48000,
      }
  }
}

export const accents: Partial<Record<SfxPreset, [number, number, number]>> = {
  reflector: [540, 920, 0.12],
  relay: [720, 540, 0.07],
  courier: [380, 880, 0.23],
  checkpoint: [690, 1380, 0.24],
  turret: [160, 280, 0.17],
  beat: [1250, 660, 0.045],
  clue: [560, 840, 0.3],
}
export function presetSound(path: string, selected: string) {
  const preset = selected.replace(/-plus$/, '') as SfxPreset
  const sound = newEffect('sfx', path, preset)
  const variation = accents[preset]
  if (!variation || !selected.endsWith('-plus')) return sound
  const [pitchHz, endPitchHz, durationSec] = variation
  const ratio = pitchHz / sound.pitchHz
  return {
    ...sound,
    pitchHz,
    durationSec,
    shape: { ...sound.shape, endPitchHz, releaseMs: Math.round(durationSec * 550) },
    layers: sound.layers?.map((l) => ({
      ...l,
      pitchHz: Math.round(l.pitchHz * ratio),
      shape: { ...l.shape, endPitchHz: Math.round((l.shape?.endPitchHz ?? l.pitchHz) * ratio) },
    })),
  }
}

export function effectOutputs(d: Effect) {
  checkUserPath(d.path)
  const formats = d.kind === 'spark' ? ['png'] : d.kind === 'music' ? ['ogg', 'wav'] : ['wav']
  if (!formats.includes(extension(d.path)))
    throw Error('출력 경로는 .' + formats.join(' 또는 .') + '로 끝나야 합니다.')
  if (d.kind === 'music' && d.introOnce) return [d.path, introPath(d.path)]
  if (d.kind !== 'spark') return [d.path]
  const stem = d.path.slice(0, -4)
  if (stem.includes('.')) throw Error('Lua 모듈 경로에는 확장자 외에 점을 쓸 수 없습니다.')
  return [d.path, stem + '.lua']
}

const range = (v: number, min: number, max: number) => Number.isFinite(v) && v >= min && v <= max
const beat = (v: number, max: number) => range(v, 0, max) && Number.isInteger(v * 4)
const audioRate = (rate: number) => rate === 48000 || rate === 44100

export const orderedNotes = (notes: Note[]) =>
  notes.slice().sort((a, b) => a.startBeat - b.startBeat || a.midiNote - b.midiNote)

function validateVoice(d: SfxVoice) {
  if (
    !d ||
    !['sine', 'triangle', 'square', 'saw'].includes(d.waveform) ||
    !range(d.pitchHz, 20, 8000) ||
    !range(d.durationSec, 0.02, 2) ||
    (d.delayMs !== undefined && !range(d.delayMs, 0, 2000)) ||
    (d.muted !== undefined && typeof d.muted !== 'boolean')
  )
    throw Error('효과음 설정 오류 · 음높이 20~8,000Hz · 길이 0.02~2초 · 시작 지연 0~2,000ms')
  if (d.shape === undefined) return
  if (!d.shape || typeof d.shape !== 'object' || Array.isArray(d.shape))
    throw Error('효과음 설정 오류 · 음높이 변화·음량·페이드·노이즈')
  const { endPitchHz, gainPercent, attackMs, releaseMs, noisePercent } = d.shape
  if (
    (endPitchHz !== undefined && !range(endPitchHz, 20, 8000)) ||
    (gainPercent !== undefined && !range(gainPercent, 0, 100)) ||
    (attackMs !== undefined && !range(attackMs, 0, 2000)) ||
    (releaseMs !== undefined && !range(releaseMs, 0, 2000)) ||
    (noisePercent !== undefined && !range(noisePercent, 0, 100))
  )
    throw Error('효과음 설정 오류 · 끝 음높이 20~8,000Hz · 페이드 0~2,000ms · 음량·노이즈 0~100%')
}

export function validateAudio(d: AudioEffect) {
  if (!audioRate(d.sampleRateHz)) throw Error('샘플레이트는 44,100Hz 또는 48,000Hz여야 합니다.')
  if (d.kind === 'sfx') {
    if (typeof d.preset !== 'string' || !Object.hasOwn(sfxPresets, d.preset))
      throw Error('효과음 설정 오류 · 알 수 없는 프리셋')
    if (
      d.layers !== undefined &&
      (!Array.isArray(d.layers) || d.layers.length < 1 || d.layers.length >= maxVoices)
    )
      throw Error('효과음은 최대 ' + maxVoices + '개 레이어를 지원합니다.')
    for (const v of soundVoices(d)) validateVoice(v)
    return
  }
  if (
    d.kind !== 'music' ||
    !Number.isInteger(d.bpm) ||
    !range(d.bpm, 40, 240) ||
    (d.bars !== undefined && (!Number.isInteger(d.bars) || !range(d.bars, 1, maxBars))) ||
    (d.tracks !== undefined &&
      (!Array.isArray(d.tracks) || d.tracks.length < 1 || d.tracks.length >= maxTracks)) ||
    (d.sections !== undefined && !validSections(d.sections, d.bars ?? 1)) ||
    (d.introOnce !== undefined && (d.introOnce !== true || d.loopStartBeat <= 0)) ||
    !beat(d.loopStartBeat, beatsIn(d)) ||
    !beat(d.loopEndBeat, beatsIn(d)) ||
    d.loopStartBeat >= d.loopEndBeat
  )
    throw Error('음악 설정 오류 · BPM 40~240 · 최대 ' + maxBars + '마디, ' + maxTracks + '트랙')
  for (const t of musicTracks(d)) {
    if (
      !t ||
      typeof t.instrument !== 'string' ||
      !Object.hasOwn(instrumentNames, t.instrument) ||
      (t.muted !== undefined && typeof t.muted !== 'boolean') ||
      (t.gainPercent !== undefined && !range(t.gainPercent, 0, 100)) ||
      !Array.isArray(t.notes) ||
      t.notes.length > 128 * 16 * (d.bars ?? 1)
    )
      throw Error('음악 설정 오류 · 악기, 음량과 한 마디당 최대 2,048개의 음표를 확인하세요.')
    for (const n of t.notes) {
      if (
        !n ||
        !Number.isInteger(n.midiNote) ||
        !range(n.midiNote, 0, 127) ||
        (n.velocity !== undefined && (!Number.isInteger(n.velocity) || !range(n.velocity, 1, 150))) ||
        (isKit(t.instrument) && !range(n.midiNote, 36, 35 + drums.length)) ||
        !beat(n.startBeat, beatsIn(d)) ||
        !beat(n.lengthBeats, 4) ||
        n.lengthBeats <= 0 ||
        n.startBeat + n.lengthBeats > beatsIn(d) ||
        (n.startBeat % 4) + n.lengthBeats > 4
      )
        throw Error('음표 범위 오류 · 한 마디 안에서 0.25박 단위로 배치하세요.')
    }
    const endBeats = new Float64Array(128)
    for (const note of orderedNotes(t.notes)) {
      if (note.startBeat < endBeats[note.midiNote]) throw Error('같은 음높이의 음표가 겹칩니다.')
      endBeats[note.midiNote] = note.startBeat + note.lengthBeats
    }
  }
}

function validateSpark(d: Spark) {
  if (
    !Array.isArray(d.colorRGBA) ||
    d.colorRGBA.length !== 4 ||
    !Array.from(d.colorRGBA).every((v) => range(v, 0, 1)) ||
    !Number.isInteger(d.count) ||
    !range(d.count, 1, 64) ||
    !range(d.speedPxPerSec, 0, 640) ||
    !range(d.lifetimeSec, 0.05, 2)
  )
    throw Error('반짝임 설정 오류 · 색과 알파 0~1 · 1~64개 · 0~640px/s · 0.05~2초')
}

function voiceSettings({ waveform, pitchHz, durationSec, delayMs, muted, shape }: SfxVoice): SfxVoice {
  const settings: SfxVoice = { waveform, pitchHz, durationSec }
  if (delayMs !== undefined) settings.delayMs = delayMs
  if (muted !== undefined) settings.muted = muted
  if (shape) {
    settings.shape = {}
    for (const key of ['endPitchHz', 'gainPercent', 'attackMs', 'releaseMs', 'noisePercent'] as const)
      if (shape[key] !== undefined) settings.shape[key] = shape[key]
  }
  return settings
}
function soundSchema(d: Sfx) {
  if (d.layers !== undefined || d.delayMs !== undefined || d.muted !== undefined || d.waveform === 'saw')
    return 3
  return d.shape !== undefined ? 2 : 1
}

function musicSchema(d: Music) {
  if (
    d.sections !== undefined ||
    d.introOnce !== undefined ||
    (d.bars ?? 1) > 8 ||
    (d.tracks?.length ?? 0) >= 6
  )
    return 3
  return d.instrument === 'sine' &&
    d.tracks === undefined &&
    d.bars === undefined &&
    d.gainPercent === undefined &&
    d.muted === undefined &&
    !d.notes.some((n) => n.velocity !== undefined)
    ? 1
    : 2
}
function trackSettings({ instrument, notes, gainPercent, muted }: MusicTrack): MusicTrack {
  return {
    instrument,
    notes: orderedNotes(notes).map(({ midiNote, startBeat, lengthBeats, velocity }) => ({
      midiNote,
      startBeat,
      lengthBeats,
      ...(velocity === undefined ? {} : { velocity }),
    })),
    ...(gainPercent === undefined ? {} : { gainPercent }),
    ...(muted === undefined ? {} : { muted }),
  }
}

function sourceSettings(d: Effect) {
  switch (d.kind) {
    case 'spark': {
      if (d.layers !== undefined) {
        validateLayers(d.layers, d.loop)
        return layerSettings(d.layers, d.loop)
      }
      validateSpark(d)
      const { colorRGBA, count, speedPxPerSec, lifetimeSec } = d
      return { colorRGBA, count, speedPxPerSec, lifetimeSec }
    }
    case 'sfx': {
      validateAudio(d)
      const { preset, sampleRateHz, layers } = d
      const { waveform, pitchHz, durationSec, ...rest } = voiceSettings(d)
      return {
        preset,
        waveform,
        pitchHz,
        durationSec,
        sampleRateHz,
        ...rest,
        ...(layers ? { layers: layers.map(voiceSettings) } : {}),
      }
    }
    case 'music': {
      validateAudio(d)
      const { bpm, loopStartBeat, loopEndBeat, sampleRateHz, bars, tracks } = d
      const { instrument, notes, ...rest } = trackSettings(d)
      return {
        instrument,
        bpm,
        notes,
        loopStartBeat,
        loopEndBeat,
        sampleRateHz,
        ...rest,
        ...(bars ? { bars } : {}),
        ...(d.sections ? { sections: d.sections.map(({ start, end, name }) => ({ start, end, name })) } : {}),
        ...(d.introOnce ? { introOnce: true } : {}),
        ...(tracks ? { tracks: tracks.map(trackSettings) } : {}),
      }
    }
    default:
      throw Error('지원하지 않는 제작 원본입니다.')
  }
}

export function putEffect(p: Project, d: Effect): Project {
  if (typeof d.id !== 'string' || !/^[a-zA-Z0-9_-]+$/.test(d.id)) throw Error('원본 ID 오류')
  const path = assetSourceRoot + d.id + '/' + d.kind + '.json'
  const schemaVersion =
    d.kind === 'sfx' ? soundSchema(d) : d.kind === 'music' ? musicSchema(d) : d.layers !== undefined ? 2 : 1
  const input = { [path]: encode(JSON.stringify({ schemaVersion, ...sourceSettings(d) })) }
  return putGroup(p, effectVersion, input, effectOutputs(d))
}

export const isEffectAsset = (a: Asset) => a.generatorVersion === effectVersion
export const effectGroupFor = (p: Project, path: string) =>
  p.assets.find((a) => isEffectAsset(a) && (a.sourcePaths[0] === path || a.outputPaths.includes(path)))

export function readEffectSource(a: Asset, files: Files): Effect {
  const source = a.sourcePaths[0]
  try {
    const match = source.match(/^\.fullinlove\/sources\/([a-zA-Z0-9_-]+)\/(spark|sfx|music)\.json$/)
    if (!match || !isEffectAsset(a) || a.sourcePaths.length !== 1) throw Error('원본 버전·경로 오류')
    const { schemaVersion, ...settings } = JSON.parse(decode(files[source]))
    const expectedSchema =
      match[2] === 'sfx'
        ? soundSchema(settings)
        : match[2] === 'music'
          ? musicSchema(settings)
          : settings.layers !== undefined
            ? 2
            : 1
    if (schemaVersion !== expectedSchema) throw Error('지원하지 않는 원본 버전')
    const d = { ...settings, id: match[1], kind: match[2], path: a.outputPaths[0] } as Effect
    const canonical = sourceSettings(d)
    const expected = effectOutputs(d)
    if (a.outputPaths.length !== expected.length || expected.some((path, i) => a.outputPaths[i] !== path))
      throw Error('출력 경로 불일치')
    if (d.kind === 'music') {
      const sorted = musicTracks(canonical as Music)
      if (
        musicTracks(d).some((t, k) =>
          t.notes.some((n, i) => {
            const fixed = sorted[k].notes[i]
            return n.midiNote !== fixed.midiNote || n.startBeat !== fixed.startBeat
          }),
        )
      )
        throw Error('음표 정렬 오류')
    }
    return { ...canonical, id: d.id, kind: d.kind, path: d.path } as Effect
  } catch (error) {
    throw Error(source + ' · ' + String(error))
  }
}

export function readEffect(p: Project, entry: Entry): Effect {
  const a = effectGroupFor(p, entry.path)
  if (!a) throw Error('제작 원본을 찾을 수 없습니다 · ' + entry.path)
  return readEffectSource(a, sourceFiles(p, a))
}

export function generateSpark(d: Spark): Files {
  const texture = blank(3, 3)
  for (const i of [1, 3, 4, 5, 7]) texture.data.fill(255, i * 4, i * 4 + 4)
  const [pngPath, luaPath] = effectOutputs(d)
  const lua = d.layers
    ? vfxLua(d, d.layers)
    : `return {
  colorRGBA = { ${d.colorRGBA.join(', ')} },
  count = ${d.count},
  speedPxPerSec = ${d.speedPxPerSec},
  lifetimeSec = ${d.lifetimeSec},
  texturePath = ${JSON.stringify(pngPath)}
}
`
  return { [pngPath]: png(texture), [luaPath]: encode(lua) }
}
