import { useState, type ReactNode } from 'react'
import { display, type DiagramProps } from './lesson.ts'
import { plane, Plane } from './plane.tsx'

const mint = '#79ebcb',
  gold = '#ffd287',
  blue = '#87b9ff',
  gray = '#73799b',
  ink = '#e4e5fb'
const label = (x: number, y: number, s: string | number, c = ink) => (
  <text x={x} y={y} textAnchor="middle" fontSize={14} fill={c}>
    {s}
  </text>
)
const line = (x: number, y: number, u: number, v: number, c = gray) => (
  <line x1={x} y1={y} x2={u} y2={v} stroke={c} strokeWidth={2} />
)
const dot = (x: number, y: number, c = gold) => <circle cx={x} cy={y} r={5} fill={c} />
const box = (x: number, y: number, w: number, h: number, c = blue) => (
  <rect x={x} y={y} width={w} height={h} stroke={c} fill={c} fillOpacity=".25" />
)
const many = (n: number, draw: (i: number) => ReactNode) =>
  Array.from({ length: n }, (_, i) => <g key={i}>{draw(i)}</g>)
function illustration({ lesson: l, a, b, reveal }: DiagramProps) {
  const { id } = l
  const extent: Record<string, number> = {
    quadratic: b,
    width: Math.abs(l.value(a, b)),
    direct: Math.abs(a * b),
    reciprocal: a / b,
    axisOfSymmetry: Math.max((b - a) ** 2, Math.abs(2 * a - b)),
    vertex: Math.abs(b - a * a),
    tanWave: Math.abs(b * Math.PI + Math.PI / 4),
    cosWave: (b * Math.PI) / 2,
    hyperbola: Math.hypot(a, b),
  }
  const size = Math.max(8, extent[id] ?? 0)
  const view = plane([-size, size, -size, size])
  const { X, Y, curve, unit } = view
  const graph = (children: ReactNode) => <Plane view={view}>{children}</Plane>
  const mark = (x: number, y: number) => dot(X(x), Y(y))
  switch (id) {
    case 'absolute':
    case 'minus':
    case 'times':
    case 'reverse': {
      const n = l.value(a, b),
        step = 160 / Math.max(6, Math.abs(n)),
        x = (v: number) => 210 + step * v
      return (
        <>
          {line(30, 174, 390, 174)}
          {many(2 * Math.floor(175 / step) + 1, (i) => {
            const k = i - Math.floor(175 / step)
            return (
              <>
                {line(x(k), 168, x(k), 180)}
                {(step > 15 || k % 5 === 0) && label(x(k), 204, k)}
              </>
            )
          })}
          {id === 'absolute' ? (
            <>
              {line(x(a), 142, x(b), 142, mint)}
              {dot(x(a), 142)}
              {dot(x(b), 142)}
              {label(210, 100, 'a = ' + a + ' · b = ' + b)}
            </>
          ) : id === 'reverse' ? (
            <>
              {line(x(n), 174, 390, 174, mint)}
              {dot(x(n), 174)}
              {label(210, 118, '−' + a + 'x ≤ ' + b)}
              {label(210, 250, '● 경계 포함 · 오른쪽이 해의 범위', mint)}
            </>
          ) : (
            <>
              {line(x(0), 142, x(n), 142, mint)}
              {dot(x(n), 142)}
              {label(210, 100, l.formula(a, b))}
            </>
          )}
        </>
      )
    }
    case 'chord': {
      const r = 10 * a,
        half = 10 * Math.sqrt(a * a - b * b),
        y = 165 + 10 * b
      return (
        <>
          <circle cx={210} cy={165} r={r} fill="none" stroke={blue} strokeWidth={2} />
          {line(210, 165, 210, y, gold)}
          {line(210, 165, 210 + half, y, blue)}
          {line(210 - half, y, 210 + half, y, mint)}
          {dot(210, 165)}
          {dot(210, y, mint)}
          {label(210, 319, '반지름 ' + a + ' · 중심에서 현까지 ' + b)}
        </>
      )
    }
    case 'touch': {
      const x = 130 + (19 * b * b) / a,
        y = 166 - 19 * b * Math.sqrt(1 - (b / a) ** 2),
        end = 130 + 19 * a
      return (
        <>
          <circle cx={130} cy={166} r={19 * b} fill="none" stroke={blue} strokeWidth={2} />
          {line(130, 166, end, 166)}
          {line(130, 166, x, y, gold)}
          {line(x, y, end, 166, mint)}
          {dot(130, 166)}
          {dot(x, y, mint)}
          {dot(end, 166)}
          {label(x, y - 15, '접점', mint)}
          {label(210, 315, '반지름과 접선은 접점에서 수직이에요.')}
        </>
      )
    }
    case 'trapezoid':
    case 'rhombus': {
      const rhombus = id === 'rhombus',
        u = a * 26,
        v = b * 26
      return rhombus ? (
        <>
          {box(210 - u, 170 - v, 2 * u, 2 * v, gray)}
          <polygon
            points={`210,${170 - v} ${210 + u},170 210,${170 + v} ${210 - u},170`}
            stroke={mint}
            fill={mint}
            fillOpacity=".15"
          />
          {line(210 - u, 170, 210 + u, 170, blue)}
          {line(210, 170 - v, 210, 170 + v, gold)}
          {label(210 - u / 2, 160, a, blue)}
          {label(226, 170 + v / 2, b, gold)}
        </>
      ) : (
        <>
          {line(210 - u, 70, 210 + u, 70, blue)}
          {line(210 - v, 270, 210 + v, 270, blue)}
          {line(210 - u, 70, 210 - v, 270)}
          {line(210 + u, 70, 210 + v, 270)}
          {line(210 - u, 70, 210 + v, 270)}
          {line(210 - (u + v) / 2, 170, 210 + (u + v) / 2, 170, mint)}
          {dot(210 + (v - u) / 2, 170)}
          {label(210, 54, a, blue)}
          {label(210, 299, b, blue)}
          {label(210 - u / 2, 154, 'b/2')}
          {label(210 + v / 2, 154, 'a/2')}
        </>
      )
    }
    case 'induction':
    case 'difference': {
      const end = id === 'induction' ? a + b : Math.max(a, b),
        d = 244 / end
      return (
        <>
          {label(
            210,
            30,
            id === 'induction' ? '한 겹씩 더해 정사각형 키우기' : '두 정사각형을 겹쳐 차이 보기',
          )}
          {many(end, (i) =>
            many(end, (j) => {
              const k = Math.max(i, j)
              const c =
                id === 'induction'
                  ? k < a
                    ? gray
                    : k % 2
                      ? mint
                      : gold
                  : k < Math.min(a, b)
                    ? gray
                    : a > b
                      ? mint
                      : gold
              return box(88 + i * d, 48 + j * d, d - 2, d - 2, c)
            }),
          )}
          {label(210, 322, id === 'induction' ? a + '² 에서 ' + end + '² 까지' : a + '² − ' + b + '²')}
        </>
      )
    }
    case 'matrixSize':
    case 'productCases': {
      const clothing = id === 'productCases'
      const start = 210 - b * 22,
        top = 176 - a * 19
      return (
        <>
          {label(210, 26, clothing ? '열마다 다른 바지 한 벌' : '결과 행렬의 열은 ' + b + '개', gold)}
          {many(b, (j) => label(start + 22 + 44 * j, top - 6, j + 1, gold))}
          {many(a, (i) => (
            <>
              {label(start - 18, top + 24 + i * 38, i + 1, blue)}
              {many(b, (j) => box(start + 44 * j + 3, top + 38 * i + 3, 38, 32, mint))}
            </>
          ))}
          {label(210, 327, clothing ? '행마다 다른 윗옷 한 벌' : '결과 행렬의 행은 ' + a + '개', blue)}
        </>
      )
    }
    case 'normal':
      return graph(
        <>
          {curve((x) => a * (x - b), blue)}
          {curve((x) => (b - x) / a, mint)}
          {mark(b, 0)}
          {mark(0, b / a)}
        </>,
      )
    case 'reflection':
      return graph(
        <>
          {curve((x) => x, gray)}
          {line(X(a), Y(b), X(b), Y(a), blue)}
          {line(X(b), Y(a), X(a + b), Y(a), mint)}
          {dot(X(a), Y(b), blue)}
          {dot(X(b), Y(a))}
          {dot(X(a + b), Y(a), mint)}
        </>,
      )
    case 'quadratic':
      return graph(
        <>
          {curve((x) => (x - a) ** 2 - b, mint)}
          {mark(a + Math.sqrt(b), 0)}
          {mark(a - Math.sqrt(b), 0)}
        </>,
      )
    case 'polyProduct': {
      const cells = [
        ['×', 'x²', b + 'x', '1'],
        ['x', 'x³', b + 'x²', 'x'],
        [a, a + 'x²', a * b + 'x', a],
      ]
      return (
        <>
          {label(210, 42, '한 행과 한 열에서 한 항씩 골라 곱해요.')}
          {cells.map((row, i) =>
            row.map((s, j) => {
              const x = 46 + 84 * j,
                y = 68 + 64 * i
              const c = (i === 1 && j === 3) || (i === 2 && j === 2) ? mint : i && j ? blue : gray
              return (
                <g key={i + ',' + j}>
                  {box(x, y, 76, 56, c)}
                  {label(x + 38, y + 33, s, c === gray ? ink : c)}
                </g>
              )
            }),
          )}
          {label(210, 300, '초록 두 칸의 일차항을 모아 보세요.', mint)}
        </>
      )
    }
    case 'lcm': {
      const end = l.value(a, b),
        x = (t: number) => 48 + (324 * t) / end
      return (
        <>
          {label(210, 44, '두 종이 동시에 울리는 첫 순간')}
          {[a, b].map((period, i) => {
            const y = 120 + 100 * i,
              c = i ? gold : blue
            return (
              <g key={i}>
                {label(82, y - 27, period + '분 간격', c)}
                {line(48, y, 372, y)}
                {many(end / period + 1, (j) => dot(x(period * j), y, c))}
                {many(end / period, (j) => label(x(period * j), y + 30, period * j, c))}
              </g>
            )
          })}
          {line(372, 101, 372, 239, mint)}
          {dot(372, 120, mint)}
          {dot(372, 220, mint)}
          {label(372, 262, reveal ? end + '분' : '?', mint)}
          {label(210, 310, '출발 시각은 0분이에요.')}
        </>
      )
    }
    case 'coprime': {
      return (
        <>
          {label(210, 44, '두 줄에서 겹치는 약수를 찾아보세요.')}
          {[a, b].map((n, i) => (
            <g key={i}>
              {label(75, 98 + 100 * i, n + '의 약수')}
              {many(12, (j) => {
                const x = 34 + 32 * j,
                  y = 136 + 100 * i
                const on = n % (j + 1) === 0
                const c = on ? (a % (j + 1) || b % (j + 1) ? blue : mint) : gray
                return (
                  <>
                    {on && box(x - 14, y - 20, 28, 40, c)}
                    {label(x, y + 5, j + 1, c)}
                  </>
                )
              })}
            </g>
          ))}
          {label(210, 303, '초록은 두 수를 모두 나누는 수예요.', mint)}
        </>
      )
    }
    case 'prime': {
      const nums = Array.from({ length: b + 1 }, (_, i) => a + i)
      return (
        <>
          {label(210, 55, '1과 자기 자신 외에 약수가 있을까요?')}
          {nums.map((n, i) => {
            const x = 66 + (i % 4) * 96,
              y = 117 + Math.floor(i / 4) * 108
            const divisors = Array.from({ length: n }, (_, j) => j + 1).filter((j) => n % j === 0)
            const c = divisors.length === 2 ? mint : gray
            return (
              <g key={n}>
                {box(x - 39, y - 32, 78, 78, c)}
                {label(x, y, n, c)}
                {label(x, y + 25, '약수 ' + divisors.length + '개')}
              </g>
            )
          })}
          {label(210, 308, '약수가 두 개인 수를 세어 보세요.', mint)}
        </>
      )
    }
    case 'construct': {
      const u = 10 * a,
        v = 10 * b
      return (
        <>
          <circle cx="147" cy="158" r={u} stroke={blue} fill="none" strokeWidth={2} />
          <circle cx="267" cy="158" r={v} stroke={gold} fill="none" strokeWidth={2} />
          {line(147, 158, 267, 158)}
          {dot(147, 158, blue)}
          {dot(267, 158, gold)}
          {label(210, 40, '셋째 변을 12로 고정한 작도 예시')}
          {a + b > 12 &&
            many(2, (i) => {
              const d = (u * u - v * v + 14400) / 240,
                y = 158 + (i ? 1 : -1) * Math.sqrt(u * u - d * d)
              return (
                <>
                  {line(147, 158, 147 + d, y, mint)}
                  {line(267, 158, 147 + d, y, mint)}
                </>
              )
            })}
          {label(
            210,
            304,
            a + b === 12
              ? '한 점에서 만나 직선이 돼요.'
              : a + b < 12
                ? '두 원이 만나지 않아요.'
                : '두 교점 중 하나를 골라 연결해요.',
          )}
        </>
      )
    }
    case 'circumcenter': {
      const r = 10 * (a + b)
      return (
        <>
          <circle cx="210" cy="165" r={r} fill="none" stroke={blue} strokeWidth={2} />
          {line(210 - r, 165, 210 + r, 165, mint)}
          {line(210 - r, 165, 210, 165 - r, mint)}
          {line(210, 165 - r, 210 + r, 165, mint)}
          {dot(210, 165)}
          {label(210, 195, '외심', gold)}
          {label(210, 316, '빗변의 길이 ' + (a + b))}
        </>
      )
    }
    case 'chord':
    case 'touch': {
      const r = a * 10,
        s = b * 10
      if (id === 'chord') {
        const w = Math.sqrt(r * r - s * s)
        return (
          <>
            <circle cx="210" cy="160" r={r} fill="none" stroke={blue} strokeWidth={2} />
            {line(210 - w, 160 - s, 210 + w, 160 - s, mint)}
            {line(210, 160, 210, 160 - s, gold)}
            {line(210, 160, 210 + w, 160 - s, blue)}
            {dot(210, 160)}
            {label(210, 314, '중심에서 현까지 ' + b)}
          </>
        )
      }
      const x = (s * s) / r,
        y = Math.sqrt(s * s - x * x)
      return (
        <>
          <circle cx="165" cy="165" r={s} fill="none" stroke={blue} strokeWidth={2} />
          {line(165, 165, 165 + r, 165)}
          {line(165, 165, 165 + x, 165 - y, blue)}
          {line(165 + x, 165 - y, 165 + r, 165, mint)}
          {dot(165 + x, 165 - y)}
          {label(210, 292, '접점에서 반지름과 접선은 수직이에요.')}
        </>
      )
    }
    case 'area':
    case 'fundamental': {
      const scale = 220 / (b * b)
      const path = Array.from(
        { length: 61 },
        (_, i) => 55 + 5 * i + ',' + (284 - scale * ((i * b) / 60) ** 2),
      ).join(' ')
      return (
        <>
          {line(55, 50, 55, 284)}
          {line(55, 284, 365, 284)}
          <polygon
            points={path + (id === 'area' ? '' : ' 355,284')}
            fill={mint}
            fillOpacity=".25"
            stroke={mint}
            strokeWidth="2"
          />
          {label(55, 310, 0)}
          {label(355, 310, b)}
          {label(335, 43, id === 'area' ? a * b * b : 3 * a * b * b, gold)}
          {label(176, 85, id === 'area' ? '직선과 포물선 사이' : '곡선과 가로축 사이')}
        </>
      )
    }
    case 'space':
    case 'sphereEq': {
      const V = (x: number, y: number, z: number) =>
        [210 + 23 * x - 10 * y, 205 + 6 * x + 12 * y - 23 * z] as const
      const O = V(0, 0, 0),
        P = id === 'space' ? V(a, 0, 0) : V(a, b, 2),
        Q = id === 'space' ? V(0, b, 3) : O,
        H = id === 'space' ? V(0, b, 0) : V(a, b, 0)
      return (
        <>
          {line(...V(-6, 0, 0), ...V(6, 0, 0))}
          {line(...V(0, -6, 0), ...V(0, 6, 0))}
          {line(...O, ...V(0, 0, 6))}
          {label(360, 248, 'x')}
          {label(140, 290, 'y')}
          {label(210, 55, 'z')}
          {line(...P, ...H, blue)}
          {line(...H, ...Q, blue)}
          {line(...P, ...Q, mint)}
          {dot(...P)}
          {dot(...Q)}
          {id === 'sphereEq' && (
            <circle cx={P[0]} cy={P[1]} r={69} stroke={blue} fill={blue} fillOpacity=".1" />
          )}
          {label(210, 325, id === 'space' ? '두 점 사이와 수평면 위의 거리' : '구의 중심과 원점을 연결해요.')}
        </>
      )
    }
    case 'quadrant':
      return graph(mark(2 * a - 7, 2 * b - 7))
    case 'direct':
      return graph(
        <>
          {curve((x) => a * x, mint)}
          {mark(b, a * b)}
        </>,
      )
    case 'reciprocal':
      return graph(
        <>
          {curve((x) => a / x, mint, 0.1, view.xMax)}
          {mark(b, a / b)}
        </>,
      )
    case 'width':
      return graph(
        <>
          {curve((x) => (2 * a - 7) * x * x, mint)}
          {mark(b, l.value(a, b))}
        </>,
      )
    case 'translate':
      return graph(
        <>
          {curve((x) => x * x, gray)}
          {curve((x) => (x - a) ** 2 + b, mint)}
          {mark(a, b)}
        </>,
      )
    case 'axisOfSymmetry':
      return graph(
        <>
          {curve((x) => (x - a) ** 2, mint)}
          {line(X(a), 20, X(a), 320)}
          {mark(b, (b - a) ** 2)}
          {mark(2 * a - b, (b - a) ** 2)}
        </>,
      )
    case 'vertex':
      return graph(curve((x) => x * x + 2 * a * x + b, mint))
    case 'crossing':
      return graph(
        <>
          {curve((x) => a * x, blue)}
          {curve((x) => b - x, gold)}
        </>,
      )
    case 'parallelLines':
      return graph(
        <>
          {curve((x) => a * x + 9, blue)}
          {curve((x) => a * (x - 2) + b, gold)}
          {mark(2, b)}
        </>,
      )
    case 'straight':
      return graph(
        <>
          {curve((x) => a * (x - 2) + b, mint)}
          {mark(2, b)}
        </>,
      )
    case 'intercept':
      return graph(
        <>
          {curve((x) => a * x + b, mint)}
          {mark(-b / a, 0)}
        </>,
      )
    case 'slope':
      return graph(
        <>
          {curve((x) => a + (x * (b - a)) / 3, mint)}
          {mark(0, a)}
          {mark(3, b)}
        </>,
      )
    case 'circleLine':
      return graph(
        <>
          <circle cx={X(0)} cy={Y(0)} r={unit * a} fill="none" stroke={mint} strokeWidth={2} />
          {curve(() => b, gold)}
        </>,
      )
    case 'rational':
      return graph(
        <>
          {line(X(b), 20, X(b), 320)}
          {curve(() => 2, gray)}
          {curve((x) => a / (x - b) + 2, mint, view.xMin, b - 0.02)}
          {curve((x) => a / (x - b) + 2, mint, b + 0.02, view.xMax)}
        </>,
      )
    case 'irrationalFn':
      return graph(
        <>
          {curve((x) => Math.sqrt(x - a) + b, mint, a, view.xMax)}
          {mark(a, b)}
        </>,
      )
    case 'cosWave':
      return graph(
        <>
          {curve((x) => a * Math.cos(x), mint)}
          {mark((b * Math.PI) / 2, l.value(a, b))}
        </>,
      )
    case 'tanWave':
      return graph(
        <>
          {many(9, (i) => {
            const x = (i - 4) * Math.PI
            return curve((t) => a * Math.tan(t), mint, x - 1.57, x + 1.57)
          })}
          {mark(b * Math.PI + Math.PI / 4, a)}
        </>,
      )
    case 'wavePeriod':
      return graph(curve((x) => a * Math.sin(b * x), mint))
    case 'oneSided':
      return graph(
        <>
          {curve((x) => x + a, mint, view.xMin, 0)}
          {curve((x) => 2 * x + b, blue, 0, view.xMax)}
          <circle cx={X(0)} cy={Y(a)} r={5} stroke={mint} fill="#151624" />
          {mark(0, b)}
        </>,
      )
    case 'ellipse': {
      const u = plane([-13, 13, -13, 13])
      return (
        <Plane view={u}>
          <ellipse
            cx={u.X(0)}
            cy={u.Y(0)}
            rx={u.unit * a}
            ry={u.unit * Math.sqrt(a * a - b * b)}
            fill="none"
            stroke={mint}
            strokeWidth={3}
          />
          {dot(u.X(b), u.Y(0))}
          {dot(u.X(-b), u.Y(0))}
        </Plane>
      )
    }
    case 'hyperbola':
      return graph(
        <>
          {mark(-Math.hypot(a, b), 0)}
          {mark(Math.hypot(a, b), 0)}
          {curve((x) => (b * x) / a, gray)}
          {curve((x) => (-b * x) / a, gray)}
          {many(2, (i) => (
            <polyline
              fill="none"
              stroke={mint}
              strokeWidth={3}
              points={Array.from({ length: 201 }, (_, k) => {
                const y = (k - 100) / 10
                return X((i ? 1 : -1) * a * Math.hypot(1, y / b)) + ',' + Y(y)
              }).join(' ')}
            />
          ))}
        </>,
      )
    case 'sinRatio':
    case 'cosRatio': {
      const x = 85 + 40 * b,
        y = 295 - 40 * a
      return (
        <>
          {line(85, 295, x, 295, blue)}
          {line(x, 295, x, y, mint)}
          {line(85, 295, x, y, gold)}
          {label((85 + x) / 2, 318, 'b = ' + b, blue)}
          {label(x + 32, (295 + y) / 2, 'a = ' + a, mint)}
          {label((85 + x) / 2 - 20, (295 + y) / 2 - 10, '빗변', gold)}
          {label(104, 292, 'θ')}
        </>
      )
    }
    case 'arc':
    case 'sector': {
      const r = 16 * a,
        t = (b * Math.PI) / 6
      return (
        <>
          <circle cx="210" cy="165" r={r} stroke={gray} fill="none" />
          <path
            d={
              b === 12
                ? 'M ' +
                  (210 - r) +
                  ' 165 a ' +
                  r +
                  ' ' +
                  r +
                  ' 0 1 0 ' +
                  2 * r +
                  ' 0 a ' +
                  r +
                  ' ' +
                  r +
                  ' 0 1 0 ' +
                  -2 * r +
                  ' 0'
                : 'M 210 165 h ' +
                  r +
                  ' A ' +
                  r +
                  ' ' +
                  r +
                  ' 0 ' +
                  (b > 6 ? 1 : 0) +
                  ' 0 ' +
                  (210 + r * Math.cos(t)) +
                  ' ' +
                  (165 - r * Math.sin(t)) +
                  ' Z'
            }
            fill={mint}
            fillOpacity=".2"
            stroke={mint}
            strokeWidth={3}
          />
          {label(210, 325, '중심각 ' + 30 * b + '° · 반지름 ' + a)}
        </>
      )
    }
    case 'pyramid':
    case 'cone':
    case 'cylinder': {
      const r = 18 * a,
        h = 34 * b,
        y = 285 - h
      return (
        <>
          {id === 'pyramid' ? (
            <>
              <polygon
                points={
                  '210,' +
                  (285 - r / 3) +
                  ' ' +
                  (210 + r) +
                  ',285 210,' +
                  (285 + r / 3) +
                  ' ' +
                  (210 - r) +
                  ',285'
                }
                fill="#24444a"
                stroke={mint}
              />
              {line(210, y, 210, 285 + r / 3, blue)}
            </>
          ) : (
            <ellipse cx={210} cy={285} rx={r} ry={r / 3} fill="#24444a" stroke={mint} />
          )}
          {id === 'cylinder' && <ellipse cx={210} cy={y} rx={r} ry={r / 3} fill="#24344e" stroke={blue} />}
          {many(2, (i) => {
            const x = 210 + (i ? 1 : -1) * r
            return line(x, 285, id === 'cylinder' ? x : 210, y, blue)
          })}
          {line(210, y, 210, 285, gold)}
          {label(210, 32, '높이 ' + b + ' · ' + (id === 'pyramid' ? '밑면 한 변 ' : '반지름 ') + a)}
        </>
      )
    }
    case 'histogram':
      return (
        <>
          {line(48, 290, 375, 290)}
          {box(70, 290 - a * 38, 140, a * 38, mint)}
          {box(210, 290 - b * 38, 140, b * 38)}
          {label(140, 280 - a * 38, a)}
          {label(280, 280 - b * 38, b)}
          {label(140, 317, '첫 구간')}
          {label(280, 317, '둘째 구간')}
        </>
      )
    case 'box':
    case 'compareBox':
    case 'paired': {
      const row = (y: number, lo: number, mid: number, hi: number, max: number) => {
        const x = (v: number) => 45 + (330 * v) / max
        return (
          <>
            {line(x(0), y, x(max), y)}
            {box(x(lo), y - 24, x(hi) - x(lo), 48)}
            {line(x(mid), y - 24, x(mid), y + 24, gold)}
            {label(x(lo), y - 35, lo)}
            {label(x(hi), y + 46, hi)}
            {label(x(mid), y - 35, mid, gold)}
          </>
        )
      }
      if (id === 'paired')
        return (
          <>
            {many(4, (i) => dot(78 + i * 88, 165 - (i < 2 ? a : b) * 22, mint))}
            {line(44, 165, 375, 165)}
            {label(210, 205, 'y값의 상자그림')}
            {box(50 + 45 * Math.min(a, b), 255, 45 * Math.abs(a - b), 44)}
            {line(50 + 22.5 * (a + b), 255, 50 + 22.5 * (a + b), 299, gold)}
            {label(50 + 45 * a, 247, a)}
            {label(50 + 45 * b, 323, b)}
          </>
        )
      return id === 'box' ? (
        row(170, a, 7, 8 + b, 16)
      ) : (
        <>
          {row(90, 10 - a, 10, 10 + a, 20)}
          {row(245, 10 - b, 10, 10 + b, 20)}
        </>
      )
    }
    case 'normalDist':
      return (
        <>
          {line(30, 285, 390, 285)}
          <polyline
            stroke={mint}
            strokeWidth={3}
            fill="none"
            points={Array.from({ length: 361 }, (_, i) => {
              const z = (i - 180) / 14 / a
              return 30 + i + ',' + (285 - (230 * Math.exp((-z * z) / 2)) / a)
            }).join(' ')}
          />
          {line(210, 48, 210, 285)}
          {line(210 + 14 * b, 55, 210 + 14 * b, 285, gold)}
          {label(210, 312, '평균 10')}
          {label(210 + 14 * b, 35, '관측값 ' + (10 + b), gold)}
        </>
      )
  }
}
function polynomial(q: number, m: number) {
  const term = (n: number) => (Math.abs(n) === 1 ? '' : Math.abs(n)) + 'x'
  const linear = term(m)
  if (!q) return (m < 0 ? '−' : '') + linear
  return (q < 0 ? '−' : '') + term(q) + '²' + (m < 0 ? ' − ' : ' + ') + linear
}

