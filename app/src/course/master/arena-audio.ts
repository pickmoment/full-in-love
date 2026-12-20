import { composeSfx, newEffect, type Music, type Note, type SfxVoice } from '../../project/effects.ts'

// Keep each layer editable in the sound studio. Short clicks cut through the bass,
// while the pitched tails of kills and pickups follow the same G minor pentatonic scale.
export const arenaCues = {
  hit: { path: 'assets/strike.wav', gap: 0.065, gain: 0.23, rise: 0.35 },
  kill: { path: 'assets/chain.wav', gap: 0.055, gain: 0.33, rise: 1 },
  gem: { path: 'assets/shard.wav', gap: 0.07, gain: 0.23, rise: 1 },
  thunder: { path: 'assets/thunder.wav', gap: 0.34, gain: 0.52 },
  level: { path: 'assets/level.wav', gap: 0.45, gain: 0.44 },
}

function voice(
  waveform: SfxVoice['waveform'],
  pitchHz: number,
  endPitchHz: number,
  ms: number,
  gainPercent: number,
  delayMs = 0,
  noisePercent = 0,
): SfxVoice {
  return {
    waveform,
    pitchHz,
    durationSec: ms / 1000,
    delayMs,
    shape: { endPitchHz, gainPercent, attackMs: 2, releaseMs: ms - 3, noisePercent },
  }
}

export function arenaSounds() {
  const { hit, kill, gem, thunder, level } = arenaCues
  return [
    composeSfx(newEffect('sfx', hit.path, 'hit'), [
      voice('triangle', 410, 89, 62, 52),
      voice('square', 1500, 540, 26, 32, 0, 78),
    ]),
    composeSfx(newEffect('sfx', kill.path, 'beat'), [
      voice('sine', 216, 62, 95, 54),
      voice('triangle', 392, 392, 128, 34, 12),
      voice('sine', 784, 784, 82, 15, 18),
      voice('saw', 920, 220, 35, 20, 0, 62),
    ]),
    composeSfx(newEffect('sfx', gem.path, 'pickup'), [
      voice('sine', 784, 784, 130, 42),
      voice('sine', 1175, 1175, 130, 25, 32),
      voice('triangle', 1568, 1568, 72, 12, 45),
    ]),
    composeSfx(newEffect('sfx', thunder.path, 'slam'), [
      voice('sine', 146, 38, 384, 62),
      voice('square', 920, 125, 106, 32, 0, 84),
      voice('triangle', 108, 43, 560, 34, 84, 15),
      voice('saw', 1850, 225, 140, 23, 68, 70),
    ]),
    composeSfx(newEffect('sfx', level.path, 'chime'), [
      voice('triangle', 392, 392, 220, 45),
      voice('triangle', 587, 587, 250, 39, 70),
      voice('sine', 784, 784, 380, 42, 140),
      voice('sine', 1175, 1175, 490, 30, 215),
    ]),
  ]
}

// A syncopated bass riff against a breakbeat. The second four bars answer
// the first phrase an octave up, then a drum fill leads back to the downbeat.
export function arenaTheme(path: string): Music {
  const bass: Note[] = [],
    drums: Note[] = [],
    pluck: Note[] = [],
    pad: Note[] = []
  const chords = [
    [43, 46, 50],
    [39, 43, 46],
    [46, 50, 53],
    [41, 45, 48],
    [43, 46, 50],
    [39, 43, 46],
    [36, 39, 43],
    [38, 45, 48],
  ]
  chords.forEach(([root, third, fifth], bar) => {
    function add(track: Note[], midiNote: number, step: number, length: number, velocity: number) {
      track.push({ midiNote, startBeat: bar * 4 + step / 4, lengthBeats: length / 4, velocity })
    }
    for (const step of [0, 3, 6, 8, 10, 14]) {
      add(
        bass,
        step === 6 ? fifth : step === 14 ? root + 12 : root,
        step,
        step === 0 ? 3 : 2,
        step === 3 ? 64 : 99,
      )
    }
    for (const step of [0, 6, bar % 2 ? 9 : 8]) add(drums, 36, step, 2, 120)
    for (const step of [4, 12]) add(drums, 37, step, bar % 4 === 3 && step === 12 ? 1 : 2, 104)
    for (let i = 0; i < 16; i += 2) add(drums, i === 14 ? 39 : 38, i, 1, i % 4 ? 70 : 42)
    if (bar % 4 === 3) {
      for (const step of [11, 13, 14, 15]) add(drums, step === 13 ? 37 : 40, step, 1, 60 + (step - 11) * 12)
    }
    for (const pitch of [third, fifth]) add(pad, pitch + 12, 0, 15, 80)
    const phrase = bar % 2 ? [fifth, third, root, fifth, third] : [root, fifth, root + 12, fifth, third]
    ;[0, 3, 6, 10, 12].forEach((step, i) => {
      const up = bar >= 4 && i === 1 ? 12 : 0
      add(pluck, phrase[i] + 24 + up, step, i === 4 ? 3 : 2, i % 2 === 0 ? 96 : 73)
    })
  })
  return {
    ...newEffect('music', path),
    sampleRateHz: 44100,
    bpm: 150,
    bars: 8,
    loopEndBeat: 32,
    instrument: 'pluck',
    gainPercent: 49,
    notes: pluck,
    tracks: [
      { instrument: 'drums', gainPercent: 86, notes: drums },
      { instrument: 'bass', gainPercent: 54, notes: bass },
      { instrument: 'pad', gainPercent: 20, notes: pad },
    ],
  }
}
