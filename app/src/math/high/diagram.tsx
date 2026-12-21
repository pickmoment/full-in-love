import type { ReactNode } from 'react'
import { plane, Plane, captionedViewBox, type Bounds } from '../plane.tsx'
import { resultText, type DiagramProps } from '../lesson.ts'
import { perm, signed } from './lessons.ts'

const blue = '#87bcff',
  mint = '#77e9c2',
  gold = '#ffcd76',
  ink = '#f1f0ff',
  pink = '#ff97b6',
  dim = '#696f92',
  grid = '#30334c',
  bg = '#151624'
const repeat = (n: number, draw: (i: number) => ReactNode) =>
  Array.from({ length: n }, (_, i) => <g key={i}>{draw(i)}</g>)
const line = (x: number, y: number, u: number, v: number, c = dim, w = 2, dashed = false) => (
  <line x1={x} y1={y} x2={u} y2={v} stroke={c} strokeWidth={w} strokeDasharray={dashed ? '5 4' : undefined} />
)
const text = (x: number, y: number, s: ReactNode, c = ink, size = 16) => (
  <text x={x} y={y} textAnchor="middle" dominantBaseline="central" fill={c} fontSize={size}>
    {s}
  </text>
)
const dot = (x: number, y: number, c = gold, r = 6) => <circle cx={x} cy={y} r={r} fill={c} />
const box = (x: number, y: number, w: number, h: number, c: string) => (
  <rect x={x} y={y} width={w} height={h} rx={4} fill={c} />
)

