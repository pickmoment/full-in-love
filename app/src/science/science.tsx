import { useEffect, useState } from 'react'
import {
  ArrowRight,
  ArrowLeft,
  Atom,
  Leaf,
  Telescope,
  Check,
  ChevronRight,
  FlaskConical,
  Printer,
  RotateCcw,
} from 'lucide-react'
import {
  blank,
  complete,
  guides,
  lessons,
  planned,
  readBook,
  reportReady,
  stages,
  storageKey,
  subjects,
  type Book,
  type Notes,
} from './course.ts'
import { Instrument } from './instrument.tsx'
import { InvestigationPanel, PredictionResult, Results } from './investigation.tsx'
import { investigation, investigationNames, verdicts, type Verdict } from './investigations.ts'
import { assessment } from './assessment.ts'
import { ScienceGame, ScienceGameImmediate, ScienceGameLog, ScienceGameTransfer } from './games.tsx'
import { transferDelay } from './game-model.ts'
import { reading } from './reading.ts'
import { Challenge } from './challenge.tsx'
import type { Subject, Topic, Unit } from './topic.ts'
import '../math/math.css'
import './science.css'
type Update = (patch: Partial<Notes>) => void
type Select = (topic: Topic) => void

function Assessment({
  unit,
  book,
  update,
  select,
  close,
}: {
  unit: Unit
  book: Book
  update: (book: Book) => void
  select: Select
  close: () => void
}) {
  const [questions, setQuestions] = useState(unit.topics)
  const [answers, setAnswers] = useState<boolean[]>([])
  const [firstScore, setFirstScore] = useState<number>()
  const t = questions[answers.length]
  const item = t ? assessment(t, guides[t.id]) : null
  const missed = questions.filter((_, i) => answers[i] === false)
  return (
    <section className="scAssessment">
      <div className="mathBetween">
        <strong>{unit.name} · 단원 평가</strong>
        <button onClick={close}>평가 닫기</button>
      </div>
      {t && item ? (
        <div key={t.id}>
          <small>
            {answers.length + 1} / {questions.length}
          </small>
          <h2>{t.title}</h2>
          {item.rows && (
            <>
              <p>{t.setup}</p>
              <Results t={t} rows={item.rows} />
            </>
          )}
          <Challenge
            assessment
            last={answers.length + 1 === questions.length}
            task={item.task}
            hint=""
            setup={t.setup}
            passed={false}
            finish={(right) => {
              update({ ...book, wrong: { ...book.wrong, [t.id]: !right } })
            }}
            next={(right) => setAnswers([...answers, right])}
          />
        </div>
      ) : (
        <>
          <h2>
            {firstScore === undefined ? '정답' : '재도전 정답'} {answers.length - missed.length} /{' '}
            {answers.length}
          </h2>
          {firstScore !== undefined && (
            <p>
              첫 시도 정답 {firstScore} / {unit.topics.length}
            </p>
          )}
          {missed.length ? (
            <>
              <p>틀린 주제의 원리를 확인한 뒤 다시 풀어 보세요.</p>
              {missed.map((q) => (
                <div key={q.id} className="scFeedback">
                  <button onClick={() => select(q)}>
                    {q.title}
                    <ChevronRight />
                  </button>
                  {q.why}
                </div>
              ))}
              <button
                className="primary"
                onClick={() => {
                  if (firstScore === undefined) setFirstScore(answers.length - missed.length)
                  setQuestions(missed)
                  setAnswers([])
                }}
              >
                오답 다시 풀기
              </button>
            </>
          ) : (
            <p className="green">모든 문항을 맞혔습니다.</p>
          )}
        </>
      )}
    </section>
  )
}
function Writing({
  label,
  field,
  n,
  update,
  example,
  locked,
}: {
  label: string
  field: 'hypothesis' | 'control' | 'conclusion' | 'limits'
  n: Notes
  update: Update
  locked?: boolean
  example: string
}) {
  return (
    <label className="scWriting">
      {label}
      <textarea
        readOnly={locked}
        aria-label={label}
        maxLength={600}
        value={n[field]}
        onChange={(e) => update({ [field]: e.target.value })}
        placeholder={example}
      />
    </label>
  )
}
function Report({ t, n, name }: { t: Topic; n: Notes; name: string }) {
  const task = investigation(t, guides[t.id])
  return (
    <article className="scReport">
      <p>{name} · 가상 탐구 보고서</p>
      <h2>{t.title}</h2>
      <h3>탐구 조건</h3>
      <p>{t.setup}</p>
      <h3>비교한 조건과 결과</h3>
      <p>
        {t.x} → {t.y}
      </p>
      {n.prediction && (
        <>
          <h3>예측</h3>
          <p>
            {t.settings[0]} → {t.settings.at(-1)}에서 {t.y} 값은 {n.prediction}
          </p>
        </>
      )}
      {task.kind === 'predict' && <PredictionResult t={t} n={n} rows={task.rows} />}
      {n.hypothesis && (
        <>
          <h3>가설</h3>
          <p>{n.hypothesis}</p>
        </>
      )}
      {n.control && (
        <>
          <h3>통제 조건</h3>
          <p>{n.control}</p>
        </>
      )}
      <h3>관찰 기록 · 학습용 모형 자료</h3>
      {task.kind === 'design' && n.trial && n.step >= 2 && <p>{task.plan.choices[0]}</p>}
      {!n.prediction && !n.guess && (task.kind !== 'design' || !n.trial) && <p>{guides[t.id].investigate}</p>}
      <Results t={t} rows={n.observations} />
      {n.citations.length > 0 && (
        <>
          <h3>결론에 인용한 관찰</h3>
          <Results t={t} rows={n.citations} />
        </>
      )}
      <h3>결론</h3>
      {n.reportWritten && <p>작성 완료 · {n.reportReviewed ? '자기 검토 기록' : '근거 검토 대기'}</p>}
      {n.verdict && <p>가설과 관찰 비교　{verdicts[n.verdict]}</p>}
      <p>{n.conclusion || '미작성'}</p>
      {n.limits && (
        <>
          <h3>한계와 오차</h3>
          <p>{n.limits}</p>
        </>
      )}
    </article>
  )
}

