import { useState, useRef, useLayoutEffect } from 'react'
import type { Music } from '../project/effects.ts'
import { maxBars } from '../project/music.ts'
import {
  changeRange,
  labelRange,
  copyRange,
  canInsert,
  insertRange,
  type BarClip,
} from '../project/song-form.ts'

export type BarRange = { start: number; end: number }
type Props = {
  song: Music
  range: BarRange
  select: (range: BarRange) => void
  commit: (song: Music, range: BarRange) => void
  preview: () => void
}
export function SongForm({ song, range, select, commit, preview }: Props) {
  const { start, end } = range
  const count = song.bars ?? 1,
    size = end - start
  const [times, setTimes] = useState(1)
  const [amount, setAmount] = useState(8)
  const [target, moveTo] = useState(0)
  const [label, setLabel] = useState('')
  const [panel, setPanel] = useState('복사·이동')
  const currentName = song.sections?.find((s) => s.start === start && s.end === end)?.name ?? ''
  useLayoutEffect(() => setLabel(currentName), [start, end, currentName])
  const [clip, copy] = useState<BarClip>()
  const form = useRef<HTMLDetailsElement>(null)
  useLayoutEffect(() => {
    if (size > 1) form.current!.open = true
  }, [start, end])

  const room = maxBars - count
  const copies = Math.min(times, Math.floor(room / size))
  const add = Math.min(amount, room)
  const to = Math.min(target, count - size)
  const options = (n: number) =>
    Array.from({ length: n }, (_, i) => (
      <option key={i} value={i + 1}>
        {i + 1}
      </option>
    ))
  const setLoop = (from: number, to: number, intro = false) =>
    commit({ ...song, loopStartBeat: from * 4, loopEndBeat: to * 4, introOnce: intro || undefined }, range)
  const rename = (name: string) => commit(labelRange(song, range, name), range)
  const loopSeconds = (((song.loopEndBeat - song.loopStartBeat) * 60) / song.bpm).toFixed(1)
  const head = song.loopStartBeat
  return (
    <details className="songForm" ref={form}>
      <summary>
        구간 편집　{start + 1}
        {size > 1 ? '–' + end : ''}마디 · 복제, 이동, 인트로와 반복
      </summary>
      <div className="artRow">
        <label>
          시작 마디
          <select
            value={start + 1}
            onChange={(e) => {
              const n = +e.target.value
              select({ start: n - 1, end: Math.max(end, n) })
            }}
          >
            {options(count)}
          </select>
        </label>
        <label>
          끝 마디
          <select
            value={end}
            onChange={(e) => {
              const n = +e.target.value
              select({ start: Math.min(start, n - 1), end: n })
            }}
          >
            {options(count)}
          </select>
        </label>
        <button onClick={() => select({ start: 0, end: count })}>모든 마디 선택</button>
        <button onClick={preview}>구간 듣기</button>
      </div>
      <div className="artRow formModes" role="group" aria-label="구간 작업">
        {['복사·이동', '이름 붙이기', '인트로·반복'].map((mode) => (
          <button key={mode} aria-pressed={panel === mode} onClick={() => setPanel(mode)}>
            {mode}
          </button>
        ))}
        <small>전체 트랙 · {size}마디 선택</small>
      </div>
      {panel === '복사·이동' && (
        <>
          <div className="artRow">
            <button onClick={() => copy(copyRange(song, range))}>구간 복사</button>
            <button
              disabled={!clip || !canInsert(song, clip)}
              onClick={() =>
                clip && commit(insertRange(song, range, clip), { start: end, end: end + clip.size })
              }
            >
              뒤에 붙여넣기
            </button>
            {clip && (
              <small>
                {clip.size}마디 복사됨{!canInsert(song, clip) && ' · 남은 마디 수와 트랙 구성을 확인하세요.'}
              </small>
            )}
          </div>
          <div className="artRow">
            <label>
              복제 횟수
              <select disabled={!copies} value={copies} onChange={(e) => setTimes(+e.target.value)}>
                {options(Math.floor(room / size))}
              </select>
            </label>
            <button
              disabled={!copies}
              onClick={() =>
                commit(changeRange(song, range, { kind: 'duplicate', times: copies }), {
                  start: end,
                  end: end + size * copies,
                })
              }
            >
              구간 복제
            </button>
            <label>
              추가할 마디 수
              <select disabled={!room} value={add} onChange={(e) => setAmount(+e.target.value)}>
                {options(room)}
              </select>
            </label>
            <button
              disabled={!room}
              onClick={() =>
                commit(changeRange(song, range, { kind: 'blank', count: add }), {
                  start: end,
                  end: end + add,
                })
              }
            >
              빈 구간 추가
            </button>
          </div>

          <div className="artRow">
            <label>
              이동 후 첫 마디
              <select value={to + 1} onChange={(e) => moveTo(+e.target.value - 1)}>
                {options(count - size + 1)}
              </select>
            </label>
            <button
              disabled={to === start}
              onClick={() =>
                commit(changeRange(song, range, { kind: 'move', to }), { start: to, end: to + size })
              }
            >
              구간 이동
            </button>
            <button
              disabled={size >= count}
              onClick={() => {
                const index = Math.min(start, count - size - 1)
                commit(changeRange(song, range, { kind: 'remove' }), { start: index, end: index + 1 })
              }}
            >
              구간 삭제
            </button>
          </div>
          <p>
            추가·복제는 선택 뒤에 넣어요. 이동해도 반복 위치는 그대로예요. 현재 {count}/{maxBars}마디
          </p>
        </>
      )}
      {panel === '이름 붙이기' && (
        <>
          <div className="artRow">
            <label>
              구간 이름
              <input
                value={label}
                maxLength={32}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="예) 후렴"
              />
            </label>
            <button disabled={!label.trim()} onClick={() => rename(label)}>
              이름 적용
            </button>
            <button
              disabled={!song.sections?.some((s) => s.start < end && s.end > start)}
              onClick={() => rename('')}
            >
              이름 지우기
            </button>
          </div>
          <div className="artRow sectionNames">
            {['인트로', 'A파트', 'B파트', '후렴', '브리지', '엔딩'].map((n) => (
              <button
                key={n}
                onClick={() => {
                  setLabel(n)
                  rename(n)
                }}
              >
                {n}
              </button>
            ))}
          </div>
          <p>이름을 누르면 편곡표에 바로 표시돼요. 재생 순서는 ‘인트로·반복’에서 정해요.</p>
        </>
      )}
      {panel === '인트로·반복' && (
        <>
          <div className="artRow loopTools">
            <button onClick={() => setLoop(start, end)}>선택 구간 반복</button>
            <button disabled={!start} onClick={() => setLoop(start, end, true)}>
              앞부분 1회 후 선택 구간 반복
            </button>
            <button disabled={start !== 0 || end >= count} onClick={() => setLoop(end, count, true)}>
              선택 구간을 인트로로
            </button>
            <button onClick={() => setLoop(0, count)}>곡 처음부터 반복</button>
            {song.introOnce && (
              <button onClick={() => commit({ ...song, introOnce: undefined }, range)}>
                인트로 빼고 본편만 반복
              </button>
            )}
          </div>
          <p>
            상단 듣기와 게임 출력 · {song.introOnce ? '처음 ' + head + '박은 한 번 재생한 뒤 ' : ''}
            {head}–{song.loopEndBeat}박을 {loopSeconds}초마다 반복해요.
          </p>
          {song.introOnce && (
            <p>
              인트로와 반복 본편이 따로 저장돼요. 기존 게임은 ‘Lua로 사용’에서 인트로 전환 코드를 확인하세요.
            </p>
          )}
        </>
      )}
    </details>
  )
}
