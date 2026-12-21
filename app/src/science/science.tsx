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
  evidenceFits,
  lessons,
  planned,
  readBook,
  stages,
  storageKey,
  subjects,
  type Book,
  type Notes,
} from './course.ts'
import { Instrument } from './instrument.tsx'
import { reading } from './reading.ts'
import { activityName } from './activities.ts'
import { Challenge } from './challenge.tsx'
import type { Subject, Topic, Unit } from './topic.ts'
import '../math/math.css'
import './science.css'
type Update = (patch: Partial<Notes>) => void
type Select = (topic: Topic) => void

function Answers({ t, select, answer }: { t: Topic; select: (s: string) => void; answer?: string }) {
  const [reverse] = useState(() => Math.random() < 0.5)
  const choices = [t.principle, t.misconception]
  return (
    <div className="scAnswers">
      {(reverse ? choices.reverse() : choices).map((s) => (
        <button
          key={s}
          className="mathOption"
          aria-pressed={answer === s}
          disabled={answer === t.principle}
          onClick={() => select(s)}
        >
          {s}
        </button>
      ))}
    </div>
  )
}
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
  const t = questions[answers.length]
  const missed = questions.filter((_, i) => answers[i] === false)
  return (
    <section className="mathQuestion mathPanel">
      <div className="mathBetween">
        <strong>{unit.name} · 단원 평가</strong>
        <button onClick={close}>평가 닫기</button>
      </div>
      {t ? (
        <div key={t.id}>
          <small>
            {answers.length + 1} / {questions.length}
          </small>
          <h2>{t.title}</h2>
          <p>{t.setup}</p>
          <Results t={t} rows={t.values.map((_, i) => i)} />
          <h3>자료와 과학 원리에 맞는 설명을 고르세요.</h3>
          <Answers
            t={t}
            select={(s) => {
              const right = s === t.principle
              setAnswers([...answers, right])
              update({ ...book, wrong: { ...book.wrong, [t.id]: !right } })
            }}
          />
        </div>
      ) : (
        <>
          <h2>
            정답 {answers.length - missed.length} / {answers.length}
          </h2>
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
function Results({ t, rows }: { t: Topic; rows: number[] }) {
  return (
    <table>
      <thead>
        <tr>
          <th>{t.x}</th>
          <th>{t.y}</th>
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
      {!n.prediction && <p>{guides[t.id].investigate}</p>}
      <Results t={t} rows={n.observations} />
      <h3>결론</h3>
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
  const [step, setStep] = useState(n.step)
  const [reset, setReset] = useState(false)
  const [feedback, tell] = useState('')
  const inquiry = subject.inquiry
  const writing = { n, update }
  const done = complete(n, inquiry)
  const start = () => {
    tell('')
    setStep(1)
    if (n.step === 0) update({ step: 1 })
  }
  useEffect(() => {
    window.scrollTo(0, 0)
    tell('')
  }, [step])
  const evidence = guide.evidence
  function check() {
    if (evidenceFits(t, n.observations)) {
      tell('')
      update({ step: 2 })
    } else {
      const extra = n.observations.find((i) => !evidence.some((x) => t.settings[i] === x))
      tell(
        extra === undefined
          ? '맞는 조건을 더 찾아보세요. 필요한 기록은 ' + evidence.length + '개예요.'
          : t.x +
              ' ' +
              t.settings[extra] +
              '에서 ' +
              t.y +
              ' 값은 ' +
              t.values[extra] +
              '입니다. 이 조건이 필요한지 살펴보고, 막대를 선택해 기록에서 뺄 수 있어요.',
      )
    }
  }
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
          {inquiry && n.step === 0 ? (
            <div className="mathPanel">
              <div className="mathLabel">탐구 설계</div>
              <h3>무엇을 바꾸고 무엇을 잴까요?</h3>
              <p>{t.setup}</p>
              <div className="mathFormula">
                비교할 조건　{t.x}
                <strong>관찰할 결과　{t.y}</strong>
              </div>
              <p>관찰하기 전에 생각을 적으세요. 예상과 다른 결과도 중요한 단서가 됩니다.</p>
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
              <>
                <h4>모형 살펴보기</h4>
                <p>{t.setup}</p>
                <div className="scFeedback" aria-live="polite">
                  <b>선택한 조건 해석하기</b>
                  <p>{reading(t, n.position)}</p>
                </div>
              </>
            )}
            <button className="primary" disabled={inquiry && !planned(n)} onClick={start}>
              자료 탐구하기
              <ArrowRight />
            </button>
          </div>
        </div>
      )}
      {step === 1 && (
        <div className="mathPair">
          <Instrument
            t={t}
            n={n}
            collect
            update={(p) => {
              tell('')
              update(p)
            }}
          />
          <div className="mathPanel scExplain">
            <div className="mathLabel">
              {inquiry ? '가설을 검토할 자료' : '관찰 과제'} · {evidence.length}개 조건
            </div>
            <h3>{guide.investigate}</h3>
            <p>{t.setup}</p>
            {n.step === 1 && (
              <p>
                {typeof t.settings[0] === 'string' ? '자료 카드' : '그래프'}에서 조건을 고른 뒤{' '}
                <b>관찰값 기록</b>을 누르세요.
              </p>
            )}
            {n.observations.length > 0 && <Results t={t} rows={n.observations} />}
            {n.step === 1 ? (
              <>
                <button className="primary" disabled={!n.observations.length} onClick={check}>
                  기록 확인
                </button>
                <p className="warning" role="status">
                  {feedback}
                </p>
                <details className="mathExample">
                  <summary>원리 다시 보기</summary>
                  <p>{guide.concept}</p>
                </details>
              </>
            ) : (
              <>
                <p className="green" role="status">
                  {n.prediction ? '이전 수업의 관찰 기록입니다.' : '조건을 찾았어요.'}
                </p>
                <h4>관찰에서 알 수 있는 점</h4>
                <p>{t.why}</p>
                <button className="primary" onClick={() => setStep(2)}>
                  {activityName(guide.activity)}
                  <ArrowRight />
                </button>
              </>
            )}
          </div>
        </div>
      )}
      {step === 2 && (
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
            <details>
              <summary>도전 문제와 풀이</summary>
              <p>{guide.activity.prompt}</p>
              <p>{guide.activity.solution}</p>
            </details>
          </div>
          <div className="mathPanel">
            <h3>탐구 보고서</h3>
            <p>{n.prediction ? t.setup : guide.investigate}</p>
            {inquiry && (
              <div className="scFeedback">
                <b>가설</b>　{n.hypothesis}
                <br />
                <b>통제 조건</b>　{n.control}
              </div>
            )}
            <Results t={t} rows={n.observations} />
            <Writing
              {...writing}
              label={inquiry ? '결론' : '결론 (선택)'}
              field="conclusion"
              example={
                inquiry
                  ? '측정값을 근거로 가설이 맞았는지 설명하세요.'
                  : '기록한 값으로 어떤 사실을 알 수 있나요?'
              }
            />
            <Writing
              {...writing}
              label="한계와 오차 (선택)"
              field="limits"
              example="이 모형에서 고려하지 않은 조건은 무엇일까요?"
            />
            <div className="mathBetween scReportActions">
              {done ? (
                <span className="green">
                  <Check />
                  주제 완료
                </span>
              ) : (
                <small>결론을 작성하면 완료됩니다.</small>
              )}
              <button onClick={() => window.print()}>
                <Printer />
                인쇄 · PDF 저장
              </button>
            </div>
          </div>
        </div>
      )}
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
                  {done(t) ? '완료' : n ? stages[n.step] : '시작 전'} · {activityName(guides[t.id].activity)}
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