const ranges: Record<string, Bounds> = {
  remainder: [-4, 4, -2, 19],
  complex: [-10, 8, -6, 6],
  discriminant: [-2, 7, -11, 9],
  circle: [-8, 8, -4, 4],
  inverse: [-5, 8, -5, 8],
  sine: [-6, 6, -6, 6],
  logarithm: [0, 6, 0, 10],
  limit: [-4, 4, -9, 9],
  derivative: [-4, 4, -3, 18],
  tangent: [-4, 4, -9, 14],
  minimum: [-5, 5, -9, 8],
  integral: [0, 6, 0, 10],
  dot: [-4, 4, -4, 4],
  focus: [-6, 6, -4, 9],
}
function plot({ lesson: l, a, b }: DiagramProps) {
  const id = l.id
  const value = l.value(a, b)
  const [left, right, bottom, top] = ranges[id]
  const peak = id === 'logarithm' ? b : id === 'integral' ? a * b : top
  const view = plane([left, right, bottom, Math.max(top, peak)])
  const { X, Y, unit } = view
  const segment = (x: number, y: number, u: number, v: number, c = gold, dash = false) =>
    line(X(x), Y(y), X(u), Y(v), c, 2, dash)
  const mark = (x: number, y: number, c = gold) => dot(X(x), Y(y), c)
  const curve = (f: (x: number) => number, c = blue) => view.curve(f, c)
  const arrow = (x: number, y: number, c: string) => (
    <>
      {segment(0, 0, x, y, c)}
      <path
        d="M0 0L-13 -5L-10 0L-13 5Z"
        fill={c}
        transform={`translate(${X(x)} ${Y(y)}) rotate(${(Math.atan2(-y, x) * 180) / Math.PI})`}
      />
    </>
  )
  const draw = (caption: ReactNode, marks: ReactNode) => (
    <>
      <Plane view={view} axes={id === 'integral' ? ['t', 'v'] : undefined}>
        {marks}
      </Plane>
      {typeof caption === 'string' ? text(210, 350, caption, ink, 15) : caption}
    </>
  )
  switch (id) {
    case 'remainder':
      return draw(
        `P(x) = x² ${signed(a)}x + 1　·　x = ${b}`,
        <>
          {curve((x) => x * x + a * x + 1)}
          {segment(b, 0, b, value, gold, true)}
          {mark(b, value)}
        </>,
      )
    case 'complex':
      return draw(
        '가로축은 실수 부분, 세로축은 허수 부분',
        <>
          {segment(0, 0, value, a + b, blue)}
          {segment(value, 0, value, a + b, gold, true)}
          {mark(value, a + b)}
        </>,
      )
    case 'discriminant':
      return draw(
        `y = x² − ${a}x ${signed(b)}`,
        <>
          {curve((x) => x * x - a * x + b)}
          {value >= 0 && (
            <>
              {mark((a - Math.sqrt(value)) / 2, 0)}
              {mark((a + Math.sqrt(value)) / 2, 0)}
            </>
          )}
        </>,
      )
    case 'circle':
      return draw(
        `중심 (${a}, 0)　·　반지름 ${b}`,
        <>
          <circle
            cx={X(a)}
            cy={Y(0)}
            r={b * unit}
            fill={blue}
            fillOpacity=".09"
            stroke={blue}
            strokeWidth={3}
          />
          {segment(a, 0, a, b)}
          {mark(a, 0)}
        </>,
      )
    case 'inverse':
      return draw(
        `파랑 y = 2x + ${a}　·　민트 y = (x − ${a}) / 2`,
        <>
          {curve((x) => x, dim)}
          {curve((x) => 2 * x + a)}
          {curve((x) => (x - a) / 2, mint)}
          {segment(value, b, b, value, gold, true)}
          {mark(value, b)}
          {mark(b, value)}
        </>,
      )
    case 'logarithm':
      return draw(
        `두 그래프 y = ${a}ˣ, y = ${b}의 교점에서 x좌표를 읽어요.`,
        <>
          {view.curve((x) => a ** x, blue, view.xMin, Math.log(view.yMax + 1) / Math.log(a))}
          {segment(view.xMin, b, view.xMax, b, gold, true)}
          {segment(value, 0, value, b, gold, true)}
          {mark(value, b)}
        </>,
      )
    case 'sine': {
      const x = a * Math.cos((b * Math.PI) / 6)
      return draw(
        'x축 위쪽은 y > 0, 아래쪽은 y < 0이에요.',
        <>
          <circle cx={X(0)} cy={Y(0)} r={a * unit} fill="none" stroke={blue} strokeWidth={2} />
          {b > 0 && (
            <polyline
              fill="none"
              stroke={dim}
              strokeWidth={2}
              points={Array.from(
                { length: b * 6 + 1 },
                (_, i) =>
                  X(a * 0.55 * Math.cos((i * Math.PI) / 36)) +
                  ',' +
                  Y(a * 0.55 * Math.sin((i * Math.PI) / 36)),
              ).join(' ')}
            />
          )}
          {segment(0, 0, x, value, mint)}
          {segment(x, 0, x, value, pink)}
          {mark(x, value)}
        </>,
      )
    }
    case 'limit':
      return draw(
        `x = ${a}에서는 함수값이 없어요.`,
        <>
          {curve((x) => x + a + b)}
          {segment(a, 0, a, value, gold, true)}
          {dot(X(a), Y(value), gold, 7)}
          {dot(X(a), Y(value), bg, 4)}
        </>,
      )
    case 'tangent':
    case 'derivative': {
      const f = (x: number) => x * x + (id === 'tangent' ? a : a * x)
      const slope = id === 'tangent' ? 2 * b : value
      return draw(
        `y = x² ${id === 'tangent' ? '+ ' + a : signed(a) + 'x'}　·　접점 (${b}, ${f(b)})`,
        <>
          {curve(f)}
          {curve((x) => slope * (x - b) + f(b), mint)}
          {mark(b, f(b))}
        </>,
      )
    }
    case 'minimum':
      return draw(
        `y = x² ${signed(-2 * a)}x + ${b}`,
        <>
          {curve((x) => x * x - 2 * a * x + b)}
          {segment(a - 2, value, a + 2, value, mint)}
          {mark(a, value)}
        </>,
      )
    case 'integral':
      return draw(
        `시간 t (초)　·　속도 v (m/s)　·　v(${b}) = ${a * b}`,
        <>
          <polygon points={`${X(0)},${Y(0)} ${X(b)},${Y(0)} ${X(b)},${Y(a * b)}`} fill={mint} opacity=".3" />
          {segment(0, 0, 6, 6 * a, blue)}
          {segment(b, 0, b, a * b)}
          {mark(b, a * b)}
        </>,
      )
    case 'dot':
      return draw(
        <>
          {text(112, 350, `u = (${a}, 2)`, blue)}
          {text(308, 350, `v = (3, ${b})`, mint)}
        </>,
        <>
          {arrow(a, 2, blue)}
          {arrow(3, b, mint)}
        </>,
      )
    case 'focus':
      return draw(
        `초점 (0, ${a})　·　준선 y = −${a}`,
        <>
          {curve((x) => (x * x) / (4 * a))}
          {segment(view.xMin, -a, view.xMax, -a, dim)}
          {segment(b, value, b, -a, mint)}
          {segment(b, value, 0, a, gold)}
          {mark(0, a)}
          {mark(b, value, pink)}
        </>,
      )
  }
}

