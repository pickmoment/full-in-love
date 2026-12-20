import type { Note } from './effects.ts'
import type { Instrument, MusicTrack } from './music.ts'

// Each voicing starts with the bass root. Inversions keep the inner voices close together.
const voicings = {
  C: [36, 55, 60, 64],
  G: [43, 55, 59, 62],
  Am: [45, 57, 60, 64],
  F: [41, 57, 60, 65],
  Em: [40, 55, 59, 64],
  Dm: [38, 57, 62, 65],
  Bb: [34, 53, 58, 62],
  E: [40, 56, 59, 64],
  D: [38, 57, 62, 66],
  Bm: [35, 54, 59, 62],
  B: [35, 54, 59, 63],
  Gm: [43, 55, 58, 62],
  A: [45, 57, 61, 64],
  Cmaj7: [36, 55, 59, 64],
  Fmaj7: [41, 57, 60, 64],
  Am7: [45, 55, 60, 64],
  Dm7: [38, 53, 60, 65],
  Em7: [40, 55, 59, 62],
  G7: [43, 53, 59, 62],
  E7: [40, 56, 62, 64],
  D7: [38, 54, 60, 62],
}
type Chord = keyof typeof voicings
// Sixteenth-note positions for kick, snare, closed/open hats, tom and clap.
const grooves = {
  garden: [
    [0, 8],
    [4, 12],
    [2, 6, 10, 14],
  ],
  coast: [[0, 6, 10], [4, 11], [0, 2, 5, 8, 10, 13], [], [], [12]],
  rock: [[0, 3, 8, 10], [4, 12], [0, 2, 4, 6, 8, 10, 12], [14]],
  disco: [[0, 4, 8, 12], [], [0, 4, 8, 12], [2, 6, 10, 14], [], [4, 12]],
  march: [[0, 6, 8], [4, 7, 12, 14, 15], [0, 4, 8, 12], [], [10]],
  drift: [[0], [], [6, 14], [], [10]],
  clock: [[0, 10], [8], [2, 6, 10, 14]],
  skip: [
    [0, 7, 10],
    [4, 12],
    [0, 3, 6, 8, 11, 14],
  ],
  shadow: [[0, 11], [], [3, 14], [], [6, 8]],
  pulse: [[0, 4, 8, 12], [4, 12], [2, 6, 10, 14], [], [], [12]],
}
type Style = 'swell' | 'picking' | 'chop' | 'oompah' | 'echo' | 'gallop' | 'clave' | 'pulse'
type Band = [
  lead: Instrument,
  comp: Instrument,
  bass: Instrument,
  drums: 'kit' | 'drums',
  style: Style,
  groove: keyof typeof grooves,
]
type Theme = {
  id: string
  name: string
  bpm: number
  chords: Chord[]
  tune: string[]
  band: Band
  answer?: [Instrument, string[]]
  remix?: [string, number, Band]
}
function hit(midiNote: number, step: number, length: number, velocity = 90): Note {
  return { midiNote, startBeat: step / 4, lengthBeats: length / 4, velocity }
}
// A pitch lasts an eighth unless followed by :sixteenths. A dot reserves a rest.
function phrase(line: string) {
  let step = 0
  const notes: Note[] = []
  for (const token of line.split(' ')) {
    const [pitch, n = '2'] = token.split(':')
    if (pitch !== '.')
      notes.push(hit(+pitch, step, +n, step === 0 ? 108 : step % 4 === 0 ? 98 : step % 2 === 0 ? 88 : 79))
    step += +n
  }
  return notes
}
function comp(style: Style, [root, a, b, c]: number[], i: number) {
  const stack = (steps: number[], len: number) =>
    steps.flatMap((s, k) => [a, b, c].map((m) => hit(m, s, len, k ? 77 : 89)))
  const broken = (seq: number[], spacing = 2) =>
    seq.map((m, k) => hit(m, k * spacing, Math.min(spacing + 1, 16 - k * spacing), k % 2 ? 68 : 89))
  switch (style) {
    case 'swell':
      return stack([0], 16)
    case 'picking':
      return broken(i % 2 ? [a, c, b, c, a, b, c, b] : [a, b, c, b, a, c, b, c])
    case 'chop':
      return stack(i % 2 ? [2, 6, 10, 13] : [2, 6, 10, 14], 2)
    case 'oompah':
      return stack([4, 12], 3)
    case 'echo':
      return [hit(a, 0, 7), hit(c, 3, 5, 76), hit(b, 8, 6, 72), hit(i % 2 ? a : c, 12, 3, 66)]
    case 'gallop':
      return [0, 3, 4, 6, 8, 11, 12, 14].map((s, j) =>
        hit([root + 12, a, b, c][j % 4], s, j % 2 ? 1 : 2, j % 4 === 0 ? 103 : 74),
      )
    case 'clave':
      return stack(i % 2 ? [0, 6, 11] : [0, 5, 10], 3)
    case 'pulse':
      return stack([2, 10], 2)
  }
}
function low(style: Style, root: number, next: number, i: number) {
  const fifth = root + 7,
    oct = root + 12
  const pickup = next + (root > next ? 1 : -1)
  switch (style) {
    case 'swell':
      return [hit(root, 0, 7, 105), hit(fifth, 8, 4), hit(i % 2 ? oct : fifth, 14, 2, 68)]
    case 'picking':
      return [hit(root, 0, 6), hit(fifth, 8, 3), hit(oct, 12, 2, 80)]
    case 'chop':
      return [
        hit(root, 0, 3),
        hit(oct, 3, 2, 78),
        hit(root, 6, 2),
        hit(fifth, 8, 3),
        hit(root, 12, 2),
        hit(pickup, 15, 1, 68),
      ]
    case 'oompah':
      return [hit(root, 0, 3), hit(fifth, 8, 3), ...(i % 2 ? [hit(pickup, 14, 2, 70)] : [])]
    case 'echo':
      return [hit(root, 0, 12, 85), ...(i % 2 ? [hit(fifth, 13, 2, 63)] : [])]
    case 'gallop':
      return [0, 3, 6, 8, 10, 12, 14].map((s, k) =>
        hit([root, root, fifth, root, oct, fifth, i % 2 ? pickup : root][k], s, 2, k % 3 ? 78 : 106),
      )
    case 'clave':
      return [hit(root, 0, 5), hit(fifth, 6, 2, 74), hit(oct, 9, 3), hit(pickup, 14, 2, 74)]
    case 'pulse':
      return [hit(root, 0, 3), hit(oct, 6, 2), hit(fifth, 8, 3), hit(oct, 14, 2)]
  }
}
function arrangeTheme(theme: Theme, alternate = false) {
  const { id, name, bpm, chords, tune, answer, remix } = theme
  const [lead, back, bass, kit, style, groove] = alternate ? remix![2] : theme.band
  const bars = chords.length
  const part = (instrument: Instrument, gainPercent: number, play: (i: number) => Note[]): MusicTrack => ({
    instrument,
    gainPercent,
    notes: chords.flatMap((_, i) => play(i).map((n) => ({ ...n, startBeat: n.startBeat + i * 4 }))),
  })
  const melody = part(lead, lead === 'chip' ? 39 : lead === 'piano' || lead === 'harp' ? 78 : 66, (i) =>
    phrase(tune[i]),
  )
  const harmony = part(back, style === 'swell' ? 20 : back === 'keys' ? 25 : back === 'pizz' ? 32 : 37, (i) =>
    comp(style, voicings[chords[i]], i),
  )
  const bottom = part(bass, bass === 'bass' ? 39 : bass === 'cello' ? 36 : 58, (i) =>
    low(style, voicings[chords[i]][0], voicings[chords[(i + 1) % bars]][0], i),
  )
  const quiet = ['drift', 'shadow', 'clock'].includes(groove)
  const beat = part(kit, quiet ? 27 : groove === 'garden' ? 34 : 56, (i) => {
    const fill = bars > 1 && i % 4 === 3
    const notes = grooves[groove].flatMap((steps, row) =>
      steps
        .filter((s) => !fill || s < 12)
        .map((s, k) => hit(36 + row, s, 1, [108, 88, k % 2 ? 43 : 58, 54, 75, 67][row])),
    )
    if (fill) {
      notes.push(hit(quiet ? 40 : 37, 12, 1, 82))
      if (!quiet) notes.push(hit(40, 14, 1, 80), hit(i === bars - 1 ? 40 : 37, 15, 1, 62))
    } else if (i % 2 && !quiet && !grooves[groove][0].includes(14)) notes.push(hit(36, 14, 1, 68))
    return notes
  })
  const tracks = [harmony, bottom, beat]
  if (answer) {
    const [voice, lines] = answer
    tracks.push(
      part(
        alternate ? (back === 'keys' ? 'bell' : 'keys') : voice,
        alternate ? 23 : voice === 'strings' ? 26 : 38,
        (i) => phrase(lines[i]),
      ),
    )
  }
  return {
    id: id + (alternate ? '-duet' : ''),
    name: name + (alternate ? ' · ' + remix![0] : '') + ' · ' + bars + '마디',
    settings: { ...melody, bpm: alternate ? remix![1] : bpm, bars, loopEndBeat: bars * 4, tracks },
  }
}

