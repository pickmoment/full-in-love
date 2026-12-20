import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { Play, Volume2, VolumeX } from 'lucide-react'
import { audible, maxVoices, type SfxVoice } from '../project/effects.ts'
import { waveNames } from '../project/sound-lessons.ts'
import { NumberField } from './number.tsx'
import { WaveCanvas } from './wave-canvas.tsx'

export type SoundView = {
  gesture: { current: (() => void) | undefined }
  voiceSamples?: Int16Array[]
}
type Handle = 'start' | 'move' | 'end'
type Draft = { index: number; voice: SfxVoice }
type Drag = {
  pointer: number
  target: HTMLButtonElement
  cancel: () => void
  move: (x: number) => Draft
}
const ms = (value: number) => Number(value.toFixed(3))
const lengthOf = (v: SfxVoice) => ms(v.durationSec * 1000)
const endOf = (v: SfxVoice) => (v.delayMs ?? 0) + lengthOf(v)
const label = { start: '왼쪽 끝', move: '시작 지연', end: '길이' }
function limits(v: SfxVoice, handle: Handle) {
  const start = v.delayMs ?? 0
  const end = endOf(v)
  if (handle === 'start') return { value: start, min: Math.max(0, end - 2000), max: Math.min(2000, end - 20) }
  if (handle === 'end') return { value: lengthOf(v), min: 20, max: 2000 }
  return { value: start, min: 0, max: 2000 }
}
function adjust(v: SfxVoice, handle: Handle, next: number): SfxVoice {
  const { min, max, value } = limits(v, handle)
  const n = Math.max(min, Math.min(max, next))
  if (n === value) return v
  if (handle === 'move') return { ...v, delayMs: n }
  if (handle === 'end') return { ...v, durationSec: n / 1000 }
  return { ...v, delayMs: n, durationSec: ms(endOf(v) - n) / 1000 }
}

