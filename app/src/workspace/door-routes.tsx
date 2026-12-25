import { useMemo, useState } from 'react'
import { distance, doorIssue, worlds } from '../project/routes.ts'
import type { World } from '../project/world.ts'
import type { Project } from '../project/model.ts'

export function DoorRoutes({
  world,
  project,
  path,
  index,
  change,
}: {
  world: World
  project: Project
  path: string
  index: number
  change: (w: World) => void
}) {
  const maps = useMemo(() => worlds(project), [project])
  const [trial, test] = useState('')
  const e = world.exits[index]
  const dest = maps.get(e.destination ?? '')
  const issue = doorIssue(maps, world, e)
  function connect(destination?: string, arrival?: { x: number; y: number }) {
    test('')
    change({
      ...world,
      exits: world.exits.map((door, j) =>
        index === j ? { ...door, destination, arrival: arrival && { x: arrival.x, y: arrival.y } } : door,
      ),
    })
  }
  const check = () => {
    if (!dest) return
    const start = e.arrival ?? dest.start
    const outward = distance(world, world.start, e)
    const returns = dest.exits
      .filter((r) => r.destination === path && !doorIssue(maps, dest, r))
      .map((r) => distance(dest, start, r))
      .filter((n) => n >= 0)
    test(
      (outward < 0 ? '시작점에서 이 문까지 길이 없어요.' : '시작점 → 출입구 ' + outward + '칸.') +
        ' ' +
        (returns.length
          ? '도착 후 ' + Math.min(...returns) + '칸 이동해 돌아올 수 있어요.'
          : '도착 지점에서 돌아올 수 있는 문이 없어요.'),
    )
  }
  const arrival = e.arrival
    ? (dest?.exits.findIndex((r) => r.x === e.arrival?.x && r.y === e.arrival?.y) ?? -1)
    : -2
  return (
    <div className="artRow">
      <label>
        연결 월드
        <select value={e.destination ?? ''} onChange={(ev) => connect(ev.target.value || undefined)}>
          <option value="">직접 작성한 Lua로 처리</option>
          {!dest && e.destination && <option value={e.destination}>없음 · {e.destination}</option>}
          {[...maps.keys()].map((name) => (
            <option key={name} value={name}>
              {name}
              {name === path ? ' · 현재' : ''}
            </option>
          ))}
        </select>
      </label>
      {dest && (
        <>
          <label>
            도착 위치
            <select value={arrival} onChange={(ev) => connect(e.destination, dest.exits[+ev.target.value])}>
              <option value={-2}>기본 시작점</option>
              {arrival === -1 && <option value={-1}>연결 끊김</option>}
              {dest.exits.map((p, i) => (
                <option key={i} value={i}>
                  문 {i + 1} · {p.target} ({p.x}, {p.y})
                </option>
              ))}
            </select>
          </label>
          <button disabled={!!issue} onClick={check}>
            이 문에서 시험
          </button>
          <small>네 방향 이동 기준 · Lua로 사용을 적용하면 방향키로 움직이고 Enter로 문을 열어요.</small>
        </>
      )}
      {(issue || trial) && (
        <span className={issue ? 'warning' : ''} role="status">
          {issue || trial}
        </span>
      )}
      <small>도착지 이름은 기존 exitAt 호출용입니다. 연결 월드를 고르면 travel로 이동할 수 있어요.</small>
    </div>
  )
}
