import { useLayoutEffect, useState, useRef, useMemo, type RefObject } from 'react'
import { Play, Pause, RotateCcw, Volume2, VolumeX } from 'lucide-react'
import { duration, dependencies, type Layer } from '../project/vfx.ts'
import type { Project } from '../project/model.ts'
import { drawVfx, imagesFor } from './vfx-render.ts'
import { CuePlayer } from './vfx-audio.ts'
import './vfx.css'
// Only one timeline (editor, lesson, or preset) owns playback at a time.
let stopActive: (() => void) | undefined
export type ActionRef = RefObject<(() => void) | undefined>
export const artFiles = (p: Project) =>
  p.files.filter(
    (f) =>
      f.owner !== 'source' &&
      /\.png$/i.test(f.path) &&
      !p.assets.some((a) => a.outputPaths[0] === f.path && a.sourcePaths[0].endsWith('/spark.json')),
  )
export function Stage({
  layers,
  loop,
  p,
  solo,
  compact,
  stopRef,
  head,
  focus = 0,
  jump,
}: {
  layers: Layer[]
  loop?: boolean
  p: Project
  solo?: number
  compact?: boolean
  stopRef?: ActionRef
  head?: RefObject<HTMLDivElement | null>
  focus?: number
  jump?: (toControls: boolean) => void
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const origin = useRef({ x: 320, y: 180 })
  const [bg, background] = useState('night')
  const [rate, setRate] = useState(1)
  const [muted, mute] = useState(false)
  const [motion, reduce] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [playing, setPlaying] = useState(false)
  const [error, fail] = useState('')
  const [audio] = useState(() => new CuePlayer())
  const frame = useRef(0),
    stamp = useRef(0)
  const total = duration(layers)
  const active = useMemo(
    () => layers.filter((l, i) => (solo === undefined ? l.enabled : solo === i)),
    [layers, solo],
  )
  const missing = active.flatMap((l) =>
    dependencies({ ...l, enabled: true })
      .filter((path) => !path || !p.files.some((f) => f.path === path))
      .map((path) => l.name + ' · ' + (path || '그림을 선택하세요')),
  )
  const images = useMemo(() => imagesFor(p, [bg, ...active.map((l) => l.sprite)]), [p.files, bg, active])
  const progress = useRef<HTMLInputElement>(null),
    label = useRef<HTMLOutputElement>(null)
  const cycles = useRef(0)
  const render = useRef((t: number) => {})
  render.current = (time: number) => {
    if (!canvas.current) return
    stamp.current = time
    drawVfx(
      canvas.current,
      active,
      !!loop,
      time,
      origin.current,
      bg,
      images,
      motion ? 0 : 1,
      cycles.current + time,
    )
    if (progress.current) progress.current.value = String(time)
    if (label.current) label.current.textContent = time.toFixed(2) + ' / ' + total.toFixed(2) + '초'
    if (head?.current) head.current.style.setProperty('--fx-head', (time / total) * 100 + '%')
  }
  const owner = useRef<(() => void) | undefined>(undefined)
  function pause() {
    if (stopActive === owner.current) stopActive = undefined
    cancelAnimationFrame(frame.current)
    audio.stop()
    setPlaying(false)
  }
  function begin(at = 0) {
    if (!at) cycles.current = 0
    stopActive?.()
    pause()
    stopActive = owner.current = pause
    fail('')
    setPlaying(true)
    let first = performance.now() - (at * 1000) / rate
    const cues = (offset: number) => {
      if (!muted)
        void audio
          .play(p, active, offset, rate)
          .catch(() => fail('소리를 재생하지 못했어요. 파일과 오디오 권한을 확인하세요.'))
    }
    cues(at)
    render.current(at)
    const tick = (now: number) => {
      let t = Math.max(0, ((now - first) * rate) / 1000)
      if (t >= total) {
        if (!loop) {
          render.current(total)
          pause()
          return
        }
        cycles.current += t - (t % total)
        t %= total
        first = now - (t * 1000) / rate
        cues(t)
      }
      render.current(t)
      frame.current = requestAnimationFrame(tick)
    }
    frame.current = requestAnimationFrame(tick)
  }
  useLayoutEffect(() => {
    if (stopRef) stopRef.current = pause
    return () => {
      cancelAnimationFrame(frame.current)
      if (stopActive === owner.current) stopActive = undefined
      audio.dispose()
      if (stopRef?.current === pause) stopRef.current = undefined
    }
  }, [stopRef])
  useLayoutEffect(() => {
    pause()
    const l = layers[solo ?? focus] ?? layers[0]
    cycles.current = 0
    const focusTime = l.start + Math.min(0.24, l.life * 0.35) + l.emit * 0.18
    const firstHit = Math.min(
      ...active
        .filter((l) => l.shape !== 'sound' && l.shape !== 'flash')
        .map((l) => l.start + Math.min(0.2, l.life * 0.38) + l.emit * 0.18),
    )
    render.current(Math.min(total, solo === undefined && !focus ? Math.min(focusTime, firstHit) : focusTime))
  }, [layers, solo, loop, focus])
  useLayoutEffect(() => {
    render.current(stamp.current)
  }, [images, motion])
  return (
    <div className={'vfxStage' + (compact ? ' compact' : '')}>
      <div className="fxScene">
        <canvas
          width={640}
          height={360}
          ref={canvas}
          role="img"
          aria-label="효과 미리보기 · 눌러서 위치 지정"
          title="원하는 위치를 눌러 재생하세요"
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect()
            origin.current = {
              x: ((e.clientX - r.left) * 640) / r.width,
              y: ((e.clientY - r.top) * 360) / r.height,
            }
            begin()
          }}
        />
        <span>
          {solo !== undefined ? solo + 1 + '번 단독' : loop ? '반복' : '1회'} · {active.length}겹
        </span>
      </div>
      <div className="artRow fxTransport">
        <button type="button" onClick={() => begin()}>
          <RotateCcw />
          다시 보기
        </button>
        <button
          type="button"
          aria-label={playing ? '일시정지' : '재생'}
          title={playing ? '일시정지' : '이어서 재생'}
          onClick={() => (playing ? pause() : begin(stamp.current >= total ? 0 : stamp.current))}
        >
          {playing ? <Pause /> : <Play />}
        </button>
        <input
          type="range"
          aria-label="효과 재생 위치"
          min={0}
          max={total}
          step="0.001"
          ref={progress}
          onInput={(e) => {
            pause()
            cycles.current = 0
            render.current(+e.currentTarget.value)
          }}
        />
        <output ref={label} />
        <select
          aria-label="재생 배속"
          value={rate}
          onChange={(e) => {
            pause()
            setRate(+e.target.value)
          }}
        >
          {[0.25, 0.5, 1, 1.5, 2].map((v) => (
            <option key={v} value={v}>
              {v}×
            </option>
          ))}
        </select>
        <button
          type="button"
          aria-pressed={muted}
          aria-label="미리보기 음소거"
          onClick={() => {
            pause()
            mute(!muted)
          }}
        >
          {muted ? <VolumeX /> : <Volume2 />}
        </button>
      </div>
      {!compact && (
        <div className="artRow fxBg">
          <label>
            배경
            <select aria-label="미리보기 배경" value={bg} onChange={(e) => background(e.target.value)}>
              <option value="night">달빛 언덕</option>
              <option value="dark">어두운 단색</option>
              <option value="light">밝은 단색</option>
              <option value="checker">격자</option>
              {artFiles(p).map((f) => (
                <option key={f.id} value={f.path}>
                  {f.path}
                </option>
              ))}
            </select>
          </label>
          <label>
            <input type="checkbox" checked={motion} onChange={(e) => reduce(e.target.checked)} />
            흔들림·섬광 끄기
          </label>
          <button
            type="button"
            onClick={() => {
              origin.current = { x: 320, y: 180 }
              render.current(stamp.current)
            }}
          >
            중앙으로
          </button>
          {jump && (
            <>
              <button type="button" onClick={() => jump(false)}>
                타임라인 ↑
              </button>
              <button type="button" onClick={() => jump(true)}>
                {focus + 1}번 설정 ↓
              </button>
            </>
          )}
        </div>
      )}
      {(missing.length > 0 || error) && (
        <p className="warning" role="alert">
          {error || missing.join(' · ')}
        </p>
      )}
    </div>
  )
}
