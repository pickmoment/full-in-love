import type { Runner, SideMap } from '../project/side-map.ts'

type Surface = CanvasRenderingContext2D
type Scene = {
  camera: number
  time: number
  runner?: Runner
  walking?: boolean
  background: boolean
  terrain: boolean
  objects: boolean
}
const horizon = 198
const ink = '#28203d'

// Stable grain keeps the cliff face and distant skyline still while the camera pans.
function noise(n: number) {
  const v = Math.imul(n ^ (n >>> 16), 0x45d9f3b)
  return ((Math.imul(v ^ (v >>> 16), 0x45d9f3b) >>> 0) % 10007) / 10007
}
function box(c: Surface, color: string, x: number, y: number, w = 1, h = 1) {
  c.fillStyle = color
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
}
function disc(c: Surface, color: string, x: number, y: number, r: number) {
  for (let i = -r; i < r; i += 2) {
    const half = Math.round(Math.sqrt(r * r - (i + 1) ** 2) / 2) * 2
    box(c, color, x - half, y + i, half * 2, 2)
  }
}
function glint(c: Surface, x: number, y: number, r: number, color = '#fff8d8') {
  box(c, color, x - r, y, r * 2 + 1)
  box(c, color, x, y - r, 1, r * 2 + 1)
}
function glow(c: Surface, color: string, x: number, y: number, r: number) {
  const halo = c.createRadialGradient(x, y, 0, x, y, r)
  halo.addColorStop(0, color)
  halo.addColorStop(1, color.slice(0, 7) + '00')
  c.fillStyle = halo
  c.fillRect(x - r, y - r, r * 2, r * 2)
}
function sky(c: Surface) {
  const gradient = c.createLinearGradient(0, 0, 0, 360)
  gradient.addColorStop(0, '#222248')
  gradient.addColorStop(0.24, '#76689d')
  gradient.addColorStop(0.43, '#e88b90')
  gradient.addColorStop(0.55, '#ffd296')
  gradient.addColorStop(0.551, '#bd7d98')
  gradient.addColorStop(0.68, '#675d8c')
  gradient.addColorStop(1, '#243a62')
  c.fillStyle = gradient
  c.fillRect(0, 0, 640, 360)
  for (let i = 1; i < 108; i++) {
    const x = noise(i) * 640,
      y = noise(i * 47) * 120
    if (i % 11 === 0) glint(c, x, y, (i % 3) + 1, '#fff2dbaa')
    else box(c, i % 3 ? '#ffd9d297' : '#fff2dbcc', x, y, (i % 2) + 1)
  }
  glow(c, '#ffb98fc0', 468, 81, 126)
  disc(c, '#ffdfab22', 468, 81, 54)
  disc(c, '#ffe5c333', 468, 81, 39)
  disc(c, '#ffdbad', 468, 82, 29)
  disc(c, '#fff4ca', 468, 80, 28)
  disc(c, '#fce6bc', 481, 72, 6)
  disc(c, '#fce6bc', 476, 63, 3)
  disc(c, '#fce6bc', 453, 92, 5)
  glow(c, '#ffd59e55', 468, 205, 105)
  for (let i = 1; i < 120; i++) {
    const y = noise(i * 43) * 157
    const w = (1 - y / 180) * 50 + 4
    box(
      c,
      i % 5 ? '#ffca9c75' : '#ffefc7ac',
      468 + (noise(i) - 0.5) * 106 - w * 0.5,
      horizon + y,
      w,
      1 + (i % 2),
    )
  }
}

