import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { orderedNotes, type Music, type Note } from '../project/effects.ts'
import './effect-interactions.css'

const stepsPerBeat = 4
const stepCount = 16
const semitones = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B']

type Endpoint = 'loopStartBeat' | 'loopEndBeat'
type Cell = { midi: number; step: number }
type Handle = { note: Note } | { endpoint: Endpoint }
type Draft = { handle: Handle; step: number }
type Drag = { pointer: number; target: HTMLElement; cancel: () => void; move: (x: number) => Draft }

export type MusicGridView = { octave?: number; cell?: Cell; scrollLeft?: number }

function noteName(midi: number) {
  return semitones[midi % 12] + (Math.floor(midi / 12) - 1)
}

function noteEnd(note: Note) {
  return (note.startBeat + note.lengthBeats) * stepsPerBeat
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

function keyboardStep(key: string, value: number, min: number, max: number) {
  if (key === 'ArrowLeft' || key === 'ArrowDown') return value - 1
  if (key === 'ArrowRight' || key === 'ArrowUp') return value + 1
  if (key === 'Home') return min
  if (key === 'End') return max
}

export function MusicGrid({
  doc,
  commit,
  gesture,
  view,
}: {
  doc: Music
  commit: (next: Music) => void
  gesture: { current: (() => void) | undefined }
  view?: MusicGridView
}) {
  const [octave, setOctave] = useState(view?.octave ?? 4)
  const [cell, setCell] = useState(view?.cell ?? { midi: 60, step: 0 })
  const [draft, setDraft] = useState<Draft>()
  const drag = useRef<Drag>(undefined)
  const grid = useRef<HTMLDivElement>(null)
  const scroll = useRef<HTMLDivElement>(null)
  const help = useId()
  const lowest = (octave + 1) * 12
  const highest = Math.min(127, lowest + 11)
  const pitches = Array.from({ length: highest - lowest + 1 }, (_, i) => highest - i)
  const loopStart = doc.loopStartBeat * stepsPerBeat
  const loopEnd = doc.loopEndBeat * stepsPerBeat

  useLayoutEffect(() => {
    if (scroll.current && view?.scrollLeft) scroll.current.scrollLeft = view.scrollLeft
  }, [view])

  useLayoutEffect(() => {
    const keydown = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape' && !e.isComposing && drag.current) {
        e.preventDefault()
        drag.current.cancel()
      }
    }
    const blur = () => drag.current?.cancel()
    window.addEventListener('keydown', keydown)
    window.addEventListener('blur', blur)
    return () => {
      window.removeEventListener('keydown', keydown)
      window.removeEventListener('blur', blur)
      drag.current?.cancel()
    }
  }, [doc, gesture])

  function lastNoteStep(note: Note) {
    return doc.notes.reduce((last, other) => {
      if (other.midiNote !== note.midiNote || other.startBeat <= note.startBeat) return last
      return Math.min(last, other.startBeat * stepsPerBeat)
    }, stepCount)
  }

  function limits(handle: Handle) {
    if ('note' in handle) {
      return {
        initial: noteEnd(handle.note),
        min: handle.note.startBeat * stepsPerBeat + 1,
        max: lastNoteStep(handle.note),
      }
    }
    return handle.endpoint === 'loopStartBeat'
      ? { initial: loopStart, min: 0, max: loopEnd - 1 }
      : { initial: loopEnd, min: loopStart + 1, max: stepCount }
  }

  function apply({ handle, step }: Draft) {
    if (gesture.current || step === limits(handle).initial) return
    if ('note' in handle) {
      const notes = doc.notes.map((note) =>
        note === handle.note ? { ...note, lengthBeats: step / stepsPerBeat - note.startBeat } : note,
      )
      commit({ ...doc, notes })
    } else {
      commit({ ...doc, [handle.endpoint]: step / stepsPerBeat })
    }
  }

  function startDrag(e: PointerEvent<HTMLButtonElement>, handle: Handle) {
    if (e.button !== 0 || gesture.current) return
    const target = e.currentTarget
    const track = target.closest('.musicGridSteps, .musicLoop')
    const width = track?.getBoundingClientRect().width ?? 0
    if (!width) return
    const pointer = e.pointerId
    const origin = e.clientX
    const { initial, min, max } = limits(handle)
    const move = (x: number) => {
      const proposed = clamp(initial + Math.round(((x - origin) * stepCount) / width), 0, stepCount)
      const step =
        'note' in handle ? clamp(proposed, min, max) : proposed < min || proposed > max ? initial : proposed
      return { handle, step }
    }
    const cancel = () => {
      drag.current = undefined
      if (gesture.current === cancel) gesture.current = undefined
      if (target.hasPointerCapture(pointer)) target.releasePointerCapture(pointer)
      setDraft(undefined)
    }
    target.focus({ preventScroll: true })
    target.setPointerCapture(pointer)
    drag.current = { pointer, target, cancel, move }
    gesture.current = cancel
    setDraft(move(origin))
  }

  function ownsDrag(e: PointerEvent<HTMLButtonElement>) {
    const active = drag.current
    if (active?.target === e.currentTarget && active.pointer === e.pointerId) return active
  }

  function handleEvents(handle: Handle) {
    return {
      onPointerDown: (e: PointerEvent<HTMLButtonElement>) => startDrag(e, handle),
      onPointerMove: (e: PointerEvent<HTMLButtonElement>) => {
        const active = ownsDrag(e)
        if (active) setDraft(active.move(e.clientX))
      },
      onPointerUp: (e: PointerEvent<HTMLButtonElement>) => {
        const active = ownsDrag(e)
        if (!active) return
        const next = active.move(e.clientX)
        active.cancel()
        apply(next)
      },
      onPointerCancel: (e: PointerEvent<HTMLButtonElement>) => ownsDrag(e)?.cancel(),
      onLostPointerCapture: (e: PointerEvent<HTMLButtonElement>) => ownsDrag(e)?.cancel(),
      onKeyDown: (e: KeyboardEvent<HTMLButtonElement>) => {
        if (e.nativeEvent.isComposing) return
        const { initial, min, max } = limits(handle)
        const next = keyboardStep(e.key, initial, min, max)
        if (next === undefined) return
        e.preventDefault()
        if (next >= min && next <= max) apply({ handle, step: next })
      },
    }
  }

  function toggle(midi: number, step: number, note?: Note) {
    if (gesture.current) return
    const startBeat = step / stepsPerBeat
    if (note && note.startBeat !== startBeat) return
    const notes = note
      ? doc.notes.filter((other) => other !== note)
      : orderedNotes([...doc.notes, { midiNote: midi, startBeat, lengthBeats: 1 / stepsPerBeat }])
    commit({ ...doc, notes })
  }

  function selectCell(next: Cell) {
    if (view) view.cell = next
    setCell(next)
  }

  function cellKey(e: KeyboardEvent<HTMLButtonElement>, midi: number, step: number, note?: Note) {
    if (e.nativeEvent.isComposing || e.altKey || e.ctrlKey || e.metaKey) return
    if (e.shiftKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault()
      if (note) {
        const handle = { note }
        const { initial, min, max } = limits(handle)
        apply({ handle, step: clamp(initial + (e.key === 'ArrowRight' ? 1 : -1), min, max) })
      }
      return
    }
    const newMidi = clamp(midi + (e.key === 'ArrowUp' ? 1 : e.key === 'ArrowDown' ? -1 : 0), lowest, highest)
    const newStep = clamp(
      e.key === 'ArrowUp' || e.key === 'ArrowDown'
        ? step
        : (keyboardStep(e.key, step, 0, stepCount - 1) ?? step),
      0,
      stepCount - 1,
    )
    if (e.key.startsWith('Arrow') || e.key === 'Home' || e.key === 'End') e.preventDefault()
    if (midi !== newMidi || step !== newStep) {
      grid.current
        ?.querySelector<HTMLButtonElement>(`[data-midi="${newMidi}"][data-step="${newStep}"]`)
        ?.focus()
    }
  }

  const start =
    draft && 'endpoint' in draft.handle && draft.handle.endpoint === 'loopStartBeat' ? draft.step : loopStart
  const end =
    draft && 'endpoint' in draft.handle && draft.handle.endpoint === 'loopEndBeat' ? draft.step : loopEnd
  const position = (step: number) => `${(step / stepCount) * 100}%`
  return (
    <div className="musicEditor">
      <div className="artRow">
        <label>
          옥타브
          <select
            aria-label="옥타브"
            value={octave}
            onChange={(e) => {
              if (gesture.current) return
              const next = Number(e.currentTarget.value)
              if (view) view.octave = next
              setOctave(next)
              selectCell({ ...cell, midi: Math.min(127, (next + 1) * 12 + (cell.midi % 12)) })
            }}
          >
            {Array.from({ length: 11 }, (_, i) => (
              <option key={i} value={i - 1}>
                {i - 1} · MIDI {i * 12}–{Math.min(127, i * 12 + 11)}
              </option>
            ))}
          </select>
        </label>
        <small id={help}>방향키로 이동 · Enter/Space로 추가·삭제 · Shift + ←/→로 길이 조절</small>
      </div>
      <div
        className="musicScroll"
        ref={scroll}
        onScroll={(e) => {
          if (view) view.scrollLeft = e.currentTarget.scrollLeft
        }}
      >
        <div className="musicBar">
          <div className="musicHeading">
            <span>반복</span>
            <div className="musicRuler">
              {[0, 1, 2, 3, 4].map((beat) => (
                <span key={beat} style={{ left: position(beat * stepsPerBeat) }}>
                  {beat}
                </span>
              ))}
            </div>
          </div>
          <div className="musicHeading">
            <small>
              {start / stepsPerBeat}–{end / stepsPerBeat}박
            </small>
            <div className="musicLoop">
              <div
                className="musicLoopRange"
                style={{ left: position(start), right: position(stepCount - end) }}
              />
              {(['loopStartBeat', 'loopEndBeat'] as const).map((endpoint) => {
                const handle = { endpoint }
                const { min, max } = limits(handle)
                const step = endpoint === 'loopStartBeat' ? start : end
                return (
                  <button
                    key={endpoint}
                    type="button"
                    className="musicLoopHandle"
                    aria-label={endpoint === 'loopStartBeat' ? '반복 시작 손잡이' : '반복 끝 손잡이'}
                    role="slider"
                    aria-valuemin={min / stepsPerBeat}
                    aria-valuemax={max / stepsPerBeat}
                    aria-valuenow={step / stepsPerBeat}
                    aria-valuetext={`${step / stepsPerBeat}박`}
                    style={{ left: position(step) }}
                    {...handleEvents(handle)}
                  />
                )
              })}
            </div>
          </div>
          <div ref={grid} role="grid" aria-label="음표 격자" aria-describedby={help}>
            {pitches.map((midi) => {
              const notes = doc.notes.filter((note) => note.midiNote === midi)
              const shownEnd = (note: Note) =>
                draft && 'note' in draft.handle && draft.handle.note === note ? draft.step : noteEnd(note)
              const name = noteName(midi)
              return (
                <div role="row" className="musicGridRow" key={midi} data-sharp={name.includes('♯')}>
                  <div role="rowheader" className="musicPitch">
                    <b>{name}</b>
                    <span>{midi}</span>
                  </div>
                  <div role="presentation" className="musicGridSteps">
                    {Array.from({ length: stepCount }, (_, step) => {
                      const beat = step / stepsPerBeat
                      const note = notes.find((n) => n.startBeat <= beat && shownEnd(n) > step)
                      const onset = note?.startBeat === beat
                      const detail = note
                        ? ` · ${note.startBeat}박 음표, 길이 ${shownEnd(note) / stepsPerBeat - note.startBeat}박`
                        : ''
                      return (
                        <div
                          key={step}
                          role="gridcell"
                          className="musicStep"
                          data-beat={step % stepsPerBeat === 0}
                        >
                          <button
                            type="button"
                            data-midi={midi}
                            data-step={step}
                            tabIndex={cell.midi === midi && cell.step === step ? 0 : -1}
                            aria-label={`${name} (MIDI ${midi}), ${beat}박${detail}`}
                            aria-pressed={onset}
                            onFocus={() => selectCell({ midi, step })}
                            onClick={() => {
                              selectCell({ midi, step })
                              toggle(midi, step, note)
                            }}
                            onKeyDown={(e) => cellKey(e, midi, step, note)}
                          />
                        </div>
                      )
                    })}
                    {notes.map((note) => {
                      const finish = shownEnd(note)
                      return (
                        <div
                          className="musicNote"
                          key={note.startBeat}
                          style={{
                            left: position(note.startBeat * stepsPerBeat),
                            right: position(stepCount - finish),
                          }}
                        >
                          <button
                            type="button"
                            className="musicNoteHandle"
                            tabIndex={-1}
                            role="slider"
                            aria-label={`${name}, ${note.startBeat}박 음표 길이`}
                            aria-valuemin={0.25}
                            aria-valuemax={lastNoteStep(note) / stepsPerBeat - note.startBeat}
                            aria-valuenow={finish / stepsPerBeat - note.startBeat}
                            aria-valuetext={`${finish / stepsPerBeat - note.startBeat}박`}
                            {...handleEvents({ note })}
                          />
                        </div>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
