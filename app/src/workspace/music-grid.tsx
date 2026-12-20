import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { orderedNotes, type Music, type Note } from '../project/effects.ts'
import { beatsIn, drums, isKit, isBass } from '../project/music.ts'
import './effect-interactions.css'

const stepsPerBeat = 4
const stepCount = 16
const semitones = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B']

type Endpoint = 'loopStartBeat' | 'loopEndBeat'
type Cell = { midi: number; step: number }
type Handle = { note: Note } | { endpoint: Endpoint }
type Draft = { handle: Handle; step: number }
type Drag = { pointer: number; target: HTMLElement; cancel: () => void; move: (x: number) => Draft }

export type MusicGridView = {
  zoom?: number
  track?: number
  bar?: number
  length?: number
  preview?: boolean
  octave?: number
  cell?: Cell
  scrollLeft?: number
}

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

function bestOctave(notes: Note[]) {
  const counts = Array<number>(11).fill(0)
  for (const n of notes) counts[Math.floor(n.midiNote / 12)]++
  const most = Math.max(...counts)
  return counts[5] === most ? 4 : counts.indexOf(most) - 1
}

export function MusicGrid({
  highlight,
  doc,
  commit,
  gesture,
  view,
  audition,
  bar,
}: {
  highlight: number[]
  doc: Music
  commit: (next: Music) => void
  gesture: { current: (() => void) | undefined }
  view: MusicGridView
  bar: number
  audition: (midi: number, afterEdit?: boolean, velocity?: number) => void
}) {
  const kit = isKit(doc.instrument)
  const [octave, setOctave] = useState(
    () => view.octave ?? (!doc.notes.length && isBass(doc.instrument) ? 2 : bestOctave(doc.notes)),
  )
  const [length, setLength] = useState(view.length ?? 0.25)
  const [preview, setPreview] = useState(view.preview ?? true)
  const [editing, setEditing] = useState(false)
  const [origin, setOrigin] = useState<Cell>()
  const selected =
    editing && origin
      ? doc.notes.find((n) => n.midiNote === origin.midi && n.startBeat * stepsPerBeat === origin.step)
      : undefined
  const [notice, setNotice] = useState('')
  const base = (octave + 1) * 12
  const nearby = doc.notes.map((n) => n.midiNote).filter((m) => m >= base - 5 && m <= base + 16)
  const lowest = kit ? 36 : Math.min(base, ...nearby)
  const highest = kit ? 35 + drums.length : Math.min(127, Math.max(base + 11, ...nearby))
  const hiddenCount = doc.notes.filter((n) => n.midiNote < lowest || n.midiNote > highest).length
  const [cell, setCell] = useState(view.cell ?? { midi: lowest, step: 0 })
  const focusMidi = clamp(cell.midi, lowest, highest)
  const loopSteps = beatsIn(doc) * stepsPerBeat
  const [draft, setDraft] = useState<Draft>()
  const drag = useRef<Drag>(undefined)
  const grid = useRef<HTMLDivElement>(null)
  const scroll = useRef<HTMLDivElement>(null)
  const help = useId()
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
      : { initial: loopEnd, min: loopStart + 1, max: loopSteps }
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
      const steps = 'note' in handle ? stepCount : loopSteps
      const proposed = clamp(initial + Math.round(((x - origin) * steps) / width), 0, steps)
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

  function changeSelected(change: Partial<Note>) {
    if (!selected || gesture.current) return
    const next = { ...selected, ...change }
    if (
      next.startBeat + next.lengthBeats > 4 ||
      doc.notes.some(
        (n) =>
          n !== selected &&
          n.midiNote === next.midiNote &&
          n.startBeat < next.startBeat + next.lengthBeats &&
          n.startBeat + n.lengthBeats > next.startBeat,
      )
    ) {
      setNotice('음표가 겹치거나 마디를 벗어나요. 길이를 줄이거나 다른 칸을 골라 주세요.')
      return
    }
    setNotice('')
    setOrigin({ midi: next.midiNote, step: next.startBeat * stepsPerBeat })
    commit({ ...doc, notes: orderedNotes(doc.notes.map((n) => (n === selected ? next : n))) })
    if (preview) audition(next.midiNote, true, next.velocity)
  }

  function toggle(midi: number, step: number, note?: Note) {
    if (gesture.current) return
    const startBeat = step / stepsPerBeat
    if (editing) {
      setNotice('')
      if (note) {
        setOrigin({ midi, step: note.startBeat * stepsPerBeat })
        if (preview) audition(midi, false, note.velocity)
      } else if (selected) changeSelected({ midiNote: midi, startBeat })
      return
    }
    if (note && note.startBeat !== startBeat) return
    const added = { midiNote: midi, startBeat, lengthBeats: length }
    added.lengthBeats = Math.min(length, lastNoteStep(added) / stepsPerBeat - startBeat)
    const notes = note ? doc.notes.filter((other) => other !== note) : orderedNotes([...doc.notes, added])
    commit({ ...doc, notes })
    if (!note && preview) audition(midi, true)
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
  const loopPosition = (step: number) => String((step / loopSteps) * 100) + '%'
  const position = (step: number) => `${(step / stepCount) * 100}%`
  return (
    <div className="musicEditor">
      <div className="artRow">
        {!kit && (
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
                  {i - 1} · MIDI {i * 12}–{Math.min(127, i * 12 + 11)}{' '}
                  {doc.notes.some((n) => Math.floor(n.midiNote / 12) === i) ? '●' : ''}
                </option>
              ))}
            </select>
          </label>
        )}
        {hiddenCount > 0 && <small>다른 옥타브에 {hiddenCount}음 · ● 표시 확인</small>}
        <button
          type="button"
          aria-pressed={editing}
          onClick={() => {
            setEditing(!editing)
            setOrigin(undefined)
            setNotice('')
          }}
        >
          이동·강약
        </button>
        {editing ? (
          <label>
            선택한 음 세기
            <select
              aria-label="선택한 음 세기"
              disabled={!selected}
              value={selected?.velocity ?? 100}
              onChange={(e) => changeSelected({ velocity: Number(e.target.value) })}
            >
              {[...new Set([35, 65, 85, 100, 115, 130, 150, selected?.velocity ?? 100])]
                .sort((a, b) => a - b)
                .map((n) => (
                  <option key={n} value={n}>
                    {n}%
                  </option>
                ))}
            </select>
          </label>
        ) : (
          <label>
            새 음표 길이
            <select
              aria-label="새 음표 길이"
              value={length}
              onChange={(e) => {
                view.length = Number(e.target.value)
                setLength(view.length)
              }}
            >
              {[0.25, 0.5, 1, 2, 4].map((n) => (
                <option key={n} value={n}>
                  {n}박
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          <input
            type="checkbox"
            checked={preview}
            onChange={(e) => {
              view.preview = e.target.checked
              setPreview(view.preview)
            }}
          />
          입력할 때 듣기
        </label>
      </div>
      {editing ? (
        <p id={help}>
          옮길 음표를 고른 뒤 새 위치의 빈칸을 누르세요. 세기를 바꾸면 그 음만 작거나 크게 울려요. 입력하려면
          이동·강약을 끄세요.
          {notice && (
            <span role="alert" className="warning">
              {' '}
              {notice}
            </span>
          )}
        </p>
      ) : (
        <p id={help}>
          왼쪽 {kit ? '악기로' : '건반으로'} 소리를 들어보세요. 빈칸을 눌러 추가하고 첫 칸을 다시 눌러 지워요.
          오른쪽 끝을 끌면 길이가 바뀌어요.
          <br />
          <small>방향키로 이동 · Enter/Space로 추가·삭제 · Shift + ←/→로 길이 조절</small>
        </p>
      )}
      <div
        className="musicScroll"
        tabIndex={-1}
        ref={scroll}
        onScroll={(e) => {
          if (view) view.scrollLeft = e.currentTarget.scrollLeft
        }}
      >
        <div className="musicBar">
          <div className="musicHeading">
            <b>{bar + 1}마디</b>
            <div className="beatGuide">
              {[1, 2, 3, 4].map((i) => (
                <span key={i}>{i}박</span>
              ))}
            </div>
          </div>
          <div ref={grid} role="grid" aria-label="음표 격자" aria-describedby={help}>
            {pitches.map((midi) => {
              const notes = doc.notes.filter((note) => note.midiNote === midi)
              const shownEnd = (note: Note) =>
                draft && 'note' in draft.handle && draft.handle.note === note ? draft.step : noteEnd(note)
              const name = kit ? drums[midi - 36] : noteName(midi)
              return (
                <div role="row" className="musicGridRow" key={midi} data-sharp={name.includes('♯')}>
                  <div role="rowheader" className="musicPitch" data-highlight={highlight.includes(midi % 12)}>
                    <button type="button" aria-label={name + ' 듣기'} onClick={() => audition(midi)}>
                      <b>{name}</b>
                      {!kit && (
                        <span>
                          {['도', '', '레', '', '미', '파', '', '솔', '', '라', '', '시'][midi % 12]}
                        </span>
                      )}
                    </button>
                  </div>
                  <div role="presentation" className="musicGridSteps">
                    {Array.from({ length: stepCount }, (_, step) => {
                      const beat = step / stepsPerBeat
                      const note = notes.find((n) => n.startBeat <= beat && shownEnd(n) > step)
                      const onset = note?.startBeat === beat
                      const detail = note
                        ? ` · ${note.startBeat}박 음표, 길이 ${shownEnd(note) / stepsPerBeat - note.startBeat}박, 세기 ${note.velocity ?? 100}%`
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
                            tabIndex={focusMidi === midi && cell.step === step ? 0 : -1}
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
                          data-selected={selected === note}
                          title={'세기 ' + (note.velocity ?? 100) + '%'}
                          key={note.startBeat}
                          style={{
                            opacity: selected === note ? 1 : Math.min(1, 0.28 + (note.velocity ?? 100) / 160),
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
                            aria-valuetext={`${finish / stepsPerBeat - note.startBeat}박, 세기 ${note.velocity ?? 100}%`}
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
          <p className="loopCaption">
            곡 반복 범위 · 색 띠는 편집 중인 {bar + 1}마디, 양쪽 손잡이는 전체 곡의 반복 구간이에요.
          </p>
          <div className="musicHeading">
            <span>곡 전체 · 박</span>
            <div className="musicRuler">
              <div
                aria-hidden="true"
                className="barWindow"
                style={{ left: loopPosition(bar * 16), width: loopPosition(16) }}
              />
              {(loopSteps === 16
                ? [0, 1, 2, 3, 4]
                : Array.from({ length: loopSteps / 16 + 1 }, (_, i) => i * 4).filter(
                    (b) =>
                      b === beatsIn(doc) ||
                      (b % (Math.ceil(beatsIn(doc) / 48) * 4) === 0 &&
                        beatsIn(doc) - b >= Math.ceil(beatsIn(doc) / 48) * 2),
                  )
              ).map((beat) => (
                <span key={beat} style={{ left: loopPosition(beat * stepsPerBeat) }}>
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
                style={{ left: loopPosition(start), right: loopPosition(loopSteps - end) }}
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
                    style={{ left: loopPosition(step) }}
                    {...handleEvents(handle)}
                  />
                )
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
