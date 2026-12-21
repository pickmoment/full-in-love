import { useId, type ReactNode } from 'react'

export type Bounds = [left: number, right: number, bottom: number, top: number]
const left = 36,
  right = 400,
  top = 20,
  bottom = 320
const width = right - left,
  height = bottom - top
export const graphViewBox = '0 0 420 340'
export const captionedViewBox = '0 0 420 372'

// Fit the required coordinates, then extend the shorter dimension to fill the panel.
// Every grid cell is one unit square, even when we skip some numeric labels.
export function plane([xmin, xmax, ymin, ymax]: Bounds) {
  const padding = 16
  const unit = Math.min((width - 2 * padding) / (xmax - xmin), (height - 2 * padding) / (ymax - ymin))
  const cx = (xmin + xmax) / 2,
    cy = (ymin + ymax) / 2
  const X = (x: number) => (left + right) / 2 + (x - cx) * unit
  const Y = (y: number) => (top + bottom) / 2 - (y - cy) * unit
  const xMin = cx - width / (2 * unit),
    xMax = cx + width / (2 * unit)
  const yMin = cy - height / (2 * unit),
    yMax = cy + height / (2 * unit)
  const ticks = (lo: number, hi: number) =>
    Array.from({ length: Math.floor(hi) - Math.ceil(lo) + 1 }, (_, i) => Math.ceil(lo) + i)
  const curve = (f: (x: number) => number, c: string, from = xMin, to = xMax) => (
    <polyline
      stroke={c}
      strokeWidth={3}
      fill="none"
      strokeLinejoin="round"
      points={Array.from({ length: width + 1 }, (_, i) => {
        const x = from + ((to - from) * i) / width
        return X(x) + ',' + Y(f(x))
      }).join(' ')}
    />
  )
  return { X, Y, unit, curve, xMin, xMax, yMin, yMax, xTicks: ticks(xMin, xMax), yTicks: ticks(yMin, yMax) }
}

export function Plane({
  view,
  axes = ['x', 'y'],
  children,
}: {
  view: ReturnType<typeof plane>
  axes?: [string, string]
  children: ReactNode
}) {
  const clip = useId()
  const { X, Y, unit, xTicks, yTicks } = view
  const step = Math.ceil(29 / unit)
  const label = (x: number, y: number, value: number | string) => (
    <text
      x={x}
      y={y}
      fill={typeof value === 'string' ? '#f1f0ff' : '#c2c7dd'}
      fontSize={13}
      dominantBaseline="central"
      textAnchor="middle"
    >
      {value}
    </text>
  )
  const color = (n: number) => (n === 0 ? '#8389af' : n % step === 0 ? '#393d57' : '#272a40')
  return (
    <>
      <defs>
        <clipPath id={clip}>
          <rect x={left} y={top} width={width} height={height} />
        </clipPath>
      </defs>
      <g data-plane="" strokeWidth={1}>
        {xTicks.map((x) => (
          <line key={'x' + x} data-x={x} x1={X(x)} y1={top} x2={X(x)} y2={bottom} stroke={color(x)} />
        ))}
        {yTicks.map((y) => (
          <line key={'y' + y} data-y={y} x1={left} y1={Y(y)} x2={right} y2={Y(y)} stroke={color(y)} />
        ))}
      </g>
      {xTicks.map((x) => x % step === 0 && <g key={'x' + x}>{label(X(x), bottom + 11, x)}</g>)}
      {yTicks.map((y) => y % step === 0 && <g key={'y' + y}>{label(left - 20, Y(y), y)}</g>)}
      {label(right + 11, Y(0), axes[0])}
      {label(X(0), top - 11, axes[1])}
      <g clipPath={`url(#${clip})`} data-plot="">
        {children}
      </g>
    </>
  )
}
