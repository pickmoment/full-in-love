import { isWaveTable, type Catalog } from './catalog.ts'

export function waveStats(d: Catalog) {
  return d.rows.map((r) => ({
    id: r.id,
    start: r.power,
    end: r.power + (Math.max(0, r.cost - 1) * r.weight) / 1000,
    rate: r.weight ? 1000 / r.weight : 0,
    count: r.cost,
  }))
}
export function draws(d: Catalog, seed: number, tag?: string) {
  const pool = d.rows.filter((r) => tag === undefined || r.tag === tag)
  const total = pool.reduce((n, r) => n + r.weight, 0)
  const results = new Map<string, number>()
  let damage = 0,
    cost = 0
  if (total)
    for (let i = 0; i < 1000; i++) {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
      let t = (seed / 4294967296) * total
      for (const r of pool) {
        t -= r.weight
        if (t < 0) {
          results.set(r.id, (results.get(r.id) ?? 0) + 1)
          damage += r.power
          cost += r.cost
          break
        }
      }
    }
  return { results, total, damage, cost }
}
// A fixed-rate defender clears one enemy per shot in spawn order.
// Limit the preview to the first minute.
export function defense(d: Catalog, period: number) {
  let next = 0,
    damage = 0,
    arrived = 0
  const spawns: number[] = []
  for (const row of d.rows) {
    if (!row.weight && row.cost) return
    const start = row.power * 1000
    for (let i = 0; i < row.cost && start + i * row.weight < 60000; i++) spawns.push(start + i * row.weight)
    if (spawns.length > 100000) return
  }
  for (const t of spawns.sort((a, b) => a - b)) {
    arrived++
    if (t >= next) next = t + period
    else damage++
    if (damage === 10) return { damage, arrived, seconds: t / 1000 }
  }
  return { damage, arrived, seconds: 60 }
}
export function summary(d: Catalog, seed: number, period: number, tag?: string) {
  if (isWaveTable(d)) {
    const r = defense(d, period)
    return r
      ? '도달 ' + r.seconds + '초 · 등장 ' + r.arrived + '명 · 피해 ' + r.damage
      : '간격을 양수로 설정하고 60초 안에 등장하는 적을 10만 명 이하로 줄이세요.'
  }
  const r = draws(d, seed, tag)
  return r.total
    ? '1,000회 평균 · ' +
        d.labels[0] +
        ' ' +
        (r.damage / 1000).toFixed(2) +
        ' · ' +
        d.labels[1] +
        ' ' +
        (r.cost / 1000).toFixed(2)
    : '추첨할 행이 없어요.'
}
