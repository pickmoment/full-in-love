import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from 'react'
import {
  Pencil,
  Eraser,
  PaintBucket,
  Pipette,
  Slash,
  Square,
  Circle,
  Play,
  Pause,
  Plus,
  Copy,
  Trash2,
  ArrowLeft,
  ArrowRight,
  Download,
  Scaling,
  ImagePlus,
  Hand,
} from 'lucide-react'
import { FrameGeometry, type Mark } from './frame-geometry.tsx'
import { ImageMap } from './image-map.tsx'
import { ImageDialog } from './image-sizing.tsx'
import { Modal } from '../modal.tsx'
import {
  frame,
  indexAt,
  timeline,
  actions,
  durationOf,
  type Action,
  reorder,
  recolor,
  transformStrip,
  transforms,
  type FrameInfo,
  type Strip,
} from '../project/art.ts'
import {
  blank,
  brushBounds,
  raster,
  line,
  fill,
  png,
  shape,
  type Raster,
  type Point,
} from '../project/png.ts'
import type { Bytes, Project } from '../project/model.ts'
import type { Controls } from './studio.tsx'
import { NumberField } from './number.tsx'
import { draw, Picture } from './picture.tsx'

function download(bytes: Bytes, name: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([bytes], { type: 'image/png' }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}
const drawingTools = {
  pencil: { label: '연필', key: 'B', Icon: Pencil },
  eraser: { label: '지우개', key: 'E', Icon: Eraser },
  fill: { label: '채우기', key: 'G', Icon: PaintBucket },
  eyedropper: { label: '스포이트', key: 'I', Icon: Pipette },
  line: { label: '직선', key: 'L', Icon: Slash },
  rectangle: { label: '사각형', key: 'R', Icon: Square },
  ellipse: { label: '타원', key: 'O', Icon: Circle },
  hand: { label: '화면 이동', key: 'H', Icon: Hand },
}
export type DrawingTool = keyof typeof drawingTools
type Stroke = {
  pointer: number
  frame: string
  bytes: Bytes
  base: Raster
  draft: Raster
  start: Point
  last?: Point
  tool: DrawingTool
  color: number[]
  size: number
  filled: boolean
}
const swatchLimit = 12
const sameColor = (a: number[], b: number[]) => a.every((value, i) => value === b[i])
const isBrush = (tool: DrawingTool) => tool === 'pencil' || tool === 'eraser'
const isShape = (tool: DrawingTool) => tool === 'line' || tool === 'rectangle' || tool === 'ellipse'
function pixelColor(r: Raster, p: Point) {
  const offset = 4 * (p.y * r.width + p.x)
  return Array.from(r.data.subarray(offset, offset + 4))
}
function imageHasColor({ data }: Raster, color: number[]) {
  for (let i = 0; i < data.length; i += 4) if (color.every((v, j) => v === data[i + j])) return true
  return false
}
function imageColors(r: Raster) {
  const colors = new Map<number, number[]>()
  const pixels = new Uint32Array(r.data.buffer, r.data.byteOffset, r.width * r.height)
  for (let i = 0; i < pixels.length && colors.size < swatchLimit; i++) {
    if (r.data[4 * i + 3] && !colors.has(pixels[i]))
      colors.set(pixels[i], Array.from(r.data.subarray(i * 4, i * 4 + 4)))
  }
  return [...colors.values()]
}
function Swatches({
  label,
  colors,
  selected,
  select,
}: {
  label: string
  colors: number[][]
  selected: number[]
  select: (color: number[]) => void
}) {
  if (!colors.length) return null
  return (
    <div className="paintSwatches" role="group" aria-label={label}>
      <span aria-hidden>{label}</span>
      {colors.map((color) => {
        const [r, g, b, a] = color
        const name = `RGBA ${color.join(', ')}`
        return (
          <button
            key={name}
            className="paintSwatch checker"
            onClick={() => select(color)}
            aria-label={name}
            aria-pressed={sameColor(color, selected)}
            title={name}
          >
            <span style={{ backgroundColor: `rgb(${r} ${g} ${b} / ${a / 255})` }} />
          </button>
        )
      })}
    </div>
  )
}
const zoomLevels = [1 / 16, 1 / 8, 1 / 4, 1 / 2, 1, 2, 4, 8, 12, 16, 24, 32]
const zoomText = (value: number) => (value < 1 ? Number((value * 100).toFixed(2)) + '%' : value + '×')
function Recolor({
  doc,
  selected,
  initial,
  colors,
  commit,
  close,
}: {
  doc: Strip
  selected: number
  initial: number[]
  colors: number[][]
  commit: Controls['commit']
  close: () => void
}) {
  const [from, setFrom] = useState(initial)
  const [hex, setHex] = useState('#ffaf59')
  const [all, setAll] = useState(false)
  const rgb = useMemo(
    () =>
      hex
        .slice(1)
        .match(/../g)!
        .map((pair) => parseInt(pair, 16)),
    [hex],
  )
  const preview = useMemo(
    () => recolor({ ...doc, frames: [doc.frames[selected]] }, 0, false, from, rgb).frames[0],
    [doc, selected, from, rgb],
  )
  return (
    <Modal labelledBy="recolor-title" close={close}>
      <h2 id="recolor-title">같은 색 바꾸기</h2>
      <p>
        선택한 색과 투명도가 같은 픽셀만 바뀌어요. 색 목록에 없으면 그림에서 스포이트로 찍고 다시 열어 주세요.
      </p>
      <div className="recolorPreview">
        <div>
          <div className="checker">
            <Picture bytes={doc.frames[selected].bytes} />
          </div>
          현재 그림
        </div>
        <div>
          <div className="checker">
            <Picture bytes={preview.bytes} />
          </div>
          변경 미리보기
        </div>
      </div>
      <div className="artRow">
        <Swatches label="바꿀 색" colors={colors} selected={from} select={setFrom} />
      </div>
      <div className="artRow">
        <label>
          새 색 <input type="color" value={hex} onChange={(e) => setHex(e.target.value)} />
        </label>
        <code>{hex}</code>
        {doc.kind === 'animation' && (
          <label>
            <input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} />
            모든 프레임 ({doc.frames.length}장)
          </label>
        )}
      </div>
      <div className="actions">
        <button onClick={close}>취소</button>
        <button
          className="primary"
          disabled={rgb.every((v, i) => v === from[i])}
          onClick={() => {
            if (commit(recolor(doc, selected, all, from, rgb))) close()
          }}
        >
          색 변경 적용
        </button>
      </div>
    </Modal>
  )
}
export function Paint({
  doc: d,
  tools: t,
  refresh,
  commit,
  gesture,
  error,
  project,
}: Controls & { doc: Strip; project: Project }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const stroke = useRef<Stroke | undefined>(undefined)
  const [cursor, setCursor] = useState<Point>()
  const pan = useRef<{ pointer: number; x: number; y: number }>(undefined)
  const boxStart = useRef<{ pointer: number; at: Point }>(undefined)
  const [boxDraft, setBoxDraft] = useState<FrameInfo['hitbox']>()
  const [inspecting, setInspecting] = useState(false)
  const [mark, setMark] = useState<Mark>()
  const [playing, setPlaying] = useState(false)
  const [speed, rate] = useState(1)
  const [filter, filterBy] = useState<Action>()
  const action = d.frames.some((f) => f.action === filter) ? filter : undefined
  const track = useMemo(() => timeline(d, action), [d, action])
  const sounds = useMemo(
    () => project.files.filter((f) => f.owner !== 'source' && /\.(wav|ogg)$/i.test(f.path)),
    [project.files],
  )
  const [preview, setPreview] = useState<number>()
  const selected = Math.max(
    0,
    d.frames.findIndex((f) => f.id === t.selection),
  )
  const current = d.frames[selected]
  const shown = d.frames[preview ?? selected] ?? current
  const frameImage = useMemo(() => raster(current.bytes), [current.bytes])
  const image = useMemo(
    () => (shown.bytes === current.bytes ? frameImage : raster(shown.bytes)),
    [shown.bytes, current.bytes, frameImage],
  )
  const usedColors = useMemo(() => imageColors(frameImage), [frameImage])
  const animation = d.kind === 'animation'
  const paper = useRef<HTMLDivElement>(null)
  const [fit, setFit] = useState(1)
  const [overview, setOverview] = useState(false)
  const large = Math.max(d.w, d.h) > 128
  const [all, setAll] = useState(false)
  const [dialog, setDialog] = useState<'resize' | 'import'>()
  function openImage(mode: 'resize' | 'import') {
    gesture.current?.()
    stop()
    setDialog(mode)
  }
  const [replace, setReplace] = useState<number[]>()
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      if (!width || !height || stroke.current) return
      const ratio = Math.min(width / d.w, height / d.h)
      setFit(ratio < 1 ? ratio : zoomLevels.findLast((z) => z <= ratio)!)
    })
    observer.observe(paper.current!)
    return () => observer.disconnect()
  }, [d.w, d.h])
  const zoom = t.zoom || fit
  // Near 20 CSS pixels per square, snapped to whole pixels when the edit grid appears.
  const checkerTile = zoom < 8 ? 40 : 2 * zoom * Math.max(1, Math.round(20 / zoom))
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
    const s = stroke.current
    if (s && (s.frame !== current.id || s.bytes !== current.bytes)) gesture.current?.()
    draw(canvas.current!, stroke.current?.draft ?? image)
  }, [image, current.id, current.bytes, gesture])
  useEffect(() => {
    if (!playing) return
    const start = performance.now()
    const sources = new Map<string, HTMLAudioElement>()
    for (const f of sounds)
      if (d.frames.some((frame) => frame.sound === f.path)) {
        sources.set(
          f.path,
          new Audio(
            URL.createObjectURL(
              new Blob([f.data], { type: /\.ogg$/i.test(f.path) ? 'audio/ogg' : 'audio/wav' }),
            ),
          ),
        )
      }
    let id = 0
    let at = 0
    const cues = track.frames.flatMap((i) => {
      const audio = sources.get(d.frames[i].sound ?? '')
      const start = at
      at += durationOf(d, i)
      return audio ? [{ start, audio }] : []
    })
    let last = -1
    function tick(now: number) {
      const elapsed = Math.max(0, (now - start) / 1000) * speed
      const i = indexAt(d, elapsed, action)
      // Check frame starts crossed since the last paint, including very short frames.
      // Resume at the latest occurrence after a background tab pause.
      for (const { start, audio } of cues) {
        const cycle = d.loop ? Math.floor((elapsed - start) / track.length) : 0
        const when = cycle * track.length + start
        if (cycle >= 0 && last < when && when <= elapsed) {
          audio.currentTime = 0
          void audio.play().catch(() => error('프레임 소리를 재생하지 못했어요.'))
        }
      }
      last = elapsed
      setPreview(i)
      if (!d.loop && elapsed >= track.length) setPlaying(false)
      else id = requestAnimationFrame(tick)
    }
    tick(start)
    return () => {
      cancelAnimationFrame(id)
      for (const audio of sources.values()) {
        audio.pause()
        URL.revokeObjectURL(audio.src)
      }
    }
  }, [playing, d, action, speed, track, sounds])
  function add(bytes?: Bytes) {
    const next = bytes ? { ...current, ...frame(bytes) } : frame(png(blank(d.w, d.h)))
    const frames = d.frames.slice()
    frames.splice(selected + 1, 0, next)
    commit({ ...d, frames }, next.id)
  }
  function remove() {
    if (d.frames.length === 1) return
    const frames = d.frames.filter((f) => f !== current)
    commit({ ...d, frames }, frames[Math.min(selected, frames.length - 1)].id)
  }
  function point(e: PointerEvent<HTMLCanvasElement>, clamp = false) {
    const r = e.currentTarget.getBoundingClientRect()
    if (!r.width || !r.height) return
    const x = Math.floor(((e.clientX - r.left) * d.w) / r.width),
      y = Math.floor(((e.clientY - r.top) * d.h) / r.height)
    if (clamp) return { x: Math.min(d.w - 1, Math.max(0, x)), y: Math.min(d.h - 1, Math.max(0, y)) }
    if (x >= 0 && y >= 0 && x < d.w && y < d.h) return { x, y }
  }
  function remember(color: number[]) {
    t.recentColors = [color, ...t.recentColors.filter((recent) => !sameColor(recent, color))].slice(
      0,
      swatchLimit,
    )
  }
  function selectColor(color: number[]) {
    gesture.current?.()
    t.color = color.slice()
    remember(color)
    refresh()
  }
  function setTool(tool: DrawingTool) {
    gesture.current?.()
    stop()
    setMark(undefined)
    t.tool = tool
    refresh()
  }
  function selectFrame(index: number) {
    gesture.current?.()
    stop()
    t.selection = d.frames[index].id
    refresh()
  }
  function canvasKeys(e: KeyboardEvent<HTMLCanvasElement>) {
    if (e.nativeEvent.isComposing || e.ctrlKey || e.metaKey || e.altKey) return
    if (animation && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault()
      selectFrame(Math.max(0, Math.min(d.frames.length - 1, selected + (e.key === 'ArrowLeft' ? -1 : 1))))
      return
    }
    const tool = (Object.keys(drawingTools) as DrawingTool[]).find(
      (tool) => drawingTools[tool].key === e.key.toUpperCase(),
    )
    if (tool && !e.repeat) {
      e.preventDefault()
      setTool(tool)
    }
  }
  function geometry(info: FrameInfo, all = false) {
    stop()
    commit({ ...d, frames: d.frames.map((f) => (f === current || all ? { ...f, ...info } : f)) })
  }
  function boxAt(e: PointerEvent<HTMLCanvasElement>) {
    const origin = boxStart.current?.at,
      end = point(e, true)
    if (!origin || !end) return
    return {
      x: Math.min(origin.x, end.x),
      y: Math.min(origin.y, end.y),
      w: Math.abs(origin.x - end.x) + 1,
      h: Math.abs(origin.y - end.y) + 1,
    }
  }
  function sample(e: PointerEvent<HTMLCanvasElement>) {
    if (pan.current) {
      const drag = pan.current
      if (drag.pointer === e.pointerId) paper.current?.scrollTo(drag.x - e.clientX, drag.y - e.clientY)
      return
    }
    if (boxStart.current) {
      if (boxStart.current.pointer === e.pointerId) setBoxDraft(boxAt(e))
      return
    }
    const s = stroke.current,
      p = point(e)
    if (s && e.pointerId !== s.pointer) return
    if (s) {
      if (isShape(s.tool)) {
        const end = p ?? point(e, true)
        if (end && (end.x !== s.last?.x || end.y !== s.last?.y)) {
          s.draft.data.set(s.base.data)
          if (s.tool === 'line') line(s.draft, s.start, end, s.color)
          else if (s.tool === 'rectangle' || s.tool === 'ellipse')
            shape(s.draft, s.start, end, s.color, s.tool, s.filled)
          draw(e.currentTarget, s.draft)
          s.last = end
        }
      } else {
        if (p && (p.x !== s.last?.x || p.y !== s.last?.y)) {
          if (s.tool === 'fill') {
            if (e.type === 'pointerdown') fill(s.draft, p, s.color)
          } else line(s.draft, s.last ?? p, p, s.color, s.size)
          draw(e.currentTarget, s.draft)
        }
        s.last = p
      }
    }
    setCursor(p)
  }
  function cancel() {
    const s = stroke.current
    const pointer = pan.current?.pointer ?? boxStart.current?.pointer ?? s?.pointer
    pan.current = undefined
    boxStart.current = undefined
    setBoxDraft(undefined)
    stroke.current = undefined
    gesture.current = undefined
    const node = canvas.current
    if (pointer !== undefined && node?.hasPointerCapture(pointer)) node.releasePointerCapture(pointer)
    if (node && s) {
      draw(node, s.base)
    }
    setCursor(undefined)
  }
  function start(e: PointerEvent<HTMLCanvasElement>) {
    const p = point(e)
    if (gesture.current || !p) return
    if (e.button === 1 || (e.button === 0 && t.tool === 'hand' && !mark)) {
      e.preventDefault()
      e.currentTarget.focus({ preventScroll: true })
      const paperNode = paper.current!
      pan.current = {
        pointer: e.pointerId,
        x: paperNode.scrollLeft + e.clientX,
        y: paperNode.scrollTop + e.clientY,
      }
      e.currentTarget.setPointerCapture(e.pointerId)
      gesture.current = cancel
      return
    }
    if (e.button !== 0) return
    e.currentTarget.focus({ preventScroll: true })
    if (playing || preview !== undefined) {
      stop()
      return
    }
    if (mark === 'pivot') {
      geometry({ pivot: p })
      setMark(undefined)
      return
    }
    if (mark === 'hitbox' || mark === 'attackBox') {
      boxStart.current = { at: p, pointer: e.pointerId }
      e.currentTarget.setPointerCapture(e.pointerId)
      gesture.current = cancel
      setBoxDraft(boxAt(e))
      return
    }
    if (t.tool === 'eyedropper') {
      selectColor(pixelColor(frameImage, p))
      setCursor(p)
      return
    }
    e.currentTarget.setPointerCapture(e.pointerId)
    stroke.current = {
      pointer: e.pointerId,
      frame: current.id,
      bytes: current.bytes,
      base: frameImage,
      draft: { ...frameImage, data: frameImage.data.slice() },
      start: p,
      color: t.tool === 'eraser' ? [0, 0, 0, 0] : t.color.slice(),
      tool: t.tool,
      size: t.brushSize,
      filled: t.filledShape,
    }
    gesture.current = cancel
    sample(e)
  }
  function finish(e: PointerEvent<HTMLCanvasElement>) {
    if (pan.current?.pointer === e.pointerId) {
      sample(e)
      cancel()
      return
    }
    if (boxStart.current?.pointer === e.pointerId) {
      const hitbox = boxAt(e) ?? boxDraft
      cancel()
      if (hitbox) geometry(mark === 'attackBox' ? { attackBox: hitbox } : { hitbox })
      setMark(undefined)
      return
    }
    const s = stroke.current
    if (!s || s.pointer !== e.pointerId) return
    sample(e)
    stroke.current = undefined
    gesture.current = undefined
    if (!s.base.data.some((v, i) => v !== s.draft.data[i])) return
    const bytes = png(s.draft)
    if (commit({ ...d, frames: d.frames.map((f) => (f === current ? { ...f, bytes } : f)) })) {
      if (s.tool !== 'eraser') remember(s.color)
    } else draw(e.currentTarget, s.base)
  }
  const interrupt = (e: PointerEvent) => {
    if (e.pointerId === (stroke.current?.pointer ?? pan.current?.pointer ?? boxStart.current?.pointer))
      cancel()
  }
  const readout = cursor
    ? `X ${cursor.x}  Y ${cursor.y} · RGBA ${pixelColor(stroke.current?.draft ?? image, cursor).join(', ')}`
    : d.path
  const footprint =
    cursor && !mark && isBrush(t.tool) && preview === undefined
      ? brushBounds(frameImage, cursor, stroke.current?.size ?? t.brushSize)
      : undefined
  const box = (mark === 'hitbox' ? boxDraft : undefined) ?? shown.hitbox
  const attack = (mark === 'attackBox' ? boxDraft : undefined) ?? shown.attackBox
  const anchor = shown.pivot ?? { x: d.w / 2, y: d.h }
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
        {isBrush(t.tool) && (
          <label>
            브러시 크기
            <select
              aria-label="브러시 크기"
              value={t.brushSize}
              onChange={(e) => {
                t.brushSize = +e.target.value
                refresh()
              }}
            >
              {Array.from({ length: 16 }, (_, i) => i + 1).map((size) => (
                <option key={size} value={size}>
                  {size}px
                </option>
              ))}
            </select>
          </label>
        )}
        {(t.tool === 'rectangle' || t.tool === 'ellipse') && (
          <label>
            도형 모드
            <select
              aria-label="도형 모드"
              value={t.filledShape ? 'filled' : 'outline'}
              onChange={(e) => {
                t.filledShape = e.target.value === 'filled'
                refresh()
              }}
            >
              <option value="outline">윤곽</option>
              <option value="filled">채움</option>
            </select>
          </label>
        )}
        <select
          className="push"
          aria-label="확대율"
          value={t.zoom}
          onChange={(e) => {
            gesture.current?.()
            t.zoom = +e.target.value
            refresh()
          }}
        >
          <option value="0">맞춤 {zoomText(fit)}</option>
          {zoomLevels.map((z) => (
            <option key={z} value={z}>
              {zoomText(z)}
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
      {(usedColors.length > 0 || t.recentColors.length > 0) && (
        <div className="artRow">
          <Swatches label="그림 색상" colors={usedColors} selected={t.color} select={selectColor} />
          {usedColors.length > 0 && (
            <button
              onClick={() => {
                gesture.current?.()
                stop()
                setReplace(
                  t.color[3] &&
                    (usedColors.some((c) => sameColor(c, t.color)) ||
                      (usedColors.length === swatchLimit && imageHasColor(frameImage, t.color)))
                    ? t.color.slice()
                    : usedColors[0],
                )
              }}
            >
              같은 색 바꾸기
            </button>
          )}
          <Swatches label="최근 색상" colors={t.recentColors} selected={t.color} select={selectColor} />
        </div>
      )}
      {dialog && (
        <ImageDialog
          doc={d}
          selected={selected}
          current={frameImage}
          importing={dialog === 'import'}
          close={() => setDialog(undefined)}
          commit={(next, selection) => {
            if (!commit(next, selection)) return false
            if (next.kind !== 'scene' && (next.w !== d.w || next.h !== d.h)) t.zoom = 0
            return true
          }}
        />
      )}
      {replace && (
        <Recolor
          doc={d}
          selected={selected}
          initial={replace}
          colors={usedColors.some((c) => sameColor(c, replace)) ? usedColors : [replace, ...usedColors]}
          commit={commit}
          close={() => setReplace(undefined)}
        />
      )}
      <div className="artRow imageActions">
        <details className="presetShelf">
          <summary>이동 · 반전 · 회전 · 격자</summary>
          <div className="artRow">
            {animation && (
              <label>
                <input type="checkbox" checked={all} onChange={() => setAll(!all)} />
                모든 프레임
              </label>
            )}
            {(Object.keys(transforms) as (keyof typeof transforms)[]).map((op) => (
              <button
                key={op}
                onClick={() => {
                  try {
                    commit(transformStrip(d, selected, all, op))
                  } catch (e) {
                    error(String(e))
                  }
                }}
              >
                {transforms[op]}
              </button>
            ))}
            <label>
              <input
                type="checkbox"
                checked={t.grid}
                onChange={() => {
                  t.grid = !t.grid
                  refresh()
                }}
              />
              격자
            </label>
            {animation && d.w !== d.h && <small>직사각형 그림은 모든 프레임을 함께 회전해요.</small>}
          </div>
        </details>
        {large && (
          <button aria-pressed={overview} onClick={() => setOverview(!overview)}>
            미니맵
          </button>
        )}
        <button onClick={() => openImage('import')}>
          <ImagePlus />
          이미지 픽셀화
        </button>
        <button onClick={() => openImage('resize')}>
          <Scaling />
          크기 조절
        </button>
        {animation && (
          <button
            aria-pressed={inspecting}
            onClick={() => {
              gesture.current?.()
              stop()
              setMark(undefined)
              setInspecting(!inspecting)
            }}
          >
            기준점 · 판정 영역
          </button>
        )}
      </div>
      {animation && inspecting && (
        <FrameGeometry
          key={current.id}
          doc={d}
          selected={selected}
          mark={mark}
          choose={(next) => {
            gesture.current?.()
            stop()
            setMark(next)
          }}
          apply={geometry}
        />
      )}
      <div className="drawing">
        <div className="brushes" role="group" aria-label="그리기 도구">
          {(Object.keys(drawingTools) as DrawingTool[]).map((tool) => {
            const { Icon, label, key } = drawingTools[tool]
            return (
              <button
                key={tool}
                aria-label={label}
                aria-keyshortcuts={key}
                title={`${label} (${key})`}
                aria-pressed={!mark && t.tool === tool}
                onClick={() => setTool(tool)}
              >
                <Icon />
              </button>
            )
          })}
        </div>
        <div className="paper" ref={paper}>
          <div
            className="pixels checker"
            style={{
              width: d.w * zoom,
              height: d.h * zoom,
              backgroundSize: `${checkerTile}px ${checkerTile}px`,
            }}
          >
            {t.onion && preview === undefined && selected > 0 && (
              <Picture bytes={d.frames[selected - 1].bytes} />
            )}
            <canvas
              ref={canvas}
              width={d.w}
              height={d.h}
              aria-label="픽셀 캔버스"
              tabIndex={0}
              data-tool={mark ?? t.tool}
              onKeyDown={canvasKeys}
              onPointerDown={start}
              onPointerMove={sample}
              onPointerUp={finish}
              onLostPointerCapture={interrupt}
              onPointerCancel={interrupt}
              onPointerLeave={() => {
                if (stroke.current && isBrush(stroke.current.tool)) stroke.current.last = undefined
                setCursor(undefined)
              }}
            />
            {t.grid && zoom >= 8 && (
              <div className="pixelGrid" style={{ backgroundSize: zoom + 'px ' + zoom + 'px' }} />
            )}
            {animation && inspecting && (
              <>
                {attack && (
                  <div
                    className="frameBox"
                    aria-hidden
                    style={{
                      left: attack.x * zoom,
                      top: attack.y * zoom,
                      width: attack.w * zoom,
                      height: attack.h * zoom,
                      background: '#ffa53645',
                      boxShadow: 'inset 0 0 0 1px #ff904c',
                    }}
                  />
                )}
                {box && (
                  <div
                    className="frameBox"
                    aria-hidden
                    style={{
                      left: box.x * zoom,
                      top: box.y * zoom,
                      width: box.w * zoom,
                      height: box.h * zoom,
                    }}
                  />
                )}
                <div
                  className="framePivot"
                  aria-hidden
                  style={{ left: anchor.x * zoom, top: anchor.y * zoom }}
                />
              </>
            )}
            {footprint && (
              <div
                className="brushFootprint"
                aria-hidden
                style={{
                  left: footprint.left * zoom,
                  top: footprint.top * zoom,
                  width: (footprint.right - footprint.left + 1) * zoom,
                  height: (footprint.bottom - footprint.top + 1) * zoom,
                }}
              />
            )}
          </div>
        </div>
        {large && overview && <ImageMap image={image} canvas={canvas} paper={paper} zoom={zoom} />}
      </div>
      <div className="readout">
        {mark === 'pivot'
          ? '기준점'
          : mark === 'hitbox'
            ? '판정 영역'
            : mark === 'attackBox'
              ? '공격 영역'
              : drawingTools[t.tool].label}{' '}
        · {readout}
      </div>
      {animation && (
        <>
          <div className="artRow">
            <button
              className="playClip"
              onClick={() => {
                gesture.current?.()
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
              {d.loop ? '한 바퀴' : '전체'} {Number(track.length.toFixed(3))}초 · {(preview ?? selected) + 1}{' '}
              / {d.frames.length}
            </span>
          </div>
          <details className="motionTools">
            <summary>
              동작 · 시간 · 소리　{current.action ? actions[current.action] : '전체'} ·{' '}
              {+(durationOf(d, selected) * 1000).toFixed(1)}ms
            </summary>
            <div className="artRow">
              <label>
                이 프레임의 동작
                <select
                  value={current.action ?? ''}
                  onChange={(e) => geometry({ action: (e.target.value || undefined) as Action | undefined })}
                >
                  <option value="">미지정</option>
                  {Object.entries(actions).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
              <NumberField
                key={current.id}
                label="시간(ms)"
                value={current.durationMs ?? Math.round(1000 / d.fps)}
                rule={{
                  accepts: (n) => Number.isInteger(n) && n >= 1 && n <= 60000,
                  min: 1,
                  max: 60000,
                  message: '1~60000 정수',
                }}
                save={(durationMs) => geometry({ durationMs })}
              />
              <button
                disabled={current.durationMs === undefined}
                onClick={() => geometry({ durationMs: undefined })}
              >
                FPS 따르기
              </button>
              <label>
                시작 소리
                <select
                  value={current.sound ?? ''}
                  onChange={(e) => geometry({ sound: e.target.value || undefined })}
                >
                  <option value="">없음</option>
                  {current.sound && !sounds.some((f) => f.path === current.sound) && (
                    <option value={current.sound}>누락 · {current.sound}</option>
                  )}
                  {sounds.map((f) => (
                    <option key={f.id} value={f.path}>
                      {f.path}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="artRow">
              <label>
                미리 볼 동작
                <select
                  value={action ?? ''}
                  onChange={(e) => {
                    stop()
                    filterBy((e.target.value || undefined) as Action | undefined)
                  }}
                >
                  <option value="">전체 · walk</option>
                  {Object.entries(actions)
                    .filter(([k]) => d.frames.some((f) => f.action === k))
                    .map(([k, v]) => (
                      <option key={k} value={k}>
                        {v} · {k}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                재생 속도
                <select value={speed} onChange={(e) => rate(+e.target.value)}>
                  {[1, 0.5, 0.25].map((n) => (
                    <option key={n} value={n}>
                      {n}배
                    </option>
                  ))}
                </select>
              </label>
              <small>전체는 모든 프레임을 순서대로 재생해요. 동작 이름은 Lua의 clips에서 선택하세요.</small>
            </div>
          </details>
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
                onClick={() => selectFrame(i)}
              >
                <Picture bytes={f.bytes} />
                {i + 1}
                {f.action ? ' ' + actions[f.action] : ''}
                {f.sound ? ' ♪' : ''}
                {f.durationMs ? ' ' + f.durationMs + 'ms' : ''}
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
            <button onClick={() => openImage('import')}>
              <ImagePlus />
              이미지로 추가
            </button>
          </div>
        </>
      )}
    </>
  )
}
