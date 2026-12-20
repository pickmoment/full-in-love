import { useLayoutEffect, useRef } from 'react'
import type { Bytes } from '../project/model.ts'
import { raster, type Raster } from '../project/png.ts'
export function draw(canvas: HTMLCanvasElement, r: Raster) {
  canvas
    .getContext('2d')!
    .putImageData(new ImageData(new Uint8ClampedArray(r.data.buffer), r.width, r.height), 0, 0)
}
export function Picture({ bytes }: { bytes: Bytes }) {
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
