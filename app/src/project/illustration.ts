import { blank, line, shape, type Raster } from './png.ts'

// Render the same small pixel grid for the preview and export. Integer enlargement
// keeps the artwork crisp and lets us change the output size without changing its seed.
export const subjects = {
  background: { name: '배경', styles: ['솔숲 호수', '마을과 산맥', '외딴 섬'], sizes: [1, 2, 4, 6] },
  character: { name: '캐릭터', styles: ['여행자', '기사', '마법사'], sizes: [1, 2, 4] },
  monster: { name: '몬스터', styles: ['뿔 도깨비', '날개 박쥐', '숲 정령'], sizes: [1, 2, 4] },
  icon: { name: '아이콘', styles: ['회복 물약', '별의 검', '마법 수정'], sizes: [1, 2, 4] },
  texture: { name: '반복 무늬', styles: ['풀밭', '벽돌', '물결'], sizes: [1, 2, 4] },
  tileset: { name: '타일셋', styles: ['초원', '단풍 숲', '얼음 계곡'], sizes: [1, 2, 4] },
}
export type Purpose = keyof typeof subjects
export type Design = {
  purpose: Purpose
  style: number
  palette: number
  seed: number
  scale: number
  gear?: number
}
export const themes = ['새벽', '노을', '달밤']
// Sky, horizon, glint, distant ridge, near ridge, forest, outline, accent.
const palettes = [
  ['4da6ca', 'ffe9b3', 'fff8d5', '929bc0', '527799', '234761', '17283e', '43b29a'],
  ['9b65ac', 'ffc58f', 'ffe7a2', 'db7781', '97517b', '5c406d', '33294c', 'fb8757'],
  ['16194b', '5fbfd3', 'ffefb9', '4a70a5', '364779', '243259', '151635', 'afa0fd'],
]
export function designFor(purpose: Purpose): Design {
  return { purpose, style: 0, palette: 0, seed: 17, scale: purpose === 'background' ? 4 : 1 }
}
export function checkDesign(d: Design) {
  if (
    !d ||
    typeof d.purpose !== 'string' ||
    !Object.hasOwn(subjects, d.purpose) ||
    !Number.isInteger(d.style) ||
    !subjects[d.purpose].styles[d.style] ||
    !Number.isInteger(d.palette) ||
    !themes[d.palette] ||
    !subjects[d.purpose].sizes.includes(d.scale) ||
    (d.gear !== undefined && (d.purpose !== 'character' || ![0, 1, 2, 3].includes(d.gear))) ||
    !Number.isInteger(d.seed) ||
    d.seed < 0 ||
    d.seed > 9999
  )
    throw Error('그림 생성 설정을 확인하세요.')
}

type Color = number[]
const rgb = (hex: string) => {
  const n = parseInt(hex, 16)
  return [n >> 16, (n >> 8) & 255, n & 255, 255]
}
const mix = (a: Color, b: Color, k: number) => a.map((v, i) => Math.round(v * (1 - k) + b[i] * k))

function brushes(r: Raster) {
  const rect = (x: number, y: number, w: number, h: number, c: Color) => {
    for (let j = Math.max(y, 0); j < Math.min(y + h, r.height); j++)
      for (let i = Math.max(x, 0); i < Math.min(x + w, r.width); i++) r.data.set(c, 4 * (j * r.width + i))
  }
  const oval = (x: number, y: number, w: number, h: number, c: Color) =>
    shape(r, { x, y }, { x: x + w - 1, y: y + h - 1 }, c, 'ellipse', true)
  const stroke = (x: number, y: number, u: number, v: number, c: Color, size = 1) =>
    line(r, { x, y }, { x: u, y: v }, c, size)
  return { rect, oval, stroke }
}

