import { useState, type PointerEvent } from 'react'
import { sideLimits } from '../project/side-map.ts'
import type { Point, SideMap } from '../project/side-map.ts'
import { clamp, gridAt, type Piece } from './side-tools.ts'

type Arc = { points: Point[]; landed?: string }

export function guides(
  ctx: CanvasRenderingContext2D,
  camera: number,
  grid: boolean,
  piece?: Piece,
  arc?: Arc,
) {
  ctx.save()
  ctx.translate(-camera, 0)
  if (grid) {
    ctx.beginPath()
    for (let x = Math.ceil(camera / 20) * 20; x < camera + 640; x += 20) {
      ctx.moveTo(x + 0.5, 0)
      ctx.lineTo(x + 0.5, 360)
    }
    for (let y = 20; y < 360; y += 20) {
      ctx.moveTo(camera, y + 0.5)
      ctx.lineTo(camera + 640, y + 0.5)
    }
    ctx.strokeStyle = '#17172c38'
    ctx.stroke()
  }
  ctx.lineWidth = 2
  if (piece) {
    const { x, y } = piece
    const isPlatform = 'w' in piece
    const rect: readonly [number, number, number, number] = isPlatform
      ? ([x, y, piece.w, 13] as const)
      : piece.type === 'gem'
        ? ([x - 13, y - 13, 26, 26] as const)
        : ([x - 15, y - 36, 30, 36] as const)
    ctx.strokeStyle = '#2d173b'
    ctx.lineWidth = 4
    ctx.strokeRect(...rect)
    ctx.strokeStyle = '#ffacc8'
    ctx.lineWidth = 2
    ctx.strokeRect(...rect)
    if (isPlatform) {
      for (const edge of [x, x + piece.w]) {
        ctx.fillStyle = '#ffbad0'
        ctx.fillRect(edge - 5, y - 5, 10, 10)
        ctx.strokeStyle = '#392142'
        ctx.strokeRect(edge - 5, y - 5, 10, 10)
      }
    }
  }
  if (arc) {
    const color = arc.landed ? '#a2ffe8' : '#ffb5a6'
    ctx.beginPath()
    for (const { x, y } of arc.points) ctx.lineTo(x, y)
    ctx.setLineDash([5, 4])
    ctx.lineWidth = 4
    ctx.strokeStyle = '#161531b0'
    ctx.stroke()
    ctx.lineWidth = 2
    ctx.strokeStyle = color
    ctx.stroke()
    ctx.setLineDash([])
    for (const p of [arc.points[0], arc.points.at(-1)!]) {
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.arc(p.x, p.y, 5, 0, 2 * Math.PI)
      ctx.fill()
      ctx.strokeStyle = '#14213c'
      ctx.stroke()
    }
  }
  ctx.restore()
}