// The last bands are sunlit along the lower edge of each cloud.
function clouds(c: Surface, offset: number) {
  for (let i = -1; i < 6; i++) {
    const n = Math.floor(offset / 158) + i
    const x = n * 158 - offset
    const y = Math.round(68 + noise(n * 19 + 4) * 88)
    const stretch = 1 + noise(n + 13)
    const h = 6 + Math.floor(noise(n + 23) * 4)
    for (let j = -12; j <= 12; j++) {
      const left = x + Math.round(j * 4 * stretch)
      const right = x + Math.round((j + 1) * 4 * stretch)
      const lobe = Math.max(
        0,
        1 - (j + 3) ** 2 / 20,
        0.68 - (j - 3) ** 2 / 13,
        0.35 - (j - 7) ** 2 / 6,
        0.47 - (j + 7) ** 2 / 12,
      )
      const height = 2 + 2 * Math.floor(Math.sqrt(lobe) * h + noise(n * 123 + j))
      box(c, '#51477685', left, y - height, right - left, height)
      if (height > 3) box(c, '#eea29c69', left, y - 3, right - left, 3)
      if (j >= 0 && height > 4) box(c, '#f7ad9679', left, y - height, right - left, 2)
    }
    box(c, '#ffcbaf95', x - 51 * stretch, y, 95 * stretch, 2)
    box(c, '#bb79996e', x - 12 * stretch, y - 6, 27 * stretch, 3)
    box(c, '#ffd4a989', x - 9, y + 7, 44, 2)
    box(c, '#ffcfaf76', x + 41, y + 9, 30)
  }
}
function lighthouse(c: Surface, x: number, y: number) {
  const edge = '#503c64'
  const beacon = y - 40
  for (let i = 0; i < 8; i++) {
    const w = 6 + Math.floor(i / 3)
    box(c, edge, x - w, y - 32 + i * 4, 2 * w, 4)
    box(c, i === 2 || i === 3 ? '#cc6e72' : '#e8b195', x - w + 5, y - 32 + i * 4, 2 * w - 6, 4)
  }
  for (const h of [26, 13]) box(c, edge, x + 1, y - h, 2, 4)
  box(c, edge, x - 10, y - 35, 20, 4)
  box(c, edge, x - 7, beacon - 5, 14, 10)
  box(c, '#ffd285', x - 4, beacon - 4, 8, 8)
  for (let i = 0; i < 5; i++) box(c, edge, x - 10 + i * 2, beacon - 6 - i * 2, 20 - i * 4, 2)
  box(c, edge, x - 1, beacon - 18, 2, 5)
  box(c, '#ee7978', x + 1, beacon - 18, 8, 3)
  glow(c, '#ffc079d0', x, beacon, 25)
  glint(c, x, beacon, 7)
  box(c, '#fff0b95e', x - 32, beacon, 64)
  box(c, '#fff0b935', x - 57, beacon + 1, 100)
}
function islands(c: Surface, offset: number, near: boolean) {
  const spacing = near ? 362 : 220
  const dark = near ? '#474467' : '#966782'
  const light = near ? '#685677' : '#bd7986'
  for (let k = -1; k <= 4; k++) {
    const i = Math.floor(offset / spacing) + k
    const x = i * spacing + (near ? 143 : 34) - offset
    if (x < -164 || x > 800) continue
    const height = Math.round((near ? 42 : 19) + noise(i + 704) * 27)
    const base = near ? 204 : 198
    for (let j = -21; j <= 21; j++) {
      const seed = i * 100 + j + 900
      const h = Math.max(
        1,
        Math.round((height - 2 * Math.abs(j)) * (1 - Math.abs(j) / 24) + noise(seed) * 10),
      )
      const top = base - (Math.abs(j) <= 2 ? height : h)
      box(c, dark, x + j * 6, top, 6, base - top)
      if (noise(seed) > 0.42) box(c, light, x + j * 6 + 2, top, 4, noise(seed * 53) * h * 0.57)
      if (near && h > 16 && noise(seed + 31) > 0.74) {
        const roof = base - 5 - Math.floor(6 * noise(seed + 7))
        box(c, '#353754', x + j * 6, roof, 7, base - roof)
        box(c, '#353754', x + j * 6 + 2, roof - 2, 3, 2)
        box(c, '#f5af88', x + j * 6 + 1, roof + 2, 2, 2)
        if (j % 2 === 0) box(c, '#ffc889', x + j * 6 + 4, roof + 2, 2, 2)
      }
      if (near && Math.abs(j) > 3 && h > 6 && noise(seed + 3) > 0.45) {
        const tree = 4 + Math.floor(8 * noise(seed + 712))
        for (let p = 0; p < tree; p++) box(c, dark, x + j * 6 - p / 2, top - tree + p, p + 1, 2)
      }
      if (near && j % 3 === 0) {
        const xx = x + j * 6
        box(c, '#51447176', xx, base + 1, 15, noise(seed) * 10)
        box(c, '#51447158', xx + 2, base + 12, noise(seed + 4) * 18)
      }
    }
    if (near && i % 2 === 0) lighthouse(c, x, base - height)
    if (!near) {
      for (const j of [0, 1, 2]) {
        const h = 16 + Math.floor(noise(i * 3 + j) * 37)
        box(c, dark, x + 18 * j, base - h, 12, h)
        box(c, light, x + 18 * j + 8, base - h, 4, h * 0.8)
        box(c, dark, x + 18 * j + 3, base - h - 4, 6, 4)
        box(c, dark, x + 18 * j + 5, base - h - 9, 2, 5)
      }
    }
    box(c, '#fbd5b477', x - 115, base, 210)
  }
}
function seascape(c: Surface, cam: number, t: number) {
  clouds(c, Math.floor(cam * 0.08 + t * 2))
  islands(c, Math.round(cam * 0.15), false)
  islands(c, Math.round(cam * 0.35), true)
  for (let i = 1; i < 135; i++) {
    const y = horizon + 4 + noise(i * 793) * 152
    const off = cam * (0.21 + (y - horizon) / 600) + t * 5
    const x = ((noise(i) * 690 - (off % 690) + 690) % 690) - 26
    box(c, i % 4 === 0 ? '#322f5955' : '#ffdbbf70', x, y, noise(i * 7) * 21 + 2)
  }
  for (let i = 0; i < 3; i++) {
    const x = ((920 + 330 - ((t * 8 + cam * 0.22) % 920)) % 920) + i * 19
    const y = 85 + [0, -12, -5][i] + Math.sin(t + i) * 3
    const wing = Math.sin(t * 3 + i) > 0 ? -2 : 2
    box(c, '#423557', x, y, 4, 2)
    for (const side of [-1, 1]) box(c, '#423557', x + side * 4, y + wing, 4, 2)
  }
}

