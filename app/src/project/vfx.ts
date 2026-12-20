import type { Spark } from './effects.ts'
import { checkUserPath } from './model.ts'

export const shapes = {
  spark: '십자 불꽃',
  star: '별',
  dot: '원',
  square: '조각',
  diamond: '결정',
  heart: '하트',
  ray: '빛줄기',
  smoke: '연기',
  glow: '발광',
  ring: '충격파',
  arc: '참격',
  glyph: '마법진',
  bolt: '번개',
  sprite: '픽셀·애니메이션',
  flash: '화면 색',
  shake: '화면 흔들림',
  zoom: '화면 확대',
  slow: '시간 감속',
  sound: '효과음',
}
export type Shape = keyof typeof shapes
export const tones = { boom: '폭발음', ping: '맑은 종', slash: '바람 가르기', hit: '충격음' }
export const maxLayers = 12
export const limits = {
  start: [0, 10],
  life: [0.05, 8],
  emit: [0, 10],
  count: [1, 160],
  angle: [-360, 360],
  spread: [0, 360],
  speed: [0, 1200],
  gravity: [-1600, 1600],
  accel: [-1600, 1600],
  spin: [-1440, 1440],
  orbit: [-720, 720],
  x: [-640, 640],
  y: [-360, 360],
  width: [0, 1280],
  variation: [0, 1],
  size: [0, 640],
  endSize: [0, 640],
  opacity: [0, 1],
  endOpacity: [0, 1],
  trail: [0, 6],
  strength: [0, 1],
} as const
export type Layer = {
  name: string
  shape: Shape
  enabled: boolean
  color: string
  endColor: string
  add: boolean
  sprite: string
  animation: boolean
  sound: string
} & Record<keyof typeof limits, number>
export function layer(shape: Shape, name: string = shapes[shape], props: Partial<Layer> = {}): Layer {
  return {
    name,
    shape,
    enabled: true,
    start: 0,
    life: 0.55,
    emit: 0,
    count: 1,
    angle: 0,
    spread: 0,
    speed: 0,
    gravity: 0,
    accel: 0,
    spin: 0,
    orbit: 0,
    x: 0,
    y: 0,
    width: 0,
    variation: 0,
    size: 28,
    endSize: 0,
    opacity: 1,
    endOpacity: 0,
    trail: 0,
    strength: 0.5,
    color: '#fff5c9',
    endColor: '#ffab42',
    add: false,
    sprite: '',
    animation: false,
    sound: 'ping',
    ...props,
  }
}
export const isCamera = (s: Shape) => s === 'shake' || s === 'zoom' || s === 'slow'
export const visual = (s: Shape) => !isCamera(s) && s !== 'flash' && s !== 'sound'
export function freshLayer(shape: Shape) {
  if (shape === 'sprite')
    return layer(shape, undefined, { color: '#ffffff', endColor: '#ffffff', size: 48, endSize: 48, life: 1 })
  if (shape === 'flash') return layer(shape, undefined, { opacity: 0.34, life: 0.22 })
  if (shape === 'ring' || shape === 'glyph')
    return layer(shape, undefined, { size: 10, endSize: 164, spin: 70 })
  if (!visual(shape)) return layer(shape)
  return layer(shape, undefined, { count: 14, spread: 360, speed: 145, size: 16, variation: 0.35, add: true })
}
export function validateLayers(layers: Layer[], loop?: boolean) {
  if (
    !Array.isArray(layers) ||
    !layers.length ||
    layers.length > maxLayers ||
    (loop !== undefined && typeof loop !== 'boolean')
  )
    throw Error('효과는 1~12개 레이어를 사용하세요.')
  for (const l of layers) {
    if (
      !l ||
      typeof l.shape !== 'string' ||
      !Object.hasOwn(shapes, l.shape) ||
      typeof l.name !== 'string' ||
      !l.name.trim() ||
      l.name.length > 32 ||
      /[\x00-\x1f]/.test(l.name) ||
      ![l.color, l.endColor].every((v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)) ||
      ![l.enabled, l.add, l.animation].every((v) => typeof v === 'boolean') ||
      typeof l.sound !== 'string' ||
      typeof l.sprite !== 'string'
    )
      throw Error('효과 레이어 이름·종류·색을 확인하세요.')
    for (const [key, [min, max]] of Object.entries(limits)) {
      const v = l[key as keyof typeof limits]
      if (
        !Number.isFinite(v) ||
        v < min ||
        v > max ||
        ((key === 'count' || key === 'trail') && !Number.isInteger(v))
      )
        throw Error(l.name + ' · ' + key + ' 범위 ' + min + '~' + max)
    }
    if (l.sprite) {
      checkUserPath(l.sprite)
      if (!/\.png$/i.test(l.sprite)) throw Error('효과 그림은 PNG를 선택하세요.')
    }
    if (!Object.hasOwn(tones, l.sound)) {
      checkUserPath(l.sound)
      if (!/\.(wav|ogg)$/i.test(l.sound)) throw Error('효과음 경로를 확인하세요.')
    }
  }
}
export const span = (l: Layer) => l.life + (visual(l.shape) ? l.emit : 0)
export const duration = (layers: Layer[]) => Math.max(0.05, ...layers.map((l) => l.start + span(l)))
export const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
export function settings(layers: Layer[], loop = false) {
  const l = layers.find((l) => l.enabled && visual(l.shape)) ?? layers[0]
  return {
    layers,
    loop,
    colorRGBA: [...rgb(l.color), l.opacity] as Spark['colorRGBA'],
    count: Math.min(64, l.count),
    speedPxPerSec: Math.min(640, l.speed),
    lifetimeSec: Math.min(2, l.life),
  }
}
export function upgrade(d: Spark) {
  const color =
    '#' +
    d.colorRGBA
      .slice(0, 3)
      .map((v) =>
        Math.round(v * 255)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  return {
    ...d,
    ...settings([
      layer('spark', '반짝임', {
        color,
        endColor: color,
        opacity: d.colorRGBA[3],
        size: 3,
        endSize: 3,
        speed: d.speedPxPerSec,
        life: d.lifetimeSec,
        count: d.count,
        spread: 360,
      }),
    ]),
  }
}
export function dependencies(l: Layer) {
  if (!l.enabled) return []
  if (l.shape === 'sound' && !Object.hasOwn(tones, l.sound)) return [l.sound]
  if (l.shape === 'sprite') return [l.sprite, ...(l.animation ? [l.sprite.slice(0, -4) + '_frames.lua'] : [])]
  return []
}
export const rad = Math.PI / 180
export function pose(l: Layer, i: number, time: number, loop: boolean) {
  const age = time - l.start
  if (age < 0) return
  const offset = (l.emit * i) / l.count
  const t = loop && l.emit > 0 ? (age - offset + l.emit) % l.emit : age - offset
  if (t < 0 || t >= l.life) return
  const u = t / l.life
  const a = (l.angle + l.spread * ((i + 0.5) / l.count - 0.5) + l.orbit * t) * rad
  const k = 1 - (l.variation * ((i * 73 + 17) % 101)) / 101
  const distance = (l.speed * k + 0.5 * l.accel * t) * t
  return {
    x: l.x + l.width * (((i * 137 + 41) % 521) / 521 - 0.5) + Math.cos(a) * distance,
    y: l.y + Math.sin(a) * distance + 0.5 * l.gravity * t * t,
    angle: a + l.spin * t * rad,
    size: (l.size + (l.endSize - l.size) * u) * k,
    alpha: l.opacity + (l.endOpacity - l.opacity) * u,
    u,
    t,
  }
}
