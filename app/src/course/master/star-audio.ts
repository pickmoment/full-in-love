import { composeSfx, newEffect, type Music, type Note, type SfxVoice } from '../../project/effects.ts'

// main.lua transposes D up the minor pentatonic scale. Both scoring timbres
// share the same root so changing from a sum to a product continues the phrase.
export const starCues = {
  place: { path: 'assets/place.wav', gap: 0.04, gain: 0.28 },
  count: { path: 'assets/count.wav', gap: 0.05, gain: 0.31, rise: 1 },
  multiply: { path: 'assets/multiply.wav', gap: 0.05, gain: 0.39, rise: 1 },
  jackpot: { path: 'assets/jackpot.wav', gap: 0.38, gain: 0.5 },
  buy: { path: 'assets/buy.wav', gap: 0.085, gain: 0.32 },
}

function tone(
  pitchHz: number,
  ms: number,
  gainPercent: number,
  delayMs = 0,
  waveform: SfxVoice['waveform'] = 'sine',
  endPitchHz = pitchHz,
  noisePercent = 0,
): SfxVoice {
  return {
    waveform,
    pitchHz,
    durationSec: ms / 1000,
    delayMs,
    shape: { gainPercent, attackMs: 2, releaseMs: ms - 3, endPitchHz, noisePercent },
  }
}

export function starSounds() {
  const { place, count, multiply, jackpot, buy } = starCues
  return [
    composeSfx(newEffect('sfx', place.path, 'click'), [
      tone(365, 62, 46, 0, 'triangle', 123),
      tone(1600, 24, 21, 0, 'sine', 580, 74),
      tone(880, 94, 19, 12),
    ]),
    // A dry glass strike. A slightly sharp overtone decays before the next note.
    composeSfx(newEffect('sfx', count.path, 'chime'), [
      tone(587.33, 165, 45),
      tone(1182, 86, 19),
      tone(2335, 41, 9),
      tone(293.66, 106, 17, 5, 'triangle'),
    ]),
    composeSfx(newEffect('sfx', multiply.path, 'relay'), [
      tone(293.66, 240, 36, 0, 'triangle'),
      tone(587.33, 209, 34, 4),
      tone(880, 173, 21, 28),
      tone(1174.66, 160, 16, 46),
    ]),
    composeSfx(newEffect('sfx', jackpot.path, 'treasure'), [
      tone(146.83, 587, 38, 0, 'triangle'),
      tone(440, 483, 27, 46),
      tone(587.33, 605, 29, 106),
      tone(1174.66, 690, 21, 189),
    ]),
    composeSfx(newEffect('sfx', buy.path, 'coin'), [
      tone(659.25, 109, 33, 0, 'triangle'),
      tone(987.77, 102, 16, 3),
      tone(880, 205, 37, 73),
      tone(1760, 153, 10, 86),
    ]),
  ]
}

// Eight bars in D minor. Bell phrases leave rests for the tally, with electric
// piano answering on the offbeats. Each column is a sixteenth-note position.
export function starTheme(path: string): Music {
  const bell: Note[] = [],
    keys: Note[] = [],
    pad: Note[] = [],
    bass: Note[] = [],
    drums: Note[] = []
  // Bass, fifth and the upper three voices. The final suspended chord resolves on the loop.
  const harmony = [
    [38, 45, 53, 60, 64],
    [34, 41, 53, 57, 62],
    [41, 48, 57, 60, 62],
    [36, 43, 52, 55, 62],
    [43, 50, 58, 65, 69],
    [34, 41, 53, 57, 62],
    [38, 45, 53, 60, 65],
    [33, 40, 52, 55, 62],
  ]
  const melody = [
    [69, 72, 74, 77],
    [76, 74, 69],
    [72, 69, 67, 69],
    [67, 64, 62],
    [70, 74, 77, 81],
    [79, 77, 74],
    [77, 74, 72, 69],
    [67, 64, 69],
  ]
  harmony.forEach(([root, fifth, lo, mid, hi], bar) => {
    function note(track: Note[], pitch: number, offset: number, ticks: number, velocity: number) {
      track.push({ midiNote: pitch, startBeat: bar * 4 + offset / 4, lengthBeats: ticks / 4, velocity })
    }
    const answer = bar % 2 === 1
    const attacks = answer ? [0, 6, 11] : [2, 5, 8, 14]
    melody[bar].forEach((midi, i) => {
      note(bell, midi, attacks[i], (attacks[i + 1] ?? 16) - attacks[i], [82, 58, 91, 64][i])
    })
    for (const pitch of [lo, mid, hi]) {
      note(pad, pitch, 0, 16, 62)
      note(keys, pitch, answer ? 3 : 0, 5, 68)
      note(keys, pitch, answer ? 9 : 11, 4, 50)
    }
    note(bass, root, 0, 6, 86)
    note(bass, fifth, 7, 2, 52)
    note(bass, root + 12, 10, 3, 67)
    if (answer) note(bass, fifth, 14, 2, 59)
    note(drums, 36, 0, 2, 95)
    note(drums, 36, answer ? 7 : 10, 2, 65)
    for (const tick of [4, 12]) note(drums, 37, tick, 1, 51)
    for (const tick of [2, 6, 10, 14])
      note(drums, tick === 14 && answer ? 39 : 38, tick, 1, tick === 6 ? 49 : 36)
    if (bar === 3 || bar === 7) note(drums, 40, 15, 1, 42)
  })
  return {
    ...newEffect('music', path),
    instrument: 'bell',
    notes: bell,
    gainPercent: 46,
    sampleRateHz: 44100,
    bpm: 108,
    bars: 8,
    loopEndBeat: 32,
    tracks: [
      { instrument: 'keys', gainPercent: 27, notes: keys },
      { instrument: 'pad', gainPercent: 16, notes: pad },
      { instrument: 'bass', gainPercent: 48, notes: bass },
      { instrument: 'drums', gainPercent: 53, notes: drums },
    ],
  }
}