export function SoundTimeline({
  voices,
  selected,
  select,
  change,
  solo,
  play,
  gesture,
  voiceSamples,
}: SoundView & {
  voices: SfxVoice[]
  selected: number
  select: (i: number) => void
  change: (i: number, v: SfxVoice) => void
  solo: (v: SfxVoice) => void
  play: () => void
}) {
  const [display, setDisplay] = useState('all')
  const [draft, setDraft] = useState<Draft>()
  const drag = useRef<Drag>(undefined)
  const shown = voices.map((v, i) => (draft?.index === i ? draft.voice : v))
  const total = Math.max(...shown.map(endOf))
  const savedTotal = Math.max(...voices.map(endOf))
  // Reserve room to lengthen the last sound. Keep the time scale fixed during a drag.
  const span =
    [100, 200, 300, 400, 500, 600, 800, 1000, 1500, 2000, 3000, 4000].find((n) => n >= savedTotal * 1.1) ??
    4000
  useLayoutEffect(() => {
    function escape(e: globalThis.KeyboardEvent) {
      if (e.key === 'Escape' && !e.isComposing && drag.current) {
        e.preventDefault()
        drag.current.cancel()
      }
    }
    const blur = () => drag.current?.cancel()
    window.addEventListener('keydown', escape)
    window.addEventListener('blur', blur)
    return () => {
      window.removeEventListener('keydown', escape)
      window.removeEventListener('blur', blur)
      blur()
    }
  }, [voices, gesture])

  function controls(index: number, handle: Handle) {
    const v = voices[index]
    const { min, max, value } = limits(v, handle)
    const now = limits(shown[index], handle).value
    function start(e: PointerEvent<HTMLButtonElement>) {
      if (e.button !== 0 || gesture.current) return
      const target = e.currentTarget
      const track = target.closest('.voiceTrack')!
      const width = track.getBoundingClientRect().width
      if (!width) return
      const pointer = e.pointerId,
        origin = e.clientX
      const move = (x: number) => {
        const delta = Math.round(((x - origin) * span) / width)
        const remaining =
          handle === 'start' ? max : span - (handle === 'move' ? lengthOf(v) : (v.delayMs ?? 0))
        return { index, voice: adjust(v, handle, Math.min(remaining, value + delta)) }
      }
      const cancel = () => {
        drag.current = undefined
        if (gesture.current === cancel) gesture.current = undefined
        if (target.hasPointerCapture(pointer)) target.releasePointerCapture(pointer)
        setDraft(undefined)
      }
      select(index)
      target.focus({ preventScroll: true })
      target.setPointerCapture(pointer)
      gesture.current = cancel
      drag.current = { pointer, target, move, cancel }
    }
    function owns(e: PointerEvent<HTMLButtonElement>) {
      const active = drag.current
      if (active?.pointer === e.pointerId && active.target === e.currentTarget) return active
    }
    return {
      role: 'slider',
      'aria-label': index + 1 + '번 ' + label[handle],
      'aria-valuemin': min,
      'aria-valuemax': max,
      'aria-valuenow': now,
      'aria-valuetext': ms(now) + 'ms',
      title:
        handle === 'move'
          ? '드래그로 이동 · 방향키 1ms · Shift 10ms'
          : '드래그로 길이 조절 · 방향키 1ms · Shift 10ms',
      onPointerDown: start,
      onPointerMove: (e: PointerEvent<HTMLButtonElement>) => {
        const d = owns(e)
        if (d) setDraft(d.move(e.clientX))
      },
      onPointerUp: (e: PointerEvent<HTMLButtonElement>) => {
        const d = owns(e)
        if (!d) return
        const next = d.move(e.clientX)
        d.cancel()
        if (next.voice !== v) change(index, next.voice)
      },
      onLostPointerCapture: (e: PointerEvent<HTMLButtonElement>) => owns(e)?.cancel(),
      onPointerCancel: (e: PointerEvent<HTMLButtonElement>) => owns(e)?.cancel(),
      onKeyDown: (e: KeyboardEvent<HTMLButtonElement>) => {
        if (e.nativeEvent.isComposing || e.metaKey || e.altKey || e.ctrlKey || gesture.current) return
        const step = e.shiftKey ? 10 : 1
        const n = (
          {
            ArrowRight: value + step,
            ArrowUp: value + step,
            ArrowDown: value - step,
            ArrowLeft: value - step,
            Home: min,
            End: max,
          } as Record<string, number>
        )[e.key]
        if (n === undefined) return
        e.preventDefault()
        select(index)
        const next = adjust(v, handle, n)
        if (next !== v) change(index, next)
      },
    }
  }
  return (
    <div className="soundTimeline">
      <div className="artRow">
        <strong>
          소리 레이어 {voices.length} / {maxVoices}
        </strong>
        <span>총 {ms(total)}ms</span>
        <label className="push">
          파형 표시
          <select aria-label="파형 표시" value={display} onChange={(e) => setDisplay(e.target.value)}>
            <option value="all">모든 레이어</option>
            <option value="selected">선택한 레이어만</option>
            <option value="none">숨기기</option>
          </select>
        </label>
        <button onClick={play}>
          <Play />
          전체 듣기
        </button>
      </div>
      <div className="voiceRows">
        <div className="soundRuler" aria-hidden>
          {[0, 1, 2, 3, 4].map((i) => (
            <span key={i}>
              {(i * span) / 4}
              {i === 4 ? 'ms' : ''}
            </span>
          ))}
        </div>
        {shown.map((v, i) => {
          const showWave = display === 'all' || (display === 'selected' && i === selected)
          const start = v.delayMs ?? 0
          const name = i + 1 + '번'
          return (
            <div className="voiceRow" key={i} data-active={i === selected} data-audible={audible(v)}>
              <div className="voiceHeading">
                <button
                  className="voiceSelect"
                  aria-label={name + ' 레이어 편집'}
                  aria-pressed={i === selected}
                  onClick={() => select(i)}
                >
                  <strong>
                    {i + 1} · {v.shape?.noisePercent === 100 ? '잡음' : waveNames[v.waveform] + '파'}
                  </strong>
                  {v.shape?.noisePercent !== 100 && (
                    <span className="voicePitch">
                      {v.pitchHz}
                      {v.shape?.endPitchHz && v.shape.endPitchHz !== v.pitchHz
                        ? ' → ' + v.shape.endPitchHz
                        : ''}{' '}
                      Hz
                    </span>
                  )}
                  <span>{ms(start)}ms 시작</span>
                </button>
                <div className="voiceLength" onFocus={() => select(i)}>
                  <NumberField
                    label="길이"
                    inputLabel={name + ' 길이 (ms)'}
                    value={lengthOf(v)}
                    rule={{ min: 20, max: 2000, accepts: (n) => n >= 20 && n <= 2000, message: '20~2,000ms' }}
                    save={(length) => change(i, { ...v, durationSec: length / 1000 })}
                  />
                  ms
                </div>
                <button
                  aria-label={name + '만 듣기'}
                  title="지연 없이 이 소리만 듣기"
                  onClick={() => solo(v)}
                >
                  <Play />
                </button>
                <button
                  aria-label={name + ' 음소거'}
                  aria-pressed={!!v.muted}
                  title={v.muted ? '전체 소리에 다시 적용' : '전체 소리와 WAV에서 제외'}
                  onClick={() => change(i, { ...v, muted: !v.muted })}
                >
                  {v.muted ? <VolumeX /> : <Volume2 />}
                  {v.muted ? '제외' : audible(v) ? '적용 중' : '음량 0'}
                </button>
              </div>
              <div className="voiceTrack">
                <div
                  className="voiceClip"
                  data-wave={showWave}
                  style={{ left: (start / span) * 100 + '%', width: (lengthOf(v) / span) * 100 + '%' }}
                >
                  {showWave && <WaveCanvas fit samples={voiceSamples?.[i]} label={name + ' 레이어 파형'} />}
                  <button className="voiceDrag" {...controls(i, 'move')} />
                  <button className="voiceEdge left" {...controls(i, 'start')} />
                  <button className="voiceEdge right" {...controls(i, 'end')} />
                </div>
              </div>
            </div>
          )
        })}
      </div>
      <p>가운데를 끌어 이동하고 양끝으로 길이를 조절하세요. 제외한 소리도 따로 들을 수 있어요.</p>
    </div>
  )
}
