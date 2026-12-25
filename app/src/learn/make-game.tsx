import { createContext, useContext, useState } from 'react'
import { Gamepad2 } from 'lucide-react'
import { gameSettings, normalized, type GameKind, type Design } from './settings.ts'
import './make-game.css'

export const GameWorkshop = createContext<((design: Design) => Promise<void>) | null>(null)

export function MakeGame({ kind, first, second }: { kind: GameKind; first?: number; second?: number }) {
  const open = useContext(GameWorkshop)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [edited, edit] = useState<Design>()
  const current = edited ?? normalized(kind, first, second)
  const { title, controls, describe } = gameSettings[kind]
  if (!open) return null
  return (
    <details className="makeGame">
      <summary>
        <Gamepad2 size={17} /> 내 게임 만들기 · {title}
      </summary>
      <p>두 값을 정해 나만의 게임을 만드세요. 수업 진도는 유지되고 새 프로젝트에서 실행할 수 있어요.</p>
      {controls.map(([name, min, max], i) => {
        const key = i ? 'second' : 'first'
        return (
          <label key={name}>
            {name}
            <input
              type="range"
              min={min}
              max={max}
              aria-label={name}
              value={current[key]}
              onChange={(e) => edit({ ...current, [key]: +e.target.value })}
            />
            <output>{current[key]}</output>
          </label>
        )
      })}
      <p>{describe(current.first, current.second)}</p>
      <button type="button" onClick={() => edit(undefined)} disabled={!edited}>
        처음 값
      </button>{' '}
      <button
        type="button"
        className="primary"
        disabled={busy}
        onClick={async () => {
          setBusy(true)
          setError('')
          try {
            await open(current)
          } catch (e) {
            setError(String(e))
            setBusy(false)
          }
        }}
      >
        {busy ? '준비 중…' : '새 프로젝트에서 열기'}
      </button>
      {error && <p role="alert">{error}</p>}
    </details>
  )
}