// A seamless, reusable stone texture. Only the portions below solid ground are drawn.
function cliff(c: Surface) {
  const shade = c.createLinearGradient(0, 0, 0, 195)
  shade.addColorStop(0, '#584561')
  shade.addColorStop(0.45, '#393955')
  shade.addColorStop(1, '#252440')
  c.fillStyle = shade
  c.fillRect(0, 0, 256, 360)
  for (let j = 0; j < 21; j++) {
    for (let i = 0; i < 8; i++) {
      const n = j * 8 + i + 67
      const x = i * 32 + (j % 2) * 16
      const y = j * 17 + noise(n + 112) * 5
      const w = 15 + Math.floor(noise(n) * 16)
      const h = 9 + Math.floor(noise(n + 3) * 17)
      const color = ['#27244066', '#a6758a22', '#29244366', '#9578931e'][n % 4]
      for (const left of x + w > 256 ? [x, x - 256] : [x]) {
        box(c, color, left, y + 4, w, h - 5)
        box(c, color, left + 4, y, w - 9, 4)
        box(c, '#c780871c', left + 4, y, w - 9, 2)
        if (n % 3 === 0) box(c, '#211e3988', left + w, y + 7, 3, h - 3)
      }
    }
  }
  for (let i = 0; i < 200; i++)
    box(c, i % 2 ? '#18162f60' : '#e9adab29', noise(i) * 256, noise(i + 350) * 270, (i % 3) + 1, 2)
}
function terrain(
  c: Surface,
  stone: HTMLCanvasElement,
  x: number,
  y: number,
  w: number,
  floating: boolean,
  origin: number,
) {
  c.save()
  c.beginPath()
  c.rect(x, 0, w, 360)
  c.clip()
  if (floating) {
    box(c, ink, x, y, w, 12)
    box(c, '#95505a', x, y + 2, w, 7)
    box(c, '#e28b57', x, y + 2, w, 4)
    box(c, '#ffe39b', x, y, w, 2)
    for (let i = Math.max(0, Math.floor(-x / 20)); i < w / 20 && x + i * 20 < 640; i++) {
      const xx = x + i * 20
      box(c, '#633449', xx, y + 2, 2, 7)
      box(c, '#ffba61', xx + 4, y + 3, 5)
    }
    for (const xx of [x + 5, x + w - 10]) {
      box(c, ink, xx - 1, y + 1, 7, 14)
      box(c, '#a85f45', xx, y, 5, 13)
      box(c, '#ffe28e', xx, y + 2, 5, 2)
      box(c, '#572c47', xx, y + 6, 5, 2)
    }
  } else {
    for (let i = Math.max(0, Math.floor(-x / 256)); i < w / 256 && x + i * 256 < 640; i++)
      c.drawImage(stone, x + i * 256, y)
    box(c, '#211e3b99', x, y, 4, 360)
    box(c, '#211e3b99', x + w - 4, y, 4, 360)
    box(c, '#253446', x, y, w, 15)
    box(c, '#397265', x, y, w, 10)
    box(c, '#a1b857', x, y, w, 6)
    box(c, '#ffe096', x, y, w, 2)
    for (let i = Math.max(0, Math.floor(-x / 8)); i < w / 8 && x + i * 8 < 640; i++) {
      const xx = x + i * 8,
        n = origin + i + 113
      const h = Math.floor(noise(n * 9) * 10)
      box(c, '#253446', xx, y + 12, 6, 2 + h)
      box(c, '#397265', xx, y + 8, 5, 1 + h)
      box(c, '#acc260', xx, y + 4, 4, h / 2)
      box(c, '#dfcf69', xx + 3, y + 1, 5, 3)
      if (noise(n + 51) < 0.095) {
        const end = 28 + Math.floor(noise(n + 3) * 40)
        box(c, '#1e3042', xx + 2, y + 11, 2, end - 9)
        for (let stem = 14; stem < end; stem += 6) {
          const leaf = xx + (stem % 4 === 0 ? 3 : -2)
          box(c, '#1e3042', leaf, y + stem, 5, 4)
          box(c, '#367568', leaf, y + stem, 4, 2)
        }
      }
      if (noise(n) < 0.35) {
        box(c, '#b3bb61', xx, y - 3, 2, 4)
        box(c, '#ffe096', xx + 3, y - h / 2, 2, 6)
      }
      if (noise(n + 18) < 0.12) {
        box(c, '#65865b', xx + 5, y - 8, 2, 8)
        box(c, '#ff9270', xx + 3, y - 9, 6, 3)
        box(c, '#ffef9f', xx + 5, y - 10, 2, 3)
      }
    }
  }
  c.restore()
}

