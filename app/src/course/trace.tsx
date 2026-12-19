import { useState } from 'react'

// A small, independent trace lets learners test the boundaries without editing their game.
export function Trace({ kind }: { kind: 'boost' | 'speed' | 'sector' | 'distance' }) {
  const choices = {
    boost: [0, 1, 2, 3],
    speed: [0, 60, 119, 120],
    sector: [219, 220, 419, 420],
    distance: [0, 1, 100, 250],
  }[kind]
  const [value, setValue] = useState(choices[0])
  const [wideFirst, setWideFirst] = useState(false)
  const speed = kind === 'speed'
  const sector = kind === 'sector'
  const count = Math.ceil(value / 100)
  const tests = speed
    ? ['speed >= 120', 'speed > 0']
    : wideFirst
      ? ['rover.x < 420', 'rover.x < 220']
      : ['rover.x < 220', 'rover.x < 420']
  const labels = speed
    ? ['출발', '준비', '정지']
    : wideFirst
      ? ['중앙', '서쪽', '동쪽']
      : ['서쪽', '중앙', '동쪽']
  const branch = speed
    ? value >= 120
      ? 0
      : value > 0
        ? 1
        : 2
    : value < (wideFirst ? 420 : 220)
      ? 0
      : value < (wideFirst ? 220 : 420)
        ? 1
        : 2
  return (
    <details className="courseWhy trace">
      <summary>
        {kind === 'boost'
          ? '반복 횟수 바꿔 보기'
          : kind === 'distance'
            ? '두 반복문 비교하기'
            : '조건이 맞는 줄 찾아보기'}
      </summary>
      <div>
        <strong>
          {
            {
              boost: 'for i = 1, 끝값 do',
              speed: '속도 speed',
              sector: '위치 rover.x',
              distance: '남은 거리 (픽셀)',
            }[kind]
          }
        </strong>
        <div className="traceValues">
          {choices.map((n) => (
            <button key={n} aria-pressed={n === value} onClick={() => setValue(n)}>
              {n}
            </button>
          ))}
        </div>
        <div aria-live="polite">
          {kind === 'boost' ? (
            <>
              <code>speed = {Array.from({ length: value + 1 }, (_, i) => i * 60).join(' → ')}</code>
              <p>
                {value}번 반복해요.{' '}
                {value === 0 ? '시작 값이 끝값보다 커서 건너뛰어요.' : '한 번에 속도가 60씩 늘어요.'}
              </p>
            </>
          ) : kind === 'distance' ? (
            <>
              <p>
                while · {count}번<br />
                repeat · {Math.max(1, count)}번
              </p>
              <p>
                {value === 0
                  ? 'while은 시작 전에 멈춰요. repeat는 한 번 실행한 다음 멈춰요.'
                  : '100픽셀씩 세다가 남은 거리를 모두 채우면 멈춰요.'}
              </p>
            </>
          ) : (
            <>
              {labels.map((label, i) => (
                <code key={label} className={branch === i ? 'taken' : ''}>
                  {i === 2 ? 'else' : (i === 0 ? 'if ' : 'elseif ') + tests[i] + ' then'}
                  <br />
                  {'  '}return "{label}"
                </code>
              ))}
              <code>end</code>
              <p>
                {labels[branch]} 선택 ·{' '}
                {branch === 0
                  ? '첫 조건이 참이어서 다음 조건은 검사하지 않아요.'
                  : branch === 1
                    ? '첫 조건이 거짓이고 다음 조건이 참이에요.'
                    : '두 조건이 모두 거짓이에요.'}
              </p>
            </>
          )}
        </div>
        {sector && (
          <button className="courseBack" onClick={() => setWideFirst(!wideFirst)}>
            {wideFirst ? '원래 순서로' : '넓은 조건부터 검사하기'}
          </button>
        )}
      </div>
    </details>
  )
}