function InquiryConclusion({ t, n, update }: { t: Topic; n: Notes; update: Update }) {
  const edit: Update = (patch) => update({ ...patch, reportWritten: false, reportReviewed: false })
  return (
    <>
      <fieldset className="scChoices">
        <legend>관찰 결과를 내 가설과 비교하세요.</legend>
        {Object.entries(verdicts).map(([key, label]) => (
          <button
            key={key}
            className="mathOption"
            aria-pressed={n.verdict === key}
            onClick={() => edit({ verdict: key as Verdict })}
          >
            {label}
          </button>
        ))}
      </fieldset>
      <fieldset className="scCitations">
        <legend>결론에 인용할 관찰 행</legend>
        {n.observations.length > 1 && <p>조건을 비교할 수 있도록 두 행 이상을 고르세요.</p>}
        {n.observations.map((row) => (
          <label key={row}>
            <input
              type="checkbox"
              checked={n.citations.includes(row)}
              onChange={(event) =>
                edit({
                  citations: n.observations.filter((i) =>
                    i === row ? event.target.checked : n.citations.includes(i),
                  ),
                })
              }
            />
            <span>
              인용 · {t.x} {t.settings[row]} → {t.y} {t.values[row]}
            </span>
          </label>
        ))}
      </fieldset>
      <Writing
        n={n}
        update={edit}
        label="결론"
        field="conclusion"
        example="인용한 관찰과 가설을 연결해 그렇게 판단한 이유를 적으세요."
      />
      <Writing
        n={n}
        update={edit}
        label="한계와 오차"
        field="limits"
        example="모형이 제외한 조건이나 판단에 필요한 추가 측정을 적으세요."
      />
      {n.legacyCredit && !n.reportWritten && (
        <p>이전 완료 기록을 보존했어요. 인용과 한계를 추가해 다시 작성할 수 있어요.</p>
      )}
      <button
        className="primary"
        disabled={n.reportWritten || !reportReady(n)}
        onClick={() => update({ reportWritten: true })}
      >
        {n.reportWritten ? '작성 완료' : '보고서 작성 완료'}
      </button>
      {n.reportWritten && (
        <fieldset className="scCitations">
          <legend>{n.reportReviewed ? '근거 자기 검토 기록' : '근거 검토 대기'}</legend>
          <label>
            <input
              type="checkbox"
              checked={n.reportReviewed}
              onChange={(event) => update({ reportReviewed: event.target.checked })}
            />
            <span>인용한 값이 결론을 뒷받침하는지, 한계가 어떤 판단을 제한하는지 대조했어요.</span>
          </label>
          <p>동료나 교사에게도 보고서를 보여 주고 판단에 대한 의견을 받을 수 있어요.</p>
        </fieldset>
      )}
    </>
  )
}

