import { useMemo, useState } from 'react'
import type { Music } from '../project/effects.ts'
import { instrumentNames, musicTracks } from '../project/music.ts'
import { compareTiming, scoreBars } from '../project/rhythm-check.ts'
import { stations } from '../project/music-scores.ts'

export function BeatCheck({
  doc,
  score,
  bar,
  jump,
  listen,
}: {
  doc: Music
  score?: string
  bar: number
  jump: (n: number) => void
  listen: (steps: number[]) => void
}) {
  const [voice, choose] = useState(0)
  const [manual, mark] = useState<Record<number, string>>({})
  const [mode, setMode] = useState(score !== undefined ? 'score' : 'manual')
  const tracks = musicTracks(doc)
  const actual = Math.min(voice, tracks.length - 1)
  const bars = useMemo(
    () =>
      mode === 'score'
        ? scoreBars(score ?? '')
        : mode === 'station'
          ? stations.flatMap((s) => s.bars)
          : Array.from({ length: doc.bars ?? 1 }, (_, i) => manual[i] ?? '1.1.1.1.'),
    [mode, score, manual, doc.bars],
  )
  const timing = useMemo(() => compareTiming(doc, bars ?? [], actual), [doc, bars, actual])
  const row = timing[bar]
  const off = timing.flatMap((r, i) => (r.off ? [i] : []))
  const next = off.filter((i) => i < (doc.bars ?? 1) && i !== bar)
  const change = next.find((i) => i > bar) ?? next[0]
  return (
    <details className="beatCheck">
      <summary>리듬 판정과 음표 비교 · {bar + 1}마디</summary>
      <div className="artRow">
        <label>
          판정 기준
          <select value={mode} onChange={(e) => setMode(e.target.value)}>
            {score !== undefined && <option value="score">프로젝트 score.lua</option>}
            <option value="station">정거장 기본 채보</option>
            <option value="manual">직접 찍기 · 이번 편집 중</option>
          </select>
        </label>
        <label>
          비교 트랙
          <select value={actual} onChange={(e) => choose(+e.target.value)}>
            {tracks.map((t, i) => (
              <option key={i} value={i}>
                {i + 1} · {instrumentNames[t.instrument]}
              </option>
            ))}
          </select>
        </label>
      </div>
      {!bars ? (
        <p className="warning">
          score.lua의 stops와 bars를 읽을 수 없어요. 계산으로 만든 채보는 직접 확인하세요.
        </p>
      ) : (
        <>
          <div className="beatCells">
            {row.steps.map(({ mark: m, note, off }, i) => (
              <button
                key={i}
                type="button"
                data-off={off}
                disabled={mode !== 'manual' || i % 2 === 1}
                aria-label={i + 1 + '칸 판정 ' + (m || '없음') + ' 음표 ' + (note ? '있음' : '없음')}
                onClick={() => {
                  const chars = [...bars[bar]]
                  chars[i / 2] = m ? '.' : '1'
                  mark({ ...manual, [bar]: chars.join('') })
                }}
              >
                <span>{m || '·'}</span>
                <b>{note ? '●' : '·'}</b>
              </button>
            ))}
          </div>
          <p>
            위는 판정 위치, 아래는 음표 시작이에요. 한 칸은 {+(15000 / doc.bpm).toFixed(1)}ms예요. 주황색은
            한쪽만 있는 위치예요. 의도한 엇박은 그대로 두세요.
          </p>
          <div className="artRow">
            <button onClick={() => listen(row.steps.flatMap((s, i) => (s.mark ? [i] : [])))}>
              판정음과 이 마디 듣기
            </button>
            <button disabled={change === undefined} onClick={() => jump(change)}>
              다른 지점으로 이동
            </button>
            <small>
              현재 {row.off}칸 차이 · 전체 {off.length}마디 차이
            </small>
          </div>
          {bars.length !== (doc.bars ?? 1) && (
            <p className="warning">
              채보 {bars.length}마디와 음악 {doc.bars ?? 1}마디의 길이가 달라요.
            </p>
          )}
        </>
      )}
    </details>
  )
}
