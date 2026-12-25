import lua from 'luaparse'
import type { Music } from './effects.ts'
import type { PCM } from './pcm.ts'
import { musicTracks, trackOn } from './music.ts'

// Only inspect literal bars in the course's score.lua. Never evaluate user Lua.
export function scoreBars(source: string) {
  try {
    const root = lua.parse(source, { luaVersion: '5.1' })
    const local = root.body.find((n) => n.type === 'LocalStatement' && n.variables[0]?.name === 'stops')
    if (local?.type !== 'LocalStatement' || local.init[0]?.type !== 'TableConstructorExpression') return
    const bars: string[] = []
    for (const stop of local.init[0].fields) {
      if (stop.type !== 'TableValue' || stop.value.type !== 'TableConstructorExpression') return
      const field = stop.value.fields.find((f) => f.type === 'TableKeyString' && f.key.name === 'bars')
      if (field?.value.type !== 'TableConstructorExpression') return
      for (const line of field.value.fields) {
        if (line.type !== 'TableValue' || line.value.type !== 'StringLiteral') return
        const value = line.value.raw.slice(1, -1)
        if (!/^[.1234DFJKABCW]{8}$/.test(value)) return
        bars.push(value)
      }
    }
    return bars.length ? bars : undefined
  } catch {
    return
  }
}
export function compareTiming(doc: Music, bars: string[], voice: number) {
  const track = musicTracks(doc)[voice]
  const beats = new Set(
    track && trackOn(track) ? track.notes.filter((n) => n.velocity !== 0).map((n) => n.startBeat * 4) : [],
  )
  return Array.from({ length: Math.max(bars.length, doc.bars ?? 1) }, (_, i) => {
    const steps = Array.from({ length: 16 }, (_, j) => {
      const mark = j % 2 === 0 ? bars[i]?.[j / 2] : undefined
      const target = !!mark && mark !== '.',
        note = beats.has(i * 16 + j)
      return { mark: target ? mark : '', note, off: target !== note }
    })
    return { steps, off: steps.filter((s) => s.off).length }
  })
}
export function withClicks(pcm: PCM, steps: number[]) {
  const samples = pcm.samples.slice()
  for (const step of steps) {
    const start = Math.round((step * samples.length) / 16)
    for (let i = 0; i < pcm.sampleRateHz * 0.045 && start + i < samples.length; i++) {
      const t = i / pcm.sampleRateHz
      const value = samples[start + i] + 13000 * Math.sin(Math.PI * 2 * 1650 * t) * Math.exp(-100 * t)
      samples[start + i] = Math.max(-32768, Math.min(32767, value))
    }
  }
  return { ...pcm, samples }
}