const hero: Record<string, string> = {
  '#': ink,
  r: '#b93351',
  R: '#ef554d',
  p: '#ff8b62',
  s: '#ffdab0',
  f: '#d98e7e',
  t: '#298f94',
  T: '#64e2d5',
  b: '#684555',
}
const hood = [
  '...#####....',
  '..#ppRRR#...',
  '.#pRRRRRR#..',
  '.#RRR#####..',
  '#rRR#sssss#.',
  '#rRR#ss#ss#.',
  '#rrR#ffsss#.',
  '.#rrr#####..',
  '..#TTTTTT#..',
  '.#brRttR#...',
  '.#bRRRrR#...',
  '..#rr#rr#...',
]
function traveler(
  c: Surface,
  x: number,
  y: number,
  facing: number,
  grounded: boolean,
  t: number,
  walking: boolean,
) {
  c.save()
  c.translate(Math.round(x), Math.round(y))
  if (grounded) box(c, '#23183066', -11, -1, 22, 3)
  c.scale(facing < 0 ? -1 : 1, 1)
  const step = Math.sin(t * 16)
  const bob = grounded && walking && Math.abs(step) > 0.6 ? -1 : 0
  for (let i = 0; i < 2; i++) {
    const stride = grounded ? (walking ? Math.round(step * 3) : 0) : 2
    const foot = (i ? 1 : -1) * (4 + stride) - 3
    const lift = grounded ? (walking && (i ? step : -step) > 0.6 ? 2 : 0) : i * 3
    box(c, ink, foot, -7 - lift, 6, 7)
    box(c, '#92524a', foot + 2, -6 - lift, 4, 4)
  }
  const wave = Math.round(Math.sin(t * 7) * 2)
  box(c, '#23717b', -16, -12 + wave, 12, 4)
  box(c, '#64e2d5', -14, -12 + wave, 9, 2)
  box(c, '#37bbaa', -18, -10 + wave, 5, 2)
  for (let j = 0; j < hood.length; j++)
    for (let i = 0; i < hood[j].length; i++) {
      const color = hero[hood[j][i]]
      if (color) box(c, color, i * 2 - 11, j * 2 - 28 + bob, 2, 2)
    }
  c.restore()
}
function gem(c: Surface, x: number, y: number, t: number) {
  y += Math.round(2 * Math.sin(t * 3))
  glow(c, '#52ffff99', x, y, 21)
  for (let i = -7; i <= 7; i++) {
    const w = Math.min(6, 8 - Math.abs(i))
    box(c, '#1e3f63', x - w - 1, y + i, 2 * w + 2)
    box(c, i < 0 ? '#b6fff4' : '#28c6cd', x - w, y + i, w)
    box(c, i < 0 ? '#50efe6' : '#399dd5', x, y + i, w)
  }
  glint(c, x - 2, y - 3, 3)
  glint(c, x + 8, y - 5, 1 + Math.round(Math.sin(t * 4)))
}
function flag(c: Surface, x: number, y: number, active: boolean, t: number) {
  box(c, ink, x - 2, y - 39, 4, 39)
  box(c, '#ffd592', x - 1, y - 38, 1, 37)
  box(c, ink, x - 5, y - 4, 10, 4)
  for (let i = 0; i < 10; i++) {
    const dy = Math.round(Math.sin(i * 0.56 + t * 4) * 1.5)
    const h = 14 - i
    box(c, active ? '#197e82' : '#a64067', x + i * 2 + 2, y - 37 + dy, 2, h)
    box(c, active ? '#6bfbd8' : '#ff7371', x + i * 2 + 2, y - 37 + dy, 2, h - 3)
  }
  box(c, '#fff1ad', x - 2, y - 41, 4, 4)
  if (active) glow(c, '#ffdb8d99', x, y - 39, 14)
}
function harbor(c: Surface, x: number, y: number, t: number) {
  const deck = y - 2
  box(c, '#4e354d', x - 23, deck - 4, 46, 6)
  box(c, '#e4a45c', x - 23, deck - 4, 46, 2)
  for (const dx of [-18, 16]) {
    box(c, ink, x + dx - 2, deck - 18, 6, 20)
    box(c, '#a76d4b', x + dx, deck - 17, 3, 19)
    box(c, '#fbd692', x + dx - 3, deck - 16, 8, 3)
  }
  box(c, ink, x - 2, y - 50, 4, 46)
  box(c, '#ca805c', x - 1, y - 46, 2, 40)
  box(c, ink, x - 7, y - 52, 14, 15)
  box(c, '#ffb253', x - 5, y - 50, 10, 10)
  box(c, '#fff3b9', x - 3, y - 49, 6, 8)
  box(c, ink, x - 9, y - 54, 18, 3)
  box(c, '#974454', x - 6, y - 57, 12, 3)
  glow(c, '#ffcf65cd', x, y - 45, 26)
  glint(c, x, y - 45, 6)
  c.save()
  c.translate(x + 47, Math.round(y - 6 + Math.sin(t * 2) * 2))
  box(c, ink, -2, -47, 3, 41)
  box(c, '#feca75', -1, -46, 1, 39)
  box(c, '#ee676b', 1, -46, 13, 4)
  for (let i = 0; i < 14; i++) {
    box(c, '#ffdfa0', 2, -39 + i * 2, 2 + i, 2)
    box(c, '#d68366', 2 + i, -39 + i * 2, 2, 2)
    box(c, '#fff1c6', -4 - i, -37 + i * 2, 1 + i, 2)
  }
  for (let i = 0; i < 5; i++)
    box(c, ['#67334e', '#ec9954', '#984954', '#984954', ink][i], -24 + i * 3, -8 + i * 2, 48 - i * 6, 2)
  c.restore()
}

