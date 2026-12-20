import { blank, dimensions, png, raster, type Raster } from './png.ts'
import { frame, mapFrameInfo, type Strip } from './art.ts'

export type Size = { width: number; height: number }
export type Sampling = 'auto' | 'nearest'

export function proportionalSize(source: Size, axis: keyof Size, value: number): Size {
  return axis === 'width'
    ? { width: value, height: Math.max(1, Math.round((value * source.height) / source.width)) }
    : { width: Math.max(1, Math.round((value * source.width) / source.height)), height: value }
}

export function longSide(source: Size, value: number) {
  return proportionalSize(source, source.width >= source.height ? 'width' : 'height', value)
}

// Keep aspect rounding from adding padding on the long axis (e.g. 3×2 → 8×5).
function fit(source: Size, target: Size) {
  const byWidth = proportionalSize(source, 'width', target.width)
  if (byWidth.height === target.height) return target
  const byHeight = proportionalSize(source, 'height', target.height)
  if (byHeight.width === target.width) return target
  return byWidth.height < target.height ? byWidth : byHeight
}

export function resample(source: Raster, target: Size, sampling: Sampling = 'auto', levels = 0): Raster {
  const { width, height } = target
  dimensions(width, height)
  if (!levels && width === source.width && height === source.height) return source
  const out = blank(width, height)
  const { width: w, height: h } = fit(source, target)
  const left = Math.floor((width - w) / 2),
    top = Math.floor((height - h) / 2)
  const src = source.data,
    dst = out.data
  const dx = source.width / w,
    dy = source.height / h
  const nearest = sampling === 'nearest' || (dx <= 1 && dy <= 1)
  const step = 255 / (levels - 1)
  for (let y = 0; y < h; y++) {
    const y0 = y * dy,
      y1 = Math.min(source.height, (y + 1) * dy)
    for (let x = 0; x < w; x++) {
      const i = 4 * ((y + top) * width + x + left)
      if (nearest) {
        const j = 4 * (Math.floor((y + 0.5) * dy) * source.width + Math.floor((x + 0.5) * dx))
        dst[i] = src[j]
        dst[i + 1] = src[j + 1]
        dst[i + 2] = src[j + 2]
        dst[i + 3] = src[j + 3]
      } else {
        // Area coverage in premultiplied alpha keeps fine lines and avoids dark transparent edges.
        const x0 = x * dx,
          x1 = Math.min(source.width, (x + 1) * dx)
        let r = 0,
          g = 0,
          b = 0,
          a = 0
        for (let v = Math.floor(y0); v < y1; v++) {
          const row = Math.min(v + 1, y1) - Math.max(v, y0)
          for (let u = Math.floor(x0); u < x1; u++) {
            const j = 4 * (v * source.width + u)
            const weight = src[j + 3] * row * (Math.min(u + 1, x1) - Math.max(u, x0))
            a += weight
            r += src[j] * weight
            g += src[j + 1] * weight
            b += src[j + 2] * weight
          }
        }
        if (a) {
          dst[i] = Math.round(r / a)
          dst[i + 1] = Math.round(g / a)
          dst[i + 2] = Math.round(b / a)
          dst[i + 3] = Math.round(a / (dx * dy))
        }
      }
      if (levels && dst[i + 3]) {
        for (let c = i; c < i + 3; c++) dst[c] = Math.round(Math.round(dst[c] / step) * step)
      }
    }
  }
  return out
}

export function resizeStrip(
  doc: Strip,
  size: Size,
  sampling: Sampling,
  imported?: { image: Raster; index: number; insert: boolean },
) {
  const { width: w, height: h } = size
  dimensions(w, h, doc.frames.length + Number(!!imported?.insert))
  const changed = w !== doc.w || h !== doc.h
  if (!changed && !imported) return doc
  const fitted = fit({ width: doc.w, height: doc.h }, size)
  const frames = doc.frames.map((f, i) => {
    const replace = imported && !imported.insert && imported.index === i
    if (!changed && !replace) return f
    const info = changed
      ? mapFrameInfo(f, (x, y) => ({
          x: Math.floor((w - fitted.width) / 2) + (x * fitted.width) / doc.w,
          y: Math.floor((h - fitted.height) / 2) + (y * fitted.height) / doc.h,
        }))
      : {}
    return { ...f, ...info, bytes: png(replace ? imported.image : resample(raster(f.bytes), size, sampling)) }
  })
  if (imported?.insert) frames.splice(imported.index + 1, 0, frame(png(imported.image)))
  return { ...doc, w, h, frames }
}
