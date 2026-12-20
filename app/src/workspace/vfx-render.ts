import { pose, visual, rgb, type Layer } from '../project/vfx.ts'
import { outlines } from '../project/vfx-runtime.ts'
import type { Project, Bytes } from '../project/model.ts'
import { raster } from '../project/png.ts'
import { readArt } from '../project/art.ts'

type Sprite = { image: HTMLCanvasElement; frames: number; fps: number; loop: boolean }
const cache = new WeakMap<Bytes, HTMLCanvasElement>()
export function imagesFor(p: Project, paths: string[]) {
  const images = new Map<string, Sprite>()
  for (const path of new Set(paths)) {
    if (!path) continue
    const entry = p.files.find((f) => f.path === path)
    if (!entry) continue
    const a = p.assets.find((a) => a.outputPaths[0] === path && a.sourcePaths[0].endsWith('/animation.json'))
    const art = a
      ? readArt(
          p,
          p.files.find((f) => f.path === a.sourcePaths[0])!,
        )
      : undefined
    let image = cache.get(entry.data)
    if (!image) {
      const r = raster(entry.data)
      image = document.createElement('canvas')
      image.width = r.width
      image.height = r.height
      image
        .getContext('2d')!
        .putImageData(
          new ImageData(
            new Uint8ClampedArray(r.data.buffer, r.data.byteOffset, r.data.length),
            r.width,
            r.height,
          ),
          0,
          0,
        )
      cache.set(entry.data, image)
    }
    images.set(path, {
      image,
      frames: art?.kind === 'animation' ? art.frames.length : 1,
      fps: art?.kind === 'animation' ? art.fps : 1,
      loop: art?.kind === 'animation' ? art.loop : false,
    })
  }
  return images
}
type Ctx = CanvasRenderingContext2D
function disc(ctx: Ctx, r: number, stroke = false) {
  ctx.beginPath()
  ctx.arc(0, 0, r, 0, Math.PI * 2)
  if (stroke) ctx.stroke()
  else ctx.fill()
}
function polygon(ctx: Ctx, points: number[], size: number, stroke = false) {
  ctx.beginPath()
  for (let j = 0; j < points.length; j += 2) ctx.lineTo(points[j] * size, points[j + 1] * size)
  ctx.closePath()
  if (stroke) ctx.stroke()
  else ctx.fill()
}
const colors = (l: Layer) => {
  const a = rgb(l.color),
    b = rgb(l.endColor)
  return (u: number) => 'rgb(' + a.map((v, i) => Math.round((v + (b[i] - v) * u) * 255)).join(',') + ')'
}
function picture(ctx: Ctx, l: Layer, t: number, s: number, sprite?: Sprite) {
  const shape = l.shape
  if (shape === 'glow' || shape === 'smoke') {
    const n = shape === 'glow' ? 10 : 4,
      alpha = ctx.globalAlpha
    for (let j = n; j > 0; j--) {
      ctx.globalAlpha = alpha * (1 - j / (n + 1)) * 0.42
      disc(ctx, (s * 0.5 * j) / n)
    }
  } else if (shape === 'dot') disc(ctx, s * 0.5)
  else if (shape === 'ring' || shape === 'glyph') {
    ctx.lineWidth = Math.max(1, s * 0.018)
    disc(ctx, s * 0.5, true)
    if (shape === 'glyph') {
      disc(ctx, s * 0.42, true)
      ctx.lineWidth = 0.012 * s
      polygon(ctx, outlines.glyph, s, true)
    }
  } else if (shape === 'sprite' && sprite) {
    const { image, frames, fps, loop } = sprite
    const i = Math.floor(t * fps),
      f = loop ? i % frames : Math.min(i, frames - 1)
    const w = image.width / frames,
      h = image.height,
      scale = s / Math.max(w, h)
    ctx.drawImage(image, f * w, 0, w, h, (-w * scale) / 2, (-h * scale) / 2, w * scale, h * scale)
  } else if (outlines[shape]) polygon(ctx, outlines[shape], s)
}
function stage(ctx: Ctx, background: string, clock: number, sprite?: Sprite) {
  if (sprite) {
    ctx.drawImage(sprite.image, 0, 0, sprite.image.width / sprite.frames, sprite.image.height, 0, 0, 640, 360)
    return
  }
  if (background === 'checker') {
    ctx.fillStyle = '#33354a'
    ctx.fillRect(0, 0, 640, 360)
    ctx.fillStyle = '#42455a'
    for (let y = 0; y < 360; y += 20)
      for (let x = y % 40 ? 0 : 20; x < 640; x += 40) ctx.fillRect(x, y, 20, 20)
    return
  }
  if (background === 'dark' || background === 'light') {
    ctx.fillStyle = background === 'dark' ? '#0b0d17' : '#edece4'
    ctx.fillRect(0, 0, 640, 360)
    return
  }
  const sky = ctx.createLinearGradient(0, 0, 0, 360)
  sky.addColorStop(0, '#13172f')
  sky.addColorStop(0.7, '#454374')
  sky.addColorStop(1, '#222939')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, 640, 360)
  for (let i = 0; i < 70; i++) {
    ctx.fillStyle = i % 3 ? '#898bb4' : '#d4cefa'
    ctx.fillRect((i * 173 + clock * 14) % 655, (i * i * 53) % 180, 2, 2)
  }
  ctx.save()
  ctx.translate(521, 66)
  ctx.fillStyle = '#e9ddbe'
  disc(ctx, 26)
  ctx.fillStyle = '#292a50'
  ctx.translate(-9, -6)
  disc(ctx, 25)
  ctx.restore()
  for (let j = 0; j < 2; j++) {
    ctx.fillStyle = j ? '#181d38' : '#292b52'
    for (let x = 0; x < 640; x += 8) {
      const h = Math.round(7 + Math.sin(x * 0.018 + j * 4) * 3 + Math.cos(x * 0.04) * 1.5 + j * 4) * 8 + 126
      ctx.fillRect(x, h, 8, 360 - h)
    }
  }
  for (let i = 0; i < 18; i++) {
    const x = (i * 117) % 640
    if (x > 220 && x < 420) continue
    const h = 60 + ((i * 23) % 84)
    ctx.fillStyle = i % 3 ? '#111831' : '#141d36'
    for (let y = 0; y < h; y += 8) ctx.fillRect(x - y * 0.23, 280 - h + y, 6 + y * 0.46, 8)
  }
  ctx.fillStyle = '#101528'
  ctx.fillRect(0, 277, 640, 83)
  ctx.fillStyle = '#456478'
  ctx.fillRect(0, 276, 640, 5)
  ctx.fillStyle = '#23334c'
  ctx.fillRect(0, 281, 640, 12)
  for (let i = 0; i < 32; i++) ctx.fillRect((i * 37) % 640, 294 + ((i * 19) % 64), 18, 3)
}
export function drawVfx(
  canvas: HTMLCanvasElement,
  layers: Layer[],
  loop: boolean,
  time: number,
  origin: { x: number; y: number },
  background: string,
  images: Map<string, Sprite>,
  motion: number,
  elapsed = time,
) {
  const ctx = canvas.getContext('2d')!
  ctx.save()
  ctx.imageSmoothingEnabled = false
  ctx.fillStyle = '#0c0e1c'
  ctx.fillRect(0, 0, 640, 360)
  let x = 0,
    y = 0,
    z = 1,
    clock = time
  for (const l of layers) {
    const t = time - l.start
    if (l.shape === 'slow') clock -= Math.min(l.life, Math.max(0, t)) * l.strength
    if (t < 0 || t >= l.life) continue
    const a = l.strength * (1 - t / l.life) * motion
    if (l.shape === 'shake') {
      x += Math.sin(123 * t) * a * 18
      y += Math.sin(173 * t) * a * 14
    }
    if (l.shape === 'zoom') z += a * 0.42
  }
  ctx.translate(x + 320 * (1 - z), y + 180 * (1 - z))
  ctx.scale(z, z)
  stage(ctx, background, clock, images.get(background))
  for (const l of layers) {
    const clock = loop && l.emit > 0 ? elapsed : time
    if (!visual(l.shape) || clock < l.start) continue
    ctx.globalCompositeOperation = l.add ? 'lighter' : 'source-over'
    const color = colors(l)
    for (let i = 0; i < l.count; i++)
      for (let j = l.trail; j >= 0; j--) {
        const p = pose(l, i, clock - j * 0.022, loop)
        if (!p || p.size < 0.01 || p.alpha <= 0) continue
        ctx.save()
        ctx.translate(origin.x + p.x, origin.y + p.y)
        ctx.rotate(p.angle)
        ctx.fillStyle = ctx.strokeStyle = color(p.u)
        ctx.globalAlpha = p.alpha * 0.54 ** j
        picture(ctx, l, p.t, p.size, images.get(l.sprite))
        ctx.restore()
      }
  }
  ctx.restore()
  ctx.save()
  for (const l of layers) {
    const u = (time - l.start) / l.life
    if (l.shape === 'flash' && u >= 0 && u < 1) {
      ctx.fillStyle = colors(l)(u)
      ctx.globalAlpha = (l.opacity + (l.endOpacity - l.opacity) * u) * motion
      ctx.fillRect(0, 0, 640, 360)
    }
  }
  ctx.restore()
}
