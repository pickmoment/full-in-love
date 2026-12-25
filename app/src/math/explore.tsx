import { useState } from 'react'
import { checkpoints, direction, type Point } from './comparisons.ts'
import { dialText, resultText, type Lesson } from './lesson.ts'
import { bellTime } from './design.ts'

export function Schedule({ a, b }: { a: number; b: number }) {
  const t = bellTime(a, b)
  return (
    <div className="mathSchedule">
      <svg
        viewBox="0 0 300 56"
        role="img"
        aria-label={a + '분과 ' + b + '분 간격 시간표, 첫 동시 울림 ' + t + '분'}
      >
        {[a, b].map((period, i) => (
          <g key={i} transform={'translate(0 ' + (i ? 31 : 13) + ')'}>
            <text fill="currentColor" fontSize="10" y="4">
              {period}분
            </text>
            <line x1="32" x2="292" stroke="#8389a9" />
            {Array.from({ length: t / period }, (_, j) => (
              <circle
                key={j}
                cx={32 + (260 * (j + 1) * period) / t}
                cy="0"
                r={Math.min(5, (100 * period) / t)}
                fill={i ? '#fcca76' : '#88dede'}
              />
            ))}
          </g>
        ))}
        <rect x="286" y="5" width="12" height="35" rx="5" stroke="currentColor" fill="none" />
        <text x="295" y="53" fill="currentColor" textAnchor="end" fontSize="10">
          {t}분
        </text>
      </svg>
      <small>
        {a === b
          ? '첫 울림부터 함께 울려요.'
          : Math.min(a, b) + '분에 ' + (a < b ? '첫째' : '둘째') + ' 종만 울려요.'}{' '}
        첫 동시 울림 {t}분
      </small>
    </div>
  )
}

export function Routes({ m, k, c = 3 }: { m?: number; k?: number; c?: number }) {
  return (
    <svg viewBox="0 0 320 180" role="img" aria-label={'포물선과 두 접선, 목표 (3, ' + (c + 8) + ')'}>
      <g transform="translate(160 148) scale(10 -10)">
        <path d="M-14 0H14 M0 -2V14" stroke="#8389a9" strokeWidth=".12" />
        <path
          d={'M-3 ' + (9 + c) + ' Q0 ' + (c - 9) + ' 3 ' + (9 + c)}
          stroke="#fff"
          strokeWidth=".25"
          fill="none"
        />
        {[-2, 2].map((t) => (
          <g key={t} stroke={t < 0 ? '#fcca76' : '#88dede'} fill={t < 0 ? '#fcca76' : '#88dede'}>
            <path d={'M0 ' + (c - 4) + ' L' + t * 1.75 + ' ' + (c + 10)} strokeWidth=".22" />
            <circle cx={t} cy={c + 4} r=".32" strokeWidth="0" />
          </g>
        ))}
        <circle cx={3} cy={c + 8} r=".7" fill="none" stroke="#ff9fc7" strokeWidth=".22" />
        {m !== undefined && k !== undefined && (
          <line
            x1={-5}
            y1={k - 5 * m}
            x2={5}
            y2={k + 5 * m}
            stroke="#ff9fc7"
            strokeDasharray=".4 .25"
            strokeWidth=".18"
          />
        )}
      </g>
      <text x="202" y="30" fill="#ff9fc7" fontSize="12">
        목표 (3, {c + 8})
      </text>
      <text x="15" y="67" fill="#fcca76" fontSize="12">
        y = −4x {c - 4 < 0 ? '−' : '+'} {Math.abs(c - 4)}
      </text>
      <text x="200" y="67" fill="#88dede" fontSize="12">
        y = 4x {c - 4 < 0 ? '−' : '+'} {Math.abs(c - 4)}
      </text>
    </svg>
  )
}

