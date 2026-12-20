import { changeRange } from './song-form.ts'
import type { Music, Note } from './effects.ts'

export const sampledNames = {
  piano: '그랜드 피아노',
  celesta: '첼레스타',
  marimba: '마림바',
  nylon: '클래식 기타',
  steel: '통기타',
  clean: '클린 일렉 기타',
  drive: '오버드라이브 기타',
  violin: '바이올린',
  cello: '첼로',
  pizz: '피치카토',
  harp: '하프',
  strings: '현악 앙상블',
  choir: '합창',
  flute: '플루트',
  clarinet: '클라리넷',
  trumpet: '트럼펫',
  horn: '프렌치 호른',
  upright: '콘트라베이스',
  finger: '일렉 베이스',
  kit: '어쿠스틱 드럼',
} as const
export type Sampled = keyof typeof sampledNames
export const isSampled = (id: Instrument): id is Sampled => Object.hasOwn(sampledNames, id)
export const instrumentNames = {
  ...sampledNames,
  keys: '일렉트릭 피아노',
  bell: '맑은 벨',
  pluck: '신스 플럭',
  chip: '칩 리드',
  pad: '신스 패드',
  bass: '신스 베이스',
  drums: '전자 드럼',
  sine: '순음 신스',
} as const
export const instrumentGroups: Record<string, Instrument[]> = {
  '건반과 말렛': ['piano', 'keys', 'celesta', 'marimba', 'bell'],
  기타: ['nylon', 'steel', 'clean', 'drive'],
  '현악과 합창': ['violin', 'cello', 'pizz', 'harp', 'strings', 'choir'],
  관악: ['flute', 'clarinet', 'trumpet', 'horn'],
  베이스: ['upright', 'finger', 'bass'],
  드럼: ['kit', 'drums'],
  신시사이저: ['chip', 'pluck', 'pad', 'sine'],
}
export const isKit = (id: Instrument) => id === 'drums' || id === 'kit'
export const isBass = (id: Instrument) => instrumentGroups['베이스'].includes(id)
export type Instrument = keyof typeof instrumentNames
export type MusicTrack = { instrument: Instrument; notes: Note[]; gainPercent?: number; muted?: boolean }
export const maxTracks = 16
export const maxBars = 128
export const drums = ['킥', '스네어', '닫힌 햇', '열린 햇', '탐', '클랩']
export const beatsIn = (d: Music) => 4 * (d.bars ?? 1)
export const inBar = (n: Note, bar: number) => Math.floor(n.startBeat / 4) === bar
export const trackOn = (t: MusicTrack) => !t.muted && t.gainPercent !== 0
// Keep the first track at the root so legacy one-track projects keep their original bytes.
export function musicTracks({ instrument, notes, muted, gainPercent, tracks }: Music): MusicTrack[] {
  const first: MusicTrack = { instrument, notes }
  if (muted !== undefined) first.muted = muted
  if (gainPercent !== undefined) first.gainPercent = gainPercent
  return [first, ...(tracks ?? [])]
}

export function hasAudibleNotes(d: Music) {
  return musicTracks(d).some(
    (t) =>
      trackOn(t) &&
      t.notes.some((n) => n.startBeat < d.loopEndBeat && n.startBeat + n.lengthBeats > d.loopStartBeat),
  )
}

export function arrange(
  { id, path, kind, bars, bpm, loopStartBeat, loopEndBeat, sampleRateHz, sections, introOnce }: Music,
  [first, ...tracks]: MusicTrack[],
): Music {
  return {
    id,
    path,
    kind,
    bpm,
    loopStartBeat,
    loopEndBeat,
    sampleRateHz,
    ...(bars ? { bars } : {}),
    ...(sections ? { sections } : {}),
    ...(introOnce ? { introOnce } : {}),
    ...first,
    ...(tracks.length ? { tracks } : {}),
  }
}
export function editBar(d: Music, bar: number, action: 'add' | 'duplicate' | 'remove') {
  return changeRange(
    d,
    { start: bar, end: bar + 1 },
    action === 'remove'
      ? { kind: 'remove' }
      : action === 'add'
        ? { kind: 'blank', count: 1 }
        : { kind: 'duplicate', times: 1 },
  )
}

export function barNotes(t: MusicTrack, bar: number) {
  return t.notes.filter((n) => inBar(n, bar)).map((n) => ({ ...n, startBeat: n.startBeat - bar * 4 }))
}
export function replaceBar(t: MusicTrack, bar: number, notes: Note[]): MusicTrack {
  return {
    ...t,
    notes: [
      ...t.notes.filter((n) => !inBar(n, bar)),
      ...notes.map((n) => ({ ...n, startBeat: n.startBeat + bar * 4 })),
    ],
  }
}
export function oneNote(song: Music, instrument: Instrument, midiNote: number, velocity = 100): Music {
  return {
    ...arrange(song, [
      { instrument, gainPercent: 65, notes: [{ midiNote, startBeat: 0, lengthBeats: 0.5, velocity }] },
    ]),
    sections: undefined,
    introOnce: undefined,
    bars: 1,
    loopStartBeat: 0,
    loopEndBeat: 0.5,
  }
}
