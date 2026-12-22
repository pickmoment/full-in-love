import { useEffect, useId, useRef, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { activityName, type Guide } from './activities.ts'
import { evidenceFits, type Notes } from './course.ts'
import { Instrument, ModelScene } from './instrument.tsx'
import {
  actualPrediction,
  investigation,
  investigationNames,
  measuredChange,
  predictions,
  type Prediction,
} from './investigations.ts'
import { reading } from './reading.ts'
import type { Topic } from './topic.ts'

type Update = (patch: Partial<Notes>) => void

export function Results({ t, rows }: { t: Topic; rows: readonly number[] }) {
  return (
    <table>
      <thead>
        <tr>
          <th scope="col">{t.x}</th>
          <th scope="col">{t.y}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((i) => (
          <tr key={i}>
            <td>{t.settings[i]}</td>
            <td>{t.values[i]}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function Evidence({
  t,
  available,
  selected,
  choose,
}: {
  t: Topic
  available: number[]
  selected: number[]
  choose: (i: number) => void
}) {
  const id = useId()
  return (
    <table className="scEvidence">
      <thead>
        <tr>
          <th scope="col">{t.x}</th>
          <th scope="col">{t.y}</th>
          <th scope="col">근거</th>
        </tr>
      </thead>
      <tbody>
        {available.map((i) => (
          <tr key={i} data-selected={selected.includes(i)}>
            <th scope="row">{t.settings[i]}</th>
            <td>{t.values[i]}</td>
            <td>
              <label htmlFor={id + i}>
                <input
                  id={id + i}
                  type="checkbox"
                  checked={selected.includes(i)}
                  onChange={() => choose(i)}
                  aria-label={'근거 ' + t.settings[i]}
                />
              </label>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function Condition({
  t,
  label,
  value,
  other,
  pick,
}: {
  t: Topic
  label: string
  value: number
  other: number
  pick: (i: number) => void
}) {
  return (
    <div className="scCondition">
      <label>
        {label}
        <select value={value} onChange={(e) => pick(Number(e.target.value))}>
          <option value={-1}>조건 선택</option>
          {t.settings.map((setting, i) => (
            <option key={setting} value={i} disabled={i === other}>
              {setting}
            </option>
          ))}
        </select>
      </label>
      {value >= 0 && (
        <div aria-live="polite">
          <Results t={t} rows={[value]} />
          <ModelScene t={t} i={value} />
          <p>{reading(t, value)}</p>
        </div>
      )}
    </div>
  )
}

export function PredictionResult({ t, n, rows }: { t: Topic; n: Notes; rows: readonly [number, number] }) {
  if (!n.guess) return null
  const actual = actualPrediction(t, rows)
  const delta = measuredChange(t, rows)
  const [first, last] = rows.map((i) => t.values[i])
  return (
    <div className="scFeedback">
      <strong>{n.guess === actual ? '예측과 같은 변화입니다.' : '예측과 다른 결과가 나왔어요.'}</strong>
      <p>
        내 예측은 ‘{predictions[n.guess]}’. 실제로는 {first} → {last}
        {delta ? ' (차이 ' + (delta > 0 ? '+' : '') + delta + ')' : '로 같아요.'}
      </p>
    </div>
  )
}

export function InvestigationPanel({
  t,
  guide,
  n,
  update,
  next,
}: {
  t: Topic
  guide: Guide
  n: Notes
  update: Update
  next: () => void
}) {
  const task = investigation(t, guide)
  const [feedback, setFeedback] = useState('')
  const [guess, setGuess] = useState<Prediction | ''>('')
  const [plan, setPlan] = useState<number>()
  const resultHeading = useRef<HTMLHeadingElement>(null)
  const finished = n.step > 1
  useEffect(() => {
    if (finished) resultHeading.current?.focus()
  }, [finished])
  const measured = [...new Set([...n.measured, ...n.observations])].sort((a, b) => a - b)
  const position = n.position
  const observed = measured.includes(position)
  const [a, b] = n.trial ? n.comparison : [n.observations[0] ?? -1, n.observations[1] ?? -1]
  const comparing = a >= 0 && b >= 0

  function passed(rows: readonly number[], patch?: Partial<Notes>) {
    update({ ...patch, trial: true, step: 2, observations: [...rows].sort((i, j) => i - j) })
    setFeedback('')
  }
  function check(rows: number[]) {
    if (evidenceFits(t, rows)) {
      passed(rows)
      return
    }
    const extra = rows.find((i) => !task.rows.includes(i))
    setFeedback(
      extra === undefined
        ? '고른 조건은 과제에 맞아요. 과제의 범위에 포함되는 다른 조건도 찾아보세요.'
        : reading(t, extra) + ' 이 결과가 과제에서 요구한 조건에 해당하는지 살펴보세요.',
    )
  }
  function choose(i: number) {
    const observations = n.observations.includes(i)
      ? n.observations.filter((row) => row !== i)
      : [...n.observations, i].sort((a, b) => a - b)
    update({ trial: true, observations, ...(task.kind === 'measure' ? { measured } : {}) })
    setFeedback('')
  }

  if (finished) {
    return (
      <section className="mathPanel scExplain scInvestigation" data-investigation={task.kind}>
        <div className="mathLabel">{investigationNames[task.kind]} · 관찰 결과</div>
        <h3 ref={resultHeading} tabIndex={-1}>
          {t.title}
        </h3>
        {task.kind === 'design' && n.trial && <p>선택한 설계　{task.plan.choices[0]}</p>}
        {task.kind === 'predict' && n.guess && (
          <>
            <PredictionResult t={t} n={n} rows={task.rows} />
            <div className="scComparePair scPredictionModels">
              {task.rows.map((i) => (
                <ModelScene key={i} t={t} i={i} />
              ))}
            </div>
          </>
        )}
        <Results t={t} rows={n.observations} />
        <h4>관찰에서 알 수 있는 점</h4>
        {task.kind === 'design' && n.trial && <p>{task.plan.reason}</p>}
        {n.observations.map((i) => (
          <p key={i}>{reading(t, i)}</p>
        ))}
        <p>{t.why}</p>
        <details className="mathExample">
          <summary>모든 조건 살펴보기</summary>
          <p>{guide.investigate}</p>
          <Instrument t={t} n={n} update={update} />
          <p aria-live="polite">{reading(t, n.position)}</p>
        </details>
        <button className="primary" onClick={next}>
          {activityName(guide.activity)} <ArrowRight />
        </button>
      </section>
    )
  }

  return (
    <section className="mathPanel scExplain scInvestigation" data-investigation={task.kind}>
      <div className="mathLabel">{investigationNames[task.kind]}</div>
      <h3>
        {task.kind === 'predict'
          ? `${t.x} 값이 ${t.settings[task.rows[0]]} → ${t.settings[task.rows[1]]}로 바뀔 때 ${t.y} 값은 어떻게 될까요?`
          : task.kind === 'design'
            ? task.plan.question
            : guide.investigate}
      </h3>
      <p>{t.setup}</p>
      {task.kind === 'predict' ? (
        <>
          <fieldset className="scChoices">
            <legend>측정 전에 예측을 고르세요.</legend>
            {Object.entries(predictions).map(([key, label]) => (
              <button
                className="mathOption"
                key={key}
                aria-pressed={key === guess}
                onClick={() => setGuess(key as Prediction)}
              >
                {label}
              </button>
            ))}
          </fieldset>
          <button className="primary" disabled={!guess} onClick={() => passed(task.rows, { guess })}>
            두 조건 실험하기
          </button>
        </>
      ) : task.kind === 'design' ? (
        <>
          <fieldset className="scChoices">
            <legend>비교할 때 무엇을 바꾸고 무엇을 같게 두어야 할까요?</legend>
            {[...task.plan.choices.keys()]
              .map((_, i) => (i + t.id.charCodeAt(t.id.length - 1)) % task.plan.choices.length)
              .map((i) => (
                <button
                  className="mathOption"
                  key={i}
                  aria-pressed={i === plan}
                  onClick={() => {
                    setPlan(i)
                    setFeedback('')
                  }}
                >
                  {task.plan.choices[i]}
                </button>
              ))}
          </fieldset>
          <button
            className="primary"
            disabled={plan === undefined}
            onClick={() => {
              if (plan === 0) passed(task.rows)
              else setFeedback(task.plan.reason)
            }}
          >
            설계대로 실험하기
          </button>
        </>
      ) : task.kind === 'compare' ? (
        <>
          <div className="scComparePair">
            <Condition
              t={t}
              label="조건 A"
              value={a}
              other={b}
              pick={(i) => {
                update({ trial: true, comparison: [i, b] })
                setFeedback('')
              }}
            />
            <Condition
              t={t}
              label="조건 B"
              value={b}
              other={a}
              pick={(i) => {
                update({ trial: true, comparison: [a, i] })
                setFeedback('')
              }}
            />
          </div>
          {comparing && (
            <p aria-live="polite">
              두 결과의 차이 (B − A)　<strong>{measuredChange(t, [a, b])}</strong>
            </p>
          )}
          <button className="primary" disabled={!comparing} onClick={() => check([a, b])}>
            비교 결과 확인
          </button>
        </>
      ) : (
        <>
          {task.kind === 'measure' ? (
            <div className="scProbe">
              {observed && <ModelScene t={t} i={position} />}
              <label>
                <span>
                  {t.x}　<strong>{t.settings[position]}</strong>
                </span>
                <input
                  type="range"
                  aria-valuetext={String(t.settings[position])}
                  min="0"
                  max={t.settings.length - 1}
                  value={position}
                  onChange={(e) => {
                    setFeedback('')
                    update({ position: e.target.valueAsNumber })
                  }}
                />
              </label>
              <button
                disabled={observed}
                onClick={() => {
                  setFeedback('')
                  update({ trial: true, measured: [...measured, position].sort((i, j) => i - j) })
                }}
              >
                {observed ? '측정 완료' : '이 조건 측정하기'}
              </button>
              <p role="status">
                {observed ? reading(t, position) : '조건을 바꾸고 측정하면 이곳에 결과가 나타나요.'}
              </p>
            </div>
          ) : (
            <p>표에서 판단에 필요한 행의 근거 칸을 선택하세요.</p>
          )}
          {(task.kind === 'read' || measured.length > 0) && (
            <Evidence
              t={t}
              available={task.kind === 'measure' ? measured : t.values.map((_, i) => i)}
              selected={n.observations}
              choose={choose}
            />
          )}
          <button className="primary" disabled={!n.observations.length} onClick={() => check(n.observations)}>
            근거 확인
          </button>
        </>
      )}
      <div role="status">{feedback && <p className="warning">{feedback}</p>}</div>
      <details className="mathExample">
        <summary>개념 다시 보기</summary>
        <p>{guide.concept}</p>
      </details>
    </section>
  )
}
