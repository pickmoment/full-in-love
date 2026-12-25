import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import {
  Move,
  Paintbrush,
  PaintBucket,
  ShieldPlus,
  ShieldOff,
  ImagePlus,
  DoorOpen,
  Flag,
  Scan,
  Trash2,
} from 'lucide-react'
import { groupFor, indexAt, readStrip, sourceFiles, type Strip } from '../project/art.ts'
import { raster, type Point } from '../project/png.ts'
import type { Entry, Project } from '../project/model.ts'
import {
  cell,
  view,
  limits,
  palette,
  paintWorld,
  terrainFor,
  spriteInfo,
  cameraAt,
  worldDependencies,
  type Brush,
  type Placement,
  type World,
  type Tile,
} from '../project/world.ts'
import { NumberField } from './number.tsx'
import { DoorRoutes } from './door-routes.tsx'
import './world.css'

const modes = {
  paint: ['칠하기', Paintbrush],
  fill: ['채우기', PaintBucket],
  block: ['충돌 추가', ShieldPlus],
  clear: ['충돌 해제', ShieldOff],
  object: ['그림 배치', ImagePlus],
  start: ['시작점', Flag],
  exit: ['출입구', DoorOpen],
  camera: ['카메라', Scan],
  move: ['화면 이동', Move],
} as const
type Mode = keyof typeof modes
type Stroke = {
  id: number
  original: World
  next: World
  from: Point
  last?: Point
  offset: Point
  mode: Mode
  index: number
}
const hint: Record<Mode, string> = {
  paint: '드래그로 지형과 기본 충돌을 그립니다. 투명 칸에서는 아래 배경이 보여요.',
  fill: '같은 지형으로 이어진 칸을 상하좌우로 채웁니다.',
  block: '지형은 그대로 두고 빨간 칸을 통행 금지로 만듭니다.',
  clear: '드래그한 칸을 지나갈 수 있게 합니다.',
  object: '그림을 추가한 뒤 캔버스에서 끌어 옮기세요. 배경은 지형 아래에 놓입니다.',
  exit: '칸을 눌러 출입구를 만들고 월드를 연결하거나 Lua에서 읽을 도착지 이름을 입력하세요.',
  camera: '누른 곳을 중심으로 게임에 처음 보일 영역을 정합니다.',
  start: '첫 위치로 쓸 칸을 누르세요. Lua에서 world.start.x와 world.start.y를 읽을 수 있어요.',
  move: '확대한 지도를 드래그해 둘러보세요. 마우스 가운데 버튼으로도 이동합니다.',
}

function range(min: number, max: number) {
  return {
    min,
    max,
    step: 1,
    accepts: (n: number) => Number.isInteger(n) && n >= min && n <= max,
    message: `${min}~${max} 정수`,
  }
}
const cache = new WeakMap<Entry, HTMLCanvasElement>()
function readImage(f: Entry) {
  const prev = cache.get(f)
  if (prev) return prev
  const { width, height, data } = raster(f.data)
  const node = document.createElement('canvas')
  node.width = width
  node.height = height
  node.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(data.buffer), width, height), 0, 0)
  cache.set(f, node)
  return node
}
type Images = Map<string, HTMLCanvasElement>
function tileImage(t: Tile, images: Images) {
  const src = images.get(t.path)
  if (src && src.width >= (t.column + 1) * t.size && src.height >= (t.row + 1) * t.size) return src
}
function stamps(data: World, images: Images) {
  return data.tiles.map((t, i) => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = cell
    const c = canvas.getContext('2d')!
    const src = tileImage(t, images)
    c.imageSmoothingEnabled = false
    if (src) c.drawImage(src, t.column * t.size, t.row * t.size, t.size, t.size, 0, 0, cell, cell)
    else if (i > 0) {
      c.fillStyle = palette[i].color
      c.fillRect(0, 0, cell, cell)
      for (const [x, y, w, h, color] of palette[i].marks) {
        c.fillStyle = color
        c.fillRect(x, y, w, h)
      }
    }
    return canvas
  })
}
type Clips = Map<string, { doc: Strip; index: number }>
function rect(o: Placement, images: Images, clips: Clips) {
  const img = images.get(o.path)
  const clip = o.animated ? clips.get(o.path) : undefined
  const width = clip?.doc.w ?? (img ? img.width / o.frames : 32),
    height = clip?.doc.h ?? img?.height ?? 32
  const pivot =
    clip && o.role === 'character'
      ? (clip.doc.frames[clip.index].pivot ?? { x: width / 2, y: height })
      : undefined
  return {
    x: o.x - (pivot?.x ?? o.pivotX) * o.scale,
    y: o.y - (pivot?.y ?? o.pivotY) * o.scale,
    w: width * o.scale,
    h: height * o.scale,
    sx: (clip?.index ?? 0) * width,
    width,
    height,
  }
}

