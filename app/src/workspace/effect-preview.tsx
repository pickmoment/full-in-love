import { withClicks } from '../project/rhythm-check.ts'
import { decode, type Bytes } from '../project/model.ts'
import { EffectShelf } from './preset-shelf.tsx'
import { lazy, useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { Play, RotateCcw, Square } from 'lucide-react'
import { newEffect, type Music, type Sfx, type AudioEffect, type Spark } from '../project/effects.ts'
import { requestPCM, type PCM } from '../project/pcm.ts'
import { EffectAudio, type PreviewStatus } from './effect-audio.ts'
import type { MusicPreview } from './music-editor.tsx'
import type { MusicGridView } from './music-grid.tsx'
import { WaveCanvas } from './wave-canvas.tsx'
import './effect-interactions.css'

const MusicEditor = lazy(() => import('./music-editor.tsx').then((m) => ({ default: m.MusicEditor })))
const MusicIntro = lazy(() => import('./music-editor.tsx').then((m) => ({ default: m.MusicIntro })))
const SoundEditor = lazy(() => import('./sound-editor.tsx').then((m) => ({ default: m.SoundEditor })))
const SoundIntro = lazy(() => import('./sound-editor.tsx').then((m) => ({ default: m.SoundIntro })))

type Waveform = { doc: AudioEffect; pcm: PCM } | { doc: AudioEffect; error: string }

export function AudioPreview({
  score,
  doc,
  previous,
  stopRef,
  compact = false,
  editSound,
  editMusic,
  suggest,
  musicView,
  gesture,
}: {
  score?: Bytes
  doc: AudioEffect
  previous?: AudioEffect
  stopRef?: { current: (() => void) | undefined }
  compact?: boolean
  suggest?: string
  editMusic?: (d: Music) => void
  musicView?: MusicGridView
  editSound?: (d: Sfx) => void
  gesture?: { current: (() => void) | undefined }
}) {
  const [status, setStatus] = useState<PreviewStatus>({ phase: 'idle' })
  const [player] = useState(() => new EffectAudio(setStatus))
  const [result, setResult] = useState<Waveform>()
  const waveform = result?.doc === doc ? result : undefined
  const pcm = waveform && 'pcm' in waveform ? waveform.pcm : undefined
  const error = status.error ?? (waveform && 'error' in waveform ? waveform.error : undefined)
  const peak = useMemo(
    () =>
      doc.kind === 'sfx'
        ? pcm?.samples.reduce((top, sample) => Math.max(top, Math.abs(sample)), 0)
        : undefined,
    [doc.kind, pcm],
  )

  useLayoutEffect(() => {
    const stop = () => player.stop()
    stop()
    if (stopRef) stopRef.current = stop
    return () => {
      if (stopRef?.current === stop) stopRef.current = undefined
    }
  }, [doc, player, stopRef])
  useLayoutEffect(() => () => player.close(), [player])
  useEffect(() => {
    if (compact) return
    const request = new AbortController()
    const render = () =>
      void requestPCM(doc, request.signal, doc.kind === 'sfx').then(
        (pcm) => {
          if (!request.signal.aborted) setResult({ doc, pcm })
        },
        (e) => {
          if (!request.signal.aborted)
            setResult({ doc, error: `파형 합성 실패 · ${e instanceof Error ? e.message : e}` })
        },
      )
    const wait = doc.kind === 'music' && (doc.bars ?? 1) > 8
    const timer = wait ? setTimeout(render, 250) : undefined
    if (!wait) render()
    return () => {
      clearTimeout(timer)
      request.abort()
    }
  }, [doc, compact])

  const previewRoot = useRef<HTMLDivElement>(null)
  const transport = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (!editMusic || doc.kind !== 'music') return
    const controls = transport.current!,
      preview = previewRoot.current!
    const resize = () => preview.style.setProperty('--transport-height', controls.offsetHeight + 'px')
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(controls)
    return () => observer.disconnect()
  }, [doc.kind, !!editMusic])
  const [playback, setPlayback] = useState<{ song: Music } & MusicPreview>()
  function listen(
    target: AudioEffect,
    rendered?: PCM,
    loop = !compact && target.kind === 'music',
    scope?: MusicPreview,
  ) {
    setPlayback(
      (scope || target === doc) && target.kind === 'music'
        ? { song: target, label: '미리 듣는 중', ...scope }
        : undefined,
    )
    void player.play(async (signal) => {
      try {
        const pcm = rendered ?? (await requestPCM(target, signal))
        return scope?.clicks ? withClicks(pcm, scope.clicks) : pcm
      } catch (e) {
        throw Error(`미리 듣기 합성 실패 · ${e instanceof Error ? e.message : e}`)
      }
    }, loop)
  }

  return (
    <div className="effectPreview" ref={previewRoot} data-kind={doc.kind}>
      <div className="artRow" ref={transport}>
        <button type="button" onClick={() => listen(doc, pcm)}>
          <Play /> 듣기
        </button>
        {!compact && doc.kind === 'sfx' && (
          <button
            type="button"
            onClick={() => {
              listen({ ...newEffect('sfx', doc.path, doc.preset), sampleRateHz: doc.sampleRateHz })
            }}
          >
            기본음 듣기
          </button>
        )}
        {previous && (
          <button type="button" onClick={() => listen(previous)}>
            이전 설정 듣기
          </button>
        )}
        <button type="button" disabled={status.phase === 'idle'} onClick={() => player.stop()}>
          <Square /> 정지
        </button>
        {editMusic && doc.kind === 'music' && (
          <>
            <button
              type="button"
              onClick={() =>
                previewRoot.current?.querySelector('.arrangementHeading')?.scrollIntoView({ block: 'start' })
              }
            >
              편곡표 ↑
            </button>
            <button
              type="button"
              onClick={() =>
                previewRoot.current?.querySelector('.musicScroll')?.scrollIntoView({ block: 'start' })
              }
            >
              악보 ↓
            </button>
          </>
        )}
        <small role="status">
          {status.phase === 'pending'
            ? '듣기 준비 중…'
            : status.phase === 'playing'
              ? (playback?.label ?? '미리 듣는 중')
              : ''}
        </small>
        {error && (
          <span className="error" role="alert">
            {error}
          </span>
        )}
      </div>
      {doc.kind === 'sfx' &&
        (editSound && gesture ? (
          <SoundEditor
            doc={doc}
            apply={editSound}
            listen={listen}
            gesture={gesture}
            voiceSamples={pcm?.voiceSamples}
          />
        ) : (
          <SoundIntro doc={doc} listen={listen} />
        ))}
      {doc.kind === 'music' && editMusic && (
        <EffectShelf
          doc={doc}
          suggest={suggest}
          apply={(d) => {
            if (d.kind === 'music') editMusic(d)
          }}
          preview={(d) => listen(d, undefined, false)}
        />
      )}
      {doc.kind === 'music' &&
        (editMusic && gesture && musicView ? (
          <MusicEditor
            score={score ? decode(score) : undefined}
            doc={doc}
            apply={editMusic}
            gesture={gesture}
            view={musicView}
            play={(song, scope) => listen(song, undefined, !!scope, scope)}
            scope={status.phase !== 'idle' ? playback : undefined}
            playing={status.phase === 'playing' ? playback?.song : undefined}
            player={player}
          />
        ) : (
          <MusicIntro doc={doc} play={listen} />
        ))}
      {!compact && (
        <div className="effectWave">
          {doc.kind === 'sfx' && <div className="readout">전체 출력 파형 · 적용한 레이어만 합친 소리</div>}
          <WaveCanvas samples={pcm?.samples} />
        </div>
      )}
      {pcm && (
        <div className="readout">
          {doc.kind === 'music' && /\.ogg$/i.test(doc.path) && '압축 전 원음 · '}모노 16비트 PCM ·{' '}
          {pcm.sampleRateHz.toLocaleString('ko-KR')} Hz · {pcm.samples.length.toLocaleString('ko-KR')}샘플 ·{' '}
          {(pcm.samples.length / pcm.sampleRateHz).toLocaleString('ko-KR', { maximumFractionDigits: 6 })}초
          {peak !== undefined &&
            ` · 최대 레벨 ${peak ? (20 * Math.log10(peak / 32767)).toFixed(1) + ' dBFS' : '무음'}`}
        </div>
      )}
    </div>
  )
}

