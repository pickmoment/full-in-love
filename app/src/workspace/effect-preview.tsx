import { useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { Play, RotateCcw, Square } from 'lucide-react'
import { sfxPresets, type AudioEffect, type Sfx, type Spark } from '../project/effects.ts'
import { requestPCM, type PCM } from '../project/pcm.ts'
import { EffectAudio, type PreviewStatus } from './effect-audio.ts'
import './effect-interactions.css'

type Waveform = { doc: AudioEffect; pcm: PCM } | { doc: AudioEffect; error: string }

function Wave({ pcm }: { pcm?: PCM }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    const node = canvas.current!
    const ctx = node.getContext('2d')
    if (!ctx) return
    const { width, height } = node
    ctx.clearRect(0, 0, width, height)
    ctx.fillStyle = '#333346'
    ctx.fillRect(0, height / 2, width, 1)
    if (!pcm) return
    ctx.beginPath()
    const { samples } = pcm
    const scale = (height / 2 - 2) / 32768
    for (let x = 0; x < width; x++) {
      const start = Math.floor((x * samples.length) / width)
      const end = Math.floor(((x + 1) * samples.length) / width)
      let low = samples[start]
      let high = low
      for (let i = start + 1; i < end; i++) {
        low = Math.min(low, samples[i])
        high = Math.max(high, samples[i])
      }
      const top = height / 2 - high * scale
      const bottom = height / 2 - low * scale
      ctx.moveTo(x + 0.5, top)
      ctx.lineTo(x + 0.5, Math.max(top + 1, bottom))
    }
    ctx.strokeStyle = getComputedStyle(node).color
    ctx.stroke()
  }, [pcm])
  return (
    <div className="effectWave">
      <canvas ref={canvas} width={640} height={90} role="img" aria-label="PCM 파형" />
    </div>
  )
}

export function AudioPreview({
  doc,
  previous,
  stopRef,
  compact = false,
}: {
  doc: AudioEffect
  previous?: Sfx
  stopRef?: { current: (() => void) | undefined }
  compact?: boolean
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
    void requestPCM(doc, request.signal).then(
      (pcm) => {
        if (!request.signal.aborted) setResult({ doc, pcm })
      },
      (e) => {
        if (!request.signal.aborted)
          setResult({ doc, error: `파형 합성 실패 · ${e instanceof Error ? e.message : e}` })
      },
    )
    return () => request.abort()
  }, [doc, compact])

  function listen(target: AudioEffect, rendered?: PCM) {
    void player.play(
      async (signal) => {
        try {
          return rendered ?? (await requestPCM(target, signal))
        } catch (e) {
          throw Error(`미리 듣기 합성 실패 · ${e instanceof Error ? e.message : e}`)
        }
      },
      !compact && target.kind === 'music',
    )
  }

  return (
    <div className="effectPreview" data-kind={doc.kind}>
      <div className="artRow">
        <button type="button" onClick={() => listen(doc, pcm)}>
          <Play /> 듣기
        </button>
        {!compact && doc.kind === 'sfx' && (
          <button
            type="button"
            onClick={() => {
              const preset = sfxPresets[doc.preset]
              listen({ ...doc, ...preset, shape: preset.shape })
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
        <small role="status">
          {status.phase === 'pending' ? '듣기 준비 중…' : status.phase === 'playing' ? '미리 듣는 중' : ''}
        </small>
        {error && (
          <span className="error" role="alert">
            {error}
          </span>
        )}
      </div>
      {!compact && doc.kind === 'sfx' && (
        <div className="sfxSummary">
          <span>
            {doc.pitchHz} → {doc.shape?.endPitchHz ?? doc.pitchHz} Hz
          </span>
          <span>
            {!doc.shape?.endPitchHz || doc.shape.endPitchHz === doc.pitchHz
              ? '일정한 음'
              : doc.shape.endPitchHz > doc.pitchHz
                ? '올라가는 음'
                : '내려가는 음'}
          </span>
          <span>{Number((doc.durationSec * 1000).toFixed(2))} ms</span>
        </div>
      )}
      {!compact && <Wave pcm={pcm} />}
      {pcm && (
        <div className="readout">
          모노 16비트 PCM · {pcm.sampleRateHz.toLocaleString('ko-KR')} Hz ·{' '}
          {pcm.samples.length.toLocaleString('ko-KR')}샘플 ·{' '}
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