function drawGround(c: CanvasRenderingContext2D, d: World, tiles: HTMLCanvasElement[]) {
  d.terrain.forEach((line, j) => {
    for (let i = 0; i < line.length; i++) c.drawImage(tiles[Number(line[i])], i * cell, j * cell)
  })
}
function draw(
  canvas: HTMLCanvasElement,
  d: World,
  images: Images,
  tiles: HTMLCanvasElement[],
  clips: Clips,
  terrain: HTMLCanvasElement | undefined,
  selected: number,
  grid: boolean,
  collision: boolean,
  frame: boolean,
) {
  const c = canvas.getContext('2d')!
  c.imageSmoothingEnabled = false
  c.fillStyle = '#252535'
  c.fillRect(0, 0, canvas.width, canvas.height)
  function objects(role: Placement['role']) {
    d.objects.forEach((o) => {
      if (o.role !== role) return
      const { x, y, w, h, sx, width, height } = rect(o, images, clips)
      const src = images.get(o.path)
      if (src) c.drawImage(src, sx, 0, width, height, x, y, w, h)
      else {
        c.fillStyle = '#c24661'
        c.fillRect(x, y, w, h)
      }
    })
  }
  objects('background')
  if (terrain) c.drawImage(terrain, 0, 0)
  else drawGround(c, d, tiles)
  objects('character')
  if (collision) {
    c.fillStyle = '#dd214284'
    d.blocked.forEach((line, j) => {
      for (let i = 0; i < line.length; i++)
        if (line[i] === '1') c.fillRect(i * cell + 1, j * cell + 1, cell - 2, cell - 2)
    })
  }
  if (grid) {
    c.beginPath()
    for (let i = 1; i < d.cols; i++) {
      c.moveTo(i * cell + 0.5, 0)
      c.lineTo(i * cell + 0.5, canvas.height)
    }
    for (let j = 1; j < d.rows; j++) {
      c.moveTo(0, j * cell + 0.5)
      c.lineTo(canvas.width, j * cell + 0.5)
    }
    c.lineWidth = 1
    c.strokeStyle = '#15172744'
    c.stroke()
  }
  if (frame) {
    c.fillStyle = '#10101866'
    c.beginPath()
    c.rect(0, 0, canvas.width, canvas.height)
    c.rect(d.camera.x, d.camera.y, view.width, view.height)
    c.fill('evenodd')
    c.strokeStyle = '#fff4d1'
    c.lineWidth = 2
    c.strokeRect(d.camera.x + 1, d.camera.y + 1, view.width - 2, view.height - 2)
  }
  c.lineWidth = 3
  if (d.objects[selected]) {
    const { x, y, w, h } = rect(d.objects[selected], images, clips)
    c.strokeStyle = '#ff95b7'
    c.strokeRect(x, y, w, h)
  }
  c.textAlign = 'center'
  c.font = 'bold 15px sans-serif'
  for (const [i, p] of [...d.exits, d.start].entries()) {
    const isStart = i === d.exits.length
    c.fillStyle = isStart ? '#ffd967' : '#beacff'
    c.strokeStyle = '#251c3e'
    c.beginPath()
    c.arc(p.x, p.y, 11, 0, 2 * Math.PI)
    c.fill()
    c.stroke()
    c.fillStyle = '#241c37'
    c.fillText(isStart ? 'S' : String(i + 1), p.x, p.y + 5)
  }
}