const sparkWidth = 640
const sparkHeight = 360
type Point = { x: number; y: number }
type Particle = { origin: Point; angle: number; started: number }
export type SparkPreviewView = { origin?: Point }

function sparkBackground(ctx: CanvasRenderingContext2D, origin: Point) {
  ctx.fillStyle = '#171b31'
  ctx.fillRect(0, 0, sparkWidth, sparkHeight)
  ctx.fillStyle = '#212b43'
  ctx.fillRect(0, 232, sparkWidth, 128)
  ctx.fillStyle = '#233b3a'
  ctx.fillRect(0, 278, sparkWidth, 82)
  ctx.fillStyle = '#2f4d43'
  ctx.fillRect(0, 278, sparkWidth, 3)
  ctx.fillStyle = '#ffd470'
  ctx.beginPath()
  for (let i = 0; i < 10; i++) {
    const angle = (i * Math.PI) / 5 - Math.PI / 2
    const radius = i % 2 === 0 ? 13 : 6
    const x = origin.x + Math.cos(angle) * radius
    const y = origin.y + Math.sin(angle) * radius
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.closePath()
  ctx.fill()
}

export function SparkPreview({ doc, view }: { doc: Spark; view?: SparkPreviewView }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const origin = useRef<Point>(view?.origin ?? { x: sparkWidth / 2, y: sparkHeight / 2 })
  const particles = useRef<Particle[]>([])
  const frame = useRef<number>(undefined)

  function paint(now: number) {
    frame.current = undefined
    const ctx = canvas.current?.getContext('2d')
    if (!ctx) return
    sparkBackground(ctx, origin.current)
    const [r, g, b, alpha] = doc.colorRGBA
    ctx.fillStyle = `rgb(${r * 255}, ${g * 255}, ${b * 255})`
    particles.current = particles.current.filter(({ started }) => now - started < doc.lifetimeSec * 1000)
    for (const p of particles.current) {
      const age = Math.max(0, (now - p.started) / 1000)
      const distance = doc.speedPxPerSec * age
      const x = Math.round(p.origin.x + Math.cos(p.angle) * distance)
      const y = Math.round(p.origin.y + Math.sin(p.angle) * distance)
      ctx.globalAlpha = alpha * (1 - age / doc.lifetimeSec)
      ctx.fillRect(x, y - 1, 1, 1)
      ctx.fillRect(x - 1, y, 3, 1)
      ctx.fillRect(x, y + 1, 1, 1)
    }
    ctx.globalAlpha = 1
    if (particles.current.length) frame.current = requestAnimationFrame(paint)
  }

  useLayoutEffect(() => {
    paint(performance.now())
    return () => {
      if (frame.current !== undefined) cancelAnimationFrame(frame.current)
      particles.current = []
    }
  }, [doc])

  function emit(point: Point, clear = false) {
    const now = performance.now()
    if (frame.current !== undefined) cancelAnimationFrame(frame.current)
    origin.current = point
    if (view) view.origin = point
    particles.current = clear ? [] : particles.current.filter((p) => now - p.started < doc.lifetimeSec * 1000)
    const count = Math.min(doc.count, doc.count * 4 - particles.current.length)
    for (let i = 0; i < count; i++) {
      particles.current.push({ origin: point, angle: Math.random() * Math.PI * 2, started: now })
    }
    paint(now)
  }

  function point(e: MouseEvent<HTMLCanvasElement>) {
    const rect = e.currentTarget.getBoundingClientRect()
    const x = Math.floor(((e.clientX - rect.left) / rect.width) * sparkWidth)
    const y = Math.floor(((e.clientY - rect.top) / rect.height) * sparkHeight)
    if (x >= 0 && x < sparkWidth && y >= 0 && y < sparkHeight) emit({ x, y })
  }

  return (
    <div className="effectPreview">
      <div className="sparkView">
        <canvas
          ref={canvas}
          width={sparkWidth}
          height={sparkHeight}
          role="img"
          aria-label="반짝임 미리보기 · 배경을 눌러 방출 위치 선택"
          onClick={point}
        />
      </div>
      <div className="artRow">
        <button type="button" onClick={() => emit(origin.current, true)}>
          <RotateCcw /> 다시 보기
        </button>
      </div>
    </div>
  )
}