function landscape(style: number, colors: Color[], roll: (n: number) => number) {
  const r = blank(320, 180)
  const { rect, oval } = brushes(r)
  const [sky, glow, sun, far, near, dark, ink, leaf] = colors
  for (let y = 0; y < 180; y++) {
    const k = Math.min(1, Math.floor(y / 6) / 20)
    rect(0, y, 320, 1, y < 124 ? mix(sky, glow, k) : mix(near, glow, (180 - y) / 72))
  }
  for (let n = 0; n < 72; n++) rect(roll(320), roll(71), 1, 1, sun)
  const sx = 178 + roll(70)
  oval(sx - 17, 35, 35, 35, sun)
  for (let i = 0; i < 14; i++) {
    const x = roll(304),
      y = 20 + roll(65)
    const c = mix(sky, sun, 0.3 + y / 160)
    rect(x, y, 12 + roll(32), 2, c)
    rect(x + 5, y - 2, 7 + roll(12), 2, c)
    rect(x - 8, y + 3, 15, 1, c)
  }
  for (const [i, c] of [far, near, dark].entries()) {
    let x = 0,
      y = 57 + i * 20
    while (x < 320) {
      const span = 22 + roll(40),
        target = 64 + i * 19 + roll(33)
      for (let j = 0; j < span; j++) {
        const top = Math.floor(y + ((target - y) * j) / span) + roll(3)
        rect(x + j, top, 1, 124 - top, c)
      }
      x += span
      y = target
    }
  }
  for (let n = 0; n < 140; n++) {
    const y = 125 + roll(55)
    rect(roll(320), y, 1 + roll(15), 1, mix(glow, near, roll(10) / 10))
    if (n % 3 === 0) rect(sx - 18 + roll(27), y, 4 + roll(14), 1, sun)
  }
  function tree(x: number, base: number, h: number, c: Color) {
    rect(x - 1, base - h, 2, h, c)
    for (let y = 0; y < h - 3; y++) {
      const half = Math.floor(y / 5 + (y % 7) / 2)
      rect(x - half, base - h + y, 2 * half + 1, 1, c)
    }
  }
  if (style === 1) {
    for (let i = 0; i < 18; i++) {
      const x = i * 18 + roll(6),
        h = 9 + roll(18)
      rect(x, 124 - h, 16, h, near)
      for (let j = 0; j < 10; j++) rect(x + 7 - j, 115 - h + j, 2 * j + 2, 1, ink)
      for (let j = 0; j < 3; j++) rect(x + 2 + 5 * j, 127 - h, 2, 4, roll(3) ? sun : dark)
      rect(x + 6, 118, 4, 6, dark)
    }
  } else if (style === 2) {
    oval(89, 137, 84, 12, ink)
    for (let i = 0; i < 11; i++) tree(99 + roll(59), 141, 16 + roll(34), dark)
  } else {
    for (let i = 0; i < 85; i++) tree(roll(320), 124, 6 + roll(17), dark)
  }
  for (let x = 0; x < 320; x++) {
    const edge = Math.min(x, 319 - x)
    const y = 150 + Math.floor(edge / 3) + roll(4)
    rect(x, y, 1, 180 - y, ink)
    if (edge < 67 && roll(4) === 0) tree(x, y + 1, 30 + roll(85 - edge), ink)
    if (roll(4) === 0) rect(x, y + 2, 2, 1, leaf)
  }
  return r
}

