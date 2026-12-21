import { useState, type ComponentType, type ReactNode } from 'react'
import {
  ArrowRight,
  ArrowLeft,
  Check,
  Lightbulb,
  RotateCcw,
  Sparkles,
  Gamepad2,
  CircleCheck,
  type LucideIcon,
} from 'lucide-react'
import { Feature } from '../feature.tsx'
import { dialText, relation, resultText, type Lesson, type DiagramProps, type GameProps } from './lesson.ts'
import { stages, empty, parseAnswer, numericAnswer, due, type RecordCard, type Book } from './progress.ts'
import './math.css'

type Update = (patch: Partial<RecordCard>) => void
type Course = {
  school: '중' | '고'
  grades: string[]
  games: string[]
  topics: string[]
  badges: LucideIcon[]
  lessons: Lesson[]
  Diagram: ComponentType<DiagramProps>
  Expedition: ComponentType<GameProps>
  storageKey: string
  unpack: (raw: string | null) => Book
}
export function Lab({
  school,
  grades,
  games,
  topics,
  badges,
  lessons,
  Diagram,
  Expedition,
  storageKey,
  unpack,
}: Course) {
  const gradeOf = (id: string) =>
    id.startsWith('game') ? Number(id.slice(-1)) : Math.floor(lessons.findIndex((l) => l.id === id) / 9) + 1
  function read() {
    try {
      return { book: unpack(localStorage.getItem(storageKey)), failed: false }
    } catch {
      return { book: unpack(null), failed: true }
    }
  }

  const [initial] = useState(read)
  const [book, setBook] = useState(initial.book)
  const [failed, setFailed] = useState(initial.failed)
  const [grade, setGrade] = useState(gradeOf(initial.book.last) || 1)
  const [active, setActive] = useState('')
  const [review, setReview] = useState(false)
  const [attempt, bump] = useState(0)
  const card = (id: string) => book.cards[id] ?? empty
  function save(id: string, patch: Partial<RecordCard>) {
    const next = { last: id, cards: { ...book.cards, [id]: { ...card(id), ...patch } } }
    setBook(next)
    try {
      localStorage.setItem(storageKey, JSON.stringify(next))
      setFailed(false)
    } catch {
      setFailed(true)
    }
  }
  const open = (id: string, revisit = false) => {
    setActive(id)
    setReview(revisit)
    bump(attempt + 1)
    if (id) {
      setGrade(gradeOf(id))
      save(id, {})
    }
    window.scrollTo(0, 0)
  }
  const units = lessons.slice((grade - 1) * 9, grade * 9)
  const game = 'game' + grade
  const lesson = units.find((l) => l.id === active)
  const completed = units.filter((l) => card(l.id).step === 4).length
  const last = units.find((l) => l.id === book.last && card(l.id).step < 4)
  const next = last ?? units.find((l) => card(l.id).step < 4)
  const restoreGame = book.last === game && card(game).step < 4
  const resume = restoreGame || !next ? game : next.id
  const refresh = units.filter((l) => due(card(l.id)) || (card(l.id).mistakes && !card(l.id).reviewed))
  const number = units.findIndex((l) => l.id === active) + 1
  const Badge = badges[grade - 1]
  return (
    <section className="mathLab" data-school={school} data-grade={grade}>
      {failed && (
        <p className="error" role="alert">
          브라우저 저장소를 사용할 수 없어요. 화면을 떠나면 이번 진도가 사라질 수 있어요.
        </p>
      )}
      {!active ? (
        <>
          {school === '고' && <small>학년은 추천 순서예요. 수강 중인 과목에 맞춰 자유롭게 선택하세요.</small>}
          <div className="mathGrades">
            {grades.map((name, i) => (
              <button key={name} aria-pressed={grade === i + 1} onClick={() => setGrade(i + 1)}>
                {school}
                {i + 1} <span>{name}</span>
              </button>
            ))}
          </div>
          <div className="mathHero">
            <div>
              <div className="mathLabel">
                {school}
                {grade} 수학 실험실　·　실험 9개 중 {completed}개 완료
              </div>
              <h2>{resume === game ? games[grade - 1] : next?.title}</h2>
              <p>{resume === game ? topics[grade - 1] : next?.explore}</p>
              <button className="primary" onClick={() => open(resume)}>
                {card(resume).step === 4
                  ? '다시 도전'
                  : book.cards[resume]
                    ? '이어서 학습'
                    : resume === game
                      ? '종합 게임 시작'
                      : '실험 시작'}
                <ArrowRight />
              </button>
            </div>
            <div className="mathEmblem" aria-hidden="true">
              <Badge />
              <span>{completed} / 9</span>
            </div>
          </div>
          {refresh.length > 0 && (
            <div className="mathReview">
              <strong>오답과 복습</strong>
              {refresh.map((l) => (
                <button key={l.id} onClick={() => open(l.id, card(l.id).step === 4)}>
                  {l.title} · {due(card(l.id)) ? '지금 복습하기' : '오답 ' + card(l.id).mistakes + '회'}
                </button>
              ))}
            </div>
          )}
          <div className="mathBetween">
            <h2>주제별 실험</h2>
            <small>원하는 순서로 시작하세요</small>
          </div>
          <div className="mathUnits">
            {units.map((l, i) => {
              const step = card(l.id).step
              return (
                <button key={l.id} onClick={() => open(l.id)} data-done={step === 4}>
                  <span className="mathIndex">{step === 4 ? <Check /> : '0' + (i + 1)}</span>
                  <span>
                    {l.title}
                    <small>
                      {book.cards[l.id] ? stages[step] : '시작 전'}
                      {card(l.id).reviewed ? ' · 복습 완료' : ''}
                    </small>
                  </span>
                  <ArrowRight className="push" />
                </button>
              )
            })}
          </div>
          <button className="mathGameEntry" onClick={() => open(game)}>
            <Gamepad2 />
            <span>
              종합 게임 · {games[grade - 1]}
              <small>{topics[grade - 1]}</small>
            </span>
            <span className="push">
              {card(game).step === 4 ? '완료' : card(game).step + ' / 3'} <ArrowRight />
            </span>
          </button>
        </>
      ) : (
        <>
          <div className="mathBetween">
            <button onClick={() => open('')}>
              <ArrowLeft /> {school}
              {grade} 목록
            </button>
            <small>
              {lesson ? '실험 ' + number + ' / 9' : '종합 게임'}　·　{grades[grade - 1]}
            </small>
          </div>
          {lesson ? (
            <Study
              Diagram={Diagram}
              key={attempt}
              lesson={lesson}
              card={card(active)}
              save={(patch) => save(active, patch)}
              review={review}
              next={() => open(units[number]?.id ?? game)}
              restart={() => open(active, true)}
            />
          ) : (
            <Feature>
              <Expedition
                key={attempt}
                title={games[grade - 1]}
                grade={grade}
                step={card(game).step}
                save={(step) => save(game, { step })}
                back={() => open('')}
              />
            </Feature>
          )}
        </>
      )}
    </section>
  )
}
function Response({
  answer,
  hint,
  solution,
  onWrong,
  onPass,
  children,
}: {
  answer: number
  hint: string
  solution?: string
  onWrong: () => void
  onPass: () => void
  children: ReactNode
}) {
  const [value, setValue] = useState('')
  const [help, setHelp] = useState(false)
  const [result, setResult] = useState('')
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (parseAnswer(value) === undefined) {
          setResult('format')
        } else if (numericAnswer(value, answer)) {
          setResult('yes')
          if (!solution) onPass()
        } else {
          setResult('no')
          onWrong()
        }
      }}
    >
      <p>{children}</p>
      <div className="mathInput">
        <input
          required
          aria-label="숫자 답"
          placeholder="숫자만 입력"
          aria-describedby="answer-format"
          value={value}
          disabled={result === 'yes'}
          onChange={(e) => {
            setValue(e.target.value)
            setResult('')
          }}
        />
        <button className="primary" disabled={result === 'yes' || !value.trim()}>
          답 확인
        </button>
        <button type="button" aria-expanded={help} onClick={() => setHelp(!help)}>
          <Lightbulb />
          힌트
        </button>
      </div>
      <small id="answer-format">단위와 % 기호는 빼고 정수 또는 소수로 입력하세요.</small>
      {help && result !== 'no' && <p className="warning">{hint}</p>}
      <div role="status">
        {result === 'format' && (
          <p className="error">
            입력 형식을 확인하세요. −2나 0.5처럼 숫자만 써 주세요. 오답으로 기록하지 않았어요.
          </p>
        )}
        {result === 'no' && <p className="error">다시 생각해 보세요. {hint}</p>}
        {result === 'yes' && solution && (
          <>
            <p className="green">정답이에요. {solution}</p>
            <button type="button" className="primary" onClick={onPass}>
              풀이 마치기 <Check />
            </button>
          </>
        )}
      </div>
    </form>
  )
}
function Study({
  Diagram,
  lesson: l,
  card,
  save,
  next,
  restart,
  review,
}: {
  Diagram: ComponentType<DiagramProps>
  lesson: Lesson
  card: RecordCard
  save: Update
  next: () => void
  restart: () => void
  review: boolean
}) {
  const [step, setStep] = useState(review ? 3 : card.step === 4 ? 0 : card.step)
  const [a, setA] = useState(l.dials[0][3]),
    [b, setB] = useState(l.dials[1][3])
  const [moved, move] = useState(false)
  const [pinned, pin] = useState<[number, number]>()
  const [feedback, tell] = useState('')
  const [predicted, predict] = useState(false)
  const [correctFirst] = useState(() => Math.random() < 0.5)
  const [q, answer, hint, solution] = l.problems[review ? 1 : 0]
  const value = l.value(a, b)
  const miss = () => save({ mistakes: card.mistakes + 1, reviewed: false })
  const reset = () => {
    setA(l.dials[0][3])
    setB(l.dials[1][3])
    move(false)
    pin(undefined)
    tell('')
  }
  function go(n: number) {
    reset()
    predict(false)
    setStep(n)
    if (n > card.step) save({ step: n, ...(n === 4 ? { completed: Date.now() } : {}) })
    else if (n === 4 && review) save({ reviewed: true })
    window.scrollTo(0, 0)
  }
  const hit = Math.abs(value - l.goal) < 1e-8
  const experiment = step === 0
  return (
    <>
      <h2>{l.title}</h2>
      {card.step === 4 && step === 0 && !review && (
        <button className="green" onClick={restart}>
          <Sparkles />
          복습 문제
        </button>
      )}
      <div className="mathSteps">
        {stages.slice(0, 4).map((name, i) => (
          <button
            key={name}
            aria-current={step === i ? 'step' : undefined}
            disabled={i > card.step}
            onClick={() => go(i)}
          >
            {i + 1} {i === 3 && review ? '복습' : name}
          </button>
        ))}
      </div>
      {experiment || step === 2 ? (
        <div className="mathPair">
          <div className="mathPaper">
            <Diagram lesson={l} a={a} b={b} reveal={experiment || !!feedback} />
            <div className="mathFormula" aria-live="polite">
              {experiment || feedback
                ? l.formula(a, b)
                : '슬라이더를 조절한 다음 ‘목표 확인’을 누르면 계산 결과가 보여요.'}
              {(experiment || feedback) && <strong>{resultText(l, value)}</strong>}
            </div>
            {experiment && (
              <div className="mathCompare">
                <button onClick={() => pin([a, b])}>
                  {pinned ? '현재 값으로 기준 바꾸기' : '현재 값을 기준으로 설정'}
                </button>
                {pinned && (
                  <span>
                    {pinned.map((n, i) => dialText(l.dials[i], n)).join(' · ')}
                    <br />
                    {l.metric}
                    <br />
                    기준값 {relation(l.value(...pinned))}
                    {l.unit} → 현재 값 {relation(value)}
                    {l.unit}
                  </span>
                )}
              </div>
            )}
          </div>
          <div className="mathPanel">
            <h3>{experiment ? '무엇이 달라질까요?' : '목표 · ' + resultText(l, l.goal)}</h3>
            <p>{l.context}</p>
            <p>{experiment ? l.explore : '슬라이더를 움직여 위의 목표를 만족하는 조건을 찾으세요.'}</p>
            {l.dials.map((d, i) => (
              <label key={d[0]}>
                {dialText(d, i ? b : a)}
                <input
                  type="range"
                  aria-label={d[0]}
                  aria-valuetext={dialText(d, i ? b : a)}
                  min={d[1]}
                  max={d[2]}
                  value={i ? b : a}
                  onChange={(e) => {
                    if (i) setB(e.target.valueAsNumber)
                    else setA(e.target.valueAsNumber)
                    move(true)
                    tell('')
                  }}
                />
              </label>
            ))}
            <div className="mathInput">
              {experiment ? (
                <button className="primary" disabled={!moved} onClick={() => go(1)}>
                  예측해 보기 <ArrowRight />
                </button>
              ) : feedback && hit ? (
                <button className="primary" onClick={() => go(3)}>
                  {review ? '복습 문제 풀기' : '혼자 풀기'} <ArrowRight />
                </button>
              ) : (
                <button
                  className="primary"
                  onClick={() => {
                    if (!hit) miss()
                    tell(
                      hit
                        ? '목표 달성!'
                        : value > l.goal
                          ? '결과가 목표보다 커요. 다른 조건으로 다시 시도하세요.'
                          : '결과가 목표보다 작아요. 다른 조건으로 다시 시도하세요.',
                    )
                  }}
                >
                  목표 확인
                </button>
              )}
              <button onClick={reset}>
                <RotateCcw />
                초기화
              </button>
            </div>
            <p role="status" className={hit ? 'green' : 'warning'}>
              {feedback || (!moved && experiment ? '슬라이더를 움직이면 예측 문제를 풀 수 있어요.' : '')}
            </p>
            <details key={step} className="mathExample">
              <summary>{experiment ? '예시로 이해하기' : '원리 다시 보기'}</summary>
              <p>{l.example}</p>
              {!experiment && <p>{l.rule}</p>}
            </details>
          </div>
        </div>
      ) : (
        <div className="mathPanel mathQuestion">
          {step === 1 &&
            (!predicted ? (
              <>
                <h3>새 조건에서 결과를 예측해 보세요</h3>
                <Response
                  answer={l.value(...l.predict)}
                  hint={l.rule}
                  onWrong={miss}
                  onPass={() => {
                    predict(true)
                    tell('')
                  }}
                >
                  {l.context}
                  <br />
                  {l.predict.map((n, i) => dialText(l.dials[i], n)).join('　·　')}
                  <br />
                  <strong>{l.question}</strong>
                </Response>
                <details className="mathExample">
                  <summary>비슷한 예시 보기</summary>
                  <p>{l.example}</p>
                </details>
              </>
            ) : (
              <>
                <h3>두 설명 중 수학적으로 옳은 것을 고르세요.</h3>
                <p>
                  {l.predict.map((n, i) => dialText(l.dials[i], n)).join('　·　')}
                  <br />
                  {l.formula(...l.predict)}
                  <br />
                  예측 정답　<strong>{resultText(l, l.value(...l.predict))}</strong>
                </p>
                {(correctFirst ? [l.rule, l.trap] : [l.trap, l.rule]).map((s) => (
                  <button
                    key={s}
                    className="mathOption"
                    disabled={!!feedback && s === l.trap}
                    onClick={() => {
                      if (s === l.rule) go(2)
                      else {
                        miss()
                        tell('다음 원리를 확인하고 다시 골라 보세요. ' + l.rule)
                      }
                    }}
                  >
                    {feedback && s === l.trap && <span className="error">오답</span>}
                    {s}
                  </button>
                ))}
                <p role="status" className="warning">
                  {feedback}
                </p>
              </>
            ))}
          {step === 3 && (
            <>
              <h3>{review ? '다른 상황에서 복습하기' : '새로운 상황에 적용하기'}</h3>
              <Response answer={answer} hint={hint} solution={solution} onWrong={miss} onPass={() => go(4)}>
                {q}
              </Response>
            </>
          )}
          {step === 4 && (
            <>
              <h3 className="green">
                <CircleCheck /> {review ? '복습' : '주제 학습'} 완료
              </h3>
              <p>{l.rule}</p>
              <div className="mathInput">
                <button className="primary" onClick={next}>
                  다음 학습
                  <ArrowRight />
                </button>
                <button onClick={restart}>
                  <Sparkles />
                  {review ? '복습 문제 다시 풀기' : '복습 문제'}
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </>
  )
}
