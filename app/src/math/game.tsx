import { useEffect, useState } from 'react'
import { ArrowRight, Minus, Plus, RotateCcw } from 'lucide-react'
import { encode, file, project } from '../project/model.ts'
import { GameScreen, usePreview } from '../workspace/runtime.tsx'

import roundSource from './round.lua?raw'
import type { GameProps } from './lesson.ts'
type Settings = {
  source: string
  levels: number[][]
  guide: string[]
  bounds: [number, number, number, number]
  describe: (
    mission: number[],
    round: number,
    a: number,
    b: number,
  ) => {
    task: string
    explanation: string
    feedback: string
  }
}
export function Game({
  grade,
  title,
  step,
  save,
  back,
  source,
  levels,
  guide,
  bounds,
  describe,
}: GameProps & Settings) {
  const preview = usePreview(undefined, false)
  const [start] = useState(step < 3 ? step + 1 : 1)
  const [attempt, retry] = useState(0)
  const c = preview.controller
  const [first, second, launch, hint] = guide
  const limits = bounds.join(',')
  useEffect(() => {
    const config =
      'local minA,maxA,minB,maxB = ' +
      limits +
      '\n' +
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
        file('main.lua', encode(config + roundSource + '\n' + source)),
      ]),
    )
  }, [c, title, grade, start, levels, attempt, limits, source])
  const rows = preview.logs[0]?.rows ?? []
  const state = rows
    .findLast((r) => r.text.includes('MATH:'))
    ?.text.match(/MATH:([123]):(-?\d+):(\d+):(won|miss|edit)/)
  const round = Number(state?.[1] ?? start),
    a = Number(state?.[2] ?? 0),
    b = Number(state?.[3] ?? 0)
  const won = state?.[4] === 'won',
    miss = state?.[4] === 'miss'
  const { task, explanation, feedback } = describe(levels[round - 1], round, a, b)
  const running = c.state === 'Running'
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
      <span>
        {label} = <output>{n}</output>
      </span>
      <button aria-label={label + ' 줄이기'} disabled={n <= min} onClick={() => press(less)}>
        <Minus />
      </button>
      <button aria-label={label + ' 늘리기'} disabled={n >= max} onClick={() => press(more)}>
        <Plus />
      </button>
    </div>
  )
  return (
    <section className="mathExpedition" data-state={c.state}>
      <h2>
        {title}　<small>{round} / 3</small>
      </h2>
      <p>{task}</p>
      <div className="mathPlay">
        <GameScreen preview={preview} onEscape={back}>
          {failed ? (
            <button onClick={() => retry(attempt + 1)}>게임을 불러오지 못했어요. 다시 시도</button>
          ) : (
            '게임 준비 중…'
          )}
        </GameScreen>
        <div className="mathPanel">
          <fieldset disabled={!running || won}>
            {control(first, a, 'left', 'right', bounds[0], bounds[1])}
            {control(second, b, 'down', 'up', bounds[2], bounds[3])}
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
                : '두 조건을 모두 만족했어요.'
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
      <p className="muted">
        − / + 버튼으로 값을 바꾸세요. 키보드는 게임 화면을 클릭한 뒤 ← →로 첫째 값, ↓ ↑로 둘째 값을
        조절하세요. Space로 실행하고 R로 초기화해요.
      </p>
    </section>
  )
}
