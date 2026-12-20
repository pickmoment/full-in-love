import { useState } from 'react'

// Both drawings share a pinhole camera. The top view is in world units, the image is in pixels.
export function Projection() {
  const [z, setZ] = useState(4)
  const [f, setF] = useState(260)
  const [x, setX] = useState(0)
  const width = (2 * f) / z
  const center = 320 + (f * x) / z
  const edge = (320 * z) / f
  const scale = Math.min(9, 50 / edge)
  const inFrame = center + width / 2 >= 0 && center - width / 2 <= 640
  return (
    <details className="courseWhy projection">
      <summary>실험 · 카메라와 화면을 나란히 보기</summary>
      <p>
        폭 2인 문을 위에서 보고, 같은 문을 카메라로 보세요. 깊이를 두 배로 늘리면 화면 속 폭은 어떻게 될까요?
      </p>
      <svg viewBox="0 0 264 112" role="img" aria-label="왼쪽은 위에서 본 시야, 오른쪽은 화면에 투영한 문">
        <rect width="264" height="112" rx="8" fill="#101627" />
        <g transform="translate(56 102)" stroke="#85a9ee" strokeWidth="1.2">
          <path d={`M0 0 L${-edge * scale} ${-z * scale} H${edge * scale} Z`} fill="#203657" />
          <line
            x1={(x - 1) * scale}
            x2={(x + 1) * scale}
            y1={-z * scale}
            y2={-z * scale}
            stroke="#ffcf75"
            strokeWidth="4"
          />
          <circle r="3" fill="#75f0cb" />
        </g>
        <svg x="112" y="20" width="144" height="81" viewBox="0 0 640 360" overflow="hidden">
          <rect width="640" height="360" fill="#203657" />
          <rect
            x={center - width / 2}
            y={180 - width / 2}
            width={width}
            height={width}
            fill="#ffcf7522"
            stroke="#ffcf75"
            strokeWidth="9"
          />
          <path d="M295 180H345M320 155V205" stroke="#75f0cb" strokeWidth="6" />
        </svg>
        <g fill="#d6e4ff" fontSize="10" textAnchor="middle">
          <text x="56" y="14">
            위에서 본 시야
          </text>
          <text x="184" y="14">
            640 × 360 화면
          </text>
        </g>
      </svg>
      <label>
        깊이 z · {z}
        <input type="range" min="2" max="9" step="0.5" value={z} onChange={(e) => setZ(+e.target.value)} />
      </label>
      <label>
        초점 거리 f · {f}px
        <input type="range" min="180" max="420" step="10" value={f} onChange={(e) => setF(+e.target.value)} />
      </label>
      <label>
        가로 이동 x · {x}
        <input type="range" min="-3" max="3" step="0.25" value={x} onChange={(e) => setX(+e.target.value)} />
      </label>
      <output>
        폭 2 × {f} ÷ {z} ≈ {Math.round(width)}px · 중심 {Math.round(center)}px{!inFrame ? ' · 화면 밖' : ''}
      </output>
      <button
        className="courseBack"
        onClick={() => {
          setX(0)
          setZ(4)
          setF(260)
        }}
      >
        실험 초기화
      </button>
    </details>
  )
}