const lessons: Theme[] = [
  {
    id: 'moonlit',
    name: '달빛 정원',
    bpm: 96,
    chords: ['C', 'G', 'Am', 'F'],
    band: ['celesta', 'strings', 'upright', 'kit', 'swell', 'garden'],
    tune: [
      '72:3 76:1 79:4 . 76 74 72',
      '71:4 74 79:4 83 79:3 .:1',
      '81:3 79:1 76:4 . 72 76 79',
      '77:4 76 72 69:4 . 67',
    ],
  },
  {
    id: 'skyline',
    name: '네온 질주',
    bpm: 142,
    chords: ['Am', 'F', 'C', 'E7'],
    band: ['chip', 'clean', 'bass', 'drums', 'chop', 'disco'],
    tune: [
      '69:3 76:1 . 72 76:3 79:1 76 .',
      '69:3 77:1 . 72 76 72 69:4',
      '67 72 76:3 79:1 . 84:3 79:1 76',
      '71:3 76:1 80 83 80:3 76:1 . 68',
    ],
  },
  {
    id: 'harbor',
    name: '오후의 항구',
    bpm: 112,
    chords: ['Fmaj7', 'C', 'Dm7', 'Bb'],
    band: ['clarinet', 'nylon', 'upright', 'kit', 'clave', 'coast'],
    tune: [
      '. 69 72:3 76:1 77:4 . 72',
      '74:3 72:1 67:4 . 64:3 67:1 72',
      '69 72 74:3 77:1 . 76 74:4',
      '70:3 69:1 65:4 . 62 65 .',
    ],
  },
  {
    id: 'ruins',
    name: '잠든 유적',
    bpm: 74,
    chords: ['Am', 'Em7', 'Fmaj7', 'E'],
    band: ['harp', 'choir', 'cello', 'kit', 'swell', 'drift'],
    tune: ['. 76:5 72:1 69:5 .:3', '71:6 . 67 71 76:4', '72:4 .:4 69:3 72:1 77:4', '76:5 .:1 71 68:6 .'],
  },
]
export const arrangedPresets = lessons.map((t) => arrangeTheme(t))

