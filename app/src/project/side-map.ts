export type Point = { x: number; y: number }
export type Platform = Point & { id: string; w: number; floating: boolean }
export type Marker = Point & { id: string; type: 'start' | 'goal' | 'flag' | 'gem' }
export type SideMap = {
  kind: 'side'
  width: number
  fallY: number
  speed: number
  jump: number
  gravity: number
  platforms: Platform[]
  markers: Marker[]
}

export const sideLimits = {
  width: [640, 12800],
  fallY: [360, 720],
  speed: [20, 600],
  jump: [100, 900],
  gravity: [100, 2400],
  y: [20, 350],
  minWidth: 10,
  maxItems: 512,
} as const

export function makeSideMap(preset = 'coast'): SideMap {
  const defaults = { kind: 'side', fallY: 400, speed: 120, jump: 405, gravity: 850 } as const
  if (preset === 'blank') {
    return {
      ...defaults,
      width: 640,
      platforms: [{ id: 'ground', x: 0, y: 220, w: 640, floating: false }],
      markers: [
        { id: 'start', type: 'start', x: 80, y: 220 },
        { id: 'goal', type: 'goal', x: 560, y: 220 },
      ],
    }
  }
  return {
    ...defaults,
    width: 1920,
    platforms: [
      { id: 'beach', x: 0, y: 220, w: 520, floating: false },
      { id: 'flag-road', x: 580, y: 220, w: 360, floating: false },
      { id: 'cliff', x: 1000, y: 180, w: 280, floating: false },
      { id: 'high', x: 1080, y: 100, w: 120, floating: true },
      { id: 'stone', x: 1340, y: 220, w: 220, floating: true },
      { id: 'pier', x: 1620, y: 220, w: 300, floating: false },
    ],
    markers: [
      { id: 'start', type: 'start', x: 100, y: 220 },
      { id: 'gem-a', type: 'gem', x: 260, y: 206 },
      { id: 'gem-b', type: 'gem', x: 760, y: 206 },
      { id: 'flag', type: 'flag', x: 860, y: 220 },
      { id: 'gem-c', type: 'gem', x: 1140, y: 86 },
      { id: 'goal', type: 'goal', x: 1800, y: 220 },
    ],
  }
}

export function validateSideMap(d: SideMap) {
  const integer = (n: number, low: number, high: number) => Number.isInteger(n) && n >= low && n <= high
  if (
    !d ||
    d.kind !== 'side' ||
    !integer(d.width, ...sideLimits.width) ||
    !integer(d.fallY, ...sideLimits.fallY) ||
    !integer(d.speed, ...sideLimits.speed) ||
    !integer(d.jump, ...sideLimits.jump) ||
    !integer(d.gravity, ...sideLimits.gravity) ||
    !Array.isArray(d.platforms) ||
    !Array.isArray(d.markers) ||
    d.platforms.length > sideLimits.maxItems ||
    d.markers.length > sideLimits.maxItems
  )
    throw Error('횡스크롤 지도의 크기, 추락선, 이동 설정과 물체 수를 확인하세요.')
  const ids = new Set<string>()
  function register(item: Platform | Marker) {
    if (!item || typeof item.id !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(item.id))
      throw Error('ID에는 영문, 숫자, 밑줄과 붙임표를 1~64자 사용하세요.')
    if (ids.has(item.id)) throw Error('중복된 ID · ' + item.id)
    ids.add(item.id)
  }
  for (const p of d.platforms) {
    register(p)
    if (
      !integer(p.x, 0, d.width) ||
      !integer(p.y, ...sideLimits.y) ||
      !integer(p.w, sideLimits.minWidth, d.width - p.x) ||
      typeof p.floating !== 'boolean'
    )
      throw Error(p.id + ' · 발판 위치와 너비를 확인하세요.')
  }
  for (const m of d.markers) {
    register(m)
    if (
      !integer(m.x, 0, d.width) ||
      !integer(m.y, 0, 360) ||
      !['start', 'goal', 'flag', 'gem'].includes(m.type)
    )
      throw Error(m.id + ' · 물체 종류와 위치를 확인하세요.')
  }
}

// Unfinished layouts can still be saved and corrected in the editor.
export function mapIssues(d: SideMap) {
  const issues: ({ id: string; message: string } | { missing: 'start' | 'goal'; message: string })[] = []
  const names = { start: '시작점', goal: '도착점', flag: '깃발' }
  for (const type of ['start', 'goal'] as const) {
    const matches = d.markers.filter((m) => m.type === type)
    if (!matches.length) issues.push({ missing: type, message: names[type] + '을 추가하세요.' })
    for (const m of matches.slice(1)) issues.push({ id: m.id, message: names[type] + '은 하나만 두세요.' })
  }
  for (const m of d.markers) {
    if (m.type === 'gem') continue
    if (!d.platforms.some((p) => p.y === m.y && m.x >= p.x && m.x <= p.x + p.w))
      issues.push({ id: m.id, message: names[m.type] + '을 발판 윗면에 놓으세요.' })
  }
  return issues
}