export function Compare({
  lesson: l,
  change,
  pass,
}: {
  lesson: Lesson
  change: (a: number, b: number) => void
  pass: () => void
}) {
  const points = checkpoints(l)
  const [record, setRecord] = useState<number[]>([])
  const [choice, choose] = useState<number>()
  const [prediction, predict] = useState<number>()
  const right = direction(l)
  const bell = l.id === 'lcm',
    comet = l.id === 'tangent'
  const forecast = bell
    ? ['더 늦게 열린다', '같은 때 열린다', '더 빨리 열린다']
    : ['두 기울기가 같다', '기울기의 부호만 다르고 절편은 같다', '절편의 부호만 다르다']
  const answers =
    l.id === 'conditional'
      ? ['두 확률 모두 감소', '별 확률만 증가하고 금색 비율은 같다', '두 확률 모두 증가']
      : ['작아졌다', '같다', '커졌다']
  const both = record.length === 2
  const result = (p: Point) => resultText(l, l.value(...p))
  return (
    <section className="mathCheckpoints">
      {(bell || comet) && (
        <>
          <strong>
            {bell
              ? '둘째 종을 5분에서 6분으로 바꾸면 문은 언제 열릴까요?'
              : '왼쪽과 오른쪽 접선은 어떤 모습일까요?'}
          </strong>
          <div className="mathFilters">
            {forecast.map((s, i) => (
              <button key={s} aria-pressed={prediction === i} disabled={both} onClick={() => predict(i)}>
                {s}
              </button>
            ))}
          </div>
        </>
      )}
      <small>두 조건을 눌러 실험하고 결과를 나란히 남기세요.</small>
      <div className="mathRecords">
        {points.map((p, i) => (
          <button
            key={i}
            data-record={i}
            aria-pressed={record.includes(i)}
            disabled={(bell || comet) && prediction === undefined}
            onClick={() => {
              change(...p)
              if (!record.includes(i)) setRecord([...record, i])
            }}
          >
            <strong>
              {i ? '나' : '가'} · {record.includes(i) ? '다시 보기' : '기록하기'}
            </strong>
            {p.map((n, j) => (
              <small key={j}>{dialText(l.dials[j], n)}</small>
            ))}
            {record.includes(i) && (
              <>
                {l.id === 'conditional' && <small>전체 중 별 = {(p[0] + p[1]) * 5}%</small>}
                {l.id === 'collect' && <small>남은 상수항 = {2 * p[0]}</small>}
                {l.id === 'polynomial' && <small>남은 일차항 = 5x</small>}
                {l.id === 'system' && <small>교점의 y좌표 = {(p[0] + p[1]) / 2}</small>}
                {l.id === 'limit' && l.unit === '개' && <small>남은 돈 = {p[0] % p[1]}원</small>}
                {l.id === 'partial' && <small>세 번째 부분합 = {9 * p[0] + 3 * p[1]}</small>}
                {comet && <small>기울기 = {2 * p[1]}</small>}
                {bell && <Schedule a={p[0]} b={p[1]} />}
                {result(p)}
              </>
            )}
          </button>
        ))}
      </div>
      {both && (
        <>
          {(bell || comet) && (
            <p>
              {prediction === (bell ? 2 : 1)
                ? '예상과 일치해요.'
                : '처음 예상과 달라요. ' +
                  (bell ? '5분에는 둘째 종만 울려요.' : '두 접선의 기울기는 −4와 4예요.')}
            </p>
          )}
          {comet && <Routes />}
          <strong>
            {l.id === 'conditional'
              ? '가에서 나로 갈 때 어떤 변화가 있었나요?'
              : '가에서 나로 바꿨을 때 ‘' + l.metric + '’의 변화는?'}
          </strong>
          <div className="mathFilters">
            {answers.map((s, i) => (
              <button
                key={i}
                data-change={i - 1}
                aria-pressed={choice === i - 1}
                onClick={() => {
                  choose(i - 1)
                  if (i - 1 === right) pass()
                }}
                disabled={choice === right}
              >
                {s}
              </button>
            ))}
          </div>
          {choice !== undefined && (
            <p role="status" className={choice === right ? 'green' : 'warning'}>
              {choice === right
                ? '비교 완료 · ' + result(points[0]) + ' → ' + result(points[1])
                : '두 기록에서 같은 항목끼리 다시 비교하세요.'}
            </p>
          )}
        </>
      )}
    </section>
  )
}

export function Proof({ pass, miss }: { pass: () => void; miss: () => void }) {
  const [step, move] = useState(0)
  const [error, tell] = useState(false)
  const rows = [
    [
      '첫 n개 짝수의 합이 n(n+1)이라는 주장의 출발점은?',
      'n=1이면 2=1×2이다.',
      'n=2이면 2+4=2×3이므로 n=1은 확인할 필요가 없다.',
    ],
    [
      '임의의 자연수 k에서 합이 k(k+1)이라고 가정했어요. 다음 단계로 가려면?',
      'k(k+1)+2(k+1)=(k+1)(k+2)를 보인다.',
      '합이 (k+1)(k+2)이라고 다시 가정한다.',
    ],
    [
      '친구가 n=1,2,3을 확인하고 증명을 끝냈어요. 무엇이 빠졌나요?',
      '임의의 k에서 k+1로 넘어가는 근거가 빠졌다.',
      '세 경우가 모두 맞으므로 충분하다.',
    ],
  ]
  if (step === rows.length) return <p className="green">첫 단계와 귀납 단계를 연결했어요.</p>
  const [title, right, wrong] = rows[step]
  return (
    <>
      <strong>{title}</strong>
      {(step === 1 ? [right, wrong] : [wrong, right]).map((s) => (
        <button
          key={s}
          className="mathOption"
          onClick={() => {
            if (s !== right) {
              tell(true)
              miss()
              return
            }
            tell(false)
            move(step + 1)
            if (step + 1 === rows.length) pass()
          }}
        >
          {s}
        </button>
      ))}
      {error && (
        <p role="status" className="warning">
          첫 단계를 확인한 뒤, 임의의 단계에서 다음 단계가 따라오는지 살펴보세요.
        </p>
      )}
    </>
  )
}