const scenes: Theme[] = [
  {
    id: 'explore',
    name: '안개 숲 · 탐험',
    bpm: 90,
    chords: ['Cmaj7', 'Em7', 'Fmaj7', 'G', 'Am7', 'Em', 'Dm7', 'G7'],
    band: ['flute', 'harp', 'cello', 'kit', 'echo', 'drift'],
    tune: [
      '.:4 67 72 76:6 .',
      '74:5 71:1 67:4 .:6',
      '69:3 72:1 76:4 . 77:4 76',
      '74:8 .:4 67 71',
      '72:4 76 79 81:5 .:3',
      '79:5 76:1 71 67:6 .',
      '65:3 69:1 72:4 74:4 . 72',
      '71:6 69 67:5 .:3',
    ],
    answer: [
      'strings',
      ['.:8 64:8', '59:8 62:8', '.:8 60:8', '62:12', '64:12', '59:8 64:8', '60:8 65:8', '62:8 59:6'],
    ],
  },
  {
    id: 'village',
    name: '햇살 장터 · 마을',
    bpm: 118,
    chords: ['G', 'D', 'Em', 'C', 'G', 'Am', 'D7', 'G'],
    band: ['clarinet', 'steel', 'upright', 'kit', 'oompah', 'skip'],
    tune: [
      '71:3 72:1 74 79 76 74 71:4',
      '69:3 71:1 74:4 . 69 66 .',
      '67 71 76:4 79:3 76:1 71 67',
      '69:3 67:1 64:6 . 67 69',
      '71:3 72:1 74 79 83:4 79 74',
      '76 72 69:4 . 72 76 79',
      '78:3 76:1 74 72 69:3 66:1 69 .',
      '67:7 .:1 .:4 62 67',
    ],
    answer: [
      'pizz',
      [
        '.:8 55 59 62 .',
        '.:8 57 62 66 .',
        '.:8 59 64 67 .',
        '60 64 67 . 72:3 .:5',
        '.:8 62 67 71 .',
        '.:8 57 60 64 .',
        '.:8 57 60 62 .',
        '55 59 62 67 71 69 67 .',
      ],
    ],
  },
  {
    id: 'tension',
    name: '성문 돌파 · 보스전',
    bpm: 148,
    chords: ['Dm', 'Bb', 'Gm', 'A', 'Dm', 'F', 'Bb', 'A'],
    band: ['horn', 'strings', 'finger', 'kit', 'gallop', 'march'],
    tune: [
      '62:3 62:1 69:6 . 65 64',
      '65:6 62 58:6 .',
      '55:3 55:1 62:6 . 67 65',
      '64:4 61:4 57:6 .',
      '74:3 74:1 69:4 65:3 69:1 74:4',
      '72:6 69 65:4 . 60',
      '62:4 65:3 70:1 74:4 72 70',
      '69:6 64 61:3 64:1 . 57',
    ],
    answer: [
      'trumpet',
      [
        '.:12 69 67',
        '.:8 70:3 69:1 65:4',
        '.:12 70 69',
        '.:8 69:4 73:4',
        '.:8 77:4 76 74',
        '.:8 72:6 .',
        '.:8 77:4 74:4',
        '76:6 . 73:6 .',
      ],
    ],
  },
  {
    id: 'orbital',
    name: '성층권 · 반사 아케이드',
    bpm: 124,
    chords: ['Em', 'C', 'G', 'D', 'Em', 'Am', 'C', 'B'],
    band: ['pluck', 'clean', 'bass', 'drums', 'chop', 'disco'],
    remix: ['궤도 진입', 138, ['chip', 'clean', 'finger', 'kit', 'gallop', 'rock']],
    tune: [
      '76 . 71 76:3 79:1 83:3 79:1 76',
      '72 . 67 72:3 76:1 79:4 .',
      '71:3 74:1 79 83 81 79 74 .',
      '69 . 74 . 78:3 76:1 74:4',
      '76 . 71 76:3 79:1 83 86 83',
      '81 76 72 . 76:3 81:1 84 .',
      '79:3 76:1 72 67 72 76 79 .',
      '78:4 75 71 . 66 71 75',
    ],
    answer: ['pad', ['59:12', '60:12', '62:12', '57:12', '59:12', '64:12', '60:12', '63:12']],
  },
  {
    id: 'wiring',
    name: '배선소 · 논리 퍼즐',
    bpm: 84,
    chords: ['Fmaj7', 'Em7', 'Dm7', 'Cmaj7', 'Fmaj7', 'Am7', 'Dm7', 'G'],
    band: ['marimba', 'piano', 'upright', 'kit', 'echo', 'clock'],
    remix: ['심야 작업', 76, ['celesta', 'nylon', 'finger', 'drums', 'picking', 'drift']],
    tune: [
      '. 69 72:4 .:4 76 .',
      '.:4 67 71 74:4 .:4',
      '. 65 69:4 .:4 72 .',
      '.:4 64 67 71:4 .:4',
      '. 69 72:4 76 . 79 .',
      '76:4 .:4 72 69 .:4',
      '65 . 69 . 72:4 74 .',
      '71:4 . 69 67:4 .:4',
    ],
  },
  {
    id: 'wind-mail',
    name: '바람 우편 · 플랫포머',
    bpm: 116,
    chords: ['C', 'G', 'Am', 'Em', 'F', 'C', 'Dm', 'G7'],
    band: ['violin', 'nylon', 'upright', 'kit', 'picking', 'skip'],
    remix: ['구름다리', 128, ['flute', 'pizz', 'finger', 'kit', 'oompah', 'garden']],
    tune: [
      '. 67 72:3 74:1 76:4 79 76',
      '74:4 71:4 . 67 71 74',
      '76:3 79:1 81:4 79 76 72 .',
      '71:6 67 64:4 .:4',
      '. 69 72:3 76:1 77:4 81 79',
      '76:4 72:4 . 67 72 76',
      '77:3 76:1 74 72 69:4 65 69',
      '71 74 79:4 74:3 71:1 . 67',
    ],
    answer: [
      'flute',
      [
        '.:12 84 79',
        '.:8 79:4 74:4',
        '.:12 81 79',
        '.:8 76 74 71:4',
        '.:12 84 81',
        '.:8 79:4 76:4',
        '.:12 77 76',
        '.:8 74:6 .',
      ],
    ],
  },
  {
    id: 'tide-road',
    name: '해안선 · 야간 레이싱',
    bpm: 132,
    chords: ['Bm', 'G', 'D', 'A', 'Bm', 'G', 'Em', 'A'],
    band: ['drive', 'clean', 'finger', 'kit', 'chop', 'rock'],
    remix: ['새벽 스퍼트', 150, ['chip', 'keys', 'bass', 'drums', 'clave', 'disco']],
    tune: [
      '59:3 66:1 71:4 . 69 66 62',
      '67:3 66:1 62:4 . 59 62 67',
      '66:3 69:1 74:4 73 69 66 .',
      '64:6 61 57:4 . 61',
      '59:3 66:1 71:4 74:3 73:1 71 69',
      '67:4 71 74 79:4 . 74',
      '76:3 74:1 71:4 67 66 64 .',
      '69:6 64 61:3 64:1 . 66',
    ],
    answer: ['pad', ['54:14', '55:14', '57:14', '57:14', '62:14', '59:14', '55:14', '61:14']],
  },
  {
    id: 'greenhouse',
    name: '온실 · 타워 디펜스',
    bpm: 104,
    chords: ['Am', 'F', 'Dm', 'E7', 'Am', 'C', 'F', 'E'],
    band: ['cello', 'pizz', 'finger', 'kit', 'gallop', 'shadow'],
    remix: ['최종 방어선', 122, ['horn', 'drive', 'bass', 'kit', 'clave', 'march']],
    tune: [
      '57:4 60 64:5 .:1 60 59',
      '57:6 53 48:6 .',
      '50:4 53 57:5 .:1 62 60',
      '59:4 56:4 52:6 .',
      '57:4 60 64:4 69:4 .',
      '67:6 64 60:4 55:4',
      '57:3 60:1 65:4 64 60 57 .',
      '56:6 59 64:4 . 56',
    ],
    answer: [
      'violin',
      [
        '.:8 72:6 .',
        '.:8 69:6 .',
        '.:8 65:4 69:4',
        '68:8 .:8',
        '.:8 76:6 .',
        '.:8 72:6 .',
        '.:8 69:4 72:4',
        '71:6 68 64:6 .',
      ],
    ],
  },
  {
    id: 'night-watch',
    name: '등대 · 자정 조사',
    bpm: 72,
    chords: ['Am', 'Em', 'Fmaj7', 'E7', 'Am7', 'Dm', 'Bb', 'E'],
    band: ['piano', 'strings', 'cello', 'kit', 'swell', 'shadow'],
    remix: ['밀실의 단서', 80, ['clarinet', 'harp', 'upright', 'kit', 'echo', 'clock']],
    tune: [
      '.:4 64:3 69:1 72:6 .',
      '71:4 .:4 67:4 .:4',
      '.:4 64:3 69:1 72:4 76:4',
      '74:6 . 68:4 .:4',
      '.:4 64:3 69:1 79:6 .',
      '77:4 74:3 72:1 69:4 .:4',
      '70:5 69:1 65 62:6 .',
      '64:8 .:4 59 63',
    ],
    answer: [
      'celesta',
      [
        '.:12 76 .',
        '.:6 71 76:4 .:4',
        '.:12 81 .',
        '.:8 80:4 .:4',
        '.:12 84 .',
        '.:8 81:4 .:4',
        '.:8 77 74 .:4',
        '.:8 76:4 .:4',
      ],
    ],
  },
]

