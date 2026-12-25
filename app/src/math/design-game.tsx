import { useState } from 'react'
import { MakeGame } from '../learn/make-game.tsx'
import { numericAnswer, parseAnswer } from './progress.ts'
import { display } from './lesson.ts'
import { Schedule, Routes } from './explore.tsx'
import {
  pilots,
  gate,
  trial,
  checkpoint,
  checks,
  park,
  deck,
  launch,
  bellTime,
  type Log,
  type Pilot,
} from './design.ts'
import type { Point } from './comparisons.ts'

const rules: Record<Pilot, [string, [string, number, number, number], [string, number, number, number]]> = {
  lcm: [
    '두 종이 처음 함께 울리는 시각을 24분으로 맞추세요. 서로 다른 조합 두 개로 성문이 열려요. 두 종의 순서를 바꾼 것은 같은 조합이에요.',
    ['첫 종 간격(분)', 2, 10, 6],
    ['둘째 종 간격(분)', 3, 12, 5],
  ],
  budget: [
    '두 놀이기구를 한 번 이상씩 타고 24토큰과 75분 안에 별 32개를 모으세요. 회전목마는 3토큰·10분·별 4개, 열차는 5토큰·15분·별 7개예요.',
    ['회전목마 횟수', 0, 8, 2],
    ['열차 횟수', 0, 5, 2],
  ],
  tangent: [
    'y=x²+3 위의 오른쪽 접점 (2, 7)에서 혜성을 발사해 목표 (3, 11)을 통과하세요. 항로 y=mx+k를 고르거나 직접 조절하세요.',
    ['기울기 m', -6, 6, -4],
    ['y절편 k', -4, 6, -1],
  ],
  expectation: [
    '카드 20장 중 한 장을 뽑아요. 당첨 확률 25~50% 안에서 한 번의 기대 보상이 보석 5개가 되게 설계하세요. 꽝은 0개, 뽑은 카드는 매번 다시 넣어요.',
    ['당첨 카드 수', 1, 19, 4],
    ['당첨 보석 수', 1, 30, 10],
  ],
}

