import type { Music } from './effects.ts'
import { arrange, maxBars, musicTracks, isKit } from './music.ts'

// Zero-based bars. The end is exclusive, as with audio loop points.
export type Section = { start: number; end: number; name: string }
type Span = Pick<Section, 'start' | 'end'>
type Change =
  | { kind: 'duplicate'; times: number }
  | { kind: 'blank'; count: number }
  | { kind: 'remove' }
  | { kind: 'move'; to: number }
export const introPath = (path: string) => path.slice(0, -4) + '-intro' + path.slice(-4)

export function validSections(sections: Section[], bars: number) {
  return (
    Array.isArray(sections) &&
    sections.length > 0 &&
    sections.length <= bars &&
    sections.every(
      (s, i) =>
        s &&
        Number.isInteger(s.start) &&
        Number.isInteger(s.end) &&
        s.start >= (i ? sections[i - 1].end : 0) &&
        s.end > s.start &&
        s.end <= bars &&
        typeof s.name === 'string' &&
        s.name.trim().length > 0 &&
        s.name.length <= 32,
    )
  )
}
function withSections(song: Music, sections: Section[]) {
  const result = { ...song }
  if (sections.length) result.sections = sections
  else delete result.sections
  return result
}
export function labelRange(song: Music, { start, end }: Span, label: string) {
  const name = label.trim()
  if (start < 0 || end > (song.bars ?? 1) || start >= end || name.length > 32) return song
  const sections = (song.sections ?? []).flatMap((s) => {
    if (s.end <= start || s.start >= end) return [s]
    return [
      ...(s.start < start ? [{ ...s, end: start }] : []),
      ...(end < s.end ? [{ ...s, start: end }] : []),
    ]
  })
  if (name) sections.push({ start, end, name })
  return withSections(
    song,
    sections.sort((a, b) => a.start - b.start),
  )
}

// Build a single timeline permutation for notes and section labels on every track.
// Moving keeps loop positions fixed. Insertions and deletions shift the loop edges.
export function changeRange(song: Music, { start, end }: Span, action: Change): Music {
  const count = song.bars ?? 1
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end > count || start >= end)
    return song
  const size = end - start
  const order = Array.from({ length: count }, (_, i) => i)
  let delta = 0
  switch (action.kind) {
    case 'move': {
      if (!Number.isInteger(action.to) || action.to < 0 || action.to > count - size || action.to === start)
        return song
      const cut = order.splice(start, size)
      order.splice(action.to, 0, ...cut)
      break
    }
    case 'remove':
      if (count === size) return song
      order.splice(start, size)
      delta = -size
      break
    case 'blank':
    case 'duplicate': {
      if (action.kind === 'duplicate' && !Number.isInteger(action.times)) return song
      delta = action.kind === 'blank' ? action.count : size * action.times
      if (!Number.isInteger(delta) || delta <= 0 || count + delta > maxBars) return song
      order.splice(
        end,
        0,
        ...Array.from({ length: delta }, (_, i) => (action.kind === 'blank' ? -1 : start + (i % size))),
      )
      break
    }
  }
  const tracks = musicTracks(song).map((t) => {
    const byBar = Array.from({ length: count }, () => [] as Music['notes'])
    for (const n of t.notes) byBar[Math.floor(n.startBeat / 4)].push(n)
    return {
      ...t,
      notes: order.flatMap((old, i) =>
        old < 0 ? [] : byBar[old].map((n) => ({ ...n, startBeat: n.startBeat + (i - old) * 4 })),
      ),
    }
  })
  const sections: Section[] = []
  let previous: Section | undefined
  order.forEach((old, i) => {
    const label = song.sections?.find((s) => s.start <= old && old < s.end)
    if (label) {
      if (previous === label && order[i - 1] + 1 === old) sections[sections.length - 1].end = i + 1
      else sections.push({ name: label.name, start: i, end: i + 1 })
    }
    previous = label
  })
  const edge = end * 4
  const adjust = (value: number, left: boolean) =>
    delta < 0
      ? value >= edge
        ? value + delta * 4
        : Math.min(value, start * 4)
      : value > edge || (value === edge && (left || end === count))
        ? value + delta * 4
        : value
  const from = adjust(song.loopStartBeat, true),
    to = adjust(song.loopEndBeat, false)
  const result = withSections(
    {
      ...arrange(song, tracks),
      bars: order.length,
      loopStartBeat: from < to ? from : 0,
      loopEndBeat: from < to ? to : order.length * 4,
    },
    sections,
  )
  if (!result.loopStartBeat) delete result.introOnce
  return result
}

export function copyRange(song: Music, { start, end }: Span) {
  return {
    size: end - start,
    tracks: musicTracks(song).map((t) => ({
      instrument: t.instrument,
      notes: t.notes
        .filter((n) => n.startBeat >= start * 4 && n.startBeat < end * 4)
        .map((n) => ({ ...n, startBeat: n.startBeat - start * 4 })),
    })),
    sections: (song.sections ?? [])
      .filter((s) => s.start < end && s.end > start)
      .map((s) => ({ name: s.name, start: Math.max(s.start - start, 0), end: Math.min(s.end, end) - start })),
  }
}
export type BarClip = ReturnType<typeof copyRange>
export function canInsert(song: Music, clip: BarClip) {
  const tracks = musicTracks(song)
  return (
    clip.size + (song.bars ?? 1) <= maxBars &&
    tracks.length === clip.tracks.length &&
    tracks.every((t, i) => isKit(t.instrument) === isKit(clip.tracks[i].instrument))
  )
}
export function insertRange(song: Music, range: Span, clip: BarClip) {
  if (!canInsert(song, clip)) return song
  const next = changeRange(song, range, { kind: 'blank', count: clip.size })
  if (next === song) return song
  const tracks = musicTracks(next).map((t, i) => ({
    ...t,
    notes: [
      ...t.notes,
      ...clip.tracks[i].notes.map((n) => ({ ...n, startBeat: n.startBeat + range.end * 4 })),
    ].sort((a, b) => a.startBeat - b.startBeat),
  }))
  return withSections(
    arrange(next, tracks),
    [
      ...(next.sections ?? []),
      ...clip.sections.map((s) => ({ ...s, start: s.start + range.end, end: s.end + range.end })),
    ].sort((a, b) => a.start - b.start),
  )
}