function Experiment({
  lesson,
  n,
  update,
  next,
  select,
  back,
}: {
  lesson: (typeof lessons)[number]
  n: Notes
  update: Update
  next?: Topic
  select: Select
  back: () => void
}) {
  const { topic: t, subject } = lesson
  const guide = guides[t.id]
  const game = t.id === 'brake' || t.id === 'battery' ? t.id : undefined
  const [step, setStep] = useState(n.step)
  const [reset, setReset] = useState(false)
  const inquiry = subject.inquiry
  const task = investigation(t, guide)
  const preview = task.kind === 'read' || task.kind === 'compare'
  const writing = { n, update }
  const done = complete(n, inquiry)
  const start = () => {
    setStep(1)
    if (n.step === 0) update({ step: 1, trial: true })
  }
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [step])
  return (
    <>
      <div className="mathBetween scTitle">
        <h2>{t.title}</h2>
        <button onClick={() => setReset(!reset)}>
          <RotateCcw />
          다시 실험
        </button>
      </div>
      {reset && (
        <div className="scFeedback">
          이 주제의 기록과 완료 표시를 지울까요?
          <div className="mathInput">
            <button onClick={() => setReset(false)}>취소</button>
            <button
              className="danger"
              onClick={() => {
                update(blank)
                setStep(0)
                setReset(false)
              }}
            >
              기록 지우기
            </button>
          </div>
        </div>
      )}
      <div className="mathSteps">
        {stages.map((stage, i) => (
          <button
            key={stage}
            aria-current={step === i ? 'step' : undefined}
            disabled={i > n.step}
            onClick={() => setStep(i)}
          >
            {i + 1} {stage}
          </button>
        ))}
      </div>
      {step === 0 && (
        <div className="mathPair">
          {!preview || (inquiry && n.step === 0) ? (
            <div className="mathPanel">
              <div className="mathLabel">{investigationNames[task.kind]}</div>
              <h3>무엇을 바꾸고 무엇을 잴까요?</h3>
              <p>{t.setup}</p>
              <div className="mathFormula">
                비교할 조건　{t.x}
                <strong>관찰할 결과　{t.y}</strong>
              </div>
              {inquiry && <p>관찰하기 전에 생각을 적으세요. 예상과 다른 결과도 중요한 단서가 됩니다.</p>}
            </div>
          ) : (
            <Instrument t={t} n={n} update={update} />
          )}
          <div className="mathPanel scExplain">
            <div className="mathLabel">{inquiry ? '탐구 질문' : '생각 열기'}</div>
            <h3>{guide.question}</h3>
            <p>{guide.concept}</p>
            {inquiry ? (
              <>
                <Writing
                  {...writing}
                  label="가설"
                  field="hypothesis"
                  example="무엇이 어떻게 달라질까요? 이유도 적어 보세요."
                  locked={n.step > 0}
                />
                <Writing
                  {...writing}
                  label="통제 조건"
                  field="control"
                  example="무엇을 같게 하거나 같은 기준으로 비교할까요?"
                  locked={n.step > 0}
                />
              </>
            ) : (
              preview && (
                <>
                  <h4>모형 살펴보기</h4>
                  <p>{t.setup}</p>
                  <div className="scFeedback" aria-live="polite">
                    <b>선택한 조건 해석하기</b>
                    <p>{reading(t, n.position)}</p>
                  </div>
                </>
              )
            )}
            <button className="primary" disabled={inquiry && !planned(n)} onClick={start}>
              자료 탐구하기
              <ArrowRight />
            </button>
          </div>
        </div>
      )}
      {step === 1 && <InvestigationPanel t={t} guide={guide} n={n} update={update} next={() => setStep(2)} />}
      {step === 2 && game && <ScienceGame id={game} n={n} update={update} next={() => setStep(3)} />}
      {step === 2 && !game && (
        <Challenge
          task={guide.activity}
          hint={guide.concept + ' ' + t.why}
          setup={t.setup}
          passed={n.step === 3}
          finish={() => update({ step: 3 })}
          next={() => setStep(3)}
        />
      )}
      {step === 3 && (
        <div className="mathPair">
          <div className="mathPanel scExplain">
            <div className="mathLabel">핵심 원리</div>
            <h3>{t.principle}</h3>
            <p>{reading(t, n.observations.at(-1) ?? n.position)}</p>
            <h4>흔한 오해</h4>
            <p>“{t.misconception}”</p>
            <p>{t.why}</p>
            {game ? (
              <button onClick={() => setStep(2)}>
                {n.gamePassedAt ? '다른 조건에서 다시 도전' : '모형 게임 도전'}
              </button>
            ) : (
              <details>
                <summary>도전 문제와 풀이</summary>
                <p>{guide.activity.prompt}</p>
                <p>{guide.activity.solution}</p>
              </details>
            )}
          </div>
          <div className="mathPanel">
            <h3>탐구 보고서</h3>
            <p>
              {n.prediction || n.guess || (task.kind === 'design' && n.trial) ? t.setup : guide.investigate}
            </p>
            {inquiry && (
              <div className="scFeedback">
                <b>가설</b>　{n.hypothesis}
                <br />
                <b>통제 조건</b>　{n.control}
              </div>
            )}
            <Results t={t} rows={n.observations} />
            {inquiry ? (
              <InquiryConclusion t={t} n={n} update={update} />
            ) : (
              <>
                <Writing
                  {...writing}
                  label="결론 (선택)"
                  field="conclusion"
                  example="기록한 값으로 어떤 사실을 알 수 있나요?"
                />
                <Writing
                  {...writing}
                  label="한계와 오차 (선택)"
                  field="limits"
                  example="이 모형에서 고려하지 않은 조건은 무엇일까요?"
                />
              </>
            )}
            <div className="mathBetween scReportActions">
              {done ? (
                <span className="green">
                  <Check />
                  주제 완료
                </span>
              ) : (
                <small>판단과 인용할 행을 고르고 결론과 한계를 적으세요.</small>
              )}
              <button onClick={() => window.print()}>
                <Printer />
                인쇄 · PDF 저장
              </button>
            </div>
          </div>
        </div>
      )}
      {step === 3 && game && <ScienceGameImmediate id={game} n={n} update={update} />}
      {step === 3 && game && n.gameStudy && <ScienceGameLog n={n} update={update} />}
      {step === 3 && done && (
        <button className="scNext" onClick={() => (next ? select(next) : back())}>
          <span>
            <small>{next ? '다음 주제' : '마지막 주제까지 왔어요'}</small>
            <strong>{next?.title ?? subject.name + ' 목록으로 돌아가기'}</strong>
            {next && <span>{guides[next.id].question}</span>}
          </span>
          <ArrowRight aria-hidden="true" />
        </button>
      )}
      {step === 3 && game && <ScienceGameTransfer id={game} n={n} update={update} />}
      <Report t={t} n={n} name={subject.name} />
    </>
  )
}

