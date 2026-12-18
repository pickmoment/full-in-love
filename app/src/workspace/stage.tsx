import { useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { Copy, Trash2 } from 'lucide-react'
import { bounds, groupFor, sourceFiles, readStrip, type Item, type Scene } from '../project/art.ts'
import { raster, type Point } from '../project/png.ts'
import type { Entry, Project } from '../project/model.ts'
import { viewport, type Display } from '../runtime/viewport.ts'
import type { Controls } from './studio.tsx'
import { NumberField } from './number.tsx'

function image(p: Project, f: Entry) {
  const a = groupFor(p, f.path)
  const { width, height, data } = raster(a ? readStrip(a, sourceFiles(p, a), false).frames[0].bytes : f.data)
  const node = document.createElement('canvas')
  node.width = width
  node.height = height
  node.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(data.buffer), width, height), 0, 0)
  return node
}
type Drag = { pointer: number; start: Point; item: Item }
export function Stage({
  tools: t,
  refresh,
  doc,
  p,
  commit,
  error,
  gesture,
  display,
}: Controls & { doc: Scene; p: Project; display: Display }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const drag = useRef<Drag | undefined>(undefined)
  const [draft, setDraft] = useState<Item>()
  const [asset, setAsset] = useState('')
  const [copied, setCopied] = useState('')
  const files = p.files.filter((f) => f.owner !== 'source' && /\.png$/i.test(f.path))
  const resource = files.find((f) => f.id === asset) ?? files[0]
  const { items } = doc
  const selected = items.find((i) => i.id === t.selection) ?? items.at(-1)
  const item = draft ?? selected
  const images = useMemo(() => {
    const map = new Map<string, HTMLCanvasElement>()
    for (const id of new Set(items.map((i) => i.assetId))) {
      const f = p.files.find((f) => f.id === id && f.owner !== 'source' && /\.png$/i.test(f.path))
      if (f)
        try {
          map.set(id, image(p, f))
        } catch {
          /* Keep the placement editable when a user PNG is invalid. */
        }
    }
    return map
  }, [p, items])
  const v = viewport(display)
  const size = (i: Item) => {
    const img = images.get(i.assetId)
    return bounds(i, img?.width ?? 32, img?.height ?? 32)
  }
  const img = item && images.get(item.assetId)
  const path = item && files.find((f) => f.id === item.assetId)?.path
  const coords = item ? item.x + ', ' + item.y : ''
  const sheet = path && groupFor(p, path)?.outputPaths.length === 2
  useLayoutEffect(() => {
    const ctx = ref.current!.getContext('2d')!
    ctx.imageSmoothingEnabled = false
    ctx.fillStyle = '#090910'
    ctx.fillRect(0, 0, display.width, display.height)
    ctx.save()
    ctx.translate(v.left, v.top)
    ctx.scale(v.scale, v.scale)
    ctx.beginPath()
    ctx.rect(0, 0, 640, 360)
    ctx.clip()
    ctx.fillStyle = '#2c2c3b'
    ctx.fillRect(0, 0, 640, 360)
    for (const entry of items) {
      const i = entry.id === draft?.id ? draft : entry
      const { left, top, width, height } = size(i)
      const image = images.get(i.assetId)
      if (image) ctx.drawImage(image, left, top, width, height)
      else {
        ctx.fillStyle = '#be4976'
        ctx.fillRect(left, top, width, height)
        ctx.fillStyle = 'white'
        ctx.fillText('?', left + 5, top + 12)
      }
    }
    if (item) {
      const b = size(item)
      ctx.lineWidth = 2
      ctx.strokeStyle = '#ff99bb'
      ctx.strokeRect(b.left, b.top, b.width, b.height)
      ctx.fillStyle = '#fff'
      ctx.fillRect(item.x - 4, item.y - 4, 8, 8)
    }
    ctx.restore()
  }, [items, item, images, display])
  function point(e: PointerEvent<HTMLCanvasElement>) {
    const b = e.currentTarget.getBoundingClientRect()
    return v.logical(
      ((e.clientX - b.left) * display.width) / b.width,
      ((e.clientY - b.top) * display.height) / b.height,
    )
  }
  function cancel() {
    drag.current = undefined
    gesture.current = undefined
    setDraft(undefined)
  }
  function start(e: PointerEvent<HTMLCanvasElement>) {
    const at = point(e)
    if (!at || e.button !== 0 || gesture.current) return
    const hit = items.findLast((i) => {
      const b = size(i)
      return at.x >= b.left && at.x < b.left + b.width && at.y >= b.top && at.y < b.top + b.height
    })
    if (!hit) return
    t.selection = hit.id
    refresh()
    drag.current = { pointer: e.pointerId, start: at, item: hit }
    gesture.current = cancel
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  function move(e: PointerEvent<HTMLCanvasElement>) {
    const d = drag.current
    if (!d || e.pointerId !== d.pointer) return
    const to = point(e)
    const next = to
      ? { ...d.item, x: d.item.x + Math.round(to.x - d.start.x), y: d.item.y + Math.round(to.y - d.start.y) }
      : draft
    if (e.type === 'pointermove') {
      setDraft(next)
      return
    }
    cancel()
    if (next && (next.x !== d.item.x || next.y !== d.item.y)) change(next)
  }
  function change(next: Item) {
    commit({ ...doc, items: items.map((i) => (i.id === next.id ? next : i)) }, next.id)
  }
  function place(role: Item['role'], old?: Item) {
    if (!resource) return
    try {
      const { width, height } = image(p, resource)
      const bg = role === 'background'
      const next = {
        id: crypto.randomUUID(),
        x: bg ? 0 : 320,
        y: bg ? 0 : 180,
        scale: 1,
        ...old,
        role,
        assetId: resource.id,
        lastPath: resource.path,
        pivotX: bg ? 0 : width / 2,
        pivotY: bg ? 0 : height,
      }
      if (old) change(next)
      else commit({ ...doc, items: bg ? [next, ...items] : [...items, next] }, next.id)
    } catch (e) {
      error(String(e))
    }
  }
  const interrupt = (e: PointerEvent) => {
    if (drag.current?.pointer === e.pointerId) cancel()
  }
  return (
    <>
      <div className="artRow">
        <select
          aria-label="배치할 그림"
          value={resource?.id ?? ''}
          onChange={(e) => setAsset(e.target.value)}
        >
          {files.map((f) => (
            <option key={f.id} value={f.id}>
              {f.path}
            </option>
          ))}
        </select>
        <button disabled={!resource} onClick={() => place('background')}>
          배경 추가
        </button>
        <button disabled={!resource} onClick={() => place('character')}>
          캐릭터 추가
        </button>
        {!resource && <span>에셋에서 PNG를 먼저 만드세요.</span>}
      </div>
      <div className="stage">
        <canvas
          aria-label="장면 캔버스"
          width={display.width}
          height={display.height}
          ref={ref}
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={move}
          onLostPointerCapture={interrupt}
          onPointerCancel={interrupt}
        />
      </div>
      <div className="readout">
        출력 {display.width}×{display.height} · {display.integer ? '정수 Fit' : 'Fit'} {v.scale}×{' '}
        {v.fallback && ' · 소수 축소'} · 여백 {v.left}, {v.top}
      </div>
      {item && (
        <>
          <div className="artRow">
            <select
              aria-label="배치 선택"
              value={item.id}
              onChange={(e) => {
                t.selection = e.target.value
                refresh()
              }}
            >
              {items.map((i, n) => (
                <option key={i.id} value={i.id}>
                  {n + 1} · {files.find((f) => f.id === i.assetId)?.path ?? '누락 · ' + i.lastPath}
                </option>
              ))}
            </select>
            <button disabled={!resource} onClick={() => place(item.role, item)}>
              다시 연결
            </button>
            <button
              aria-label="배치 삭제"
              onClick={() => commit({ ...doc, items: items.filter((i) => i !== selected) }, '')}
            >
              <Trash2 />
            </button>
          </div>
          <div className="artRow" key={item.id}>
            <NumberField label="X" value={item.x} save={(x) => change({ ...item, x })} />
            <NumberField label="Y" value={item.y} save={(y) => change({ ...item, y })} />
            <NumberField
              label="에셋 배율"
              positive
              value={item.scale}
              save={(scale) => change({ ...item, scale })}
            />
            <button
              onClick={() =>
                navigator.clipboard.writeText(coords).then(
                  () => setCopied(coords),
                  (e) => error(String(e)),
                )
              }
            >
              <Copy />
              {copied === coords ? '복사됨' : '좌표 복사'}
            </button>
          </div>
          {img ? (
            <div className="readout">
              원본 {img.width}×{img.height} → 논리 {size(item).width}×{size(item).height} ·{' '}
              {item.role === 'background' ? '왼쪽 위' : '발 중앙'} ({item.pivotX}, {item.pivotY})
            </div>
          ) : (
            <p className="warning">{item.lastPath} 누락 · 위에서 그림을 고른 뒤 다시 연결하세요.</p>
          )}
          <code>
            love.graphics.draw({sheet ? 'sheet, quads[1]' : 'image'}, {coords}, 0, {item.scale}, {item.scale},{' '}
            {item.pivotX}, {item.pivotY})
          </code>
        </>
      )}
      <p className="readout">게임 시작 위치를 바꾸려면 좌표를 복사해 main.lua에 붙여 넣으세요.</p>
    </>
  )
}
