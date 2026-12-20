import { composeSfx, newEffect, type Music, type Note, type SfxVoice } from '../../project/effects.ts'

// Four reel stops climb by small intervals. The stamps use the full D minor
// pentatonic ladder in main.lua, ending on the octave for a four-way chain.
export const postCues = {
  spin: { path: 'assets/ratchet.wav', gap: 0.09, gain: 0.32 },
  stop: { path: 'assets/brake.wav', gap: 0.025, gain: 0.31, rise: 0.45 },
  lock: { path: 'assets/latch.wav', gap: 0.03, gain: 0.32, rise: 0.35 },
  shift: { path: 'assets/notch.wav', gap: 0.035, gain: 0.31, rise: 0.4 },
  pulse: { path: 'assets/stamp.wav', gap: 0.03, gain: 0.35, rise: 1 },
  jackpot: { path: 'assets/jackpot.wav', gap: 0.27, gain: 0.47 },
  strike: { path: 'assets/harpoon.wav', gap: 0.055, gain: 0.41 },
  block: { path: 'assets/bulkhead.wav', gap: 0.08, gain: 0.35 },
  hurt: { path: 'assets/breach.wav', gap: 0.085, gain: 0.41 },
  win: { path: 'assets/delivery.wav', gap: 0.34, gain: 0.45 },
  boss: { path: 'assets/foghorn.wav', gap: 0.48, gain: 0.46 },
  buy: { path: 'assets/change.wav', gap: 0.07, gain: 0.33 },
  fuse: { path: 'assets/forge.wav', gap: 0.12, gain: 0.43 },
  loss: { path: 'assets/sinking.wav', gap: 0.41, gain: 0.43 },
}

function tone(
  pitchHz: number,
  ms: number,
  gainPercent: number,
  delayMs = 0,
  endPitchHz = pitchHz,
  waveform: SfxVoice['waveform'] = 'sine',
  noisePercent = 0,
  attackMs = 2,
): SfxVoice {
  return {
    pitchHz,
    waveform,
    delayMs,
    durationSec: ms / 1000,
    shape: { attackMs, releaseMs: ms - attackMs - 1, gainPercent, endPitchHz, noisePercent },
  }
}

export function postSounds() {
  const c = postCues
  return [
    // A winding spring, followed by three increasingly spaced teeth.
    composeSfx(newEffect('sfx', c.spin.path, 'relay'), [
      tone(96, 335, 31, 0, 408, 'triangle', 12, 47),
      tone(633, 42, 42, 0, 164, 'saw', 52),
      tone(682, 44, 36, 45, 157, 'saw', 58),
      tone(722, 52, 34, 112, 168, 'saw', 54),
    ]),
    composeSfx(newEffect('sfx', c.stop.path, 'knock'), [
      tone(161, 94, 56, 0, 67, 'triangle'),
      tone(1740, 34, 23, 0, 217, 'square', 68),
      tone(720, 62, 15, 20, 735),
      tone(285, 42, 18, 33, 137, 'triangle', 25),
    ]),
    composeSfx(newEffect('sfx', c.lock.path, 'click'), [
      tone(1300, 34, 38, 0, 456, 'square', 66),
      tone(403, 52, 32, 21, 127, 'triangle'),
      tone(880, 131, 31, 31),
      tone(1769, 78, 11, 31),
    ]),
    composeSfx(newEffect('sfx', c.shift.path, 'bounce'), [
      tone(390, 76, 34, 0, 778, 'triangle', 9),
      tone(146, 55, 38, 28, 92),
      tone(1174.66, 82, 23, 40),
    ]),
    composeSfx(newEffect('sfx', c.pulse.path, 'chime'), [
      tone(293.66, 206, 46, 0, 293.66, 'triangle'),
      tone(587.33, 281, 30, 7),
      tone(1476, 97, 11, 5),
      tone(184, 58, 28, 0, 87, 'triangle', 18),
    ]),
    composeSfx(newEffect('sfx', c.jackpot.path, 'treasure'), [
      tone(587.33, 343, 41, 0, 587.33, 'triangle'),
      tone(880, 414, 33, 51),
      tone(1174.66, 522, 34, 103),
      tone(1760, 626, 22, 177),
    ]),
    composeSfx(newEffect('sfx', c.strike.path, 'turret'), [
      tone(1080, 107, 35, 0, 202, 'saw', 82, 15),
      tone(280, 176, 54, 39, 59, 'triangle'),
      tone(145, 205, 33, 58, 56),
      tone(589, 71, 18, 44, 368, 'square', 74),
    ]),
    composeSfx(newEffect('sfx', c.block.path, 'reflector'), [
      tone(186, 161, 40, 0, 71, 'triangle', 10),
      tone(880, 253, 25, 9),
      tone(1794, 208, 15, 11),
      tone(451, 168, 18, 17),
    ]),
    composeSfx(newEffect('sfx', c.hurt.path, 'slam'), [
      tone(187, 294, 57, 0, 44),
      tone(313, 145, 35, 4, 119, 'saw', 78),
      tone(94, 204, 39, 84, 42, 'triangle'),
    ]),
    composeSfx(newEffect('sfx', c.win.path, 'checkpoint'), [
      tone(293.66, 391, 38, 0, 293.66, 'triangle'),
      tone(349.23, 425, 30, 83),
      tone(440, 505, 29, 151),
      tone(659.25, 589, 33, 235),
    ]),
    composeSfx(newEffect('sfx', c.boss.path, 'holdDamp'), [
      tone(67, 821, 42, 0, 73.42, 'triangle', 5, 121),
      tone(99, 745, 38, 49, 110, 'sine', 0, 137),
      tone(293.66, 419, 17, 122, 277, 'saw', 17, 60),
      tone(132, 366, 31, 0, 38),
    ]),
    composeSfx(newEffect('sfx', c.buy.path, 'coin'), [
      tone(1174.66, 126, 33),
      tone(1760, 207, 27, 68),
      tone(846, 42, 26, 15, 204, 'triangle', 49),
    ]),
    composeSfx(newEffect('sfx', c.fuse.path, 'pickup'), [
      tone(184, 212, 33, 0, 739, 'triangle', 11),
      tone(587.33, 331, 38, 109),
      tone(880, 331, 27, 158),
      tone(1174.66, 415, 25, 214),
    ]),
    composeSfx(newEffect('sfx', c.loss.path, 'failure'), [
      tone(293.66, 348, 39, 0, 281, 'triangle'),
      tone(220, 428, 30, 139, 207),
      tone(146.83, 605, 42, 288, 134),
      tone(109, 532, 25, 321, 43, 'triangle', 8),
    ]),
  ]
}

