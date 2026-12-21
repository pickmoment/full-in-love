import { useState } from 'react'
import { type Lesson, display } from './lesson.ts'
import { numericAnswer } from './progress.ts'

export function Extra({ lesson: l, a, b }: { lesson: Lesson; a: number; b: number }) {
  if (l.id === 'binDist' || l.id === 'chance') return <Trials lesson={l} a={a} b={b} />
  const targets: Record<string, [string, number, number]> = {
    quadrant: ['주어진 점', 2 * a - 7, 2 * b - 7],
    translate: ['이동한 포물선의 꼭짓점', a, b],
    curve: ['포물선의 꼭짓점', a, b],
    straight: ['직선이 지나는 점 중 x = 2인 점', 2, b],
    reflection: ['두 번 이동한 점', a + b, a],
    irrationalFn: ['무리함수의 시작점', a, b],
    vector: ['2u − v의 끝점 (시작점은 원점)', 2 * a - b, 0],
    rational: ['두 점근선의 교점', b, 2],
  }
  const t = targets[l.id]
  return t ? <Coordinates target={t} /> : null
}
function Coordinates({ target: [name, x, y] }: { target: [string, number, number] }) {
  const [raw, write] = useState('')
  const [message, tell] = useState('')
  const [u, v] = raw
    .replace(/^\s*\(/, '')
    .replace(/\)\s*$/, '')
    .split(',')
    .map(Number)
  const radius = Math.max(6, Math.abs(x), Math.abs(y)),
    side = radius * 2 + 1
  return (
    <details className="mathExample">
      <summary>좌표 찍기 · {name}</summary>
      <p>격자점을 선택하거나 좌표를 입력하세요. 가로가 x축, 세로가 y축이에요.</p>
      <svg
        viewBox={[-radius - 0.5, -radius - 0.5, side, side].join(' ')}
        className="mathDiagram"
        style={{ padding: 0, cursor: 'crosshair' }}
        role="img"
        aria-label="좌표 연습 격자"
        onClick={(e) => {
          const bounds = e.currentTarget.getBoundingClientRect()
          const point = (n: number) => Math.min(radius, Math.max(-radius, Math.floor(n * side) - radius))
          write(
            '(' +
              point((e.clientX - bounds.left) / bounds.width) +
              ', ' +
              point((bounds.bottom - e.clientY) / bounds.height) +
              ')',
          )
          tell('')
        }}
      >
        {Array.from({ length: side }, (_, i) => i - radius).map((n) => (
          <g key={n} stroke={n ? '#45465d' : '#a9afce'} strokeWidth={n ? 0.025 : 0.065}>
            <line x1={n} x2={n} y1={-radius} y2={radius} />
            <line y1={n} y2={n} x1={-radius} x2={radius} />
          </g>
        ))}
        {Number.isFinite(u) && Number.isFinite(v) && <circle cx={u} cy={-v} r=".2" fill="#ffcf7e" />}
      </svg>
      <div className="mathInput">
        <input
          aria-label="좌표 답"
          placeholder="(2, 3)"
          value={raw}
          onChange={(e) => {
            write(e.target.value)
            tell('')
          }}
        />
        <button
          onClick={() => {
            const parts = raw
              .trim()
              .replace(/^\((.*)\)$/, '$1')
              .split(',')
            tell(
              parts.length !== 2
                ? '(x, y)로 입력하세요.'
                : !numericAnswer(parts[0], x)
                  ? '가로 위치를 다시 보세요.'
                  : !numericAnswer(parts[1], y)
                    ? '세로 위치를 다시 보세요.'
                    : '정확한 위치예요!',
            )
          }}
        >
          좌표 확인
        </button>
      </div>
      <p role="status">{message}</p>
    </details>
  )
}
function Trials({ lesson: l, a, b }: { lesson: Lesson; a: number; b: number }) {
  const [state, set] = useState({ total: 0, hits: 0 })
  const coin = l.id === 'binDist'
  function run() {
    let hits = 0
    for (let i = 0; i < 1000; i++) {
      if (coin) {
        let heads = 0
        for (let j = 0; j < a; j++) if (Math.random() < 0.5) heads++
        if (heads === b) hits++
      } else if (Math.random() < a / (a + b)) hits++
    }
    set({ total: state.total + 1000, hits: state.hits + hits })
  }
  return (
    <details className="mathExample">
      <summary>확률 실험 · 1,000회씩 반복하기</summary>
      <p>
        {coin
          ? '동전을 ' + a + '번 던져 앞면이 ' + b + '번 나오는 경우'
          : '공을 한 개 뽑고 다시 넣을 때 파란 공이 나온 경우'}
        를 세어요. 조건을 바꾸면 기록이 초기화돼요.
      </p>
      <button onClick={run}>1,000회 시행</button>
      <p role="status">
        {state.total}회 중 {state.hits}회 ·{' '}
        {state.total ? '상대도수 ' + display(state.hits / state.total) : '시행 전'}
      </p>
      <progress max={1} value={state.hits / (state.total || 1)} aria-label="실험 상대도수" />
      <p>이론상 확률 {display(l.value(a, b) / (coin ? 1 : 100))}</p>
    </details>
  )
}