export type Runner = Point & {
  vy: number
  grounded: boolean
  facing: number
  support?: string
  target?: number
  grace: number
  buffer: number
  remaining: number
  spawn: Point
  checkpoint: string
  collected: string[]
  won: boolean
  falls: number
}

export function cameraX(d: SideMap, x: number) {
  return Math.round(Math.max(0, Math.min(d.width - 640, x - 240)))
}

function over(p: Platform, x: number) {
  return x >= p.x - 5 && x <= p.x + p.w + 5
}

function respawn(d: SideMap, r: Runner) {
  r.x = r.spawn.x
  r.y = r.spawn.y
  r.vy = r.buffer = r.remaining = 0
  r.facing = 1
  r.target = undefined
  r.support = d.platforms.find((p) => p.y === r.y && over(p, r.x))?.id
  r.grounded = r.support !== undefined
  r.grace = r.grounded ? 0.1 : 0
}

export function startRun(d: SideMap, at?: Point): Runner {
  const start = d.markers.find((m) => m.type === 'start')
  const { x, y } = at ?? start ?? { x: 0, y: 0 }
  const r: Runner = {
    x,
    y,
    vy: 0,
    grounded: false,
    facing: 1,
    grace: 0,
    buffer: 0,
    remaining: 0,
    spawn: { x, y },
    checkpoint: at ? '' : (start?.id ?? ''),
    collected: [],
    won: false,
    falls: 0,
  }
  respawn(d, r)
  return r
}

// Match the generated Lua module. Editor predictions integrate the same fixed steps as live play.
const h = 1 / 120
function move(d: SideMap, r: Runner, direction: number) {
  if (r.buffer > 0 && r.grace > 0) {
    r.vy = -d.jump
    r.buffer = r.grace = 0
  }
  r.grace = Math.max(0, r.grace - h)
  r.buffer = Math.max(0, r.buffer - h)
  if (direction) r.facing = direction
  r.x = Math.max(0, Math.min(d.width, r.x + direction * d.speed * h))
  const oldY = r.y
  r.vy += d.gravity * h
  r.y += r.vy * h
  r.grounded = false
  r.support = undefined
  if (r.vy < 0) return
  for (const p of d.platforms) {
    // Lowering the bound to each hit retains the highest crossed surface in either array order.
    if (oldY <= p.y && r.y >= p.y && over(p, r.x)) {
      r.y = p.y
      r.vy = 0
      r.grounded = true
      r.grace = 0.1
      r.support = p.id
    }
  }
}

export function stepRun(d: SideMap, r: Runner, direction: number, jump: boolean, dt: number) {
  if (r.won) return
  if (jump) r.buffer = 0.1
  if (direction) r.target = undefined
  r.remaining += Math.max(0, Math.min(0.25, dt))
  while (r.remaining + 1e-10 >= h) {
    r.remaining -= h
    let dir = Math.sign(direction)
    if (r.target !== undefined) {
      const dx = r.target - r.x
      if (Math.abs(dx) <= d.speed * h * 0.5) r.target = undefined
      else dir = Math.sign(dx)
    }
    move(d, r, dir)
    if (r.y > d.fallY) {
      r.falls++
      respawn(d, r)
      return
    }
    for (const m of d.markers) {
      if (m.type === 'gem') {
        if ((r.x - m.x) ** 2 + (r.y - 14 - m.y) ** 2 <= 16 ** 2 && !r.collected.includes(m.id))
          r.collected.push(m.id)
      } else if (r.grounded && r.y === m.y && Math.abs(r.x - m.x) <= 12) {
        if (m.type === 'flag' && r.checkpoint !== m.id) {
          r.checkpoint = m.id
          r.spawn = { x: m.x, y: m.y }
        } else if (m.type === 'goal') {
          r.won = true
          r.remaining = 0
        }
      }
    }
    if (r.won) return
  }
}

export function jumpPath(d: SideMap, at: Point, direction: number) {
  const r = startRun(d, at)
  const points: Point[] = [{ x: at.x, y: at.y }]
  let landed: string | undefined
  if (r.grounded) {
    r.buffer = 0.1
    // The slowest valid arc (900 px/s at 100 px/s²) returns to its origin after 18 s.
    for (let i = 0; i < 20 * 120; i++) {
      move(d, r, Math.sign(direction))
      points.push({ x: r.x, y: r.y })
      if (r.grounded || r.y > d.fallY) {
        landed = r.support
        break
      }
    }
  }
  return { points, landed }
}
