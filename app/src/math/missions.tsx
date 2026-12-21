import { useState } from 'react'
import { display, type Lesson } from './lesson.ts'
import { board, type missions } from './boards.ts'
export function Mission({
  mission,
  mode,
  step,
  save,
  back,
}: {
  mission: ReturnType<typeof missions>[number]
  mode: number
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
        mode={mode}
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
  mode: number
  clear: () => void
  next: () => void
  last: boolean
}) {
  const [{ tiles, goal }] = useState(() => {
    const tiles = board(l)
    for (let i = tiles.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[tiles[i], tiles[j]] = [tiles[j], tiles[i]]
    }
    const k = Math.floor(Math.random() * 5)
    return { tiles, goal: tiles[k].v + (mode === 2 ? tiles[(k + 2) % 5].v : 0) }
  })
  const [chosen, setChosen] = useState<number[]>([])
  const [feedback, tell] = useState('')
  const [won, win] = useState(false)
  const handlers = [
    '결과가 작은 카드부터 순서대로 다섯 장을 눌러 다리를 놓으세요.',
    '결과가 ' + display(goal) + '인 카드를 골라 신호를 보내세요.',
    '결과의 합이 ' + display(goal) + '이 되도록 서로 다른 두 카드를 연결하세요.',
  ]
  function pick(i: number) {
    const ids = [...chosen, i]
    const n = tiles[i].v
    const ok =
      mode === 0
        ? n === Math.min(...tiles.filter((_, j) => !chosen.includes(j)).map((t) => t.v))
        : mode === 1
          ? n === goal
          : !chosen.length || tiles[chosen[0]].v + n === goal
    if (!ok) {
      tell(tiles[i].label + ' → ' + display(n) + '. ' + l.rule)
      if (mode === 2) setChosen([])
      return
    }
    tell('')
    setChosen(ids)
    if (ids.length === [5, 1, 2][mode]) {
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
