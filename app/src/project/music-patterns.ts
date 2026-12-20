import type { Note } from './effects.ts'
import { isBass, isKit, type MusicTrack } from './music.ts'

const chordBook: Record<string, number[]> = {
  C: [60, 64, 67],
  Dm: [62, 65, 69],
  Em: [64, 67, 71],
  F: [65, 69, 72],
  G: [67, 71, 74],
  Am: [57, 60, 64],
  Bb: [58, 62, 65],
  E: [64, 68, 71],
  D: [62, 66, 69],
  Gm: [55, 58, 62],
  B: [59, 63, 66],
  Bm: [59, 62, 66],
  A: [57, 61, 64],
  Cmaj7: [60, 64, 67, 71],
  Fmaj7: [65, 69, 72, 76],
  Am7: [57, 60, 64, 67],
  Dm7: [62, 65, 69, 72],
  Em7: [64, 67, 71, 74],
  G7: [67, 71, 74, 77],
  E7: [64, 68, 71, 74],
  D7: [62, 66, 69, 72],
}
export const chordNames = Object.keys(chordBook)
export const chordPitches = (name: string) => chordBook[name].map((m) => m % 12)

// Weight the bass root and sustained chord tones above passing melody notes.
export function suggestChord(tracks: MusicTrack[], bar: number) {
  const weights = new Float64Array(12)
  let lowest = Infinity
  for (const track of tracks) {
    if (isKit(track.instrument) || track.muted || track.gainPercent === 0) continue
    for (const note of track.notes) {
      if (Math.floor(note.startBeat / 4) !== bar) continue
      weights[note.midiNote % 12] += note.lengthBeats
      if ((isBass(track.instrument) || note.midiNote < 48) && note.startBeat === bar * 4)
        lowest = Math.min(lowest, note.midiNote)
    }
  }
  let best: string | undefined,
    score = 0
  for (const name of chordNames) {
    const [a, b, c, seventh] = chordPitches(name)
    const root = lowest % 12 === a
    if (seventh !== undefined && (!root || weights[seventh] < 1 || !weights[b])) continue
    const fit =
      weights[a] +
      weights[b] +
      weights[c] +
      (root ? 4 : 0) +
      (seventh === undefined ? 0 : weights[seventh] - 0.75)
    if (fit > score) {
      best = name
      score = fit
    }
  }
  return best
}
function note(midiNote: number, step: number, steps: number): Note {
  return { midiNote, startBeat: step / 4, lengthBeats: steps / 4 }
}
export const drumPatterns = {
  walk: {
    name: '산책',
    hits: [
      [0, 8],
      [4, 12],
      [2, 6, 10, 14],
    ],
  },
  dance: { name: '댄스', hits: [[0, 4, 8, 12], [], [0, 4, 8, 12], [2, 6, 10, 14], [], [4, 12]] },
  rush: {
    name: '질주',
    hits: [
      [0, 3, 8, 10],
      [4, 12],
      [0, 2, 4, 6, 8, 10, 12, 14],
      [7, 15],
    ],
  },
  slow: { name: '느린 박자', hits: [[0, 10], [8], [2, 6, 12, 14], [], [15]] },
}
export function percussion(name: keyof typeof drumPatterns): Note[] {
  return drumPatterns[name].hits.flatMap((hits, i) =>
    hits.map((step, j) => ({
      ...note(36 + i, step, 1),
      velocity: i === 2 && j % 2 === 1 ? 65 : step === 0 ? 115 : 100,
    })),
  )
}
export const patterns = {
  chord: '화음 유지',
  offbeat: '엇박 화음',
  arp: '분산 화음',
  bass: '베이스 진행',
  tune: '짧은 가락',
}
export function pattern(name: keyof typeof patterns, chord: string) {
  const tones = chordBook[chord]
  const [a, b, c, seventh] = tones
  switch (name) {
    case 'chord':
      return tones.map((n) => note(n, 0, 16))
    case 'offbeat':
      return [2, 6, 10, 14].flatMap((s) => tones.map((n) => note(n, s, 2)))
    case 'arp':
      return [a, b, c, seventh ?? b, a, b, c, a + 12].map((n, i) => note(n, i * 2, 2))
    case 'bass':
      return [a - 24, a - 12, c - 24, a - 12].map((n, i) => note(n, i * 4, 3))
    case 'tune':
      return [note(a, 0, 3), note(b, 4, 2), note(c, 6, 4), note(b, 12, 2), note(a, 14, 2)]
  }
}

export { arrangedPresets, scenePresets } from './music-scores.ts'
