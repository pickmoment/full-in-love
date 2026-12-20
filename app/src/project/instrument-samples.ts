import { isSampled, musicTracks, sampledNames, trackOn, type Sampled } from './music.ts'
import type { Music } from './effects.ts'

type Anchor = { root: number; loop: number; wave: Float32Array }
export type Bank = Partial<Record<Sampled, Anchor[]>>

// See scripts/pack-instruments.py. Mono PCM16 LE at 22,050 Hz, loop 0 means one-shot.
function unpack(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const anchors: Anchor[] = []
  let offset = 0
  while (offset < bytes.length) {
    const root = view.getUint8(offset)
    const size = view.getUint16(offset + 1, true)
    const loop = view.getUint16(offset + 3, true)
    offset += 5
    if (root > 127 || size < 2 || loop >= size || offset + 2 * size > bytes.length)
      throw Error('악기 음원 데이터 오류')
    const wave = new Float32Array(size)
    for (let i = 0; i < size; i++, offset += 2) wave[i] = view.getInt16(offset, true) / 32768
    anchors.push({ root, loop, wave })
  }
  if (!anchors.length) throw Error('비어 있는 악기 음원')
  return anchors
}
const cache = new Map<Sampled, Promise<Anchor[]>>()
export async function loadBank(song: Music) {
  const bank: Bank = {}
  await Promise.all(
    musicTracks(song).map(async (track) => {
      const id = track.instrument
      if (!trackOn(track) || !track.notes.length || !isSampled(id)) return
      if (!cache.has(id)) {
        cache.set(
          id,
          fetch('./instruments/' + id + '.bin')
            .then(async (r) => {
              if (!r.ok) throw Error(r.statusText)
              return unpack(new Uint8Array(await r.arrayBuffer()))
            })
            .catch(() => {
              cache.delete(id)
              throw Error(sampledNames[id] + ' 음원을 불러오지 못했습니다. 다시 시도하세요.')
            }),
        )
      }
      bank[id] = await cache.get(id)
    }),
  )
  return bank
}

const local: Bank = {}
export function anchorsFor(id: Sampled, bank: Bank) {
  // Synchronous Node builds read the same files as the browser's worker.
  if (import.meta.env?.SSR !== false) {
    const fs = process.getBuiltinModule('node:fs')
    const dir = new URL(/* @vite-ignore */ '../../public/instruments/', import.meta.url)
    return (local[id] ??= unpack(fs.readFileSync(new URL(id + '.bin', dir))))
  }
  const anchors = bank[id]
  if (!anchors) throw Error(sampledNames[id] + ' 음원이 없습니다.')
  return anchors
}

export function mixSample(
  mix: Float64Array | Float32Array,
  anchors: Anchor[],
  midi: number,
  hz: number[],
  rate: number,
  from: number,
  count: number,
  gain: number,
  kit: boolean,
  wrap = 0,
) {
  const { root, loop, wave } = anchors.reduce((a, b) =>
    Math.abs(b.root - midi) < Math.abs(a.root - midi) ? b : a,
  )
  const speed = ((22050 / rate) * hz[midi]) / hz[root]
  const release = Math.round(rate * (kit ? 0.08 : loop ? 0.12 : 0.19))
  const attack = Math.max(1, Math.round(rate * (kit ? 0.0004 : 0.002)))
  // A struck drum rings independently of its grid cell. Melodic notes release at note-off.
  const hold = kit ? Math.max(count, Math.round(rate * (midi === 39 ? 0.35 : 0.17))) : count
  // Keep intro releases out of the loop and avoid folding a truncated sustain over itself.
  const limit =
    from < wrap
      ? Math.min(mix.length - from, Math.max(wrap - from, count))
      : count > mix.length - from
        ? mix.length - from
        : hold + release
  const duration = Math.min(limit, hold + release, loop ? Infinity : Math.floor(wave.length / speed))
  let pos = 0
  for (let i = 0; i < duration; i++, pos += speed) {
    if (pos >= wave.length) pos = loop + ((pos - loop) % (wave.length - loop))
    const index = Math.floor(pos)
    const next = index + 1 < wave.length ? index + 1 : loop
    const v = wave[index] + (wave[next] - wave[index]) * (pos - index)
    const fade = i <= hold ? 1 : (1 - (i - hold) / release) ** 2
    // Fold the release into the start of the next repetition, preserving the exact beat count.
    const frame = from + i
    mix[frame < mix.length ? frame : wrap + ((frame - mix.length) % (mix.length - wrap))] +=
      v * gain * 1.75 * Math.min(1, i / attack) * fade
  }
}