type Props = { pilot: Pilot; log: Log; save: (value: Log) => void; study: () => void }
export function DesignGame({ pilot, log, save, study }: Props) {
  const [intro, x, y] = rules[pilot]
  const [[a, b], move] = useState<Point>(
    log.last && log.last[0] >= x[1] && log.last[0] <= x[2] && log.last[1] >= y[1] && log.last[1] <= y[2]
      ? log.last
      : [x[3], y[3]],
  )
  const [message, tell] = useState('')
  const [simulation, simulate] = useState('')
  const [shift, choose] = useState('')
  const [shot, shoot] = useState(false)
  const [paused, pause] = useState(log.pause ?? '')
  const review = checkpoint(log)
  const plan = park(a, b)
  const pack = deck(a, b)
  const route = launch(a, b)
  const isGate = pilot === 'lcm',
    isDeck = pilot === 'expectation',
    isPark = pilot === 'budget'
  function update(value: Point) {
    move(value)
    tell('')
    shoot(false)
    simulate('')
  }
  function test() {
    if (isGate) {
      const next = gate(log, a, b)
      save(next)
      tell(
        bellTime(a, b) !== 24
          ? '두 종의 시간표에서 처음 어긋난 시각을 찾아보세요.'
          : (log.gates?.length ?? 0) === next.gates.length
            ? '같은 시간표예요. 조합을 바꿔 보세요.'
            : next.solved
              ? '성문이 열렸어요!'
              : '첫 자물쇠를 열었어요. 다른 조합을 찾아보세요.',
      )
    } else if (isPark) {
      save(trial(log, [a, b], plan.success))
      tell(
        plan.success
          ? '공원 도전 성공!'
          : !a || !b
            ? '두 기구를 모두 타야 해요.'
            : plan.cost > 24
              ? '예산을 넘었어요.'
              : plan.time > 75
                ? '시간을 넘었어요.'
                : '별이 더 필요해요.',
      )
    } else if (isDeck) {
      save(trial(log, [a, b], pack.success))
      const wins = Array.from({ length: 100 }, () => Number(Math.random() < pack.probability)).reduce(
        (sum, n) => sum + n,
        0,
      )
      simulate(
        '100번 시험에서 ' +
          wins +
          '번 당첨 · 실제 평균 ' +
          display((wins * b) / 100) +
          '개. 실험마다 달라질 수 있어요.',
      )
      tell(
        pack.success
          ? '설계 성공!'
          : a < 5 || a > 10
            ? '당첨 확률을 다시 맞추세요.'
            : pack.mean < 5
              ? '기대 보상이 부족해요.'
              : '기대 보상이 너무 커요.',
      )
    } else {
      const success = route.point && route.slope && route.target
      save(trial(log, [a, b], success))
      shoot(true)
      tell(
        '접점 통과 ' +
          (route.point ? '성공' : '실패') +
          ' · 기울기 ' +
          (route.slope ? '일치' : '불일치') +
          ' · 목표 통과 ' +
          (route.target ? '성공' : '실패'),
      )
    }
  }
  return (
    <section className="mathPanel mathQuestion">
      <h2>{pilots[pilot]}</h2>
      <p>{intro}</p>
      {pilot === 'tangent' && (
        <>
          <Routes m={shot ? a : undefined} k={shot ? b : undefined} />
          <div className="mathFilters">
            {[-4, 4].map((m) => (
              <button key={m} onClick={() => update([m, -1])}>
                y = {m}x − 1
              </button>
            ))}
          </div>
        </>
      )}
      {[x, y].map(([name, min, max], i) => (
        <label key={name}>
          {name} · {i ? b : a}
          <input
            type="range"
            aria-label={name}
            min={min}
            max={max}
            value={i ? b : a}
            onChange={(e) => update(i ? [a, +e.target.value] : [+e.target.value, b])}
          />
        </label>
      ))}
      {isPark && (
        <div className="mathFormula">
          <strong>
            토큰 {3 * a} + {5 * b} = {plan.cost} / 24
          </strong>
          <progress value={plan.cost} max={24} aria-label="쓴 토큰" />
          시간 {plan.time} / 75분
          <progress value={plan.time} max={75} aria-label="쓴 시간" />별 {plan.stars} / 32개
          <progress value={plan.stars} max={32} aria-label="모은 별" />
        </div>
      )}
      {isDeck && (
        <div className="mathFormula">
          <div className="mathPack" aria-hidden="true">
            {Array.from({ length: 20 }, (_, i) => (
              <span key={i}>{i < a ? '◆' : '·'}</span>
            ))}
          </div>
          당첨 확률 {a}/20 = {a * 5}%
          <strong>
            기댓값 {a}/20 × {b} = {display(pack.mean)}개
          </strong>
        </div>
      )}
      <button className="primary" onClick={test}>
        {isGate ? '종 울리기' : isDeck ? '100번 뽑고 평가하기' : isPark ? '공원 출발' : '혜성 발사'}
      </button>
      <p role="status" className={log.failed ? 'warning' : 'green'}>
        {message} {simulation}
      </p>
      {isGate && (
        <>
          {message && <Schedule a={a} b={b} />}
          <p>기록한 시간표 · {log.gates?.length ?? 0} / 2</p>
          {log.gates?.map(([u, v]) => (
            <button key={u + ',' + v} onClick={() => update([u, v])}>
              {u}분 · {v}분 다시 시험
            </button>
          ))}
        </>
      )}
      {pilot === 'tangent' && log.solved && (
        <>
          <h3>다음 항로</h3>
          <p>접점의 x좌표를 2로 유지하고 상수항만 3에서 5로 바꾸면 무엇이 그대로인가요?</p>
          {['절편', '기울기', '접점의 높이'].map((s) => (
            <button key={s} onClick={() => choose(s)}>
              {s}
            </button>
          ))}
          {shift && (
            <p role="status">
              {shift === '기울기'
                ? '기울기는 4이고 절편은 1로 바뀌어요.'
                : '포물선을 위로만 옮겼을 때의 접선을 떠올려 보세요.'}
            </p>
          )}
          {shift === '기울기' && <Routes c={5} />}
        </>
      )}
      {log.solved && (
        <p>도전 완료 · {log.delayed ? '7일 뒤 적용 기록 완료' : '7일 뒤 새 문제로 다시 만나요.'}</p>
      )}
      {review && <Apply key={review} pilot={pilot} phase={review} log={log} save={save} />}
      {(['immediate', 'delayed'] as const).map((k) => {
        const r = log[k]
        const [problem, , solution] = checks[pilot][k]
        return r ? (
          <p role="status" key={k}>
            {k === 'immediate' ? '직후' : '7일 뒤'} · {r.correct ? '정답' : '오답'} ·{' '}
            {['근거 없음', '관찰 사실', '관찰과 원리 연결'][r.reason]}
            <br />
            {problem[0]} 정답 {problem[1]}. {solution}
          </p>
        ) : null
      })}
      <details className="mathExample">
        <summary>나의 도전 기록</summary>
        <p>
          실패 후 조건을 바꾼 재도전 {log.retries ?? 0}회 · 성공 후 다른 조건으로 시험 {log.voluntary ?? 0}회
        </p>
        <label>
          멈춘 이유 (선택)
          <input maxLength={80} value={paused} onChange={(e) => pause(e.target.value)} />
        </label>
        <button onClick={() => save({ ...log, pause: paused })} disabled={paused === (log.pause ?? '')}>
          이유 기록
        </button>
      </details>
      <button onClick={study}>관련 실험으로</button>
      {isDeck && <MakeGame key={a + ',' + b} kind="cards" first={a * 5} second={b} />}
      {isPark && (
        <>
          <p>
            공원의 점프 코스로 이어 가세요. 회전목마 한 번에 최고 높이가 20px, 열차 한 번에 거리가 60px
            늘어나요. 기본 높이는 30px, 거리는 120px예요.
          </p>
          <MakeGame key={a + ',' + b} kind="jump" first={30 + 20 * a} second={120 + 60 * b} />
        </>
      )}
    </section>
  )
}

