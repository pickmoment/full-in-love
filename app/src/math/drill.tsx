import { useState } from 'react'
import { exercises } from './course.ts'
import type { Lesson, Problem } from './lesson.ts'
import { numericAnswer, parseAnswer, type RecordCard } from './progress.ts'
import { display } from './lesson.ts'

export const formatHelp =
  '정수, 분수(2/3), 근호(√2), 식(2*3+1) 또는 소수 넷째 자리까지 반올림한 값을 입력하세요. 단위와 % 기호는 빼세요.'
export function guidance(input: number, answer: number, hint: string) {
  if (answer !== 0) {
    if (Math.abs(input + answer) < 1e-8) return '크기는 맞아요. 부호를 확인하세요. ' + hint
    if (Math.abs(input * answer - 1) < 1e-8) return '역수를 입력했어요. 나누는 순서를 살펴보세요. ' + hint
    if (Math.abs(input * 100 - answer) < 1e-8 || Math.abs(input - answer * 100) < 1e-8)
      return '100배 차이가 나요. 단위와 백분율을 확인하세요. ' + hint
  }
  return (input < answer ? '결과가 더 커야 해요. ' : '결과가 더 작아야 해요. ') + hint
}
export function Drill({
  title,
  lessons,
  practice,
  finish,
  open,
  back,
}: {
  title: string
  lessons: Lesson[]
  practice: boolean
  finish: (patch: Partial<RecordCard>) => void
  open: (id: string) => void
  back: () => void
}) {
  const [tasks] = useState(() => {
    if (practice) return exercises(lessons[0]).map((p) => ({ l: lessons[0], p }))
    return lessons.map((l) => {
      const bank = exercises(l).slice(2)
      return { l, p: bank[Math.floor(Math.random() * bank.length)] }
    })
  })
  const [index, setIndex] = useState(0)
  const [missed, setMissed] = useState<number[]>([])
  const [retry, setRetry] = useState(false)
  const score = Math.round((100 * (tasks.length - missed.length)) / tasks.length)
  const current = tasks[retry ? missed[index] : index]
  const count = retry ? missed.length : tasks.length
  function advance() {
    if (!retry && index + 1 === count)
      finish({ step: 4, score, weak: [...new Set(missed.map((i) => tasks[i].l.id))] })
    setIndex(index + 1)
  }
  return (
    <div className="mathPanel mathQuestion">
      <div className="mathLabel">
        {title} · {retry ? '오답 다시 풀기' : practice ? '집중 연습' : '단원 평가'}
      </div>
      <progress value={index} max={count} aria-label="풀이 진도" />
      {current ? (
        <>
          <h3>
            {index + 1} / {count}　{current.l.title}
          </h3>
          <Question
            key={index}
            question={current.p}
            mustSolve={retry}
            advance={advance}
            wrong={() => {
              if (!retry && !missed.includes(index)) setMissed([...missed, index])
            }}
          />
        </>
      ) : (
        <>
          <h3>{retry ? '오답 풀이 완료' : '첫 시도 정답률 ' + score + '%'}</h3>
          <p>
            {tasks.length}문제 중 {tasks.length - missed.length}문제를 처음에 맞혔어요.
          </p>
          {missed.length > 0 && (
            <>
              <p>다시 살펴볼 주제</p>
              {[...new Set(missed.map((i) => tasks[i].l))].map((l) => (
                <button key={l.id} className="mathOption" onClick={() => open(l.id)}>
                  {l.title} 실험으로 이동
                </button>
              ))}
              <button
                className="primary"
                onClick={() => {
                  setRetry(true)
                  setIndex(0)
                }}
              >
                오답 {missed.length}개 다시 풀기
              </button>
            </>
          )}
          <button onClick={back}>목록으로</button>
        </>
      )}
    </div>
  )
}
function Question({
  question: [q, answer, hint, solution],
  wrong,
  advance,
  mustSolve,
}: {
  question: Problem
  wrong: () => void
  advance: () => void
  mustSolve: boolean
}) {
  const [value, setValue] = useState('')
  const [checked, check] = useState(false)
  const [error, setError] = useState('')
  const correct = numericAnswer(value, answer)
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (checked) return
        const n = parseAnswer(value)
        if (n === undefined) {
          setError('입력 형식을 확인하세요.')
          return
        }
        if (!correct) {
          wrong()
          setError(guidance(n, answer, hint))
          if (mustSolve) return
        }
        check(true)
      }}
    >
      <p>{q}</p>
      <div className="mathInput">
        <input
          aria-label="숫자 답"
          required
          disabled={checked}
          value={value}
          onChange={(e) => {
            setValue(e.target.value)
            setError('')
          }}
        />
        <button className="primary" disabled={checked || !value.trim()}>
          답 확인
        </button>
      </div>
      <small>{formatHelp}</small>
      <div role="status">
        {error && <p className="warning">{error}</p>}
        {checked && (
          <>
            <p className={correct ? 'green' : ''}>
              {correct ? '정답이에요.' : '정답은 ' + display(answer) + '입니다.'} {solution}
            </p>
            <button type="button" className="primary" onClick={advance}>
              다음으로
            </button>
          </>
        )}
      </div>
    </form>
  )
}