export function WorldEditor({
  pathName,
  data,
  change,
  project,
}: {
  pathName: string
  data: World
  change: (next: World) => void
  project: Project
}) {
  const [mode, setMode] = useState<Mode>('paint')
  const [id, setId] = useState(1)
  const [zoom, setZoom] = useState(0)
  const overview = useRef<HTMLCanvasElement>(null)
  const [grid, setGrid] = useState(true)
  const [collision, setCollision] = useState(false)
  const [frame, setFrame] = useState(true)
  const [asset, setAsset] = useState('')
  const [index, setIndex] = useState(0)
  const [gate, setGate] = useState(0)
  const [cursor, setCursor] = useState<Point>()
  const [draft, setDraft] = useState<World>()
  const [size, setSize] = useState({ w: 500, h: 300 })
  const [message, setMessage] = useState('')
  const stroke = useRef<Stroke | undefined>(undefined)
  const paper = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const d = draft ?? data
  const deps = useMemo(() => worldDependencies(data), [data])
  const choices = useMemo(
    () => project.files.filter((f) => f.owner !== 'source' && /\.png$/i.test(f.path)),
    [project],
  )
  const path = choices.some((f) => f.path === asset) ? asset : (choices[0]?.path ?? '')
  const images = useMemo(() => {
    const map: Images = new Map()
    for (const f of choices)
      if (deps.includes(f.path)) {
        try {
          map.set(f.path, readImage(f))
        } catch {
          /* Keep an unreadable source replaceable. */
        }
      }
    return map
  }, [project, data])
  const missing = deps.filter((path) => /\.png$/i.test(path) && !images.has(path))
  const clips = useMemo(() => {
    const map: Clips = new Map()
    for (const path of new Set(data.objects.map((o) => o.path))) {
      const group = groupFor(project, path)
      if (!group?.outputPaths[1] || !images.has(path)) continue
      const doc = readStrip(group, sourceFiles(project, group), false)
      if (doc.kind === 'animation') map.set(path, { doc, index: 0 })
    }
    return map
  }, [data, project, images])
  const tiles = useMemo(() => stamps(data, images), [data, images])
  const selected = Math.min(index, d.objects.length - 1)
  const obj = d.objects[selected]
  const exitIndex = Math.min(gate, d.exits.length - 1)
  const exit = d.exits[exitIndex]
  const tile = d.tiles[id]
  const width = d.cols * cell,
    height = d.rows * cell
  const scale = zoom || Math.min(size.w / width, size.h / height)
  const showHits = collision || mode === 'block' || mode === 'clear'
  const showFrame = frame || mode === 'camera'
  function cancel() {
    stroke.current = undefined
    setDraft(undefined)
  }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cancel()
    }
    window.addEventListener('keydown', key)
    window.addEventListener('blur', cancel)
    return () => {
      window.removeEventListener('keydown', key)
      window.removeEventListener('blur', cancel)
    }
  }, [])
  useLayoutEffect(() => {
    const root = paper.current!
    const observer = new ResizeObserver(() => {
      setSize({ w: Math.max(1, root.clientWidth - 2), h: Math.max(1, root.clientHeight - 2) })
    })
    observer.observe(root)
    return () => observer.disconnect()
  }, [])
  // Keep animation time out of React state. Cache terrain only while playing and
  // redraw the canvas only when a frame changes, without rebuilding the controls.
  useLayoutEffect(() => {
    const active = [...clips].filter(
      ([path, clip]) => clip.doc.frames.length > 1 && d.objects.some((o) => o.path === path && o.animated),
    )
    let terrain: HTMLCanvasElement | undefined
    const render = () =>
      draw(
        canvas.current!,
        d,
        images,
        tiles,
        clips,
        terrain,
        mode === 'object' ? selected : -1,
        grid,
        showHits,
        showFrame,
      )
    if (!active.length || draft) {
      render()
      return
    }
    terrain = document.createElement('canvas')
    terrain.width = width
    terrain.height = height
    drawGround(terrain.getContext('2d')!, d, tiles)
    for (const [, clip] of active) clip.index = 0
    render()
    const start = performance.now()
    let request = 0
    function tick(now: number) {
      let changed = false,
        keep = false
      const time = Math.max(0, (now - start) / 1000)
      for (const [, clip] of active) {
        const index = indexAt(clip.doc, time)
        if (index !== clip.index) {
          clip.index = index
          changed = true
        }
        if (clip.doc.loop || index < clip.doc.frames.length - 1) keep = true
      }
      if (changed) render()
      if (keep) request = requestAnimationFrame(tick)
    }
    request = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(request)
  }, [d, draft, images, tiles, clips, width, height, mode, selected, grid, showHits, showFrame])
  const miniScale = Math.min(144 / width, 80 / height)
  useLayoutEffect(() => {
    const mini = overview.current
    if (!mini) return
    const root = paper.current!
    const c = mini.getContext('2d')!
    function show() {
      const w = mini!.width,
        h = mini!.height
      c.drawImage(canvas.current!, 0, 0, w, h)
      const sx = w / (width * scale),
        sy = h / (height * scale)
      c.strokeStyle = '#ffffff'
      c.lineWidth = 1.5
      c.strokeRect(
        root.scrollLeft * sx + 1,
        root.scrollTop * sy + 1,
        Math.min(w, root.clientWidth * sx) - 2,
        Math.min(h, root.clientHeight * sy) - 2,
      )
    }
    show()
    root.addEventListener('scroll', show)
    return () => root.removeEventListener('scroll', show)
  }, [d, images, tiles, mode, selected, grid, showHits, showFrame, size, scale, width, height])
  function point(e: PointerEvent<HTMLCanvasElement>) {
    const b = e.currentTarget.getBoundingClientRect()
    return {
      x: Math.floor(((e.clientX - b.left) * width) / b.width),
      y: Math.floor(((e.clientY - b.top) * height) / b.height),
    }
  }
  function hit(p: Point) {
    return p.x >= 0 && p.x < width && p.y >= 0 && p.y < height
  }
  function begin(e: PointerEvent<HTMLCanvasElement>) {
    if (stroke.current || e.button > 1) return
    const at = point(e)
    if (!hit(at)) return
    const action = e.button === 1 ? 'move' : mode
    let index = -1
    if (action === 'object') {
      for (const role of ['character', 'background']) {
        index = data.objects.findLastIndex((o) => {
          if (o.role !== role) return false
          const b = rect(o, images, clips)
          return at.x >= b.x && at.x < b.x + b.w && at.y >= b.y && at.y < b.y + b.h
        })
        if (index >= 0) break
      }
      if (index < 0) return
      setIndex(index)
    }
    const root = paper.current!
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    stroke.current = {
      id: e.pointerId,
      original: data,
      next: data,
      mode: action,
      from: at,
      index,
      offset: { x: root.scrollLeft + e.clientX, y: root.scrollTop + e.clientY },
    }
    move(e)
  }
  function move(e: PointerEvent<HTMLCanvasElement>) {
    const s = stroke.current
    const p = point(e)
    const x = Math.floor(p.x / cell),
      y = Math.floor(p.y / cell)
    setCursor(hit(p) ? { x, y } : undefined)
    if (!s || s.id !== e.pointerId) return
    if (data !== s.original) {
      cancel()
      return
    }
    if (s.mode === 'move') {
      paper.current!.scrollTo(s.offset.x - e.clientX, s.offset.y - e.clientY)
    } else if (hit(p)) {
      const center = { x: x * cell + cell / 2, y: y * cell + cell / 2 }
      if (s.mode === 'object') {
        const item = data.objects[s.index]
        const objects = data.objects.slice()
        objects[s.index] = { ...item, x: item.x + p.x - s.from.x, y: item.y + p.y - s.from.y }
        s.next = { ...data, objects }
      } else if (s.mode === 'camera') {
        s.next = { ...data, camera: cameraAt(data, p.x, p.y) }
      } else if (s.mode === 'start') {
        s.next = { ...data, start: center }
      } else if (s.mode === 'exit') {
        if (e.type === 'pointerdown') {
          const i = data.exits.findIndex((t) => t.x === center.x && t.y === center.y)
          if (i === -1)
            s.next = {
              ...data,
              exits: [...data.exits, { ...center, target: 'room_' + (data.exits.length + 1) }],
            }
          else s.next = data
          setGate(i === -1 ? data.exits.length : i)
        }
      } else if (s.mode !== 'fill' || e.type === 'pointerdown') {
        s.next = paintWorld(s.next, s.mode as Brush, id, x, y, s.last)
        s.last = { x, y }
      }
      setDraft(s.next)
    } else s.last = undefined
    if (e.type === 'pointerup') {
      cancel()
      if (s.next !== data) change(s.next)
    }
  }
  function patch(o: Partial<Placement>) {
    change({ ...data, objects: data.objects.map((v, i) => (i === selected ? { ...v, ...o } : v)) })
  }
  function place(role: Placement['role'], replace = false) {
    try {
      const image = spriteInfo(project, path)
      if (!image) return
      const bg = role === 'background'
      const sprite = {
        path,
        frames: image.frames,
        animated: image.animated,
        pivotX: bg ? 0 : image.width / 2,
        pivotY: bg ? 0 : image.height,
      }
      if (replace) patch(sprite)
      else {
        const item = { ...sprite, role, scale: 1, x: bg ? 0 : data.start.x, y: bg ? 0 : data.start.y }
        setIndex(data.objects.length)
        change({ ...data, objects: [...data.objects, item] })
      }
      setMessage('')
    } catch (e) {
      setMessage(String(e))
    }
  }
  function updateTile(next: Partial<Tile>) {
    change({ ...data, tiles: data.tiles.map((v, i) => (i === id ? { ...v, ...next } : v)) })
  }
  return (
    <div className="worldEditor">
      <div className="artRow worldModes">
        {Object.entries(modes).map(([key, [name, Icon]]) => (
          <button key={key} aria-pressed={mode === key} onClick={() => setMode(key as Mode)}>
            <Icon />
            {name}
          </button>
        ))}
      </div>
      {(mode === 'paint' || mode === 'fill') && (
        <>
          <div className="artRow">
            {palette.map((p, i) => (
              <button key={p.id} aria-pressed={id === i} onClick={() => setId(i)}>
                <span style={{ background: p.color }} className="worldColor" />
                {p.name}
              </button>
            ))}
            <span className="muted">{palette[id].wall ? '통행 금지' : '통행 가능'}</span>
          </div>
          {id > 0 && (
            <details className="worldFold">
              <summary>
                {palette[id].name} 타일 그림 · {tile.path || '기본 무늬'}
              </summary>
              <div className="artRow">
                <select
                  aria-label="타일 그림"
                  value={tile.path}
                  onChange={(e) => updateTile({ path: e.target.value, column: 0, row: 0 })}
                >
                  <option value="">기본 무늬</option>
                  {tile.path && !images.has(tile.path) && (
                    <option value={tile.path}>누락 · {tile.path}</option>
                  )}
                  {choices.map((f) => (
                    <option key={f.id} value={f.path}>
                      {f.path}
                    </option>
                  ))}
                </select>
                {tile.path && (
                  <>
                    <NumberField
                      label="한 칸 px"
                      rule={range(1, 8192)}
                      value={tile.size}
                      save={(size) => updateTile({ size })}
                    />
                    <NumberField
                      label="열"
                      rule={range(0, 8191)}
                      value={tile.column}
                      save={(column) => updateTile({ column })}
                    />
                    <NumberField
                      label="행"
                      rule={range(0, 8191)}
                      value={tile.row}
                      save={(row) => updateTile({ row })}
                    />
                    <small>왼쪽 위는 0열 0행 · 20×20으로 표시</small>
                    {!tileImage(tile, images) && (
                      <span className="warning">그림 밖의 칸이라 기본 무늬로 표시해요.</span>
                    )}
                  </>
                )}
              </div>
            </details>
          )}
        </>
      )}
      {mode === 'object' && (
        <>
          <div className="artRow">
            <select aria-label="월드에 놓을 그림" value={path} onChange={(e) => setAsset(e.target.value)}>
              {choices.map((f) => (
                <option key={f.id}>{f.path}</option>
              ))}
            </select>
            <button disabled={!path} onClick={() => place('character')}>
              캐릭터 추가
            </button>
            <button disabled={!path} onClick={() => place('background')}>
              배경 추가
            </button>
            {!path && <span className="muted">먼저 프로젝트에 PNG 그림을 만드세요.</span>}
          </div>
          {obj && (
            <div className="artRow" key={selected}>
              <select
                aria-label="월드 배치 선택"
                value={selected}
                onChange={(e) => setIndex(Number(e.target.value))}
              >
                {d.objects.map((o, i) => (
                  <option key={i} value={i}>
                    {i + 1} · {o.role === 'background' ? '배경' : '캐릭터'} · {o.path}
                  </option>
                ))}
              </select>
              <NumberField label="X" value={obj.x} save={(x) => patch({ x })} />
              <NumberField label="Y" value={obj.y} save={(y) => patch({ y })} />
              <NumberField label="배율" value={obj.scale} positive save={(scale) => patch({ scale })} />
              {(clips.has(obj.path) || obj.animated) && (
                <label>
                  <input
                    type="checkbox"
                    checked={!!obj.animated}
                    onChange={(e) => {
                      const strip = clips.get(obj.path)?.doc
                      patch({
                        animated: e.target.checked,
                        frames: strip?.frames.length ?? obj.frames,
                        pivotX: strip && obj.role === 'character' ? strip.w / 2 : obj.pivotX,
                        pivotY: strip && obj.role === 'character' ? strip.h : obj.pivotY,
                      })
                    }}
                  />
                  애니메이션 재생
                </label>
              )}
              <button disabled={!path} onClick={() => place(obj.role, true)}>
                다시 연결
              </button>
              <button
                aria-label="월드 배치 삭제"
                onClick={() => change({ ...data, objects: data.objects.filter((_, i) => i !== selected) })}
              >
                <Trash2 />
              </button>
            </div>
          )}
          {message && <div className="readout error">{message}</div>}
        </>
      )}
      {mode === 'exit' && exit && (
        <div className="artRow">
          <select
            aria-label="출입구 선택"
            value={exitIndex}
            onChange={(e) => setGate(Number(e.target.value))}
          >
            {d.exits.map((t, i) => (
              <option key={i} value={i}>
                {i + 1} · {t.x}, {t.y}
              </option>
            ))}
          </select>
          <label>
            도착지
            <input
              type="text"
              maxLength={128}
              value={exit.target}
              onChange={(e) =>
                change({
                  ...data,
                  exits: data.exits.map((v, i) => (i === exitIndex ? { ...v, target: e.target.value } : v)),
                })
              }
            />
          </label>
          <button
            aria-label="출입구 삭제"
            onClick={() => change({ ...data, exits: data.exits.filter((_, i) => i !== exitIndex) })}
          >
            <Trash2 />
          </button>
        </div>
      )}
      {mode === 'exit' && data.exits[exitIndex] && (
        <DoorRoutes
          key={project.revision + ':' + exitIndex}
          project={project}
          world={data}
          path={pathName}
          index={exitIndex}
          change={change}
        />
      )}
      <div className="readout">{hint[mode]}</div>
      <div className="worldPaper" ref={paper}>
        <canvas
          ref={canvas}
          aria-label="월드 캔버스"
          width={width}
          height={height}
          style={{
            width: width * scale,
            height: height * scale,
            cursor: mode === 'move' ? 'grab' : mode === 'object' ? 'move' : 'crosshair',
          }}
          onPointerDown={begin}
          onPointerMove={move}
          onPointerUp={move}
          onPointerCancel={cancel}
          onLostPointerCapture={cancel}
          onPointerLeave={() => setCursor(undefined)}
        />
      </div>
      <div className="artRow">
        {(width * scale > size.w + 2 || height * scale > size.h + 2) && (
          <canvas
            ref={overview}
            aria-label="월드 미니맵"
            title="눌러서 이동"
            className="worldMini"
            width={Math.round(width * miniScale)}
            height={Math.round(height * miniScale)}
            onPointerDown={(e) => {
              const b = e.currentTarget.getBoundingClientRect(),
                root = paper.current!
              root.scrollTo(
                ((e.clientX - b.left) / b.width) * width * scale - root.clientWidth / 2,
                ((e.clientY - b.top) / b.height) * height * scale - root.clientHeight / 2,
              )
            }}
          />
        )}
        <select aria-label="월드 확대율" value={zoom} onChange={(e) => setZoom(Number(e.target.value))}>
          <option value={0}>전체 보기</option>
          {[0.25, 0.5, 1, 2, 4].map((n) => (
            <option key={n} value={n}>
              {n * 100}%
            </option>
          ))}
        </select>
        <label>
          <input type="checkbox" checked={grid} onChange={() => setGrid(!grid)} />
          격자
        </label>
        <label>
          <input
            type="checkbox"
            checked={showHits}
            disabled={mode === 'clear' || mode === 'block'}
            onChange={() => setCollision(!collision)}
          />
          충돌
        </label>
        <label>
          <input
            type="checkbox"
            checked={showFrame}
            disabled={mode === 'camera'}
            onChange={() => setFrame(!frame)}
          />
          게임 영역
        </label>
        <button onClick={() => change({ ...data, camera: cameraAt(data, data.start.x, data.start.y) })}>
          시작점으로 카메라 이동
        </button>
      </div>
      <div className="readout">
        {d.cols}×{d.rows}칸 · {width}×{height}px · 시작 {d.start.x}, {d.start.y} · 카메라 {d.camera.x},{' '}
        {d.camera.y}
        {cursor && d.terrain[cursor.y]?.[cursor.x] && (
          <>
            {' '}
            · {cursor.x}열 {cursor.y}행 {palette[+d.terrain[cursor.y][cursor.x]].name}
            {d.blocked[cursor.y][cursor.x] === '1' ? ' (충돌)' : ''}
          </>
        )}
        {d.blocked[Math.floor(d.start.y / cell)][Math.floor(d.start.x / cell)] === '1' && (
          <div className="warning">시작점이 막혀 있어요. 충돌을 해제하거나 시작점을 옮기세요.</div>
        )}
        {missing.length > 0 && (
          <div className="warning">
            그림 누락 · {missing.join(', ')} · 그림 배치나 타일 그림에서 다시 연결하세요.
          </div>
        )}
      </div>
      <Generator data={data} change={change} />
    </div>
  )
}

