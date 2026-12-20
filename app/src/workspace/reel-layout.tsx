import { useState } from 'react'
import { ChevronDown, ChevronUp, Lock, LockOpen, RotateCcw, Shuffle } from 'lucide-react'
import type { Catalog, CatalogRow } from '../project/catalog.ts'
import './reel-layout.css'

const kits = ['종지기', '갑각 기사', '항해사']
const benefits = ['연결마다 공격 +3', '매 턴 방어 +3', '한 칸 조정 1회 추가']

// Keep the editor preview in the same left-to-right order as reels.lua's game.read.
function readLine(line: CatalogRow[], kit: number) {
  const stats = { 공격: 0, 방어: 0, 회복: 0, 중독: 0, 동전: 0, 감속: 0, 관통: 0 }
  let charge = 0,
    links = 0,
    streak = 0
  let previous: string | undefined
  const multipliers: number[] = []
  for (const row of line) {
    const tag: string = row.tag === 'echo' ? (previous ?? 'blade') : row.tag
    const linked = previous !== undefined && (previous === tag || previous === 'wild' || tag === 'wild')
    streak = linked ? Math.min(4, streak + 1) : 1
    multipliers.push(streak)
    if (linked) {
      links++
      if (kit === 0) stats.공격 += 3
    }
    const power = row.power * streak + (tag === 'charge' ? 0 : charge)
    if (tag !== 'charge') charge = 0
    switch (tag) {
      case 'charge':
        charge += power
        break
      case 'ward':
        stats.방어 += power
        break
      case 'heal':
        stats.회복 += power
        break
      case 'poison':
        stats.중독 += power
        break
      case 'coin':
        stats.동전 += power
        break
      case 'frost':
        stats.감속 += power
        break
      case 'pierce':
        stats.관통 += power
        break
      case 'smash':
        stats.공격 += power + Math.floor(stats.방어 / 2)
        break
      case 'drain':
        stats.공격 += power
        stats.회복 += Math.floor(power / 3)
        break
      default:
        stats.공격 += power
    }
    previous = tag
  }
  if (kit === 1) stats.방어 += 3
  return { stats, links, multipliers, charge }
}