function figure(props: DiagramProps) {
  const { lesson: l, a, b, reveal } = props
  switch (l.id) {
    case 'permutation':
    case 'combination':
      return (
        <>
          {repeat(a, (i) => dot(210 + (i - (a - 1) / 2) * 38, 40, i < b ? gold : dim, 12))}
          {repeat(b, (i) => {
            const x = 210 + (i - (b - 1) / 2) * 80
            return (
              <>
                {box(x - 35, 86, 70, 55, grid)}
                {text(x, 113, a - i + '명', blue)}
                {text(x, 163, i + 1 + '번째', ink, 14)}
              </>
            )
          })}
          {text(
            210,
            218,
            l.id === 'permutation'
              ? '자리마다 남은 후보 수를 곱해요.'
              : `한 팀을 뽑는 ${perm(b, b)}가지 순서를 한 번만 세요.`,
            mint,
          )}
        </>
      )
    case 'matrix':
      return (
        <>
          {text(111, 37, '행렬 A', blue)}
          {text(309, 37, '행렬 B', mint)}
          {box(49, 69, 124, 48, '#274466')}
          {box(311, 69, 60, 100, '#20534d')}
          {repeat(8, (i) =>
            text(
              81 + 198 * Math.floor(i / 4) + 62 * (i % 2),
              93 + 52 * (Math.floor(i / 2) % 2),
              [a, 2, 1, 4, 2, 3, 1, b][i],
            ),
          )}
          {repeat(2, (i) => (
            <path
              transform={`translate(${i * 198} 0)`}
              d="M47 62H38V176H47 M175 62H184V176H175"
              stroke={dim}
              fill="none"
              strokeWidth={3}
            />
          ))}
          {text(210, 119, '×')}
          {text(210, 217, '파란 행의 두 수와 민트색 열의 두 수를 짝지어요.')}
        </>
      )
    case 'intersection':
      return (
        <>
          {repeat(10, (i) => {
            const x = 66 + 36 * i
            return (
              <>
                {text(x, 38, i + 1)}
                {[i < a, i >= b - 1, i < a && i >= b - 1].map((on, j) => (
                  <g key={j}>{box(x - 15, 68 + 56 * j, 30, 40, on ? [blue, mint, gold][j] : grid)}</g>
                ))}
              </>
            )
          })}
          {text(30, 88, 'A', blue)}
          {text(30, 144, 'B', mint)}
          {text(30, 200, 'A∩B', gold, 14)}
        </>
      )
    case 'composition':
      return (
        <>
          {repeat(2, (i) => {
            const y = 76 + i * 112
            return (
              <>
                {text(210, y - 38, i ? 'f 먼저' : 'g 먼저', i ? mint : blue)}
                {line(50, y, 370, y, dim)}
                {repeat(3, (j) => {
                  const x = 66 + j * 144
                  const n = (i ? [b, a * b + 1, (a * b + 1) ** 2] : [b, b * b, a * b * b + 1])[j]
                  return (
                    <>
                      {box(x - 31, y - 22, 62, 44, grid)}
                      {text(x, y, j === 2 && !reveal ? '?' : n)}
                      {j < 2 && text(x + 72, y - 17, i === j ? 'g' : 'f', gold)}
                    </>
                  )
                })}
              </>
            )
          })}
        </>
      )
    case 'cosine': {
      const scale = 210 / Math.max(a, b)
      const x = 105 + (scale * b) / 2,
        y = 217 - (scale * Math.sqrt(3) * b) / 2,
        u = 105 + scale * a
      return (
        <>
          <polygon points={`105,217 ${u},217 ${x},${y}`} fill={grid} />
          {line(105, 217, u, 217, blue, 3)}
          {line(105, 217, x, y, mint, 3)}
          {line(x, y, u, 217, gold, 3)}
          {text((105 + u) / 2, 237, 'a = ' + a, blue)}
          {text((105 + x) / 2 - 32, (217 + y) / 2, 'b = ' + b, mint)}
          {text((x + u) / 2 + 14, (y + 217) / 2 - 16, 'c', gold)}
          <path d="M125 217 A20 20 0 0 0 115 199.68" fill="none" stroke={ink} />
          {text(74, 212, '60°')}
        </>
      )
    }
    case 'power':
    case 'arithmetic':
    case 'geometric':
    case 'series': {
      const sum = l.id === 'series'
      const terms = Array.from(
        { length: sum ? b : l.id === 'power' ? b + 1 : l.id === 'geometric' ? 4 : 5 },
        (_, i) =>
          sum ? a + 2 * i : l.id === 'power' ? a ** i : l.id === 'geometric' ? a * b ** i : a + b * i,
      )
      const positive = Math.max(0, ...terms),
        negative = Math.min(0, ...terms)
      const scale = 150 / (sum ? terms[0] + terms[b - 1] : Math.max(positive - negative, 1))
      const base = 201 + negative * scale
      const gap = 360 / terms.length
      return (
        <>
          {line(20, base, 400, base)}
          {terms.map((n, i) => {
            const x = 30 + gap * (i + 0.5),
              y = base - n * scale,
              w = Math.min(gap * 0.74, 52)
            return (
              <g key={i}>
                {box(x - w / 2, Math.min(y, base), w, Math.abs(n * scale), n < 0 ? pink : blue)}
                {sum && box(x - w / 2, 51, w, Math.max(0, y - 51), mint)}
                {(reveal || sum || i !== terms.length - 1) &&
                  text(x, sum ? Math.min(y + 10, 190) : y + (n < 0 ? 13 : -13), n, sum ? bg : ink, 14)}
                {text(x, 235, l.id === 'power' ? i + '시간' : i + 1 + '항', ink, 13)}
              </g>
            )
          })}
        </>
      )
    }
    case 'conditional':
      return (
        <>
          {repeat(20, (i) => {
            const x = 48 + (i % 10) * 36,
              y = 62 + 76 * Math.floor(i / 10)
            return (
              <>
                {box(x - 15, y - 27, 30, 54, i < a ? gold : i < a + b ? blue : grid)}
                {i < a + b && text(x, y, '★', bg)}
              </>
            )
          })}
          {text(210, 215, '별이 있는 카드만 골라 두 색을 비교하세요.')}
        </>
      )
    case 'expectation':
      return (
        <>
          {repeat(10, (i) => (
            <g transform={`rotate(${i * 36} 210 128)`}>
              <path
                d="M210 128L179.1 32.9A100 100 0 0 1 240.9 32.9Z"
                fill={i < a ? gold : grid}
                stroke={bg}
                strokeWidth={2}
              />
              <g transform={`rotate(${-36 * i} 210 58)`}>{text(210, 58, i < a ? b : 0, i < a ? bg : ink)}</g>
            </g>
          ))}
          {dot(210, 128, ink, 7)}
        </>
      )
    case 'varianceX': {
      const x = 36 + 29 * a,
        y = 36 + 29 * b,
        m = (x + y) / 2
      return (
        <>
          {line(36, 135, 384, 135)}
          {repeat(13, (i) => text(36 + 29 * i, 166, i, ink, 13))}
          {line(x, 135, m, 135, blue, 5)}
          {line(m, 135, y, 135, mint, 5)}
          {dot(x, 135, blue, 9)}
          {dot(y, 135, mint, 9)}
          {dot(m, 135)}
          {text(m, 72, '평균 ' + (a + b) / 2, gold)}
          {line(m, 90, m, 127, gold, 1, true)}
          {text(210, 220, '각 점수의 확률은 0.5예요.')}
        </>
      )
    }
    default:
      return plot(props)
  }
}
export function Diagram(props: DiagramProps) {
  const { lesson: l, a, b, reveal } = props
  return (
    <svg
      className="mathDiagram"
      viewBox={ranges[l.id] ? captionedViewBox : '0 0 420 260'}
      role="img"
      aria-label={l.title + (reveal ? ' · ' + l.formula(a, b) + ' · ' + resultText(l, l.value(a, b)) : '')}
    >
      {figure(props)}
    </svg>
  )
}
