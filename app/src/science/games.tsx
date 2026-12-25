import { useState, type CSSProperties } from 'react'
import { ArrowRight, Bike, Building2, Hospital, Lightbulb, Sun, Wind } from 'lucide-react'
import { MakeGame } from '../learn/make-game.tsx'
import type { Notes } from './course.ts'
import {
  batteryCapacity,
  brakeRounds,
  brakeRun,
  brakeSpeeds,
  cityForecasts,
  eveningPump,
  gridDispatch,
  gridTimes,
  transferDelay,
} from './game-model.ts'
import {
  applications,
  immediateWindow,
  reasonNames,
  recordTrial,
  type ApplicationCheck,
  type ReasonLevel,
} from './game-study.ts'

type Update = (patch: Partial<Notes>) => void
type GameProps = { n: Notes; update: Update; next: () => void }

export function ScienceGameLog({ n, update }: Pick<GameProps, 'n' | 'update'>) {
  const study = n.gameStudy ?? {}
  const [reason, setReason] = useState(study.pause ?? '')
  return (
    <details className="mathExample scGameLog">
      <summary>나의 도전 기록</summary>
      <p>
        실패 후 조건을 바꾼 재도전 {study.retries ?? 0}회 · 성공 후 다른 조건으로 시험 {study.voluntary ?? 0}
        회
      </p>
      <form
        className="mathInput"
        onSubmit={(event) => {
          event.preventDefault()
          update({ gameStudy: { ...study, pause: reason.trim() } })
        }}
      >
        <label>
          멈춘 이유 (선택)
          <input value={reason} maxLength={80} onChange={(event) => setReason(event.target.value)} />
        </label>
        <button disabled={reason.trim() === (study.pause ?? '')}>이유 기록</button>
      </form>
    </details>
  )
}

function BrakeGame({ n, update, next }: GameProps) {
  const [level, setLevel] = useState(0)
  const recent = n.gamePassedAt ? n.gameStudy?.last?.settings : undefined
  const [speed, setSpeed] = useState(() => brakeSpeeds.find((value) => value === recent?.[0]) ?? 4)
  const [runs, setRuns] = useState(0)
  const [attempt, setAttempt] = useState<{ speed: number; result: ReturnType<typeof brakeRun> }>()
  const [free, setFree] = useState(!!n.gamePassedAt)
  const [distance, setDistance] = useState(recent?.[1] && recent[1] >= 12 ? recent[1] : 15)
  const [slowReaction, setSlowReaction] = useState(recent ? recent[2] === 2 : !!n.gamePassedAt)
  const round = free
    ? { title: '정지선 다시 설계하기', distance, reaction: slowReaction ? 2 : 1 }
    : brakeRounds[level]
  const result = attempt?.result
  const position = (value: number) => `${(value / 34) * 100}%`
  function ride() {
    const result = brakeRun(speed, round)
    setAttempt({ speed, result })
    setRuns(runs + 1)
    update({
      gameReplays: free ? (n.gameReplays ?? 0) + 1 : n.gameReplays,
      gameStudy: recordTrial(
        n.gameStudy ?? {},
        {
          scenario: free ? brakeRounds.length - 1 : level,
          settings: [speed, round.distance, round.reaction],
          success: result.fastest,
        },
        free,
      ),
    })
  }
  return (
    <section className="mathPanel scGame" data-science-game="brake">
      <h3>자전거 제동 안전선</h3>
      <p>정지선을 넘지 않는 가장 빠른 속력을 골라 두 구간을 통과하세요.</p>
      <div className="scGameHead">
        <strong>
          {free ? '자유 주행' : `${level + 1} / ${brakeRounds.length} 구간`} · {round.title}
        </strong>
        <span>
          정지선 {round.distance} m · 반응 {round.reaction}초
        </span>
      </div>
      {free && (
        <div className="scGameControls">
          <label>
            정지선 거리 · {distance} m
            <input
              type="range"
              min="12"
              max="32"
              value={distance}
              onChange={(event) => {
                setDistance(Number(event.target.value))
                setAttempt(undefined)
              }}
            />
          </label>
          <label>
            <input
              type="checkbox"
              checked={slowReaction}
              onChange={(event) => {
                setSlowReaction(event.target.checked)
                setAttempt(undefined)
              }}
            />{' '}
            반응 시간을 2초로 늘리기
          </label>
        </div>
      )}
      <div
        className="scRoad"
        aria-hidden="true"
        style={{ '--line': position(round.distance) } as CSSProperties}
      >
        <div className="scRoadLine" />
        {result && (
          <div className="scRoadDistances">
            <span className="scReaction" style={{ width: position(result.reaction) }} />
            <span className="scBraking" style={{ width: position(result.braking) }} />
          </div>
        )}
        <Bike
          key={runs}
          className={result ? 'scBike scBikeRide' : 'scBike'}
          style={{ '--stop': position(result?.total ?? 0) } as CSSProperties}
        />
      </div>
      <div className="scRoadLegend">
        <span>
          <i className="scReaction" /> 반응 거리
        </span>
        <span>
          <i className="scBraking" /> 제동 거리
        </span>
      </div>
      <fieldset className="scGameControls">
        <legend>출발 속력</legend>
        {brakeSpeeds.map((option) => (
          <button key={option} type="button" aria-pressed={speed === option} onClick={() => setSpeed(option)}>
            {option} m/s
          </button>
        ))}
      </fieldset>
      <div className="mathInput scGameActions">
        <button className="primary" onClick={ride}>
          {attempt ? '다시 달리기' : '달리기'}
        </button>
        {result?.fastest && !free && (
          <button
            onClick={() => {
              if (level < brakeRounds.length - 1) {
                setLevel(level + 1)
                setAttempt(undefined)
              } else {
                update({ step: 3, gamePassedAt: n.gamePassedAt ?? Date.now() })
                setFree(true)
                setSlowReaction(round.reaction === 2)
                setAttempt(undefined)
              }
            }}
          >
            {level === brakeRounds.length - 1 ? '두 구간 완료' : '다음 구간'} <ArrowRight size={17} />
          </button>
        )}
        {n.gamePassedAt && (
          <button onClick={next}>
            탐구 정리 <ArrowRight size={17} />
          </button>
        )}
      </div>
      <div role="status">
        {attempt && result && (
          <p className={result.fastest ? 'green' : 'scFeedback'}>
            {attempt.speed} m/s에서 반응 {result.reaction} m + 제동 {result.braking} m = 정지 거리{' '}
            {result.total} m.{' '}
            {result.fastest
              ? '정지선을 지킨 가장 빠른 속력이에요.'
              : result.completed
                ? '정지선 안에 멈췄어요. 더 빠른 속력도 시험해 보세요.'
                : `정지선을 ${result.total - round.distance} m 지났어요. 반응 중에도 앞으로 이동하니 속력을 줄여 다시 달려 보세요.`}
          </p>
        )}
      </div>
      <p className="scModelNote">
        학습용 모형 · 반응 중에는 속력이 일정하고 브레이크를 잡은 뒤에는 2 m/s²로 감속해요.
      </p>
      <ScienceGameLog n={n} update={update} />
      {n.gamePassedAt && <MakeGame kind="brake" first={attempt?.speed ?? speed} second={round.reaction} />}
    </section>
  )
}

