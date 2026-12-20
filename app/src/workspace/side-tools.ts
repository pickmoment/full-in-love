import { sideLimits, type Marker, type Platform, type Point, type SideMap } from '../project/side-map.ts'

export type Piece = Platform | Marker
export type Layer = 'terrain' | 'objects'
export const layerOf = (item: Piece): Layer => ('w' in item ? 'terrain' : 'objects')
export const names = {
  ground: '지면',
  air: '공중 발판',
  start: '시작점',
  flag: '깃발',
  gem: '보석',
  goal: '도착점',
}
export const labelOf = (piece: Piece) =>
  'w' in piece ? (piece.floating ? names.air : names.ground) : names[piece.type]
export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, Math.round(n)))
export const gridAt = (n: number, grid: number) => Math.round(n / grid) * grid
export const contains = (p: Platform, x: number) => p.x <= x && x <= p.x + p.w

export function nextId(d: SideMap, base: string) {
  const taken = new Set([...d.platforms, ...d.markers].map((o) => o.id))
  let n = 1
  while (taken.has(base + '-' + n)) n++
  return base + '-' + n
}

export function pick(d: SideMap, point: Point, terrain: boolean, objects: boolean, radius: number) {
  const { x, y } = point
  if (objects) {
    const marker = d.markers.findLast(
      (m) =>
        Math.abs(m.x - x) <= radius + 3 &&
        (m.type === 'gem' ? Math.abs(m.y - y) <= radius + 3 : y >= m.y - 36 && y <= m.y + 3),
    )
    if (marker) return marker
  }
  if (!terrain) return
  const near = d.platforms.findLast(
    (p) => x >= p.x - radius && x <= p.x + p.w + radius && Math.abs(p.y - y) <= radius,
  )
  return near ?? d.platforms.findLast((p) => contains(p, x) && y >= p.y && (!p.floating || y <= p.y + 16))
}

// Snap against the closest surface, so the upper and lower routes can share X coordinates.
export function placeMarker(d: SideMap, type: Marker['type'], point: Point, grid: number): Point {
  const x = clamp(gridAt(point.x, grid), 0, d.width)
  const lift = type === 'gem' ? 14 : 0
  const surfaces = d.platforms.filter((p) => contains(p, x))
  const distance = (p: Platform) => Math.abs(p.y - lift - point.y)
  const nearest = surfaces.sort((a, b) => distance(a) - distance(b))[0]
  const y = nearest && (type !== 'gem' || distance(nearest) <= 18) ? nearest.y - lift : gridAt(point.y, grid)
  return { x, y: clamp(y, 0, 360) }
}

export function replacePiece(d: SideMap, next: Piece, carry = false): SideMap {
  if (!('w' in next)) return { ...d, markers: d.markers.map((o) => (o.id === next.id ? next : o)) }
  const before = d.platforms.find((p) => p.id === next.id)!
  const dx = next.x - before.x,
    dy = next.y - before.y
  const markers =
    carry && (dx || dy)
      ? d.markers.map((m) => {
          if (!contains(before, m.x) || m.y !== before.y - (m.type === 'gem' ? 14 : 0)) return m
          return { ...m, x: m.x + dx, y: m.y + dy }
        })
      : d.markers
  return { ...d, platforms: d.platforms.map((p) => (p.id === next.id ? next : p)), markers }
}

export type Drag = {
  action: 'move' | 'left' | 'right' | 'draw' | 'pan'
  piece?: Piece
  from: Point
  data: SideMap
  camera: number
  pointer: number
}
export function dragMap(held: Drag, to: Point, grid: number, carry: boolean) {
  const { piece, action, from, data: d } = held
  if (!piece) return d
  const x = gridAt(to.x, grid)
  const dx = gridAt(to.x - from.x, grid),
    dy = gridAt(to.y - from.y, grid)
  if (action === 'move') {
    if (!dx && !dy) return d
    if (!('w' in piece)) {
      const pos = placeMarker(d, piece.type, { x: piece.x + to.x - from.x, y: piece.y + to.y - from.y }, grid)
      return replacePiece(d, { ...piece, ...pos })
    }
    return replacePiece(
      d,
      { ...piece, x: clamp(piece.x + dx, 0, d.width - piece.w), y: clamp(piece.y + dy, ...sideLimits.y) },
      carry,
    )
  }
  if (!('w' in piece)) return d
  const end = piece.x + piece.w,
    min = sideLimits.minWidth
  if (action === 'left') {
    const left = clamp(piece.x + dx, 0, end - min)
    return replacePiece(d, { ...piece, x: left, w: end - left })
  }
  if (action === 'right') return replacePiece(d, { ...piece, w: clamp(piece.w + dx, min, d.width - piece.x) })
  // A tap creates a short ledge. A drag uses the two grid points in either order.
  const left = clamp(Math.min(piece.x, x), 0, d.width - min)
  const w = clamp(Math.abs(x - piece.x) < min ? 100 : Math.abs(x - piece.x), min, d.width - left)
  return { ...d, platforms: [...d.platforms, { ...piece, x: left, w }] }
}
