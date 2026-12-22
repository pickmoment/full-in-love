import { useState } from 'react'
import { display, type Lesson } from './lesson.ts'
import { board, type Mode, type missions } from './boards.ts'
export function Mission({
  mission,
  step,
  save,
  back,
}: {
  mission: ReturnType<typeof missions>[number]
  step: number
  save: (step: number) => void
  back: () => void
}) {
  const [round, setRound] = useState(step === 4 ? 0 : step)
  const l = mission.levels[round]
  return (
    <div className="mathPanel mathQuestion">
      <div className="mathLabel">
        {mission.name} · {round + 1} / 3
      </div>
      <h3>{l.title}</h3>
      <Puzzle
        key={round}
        l={l}
        mode={mission.mode}
        last={round === 2}
        clear={() => save(Math.max(step, round === 2 ? 4 : round + 1))}
        next={() => (round === 2 ? back() : setRound(round + 1))}
      />
    </div>
  )
}
function Puzzle({
  l,
  mode,
  clear,
  next,
  last,
}: {
  l: Lesson
  mode: Mode
  clear: () => void
  next: () => void
  last: boolean
}) {
  const [{ tiles, goal, sorted, low, high }] = useState(() => {
    const tiles = board(l)
    const sorted = tiles.map((t) => t.v)
    const start = Math.random() < 0.5 ? 0 : 1
    for (let i = tiles.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[tiles[i], tiles[j]] = [tiles[j], tiles[i]]
    }
    const k = Math.floor(Math.random() * 5)
    const a = tiles[k].v,
      b = tiles[(k + 2) % 5].v
    const goal = mode === 'sum' ? a + b : mode === 'gap' ? Math.abs(a - b) : a
    return { tiles, goal, sorted, low: sorted[start], high: sorted[start + 3] }
  })
  const [chosen, setChosen] = useState<number[]>([])
  const [feedback, tell] = useState('')
  const [won, win] = useState(false)
  const handlers = {
    order: '결과가 작은 카드부터 순서대로 다섯 장을 고르세요.',
    target: '결과가 ' + display(goal) + '인 카드를 고르세요.',
    sum: '결과의 합이 ' + display(goal) + '이 되도록 서로 다른 두 카드를 연결하세요.',
    gap: '두 결과의 차가 ' + display(goal) + '인 카드 한 쌍을 찾으세요. 큰 값에서 작은 값을 빼요.',
    interval: low + '보다 크고 ' + high + '보다 작은 결과를 만드는 두 장을 모두 고르세요.',
    median: '다섯 결과를 크기순으로 놓았을 때 가운데 오는 카드를 찾으세요.',
  }
  const pair = mode === 'sum' || mode === 'gap'
  function pick(i: number) {
    const ids = [...chosen, i]
    const n = tiles[i].v
    const first = tiles[chosen[0]]?.v
    const combined = mode === 'gap' ? Math.abs(first - n) : first + n
    const ok = {
      order: n === sorted[chosen.length],
      target: n === goal,
      median: n === sorted[2],
      interval: n > low && n < high,
      sum: !chosen.length || combined === goal,
      gap: !chosen.length || combined === goal,
    }
    if (!ok[mode]) {
      const note = pair
        ? (mode === 'gap' ? Math.max(first, n) + ' − ' + Math.min(first, n) : first + ' + (' + n + ')') +
          ' = ' +
          combined +
          '.'
        : tiles[i].label + ' → ' + display(n) + '.'
      tell(note + ' ' + l.rule)
      if (pair) setChosen([])
      return
    }
    tell('')
    setChosen(ids)
    if (ids.length === (mode === 'order' ? 5 : pair || mode === 'interval' ? 2 : 1)) {
      win(true)
      clear()
    }
  }
  return (
    <>
      <p>{l.question}</p>
      <p className="mathLabel">{handlers[mode]}</p>
      <div className="mathTiles">
        {tiles.map((tile, i) => (
          <button
            key={i}
            disabled={won || chosen.includes(i)}
            data-picked={chosen.includes(i)}
            onClick={() => pick(i)}
          >
            {tile.label}
            <strong>{won || chosen.includes(i) ? display(tile.v) : '?'}</strong>
          </button>
        ))}
      </div>
      <p role="status" className={won ? 'green' : 'warning'}>
        {won ? '성공! ' + l.rule : feedback}
      </p>
      {won ? (
        <button className="primary" onClick={next}>
          {last ? '목록으로' : '다음 판'}
        </button>
      ) : (
        <button
          onClick={() => {
            setChosen([])
            tell('')
          }}
        >
          선택 초기화
        </button>
      )}
    </>
  )
}
