import { Fragment } from 'react'
import { dialText, type Lesson } from './lesson.ts'

export function TargetGrid({
  lesson: l,
  a,
  b,
  change,
  attempts,
}: {
  lesson: Lesson
  a: number
  b: number
  change: (x: number, y: number) => void
  attempts: Record<string, string>
}) {
  const [cols, rows] = l.dials.map((d) => Array.from({ length: d[2] - d[1] + 1 }, (_, i) => i + d[1]))
  const [x, y] = l.dials
  return (
    <>
      <p className="mathLabel">
        가로 · {dialText(x, a)}
        <br />
        세로 · {dialText(y, b)}
      </p>
      <div
        className="mathGrid"
        style={{ gridTemplateColumns: '22px repeat(' + cols.length + ', minmax(0,1fr))' }}
      >
        <span />
        {cols.map((i) => (
          <span key={i}>{i}</span>
        ))}
        {rows.map((j) => (
          <Fragment key={j}>
            <span>{j}</span>
            {cols.map((i) => {
              const hint = attempts[i + ',' + j]
              return (
                <button
                  key={i}
                  aria-pressed={a === i && b === j}
                  aria-label={[dialText(x, i), dialText(y, j), hint].filter(Boolean).join(', ')}
                  onClick={() => change(i, j)}
                >
                  {hint ?? (a === i && b === j ? '●' : '·')}
                </button>
              )
            })}
          </Fragment>
        ))}
      </div>
      <small>칸을 고르고 목표를 확인하세요. 시도한 칸에는 목표와 비교한 결과가 남아요.</small>
    </>
  )
}