// Symmetric silhouettes leave one transparent border on a 32 px sprite.
function sprite(d: Design, colors: Color[], roll: (n: number) => number) {
  const r = blank()
  const { rect, oval, stroke } = brushes(r)
  const [, skin, shine, , shade, , ink, accent] = colors
  const pale = mix(shine, accent, 0.42),
    deep = mix(ink, accent, 0.5)
  const style = d.style
  if (d.purpose === 'icon') {
    if (style === 0) {
      oval(5, 10, 22, 20, ink)
      oval(7, 12, 18, 16, pale)
      rect(11, 5, 10, 10, ink)
      rect(13, 6, 6, 11, pale)
      rect(10, 3, 12, 5, ink)
      rect(12, 3, 8, 3, skin)
      oval(8, 15, 16, 12, deep)
      oval(8, 15, 15, 9, accent)
      rect(9, 16, 4, 2, shine)
      rect(11, 14, 3, 2, shine)
      rect(15, 18, 2, 6, shine)
      rect(13, 20, 6, 2, shine)
    } else if (style === 1) {
      stroke(6, 25, 25, 6, ink, 7)
      stroke(11, 20, 25, 6, accent, 5)
      stroke(10, 19, 24, 5, shine, 2)
      stroke(6, 25, 10, 21, skin, 3)
      stroke(6, 15, 16, 25, ink, 5)
      stroke(6, 15, 16, 25, skin, 3)
      oval(9, 18, 5, 5, accent)
    } else {
      for (let y = 0; y < 28; y++) {
        const w = Math.min(10, Math.floor(y * 1.35), Math.floor((27 - y) * 0.6))
        rect(15 - w, y + 2, w * 2 + 2, 1, ink)
        if (w > 1) {
          rect(17 - w, y + 2, w * 2 - 2, 1, y < 9 ? pale : deep)
          rect(17 - w, y + 2, w - 1, 1, y < 10 ? shine : accent)
        }
      }
    }
    for (const x of [4, 25]) {
      const y = 3 + roll(5)
      rect(x - 2, y, 5, 1, shine)
      rect(x, y - 2, 1, 5, shine)
    }
    return r
  }
  if (d.purpose === 'character') {
    for (const x of [9, 17]) {
      rect(x, 22, 6, 8, ink)
      rect(x + 1, 24, 4, 3, shade)
      rect(x + 1, 28, 5, 1, skin)
    }
    rect(7, 15, 18, 10, ink)
    rect(9, 16, 14, 7, deep)
    rect(11, 16, 10, 6, accent)
    rect(10, 22, 12, 2, ink)
    rect(14, 22, 4, 2, skin)
    rect(7, 6, 18, 11, ink)
    rect(9, 7, 14, 9, skin)
    rect(7, 5, 18, 5, ink)
    rect(9, 4, 14, 5, accent)
    rect(10, 5, 7, 2, pale)
    if (style === 1) {
      rect(8, 10, 16, 5, ink)
      rect(9, 14, 14, 2, shade)
      rect(15, 8, 2, 8, pale)
      rect(14, 1, 8, 3, deep)
      rect(14, 2, 2, 5, shine)
    } else if (style === 2) {
      for (let y = 0; y < 7; y++) rect(18 - y * 2, y + 1, 3 + y * 3, 1, deep)
      rect(4, 8, 24, 2, ink)
      rect(6, 8, 20, 1, pale)
    } else {
      for (let i = 0; i < 4; i++) rect(8 + 4 * i, 8, 3, 2 + roll(3), deep)
      rect(9, 16, 14, 2, skin)
      rect(18, 17, 3, 4, skin)
    }
    for (const x of [11, 19]) rect(x, 11, 2, 3, style === 1 ? shine : ink)
    const gear = d.gear ?? d.seed % 3
    if (gear === 0) {
      rect(25, 14, 2, 15, ink)
      oval(23, 9, 6, 6, accent)
      rect(24, 10, 2, 2, shine)
    } else if (gear === 1) {
      rect(23, 15, 7, 9, ink)
      rect(24, 16, 5, 7, accent)
      rect(26, 17, 1, 5, shine)
    } else if (gear === 2) {
      stroke(22, 22, 29, 11, ink, 4)
      stroke(22, 22, 29, 11, shine, 2)
      stroke(21, 18, 26, 22, skin, 2)
    }
  } else {
    for (const k of [-1, 1]) {
      const x = k < 0 ? 7 : 24
      if (style === 0) {
        stroke(x, 15, x + 4 * k, 4, ink, 5)
        stroke(x, 14, x + 4 * k, 4, skin, 3)
      } else if (style === 1) {
        for (let i = 0; i < 9; i++) {
          const y = 5 + Math.floor(i / 2)
          rect(x + k * (i - 2), y, 1, 14 - (i % 4), deep)
          rect(x + k * (i - 2), y, 1, 2, ink)
        }
      } else {
        oval(x - 4, 3, 9, 13, deep)
        oval(x - 3, 4, 7, 9, pale)
      }
      rect(x, 23, 5, 5, ink)
    }
    oval(4, 7, 24, 20, ink)
    oval(6, 8, 20, 17, deep)
    oval(7, 9, 18, 13, accent)
    for (let i = 0; i < 6; i++) rect(11 + roll(10), 10 + roll(3), 2, 1, pale)
    for (const x of [9, 19]) {
      oval(x, 14, 5, 6, ink)
      rect(x + 1, 15, 2, 2, shine)
    }
    rect(13, 20, 6, 2, ink)
    rect(14, 20, 1, 2, shine)
    rect(17, 20, 1, 2, shine)
  }
  return r
}