// Four-bar phrases. A/a are the two halves of the main theme, B the new melody,
// b its answer. I is played once, C/c open the arrangement up for the refrain.
type Form = { order: string; chords: Chord[]; line: string[]; style: Style; groove: keyof typeof grooves }
const forms: Record<string, Form> = {
  moonlit: {
    order: 'ABbC',
    chords: ['Dm7', 'Em7', 'Fmaj7', 'G7'],
    style: 'echo',
    groove: 'clock',
    line: [
      '. 69 72:4 77:3 76:1 74 .',
      '71:4 76:4 . 79 76 74',
      '72:3 69:1 65:4 69 72 76:4',
      '74:4 71:3 69:1 67:6 .',
    ],
  },
  skyline: {
    order: 'ABbC ABCc',
    chords: ['Dm', 'F', 'G', 'E7'],
    style: 'gallop',
    groove: 'rock',
    line: [
      '74 . 69 74 77:3 76:1 74 .',
      '72 69 72 77 81:4 79 77',
      '79:3 74:1 71 74 . 79 83 79',
      '80 76 71 . 76 80 83:4',
    ],
  },
  harbor: {
    order: 'ABbC',
    chords: ['Gm', 'C', 'Fmaj7', 'A'],
    style: 'picking',
    groove: 'skip',
    line: [
      '70:4 . 67 74:4 72 70',
      '67 64 67:4 72 76 79:4',
      '77:5 76:1 72 69:4 . 65',
      '64:3 69:1 73:4 76:4 73 69',
    ],
  },
  ruins: {
    order: 'ABAb',
    chords: ['Dm', 'Am', 'Bb', 'E'],
    style: 'echo',
    groove: 'shadow',
    line: ['. 65 69 74:6 .:4', '72:6 69 .:4 64:4', '65:3 70:1 74:8 .:4', '71:4 68:6 .:4 64'],
  },
  explore: {
    order: 'IAaB bACc',
    chords: ['Fmaj7', 'G', 'Em7', 'Am7'],
    style: 'picking',
    groove: 'garden',
    line: ['77:6 76 72:4 69 .', '71:4 74 79:5 .:1 76 74', '71:6 . 67 71 76:4', '81:4 79:3 76:1 72:6 .'],
  },
  village: {
    order: 'AaBb ACca',
    chords: ['C', 'Bm', 'Am', 'D7'],
    style: 'clave',
    groove: 'coast',
    line: [
      '76 72 67 . 72:3 74:1 76 .',
      '74:4 . 71 66:4 71 74',
      '72 69 64 69 72:4 . 76',
      '74:3 72:1 69 66 62:5 .:3',
    ],
  },
  tension: {
    order: 'IAaB bACc BaAb CcBc',
    chords: ['Gm', 'Bb', 'Dm', 'A'],
    style: 'clave',
    groove: 'rock',
    line: [
      '67:6 70 74:4 70 67',
      '65:3 70:1 74:6 77 74 70',
      '69:6 65 62:3 65:1 69 74',
      '73:4 69:4 64:3 61:1 57:4',
    ],
  },
  orbital: {
    order: 'AaBb ACca',
    chords: ['C', 'D', 'Bm', 'Em'],
    style: 'pulse',
    groove: 'rock',
    line: [
      '72 76 . 79 84:3 83:1 79 .',
      '78:3 74:1 . 69 74 78 81 .',
      '71 78 74 71 66:4 71 74',
      '76:4 . 71 67 71 76 .',
    ],
  },
  wiring: {
    order: 'AaBb',
    chords: ['Cmaj7', 'Am7', 'Dm7', 'G7'],
    style: 'swell',
    groove: 'drift',
    line: ['.:4 64 67 . 71 72:4', '69:4 .:4 64 60 .:4', '. 62 65:4 .:4 69 72', '71:6 . 67:4 .:4'],
  },
  'wind-mail': {
    order: 'AaBb ACca',
    chords: ['Am', 'F', 'Dm', 'G'],
    style: 'oompah',
    groove: 'garden',
    line: [
      '81:3 79:1 76 72 69:4 . 72',
      '77:4 76 72 69:4 65 69',
      '74:3 72:1 69 65 . 69 74 77',
      '79:4 74:4 71:5 .:3',
    ],
  },
  'tide-road': {
    order: 'IAaB bACc BaAb CcBc',
    chords: ['G', 'A', 'Bm', 'D'],
    style: 'gallop',
    groove: 'disco',
    line: [
      '67:3 71:1 74:4 79:4 74 71',
      '69 . 73 76 81:3 76:1 73 69',
      '71:4 66 62 . 66 71 74',
      '78:4 76 74 69:4 . 66',
    ],
  },
  greenhouse: {
    order: 'AaBb ACca',
    chords: ['Dm', 'F', 'Am', 'E7'],
    style: 'picking',
    groove: 'march',
    line: [
      '62:3 57:1 53:4 57 62 65:4',
      '60:4 57:4 53:6 .',
      '52:3 57:1 60 64 69:4 64 60',
      '59:6 56 52:4 . 56',
    ],
  },
  'night-watch': {
    order: 'AaBb',
    chords: ['Dm', 'Am', 'Fmaj7', 'E7'],
    style: 'echo',
    groove: 'drift',
    line: ['.:4 65 69 74:5 .:3', '72:6 . 64:4 69 .', '65:4 . 60 64:6 .', '62:4 59:3 56:1 52:6 .'],
  },
}

