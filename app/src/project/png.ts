import { convertIndexedToRgb, decode, encode, hasPngSignature } from 'fast-png'
import type { Bytes } from './model.ts'

export type Raster = { width: number; height: number; data: Bytes }
export type Point = { x: number; y: number }
export const maxEdge = 8192,
  maxPixels = 4194304

export function dimensions(w: number, h: number, count = 1) {
  if (![w, h, count].every((n) => Number.isSafeInteger(n) && n > 0))
    throw Error('크기는 양의 정수여야 합니다.')
  const limit = Math.min(Math.floor(maxEdge / w), Math.floor(maxPixels / (w * h)))
  if (h > maxEdge || count > limit)
    throw Error(
      `${w * count}×${h} · 한 변 ${maxEdge}px, 총 ${maxPixels}픽셀까지 지원합니다.` +
        (count > 1 ? ` 프레임을 ${count - limit}장 줄이세요.` : ''),
    )
}
export function blank(width = 32, height = 32): Raster {
  dimensions(width, height)
  return { width, height, data: new Uint8Array(width * height * 4) }
}
export function png(r: Raster): Bytes {
  dimensions(r.width, r.height)
  return new Uint8Array(encode({ ...r, depth: 8, channels: 4 }))
}
export function raster(bytes: Bytes): Raster {
  if (!bytes || bytes.length < 33 || !hasPngSignature(bytes)) throw Error('PNG 서명이 없습니다.')
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length)
  const width = view.getUint32(16),
    height = view.getUint32(20)
  dimensions(width, height)
  try {
    if (view.getUint32(12) !== 0x49484452 || view.getUint32(bytes.length - 8) !== 0x49454e44) throw Error()
    const d = decode(bytes, { checkCrc: true })
    if (d.width !== width || d.height !== height) throw Error()
    const indexed = d.palette && bytes[25] === 3
    const samples = indexed ? convertIndexedToRgb(d) : d.data
    const channels = indexed ? d.palette![0].length : d.channels
    const depth = indexed ? 8 : d.depth
    if (depth === 8 && channels === 4) return { width, height, data: new Uint8Array(samples) }
    const image = blank(width, height)
    const max = (1 << depth) - 1
    const byte = (sample: number) => Math.round((sample * 255) / max)
    for (let i = 0; i < width * height; i++) {
      const k = i * channels
      const r =
        depth < 8
          ? (samples[
              Math.floor(i / width) * Math.ceil((width * depth) / 8) + Math.floor(((i % width) * depth) / 8)
            ] >>
              (8 - depth - (((i % width) * depth) % 8))) &
            max
          : samples[k]
      const g = channels >= 3 ? samples[k + 1] : r,
        b = channels >= 3 ? samples[k + 2] : r
      const transparent =
        d.transparency &&
        d.transparency[0] === r &&
        (channels === 1 || (d.transparency[1] === g && d.transparency[2] === b))
      image.data.set(
        [
          byte(r),
          byte(g),
          byte(b),
          channels % 2 === 0 ? byte(samples[k + channels - 1]) : transparent ? 0 : 255,
        ],
        4 * i,
      )
    }
    return image
  } catch {
    throw Error(`PNG 손상 또는 지원하지 않는 형식 · ${width}×${height}`)
  }
}
export function brushBounds(r: Raster, center: Point, size: number) {
  const offset = Math.floor((size - 1) / 2)
  const left = center.x - offset,
    top = center.y - offset
  return {
    left: Math.max(0, left),
    right: Math.min(r.width - 1, left + size - 1),
    top: Math.max(0, top),
    bottom: Math.min(r.height - 1, top + size - 1),
  }
}
function paintRow(r: Raster, y: number, left: number, right: number, color: number[]) {
  for (let x = left; x <= right; x++) r.data.set(color, 4 * (y * r.width + x))
}
export function line(r: Raster, start: Point, end: Point, color: number[], size = 1) {
  const dx = end.x - start.x,
    dy = end.y - start.y
  const steps = Math.max(1, Math.abs(dx), Math.abs(dy))
  for (let i = 0; i <= steps; i++) {
    const x = Math.round(start.x + (dx * i) / steps),
      y = Math.round(start.y + (dy * i) / steps)
    const { left, right, top, bottom } = brushBounds(r, { x, y }, size)
    for (let row = top; row <= bottom; row++) paintRow(r, row, left, right, color)
  }
}
export function shape(
  r: Raster,
  start: Point,
  end: Point,
  color: number[],
  kind: 'rectangle' | 'ellipse',
  filled: boolean,
) {
  const left = Math.min(start.x, end.x),
    right = Math.max(start.x, end.x),
    top = Math.min(start.y, end.y),
    bottom = Math.max(start.y, end.y)
  const centerX = (left + right) / 2,
    centerY = (top + bottom) / 2,
    radiusX = (right - left + 1) / 2,
    radiusY = (bottom - top + 1) / 2,
    centerHalfX = centerX - Math.floor(centerX),
    centerHalfY = centerY - Math.floor(centerY)
  function span(y: number) {
    if (kind === 'rectangle') return { left, right }
    const normalizedY = Math.max(0, Math.abs(y - centerY) - centerHalfY) / (radiusY - centerHalfY)
    const half = centerHalfX + (radiusX - centerHalfX) * Math.sqrt(1 - normalizedY * normalizedY)
    return { left: Math.ceil(centerX - half), right: Math.floor(centerX + half) }
  }
  let previous = span(top)
  let current = previous
  for (let y = top; y <= bottom; y++) {
    const next = y < bottom ? span(y + 1) : current
    if (y >= 0 && y < r.height) {
      const first = Math.max(0, current.left),
        last = Math.min(r.width - 1, current.right)
      if (filled || y === top || y === bottom) paintRow(r, y, first, last, color)
      else {
        // The outline contains the pixels touching the exterior on any of their four sides.
        const innerLeft = Math.max(current.left + 1, previous.left, next.left),
          innerRight = Math.min(current.right - 1, previous.right, next.right)
        paintRow(r, y, first, Math.min(last, innerLeft - 1), color)
        paintRow(r, y, Math.max(first, innerLeft, innerRight + 1), last, color)
      }
    }
    previous = current
    current = next
  }
}
export function fill(r: Raster, p: Point, color: number[]) {
  const pixels = new Uint32Array(r.data.buffer, r.data.byteOffset, r.width * r.height)
  const at = p.y * r.width + p.x,
    from = pixels[at],
    to = new Uint32Array(new Uint8Array(color).buffer)[0]
  if (from === to) return
  const queue = new Uint32Array(pixels.length)
  let end = 0
  function push(index: number) {
    if (pixels[index] === from) {
      pixels[index] = to
      queue[end++] = index
    }
  }
  push(at)
  for (let i = 0; i < end; i++) {
    const n = queue[i]
    if (n % r.width) push(n - 1)
    if (n % r.width !== r.width - 1) push(n + 1)
    push(n - r.width)
    push(n + r.width)
  }
}
