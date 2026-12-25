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
import { dialText, relation, resultText, type DiagramProps, type GameProps } from './lesson.ts'
import { stages, empty, parseAnswer, numericAnswer, due, type RecordCard, type Book } from './progress.ts'
import { Challenge } from './challenge.tsx'
import { TargetGrid } from './grid.tsx'
import { names, observation, hasGrid, reviewProblem } from './inquiry.ts'
import { type Guided, type Unit, exercises } from './course.ts'
import { Drill, formatHelp, guidance } from './drill.tsx'
import { Mission } from './missions.tsx'
import { gameNames, missions } from './boards.ts'
import { Extra } from './extra.tsx'
import { gradeAssessment } from './assessment.ts'
import { Compare, Proof } from './explore.tsx'
import { checkpoint, pilotFor, pilots } from './design.ts'
import { DesignGame } from './design-game.tsx'
import { MakeGame } from '../learn/make-game.tsx'
import { ModelDiagram } from './models.tsx'
import { activityId, reviewed, reviewDelay } from './progress.ts'
import './math.css'

type Update = (patch: Partial<RecordCard>) => void
type Course = {
  school: '중' | '고'
  grades: string[]
  games: string[]
  topics: string[]
  badges: LucideIcon[]
  curriculum: Unit[][]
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
  curriculum,
  Diagram,
  Expedition,
  storageKey,
  unpack,
}: Course) {
  const gradeOf = (id: string) => {
    if (id.startsWith('game')) return Number(id.slice(-1))
    if (id.includes('-')) return Number(id.split('-')[1])
    return curriculum.findIndex((g) => g.some((u) => u.lessons.some((l) => l.id === id))) + 1
  }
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
  const [filter, select] = useState(-1)
  const [practice, train] = useState(false)
  const [review, setReview] = useState(false)
  const [design, setDesign] = useState(false)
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
  const open = (id: string, revisit = false, drilling = false, designing = false) => {
    train(drilling)
    setDesign(designing)
    setActive(id)
    setReview(revisit)
    bump(attempt + 1)
    if (id) {
      setGrade(gradeOf(id))
      if (filter >= 0 && !chapters[filter].lessons.some((l) => l.id === id) && !id.includes('-')) select(-1)
      save(id, {})
    }
    window.scrollTo(0, 0)
  }
  const chapters = curriculum[grade - 1]
  const units = chapters.flatMap((u) => u.lessons)
  const gamesList = missions(chapters, school, grade)
  const quiz = (i: number) => activityId(grade, 'quiz', i)
  const mission = (i: number) => activityId(grade, 'mission', i)
  const index = Number(active.split('-')[2])
  const isQuiz = active.startsWith('quiz-')
  const isMission = active.startsWith('mission-')
  const chapter = chapters.find((u) => u.lessons.some((l) => l.id === active))
  const previous = chapter?.lessons[(chapter?.lessons.findIndex((l) => l.id === active) ?? 0) - 1]
  const game = 'game' + grade
  const lesson = units.find((l) => l.id === active)
  const pilot = lesson && pilotFor(lesson)
  const designs = units.filter((l) => pilotFor(l) && l.id !== 'conditional')
  const designId = pilot === 'expectation' ? 'expectation' : active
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
              <button
                key={name}
                aria-pressed={grade === i + 1}
                onClick={() => {
                  select(-1)
                  setGrade(i + 1)
                }}
              >
                {school}
                {i + 1} <span>{name}</span>
              </button>
            ))}
          </div>
          <div className="mathHero">
            <div>
              <div className="mathLabel">
                {school}
                {grade} 수학 실험실　·　실험 {units.length}개 중 {completed}개 완료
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
              <span>
                {completed} / {units.length}
              </span>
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
          <div className="mathFilters">
            {['전체', ...chapters.map((c) => c.title)].map((name, i) => (
              <button key={name} aria-pressed={filter === i - 1} onClick={() => select(i - 1)}>
                {name}
              </button>
            ))}
          </div>
          <div className="mathUnits">
            {units.map((l, i) => {
              if (filter >= 0 && !chapters[filter].lessons.includes(l)) return null
              const step = card(l.id).step
              return (
                <button key={l.id} data-topic={l.id} onClick={() => open(l.id)} data-done={step === 4}>
                  <span className="mathIndex">{step === 4 ? <Check /> : String(i + 1).padStart(2, '0')}</span>
                  <span>
                    {l.title}
                    <small>
                      {step === 1 ? names[l.activity] : book.cards[l.id] ? stages[step] : names[l.activity]}
                      {card(l.id).reviewed ? ' · 복습 ' + (card(l.id).reviews ?? 1) + '회' : ''}
                      {card(l.id).score != null ? ' · 연습 ' + card(l.id).score + '%' : ''}
                      {card(l.id).results && ' · 해설 뒤 해결 ' + card(l.id).results!.fixed + '개'}
                    </small>
                  </span>
                  <ArrowRight className="push" />
                </button>
              )
            })}
          </div>
          <div className="mathBetween">
            <h2>실력 확인</h2>
            <small>첫 시도 정답률을 기록해요</small>
          </div>
          <div className="mathUnits mathAssess">
            {[...chapters.map((c) => c.title), '학년 종합'].map((name, i) => {
              const c = card(quiz(i))
              return (
                <button key={name} data-quiz={i} onClick={() => open(quiz(i))}>
                  <span>
                    {name}
                    <small>
                      {i === chapters.length ? '단원별 두 문제' : chapters[i].lessons.length + '문제'}
                      {c.score !== undefined ? ' · ' + c.score + '%' : ''}
                    </small>
                    {c.results && (
                      <small>
                        처음 맞힘 {c.results.first} · 해설 뒤 해결 {c.results.fixed} · 다른 상황에서 해결{' '}
                        {c.results.applied}/{c.results.attempted}
                      </small>
                    )}
                    {c.weak?.length ? (
                      <small className="warning">
                        보충 추천 · {c.weak.map((id) => units.find((l) => l.id === id)?.title).join(', ')}
                      </small>
                    ) : null}
                  </span>
                  <ArrowRight className="push" />
                </button>
              )
            })}
          </div>
          <div className="mathBetween">
            <h2>수학 게임</h2>
            <small>실험 결과를 써서 도전하세요</small>
          </div>
          {designs.map((l) => {
            const log = card(l.id).log ?? {}
            const check = checkpoint(log)
            return (
              <button
                className="mathOption"
                data-design={l.id}
                key={l.id}
                onClick={() => open(l.id, false, false, true)}
              >
                <Gamepad2 />
                {pilots[pilotFor(l)!]} · {l.title}
                <small>
                  {check === 'delayed'
                    ? '7일 뒤 적용하기'
                    : check
                      ? '바로 적용하기'
                      : log.solved
                        ? '성공 · 다시 도전'
                        : '시작'}
                </small>
              </button>
            )
          })}
          <div className="mathUnits mathMissions">
            {gamesList.map((m, i) => (
              <button key={m.name} data-mission={i} onClick={() => open(mission(i))}>
                <Gamepad2 />
                <span>
                  {m.name}
                  <small>
                    {gameNames[m.mode]} ·{' '}
                    {card(mission(i)).step === 4 ? '완료' : card(mission(i)).step + ' / 3'}
                  </small>
                </span>
              </button>
            ))}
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
              {practice
                ? '집중 연습'
                : isQuiz
                  ? '실력 확인'
                  : lesson && !design
                    ? '실험 ' + number + ' / ' + units.length
                    : '수학 게임'}
              　·　{grades[grade - 1]}
            </small>
          </div>
          {design && lesson && pilot ? (
            <DesignGame
              key={attempt}
              pilot={pilot}
              log={card(designId).log ?? {}}
              save={(log) => save(designId, { log })}
              study={() => open(active)}
            />
          ) : isQuiz || (lesson && practice) ? (
            <Drill
              key={attempt}
              title={lesson?.title ?? chapters[index]?.title ?? '학년 종합'}
              practice={practice}
              book={book}
              card={card(active)}
              lessons={
                lesson
                  ? [lesson]
                  : (chapters[index]?.lessons ?? gradeAssessment(chapters, card(active), book))
              }
              finish={(patch) => save(active, patch)}
              open={open}
              back={() => open('')}
            />
          ) : isMission ? (
            <Mission
              key={attempt}
              mission={gamesList[index]}
              step={card(active).step}
              save={(step) => save(active, { step })}
              back={() => open('')}
            />
          ) : lesson ? (
            <>
              <div className="mathBetween mathRelated">
                <small>{chapter?.title}</small>
                {pilot && <button onClick={() => open(active, false, false, true)}>{pilots[pilot]}</button>}
                {previous && <button onClick={() => open(previous.id)}>앞 주제 · {previous.title}</button>}
                <button onClick={() => open(active, false, true)}>
                  집중 연습 {exercises(lesson).length}문제
                </button>
              </div>
              <Study
                Diagram={lesson.model ? ModelDiagram : Diagram}
                key={attempt}
                lesson={lesson}
                card={card(active)}
                save={(patch) => save(active, patch)}
                review={review}
                next={() => open(units[number]?.id ?? game)}
                nextTitle={units[number]?.title ?? games[grade - 1]}
                restart={() => open(active, true)}
              />
              {['curve', 'translate', 'vertex', 'width'].includes(lesson.id) && <MakeGame kind="jump" />}
              {['chance', 'conditional', 'expectation', 'binDist'].includes(lesson.id) && (
                <MakeGame kind="cards" />
              )}
            </>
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
          placeholder="예) 1/2, √2"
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
      <small id="answer-format">{formatHelp}</small>
      {help && result !== 'no' && <p className="warning">{hint}</p>}
      <div role="status">
        {result === 'format' && (
          <p className="error">
            입력 형식을 확인하세요. 예시와 같은 형식으로 써 주세요. 오답으로 기록하지 않았어요.
          </p>
        )}
        {result === 'no' && <p className="error">{guidance(parseAnswer(value)!, answer, hint)}</p>}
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
  nextTitle,
  restart,
  review,
}: {
  Diagram: ComponentType<DiagramProps>
  lesson: Guided
  card: RecordCard
  save: Update
  next: () => void
  nextTitle: string
  restart: () => void
  review: boolean
}) {
  const [step, setStep] = useState(review ? 3 : card.step === 4 ? 0 : card.step)
  const [a, setA] = useState(l.dials[0][3]),
    [b, setB] = useState(l.dials[1][3])
  const [attempts, record] = useState<Record<string, string>>({})
  const grid = step === 2 && hasGrid(l)
  const [observed, observe] = useState(false)
  const [run, resetRun] = useState(0)
  const [proof, prove] = useState(false)
  const [pinned, pin] = useState<[number, number]>()
  const [feedback, tell] = useState('')
  const [predicted, predict] = useState(false)
  const [correctFirst] = useState(() => Math.random() < 0.5)
  const [problem] = useState(() => (review ? reviewProblem(l, card.reviews ?? 0) : l.transfer))
  const [q, answer, hint, solution] = problem
  const value = l.value(a, b)
  const miss = () => save({ mistakes: card.mistakes + 1, reviewed: false, reviews: 0 })
  const reset = () => {
    setA(l.dials[0][3])
    setB(l.dials[1][3])
    observe(false)
    resetRun((r) => r + 1)
    prove(false)
    record({})
    pin(undefined)
    tell('')
  }
  function go(n: number) {
    reset()
    predict(false)
    setStep(n)
    if (n > card.step) save({ step: n, ...(n === 4 ? { completed: Date.now() } : {}) })
    else if (n === 4 && review) save(reviewed(card))
    window.scrollTo(0, 0)
  }
  const baseline: [number, number] = pinned ?? [l.dials[0][3], l.dials[1][3]]
  const comparison = observation(l, a, b, baseline)
  function change(x: number, y: number) {
    setA(x)
    setB(y)
    tell('')
  }
  const hit = Math.abs(value - l.goal) < 1e-8
  const experiment = step === 0
  const prediction = l.predict.map((n, i) => dialText(l.dials[i], n)).join(' · ')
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
            {i + 1} {i === 3 && review ? '복습' : i === 1 ? names[l.activity] : name}
          </button>
        ))}
      </div>
      {step < 4 && (
        <details className="mathConcept" key={step} open={experiment}>
          <summary>용어와 배경</summary>
          <dl>
            <dt>뜻</dt>
            <dd>{l.concept[0]}</dd>
            <dt>배경</dt>
            <dd>{l.concept[1]}</dd>
          </dl>
        </details>
      )}
      {experiment || step === 2 ? (
        <>
          {experiment && (
            <div className="mathExplore">
              <span className="mathLabel">탐구 질문</span>
              {l.explore}
            </div>
          )}
          <div className="mathPair">
            <div className="mathPaper">
              <Diagram lesson={l} a={a} b={b} reveal={experiment || !!feedback} />
              <div className="mathFormula" aria-live="polite">
                {experiment || feedback
                  ? l.formula(a, b)
                  : '조건을 고른 다음 ‘목표 확인’을 누르면 계산 결과가 보여요.'}
                {(experiment || feedback) && <strong>{resultText(l, value)}</strong>}
              </div>
              {experiment && (
                <div className="mathCompare">
                  <button onClick={() => pin([a, b])}>
                    {pinned ? '현재 값으로 기준 바꾸기' : '현재 값을 기준으로 설정'}
                  </button>
                  <span>
                    {baseline.map((n, i) => dialText(l.dials[i], n)).join(' · ')}
                    <br />
                    기준값 {relation(l.value(...baseline))}
                    {l.unit} → 현재 값 {relation(value)}
                    {l.unit}
                  </span>
                </div>
              )}
            </div>
            <div className="mathPanel">
              <h3>{experiment ? l.question : '목표 · ' + resultText(l, l.goal)}</h3>
              {!l.model && <p>{l.context}</p>}
              {!experiment && <p>{l.question} 목표에 맞는 조건을 찾아보세요.</p>}
              {grid ? (
                <TargetGrid lesson={l} a={a} b={b} change={change} attempts={attempts} />
              ) : (
                l.dials.map((d, i) => (
                  <label key={d[0]}>
                    {dialText(d, i ? b : a)}
                    <input
                      type="range"
                      aria-label={d[0]}
                      aria-valuetext={dialText(d, i ? b : a)}
                      min={d[1]}
                      max={d[2]}
                      value={i ? b : a}
                      onChange={(e) =>
                        i ? change(a, e.target.valueAsNumber) : change(e.target.valueAsNumber, b)
                      }
                    />
                  </label>
                ))
              )}
              {experiment && (
                <Compare key={'comparison-' + run} lesson={l} change={change} pass={() => observe(true)} />
              )}
              {experiment && l.activity === 'predict' && (
                <div className="mathPrediction" id="prediction-conditions">
                  <div className="mathLabel">다음 문제의 조건</div>
                  {prediction}
                </div>
              )}
              <div className="mathInput">
                {experiment ? (
                  <button
                    className="primary"
                    disabled={!observed}
                    onClick={() => go(1)}
                    aria-describedby={l.activity === 'predict' ? 'prediction-conditions' : undefined}
                  >
                    {l.activity === 'predict' ? l.metric + ' 예측하기' : names[l.activity]} <ArrowRight />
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
                      if (grid)
                        record({ ...attempts, [a + ',' + b]: hit ? '정답' : value > l.goal ? '큼' : '작음' })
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
              <p role="status" className={(experiment ? comparison.changed : hit) ? 'green' : 'warning'}>
                {experiment ? comparison.text : feedback}
              </p>
              {experiment && (
                <div className="mathWhy">
                  <h3>
                    <Lightbulb />왜 그럴까요?
                  </h3>
                  {l.why}
                </div>
              )}
              <details key={step} className="mathExample">
                <summary>{experiment ? '예시로 이해하기' : '원리 다시 보기'}</summary>
                <p>{l.example}</p>
                <p>{l.rule}</p>
              </details>
              {experiment && <Extra lesson={l} key={a + ',' + b} a={a} b={b} />}
            </div>
          </div>
        </>
      ) : (
        <div className="mathPanel mathQuestion">
          {step === 1 && l.activity !== 'predict' && (
            <Challenge
              lesson={l}
              miss={miss}
              pass={() => go(2)}
              correction={(answer, solution) => (
                <Response
                  answer={answer}
                  hint={l.rule}
                  solution={solution}
                  onWrong={miss}
                  onPass={() => go(2)}
                >
                  오류를 찾았어요. 이 조건에서 올바른 값을 입력하세요.
                </Response>
              )}
            />
          )}
          {step === 1 &&
            l.activity === 'predict' &&
            (!predicted ? (
              <>
                <h3>{l.metric} 예측하기</h3>
                <Response
                  answer={l.value(...l.predict)}
                  hint={l.rule}
                  onWrong={miss}
                  onPass={() => {
                    predict(true)
                    tell('')
                  }}
                >
                  {!l.model && (
                    <>
                      {l.context}
                      <br />
                    </>
                  )}
                  {prediction}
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
                  {prediction}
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
                        tell(l.why + ' ' + l.rule)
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
              {!review && l.id === 'induction' && !proof ? (
                <Proof pass={() => prove(true)} miss={miss} />
              ) : (
                <Response answer={answer} hint={hint} solution={solution} onWrong={miss} onPass={() => go(4)}>
                  {q}
                </Response>
              )}
            </>
          )}
          {step === 4 && (
            <>
              <h3 className="green">
                <CircleCheck /> {review ? '복습' : '주제 학습'} 완료
              </h3>
              <p>{l.rule}</p>
              <p>
                {reviewDelay(card)
                  ? '다음 복습 간격 · ' + reviewDelay(card) + '일'
                  : '네 차례의 복습을 마쳤어요.'}
              </p>
              <div className="mathInput">
                <button className="primary" onClick={next}>
                  다음 학습 · {nextTitle}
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