// The chart and the lead track share an eighth-note grid. Each stop opens with a count-in.
export const stations: {
  name: string
  hint: string
  chords: Chord[]
  groove: keyof typeof grooves
  style: Style
  bars: string[]
}[] = [
  {
    name: '첫차 승강장',
    hint: '가운데 두 패드',
    groove: 'pulse',
    style: 'pulse',
    chords: ['Am7', 'Am7', 'Fmaj7', 'C', 'G', 'Am7', 'Fmaj7', 'G7'],
    bars: ['........', '2.3.2.3.', '2.2.3...', '3.2.3.2.', '3...2...', '2.3.3.2.', '2.2.3.3.', '2...3...'],
  },
  {
    name: '강변 철교',
    hint: '반 박 엇박',
    groove: 'skip',
    style: 'clave',
    chords: ['C', 'Cmaj7', 'Em7', 'F', 'G', 'Em', 'Dm7', 'G7'],
    bars: ['........', '2.3.23..', '3.2.32..', '2..32.3.', '3..23.2.', '23.2.3.2', '3.23.2.3', '2.3.2...'],
  },
  {
    name: '환승 통로',
    hint: '네 패드 이동',
    groove: 'rock',
    style: 'picking',
    chords: ['Dm', 'Dm7', 'G', 'Cmaj7', 'Am', 'Dm7', 'Em', 'E7'],
    bars: ['........', '1.2.3.4.', '4.3.2.1.', '1.23.4..', '4.32.1..', '12.34.2.', '43.21.3.', '1.2.4...'],
  },
  {
    name: '달빛 터널',
    hint: '꼬리 끝까지 누르기',
    groove: 'clock',
    style: 'echo',
    chords: ['Am7', 'Am7', 'Em7', 'Fmaj7', 'C', 'Dm7', 'G', 'E7'],
    bars: ['........', 'F...3.4.', 'J...2.1.', '1.2.K...', '4.3.D...', '2.34F...', '3.21J...', 'D...K...'],
  },
  {
    name: '네온 광장',
    hint: '연결된 두 음',
    groove: 'disco',
    style: 'chop',
    chords: ['F', 'Fmaj7', 'G', 'Em7', 'Am7', 'F', 'Dm', 'G7'],
    bars: ['........', 'C...1.4.', 'W...2.3.', 'A.2.B.3.', 'B.3.A.2.', '1.23W.3.', '4.32C.2.', 'A.B.W...'],
  },
  {
    name: '종착역',
    hint: '엇박 · 홀드 · 동시',
    groove: 'coast',
    style: 'gallop',
    chords: ['Am', 'Am', 'F', 'C', 'G', 'Dm7', 'E7', 'Am'],
    bars: ['........', '1.23B.4.', '43.2D...', 'A.2.34.2', 'K...C.12', '32.1B.3.', 'W.23A.4.', 'C...F...'],
  },
]
export const stationBeats = stations.length * 32
export const stationLanes: Record<string, number[]> = {
  '1': [1],
  '2': [2],
  '3': [3],
  '4': [4],
  D: [1],
  F: [2],
  J: [3],
  K: [4],
  A: [1, 3],
  B: [2, 4],
  C: [2, 3],
  W: [1, 4],
}

