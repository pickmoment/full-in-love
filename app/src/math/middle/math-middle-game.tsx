import { useEffect, useState } from 'react'
import { ArrowRight, Minus, Plus, RotateCcw } from 'lucide-react'
import { encode, file, project } from '../../project/model.ts'
import { GameScreen, usePreview } from '../../workspace/runtime.tsx'
import source from './expedition.lua?raw'

const missions = [
  [
    [5, 16],
    [7, 26],
    [9, 27],
  ],
  [
    [1, 3, 4, 6],
    [1, 4, 3, 8],
    [2, 6, 6, 2],
  ],
  [
    [1, 3, 3, 3],
    [2, 4, 6, 4],
    [3, 5, 6, 8],
  ],
]
const guides = [
  [
    '2kg 상자 A',
    '5kg 상자 B',
    '출항',
    '모두 2kg 상자라고 가정하세요. 하나를 5kg으로 바꾸면 총 무게가 3kg 늘어요.',
  ],
  [
    '기울기 a',
    '절편 b',
    '열차 출발',
    '두 역의 높이 차를 가로 거리로 나누면 기울기예요. 한 역의 좌표를 대입해 절편을 구하세요.',
  ],
  [
    '중심 p',
    '높이 q',
    '물 뿌리기',
    '높이가 같은 두 꽃은 가운데가 대칭축이에요. 높이가 다르면 각 꽃에서 중심까지 거리의 제곱을 꽃 높이에 더한 두 값이 같도록 하세요.',
  ],
]
export default function Expedition({
  grade,
  title,
  step,
  save,
  back,
}: {
  grade: number
  title: string
  step: number
  save: (step: number) => void
  back: () => void
}) {
  const preview = usePreview(undefined, false)
  const [start] = useState(step < 3 ? step + 1 : 1)
  const [attempt, retry] = useState(0)
  const c = preview.controller
  const levels = missions[grade - 1]
  const [first, second, launch, hint] = guides[grade - 1]
  useEffect(() => {
    const config =
      'local grade,round,missions = ' +
      grade +
      ',' +
      start +
      ',' +
      JSON.stringify(levels).replaceAll('[', '{').replaceAll(']', '}') +
      '\n'
    c.request(
      project(title, [
        file('conf.lua', encode('function love.conf(t) t.window.width, t.window.height = 640, 360 end')),
        file('main.lua', encode(config + source)),
      ]),
    )
  }, [c, title, grade, start, levels, attempt])
  const rows = preview.logs[0]?.rows ?? []
  const state = rows
    .findLast((r) => r.text.includes('MATH:'))
    ?.text.match(/MATH:([123]):(-?\d+):(\d+):(won|miss|edit)/)
  const round = Number(state?.[1] ?? start),
    a = Number(state?.[2] ?? 0),
    b = Number(state?.[3] ?? 0)
  const won = state?.[4] === 'won',
    miss = state?.[4] === 'miss'
  const [x, y, u, v] = levels[round - 1]
  const running = c.state === 'Running'
  const explanation =
    grade === 1
      ? '상자 ' +
        x +
        '개가 모두 2kg이면 ' +
        2 * x +
        'kg이에요. ' +
        b +
        '개를 5kg으로 바꿔 ' +
        3 * b +
        'kg을 더했어요.'
      : grade === 2
        ? '오른쪽으로 ' +
          (u - x) +
          '칸 갈 때 높이 변화는 ' +
          (v - y) +
          '예요. 기울기는 ' +
          a +
          ', 출발 높이는 ' +
          b +
          '예요.'
        : '중심 ' +
          a +
          '에서 두 꽃까지 가로 거리는 ' +
          Math.abs(a - x) +
          '칸과 ' +
          Math.abs(a - u) +
          '칸이에요. 최고 높이 ' +
          b +
          '에서 각각 ' +
          (a - x) ** 2 +
          ', ' +
          (a - u) ** 2 +
          '만큼 내려와요.'
  const failed = c.state === 'Idle' && rows.some((row) => row.kind === 'error')
  useEffect(() => {
    if (won && round > step) save(round === 3 ? 4 : round)
  }, [won, step, save, round])
  const press = (key: string) => {
    c.input(key, true)
    c.input(key, false)
  }
  const control = (label: string, n: number, less: string, more: string, min: number, max: number) => (
    <div className="mathCounter">
      <span>{label}</span>
      <button aria-label={label + ' 줄이기'} disabled={n <= min} onClick={() => press(less)}>
        <Minus />
      </button>
      <output>{n}</output>
      <button aria-label={label + ' 늘리기'} disabled={n >= max} onClick={() => press(more)}>
        <Plus />
      </button>
    </div>
  )
  const feedback =
    grade === 1
      ? a + b !== x
        ? '상자 수부터 맞춰 보세요.'
        : 2 * a + 5 * b > y
          ? '무게를 줄여야 해요.'
          : '무게를 늘려야 해요.'
      : [
          [x, y],
          [u, v],
        ]
          .map(([i, j]) => {
            const h = grade === 2 ? a * i + b : b - (i - a) ** 2
            return (
              'x = ' +
              i +
              '에서 ' +
              (h === j ? '통과' : Math.abs(h - j) + '만큼 ' + (h < j ? '낮아요' : '높아요'))
            )
          })
          .join(' · ')
  return (
    <section className="mathExpedition" data-state={c.state}>
      <h2>
        {title}　<small>{round} / 3</small>
      </h2>
      <p>
        {grade === 1
          ? '상자 ' + x + '개를 실어 화물 무게를 정확히 ' + y + 'kg으로 맞추세요.'
          : (grade === 2 ? '직선 y = ax + b로 두 역' : '물줄기 y = q − (x − p)²으로 두 꽃') +
            ' (' +
            x +
            ', ' +
            y +
            '), (' +
            u +
            ', ' +
            v +
            ')을 모두 지나세요.' +
            (round > 1 ? ' 이번에는 출발 후 경로가 보여요.' : '')}
      </p>
      <div className="mathPlay">
        <GameScreen preview={preview} onEscape={back}>
          {failed ? (
            <button onClick={() => retry(attempt + 1)}>게임을 불러오지 못했어요. 다시 시도</button>
          ) : (
            '실험 준비 중…'
          )}
        </GameScreen>
        <div className="mathPanel">
          <fieldset disabled={!running || won}>
            {control(first, a, 'left', 'right', grade === 2 ? -3 : 0, grade === 2 ? 3 : grade === 1 ? 9 : 8)}
            {control(second, b, 'down', 'up', 0, 9)}
          </fieldset>
          <div className="mathInput">
            {won ? (
              <button className="primary" onClick={() => (round === 3 ? back() : press('n'))}>
                {round === 3 ? '목록으로' : '다음 판'}
                <ArrowRight />
              </button>
            ) : (
              <>
                <button className="primary" disabled={!running} onClick={() => press('space')}>
                  {launch}
                </button>
                <button disabled={!running} onClick={() => press('r')}>
                  <RotateCcw />
                  초기화
                </button>
              </>
            )}
          </div>
          <p role="status" className={won ? 'green' : 'warning'}>
            {won
              ? round === 3
                ? '세 판 모두 성공했어요!'
                : '두 조건을 모두 맞혔어요.'
              : miss
                ? feedback
                : ''}
          </p>
          {won && <p>{explanation}</p>}
          <details>
            <summary>전략 힌트</summary>
            <p>{hint}</p>
          </details>
        </div>
      </div>
      <p className="muted">화면 버튼 또는 게임 화면을 누른 뒤 ← → / ↓ ↑로 조절 · Space로 실행 · R로 초기화</p>
    </section>
  )
}
