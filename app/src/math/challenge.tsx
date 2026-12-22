import { useState } from 'react'
import { Check, RotateCcw } from 'lucide-react'
import type { Guided } from './course.ts'
import { cases } from './inquiry.ts'
import { resultText } from './lesson.ts'

const prompts = {
  order: '결과가 작은 조건부터 차례로 골라 보세요.',
  match: '위에 나온 결과에 맞는 조건을 하나씩 찾아보세요.',
  repair: '계산 기록 한 줄이 틀렸어요. 찾아서 고쳐 보세요.',
}
function shuffle<T>(items: T[]) {
  const list = [...items]
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[list[i], list[j]] = [list[j], list[i]]
  }
  return list
}

export function Challenge({
  lesson: l,
  miss,
  pass,
  correction,
}: {
  lesson: Guided
  miss: () => void
  pass: () => void
  correction: (answer: number, solution: string) => React.ReactNode
}) {
  const [{ rows, targets, fault }] = useState(() => {
    const rows = shuffle(cases(l))
    const targets = l.activity === 'order' ? [...rows].sort((x, y) => x.value - y.value) : shuffle(rows)
    if (rows.every((r, i) => r === targets[i])) rows.push(rows.shift()!)
    return { rows, targets, fault: Math.floor(Math.random() * rows.length) }
  })
  const [count, setCount] = useState(0)
  const [feedback, tell] = useState('')
  const repair = l.activity === 'repair'
  if (l.activity === 'predict') return null
  const done = count === rows.length
  const row = rows[fault]
  const explain = (r: typeof row) => r.formula + ' → ' + resultText(l, r.value)
  function choose(i: number) {
    const chosen = rows[i]
    if (repair ? i !== fault : chosen !== targets[count]) {
      miss()
      const tip = repair
        ? '이 줄은 맞아요.'
        : l.activity === 'order'
          ? '더 작은 결과가 남아 있어요.'
          : '찾는 결과와 달라요.'
      tell(tip + ' ' + explain(chosen))
      return
    }
    tell('')
    setCount(repair ? rows.length : count + 1)
  }
  return (
    <>
      <h3>{prompts[l.activity]}</h3>
      <p>
        {!l.model && l.context + ' '}
        <strong>{l.question}</strong>
      </p>
      {l.activity === 'match' && !done && (
        <p className="mathTarget" aria-live="polite">
          {count + 1} / {rows.length}　{resultText(l, targets[count].value)}
        </p>
      )}
      {repair && done ? (
        <>
          <div className="mathTarget">{row.label}</div>
          {correction(row.value, explain(row) + ' · ' + l.why)}
        </>
      ) : (
        <>
          <div className="mathCases">
            {rows.map((r, i) => {
              const pos = targets.indexOf(r)
              const solved = !repair && pos < count
              return (
                <button key={r.label} className="mathOption" disabled={solved} onClick={() => choose(i)}>
                  <span>{solved ? pos + 1 : String.fromCharCode(65 + i)}</span>
                  <div>
                    {r.label}
                    {repair && (
                      <small>
                        {resultText(l, i === fault ? rows[(i + 1) % rows.length].value : r.value)}
                      </small>
                    )}
                    {solved && <small>{explain(r)}</small>}
                  </div>
                </button>
              )
            })}
          </div>
          <div role="status">
            {feedback && (
              <p className="warning">
                {feedback} {l.why}
              </p>
            )}
            {done && <p className="green">{l.rule}</p>}
          </div>
          {done ? (
            <button className="primary" onClick={pass}>
              목표에 도전하기 <Check />
            </button>
          ) : (
            !repair &&
            count > 0 && (
              <button
                onClick={() => {
                  setCount(0)
                  tell('')
                }}
              >
                <RotateCcw />
                선택 초기화
              </button>
            )
          )}
        </>
      )}
      {!done && (
        <details className="mathExample">
          <summary>계산 예시 보기</summary>
          <p>{l.example}</p>
        </details>
      )}
    </>
  )
}