export function ReelLayout({ data, change }: { data: Catalog; change: (d: Catalog) => void }) {
  const [kit, setKit] = useState(0)
  const [positions, setPositions] = useState([0, 0, 0, 0])
  const [locked, setLocked] = useState([false, false, false, false])
  const [spins, setSpins] = useState(0)
  const layouts = data.reels
  if (!layouts) return null
  const layout = layouts[kit]
  const rows = new Map(data.rows.map((row) => [row.id, row]))
  const reels = layout.map((reel) => reel.map((id) => rows.get(id)!))
  const line = reels.map((reel, i) => reel[positions[i]])
  const result = readLine(line, kit)
  function reset() {
    setPositions([0, 0, 0, 0])
    setLocked([false, false, false, false])
    setSpins(0)
  }
  function spin() {
    setPositions(reels.map((reel, i) => (locked[i] ? positions[i] : Math.floor(Math.random() * reel.length))))
    setSpins(spins + 1)
  }
  function move(index: number, delta: number) {
    const n = reels[index].length
    setPositions(positions.map((p, i) => (i === index ? (p + delta + n) % n : p)))
  }
  function edit(index: number, slot: number, id: string) {
    const next = layout.map((reel, i) => (i === index ? reel.map((old, j) => (j === slot ? id : old)) : reel))
    change({ ...data, reels: layouts!.map((old, i) => (i === kit ? next : old)) })
  }
  return (
    <details className="reelLayout">
      <summary>시작 릴 편집</summary>
      <div className="reelBody">
        <div className="reelControls">
          <label>
            시작 장비
            <select
              value={kit}
              onChange={(e) => {
                setKit(Number(e.target.value))
                reset()
              }}
            >
              {kits.map((name, i) => (
                <option key={name} value={i}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <span>{benefits[kit]}</span>
        </div>
        <p>
          릴마다 여섯 칸에 인장을 넣으세요. 각 칸은 같은 확률로 뽑혀요. 같은 인장을 여러 칸에 두면 더 자주
          나와요.
        </p>
        <section className="reelTrial" aria-label="릴 조합 실험">
          <div className="reelControls">
            <button className="primary" disabled={locked.every(Boolean)} onClick={spin}>
              <Shuffle />한 번 돌리기
            </button>
            <button onClick={reset}>
              <RotateCcw />
              실험 초기화
            </button>
            <span>{locked.every(Boolean) ? '고정을 풀면 다시 돌릴 수 있어요.' : spins + '회 회전'}</span>
          </div>
          <div className="reelColumns">
            {line.map((row, i) => (
              <div key={i} className="reelWindow" data-fixed={locked[i]}>
                <button
                  aria-label={i + 1 + '번 릴 고정'}
                  aria-pressed={locked[i]}
                  onClick={() => setLocked(locked.map((v, j) => (i === j ? !v : v)))}
                >
                  {locked[i] ? <Lock /> : <LockOpen />}
                  {i + 1}번 {locked[i] ? '고정됨' : '고정'}
                </button>
                <button aria-label={i + 1 + '번 릴 이전 칸'} disabled={locked[i]} onClick={() => move(i, -1)}>
                  <ChevronUp />
                </button>
                <strong title={row.id}>{row.name || row.id}</strong>
                <span>
                  {positions[i] + 1}칸 · {row.power} × {result.multipliers[i]}
                </span>
                <button aria-label={i + 1 + '번 릴 다음 칸'} disabled={locked[i]} onClick={() => move(i, 1)}>
                  <ChevronDown />
                </button>
              </div>
            ))}
          </div>
          <div className="reelReadout" role="status">
            <strong>연결 {result.links}회</strong>
            {Object.entries(result.stats)
              .filter(([name, value]) => name === '공격' || name === '방어' || value > 0)
              .map(([name, value]) => (
                <span key={name}>
                  {name} {value}
                </span>
              ))}
            {result.charge > 0 && <span>남은 축전 {result.charge}</span>}
          </div>
          <p>
            왼쪽부터 연결과 장비 효과를 계산한 값이에요. 실험은 횟수 제한이 없고, 고정과 회전 결과는 게임에
            저장되지 않아요.
          </p>
        </section>
        <div className="reelColumns">
          {reels.map((reel, i) => {
            const counts = new Map<CatalogRow, number>()
            for (const row of reel) counts.set(row, (counts.get(row) ?? 0) + 1)
            const mean = reel.reduce((n, row) => n + row.power, 0) / reel.length
            return (
              <section className="reelStrip" key={i} aria-label={i + 1 + '번 릴 구성'}>
                <strong>{i + 1}번 릴</strong>
                {reel.map((row, j) => (
                  <label key={j} data-current={j === positions[i]}>
                    <span>{j + 1}</span>
                    <select
                      aria-label={i + 1 + '번 릴 ' + (j + 1) + '번 칸'}
                      value={row.id}
                      title={row.name + ' · ' + row.id}
                      onChange={(e) => edit(i, j, e.target.value)}
                    >
                      {data.rows.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name || r.id} · {r.power}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
                <b>기대 위력 {mean.toFixed(2)}</b>
                {Array.from(counts, ([row, n]) => (
                  <div key={row.id} className="reelRatio">
                    <span title={row.name || row.id}>{row.name || row.id}</span>
                    <span>
                      {n}/{reel.length} · {((100 * n) / reel.length).toFixed(1)}%
                    </span>
                  </div>
                ))}
              </section>
            )
          })}
        </div>
        <p>
          강조한 칸이 현재 실험에 나온 인장이에요. 기대 위력은 연결 전 여섯 칸의 평균이에요. 표의 상점
          가중치는 부두에 나오는 인장을 정할 때 쓰여요.
        </p>
      </div>
    </details>
  )
}
