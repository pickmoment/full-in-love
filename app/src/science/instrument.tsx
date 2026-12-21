import type { Topic } from './topic.ts'
import { reading } from './reading.ts'
import type { Notes } from './course.ts'

function Scene({ t, i }: { t: Topic; i: number }) {
  const v = t.values[i]
  const x = Number(t.settings[i])
  switch (t.id) {
    case 'echo': {
      const depth = 48 + v / 48
      return (
        <>
          <path fill="#123950" d="M0 36H360V146H0z" />
          <path d="M0 36H360" stroke="#61cced" />
          <path fill="#204960" d={`M0 52L61 69L90 64L160 ${depth}H203L285 76L310 85L360 64V146H0Z`} />
          <path fill="#39617a" d={`M0 98L92 88L154 ${depth + 9}H207L302 101L360 80V146H0Z`} />
          <path d={`M162 37L132 ${depth}H228L198 37Z`} fill="#61dfc12b" />
          <path stroke="#85f2d0" strokeDasharray="4 3" fill="none" d={`M170 37L180 ${depth}L190 37`} />
          <g fill="#94ffce">
            <circle cx="180" cy={depth} r="3" />
            <path d="M164 35h32l8-10h-48z" />
          </g>
          <path fill="#fff7df" d="M168 24v-9h9V5h3v10h9v9z" />
          <path fill="#ff91ad" d="M180 5h12l-3 3 3 3h-12z" />
          <text x="206" y={depth - 5}>
            {v} m
          </text>
          {[0, 1, 2, 3].map((j) => (
            <path key={j} fill="#5698bb" d={`M${50 + j * 13} ${47 + (j % 2) * 6}l6 3 5-3v6l-5-3z`} />
          ))}
        </>
      )
    }
    case 'tower':
    case 'fall':
    case 'throw': {
      const height = t.id === 'fall' ? 80 : 20
      const time = t.id === 'fall' ? x : 2
      const speed = t.id === 'throw' ? x : 0
      const cx = (s: number) => (t.id === 'throw' ? 42 + s * 6 * speed : 135)
      const cy = (s: number) => 18 + (500 * s * s) / height
      return (
        <>
          <path d="M12 119H348" stroke="#517b97" strokeWidth="3" />
          {[0, 1, 2, 3, 4].map((j) => (
            <circle
              key={j}
              cx={cx((time * j) / 4)}
              cy={cy((time * j) / 4)}
              r="3"
              fill="#86dcbc"
              opacity=".55"
            />
          ))}
          <circle cx={cx(time)} cy={cy(time)} r="7" fill="#ffce77" />
          <text x="16" y="138">
            경과 시간 {time}초
          </text>
          <text x="203" y="25">
            {t.id === 'tower' ? x + ' kg' : t.id === 'throw' ? '수평 ' + x * time + ' m' : '낙하 ' + v + ' m'}
          </text>
        </>
      )
    }
    case 'neutral':
    case 'heat':
    case 'ph':
    case 'cool':
    case 'thermal': {
      const level = t.id === 'neutral' ? 2 * (10 + x) : 54
      const color =
        t.id === 'neutral'
          ? x < 10
            ? '#fe859d'
            : x === 10
              ? '#69d4ac'
              : '#8fafff'
          : t.id === 'ph'
            ? v < 7
              ? '#fe859d'
              : v === 7
                ? '#69d4ac'
                : '#8fafff'
            : '#74b9ec'
      return (
        <>
          <rect x="74" y={122 - level} width="100" height={level} fill={color} />
          <path d="M62 20h10v104h104V20h10" stroke="#d2f0ff" strokeWidth="3" fill="none" />
          {[0, 1, 2, 3, 4].map((j) => (
            <path key={j} stroke="white" d={`M74 ${109 - 16 * j}h14`} />
          ))}
          <text x="205" y="80">
            {t.id === 'neutral'
              ? x < 10
                ? '산성'
                : x === 10
                  ? '중성'
                  : '염기성'
              : t.id === 'ph'
                ? 'pH ' + v
                : v + ' °C'}
          </text>
        </>
      )
    }
    case 'spectrum':
      return (
        <>
          <rect x="24" width="312" y="32" height="68" fill="#06060d" />
          {t.values.map((nm, j) => (
            <rect
              key={nm}
              x={26 + (nm - 380) * 0.96}
              width={i === j ? 5 : 2}
              opacity={i === j ? 1 : 0.45}
              y="32"
              height="68"
              fill={['#965eff', '#707aff', '#42f5ff', '#ff5248'][j]}
            />
          ))}
          <text x="25" y="124">
            380 nm
          </text>
          <text x="160" y="124">
            {v} nm
          </text>
          <text x="285" y="124">
            700 nm
          </text>
        </>
      )
    case 'pendulum':
      return (
        <>
          <path d="M135 10h90" stroke="#8191a6" strokeWidth="5" />
          <path d={`M180 10v${54 * x}`} stroke="#bce2ed" strokeWidth="2" />
          <circle cx="180" cy={10 + 54 * x} r="10" fill="#ffce77" />
          <text x="210" y="70">
            주기 {v}초
          </text>
        </>
      )
    case 'safety':
    case 'brake':
    case 'impact': {
      const end = 75 + (t.id === 'impact' ? x * 420 : t.id === 'safety' ? x * 21 : v * 8)
      return (
        <>
          <path d={`M25 90H${end}`} stroke="#87debd" strokeWidth="3" strokeDasharray="5 4" />
          <path d="M12 103H348" stroke="#517b97" strokeWidth="3" />
          <g transform={`translate(${end} 90)`}>
            <path fill="#ffce77" d="M-48 0v-23h28l12 10h8V0z" />
            <circle fill="#b7bedf" cx="-38" cy="4" r="7" />
            <circle fill="#b7bedf" cx="-10" cy="4" r="7" />
          </g>
          <text x="24" y="32">
            {t.id === 'brake' ? '제동 거리 ' + v + ' m' : '평균 힘 ' + v + ' N'}
          </text>
          <text x="24" y="130">
            출발
          </text>
          <text x={end - 14} y="130">
            정지
          </text>
        </>
      )
    }
    case 'area':
    case 'pixel':
    case 'privacy':
    case 'turbine': {
      const side = (110 * x) / Math.max(...t.settings.map(Number))
      return (
        <>
          {t.id === 'turbine' ? (
            <>
              <circle cx={142} cy={74} r={side / 2} stroke="#97dfd9" fill="#57c9e233" />
              {[0, 120, 240].map((angle) => (
                <path
                  key={angle}
                  d={`M142 74l${side / 2} 0 -${side * 0.38} 5Z`}
                  fill="#89dedb"
                  transform={`rotate(${angle} 142 74)`}
                />
              ))}
            </>
          ) : (
            <rect x={72} y={128 - side} width={side} height={side} fill="#61dfc140" stroke="#84eac8" />
          )}
          {t.id === 'area' &&
            Array.from({ length: x - 1 }, (_, j) => (
              <path
                key={j}
                stroke="#84eac8"
                d={`M${72 + 22 * (j + 1)} 128v-${side} M72 ${128 - 22 * (j + 1)}h${side}`}
              />
            ))}
          <text x={218} y={76}>
            {t.id === 'turbine' ? '반지름 ' : '한 변 '}
            {x}
          </text>
        </>
      )
    }
    case 'sampling':
    case 'clock': {
      const cycles = t.id === 'clock' ? x : 1.5
      const point = (u: number) => [24 + 312 * u, 70 - 39 * Math.sin(u * cycles * 2 * Math.PI)]
      return (
        <>
          <path d="M24 70H336" stroke="#686991" />
          <polyline
            points={Array.from({ length: 301 }, (_, j) => point(j / 300).join(',')).join(' ')}
            fill="none"
            stroke="#88e5cf"
            strokeWidth={2}
          />
          {t.id === 'sampling' &&
            Array.from({ length: v }, (_, j) => (
              <circle key={j} cx={point(j / v)[0]} cy={point(j / v)[1]} r={4} fill="#ffd18c" />
            ))}
          <text x={24} y={135}>
            0초
          </text>
          <text x={302} y={135}>
            {t.id === 'clock' ? 1 : 2}초
          </text>
        </>
      )
    }
    case 'bits':
    case 'period':
    case 'shell':
    case 'ions': {
      if (t.id === 'bits')
        return (
          <>
            {Array.from({ length: v }, (_, j) => (
              <rect
                key={j}
                x={24 + (j * 312) / v}
                y={36}
                width={312 / v}
                height={64}
                fill={`hsl(182 64% ${10 + (80 * j) / (v - 1)}%)`}
              />
            ))}
            <text x="24" y="124">
              어두움
            </text>
            <text x="294" y="124">
              밝음
            </text>
          </>
        )
      const counts = t.id === 'period' ? [2, 8, v] : v <= 2 ? [v] : v <= 10 ? [2, v - 2] : [2, 8, v - 10]
      return (
        <>
          <circle cx={150} cy={73} r={8} fill="#ffce77" />
          {counts.map((count, k) => (
            <g key={k}>
              <circle cx={150} cy={73} r={22 + 20 * k} fill="none" stroke="#516883" />
              {Array.from({ length: count }, (_, j) => (
                <circle
                  key={j}
                  cx={150 + (22 + 20 * k) * Math.cos((j * 2 * Math.PI) / count)}
                  cy={73 + (22 + 20 * k) * Math.sin((j * 2 * Math.PI) / count)}
                  r={4}
                  fill={k === counts.length - 1 ? '#ffafbe' : '#84eac8'}
                />
              ))}
            </g>
          ))}
          <text x={228} y={72}>
            전자 배치
          </text>
          <text x={228} y={94}>
            {counts.join(' · ')}
          </text>
        </>
      )
    }
    case 'sun':
    case 'panel': {
      const angle = t.id === 'sun' ? 90 - x : x
      return (
        <>
          <path d="M60 122H300M180 122V16" stroke="#61728e" strokeDasharray="4 4" />
          <path d="M115 122H245" stroke="#70dcd9" strokeWidth="6" />
          <g transform={`rotate(${-angle} 180 122)`}>
            <circle cx="180" cy="30" r="14" fill="#ffce77" />
            <path d="M180 50V115l-5-8m5 8 5-8" stroke="#ffce77" strokeWidth="2" fill="none" />
          </g>
          <text x="250" y="60">
            {x}°
          </text>
        </>
      )
    }
    case 'strata': {
      return (
        <>
          {t.values.map((age, j) => (
            <g key={age} opacity={i === j ? 1 : 0.5}>
              <rect
                x={48}
                y={111 - 24 * j}
                width={264}
                height={23}
                fill={['#825b58', '#9c7662', '#80684d', '#467f83', '#466881'][j]}
              />
              <text x={65} y={128 - 24 * j}>
                {t.settings[j]}　{age}만 년 전
              </text>
            </g>
          ))}
        </>
      )
    }
    case 'food':
    case 'evenness':
    case 'variation': {
      if (t.id === 'food')
        return (
          <>
            {t.values.map((_, j) => (
              <g key={j}>
                <rect
                  x={48 + 30 * j}
                  y={111 - 28 * j}
                  width={264 - 60 * j}
                  height={26}
                  rx="3"
                  fill={i === j ? '#528979' : '#374762'}
                />
                <text x={180} textAnchor="middle" y={130 - 28 * j}>
                  {t.settings[j]}
                </text>
              </g>
            ))}
          </>
        )
      const numbers = t.id === 'evenness' ? [x, v, v, v] : t.values
      return (
        <>
          {numbers.map((num, j) => (
            <g key={j}>
              {Array.from({ length: num }, (_, k) => (
                <circle
                  key={k}
                  cx={48 + (k % 30) * 9}
                  cy={12 + 28 * j + Math.floor(k / 30) * 8}
                  r={3}
                  fill={
                    t.id === 'variation'
                      ? i === j
                        ? '#ffce77'
                        : '#697ca6'
                      : ['#81debc', '#e7a9e2', '#ffce77', '#8ab8ff'][j]
                  }
                />
              ))}
              <text x={336} textAnchor="end" y={22 + 28 * j}>
                {num}
              </text>
            </g>
          ))}
        </>
      )
    }
    default:
      return null
  }
}

