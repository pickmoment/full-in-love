import { useState } from 'react'
import { ArrowRight, Lightbulb, RotateCcw } from 'lucide-react'
import { parseAnswer, numericAnswer } from '../math/progress.ts'
import { activityName, type Activity } from './activities.ts'

function mixed(values: string[]) {
  const cards = [...values]
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[cards[i], cards[j]] = [cards[j], cards[i]]
  }
  return cards
}
export function Challenge({
  task,
  hint,
  setup,
  passed,
  finish,
  next,
  assessment = false,
  last = false,
}: {
  task: Activity
  hint: string
  setup: string
  passed: boolean
  finish: (right: boolean) => void
  next: (right: boolean) => void
  assessment?: boolean
  last?: boolean
}) {
  const [items] = useState(() =>
    mixed(
      task.kind === 'sequence'
        ? task.steps
        : task.kind === 'select'
          ? [...task.correct, ...task.others]
          : task.kind === 'match'
            ? task.pairs.map(([, b]) => b)
            : [],
    ),
  )
  const [value, setValue] = useState('')
  const [chosen, setChosen] = useState<string[]>([])
  const [message, tell] = useState('')
  const [right, setRight] = useState<boolean>()
  const [help, setHelp] = useState(false)
  const sequence = task.kind === 'sequence'
  function mistake() {
    if (task.kind === 'calculate') {
      const n = parseAnswer(value)
      if (n === undefined) {
        return '숫자나 계산식을 입력하세요. 단위는 빼고 적어 주세요.'
      }
      if (!numericAnswer(value, task.answer)) {
        return n === -task.answer
          ? '크기는 맞지만 부호를 확인하세요.'
          : n > task.answer
            ? '결과가 너무 커요. 단위와 계산 순서를 확인하세요.'
            : '결과가 너무 작아요. 단위와 계산 순서를 확인하세요.'
      }
    } else if (task.kind === 'sequence') {
      const wrong = task.steps.findIndex((s, i) => chosen[i] !== s)
      if (wrong >= 0) {
        return wrong + 1 + '번째부터 다시 살펴보세요. 앞에서 일어난 일이 다음에 어떤 영향을 주나요?'
      }
    } else if (task.kind === 'match') {
      const wrong = task.pairs.findIndex(([, s], i) => chosen[i] !== s)
      if (wrong >= 0) {
        return '‘' + task.pairs[wrong][0] + '’에 연결한 설명을 다시 확인하세요.'
      }
    } else {
      const count = task.correct.filter((a) => chosen.includes(a)).length
      if (count !== task.correct.length || chosen.length !== count) {
        return task.correct.length === 1
          ? '다른 설명도 검토해 보세요.'
          : '맞게 고른 근거는 ' + count + '개예요. 빠졌거나 불필요한 항목을 확인하세요.'
      }
    }
  }
  function check() {
    if (right !== undefined) return
    const feedback = mistake()
    tell(feedback ?? '')
    if (feedback && !assessment) return
    const correct = !feedback
    setRight(correct)
    finish(correct)
  }
  return (
    <section className="mathPanel mathQuestion scChallenge">
      <div className="mathLabel">
        {passed && right === undefined ? '복습 · ' : ''}
        {activityName(task)}
      </div>
      <h3>{task.prompt}</h3>
      {!assessment && (
        <details className="mathExample">
          <summary>이전 실험 조건 보기</summary>
          <p>{setup}</p>
        </details>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          check()
        }}
      >
        <fieldset disabled={right !== undefined}>
          {task.kind === 'calculate' ? (
            <label className="mathInput">
              <input
                aria-label="숫자 답"
                placeholder="숫자 또는 식"
                required
                value={value}
                onChange={(e) => {
                  tell('')
                  setValue(e.target.value)
                }}
              />
              {task.unit}
            </label>
          ) : task.kind === 'match' ? (
            task.pairs.map(([key], i) => (
              <label className="scMatch" key={key}>
                {key}
                <select
                  required
                  value={chosen[i] ?? ''}
                  onChange={(e) => {
                    const copy = chosen.slice()
                    copy[i] = e.target.value
                    setChosen(copy)
                    tell('')
                  }}
                >
                  <option value="">짝 선택</option>
                  {items.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
            ))
          ) : (
            <>
              {sequence ? (
                <>
                  <p>카드를 차례로 누르세요. 선택한 카드를 다시 누르면 순서에서 빠져요.</p>
                  <ol className="scSequence">
                    {chosen.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ol>
                </>
              ) : (
                <p>
                  {task.correct.length === 1 ? '한 가지를 선택하세요.' : '해당하는 항목을 모두 선택하세요.'}
                </p>
              )}
              {items.map((s) => (
                <button
                  key={s}
                  type="button"
                  className="mathOption"
                  aria-pressed={chosen.includes(s)}
                  onClick={() => {
                    tell('')
                    setChosen(
                      chosen.includes(s)
                        ? chosen.filter((v) => v !== s)
                        : !sequence && task.correct.length === 1
                          ? [s]
                          : [...chosen, s],
                    )
                  }}
                >
                  {sequence && chosen.includes(s) ? chosen.indexOf(s) + 1 + '. ' : ''}
                  {s}
                </button>
              ))}
            </>
          )}
        </fieldset>
        {right === undefined && (
          <div className="mathInput">
            <button
              className="primary"
              disabled={
                sequence
                  ? chosen.length !== task.steps.length
                  : task.kind === 'calculate'
                    ? parseAnswer(value) === undefined && assessment
                    : task.kind === 'select' && !chosen.length
              }
            >
              답 확인
            </button>
            {!assessment && (
              <button type="button" aria-expanded={help} onClick={() => setHelp(!help)}>
                <Lightbulb />
                힌트
              </button>
            )}
            {sequence && (
              <button
                type="button"
                onClick={() => {
                  setChosen([])
                  tell('')
                }}
              >
                <RotateCcw />
                순서 초기화
              </button>
            )}
          </div>
        )}
      </form>
      {help && right === undefined && <p>{hint}</p>}
      <div role="status">
        {message && <p className="warning">{message}</p>}
        {right !== undefined && (
          <>
            <p className={right ? 'green' : 'scFeedback'}>
              {right ? '정답이에요. ' : '풀이　'}
              {task.solution}
            </p>
            <button className="primary" onClick={() => next(right)}>
              {assessment ? (last ? '평가 결과' : '다음 문항') : '탐구 정리'}
              <ArrowRight />
            </button>
          </>
        )}
      </div>
    </section>
  )
}
