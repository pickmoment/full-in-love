import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import {
  Pencil,
  Eraser,
  PaintBucket,
  Play,
  Pause,
  Plus,
  Copy,
  Trash2,
  ArrowLeft,
  ArrowRight,
  Download,
} from 'lucide-react'
import { frame, indexAt, reorder, type Strip } from '../project/art.ts'
import { blank, raster, line, fill, png, type Raster, type Point } from '../project/png.ts'
import type { Bytes } from '../project/model.ts'
import type { Controls } from './studio.tsx'
import { NumberField } from './number.tsx'

function draw(canvas: HTMLCanvasElement, r: Raster) {
  canvas
    .getContext('2d')!
    .putImageData(new ImageData(new Uint8ClampedArray(r.data.buffer), r.width, r.height), 0, 0)
}
function Picture({ bytes }: { bytes: Bytes }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    const r = raster(bytes),
      node = canvas.current!
    node.width = r.width
    node.height = r.height
    draw(node, r)
  }, [bytes])
  return <canvas ref={canvas} aria-hidden />
}
function download(bytes: Bytes, name: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([bytes], { type: 'image/png' }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}
type Stroke = { pointer: number; draft: Raster; last?: Point; tool: string; color: number[] }
export function Paint({ doc: d, tools: t, refresh, commit, gesture, error }: Controls & { doc: Strip }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const stroke = useRef<Stroke | undefined>(undefined)
  const [cursor, setCursor] = useState('')
  const [playing, setPlaying] = useState(false)
  const [preview, setPreview] = useState<number>()
  const selected = Math.max(
    0,
    d.frames.findIndex((f) => f.id === t.selection),
  )
  const current = d.frames[selected]
  const shown = d.frames[preview ?? selected] ?? current
  const image = useMemo(() => raster(shown.bytes), [shown.bytes])
  const animation = d.kind === 'animation'
  const zoom = t.zoom
  const color =
    '#' +
    t.color
      .slice(0, 3)
      .map((n) => n.toString(16).padStart(2, '0'))
      .join('')
  const stop = () => {
    setPlaying(false)
    setPreview(undefined)
  }
  useLayoutEffect(stop, [d])
  useLayoutEffect(() => {
    draw(canvas.current!, image)
  }, [image])
  useEffect(() => {
    if (!playing) return
    const start = performance.now()
    let id = 0
    function tick(now: number) {
      const elapsed = Math.max(0, (now - start) / 1000)
      setPreview(indexAt(d, elapsed))
      if (!d.loop && elapsed * d.fps >= d.frames.length) setPlaying(false)
      else id = requestAnimationFrame(tick)
    }
    tick(start)
    return () => cancelAnimationFrame(id)
  }, [playing, d])
  function add(bytes = png(blank(d.w, d.h))) {
    const next = frame(bytes)
    const frames = d.frames.slice()
    frames.splice(selected + 1, 0, next)
    commit({ ...d, frames }, next.id)
  }
  function remove() {
    if (d.frames.length === 1) return
    const frames = d.frames.filter((f) => f !== current)
    commit({ ...d, frames }, frames[Math.min(selected, frames.length - 1)].id)
  }
  function point(e: PointerEvent<HTMLCanvasElement>) {
    const r = e.currentTarget.getBoundingClientRect()
    const x = Math.floor(((e.clientX - r.left) * d.w) / r.width),
      y = Math.floor(((e.clientY - r.top) * d.h) / r.height)
    if (x >= 0 && y >= 0 && x < d.w && y < d.h) return { x, y }
  }
  function sample(e: PointerEvent<HTMLCanvasElement>) {
    const s = stroke.current,
      p = point(e)
    if (s && e.pointerId !== s.pointer) return
    if (s) {
      if (p) {
        if (s.tool === '채우기') {
          if (e.type === 'pointerdown') fill(s.draft, p, s.color)
        } else line(s.draft, s.last ?? p, p, s.color)
        draw(e.currentTarget, s.draft)
      }
      s.last = p
    }
    const start = p ? 4 * (p.y * d.w + p.x) : 0
    setCursor(
      p ? `X ${p.x}  Y ${p.y} · RGBA ${(s?.draft ?? image).data.slice(start, start + 4).join(', ')}` : '',
    )
  }
  function cancel() {
    stroke.current = undefined
    gesture.current = undefined
    if (canvas.current) draw(canvas.current, image)
  }
  function start(e: PointerEvent<HTMLCanvasElement>) {
    if (e.button !== 0 || gesture.current || !point(e)) return
    if (preview !== undefined) {
      stop()
      return
    }
    e.currentTarget.setPointerCapture(e.pointerId)
    stroke.current = {
      pointer: e.pointerId,
      draft: { ...image, data: image.data.slice() },
      color: t.tool === '지우개' ? [0, 0, 0, 0] : t.color.slice(),
      tool: t.tool,
    }
    gesture.current = cancel
    sample(e)
  }
  function finish(e: PointerEvent<HTMLCanvasElement>) {
    const s = stroke.current
    if (!s || s.pointer !== e.pointerId) return
    sample(e)
    stroke.current = undefined
    gesture.current = undefined
    if (!image.data.some((v, i) => v !== s.draft.data[i])) return
    const bytes = png(s.draft)
    commit({ ...d, frames: d.frames.map((f) => (f === current ? { ...f, bytes } : f)) })
  }
  const interrupt = (e: PointerEvent) => {
    if (e.pointerId === stroke.current?.pointer) cancel()
  }
  return (
    <>
      <div className="artRow palette">
        <input
          aria-label="그림 색"
          type="color"
          value={color}
          onChange={(e) => {
            t.color = [
              ...e.target.value
                .slice(1)
                .match(/../g)!
                .map((v) => parseInt(v, 16)),
              t.color[3],
            ]
            refresh()
          }}
        />
        {['R', 'G', 'B', 'A'].map((name, i) => (
          <label key={i}>
            {name}
            <input
              type="number"
              min={0}
              max={255}
              value={t.color[i]}
              onFocus={(e) => e.target.select()}
              onChange={(e) => {
                t.color[i] = Math.max(0, Math.min(255, Math.round(+e.target.value)))
                refresh()
              }}
            />
          </label>
        ))}
        <select
          className="push"
          aria-label="확대율"
          value={zoom}
          onChange={(e) => {
            t.zoom = +e.target.value
            refresh()
          }}
        >
          {[1, 2, 4, 8, 12, 16, 24, 32].map((z) => (
            <option key={z} value={z}>
              {z}×
            </option>
          ))}
        </select>
        <button
          onClick={() =>
            download(
              png(raster(current.bytes)),
              d.path.split('/').at(-1)!.slice(0, -4) + (animation ? '_' + (selected + 1) : '') + '.png',
            )
          }
        >
          <Download />
          PNG 저장
        </button>
      </div>
      <div className="drawing">
        <div className="brushes">
          {[Pencil, Eraser, PaintBucket].map((Icon, i) => {
            const label = ['연필', '지우개', '채우기'][i]
            return (
              <button
                key={i}
                aria-label={label}
                title={label}
                aria-pressed={t.tool === label}
                onClick={() => {
                  stop()
                  t.tool = label
                  refresh()
                }}
              >
                <Icon />
              </button>
            )
          })}
        </div>
        <div className="paper">
          <div className="pixels checker" style={{ width: d.w * zoom, height: d.h * zoom }}>
            {t.onion && preview === undefined && selected > 0 && (
              <Picture bytes={d.frames[selected - 1].bytes} />
            )}
            <canvas
              ref={canvas}
              width={d.w}
              height={d.h}
              aria-label="픽셀 캔버스"
              onPointerDown={start}
              onPointerMove={sample}
              onPointerUp={finish}
              onLostPointerCapture={interrupt}
              onPointerCancel={interrupt}
              onPointerLeave={() => {
                if (stroke.current) stroke.current.last = undefined
                setCursor('')
              }}
            />
            {zoom >= 8 && (
              <div className="pixelGrid" style={{ backgroundSize: zoom + 'px ' + zoom + 'px' }} />
            )}
          </div>
        </div>
      </div>
      <div className="readout">
        {t.tool} · {cursor || d.path}
      </div>
      {animation && (
        <>
          <div className="artRow">
            <button
              className="playClip"
              onClick={() => {
                if (playing) stop()
                else setPlaying(true)
              }}
            >
              {playing ? <Pause /> : <Play />}
              {playing ? '멈춤' : '재생'}
            </button>
            <NumberField label="FPS" value={d.fps} positive save={(fps) => commit({ ...d, fps })} />
            <label>
              <input type="checkbox" checked={d.loop} onChange={() => commit({ ...d, loop: !d.loop })} />
              반복
            </label>
            <label>
              <input
                type="checkbox"
                checked={t.onion}
                onChange={() => {
                  t.onion = !t.onion
                  refresh()
                }}
              />
              이전 그림 겹치기
            </label>
            <span className="push">
              {(preview ?? selected) + 1} / {d.frames.length}
            </span>
          </div>
          <div className="timeline">
            {d.frames.map((f, i) => (
              <button
                key={f.id}
                draggable
                aria-label={'프레임 ' + (i + 1)}
                aria-pressed={selected === i}
                data-playing={preview === i}
                onDragStart={(e) => e.dataTransfer.setData('application/x-frame', f.id)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault()
                  const id = e.dataTransfer.getData('application/x-frame')
                  commit(reorder(d, id, i), id)
                }}
                onClick={() => {
                  stop()
                  t.selection = f.id
                  refresh()
                }}
              >
                <Picture bytes={f.bytes} />
                {i + 1}
              </button>
            ))}
          </div>
          <div className="artRow">
            <button onClick={() => add()}>
              <Plus />
              추가
            </button>
            <button onClick={() => add(current.bytes.slice())}>
              <Copy />
              복제
            </button>
            <button
              disabled={selected === 0}
              onClick={() => commit(reorder(d, current.id, selected - 1), current.id)}
            >
              <ArrowLeft />
              앞으로
            </button>
            <button
              disabled={selected === d.frames.length - 1}
              onClick={() => commit(reorder(d, current.id, selected + 1), current.id)}
            >
              뒤로
              <ArrowRight />
            </button>
            <button disabled={d.frames.length === 1} onClick={remove}>
              <Trash2 />
              삭제
            </button>
            <label className="importFrame">
              PNG 추가
              <input
                type="file"
                accept="image/png"
                aria-label="프레임 PNG 추가"
                onChange={async (e) => {
                  const f = e.target.files?.[0]
                  e.target.value = ''
                  if (f)
                    try {
                      add(new Uint8Array(await f.arrayBuffer()))
                    } catch (e) {
                      error(String(e))
                    }
                }}
              />
            </label>
          </div>
        </>
      )}
    </>
  )
}