function Generator({ data, change }: { data: World; change: (next: World) => void }) {
  return (
    <details className="worldFold">
      <summary>맵 생성 · 크기와 지형 바꾸기</summary>
      <form
        key={[data.cols, data.rows, data.seed, data.preset].join('-')}
        className="artRow"
        onSubmit={(e) => {
          e.preventDefault()
          const form = new FormData(e.currentTarget)
          const land = terrainFor(
            Number(form.get('cols')),
            Number(form.get('rows')),
            Number(form.get('seed')),
            String(form.get('preset')),
          )
          change({
            ...data,
            ...land,
            exits: data.exits.filter((t) => t.x < land.cols * cell && t.y < land.rows * cell),
          })
        }}
      >
        <select aria-label="맵 종류" name="preset" defaultValue={data.preset}>
          <option value="world">섬과 숲</option>
          <option value="dungeon">던전</option>
          <option value="blank">빈 장면</option>
        </select>
        <label>
          가로 칸
          <input
            name="cols"
            type="number"
            min={limits.minCols}
            max={limits.maxCols}
            defaultValue={data.cols}
            required
          />
        </label>
        <label>
          세로 칸
          <input
            name="rows"
            type="number"
            min={limits.minRows}
            max={limits.maxRows}
            defaultValue={data.rows}
            required
          />
        </label>
        <label>
          시드
          <input name="seed" type="number" min="0" max="999999" defaultValue={data.seed} required />
        </label>
        <button>맵 생성</button>
        <small>
          지형·충돌·시작점·카메라를 바꾸고 범위 밖 출입구를 지웁니다. 배치한 그림과 타일 설정은 유지합니다.
        </small>
      </form>
    </details>
  )
}
