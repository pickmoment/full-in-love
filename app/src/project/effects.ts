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
import { blank, png } from './png.ts'

export const effectVersion = 'fullinlove-effects-1/fast-png-8.0.0'
export const effectKinds = ['spark', 'sfx', 'music'] as const
export type EffectKind = (typeof effectKinds)[number]
type Source = { id: string; path: string }
export type Spark = Source & {
  kind: 'spark'
  colorRGBA: [number, number, number, number]
  count: number
  speedPxPerSec: number
  lifetimeSec: number
}
export type SfxPreset =
  'coin' | 'jump' | 'click' | 'failure' | 'land' | 'hit' | 'pickup' | 'bounce' | 'softLand'
export type Waveform = 'sine' | 'triangle' | 'square'
export type SampleRate = 48000 | 44100
export type SfxShape = {
  endPitchHz?: number
  gainPercent?: number
  attackMs?: number
  releaseMs?: number
  noisePercent?: number
}
export type Sfx = Source & {
  kind: 'sfx'
  preset: SfxPreset
  waveform: Waveform
  pitchHz: number
  durationSec: number
  sampleRateHz: SampleRate
  shape?: SfxShape
}
export type Note = { midiNote: number; startBeat: number; lengthBeats: number }
export type Music = Source & {
  kind: 'music'
  instrument: 'sine'
  bpm: number
  notes: Note[]
  loopStartBeat: number
  loopEndBeat: number
  sampleRateHz: SampleRate
}
export type Effect = Spark | Sfx | Music
export type Effects = Effect
export type AudioEffect = Sfx | Music
export const sfxPresets: Readonly<
  Record<SfxPreset, Pick<Sfx, 'waveform' | 'pitchHz' | 'durationSec' | 'shape'>>
> = {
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

export function effectOutputs(d: Effect) {
  checkUserPath(d.path)
  if (extension(d.path) !== (d.kind === 'spark' ? 'png' : 'wav'))
    throw Error(
      d.kind === 'spark' ? '출력 경로는 .png로 끝나야 합니다.' : '출력 경로는 .wav로 끝나야 합니다.',
    )
  if (d.kind !== 'spark') return [d.path]
  const stem = d.path.slice(0, -4)
  if (stem.includes('.')) throw Error('Lua 모듈 경로에는 확장자 외에 점을 쓸 수 없습니다.')
  return [d.path, stem + '.lua']
}

const range = (v: number, min: number, max: number) => Number.isFinite(v) && v >= min && v <= max
const beat = (v: number) => range(v, 0, 4) && Number.isInteger(v * 4)
const audioRate = (rate: number) => rate === 48000 || rate === 44100

export const orderedNotes = (notes: Note[]) =>
  notes.slice().sort((a, b) => a.startBeat - b.startBeat || a.midiNote - b.midiNote)

export function validateAudio(d: AudioEffect) {
  if (!audioRate(d.sampleRateHz)) throw Error('샘플레이트는 44,100Hz 또는 48,000Hz여야 합니다.')
  if (d.kind === 'sfx') {
    if (
      typeof d.preset !== 'string' ||
      !Object.hasOwn(sfxPresets, d.preset) ||
      !['sine', 'triangle', 'square'].includes(d.waveform) ||
      !range(d.pitchHz, 20, 8000) ||
      !range(d.durationSec, 0.02, 2)
    )
      throw Error('효과음 설정 오류 · 음높이 20~8,000Hz · 길이 0.02~2초')
    if (d.shape !== undefined) {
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
    return
  }
  if (
    d.kind !== 'music' ||
    d.instrument !== 'sine' ||
    !Number.isInteger(d.bpm) ||
    !range(d.bpm, 40, 240) ||
    !beat(d.loopStartBeat) ||
    !beat(d.loopEndBeat) ||
    d.loopStartBeat >= d.loopEndBeat ||
    !Array.isArray(d.notes) ||
    d.notes.length > 128 * 16
  )
    throw Error('음악 설정 오류 · BPM 40~240 · 반복 범위 0~4박')
  for (const n of d.notes) {
    if (
      !n ||
      !Number.isInteger(n.midiNote) ||
      !range(n.midiNote, 0, 127) ||
      !beat(n.startBeat) ||
      !beat(n.lengthBeats) ||
      n.lengthBeats <= 0 ||
      n.startBeat + n.lengthBeats > 4
    )
      throw Error('음표 범위 오류 · MIDI 0~127 · 0~4박에서 0.25박 단위')
  }
  const endBeats = new Float64Array(128)
  for (const note of orderedNotes(d.notes)) {
    if (note.startBeat < endBeats[note.midiNote]) throw Error('같은 음높이의 음표가 겹칩니다.')
    endBeats[note.midiNote] = note.startBeat + note.lengthBeats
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

function sourceSettings(d: Effect) {
  switch (d.kind) {
    case 'spark': {
      validateSpark(d)
      const { colorRGBA, count, speedPxPerSec, lifetimeSec } = d
      return { colorRGBA, count, speedPxPerSec, lifetimeSec }
    }
    case 'sfx': {
      validateAudio(d)
      const { preset, waveform, pitchHz, durationSec, sampleRateHz, shape } = d
      const base = { preset, waveform, pitchHz, durationSec, sampleRateHz }
      if (!shape) return base
      const { endPitchHz, gainPercent, attackMs, releaseMs, noisePercent } = shape
      return { ...base, shape: { endPitchHz, gainPercent, attackMs, releaseMs, noisePercent } }
    }
    case 'music': {
      validateAudio(d)
      const { instrument, bpm, loopStartBeat, loopEndBeat, sampleRateHz } = d
      const notes = orderedNotes(d.notes).map(({ midiNote, startBeat, lengthBeats }) => ({
        midiNote,
        startBeat,
        lengthBeats,
      }))
      return { instrument, bpm, notes, loopStartBeat, loopEndBeat, sampleRateHz }
    }
    default:
      throw Error('지원하지 않는 제작 원본입니다.')
  }
}

export function putEffect(p: Project, d: Effect): Project {
  if (typeof d.id !== 'string' || !/^[a-zA-Z0-9_-]+$/.test(d.id)) throw Error('원본 ID 오류')
  const path = assetSourceRoot + d.id + '/' + d.kind + '.json'
  const schemaVersion = d.kind === 'sfx' && d.shape ? 2 : 1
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
    const expectedSchema = match[2] === 'sfx' && settings.shape !== undefined ? 2 : 1
    if (schemaVersion !== expectedSchema) throw Error('지원하지 않는 원본 버전')
    const d = { ...settings, id: match[1], kind: match[2], path: a.outputPaths[0] } as Effect
    const canonical = sourceSettings(d)
    const expected = effectOutputs(d)
    if (a.outputPaths.length !== expected.length || expected.some((path, i) => a.outputPaths[i] !== path))
      throw Error('출력 경로 불일치')
    if (
      d.kind === 'music' &&
      d.notes.some((note, i) => {
        const fixed = (canonical as Pick<Music, 'notes'>).notes[i]
        return note.midiNote !== fixed.midiNote || note.startBeat !== fixed.startBeat
      })
    )
      throw Error('음표 정렬 오류')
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
  const lua = `return {
  colorRGBA = { ${d.colorRGBA.join(', ')} },
  count = ${d.count},
  speedPxPerSec = ${d.speedPxPerSec},
  lifetimeSec = ${d.lifetimeSec},
  texturePath = ${JSON.stringify(pngPath)}
}
`
  return { [pngPath]: png(texture), [luaPath]: encode(lua) }
}
