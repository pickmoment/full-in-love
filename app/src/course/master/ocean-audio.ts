import { composeSfx, newEffect, type Music, type Note, type SfxVoice } from '../../project/effects.ts'

// Each cue has a separate editable sound in the studio. The pitch ladder in
// main.lua turns repeated strikes, shields and blossoms into a short phrase.
export const oceanCues = {
  strike: { path: 'assets/thorn.wav', gap: 0.045, gain: 0.38, rise: 0.45 },
  wave: { path: 'assets/twin-wave.wav', gap: 0.08, gain: 0.39 },
  guard: { path: 'assets/leaf-shield.wav', gap: 0.06, gain: 0.32, rise: 1 },
  venom: { path: 'assets/spores.wav', gap: 0.085, gain: 0.3 },
  heal: { path: 'assets/pearl.wav', gap: 0.09, gain: 0.34 },
  bud: { path: 'assets/blossom.wav', gap: 0.06, gain: 0.29, rise: 1 },
  draw: { path: 'assets/unfurl.wav', gap: 0.075, gain: 0.25 },
  enemy: { path: 'assets/hull.wav', gap: 0.1, gain: 0.44 },
  block: { path: 'assets/parry.wav', gap: 0.1, gain: 0.35 },
  win: { path: 'assets/sunrise.wav', gap: 0.42, gain: 0.44 },
  boss: { path: 'assets/abyss.wav', gap: 0.5, gain: 0.5 },
  upgrade: { path: 'assets/graft.wav', gap: 0.13, gain: 0.35 },
  sail: { path: 'assets/wake.wav', gap: 0.2, gain: 0.3 },
  loss: { path: 'assets/wreck.wav', gap: 0.4, gain: 0.42 },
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
    waveform,
    pitchHz,
    durationSec: ms / 1000,
    delayMs,
    shape: { endPitchHz, gainPercent, attackMs, releaseMs: ms - attackMs - 1, noisePercent },
  }
}

export function oceanSounds() {
  const c = oceanCues
  return [
    composeSfx(newEffect('sfx', c.strike.path, 'hit'), [
      tone(1430, 70, 26, 0, 330, 'saw', 67, 9),
      tone(310, 115, 56, 16, 68, 'triangle'),
      tone(165, 145, 30, 17, 82),
      tone(987, 98, 16, 32, 659),
    ]),
    composeSfx(newEffect('sfx', c.wave.path, 'relay'), [
      tone(730, 115, 38, 0, 145, 'triangle', 55),
      tone(190, 128, 43, 9, 72),
      tone(1120, 138, 37, 123, 210, 'triangle', 50),
      tone(254, 169, 50, 133, 61),
    ]),
    composeSfx(newEffect('sfx', c.guard.path, 'reflector'), [
      tone(165, 145, 36, 0, 330, 'triangle'),
      tone(329.63, 276, 28, 15),
      tone(659.26, 202, 26, 20),
      tone(1325, 117, 15, 21),
    ]),
    composeSfx(newEffect('sfx', c.venom.path, 'bounce'), [
      tone(230, 95, 44, 0, 650),
      tone(365, 108, 34, 65, 810),
      tone(163, 171, 42, 140, 554),
      tone(1040, 253, 13, 40, 100, 'sine', 84),
    ]),
    composeSfx(newEffect('sfx', c.heal.path, 'chime'), [
      tone(493.88, 297, 35),
      tone(659.26, 334, 31, 54),
      tone(987.77, 351, 23, 119),
      tone(1318.51, 243, 14, 139),
    ]),
    composeSfx(newEffect('sfx', c.bud.path, 'pickup'), [
      tone(329.63, 163, 32, 0, 659.26),
      tone(659.26, 178, 35, 32),
      tone(987.77, 144, 22, 70),
    ]),
    composeSfx(newEffect('sfx', c.draw.path, 'click'), [
      tone(570, 94, 40, 0, 1360, 'triangle', 87, 17),
      tone(290, 72, 35, 35, 175, 'triangle'),
      tone(1280, 74, 22, 57, 2100, 'sine', 60, 15),
    ]),
    composeSfx(newEffect('sfx', c.enemy.path, 'slam'), [
      tone(157, 261, 62, 0, 39),
      tone(760, 115, 30, 0, 161, 'square', 86),
      tone(201, 185, 35, 48, 54, 'triangle', 20),
    ]),
    composeSfx(newEffect('sfx', c.block.path, 'reflector'), [
      tone(280, 135, 49, 0, 90, 'triangle', 25),
      tone(659.26, 280, 32),
      tone(1331, 114, 17),
      tone(1977, 82, 9, 3),
    ]),
    composeSfx(newEffect('sfx', c.win.path, 'treasure'), [
      tone(246.94, 425, 35, 0, 246.94, 'triangle'),
      tone(329.63, 520, 33, 71),
      tone(493.88, 538, 30, 155),
      tone(659.26, 621, 31, 261),
    ]),
    composeSfx(newEffect('sfx', c.boss.path, 'slam'), [
      tone(128, 657, 55, 0, 42, 'triangle', 10),
      tone(330, 244, 22, 3, 55, 'saw', 90),
      tone(82.41, 715, 37, 94, 82.41, 'sine', 0, 105),
      tone(123.47, 651, 27, 138, 120, 'triangle', 0, 104),
    ]),
    composeSfx(newEffect('sfx', c.upgrade.path, 'chime'), [
      tone(493.88, 224, 32),
      tone(739.99, 285, 31, 61),
      tone(987.77, 330, 26, 110),
      tone(1480, 264, 14, 134),
    ]),
    composeSfx(newEffect('sfx', c.sail.path, 'breeze'), [
      tone(280, 387, 31, 0, 93, 'sine', 90, 65),
      tone(164.81, 332, 30, 12, 164.81, 'triangle', 0, 21),
      tone(246.94, 310, 27, 103),
    ]),
    composeSfx(newEffect('sfx', c.loss.path, 'failure'), [
      tone(329.63, 309, 36, 0, 311.13, 'triangle'),
      tone(246.94, 388, 29, 137),
      tone(164.81, 562, 40, 243, 123.47),
      tone(120, 482, 20, 283, 44, 'triangle', 45),
    ]),
  ]
}