function PolynomialSum({ a, b, reveal }: DiagramProps) {
  const curves = [
    { name: '첫째 식', color: blue, q: a, m: 3 },
    { name: '둘째 식', color: gold, q: b, m: -1 },
    { name: '두 식의 합', color: mint, q: a + b, m: 2 },
  ]
  const values = curves.map(({ q, m }) => q + m)
  // Keep the axes fixed while the dials move. At x = 1 the sum ranges from −6 to 10.
  const g = plane([-4, 4, -6, 10])
  const number = (n: number) => String(n).replace('-', '−')
  return (
    <>
      {reveal && (
        <div className="mathPolySum">
          {curves.map(({ name, color, q, m }) => (
            <div key={name} style={{ color }}>
              {name}
              <strong>y = {polynomial(q, m)}</strong>
            </div>
          ))}
        </div>
      )}
      <svg
        className="mathDiagram"
        viewBox="0 0 420 340"
        role="img"
        aria-label={`다항식의 덧셈 · a = ${a}, b = ${b}. 파란 선과 노란 선을 더한 그래프가 민트색 선이에요.`}
      >
        <Plane view={g}>
          {curves.map(({ color, q, m }) => (
            <g key={color}>{g.curve((x) => q * x * x + m * x, color)}</g>
          ))}
          {reveal && (
            <g stroke="#151624" strokeWidth={1.5}>
              <line
                x1={g.X(1)}
                x2={g.X(1)}
                y1={g.Y(g.yMax)}
                y2={g.Y(g.yMin)}
                stroke={ink}
                strokeDasharray="4 4"
              />
              {curves.map(({ color }, i) => {
                // Use concentric markers when two or three values coincide.
                const overlaps = values.slice(i + 1).filter((v) => v === values[i]).length
                return (
                  <circle key={color} cx={g.X(1)} cy={g.Y(values[i])} r={5 + overlaps * 4} fill={color} />
                )
              })}
            </g>
          )}
        </Plane>
        {reveal && label(g.X(1), 335, '1')}
      </svg>
      {reveal ? (
        <div className="mathPolyValues">
          같은 x에서 파란 선과 노란 선의 y값을 더하면 민트색 선의 y값이 돼요.
          <div>
            x = 1일 때　<span style={{ color: blue }}>{number(values[0])}</span>
            {' + '}
            <span style={{ color: gold }}>{values[1] < 0 ? '(' + number(values[1]) + ')' : values[1]}</span>
            {' = '}
            <span style={{ color: mint }}>{number(values[2])}</span>
          </div>
        </div>
      ) : (
        <div className="mathLegend">
          <span style={{ color: blue }}>ax² + 3x</span>
          <span style={{ color: gold }}>bx² − x</span>
          <span style={{ color: mint }}>두 식의 합</span>
        </div>
      )}
    </>
  )
}