// A low sonar call and its quieter echo leave the upper register open for
// the four stamps. The second phrase answers the first an octave lower.
export function postTheme(path: string): Music {
  const keys: Note[] = [],
    pad: Note[] = [],
    bell: Note[] = [],
    bass: Note[] = [],
    pluck: Note[] = [],
    drums: Note[] = []
  const harmony = [
    [38, 53, 57, 60, 64],
    [34, 53, 57, 60, 62],
    [31, 50, 53, 58, 65],
    [33, 52, 55, 57, 61],
    [38, 53, 57, 60, 64],
    [41, 53, 57, 60, 67],
    [34, 53, 57, 60, 62],
    [33, 52, 55, 58, 61],
  ]
  const melody = [
    [69, 72, 74, 76],
    [77, 74, 72],
    [70, 69, 67, 65],
    [64, 67, 73],
    [74, 72, 69, 65],
    [67, 69, 72],
    [65, 62, 57, 58],
    [57, 61, 64],
  ]
  harmony.forEach(([root, low, mid, high, top], bar) => {
    function add(track: Note[], midiNote: number, tick: number, length: number, velocity: number) {
      track.push({ midiNote, startBeat: bar * 4 + tick / 4, lengthBeats: length / 4, velocity })
    }
    const answer = bar % 2 === 1
    const starts = answer ? [2, 7, 10] : [0, 3, 6, 12]
    melody[bar].forEach((pitch, n) => {
      add(keys, pitch, starts[n], (starts[n + 1] ?? 16) - starts[n], [81, 67, 91, 66][n])
    })
    if (answer) {
      add(bell, top + 12, 1, 5, 76)
      add(bell, top + 12, 7, 4, 37)
    }
    for (const pitch of [low, mid, high, top]) add(pad, pitch, 0, 16, 53)
    const pattern = [mid, high, top, low, high]
    for (const [i, tick] of [2, 5, 8, 11, 14].entries()) add(pluck, pattern[i], tick, 2, i % 2 ? 55 : 74)
    add(bass, root, 0, 6, 85)
    add(bass, root + 12, 7, 2, 58)
    add(bass, root + 7, 10, 4, 76)
    add(drums, 36, 0, 2, 86)
    add(drums, 36, 10, 2, 68)
    add(drums, 37, 8, 2, 48)
    for (const tick of [2, 6, 9, 13]) add(drums, 38, tick, 1, tick % 2 ? 32 : 49)
    if (bar % 4 === 3) add(drums, 40, 14, 2, 71)
  })
  return {
    ...newEffect('music', path),
    instrument: 'keys',
    notes: keys,
    gainPercent: 49,
    sampleRateHz: 44100,
    bpm: 126,
    bars: 8,
    loopEndBeat: 32,
    tracks: [
      { instrument: 'pad', gainPercent: 20, notes: pad },
      { instrument: 'bell', gainPercent: 30, notes: bell },
      { instrument: 'bass', gainPercent: 49, notes: bass },
      { instrument: 'pluck', gainPercent: 32, notes: pluck },
      { instrument: 'drums', gainPercent: 46, notes: drums },
    ],
  }
}