function CityGame({ n, update, next }: GameProps) {
  const [day, setDay] = useState(n.gamePassedAt ? (n.gameStudy?.last?.scenario ?? 0) : 0)
  const [phase, setPhase] = useState(0)
  const [battery, setBattery] = useState(0)
  const [reserve, setReserve] = useState(1)
  const [movedPump, setMovedPump] = useState(false)
  const [dispatchBackup, setDispatchBackup] = useState(false)
  const [backupAt, setBackupAt] = useState(-1)
  const [result, setResult] = useState<ReturnType<typeof gridDispatch>>()
  const [free, setFree] = useState(!!n.gamePassedAt)
  const { title, shifts } = cityForecasts[day]
  const adjustment = movedPump ? (phase === 1 ? eveningPump : phase === 2 ? -eveningPump : 0) : 0
  const done = phase === shifts.length - 1 && result && result.shortage === 0
  function dispatch() {
    const backup = dispatchBackup ? 1 : 0
    const next = gridDispatch(shifts[phase], battery, adjustment, backup)
    const lastShift = phase === shifts.length - 1 || next.shortage > 0
    const replay = free && phase === 0
    const spentAt = dispatchBackup ? phase : backupAt
    if (lastShift || replay)
      update({
        gameReplays: replay ? (n.gameReplays ?? 0) + 1 : n.gameReplays,
        gameStudy: lastShift
          ? recordTrial(
              n.gameStudy ?? {},
              {
                scenario: day,
                settings: [Number(movedPump), spentAt + 1],
                success: next.shortage === 0,
              },
              free,
            )
          : n.gameStudy,
      })
    setBackupAt(spentAt)
    setBattery(next.battery)
    setReserve(reserve - backup)
    setResult(next)
  }
  function restart(nextDay = day) {
    setDay(nextDay)
    setPhase(0)
    setBattery(0)
    setReserve(1)
    setMovedPump(false)
    setDispatchBackup(false)
    setBackupAt(-1)
    setResult(undefined)
  }
  return (
    <section className="mathPanel scGame" data-science-game="city">
      <h3>도시 전력공급 관제실</h3>
      <p>
        일몰 뒤에도 병원과 주택에 끊김 없이 전기를 보내세요. 배터리에 4 kWh까지 저장하고, 하루 한 번 예비 전력
        1 kWh를 쓸 수 있어요.
      </p>
      {free && (
        <fieldset className="scGameControls">
          <legend>자유 운영 예보</legend>
          {cityForecasts.map((forecast, index) => (
            <button
              key={forecast.title}
              type="button"
              aria-pressed={day === index}
              onClick={() => restart(index)}
            >
              {forecast.title}
            </button>
          ))}
        </fieldset>
      )}
      <div className="scGameHead">
        <strong>
          {free ? '자유 운영' : `${day + 1} / ${cityForecasts.length}일`} · {title}
        </strong>
        <span>{gridTimes[phase]}</span>
      </div>
      <div className="scCity" data-blackout={!!result?.shortage} aria-hidden="true">
        <div className="scCityPower">
          <Sun />
          <Wind />
        </div>
        <div className="scCityLights">
          <Hospital />
          <Building2 />
          <Lightbulb />
        </div>
      </div>
      <div className="scCityReadings" aria-label="전력 설비">
        <label>
          배터리 {battery} / {batteryCapacity} kWh
          <meter min="0" max={batteryCapacity} value={battery}>
            {battery} kWh
          </meter>
        </label>
        <span>예비 전력 {reserve} kWh</span>
      </div>
      <table>
        <caption>시간대별 예상 발전량과 운용 수요 (kWh)</caption>
        <thead>
          <tr>
            <th scope="col">시간</th>
            <th scope="col">태양광</th>
            <th scope="col">바람</th>
            <th scope="col">수요</th>
          </tr>
        </thead>
        <tbody>
          {shifts.map((shift, index) => (
            <tr key={gridTimes[index]} data-current={phase === index}>
              <th scope="row">{gridTimes[index]}</th>
              <td>{shift.sunlight}</td>
              <td>{shift.wind}</td>
              <td>
                {shift.demand +
                  (movedPump ? (index === 1 ? eveningPump : index === 2 ? -eveningPump : 0) : 0)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <fieldset className="scGameControls" disabled={!!result}>
        <legend>이번 시간대 운용</legend>
        {phase === 1 && (
          <label>
            <input
              type="checkbox"
              checked={movedPump}
              onChange={(event) => setMovedPump(event.target.checked)}
            />{' '}
            저녁 물 펌프 1 kWh를 한낮에 먼저 가동
          </label>
        )}
        <label>
          <input
            type="checkbox"
            checked={dispatchBackup}
            disabled={!reserve}
            onChange={(event) => setDispatchBackup(event.target.checked)}
          />{' '}
          지금 예비 전력 1 kWh 사용
        </label>
      </fieldset>
      {result && (
        <div role="status" className={result.shortage ? 'scFeedback' : 'green'}>
          <p>
            공급 {result.generation} kWh · 수요 {result.demand} kWh · 배터리 충전 {result.charge} kWh · 방전{' '}
            {result.discharge} kWh.
          </p>
          {result.spilled > 0 && <p>저장 용량을 초과한 {result.spilled} kWh가 남았어요.</p>}
          {result.shortage > 0 && (
            <p>
              전기 {result.shortage} kWh가 부족해 불이 꺼졌어요. 다음 시도에서 한낮의 남는 전기와 예비 전력을
              언제 쓸지 비교해 보세요.
            </p>
          )}
          {done && <p>모든 시간대에 전기를 공급했어요.</p>}
        </div>
      )}
      <div className="mathInput scGameActions">
        {!result ? (
          <button className="primary" onClick={dispatch}>
            전력 보내기
          </button>
        ) : result.shortage ? (
          <button className="primary" onClick={() => restart()}>
            계획 다시 짜기
          </button>
        ) : done ? (
          free ? (
            <button onClick={() => restart()}>이 예보 다시 운영하기</button>
          ) : day === cityForecasts.length - 1 ? (
            <button
              className="primary"
              onClick={() => {
                update({ step: 3, gamePassedAt: n.gamePassedAt ?? Date.now() })
                setFree(true)
              }}
            >
              이틀 운영 완료
            </button>
          ) : (
            <button className="primary" onClick={() => restart(day + 1)}>
              새 예보 받기 <ArrowRight size={17} />
            </button>
          )
        ) : (
          <button
            onClick={() => {
              setPhase(phase + 1)
              setDispatchBackup(false)
              setResult(undefined)
            }}
          >
            다음 시간대 <ArrowRight size={17} />
          </button>
        )}
        {n.gamePassedAt && (
          <button onClick={next}>
            탐구 정리 <ArrowRight size={17} />
          </button>
        )}
      </div>
      <ScienceGameLog n={n} update={update} />
    </section>
  )
}

export function ScienceGame({ id, ...props }: GameProps & { id: 'brake' | 'battery' }) {
  return id === 'brake' ? <BrakeGame {...props} /> : <CityGame {...props} />
}

type Application = (typeof applications)['brake']['immediate']
type ReviewProps = Pick<GameProps, 'n' | 'update'> & { id: keyof typeof applications }

function ApplicationTrial({
  item,
  retry,
  finish,
}: {
  item: Application
  retry?: boolean
  finish: (answer: ApplicationCheck) => void
}) {
  const [answer, setAnswer] = useState<number>()
  const [locked, setLocked] = useState(false)
  const [reason, setReason] = useState<ReasonLevel | -1>()
  const [order] = useState(
    () =>
      (
        [
          [1, 2, 0],
          [2, 0, 1],
          [0, 1, 2],
        ] as const
      )[Math.floor(Math.random() * 3)],
  )
  return (
    <div className="scApplication">
      <fieldset className="scGameControls" disabled={locked}>
        <legend>{item.question}</legend>
        {item.answers.map((option, index) => (
          <button key={option} aria-pressed={answer === index} onClick={() => setAnswer(index)}>
            {option}
          </button>
        ))}
      </fieldset>
      {!locked && (
        <button
          className="primary"
          disabled={answer === undefined}
          onClick={() => {
            if (retry) finish({ correct: answer === item.correct, reason: 0 })
            else setLocked(true)
          }}
        >
          {retry ? '다시 답 확인' : '답 확정'}
        </button>
      )}
      {locked && (
        <>
          <fieldset className="scGameControls">
            <legend>판단 근거</legend>
            {order.map((level) => (
              <button key={level} aria-pressed={reason === level} onClick={() => setReason(level)}>
                {item.reasons[level]}
              </button>
            ))}
            <button aria-pressed={reason === -1} onClick={() => setReason(-1)}>
              이유를 모르겠어요.
            </button>
          </fieldset>
          <button
            className="primary"
            disabled={reason === undefined}
            onClick={() => {
              if (reason !== undefined)
                finish({ correct: answer === item.correct, reason: reason === -1 ? 0 : reason })
            }}
          >
            첫 답과 근거 기록
          </button>
        </>
      )}
    </div>
  )
}

function CheckResult({ right, reason, item }: { right: boolean; reason?: ReasonLevel; item: Application }) {
  return (
    <div role="status" className="scFeedback">
      <strong>
        첫 답 {right ? '정답' : '오답'} · {reason === undefined ? '근거 기록 없음' : reasonNames[reason]}
      </strong>
      <p>{item.solution}</p>
    </div>
  )
}

export function ScienceGameImmediate({ id, n, update }: ReviewProps) {
  if (!n.gamePassedAt) return null
  const item = applications[id].immediate
  const first = n.gameStudy?.immediate
  return (
    <details className="mathPanel scGame scGameTransfer">
      <summary>수업 직후 새 상황에 적용 (선택)</summary>
      {first ? (
        <CheckResult right={first.correct} reason={first.reason} item={item} />
      ) : Date.now() - n.gamePassedAt < immediateWindow ? (
        <ApplicationTrial
          item={item}
          finish={(immediate) => update({ gameStudy: { ...n.gameStudy, immediate } })}
        />
      ) : (
        <p>수업 직후에 작성한 기록이 없어요.</p>
      )}
    </details>
  )
}

export function ScienceGameTransfer({ id, n, update }: ReviewProps) {
  const [retry, setRetry] = useState(false)
  if (!n.gamePassedAt) return null
  const unlocks = n.gamePassedAt + transferDelay
  const item = applications[id].delayed
  return (
    <section className="mathPanel scGame scGameTransfer">
      <h3>7일 뒤 새 상황에 적용</h3>
      {Date.now() < unlocks ? (
        <p>{new Date(unlocks).toLocaleDateString('ko-KR')}에 새 문제가 열려요.</p>
      ) : (
        <>
          {n.transferFirstRight !== undefined && (
            <CheckResult right={n.transferFirstRight} reason={n.gameStudy?.delayedReason} item={item} />
          )}
          {n.transferPassed ? (
            <p className="green">
              {n.transferFirstRight ? '첫 시도에서 맞혔어요.' : '해설을 본 뒤 다른 조건의 판단을 고쳤어요.'}
            </p>
          ) : retry || n.transferFirstRight === undefined ? (
            <ApplicationTrial
              key={n.transferAttempts ?? 0}
              item={item}
              retry={retry}
              finish={({ correct, reason }) => {
                update({
                  transferAttempts: (n.transferAttempts ?? 0) + 1,
                  transferFirstRight: n.transferFirstRight ?? correct,
                  transferPassed: correct,
                  gameStudy: retry ? n.gameStudy : { ...n.gameStudy, delayedReason: reason },
                })
                setRetry(false)
              }}
            />
          ) : (
            <button onClick={() => setRetry(true)}>다시 풀기</button>
          )}
        </>
      )}
    </section>
  )
}