// E Dorian. The 3+3+2 plucked figure rocks against a steady bass. A quieter
// bell repeats fragments of the electric piano in the spaces between phrases.
export function oceanTheme(path: string): Music {
  const keys: Note[] = [],
    pluck: Note[] = [],
    bell: Note[] = [],
    pad: Note[] = [],
    bass: Note[] = [],
    drums: Note[] = []
  const chords = [
    [40, 47, 55, 62, 66],
    [38, 45, 54, 61, 64],
    [33, 40, 55, 61, 64],
    [35, 42, 57, 62, 66],
    [43, 50, 59, 62, 69],
    [38, 45, 54, 61, 64],
    [33, 40, 55, 61, 64],
    [35, 42, 57, 64, 66],
  ]
  const song = [
    [71, 74, 76, 78],
    [76, 73, 69],
    [73, 76, 79, 76],
    [74, 71, 66],
    [71, 74, 79, 81],
    [78, 76, 73],
    [69, 73, 76, 79],
    [78, 76, 71],
  ]
  chords.forEach(([root, fifth, low, mid, high], bar) => {
    function add(track: Note[], midiNote: number, tick: number, length: number, velocity: number) {
      track.push({ midiNote, startBeat: bar * 4 + tick / 4, lengthBeats: length / 4, velocity })
    }
    const answer = bar % 2 === 1
    const starts = answer ? [0, 5, 9] : [1, 4, 7, 12]
    song[bar].forEach((pitch, i) => {
      add(keys, pitch, starts[i], (starts[i + 1] ?? 16) - starts[i], [86, 67, 91, 68][i])
    })
    if (answer) {
      add(bell, song[bar][1] + 12, 11, 3, 54)
      add(bell, song[bar][2] + 12, 14, 2, 49)
    }
    for (const pitch of [low, mid, high]) add(pad, pitch, 0, 16, 62)
    const figure = [low, mid, high, low, high, mid]
    for (const [i, tick] of [0, 3, 6, 8, 11, 14].entries()) {
      add(pluck, figure[i], tick, 2, i % 3 === 0 ? 87 : 63)
    }
    add(bass, root, 0, 7, 82)
    add(bass, fifth, 8, 3, 66)
    add(bass, root + 12, 12, 3, 56)
    add(drums, 36, 0, 2, 93)
    add(drums, 36, answer ? 6 : 8, 2, 64)
    add(drums, 37, 8, 2, 37)
    for (const tick of [3, 6, 11, 14]) add(drums, 38, tick, 1, tick % 2 ? 44 : 32)
    if (bar % 4 === 3) add(drums, 40, 13, 2, 54)
  })
  return {
    ...newEffect('music', path),
    instrument: 'keys',
    notes: keys,
    gainPercent: 48,
    sampleRateHz: 44100,
    bpm: 118,
    bars: 8,
    loopEndBeat: 32,
    tracks: [
      { instrument: 'pluck', gainPercent: 34, notes: pluck },
      { instrument: 'bell', gainPercent: 28, notes: bell },
      { instrument: 'pad', gainPercent: 19, notes: pad },
      { instrument: 'bass', gainPercent: 42, notes: bass },
      { instrument: 'drums', gainPercent: 49, notes: drums },
    ],
  }
}