export function Instrument({
  t,
  n,
  update,
  collect = false,
}: {
  t: Topic
  n: Notes
  update: (patch: Partial<Notes>) => void
  collect?: boolean
}) {
  const i = n.position
  const max = Math.max(0, ...t.values),
    min = Math.min(0, ...t.values)
  const scene = Scene({ t, i })
  const category = typeof t.settings[0] === 'string'
  const pinned = n.observations.includes(i)
  return (
    <div className="mathPaper">
      {scene && (
        <svg className="scScene" viewBox="0 0 360 146" aria-hidden="true">
          {scene}
        </svg>
      )}
      <div className="scReadings mathFormula" aria-live="polite">
        <div>
          {t.x}
          <strong>{t.settings[i]}</strong>
        </div>
        <div>
          {t.y}
          <strong>{t.values[i]}</strong>
        </div>
      </div>
      <div
        className={category ? 'scChart scCategories' : 'scChart'}
        role="group"
        aria-label={t.x + ' 조건별 ' + t.y}
      >
        {t.settings.map((setting, j) => {
          const value = t.values[j]
          return (
            <button
              key={setting}
              aria-pressed={i === j}
              onClick={() => update({ position: j })}
              aria-label={t.x + ' ' + setting + ', ' + t.y + ' ' + value}
            >
              <span>{value}</span>
              {!category && (
                <span
                  className="scPlot"
                  style={{ '--zero': (-min / (max - min)) * 100 + '%' } as React.CSSProperties}
                >
                  <span
                    className="scBar"
                    style={{
                      bottom: ((Math.min(0, value) - min) / (max - min)) * 100 + '%',
                      height: (Math.abs(value) / (max - min)) * 100 + '%',
                    }}
                  />
                </span>
              )}
              <span>
                {collect && n.observations.includes(j) ? '✓ ' : ''}
                {setting}
              </span>
            </button>
          )
        })}
      </div>
      {collect && (
        <p className="scReading" aria-live="polite">
          {reading(t, i)}
        </p>
      )}
      <div className="mathCompare">
        <label>
          {t.x}　{t.settings[i]}
        </label>
        <small>{category ? '항목을 눌러 비교하세요' : '조건을 바꿔 보세요'}</small>
        {!category && (
          <input
            type="range"
            aria-label={t.x}
            aria-valuetext={String(t.settings[i])}
            min="0"
            max={t.values.length - 1}
            value={i}
            onChange={(e) => update({ position: e.target.valueAsNumber })}
          />
        )}
        {collect && n.step < 2 && (
          <button
            className="scMark"
            onClick={() =>
              update({
                observations: pinned
                  ? n.observations.filter((k) => k !== i)
                  : [...n.observations, i].sort((a, b) => a - b),
              })
            }
          >
            {pinned ? '기록에서 빼기' : '관찰값 기록'}
          </button>
        )}
      </div>
    </div>
  )
}