export function stationPitch(chord: Chord, bar: number, step: number, lane: number) {
  const [root, a, b, c] = voicings[chord]
  if (bar === 7 && step === 4) return root + 36
  return [a + 12, b + 12, c + 12, a + 24][lane - 1]
}

function stationSong(remix: boolean) {
  const tracks: MusicTrack[] = (
    remix
      ? (['pluck', 'keys', 'finger', 'kit', 'pizz', 'bell'] as const)
      : (['marimba', 'clean', 'bass', 'drums', 'strings', 'celesta'] as const)
  ).map((instrument, i) => ({ instrument, notes: [], gainPercent: [72, 28, 44, 51, 32, 30][i] }))
  const sections = stations.map(({ name, chords, bars, groove, style }, index) => {
    const start = index * 8
    const backing = arrangeTheme({
      id: 'station',
      name,
      bpm: 116,
      chords,
      tune: bars.map(() => '.:16'),
      band: [
        tracks[0].instrument,
        tracks[1].instrument,
        tracks[2].instrument,
        remix ? 'kit' : 'drums',
        style,
        groove,
      ],
    })
    for (const [i, track] of backing.settings.tracks.entries()) {
      for (const note of track.notes) {
        if (note.startBeat < 4) continue
        tracks[i + 1].notes.push({ ...note, startBeat: start * 4 + note.startBeat })
      }
    }
    for (let beat = 0; beat < 4; beat++) {
      tracks[3].notes.push(hit(beat === 0 ? 36 : 38, start * 16 + beat * 4, 1, beat === 0 ? 112 : 78))
      tracks[5].notes.push(hit(beat === 0 ? 84 : 79, start * 16 + beat * 4, 1, beat === 0 ? 90 : 60))
    }
    for (const [bar, line] of bars.entries()) {
      const [, a, b, c] = voicings[chords[bar]]
      const base = (start + bar) * 16
      if (bar === 0) {
        tracks[1].notes.push(...[a, b, c].map((m) => hit(m, base, 12, 60)))
        continue
      }
      for (const [step, mark] of [...line].entries()) {
        if (mark === '.') continue
        const lanes = stationLanes[mark]
        for (const [voice, lane] of lanes.entries()) {
          const held = 'DFJK'.includes(mark)
          const length = held ? 6 : line[step + 1] === '.' ? 3 : 2
          const midi = stationPitch(chords[bar], bar, step, lane)
          // Leave space for the player's lower octave on held notes.
          const velocity = held ? 66 : step % 2 ? 87 : 103
          tracks[voice === 0 ? 0 : 5].notes.push(hit(midi, base + step * 2, length, velocity))
        }
      }
      if (index >= 2 || bar % 2 === 0) {
        for (const step of index === 3 ? [0, 8] : [2, 10, 14]) {
          tracks[4].notes.push(hit(step === 10 ? b : c, base + step, index === 3 ? 8 : 2, 73))
        }
      }
    }
    return { start, end: start + 8, name }
  })
  const [lead, ...rest] = tracks
  return {
    id: remix ? 'four-beat-duet' : 'four-beat',
    name: '정거장 · ' + (remix ? '막차' : '첫차') + ' · 48마디',
    settings: {
      ...lead,
      tracks: rest,
      bpm: remix ? 116 : 100,
      bars: stations.length * 8,
      loopEndBeat: stationBeats,
      sections,
    },
  }
}

