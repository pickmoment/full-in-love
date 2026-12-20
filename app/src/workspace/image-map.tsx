import { useEffect, useLayoutEffect, useRef, type RefObject, type PointerEvent } from 'react'
import type { Raster } from '../project/png.ts'

export function ImageMap({
  image,
  paper,
  canvas,
  zoom,
}: {
  image: Raster
  paper: RefObject<HTMLDivElement | null>
  canvas: RefObject<HTMLCanvasElement | null>
  zoom: number
}) {
  const preview = useRef<HTMLCanvasElement>(null)
  const visible = useRef<HTMLSpanElement>(null)
  const scale = Math.min(148 / image.width, 96 / image.height)
  // Read the full-resolution canvas after Paint has refreshed the committed frame.
  useEffect(() => {
    const c = preview.current!,
      source = canvas.current!
    const ctx = c.getContext('2d')!
    ctx.imageSmoothingEnabled = false
    ctx.clearRect(0, 0, c.width, c.height)
    ctx.drawImage(source, 0, 0, c.width, c.height)
  }, [canvas, image])
  useLayoutEffect(() => {
    const scroll = paper.current!,
      source = canvas.current!,
      indicator = visible.current!
    const draw = () => {
      const view = scroll.getBoundingClientRect(),
        r = source.getBoundingClientRect()
      const left = Math.max(0, view.left - r.left),
        top = Math.max(0, view.top - r.top)
      const right = Math.min(r.width, view.left + scroll.clientWidth - r.left)
      const bottom = Math.min(r.height, view.top + scroll.clientHeight - r.top)
      Object.assign(indicator.style, {
        left: (100 * left) / r.width + '%',
        top: (100 * top) / r.height + '%',
        width: (100 * (right - left)) / r.width + '%',
        height: (100 * (bottom - top)) / r.height + '%',
      })
    }
    const observer = new ResizeObserver(draw)
    observer.observe(scroll)
    observer.observe(source)
    scroll.addEventListener('scroll', draw)
    draw()
    return () => {
      observer.disconnect()
      scroll.removeEventListener('scroll', draw)
    }
  }, [paper, canvas, zoom])
  function navigate(e: PointerEvent<HTMLButtonElement>) {
    if (e.type === 'pointerdown') {
      if (e.button !== 0) return
      e.currentTarget.setPointerCapture(e.pointerId)
    } else if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
    const scroll = paper.current!,
      view = scroll.getBoundingClientRect()
    const r = canvas.current!.getBoundingClientRect(),
      map = preview.current!.getBoundingClientRect()
    scroll.scrollBy(
      r.left - view.left + ((e.clientX - map.left) / map.width) * r.width - scroll.clientWidth / 2,
      r.top - view.top + ((e.clientY - map.top) / map.height) * r.height - scroll.clientHeight / 2,
    )
  }
  return (
    <button
      type="button"
      className="imageMap"
      aria-label="전체 그림에서 이동"
      title="이동할 곳을 누르거나 방향키로 움직이세요."
      onPointerDown={navigate}
      onPointerMove={navigate}
      onKeyDown={(e) => {
        if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return
        e.preventDefault()
        paper.current?.scrollBy(
          64 * (Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft')),
          64 * (Number(e.key === 'ArrowDown') - Number(e.key === 'ArrowUp')),
        )
      }}
    >
      <canvas
        ref={preview}
        className="checker"
        aria-hidden
        width={Math.max(2, Math.round(image.width * scale))}
        height={Math.max(2, Math.round(image.height * scale))}
      />
      <span ref={visible} aria-hidden />
    </button>
  )
}