function sheet(width: number, paint: (c: Surface) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = 360
  paint(canvas.getContext('2d')!)
  return canvas
}
let backdrop: HTMLCanvasElement | undefined
let stone: HTMLCanvasElement | undefined

export function drawSideScene(c: Surface, d: SideMap, options: Scene) {
  const { runner, time, background, terrain: showTerrain, objects } = options
  const cam = Math.round(options.camera)
  c.save()
  c.imageSmoothingEnabled = false
  c.beginPath()
  c.rect(0, 0, 640, 360)
  c.clip()
  if (background) {
    c.drawImage((backdrop ??= sheet(640, sky)), 0, 0)
    seascape(c, cam, time)
  } else box(c, '#202237', 0, 0, 640, 360)
  if (showTerrain) {
    stone ??= sheet(256, cliff)
    for (const floating of [false, true])
      for (const p of d.platforms) {
        if (p.floating !== floating || p.x + p.w < cam || p.x > cam + 640) continue
        terrain(c, stone, p.x - cam, p.y, p.w, p.floating, p.x)
      }
  }
  if (objects) {
    for (const m of d.markers) {
      const x = m.x - cam
      if (x < -76 || x > 672) continue
      if (m.type === 'gem' && !runner?.collected.includes(m.id)) gem(c, x, m.y, time)
      if (m.type === 'flag') flag(c, x, m.y, runner?.checkpoint === m.id, time)
      if (m.type === 'goal') harbor(c, x, m.y, time)
      if (m.type === 'start' && !runner) traveler(c, x, m.y, 1, true, time, false)
    }
  }
  if (runner)
    traveler(
      c,
      runner.x - cam,
      runner.y,
      runner.facing,
      runner.grounded,
      time,
      !!options.walking && !runner.won,
    )
  c.restore()
}