function surface(size: number, style: number, colors: Color[], roll: (n: number) => number) {
  const r = blank(size, size)
  const { rect } = brushes(r)
  const [sky, sand, shine, stone, sea, dark, , grass] = colors
  const c = [grass, stone, sky, sand, dark, sea][style]
  rect(0, 0, size, size, c)
  const light = mix(shine, c, 0.65),
    shade = mix(dark, c, 0.7)
  for (let i = 0; i < (size * size) / 9; i++) {
    const x = roll(size),
      y = roll(size)
    const tone = roll(2) ? light : shade
    const len = style === 2 ? 3 + roll(6) : 1 + roll(2)
    for (let j = 0; j < len; j++) rect((x + j) % size, y, 1, 1, tone)
    if (style === 0) rect((x + 1) % size, (y + 1) % size, 1, 1, tone)
  }
  if (style === 1 || style === 4) {
    for (let y = 0; y < size; y += 8) {
      rect(0, y, size, 1, colors[6])
      rect(0, y + 1, size, 1, light)
      for (let x = y % 16; x < size; x += 16) rect(x, y, 1, 8, colors[6])
    }
  }
  return r
}

export function illustration(d: Design): Raster {
  checkDesign(d)
  let seed = Math.imul(d.seed + 1, 2654435761) >>> 0
  function roll(n: number) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return Math.floor((seed / 4294967296) * n)
  }
  const colors = palettes[d.palette].map(rgb)
  if (d.purpose === 'background') return landscape(d.style, colors, roll)
  if (d.purpose === 'texture') return surface(32, d.style, colors, roll)
  if (d.purpose === 'tileset') {
    const r = blank(64, 32)
    colors[7] = rgb(['65ac63', 'd57548', 'aad7e9'][d.style])
    for (let i = 0; i < 8; i++) {
      const tile = surface(16, [0, 3, 2, 0, 0, 1, 4, 5][i], colors, roll)
      if (i === 3 || i === 4) {
        const { oval, rect } = brushes(tile)
        if (i === 3) {
          rect(7, 8, 2, 7, colors[6])
          oval(2, 1, 12, 11, colors[5])
          oval(3, 1, 10, 8, mix(colors[7], colors[5], 0.4))
          oval(4, 1, 6, 5, mix(colors[7], colors[2], 0.24))
        } else {
          oval(2, 5, 12, 9, colors[5])
          oval(3, 5, 9, 6, colors[3])
        }
      }
      for (let y = 0; y < 16; y++)
        r.data.set(
          tile.data.subarray(y * 64, y * 64 + 64),
          4 * ((16 * Math.floor(i / 4) + y) * r.width + (i % 4) * 16),
        )
    }
    return r
  }
  return sprite(d, colors, roll)
}

export function enlarge(image: Raster, scale: number) {
  if (scale === 1) return image
  const r = blank(image.width * scale, image.height * scale)
  const src = new Uint32Array(image.data.buffer, image.data.byteOffset, image.width * image.height)
  const dst = new Uint32Array(r.data.buffer)
  for (let y = 0; y < image.height; y++) {
    const row = y * scale * r.width
    for (let x = 0; x < image.width; x++)
      dst.fill(src[y * image.width + x], row + x * scale, row + (x + 1) * scale)
    for (let j = 1; j < scale; j++) dst.copyWithin(row + j * r.width, row, row + r.width)
  }
  return r
}