const emblems = [Atom, Leaf, Telescope, FlaskConical]
function Overview({
  subject,
  book,
  choose,
  select,
  exam,
  filter,
  setFilter,
}: {
  subject: Subject
  book: Book
  choose: (s: Subject) => void
  select: Select
  exam: (unit: Unit) => void
  filter: number
  setFilter: (i: number) => void
}) {
  const topics = subject.units.flatMap((u) => u.topics)
  const done = (t: Topic) => complete(book.notes[t.id], subject.inquiry)
  const count = topics.filter(done).length
  const last = topics.find((t) => t.id === book.active && !done(t))
  const next = last ?? topics.find((t) => !done(t)) ?? topics[0]
  const missed = topics.filter((t) => book.wrong[t.id])
  const ready = topics.filter(({ id }) => {
    const n = book.notes[id]
    return n?.gamePassedAt && !n.transferPassed && Date.now() - n.gamePassedAt >= transferDelay
  })
  const Badge = emblems[subjects.indexOf(subject)]
  return (
    <>
      <small>수강 중인 과목을 고르고 원하는 순서로 탐구하세요.</small>
      <div className="mathGrades">
        {subjects.map((s) => (
          <button key={s.name} aria-pressed={s === subject} onClick={() => choose(s)}>
            {s.name}
          </button>
        ))}
      </div>
      <div className="mathHero">
        <div>
          <div className="mathLabel">
            {subject.name} 실험실　·　실험 {topics.length}개 중 {count}개 완료
          </div>
          <h2>{next.title}</h2>
          <p>{guides[next.id].question}</p>
          <button className="primary" onClick={() => select(next)}>
            {done(next) ? '다시 보기' : book.notes[next.id] ? '이어서 학습' : '실험 시작'}
            <ArrowRight />
          </button>
        </div>
        <div className="mathEmblem" aria-hidden="true">
          <Badge />
          <span>
            {count} / {topics.length}
          </span>
        </div>
      </div>
      {missed.length > 0 && (
        <div className="mathReview">
          <strong>오답과 복습</strong>
          {missed.map((t) => (
            <button key={t.id} onClick={() => select(t)}>
              {t.title}
            </button>
          ))}
        </div>
      )}
      {ready.length > 0 && (
        <div className="mathReview">
          <strong>7일 뒤 새 상황에 적용</strong>
          {ready.map((t) => (
            <button key={t.id} onClick={() => select(t)}>
              {t.title}
            </button>
          ))}
        </div>
      )}
      <div className="mathBetween">
        <h2>주제별 실험</h2>
        <small>관심 있는 주제부터 시작하세요</small>
      </div>
      <div className="mathFilters">
        {['전체', ...subject.units.map((u) => u.name)].map((name, i) => (
          <button key={name} aria-pressed={filter === i - 1} onClick={() => setFilter(i - 1)}>
            {name}
          </button>
        ))}
      </div>
      <div className="mathUnits">
        {topics.map((t, i) => {
          if (filter >= 0 && !subject.units[filter].topics.includes(t)) return null
          const n = book.notes[t.id]
          return (
            <button key={t.id} data-topic={t.id} data-done={done(t)} onClick={() => select(t)}>
              <span className="mathIndex">{done(t) ? <Check /> : String(i + 1).padStart(2, '0')}</span>
              <span>
                {t.title}
                <small>
                  {done(t) ? '완료' : n ? stages[n.step] : '시작 전'} ·{' '}
                  {investigationNames[investigation(t, guides[t.id]).kind]}
                </small>
              </span>
              <ArrowRight className="push" />
            </button>
          )
        })}
      </div>
      <div className="mathBetween">
        <h2>실력 확인</h2>
        <small>단원별 개념을 확인하고 오답을 다시 풀어 보세요</small>
      </div>
      <div className="mathUnits mathAssess">
        {subject.units.map((u, i) => {
          const scored = u.topics.filter((t) => t.id in book.wrong)
          return (
            <button key={u.name} data-quiz={i} onClick={() => exam(u)}>
              <span>
                {u.name}
                <small>
                  {u.topics.length}문제
                  {scored.length > 0 &&
                    ' · 최근 정답 ' + scored.filter((t) => !book.wrong[t.id]).length + '/' + scored.length}
                </small>
              </span>
              <ArrowRight className="push" />
            </button>
          )
        })}
      </div>
    </>
  )
}
function load() {
  try {
    return { book: readBook(localStorage.getItem(storageKey)), error: false }
  } catch {
    return { book: readBook(null), error: true }
  }
}
export default function Science() {
  const [state, setState] = useState(load)
  const { book, error } = state

  const [subject, choose] = useState(() => lessons.find((l) => l.topic.id === book.active)!.subject)
  const [filter, setFilter] = useState(-1)
  const [active, setActive] = useState<Topic>()
  const [exam, setExam] = useState<Unit>()
  const topics = subject.units.flatMap((u) => u.topics)
  const lesson = lessons.find((l) => l.topic === active)
  const index = active ? topics.indexOf(active) : -1
  function save(book: Book) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(book))
      setState({ book, error: false })
    } catch {
      setState({ book, error: true })
    }
  }
  function select(t: Topic) {
    setExam(undefined)
    setActive(t)
    if (filter >= 0 && !subject.units[filter].topics.includes(t)) setFilter(-1)
    save({ ...book, active: t.id, notes: { ...book.notes, [t.id]: book.notes[t.id] ?? blank } })
  }
  function back() {
    setActive(undefined)
    setExam(undefined)
  }
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [active, exam])
  return (
    <section className="mathLab science" data-school="고" data-grade={subjects.indexOf(subject) + 1}>
      {error && (
        <p className="warning" role="alert">
          브라우저 저장소를 확인하세요. 진도를 읽거나 저장하지 못했습니다.
        </p>
      )}
      {active || exam ? (
        <>
          <div className="mathBetween">
            <button onClick={back}>
              <ArrowLeft />
              {subject.name} 목록
            </button>
            <small>
              {exam ? '실력 확인' : '실험 ' + (index + 1) + ' / ' + topics.length}　·　{subject.name}
            </small>
          </div>
          {exam ? (
            <Assessment unit={exam} book={book} update={save} select={select} close={back} />
          ) : (
            active &&
            lesson && (
              <>
                <div className="mathBetween mathRelated">
                  <small>{lesson.unit.name}</small>
                  {index > 0 && (
                    <button onClick={() => select(topics[index - 1])}>
                      앞 주제 · {topics[index - 1].title}
                    </button>
                  )}
                  <button onClick={() => setExam(lesson.unit)}>단원 평가</button>
                </div>
                <Experiment
                  key={active.id}
                  lesson={lesson}
                  n={book.notes[active.id] ?? blank}
                  update={(patch) =>
                    save({
                      ...book,
                      notes: { ...book.notes, [active.id]: { ...book.notes[active.id], ...patch } },
                    })
                  }
                  next={topics[index + 1]}
                  select={select}
                  back={back}
                />
              </>
            )
          )}
        </>
      ) : (
        <Overview
          subject={subject}
          book={book}
          choose={(s) => {
            choose(s)
            setFilter(-1)
          }}
          select={select}
          exam={setExam}
          filter={filter}
          setFilter={setFilter}
        />
      )}
    </section>
  )
}
