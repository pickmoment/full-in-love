import { genreIds, type GenreId } from './model.ts'
import { blank, type Raster } from './png.ts'

// Preserve each silhouette while cutting bevels and rim lighting at twice the resolution.
export function illuminated(image: Raster) {
  const { width, height, data } = image
  const out = blank(width * 2, height * 2)
  const filled = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < width && y < height && data[(y * width + x) * 4 + 3] > 0
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      if (!filled(x, y)) continue
      const i = (y * width + x) * 4
      for (let v = 0; v < 2; v++)
        for (let u = 0; u < 2; u++) {
          const rim = !filled(x + 2 * u - 1, y) || !filled(x, y + 2 * v - 1)
          const light = rim ? (v === 0 ? 65 : -22) : u + v === 0 && data[i + 1] > 120 ? 28 : 0
          const j = ((y * 2 + v) * out.width + x * 2 + u) * 4
          for (let c = 0; c < 3; c++) out.data[j + c] = Math.min(255, Math.max(0, data[i + c] + light))
          out.data[j + 3] = 255
        }
    }
  return out
}

const motions: Record<GenreId, [string, number, number, number]> = {
  breaker: ['궤도를 도는 공', 24, 24, 12],
  circuit: ['선택 칸의 전류', 24, 24, 10],
  courier: ['바람에 날리는 목도리', 24, 12, 12],
  coast: ['두 갈래 배기 불꽃', 24, 16, 16],
  greenhouse: ['포탑의 충전 결정', 16, 20, 10],
  pulse: ['박자 표시등', 24, 20, 16],
  lighthouse: ['순찰하는 등대 빛', 36, 16, 8],
}

function motion(id: GenreId, t: number, full: boolean) {
  const [, w, h] = motions[id]
  const out = blank(w, h)
  const ink = 0x20305b,
    white = 0xfffced,
    aqua = 0x50f4ee,
    blue = 0x468cff,
    gold = 0xffcd56,
    coral = 0xff6747
  const wave = Math.sin(t * Math.PI * 2)
  const rect = (x: number, y: number, width: number, height: number, c: number) => {
    x = Math.round(x)
    y = Math.round(y)
    for (let j = y; j < y + height; j++)
      for (let i = x; i < x + width; i++) {
        if (i >= 0 && i < w && j >= 0 && j < h)
          out.data.set([c >> 16, (c >> 8) & 255, c & 255, 255], (j * w + i) * 4)
      }
  }
  switch (id) {
    case 'breaker':
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const r = Math.hypot(x - 11.5, y - 11.5)
          if (r <= 10) rect(x, y, 1, 1, r > 9 ? ink : y > 15 ? coral : y > 10 ? gold : white)
          if (full && r < 9 && Math.abs(x - 11.5 + wave * 6 + (y - 12) * 0.4) < 2) rect(x, y, 1, 1, aqua)
        }
      rect(5 + 12 * t, 7, 3, 3, white)
      break
    case 'circuit':
      for (let k = 0; k < 4; k++) {
        const v = Math.floor(t * 20)
        const x = [0, 22, 0, 22][k],
          y = k < 2 ? 0 : 22
        rect(x ? 17 : 0, y, 7, 2, aqua)
        rect(x, y ? 17 : 0, 2, 7, aqua)
        if (full || k % 2 === 0) rect([v, 21, 20 - v, 0][k], [0, v, 21, 20 - v][k], 3, 3, white)
      }
      break
    case 'courier':
      for (let x = 0; x < w; x++) {
        const y = 4 + Math.sin((x / w - t) * Math.PI * 2) * (1 - x / w) * 3
        rect(x, y, 1, 5, coral)
        rect(x, y, 1, 2, gold)
        if (full && (x === 4 || x === 7)) rect(x, y, 1, 5, white)
      }
      break
    case 'coast':
      for (const x of [5, 18]) {
        const len = 10 + Math.round(3 * wave * (x === 5 ? 1 : -1))
        for (let y = 0; y < len; y++) {
          const r = Math.floor(4 * (1 - y / len))
          rect(x - r, y, 2 * r + 1, 1, y < len / 2 ? blue : aqua)
          if (full && r >= 2) rect(x - 1, y, 3, 1, white)
        }
      }
      break
    case 'greenhouse':
      for (let y = -6; y <= 6; y++) {
        const r = Math.round((6 - Math.abs(y)) * (0.65 + 0.15 * wave))
        rect(8 - r, 9 + y + wave, 2 * r + 1, 1, blue)
        rect(8 - r, 9 + y + wave, r + 1, 1, aqua)
      }
      rect(7, 7 + wave, 2, 4, white)
      if (full) for (let i = 0; i < 3; i++) rect(i * 6, 18 - ((i / 3 + t) % 1) * 14, 2, 2, gold)
      break
    case 'pulse':
      for (let i = 0; i < 5; i++) {
        const bar = 3 + Math.round((1 - t) ** 2 * (16 - 4 * Math.abs(i - 2)))
        rect(5 * i, 19 - bar, 4, bar, full && i === 2 ? gold : aqua)
        rect(5 * i, 19 - bar, 4, 2, white)
      }
      break
    case 'lighthouse':
      for (let x = 0; x < w; x++) {
        const r = Math.floor(1 + x / 9)
        rect(x, 7 + (wave * x) / 12 - r, 1, 2 * r + 1, full && x % 8 === 0 ? white : gold)
      }
      break
  }
  return out
}

export const genreAnimations = genreIds.flatMap((id) =>
  [false, true].map((full) => ({
    id: id + '-motion' + (full ? '-plus' : ''),
    name: motions[id][0] + (full ? ' · 8프레임' : ' · 4프레임'),
    fps: motions[id][3] / (full ? 1 : 2),
    pictures: () => Array.from({ length: full ? 8 : 4 }, (_, i) => motion(id, i / (full ? 8 : 4), full)),
  })),
)