export function Overview({
  data: d,
  camera,
  look,
  selected,
}: {
  data: SideMap
  camera: number
  look: (x: number) => void
  selected?: string
}) {
  const x = (v: number) => (v * 640) / d.width
  const y = (v: number) => (v * 44) / 360 + 4
  function move(el: SVGSVGElement, clientX: number) {
    const b = el.getBoundingClientRect()
    look(clamp(((clientX - b.left) * d.width) / b.width - 320, 0, d.width - 640))
  }
  return (
    <svg
      className="sideMini"
      viewBox="0 0 640 52"
      preserveAspectRatio="none"
      role="slider"
      tabIndex={0}
      aria-label="전체 지도에서 화면 이동"
      aria-valuenow={camera}
      aria-valuemin={0}
      aria-valuemax={d.width - 640}
      onKeyDown={(e) => {
        if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) {
          e.preventDefault()
          look(
            e.key === 'Home'
              ? 0
              : e.key === 'End'
                ? d.width - 640
                : camera + (e.key === 'ArrowLeft' ? -1 : 1) * 80,
          )
        }
      }}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        move(e.currentTarget, e.clientX)
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) move(e.currentTarget, e.clientX)
      }}
    >
      {Array.from({ length: Math.ceil(d.width / 640) - 1 }, (_, i) => (
        <path key={i} d={'M' + x((i + 1) * 640) + ' 0v52'} stroke="#56536e" strokeDasharray="3 3" />
      ))}
      {d.platforms.map((p) => (
        <g key={p.id}>
          {!p.floating && <rect x={x(p.x)} y={y(p.y)} width={x(p.w)} height={52 - y(p.y)} fill="#45415f" />}
          <rect
            x={x(p.x)}
            y={y(p.y)}
            width={x(p.w)}
            height={3}
            fill={selected === p.id ? '#ff9abd' : p.floating ? '#ffcb88' : '#84c9b1'}
          />
        </g>
      ))}
      {d.markers.map((m) => (
        <g
          key={m.id}
          transform={'translate(' + x(m.x) + ' ' + y(m.y) + ')'}
          fill={selected === m.id ? '#ff99bb' : '#ffe3a1'}
        >
          {m.type === 'gem' ? (
            <path d="M0 -9 l4 4 -4 4 -4 -4Z" />
          ) : (
            <>
              <path d="M0 0v-13" stroke="#ffead7" strokeWidth="1.5" />
              <path
                d="M0 -13h9l-3 3 3 3h-9Z"
                fill={m.type === 'start' ? '#ff95b7' : m.type === 'goal' ? '#a2ffe8' : '#ffcc82'}
              />
            </>
          )}
        </g>
      ))}
      <rect
        x={x(camera) + 1}
        y={1}
        width={x(640) - 2}
        height={50}
        rx={4}
        stroke="#ffe0ee"
        strokeWidth={2}
        fill="#ffc3dc17"
      />
    </svg>
  )
}

export function FallLine({ data, step, save }: { data: SideMap; step: number; save: (y: number) => void }) {
  const [preview, setPreview] = useState<number>()
  const [min, max] = sideLimits.fallY
  const height = preview ?? data.fallY
  function position(e: PointerEvent<SVGSVGElement>) {
    const b = e.currentTarget.getBoundingClientRect()
    return clamp(gridAt((((e.clientY - b.top) / b.height) * 128 - 4) * 6, step), min, max)
  }
  const keys: Record<string, number> = {
    ArrowUp: height - step,
    ArrowDown: height + step,
    Home: min,
    End: max,
  }
  return (
    <div className="sideDepth">
      <svg
        className="sideFall"
        role="slider"
        tabIndex={0}
        aria-label="추락선 위치"
        aria-orientation="vertical"
        aria-valuenow={height}
        aria-valuemin={min}
        aria-valuemax={max}
        viewBox="0 0 480 128"
        preserveAspectRatio="none"
        onKeyDown={(e) => {
          if (!Object.hasOwn(keys, e.key)) return
          e.preventDefault()
          const next = clamp(keys[e.key], min, max)
          if (next !== data.fallY) save(next)
        }}
        onPointerDown={(e) => {
          if (!e.isPrimary || e.button !== 0) return
          e.currentTarget.setPointerCapture(e.pointerId)
          setPreview(position(e))
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) setPreview(position(e))
        }}
        onPointerUp={(e) => {
          if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
          const y = position(e)
          if (y !== data.fallY) save(y)
          setPreview(undefined)
        }}
        onLostPointerCapture={() => setPreview(undefined)}
      >
        <rect width="480" height="64" fill="#30334e" />
        {data.platforms.map((p) => (
          <rect
            key={p.id}
            x={(480 * p.x) / data.width}
            y={4 + p.y / 6}
            width={(480 * p.w) / data.width}
            height={p.floating ? 2 : 60 - p.y / 6}
            fill={p.floating ? '#ffcb88' : '#79ae9c'}
          />
        ))}
        <path d="M0 64h480" stroke="#9ca4c7" strokeDasharray="4 4" />
        <g transform={'translate(0 ' + (4 + height / 6) + ')'}>
          <path d="M0 0h480" stroke="#ff939d" strokeWidth="2" />
          <rect x="220" y="-4" width="40" height="8" rx="4" fill="#ff939d" />
        </g>
      </svg>
      <output>추락선 Y {height}</output>
    </div>
  )
}