function Apply({ phase, pilot, log, save }: Omit<Props, 'study'> & { phase: 'immediate' | 'delayed' }) {
  const [[q, n, , solution], fact, unsupported] = checks[pilot][phase]
  const [answer, write] = useState('')
  const [locked, lock] = useState(false)
  const [reason, pick] = useState<number>()
  const [order] = useState(() => (Math.random() < 0.5 ? [1, 2, 0] : [0, 1, 2]))
  return (
    <div className="mathWhy">
      <h3>{phase === 'immediate' ? '바로' : '7일 뒤'} · 힌트 없이 적용하기</h3>
      <p>{q}</p>
      <div className="mathInput">
        <input
          aria-label="적용 답"
          placeholder="숫자 답"
          disabled={locked}
          value={answer}
          onChange={(e) => write(e.target.value)}
        />
        <button disabled={locked || parseAnswer(answer) === undefined} onClick={() => lock(true)}>
          답 확정
        </button>
      </div>
      {locked && (
        <>
          <p>선택한 근거도 따로 기록해요.</p>
          <div className="mathFilters">
            {order.map((i) => (
              <button key={i} aria-pressed={reason === i} onClick={() => pick(i)}>
                {[unsupported, fact, solution][i]}
              </button>
            ))}
          </div>
          <button
            disabled={reason === undefined}
            onClick={() => save({ ...log, [phase]: { correct: numericAnswer(answer, n), reason } })}
          >
            첫 답 기록
          </button>
        </>
      )}
    </div>
  )
}
