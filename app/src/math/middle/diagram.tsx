import { books, values, elevations, gcd, display, type Lesson } from './lessons.ts'
import type { ReactNode } from 'react'
const blue = '#80b6ff',
  gold = '#ffd181',
  mint = '#80e1bc',
  pink = '#ff9cbb',
  dim = '#525574',
  white = '#f5f5ff'
const repeat = (n: number, draw: (i: number) => ReactNode) =>
  Array.from({ length: n }, (_, i) => <g key={i}>{draw(i)}</g>)
const rect = (x: number, y: number, w: number, h: number, c = blue, r = 3) => (
  <rect x={x} y={y} width={w} height={h} fill={c} rx={r} />
)
const dot = (x: number, y: number, c = mint, r = 5) => <circle cx={x} cy={y} r={r} fill={c} />
const text = (x: number, y: number, t: ReactNode, c = white) => (
  <text x={x} y={y} textAnchor="middle" fill={c} fontSize={15} dominantBaseline="central">
    {t}
  </text>
)
const line = (x: number, y: number, u: number, v: number, c = dim, w = 2) => (
  <line x1={x} y1={y} x2={u} y2={v} stroke={c} strokeWidth={w} strokeLinecap="round" />
)
const poly = (points: number[][], c = blue) => (
  <polygon
    points={points.map((p) => p.join(',')).join(' ')}
    stroke={c}
    fill={c}
    fillOpacity=".17"
    strokeWidth="2"
    strokeLinejoin="round"
  />
)
const rad = (n: number) => (n * Math.PI) / 180
function graph(id: string, a: number, b: number) {
  const [dx, dy, y0] = id === 'line' ? [40, 7, 120] : id === 'system' ? [28, 15, 190] : [32, 7, 116]
  const X = (x: number) => 210 + dx * x,
    Y = (y: number) => y0 - dy * y
  const plot = (f: (x: number) => number, c: string) => (
    <polyline
      points={Array.from({ length: 161 }, (_, i) => X(i / 10 - 8) + ',' + Y(f(i / 10 - 8))).join(' ')}
      stroke={c}
      strokeWidth="3"
      fill="none"
    />
  )
  const mark = (x: number, y: number, c = gold) => dot(X(x), Y(y), c, 6)
  return (
    <>
      {repeat(15, (i) => line(X(i - 7), 0, X(i - 7), 240, '#2d3045', 1))}
      {repeat(41, (i) => line(0, Y(i - 20), 420, Y(i - 20), '#2d3045', 1))}
      {line(0, y0, 420, y0)}
      {line(210, 0, 210, 240)}
      {text(406, y0 + 14, 'x')}
      {text(195, 14, 'y')}
      {[-10, -5, 5, 10].map((t) => Y(t) > 12 && Y(t) < 232 && <g key={t}>{text(194, Y(t), t, '#c2c7dd')}</g>)}
      {repeat(5, (i) => text(X(2 * i - 4), y0 + 15, 2 * i - 4, '#c2c7dd'))}
      {id === 'line' && (
        <>
          {plot((x) => a * x + b, blue)}
          {line(X(0), Y(b), X(3), Y(b), mint)}
          {line(X(3), Y(b), X(3), Y(3 * a + b), gold)}
          {mark(0, b, mint)}
          {mark(3, 3 * a + b)}
        </>
      )}
      {id === 'system' && (
        <>
          {plot((x) => x + a, blue)}
          {plot((x) => b - x, pink)}
          {mark((b - a) / 2, (a + b) / 2)}
        </>
      )}
      {id === 'curve' && (
        <>
          {line(X(a), 0, X(a), 240, dim)}
          {plot((x) => b - (x - a) ** 2, blue)}
          {mark(a, b, mint)}
          {mark(0, b - a * a)}
        </>
      )}
      {id === 'zeros' && (
        <>
          {plot((x) => (x - a) * (x - b), blue)}
          {mark(a, 0)}
          {mark(b, 0)}
        </>
      )}
      {id === 'scatter' &&
        [0, 1, -1, 1, -2, 1, -1, 1, 0].map((v, i) => <g key={i}>{mark(i - 4, (i - 4) * a + v * b, mint)}</g>)}
    </>
  )
}
function figure(id: string, a: number, b: number) {
  switch (id) {
    case 'groups':
    case 'chance': {
      const g = id === 'groups' ? gcd(a, b) : 1
      const row = (n: number, y: number, c: string) =>
        repeat(n, (i) => dot(210 + (i - (n - 1) / 2) * Math.min(24, 370 / n), y, c, Math.min(10, 133 / n)))
      return (
        <>
          {row(a, 80, blue)}
          {row(b, 158, gold)}
          {repeat(g - 1, (i) =>
            line(
              210 + ((i + 1) / g - 0.5) * Math.min(a * 24, 370),
              57,
              210 + ((i + 1) / g - 0.5) * Math.min(a * 24, 370),
              103,
            ),
          )}
          {repeat(g - 1, (i) =>
            line(
              210 + ((i + 1) / g - 0.5) * Math.min(b * 24, 370),
              135,
              210 + ((i + 1) / g - 0.5) * Math.min(b * 24, 370),
              181,
            ),
          )}
          {text(
            210,
            206,
            id === 'groups'
              ? '한 꾸러미에 파랑 ' + a / g + '개 · 노랑 ' + b / g + '개'
              : '전체 ' + (a + b) + '개 중 하나 뽑기',
          )}
        </>
      )
    }
    case 'signed': {
      const x = 210 + a * 18,
        u = x + b * 18
      return (
        <>
          {line(20, 135, 400, 135)}
          {repeat(21, (i) => (
            <>
              {line(30 + 18 * i, 130, 30 + 18 * i, 140)}
              {i % 2 === 0 && text(30 + 18 * i, 160, i - 10)}
            </>
          ))}
          {line(x, 135, x, 85, blue)}
          {line(x, 85, u, 85, gold, 4)}
          {b !== 0 &&
            poly(
              [
                [u, 85],
                [u - 9 * Math.sign(b), 78],
                [u - 9 * Math.sign(b), 92],
              ],
              gold,
            )}
          {dot(x, 135, blue)}
          {dot(u, 135, gold)}
          {text(x, 60, a, blue)}
          {text(u, 191, a + b, gold)}
        </>
      )
    }
    case 'terms':
    case 'ratio': {
      const n = id === 'terms' ? 8 : 6
      return (
        <>
          {repeat(a, (i) => {
            const x = 210 + 40 * (i - a / 2)
            return (
              <>
                {rect(x + 3, 44, 34, 132, dim, 6)}
                {repeat(b, (j) => rect(x + 6, 174 - (128 * (j + 1)) / n, 28, 128 / n - 3, blue))}
                {id === 'ratio' &&
                  24 / a <= 6 &&
                  line(x, 174 - (128 * 4) / a, x + 40, 174 - (128 * 4) / a, gold, 3)}
              </>
            )
          })}
          {id === 'terms'
            ? repeat(3, (i) => rect(160 + i * 36, 195, 28, 12, gold))
            : text(210, 203, a < 4 ? '24L를 담기엔 병이 작아요' : '노란 선 · 24L를 나눈 높이', gold)}
        </>
      )
    }
    case 'balance': {
      return (
        <>
          {poly(
            [
              [210, 153],
              [181, 203],
              [239, 203],
            ],
            mint,
          )}
          {line(36, 153, 384, 153, mint, 5)}
          {repeat(2, (i) => (
            <>
              {rect(44 + 43 * i, 109, 39, 40, blue)}
              {text(64 + 43 * i, 129, 'x', '#132339')}
            </>
          ))}
          {[a, b].map((n, k) => (
            <g key={k}>
              {repeat(n, (i) =>
                rect(
                  (k ? 257 : 136) + (i % (k ? 6 : 3)) * 19,
                  133 - Math.floor(i / (k ? 6 : 3)) * 19,
                  16,
                  16,
                  gold,
                ),
              )}
            </g>
          ))}
          {text(210, 35, '두 상자의 무게는 같아요')}
        </>
      )
    }
    case 'angles': {
      const wedge = (start: number, end: number, c: string) =>
        poly(
          [
            [210, 211],
            ...Array.from({ length: end - start + 1 }, (_, i) => [
              210 + 172 * Math.cos(rad(i + start)),
              211 - 172 * Math.sin(rad(i + start)),
            ]),
          ],
          c,
        )
      return (
        <>
          {wedge(0, a, blue)}
          {wedge(a, a + b, gold)}
          {wedge(a + b, 180, mint)}
          {text(210, 16, '파랑 → 노랑 → 남은 각', mint)}
        </>
      )
    }
    case 'polygon': {
      const points = Array.from({ length: a }, (_, i) => [
        210 + 99 * Math.sin((i * 2 * Math.PI) / a),
        120 - 99 * Math.cos((i * 2 * Math.PI) / a),
      ])
      const [x, y] = points[b % a]
      return (
        <>
          {poly(points)}
          {repeat(a - 3, (i) => {
            const [u, v] = points[(b + i + 2) % a]
            return line(x, y, u, v, gold)
          })}
          {dot(x, y, gold)}
        </>
      )
    }
    case 'solid': {
      const x = 210 - 20 * a,
        y = 210 - 20 * b
      return (
        <>
          {repeat(b, (i) => {
            const v = 210 - i * 20
            return (
              <>
                {poly([
                  [x, v],
                  [x + 28 * a, v],
                  [x + 28 * a, v - 20],
                  [x, v - 20],
                ])}
                {poly(
                  [
                    [x + 28 * a, v],
                    [x + 40 * a, v - 12 * a],
                    [x + 40 * a, v - 12 * a - 20],
                    [x + 28 * a, v - 20],
                  ],
                  mint,
                )}
              </>
            )
          })}
          {poly(
            [
              [x, y],
              [x + 28 * a, y],
              [x + 40 * a, y - 12 * a],
              [x + 12 * a, y - 12 * a],
            ],
            gold,
          )}
          {repeat(a - 1, (i) => (
            <>
              {line(x + 28 * (i + 1), y, x + 28 * (i + 1) + 12 * a, y - 12 * a, gold, 1)}
              {line(x + 12 * (i + 1), y - 12 * (i + 1), x + 12 * (i + 1) + 28 * a, y - 12 * (i + 1), gold, 1)}
            </>
          ))}
        </>
      )
    }
    case 'median':
    case 'spread': {
      const median = id === 'median',
        data = median ? books(a, b) : values(a, b),
        step = median ? 9 : 17,
        mean = median ? (9 + a + b) / 5 : 5
      return (
        <>
          {repeat(data.length, (i) => {
            const x = 210 + 68 * (i - (data.length - 1) / 2),
              h = step * data[i]
            return (
              <>
                {rect(x - 22, 210 - h, 44, h, median && i === 2 ? gold : blue)}
                {text(x, 196 - h, data[i])}
              </>
            )
          })}
          {line(24, 210 - step * mean, 395, 210 - step * mean, mint, 2)}
          {text(26, 195 - step * mean, '평균', mint)}
        </>
      )
    }
    case 'decimal':
    case 'powers':
      return (
        <>
          {[a, b].map((n, k) => (
            <g key={k}>
              {repeat(n, (i) => (
                <>
                  {rect(96 + i * 48, 56 + k * 70, 40, 40, k ? gold : blue)}
                  {text(116 + i * 48, 76 + k * 70, id === 'decimal' && k ? 5 : 2, '#111321')}
                </>
              ))}
              {!n && text(210, 76 + k * 70, '인수 없음')}
            </g>
          ))}
          {text(210, 201, id === 'decimal' ? '위아래 한 쌍이 10' : '같은 밑을 모두 곱하기')}
        </>
      )
    case 'limit':
      return (
        <>
          {repeat(a, (i) => {
            const x = 210 + (i - (a - 1) / 2) * 12
            return rect(x - 5, 89, 10, 58, i >= a - (a % b) ? dim : Math.floor(i / b) % 2 ? gold : blue)
          })}
          {text(210, 53, '색 한 묶음 = ' + b + '원')}
          {text(210, 177, '회색은 남는 돈')}
        </>
      )
    case 'triangle': {
      const w = b * 20 * Math.sin(rad(a / 2)),
        h = b * 20 * Math.cos(rad(a / 2)),
        y = 120 - h / 2
      return (
        <>
          {poly([
            [210, y],
            [210 - w, y + h],
            [210 + w, y + h],
          ])}
          {line(210, y, 210, y + h, mint)}
          {text(210, y - 15, a + '°', gold)}
          {text(210 - w, y + h + 18, 'α')}
          {text(210 + w, y + h + 18, 'α')}
        </>
      )
    }
    case 'distance':
    case 'similar':
    case 'trig': {
      const w = id === 'similar' ? a * b : a,
        h = id === 'similar' ? 2 * b : b
      const x = id === 'trig' ? b : w,
        y = id === 'trig' ? b * Math.tan(rad(elevations[a])) : h,
        s = Math.min(310 / x, 158 / y, 34),
        l = 210 - (x * s) / 2
      return (
        <>
          {poly([
            [l, 195],
            [l + s * x, 195],
            [l + s * x, 195 - s * y],
          ])}
          {id === 'similar' &&
            poly(
              [
                [l, 195],
                [l + s * a, 195],
                [l + s * a, 195 - 2 * s],
              ],
              gold,
            )}
          {line(l + s * x - 10, 185, l + s * x, 185)}
          {line(l + s * x - 10, 185, l + s * x - 10, 195)}
          {text(210, 216, x)}
          {text(l + s * x + 21, 195 - (s * y) / 2, id === 'trig' ? 'h' : y)}
          {text(
            183,
            164 - (s * y) / 2,
            id === 'trig' ? elevations[a] + '°' : id === 'distance' ? 'c' : '× ' + b,
            gold,
          )}
        </>
      )
    }
    case 'square':
    case 'factor':
    case 'root': {
      const root = id === 'root',
        w = root ? Math.sqrt(a + b) : id === 'factor' ? 4 : a,
        u = root ? 0 : id === 'factor' ? a : b,
        v = root ? 0 : b
      const s = Math.min(182 / (w + Math.max(u, v)), 30),
        x = 210 - ((w + u) * s) / 2,
        y = 120 - ((w + v) * s) / 2
      const block = (i: number, j: number, p: number, q: number, c: string, t: string) => (
        <>
          {rect(x + i * s, y + j * s, p * s - 2, q * s - 2, c, 1)}
          {Math.min(p * s, q * s) > 22 && text(x + (i + p / 2) * s, y + (j + q / 2) * s, t, '#111321')}
        </>
      )
      const side = id === 'factor' ? 'x' : 'a'
      return (
        <>
          {block(0, 0, w, w, blue, root ? String(a + b) : side + '²')}
          {!root && (
            <>
              {block(w, 0, u, w, mint, id === 'factor' ? 'ax' : 'ab')}
              {block(0, w, w, v, mint, id === 'factor' ? 'bx' : 'ab')}
              {block(w, w, u, v, gold, id === 'factor' ? 'ab' : 'b²')}
            </>
          )}
          {root && text(210, y - 16, '√' + (a + b))}
        </>
      )
    }
    case 'circle': {
      const point = (theta: number) => [210 + 95 * Math.cos(rad(theta)), 120 + 95 * Math.sin(rad(theta))]
      const one = point(-a / 2),
        two = point(a / 2),
        eye = point(b)
      return (
        <>
          <circle cx="210" cy="120" r="95" stroke={dim} strokeWidth="3" fill="none" />
          {poly([one, eye, two], blue)}
          {poly([one, [210, 120], two], gold)}
          {dot(210, 120, gold)}
          {dot(eye[0], eye[1], blue)}
        </>
      )
    }
    default:
      return graph(id, a, b)
  }
}
export function Diagram({ lesson, a, b, reveal }: { lesson: Lesson; a: number; b: number; reveal: boolean }) {
  return (
    <svg
      className="mathDiagram"
      viewBox="0 0 420 240"
      role="img"
      aria-label={
        !reveal
          ? lesson.title
          : lesson.title +
            ' · ' +
            lesson.formula(a, b) +
            ' · ' +
            lesson.metric +
            ' ' +
            display(lesson.value(a, b))
      }
    >
      {figure(lesson.id, a, b)}
    </svg>
  )
}