function extended(theme: Theme, alternate = false) {
  const original = arrangeTheme(theme, alternate)
  const form = forms[theme.id]
  if (!form) return original
  const order = form.order.replaceAll(' ', '')
  const variation = arrangeTheme({
    ...theme,
    chords: form.chords,
    tune: form.line,
    answer: undefined,
    band: [...theme.band.slice(0, 4), form.style, form.groove] as Band,
  })
  const parts = ({ settings: s }: typeof original) => [s, ...s.tracks]
  const base = parts(original),
    contrast = parts(variation)
  const bars = order.length * 4
  const sections = Array.from(order, (part, i) => ({
    start: i * 4,
    end: i * 4 + 4,
    name: (
      { I: '인트로', A: 'A파트', a: 'A 응답', B: 'B파트', b: '브리지', C: '후렴', c: '후렴 변주' } as Record<
        string,
        string
      >
    )[part],
  }))
  const [lead, ...tracks] = base.map((t, k) => {
    const notes: Note[] = []
    for (const [block, section] of sections.entries()) {
      const part = order[block],
        bridge = part === 'B' || part === 'b'
      const phraseTrack = (bridge ? contrast : base)[k]
      if (!phraseTrack) continue
      const second = (part === 'a' || part === 'c') && theme.chords.length === 8
      const offset = second ? 16 : 0
      const repeat = order.slice(0, block).split(part).length - 1
      // Transpose a whole phrase together so the melody keeps its intervals.
      const melody =
        k === 0
          ? phraseTrack.notes
              .filter((n) => n.startBeat >= offset && n.startBeat < offset + 16)
              .map((n) => n.midiNote)
          : []
      const chorus = part === 'C' || part === 'c'
      const shift =
        part === 'b' && Math.min(...melody) >= 64 ? -12 : chorus && Math.max(...melody) <= 73 ? 12 : 0
      for (const n of phraseTrack.notes) {
        if (n.startBeat < offset || n.startBeat >= offset + 16) continue
        const beat = n.startBeat - offset
        // Leave space at the entrance, thin the bridge and bring the band back on beat one.
        if (
          part === 'I' &&
          ((k === 0 && beat < 12) || (k === 2 && beat < 8) || (k === 3 && beat < 12) || k === 4)
        )
          continue
        if (part === 'b' && ((k === 3 && beat < 8) || (k === 0 && beat % 4 >= 2))) continue
        if (part === 'B' && repeat % 2 === 1 && k === 1 && beat < 4) continue
        if (part === 'C' && k === 3 && beat < 2 && n.midiNote === 38) continue
        const strength =
          (part === 'I' ? 0.72 : part === 'b' ? 0.83 : chorus ? 1.07 : 1) * (repeat % 2 ? 0.93 : 1)
        let pitch = n.midiNote + (k === 0 ? shift : 0)
        if (k === 2 && chorus && beat % 4 >= 2 && pitch < 46) pitch += 12
        if (k === 3 && repeat % 2 === 1 && pitch === 38 && beat % 2 === 0.5) continue
        const velocity = Math.round((n.velocity ?? 100) * strength)
        const startBeat = section.start * 4 + beat
        // A short echo answers long notes on the return of the theme.
        if (k === 0 && (part === 'c' || repeat > 0) && n.lengthBeats >= 1.5) {
          notes.push({ ...n, startBeat, midiNote: pitch, lengthBeats: n.lengthBeats - 0.5, velocity })
          notes.push({
            startBeat: startBeat + n.lengthBeats - 0.5,
            midiNote: pitch,
            lengthBeats: 0.5,
            velocity: Math.round(velocity * 0.57),
          })
        } else notes.push({ ...n, startBeat, midiNote: pitch, velocity })
      }
    }
    return { instrument: t.instrument, gainPercent: t.gainPercent, notes }
  })
  return {
    id: original.id,
    name: original.name.replace(/\d+마디$/, bars + '마디'),
    settings: {
      ...lead,
      tracks,
      sections,
      bars,
      bpm: original.settings.bpm,
      loopEndBeat: bars * 4,
      ...(order.startsWith('I') ? { introOnce: true, loopStartBeat: 16 } : {}),
    },
  }
}
export const scenePresets = [
  ...[...lessons, ...scenes].flatMap((t) => (t.remix ? [extended(t), extended(t, true)] : [extended(t)])),
  stationSong(false),
  stationSong(true),
]
