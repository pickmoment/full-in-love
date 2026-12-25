import { readKit, isKitAsset } from './kit.ts'
import { cell, type World } from './world.ts'
import type { Project } from './model.ts'
import type { Point } from './png.ts'
export function worlds(p: Project) {
  const maps = new Map<string, World>()
  for (const a of p.assets)
    if (isKitAsset(a) && a.sourcePaths[0].endsWith('/world.json')) {
      const { path, data } = readKit(p, a)
      if (data.kind === 'world') maps.set(path, data.world)
    }
  return maps
}
export const passable = (w: World, p: Point) =>
  w.blocked[Math.floor(p.y / cell)]?.[Math.floor(p.x / cell)] === '0'
export function distance(w: World, start: Point, goal: Point) {
  if (!passable(w, start) || !passable(w, goal)) return -1
  const id = (p: Point) => Math.floor(p.y / cell) * w.cols + Math.floor(p.x / cell)
  const end = id(goal),
    q = [id(start)]
  const steps = new Int32Array(w.rows * w.cols).fill(-1)
  steps[q[0]] = 0
  for (let i = 0; i < q.length; i++) {
    const pos = q[i],
      x = pos % w.cols,
      y = Math.floor(pos / w.cols)
    if (pos === end) return steps[pos]
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, -1],
      [0, 1],
    ]) {
      const k = pos + dx + dy * w.cols
      if (w.blocked[y + dy]?.[x + dx] === '0' && steps[k] === -1) {
        steps[k] = steps[pos] + 1
        q.push(k)
      }
    }
  }
  return -1
}
export function doorIssue(maps: Map<string, World>, world: World, e: World['exits'][number]) {
  if (!e.destination) return
  const dest = maps.get(e.destination)
  if (!dest) return '도착 월드가 없어요.'
  if (!passable(world, e)) return '출입구가 막혔어요.'
  if (!passable(dest, e.arrival ?? dest.start)) return '도착 지점이 막혔거나 지도 밖이에요.'
  if (e.arrival && !dest.exits.some((p) => p.x === e.arrival?.x && p.y === e.arrival?.y))
    return '도착할 문이 옮겨졌어요.'
}