export function ModelDiagram(props: DiagramProps) {
  const { a, b, lesson: l, reveal } = props
  const [axis, change] = useState(0)
  if (l.id === 'polySum') return <PolynomialSum {...props} />
  const art = illustration(props)
  const d = l.dials[axis]
  const values = Array.from({ length: d[2] - d[1] + 1 }, (_, i) =>
    axis ? l.value(a, d[1] + i) : l.value(d[1] + i, b),
  )
  const min = Math.min(0, ...values),
    max = Math.max(0, ...values)
  const y = (v: number) => 268 - (198 * (v - min)) / (max - min || 1)
  const focus = (axis ? b : a) - d[1]
  const w = 338 / values.length
  return (
    <>
      <svg
        className="mathDiagram"
        viewBox="0 0 420 340"
        role="img"
        aria-label={l.title + ' · ' + l.dials[0][0] + ' = ' + a + ', ' + l.dials[1][0] + ' = ' + b}
      >
        {art ?? (
          <>
            {label(210, 30, (axis ? 'a = ' + a : 'b = ' + b) + ' 고정 · ' + l.metric)}
            {line(41, y(0), 379, y(0))}
            {many(values.length, (i) => {
              const v = values[i],
                x = 41 + w * (i + 0.5),
                c = i === focus ? gold : blue
              return (
                <>
                  <rect
                    x={x - w * 0.36}
                    y={Math.min(y(0), y(v))}
                    height={Math.max(2, Math.abs(y(0) - y(v)))}
                    width={w * 0.72}
                    fill={c}
                    opacity={i === focus ? 1 : 0.58}
                    rx={2}
                  />
                  {(i === focus || values.length <= 11) && label(x, 300, i + d[1], c)}
                  {reveal &&
                    i === focus &&
                    label(Math.min(365, Math.max(55, x)), y(v) + (v < 0 ? 20 : -10), display(v), gold)}
                </>
              )
            })}
            {label(210, 326, d[0] + ' 값 · ' + d[1] + ' ~ ' + d[2])}
          </>
        )}
      </svg>
      {!art && (
        <div className="mathFilters" style={{ justifyContent: 'center' }}>
          {l.dials.map(([key], i) => (
            <button key={key} aria-pressed={axis === i} onClick={() => change(i)}>
              {key} 변화 보기
            </button>
          ))}
        </div>
      )}
    </>
  )
}
