import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Challenge } from './foundation.ts'
import type { Drill } from './drills.ts'
import { verify, type Verdict } from './verify.ts'

export function Notebook({
  item,
  initial,
  text,
  save,
  next,
  intro,
}: {
  item: Drill | Challenge
  initial?: string
  text?: string
  save?: (value: string) => void
  next?: () => void
  intro?: ReactNode
}) {
  const [draft, setDraft] = useState(initial ?? item.starter)
  const [result, setResult] = useState<Verdict>()
  const [busy, setBusy] = useState(false)
  const cancel = useRef<(() => void) | undefined>(undefined)
  const source = text ?? draft
  const drill = 'code' in item
  useEffect(() => () => cancel.current?.(), [])
  function change(value: string) {
    cancel.current?.()
    setBusy(false)
    setResult(undefined)
    if (save) save(value)
    else setDraft(value)
  }
  function run() {
    setBusy(true)
    setResult(undefined)
    cancel.current = verify(source, item.test, undefined, (v) => {
      setResult(v)
      setBusy(false)
    })
  }
  return (
    <div className="notebook">
      <h3>{drill ? 'Lua 연습장' : '예시 없이 직접 풀기'}</h3>
      {intro ?? <p>{item.task}</p>}
      <textarea
        aria-label={drill ? 'Lua 연습 코드' : '도전 코드'}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        maxLength={8192}
        rows={Math.min(14, Math.max(4, source.split('\n').length + 1))}
        value={source}
        onChange={(e) => change(e.target.value)}
      />
      <small>
        {save ? '연습 내용은 프로젝트에 따로 저장해요.' : '이 연습은 임시로 실행해요.'} 게임 코드는 바뀌지
        않아요.
      </small>
      {drill && (
        <details className="courseHint">
          <summary>힌트와 예시 코드 보기</summary>
          <p>{item.hint}</p>
          <pre>{item.code}</pre>
          {source === item.starter && (
            <button className="courseBack insertExample" onClick={() => change(item.code)}>
              코드에 넣기
            </button>
          )}
        </details>
      )}
      <div className="courseCheck">
        {drill && !intro && <p>{item.check}</p>}
        <div role="status" className={result?.ok ? 'passed' : result ? 'warning' : 'muted'}>
          {result?.output && <pre>{result.output}</pre>}
          {busy ? '별도 실행기에서 검사하고 있어요…' : result?.message}
        </div>
        {result?.ok && next ? (
          <button className="primary" onClick={next}>
            확인했어요 · 다음 단계
          </button>
        ) : (
          <button className={drill ? 'primary' : 'courseBack'} disabled={busy} onClick={run}>
            {drill ? '연습장 검사' : '도전 검사'}
          </button>
        )}
        {source !== item.starter && (
          <button className="courseBack" onClick={() => change(item.starter)}>
            시작 코드로 되돌리기
          </button>
        )}
      </div>
    </div>
  )
}

export function GameLoop() {
  const [frame, setFrame] = useState(0)
  return (
    <div className="loopDemo">
      <strong>한 프레임씩 따라가기</strong>
      <ol>
        <li>love.load() · 처음 한 번 준비</li>
        <li>입력 확인 · {frame === 0 ? '대기' : '출발'}</li>
        <li>love.update(dt) · 위치 {80 + 10 * frame}</li>
        <li>love.draw() · 우주선 그리기</li>
      </ol>
      <div className="loopSky">
        <span style={{ left: 10 + frame * 8 + '%' }}>🚀</span>
      </div>
      <div className="traceValues">
        <button onClick={() => setFrame(frame + 1)} disabled={frame >= 10}>
          {frame === 0 ? '누르고 출발' : '다음 프레임'}
        </button>
        <button onClick={() => setFrame(0)}>처음으로</button>
      </div>
      <small>매번 10픽셀씩 이동해요. 다음 프레임은 입력 확인부터 시작해요.</small>
    </div>
  )
}
