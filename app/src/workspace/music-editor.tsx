import { BeatCheck } from './beat-check.tsx'
import { SongForm, type BarRange } from './song-form.tsx'
import { memo, type CSSProperties, useLayoutEffect, useEffect, useMemo, useRef, useState } from 'react'
import { Volume2, VolumeX, Play } from 'lucide-react'
import { type Music, type Note } from '../project/effects.ts'
import {
  arrange,
  hasAudibleNotes,
  inBar,
  barNotes,
  beatsIn,
  editBar,
  instrumentNames,
  instrumentGroups,
  isBass,
  isKit,
  maxBars,
  maxTracks,
  musicTracks,
  oneNote,
  replaceBar,
  trackOn,
  type Instrument,
  type MusicTrack,
} from '../project/music.ts'
import {
  arrangedPresets,
  chordNames,
  chordPitches,
  suggestChord,
  drumPatterns,
  pattern,
  patterns,
  percussion,
} from '../project/music-patterns.ts'
import { MusicGrid, type MusicGridView } from './music-grid.tsx'
import type { EffectAudio } from './effect-audio.ts'
import { NumberField } from './number.tsx'
import { guide, audition } from './instrument-guide.ts'
import './music-editor.css'

const trackColors = [
  '#f49fbb',
  '#9aa8ff',
  '#74d6b4',
  '#f5c47a',
  '#bca3ef',
  '#79cce3',
  '#efac83',
  '#c5d887',
  '#98aef5',
  '#e398d1',
  '#71ded9',
  '#efcf95',
  '#a2ddaa',
  '#cfa4ff',
  '#71baf5',
  '#ee958e',
]
const voiceStyle = (i: number) => ({ '--voice': trackColors[i % trackColors.length] }) as CSSProperties
export type MusicPreview = { clicks?: number[]; label: string; track?: number; bar?: number }
type PlaySong = (song: Music, scope?: MusicPreview) => void
const stages = [
  ['드럼', '킥으로 1·3박을 짚고 스네어로 2·4박에 답해요. 사이에 짧은 하이햇을 넣으면 발걸음처럼 들려요.'],
  ['+ 베이스', '낮은 음을 킥에 맞춰요. 첫 음을 도 → 솔 → 라 → 파로 바꾸면 마디마다 중심이 달라져요.'],
  [
    '+ 화음',
    '세 음을 길게 쌓아 빈 곳을 채워요. C → G → Am → F 중에서 세 번째 Am이 들릴 때 분위기를 비교해 보세요.',
  ],
  [
    '+ 멜로디',
    '첼레스타로 짧은 가락을 얹어요. 가락을 높였다가 마지막에 음을 낮추면 첫 마디로 자연스럽게 돌아가요.',
  ],
]
function lessonPart(song: Music, stage: number) {
  return arrange(song, musicTracks(song).slice(Math.max(0, 3 - stage), Math.max(4, stage + 1)))
}

export function MusicIntro({ doc, play }: { doc: Music; play: (song: Music) => void }) {
  const tracks = musicTracks(doc)
  const first = doc.introOnce ? Math.floor(doc.loopStartBeat / 4) * 4 : 0
  return (
    <div className="soundIntro">
      <strong>
        {doc.bpm} BPM · {doc.bars ?? 1}마디 · {tracks.length}트랙 ·{' '}
        {(((doc.loopEndBeat - doc.loopStartBeat) * 60) / doc.bpm).toFixed(1)}초
      </strong>
      <br />
      {tracks.map((t) => instrumentNames[t.instrument]).join(' + ')}
      {tracks.length >= 4 && isKit(tracks[3].instrument) && (
        <>
          <p>
            {doc.introOnce
              ? '인트로 ' + ((doc.loopStartBeat * 60) / doc.bpm).toFixed(1) + '초 후 본편을 반복해요. 본편 '
              : ''}
            첫 마디에 악기를 하나씩 더해 보세요.
          </p>
          <div className="artRow">
            {[...stages, ...tracks.slice(4).map((t) => ['+ ' + instrumentNames[t.instrument]])].map(
              ([title], i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() =>
                    play({
                      ...lessonPart(doc, i),
                      introOnce: undefined,
                      loopStartBeat: first,
                      loopEndBeat: first + 4,
                    })
                  }
                >
                  {title}
                </button>
              ),
            )}
          </div>
        </>
      )}
      {!tracks.some((t) => t.notes.length > 0) && (
        <p>빈 악보예요. 만든 뒤 패턴으로 한 마디를 채우거나 직접 음표를 찍어 보세요.</p>
      )}
    </div>
  )
}

function MusicLesson({ doc, play, replace }: { doc: Music; play: PlaySong; replace: (song: Music) => void }) {
  const [step, setStep] = useState(0)
  const example = {
    kind: 'music' as const,
    path: doc.path,
    loopStartBeat: 0,
    ...arrangedPresets[0].settings,
    id: doc.id,
    sampleRateHz: doc.sampleRateHz,
  }
  return (
    <details className="soundLesson">
      <summary>처음이라면 · 드럼부터 멜로디까지 네 단계로 들어보기</summary>
      <p>예제 ‘달빛 정원’은 4박씩 4마디예요. BPM은 1분에 흐르는 박자 수예요. 숫자가 클수록 곡이 빨라져요.</p>
      <div className="artRow">
        {stages.map(([title], i) => (
          <button
            key={title}
            aria-pressed={step === i}
            onClick={() => {
              setStep(i)
              play(lessonPart(example, i))
            }}
          >
            <Play />
            {i + 1}. {title}
          </button>
        ))}
      </div>
      <p>{stages[step][1]}</p>
      <div className="artRow">
        <button onClick={() => replace(lessonPart(example, step))}>이 단계로 곡 교체</button>
        <small>듣기는 내 곡을 바꾸지 않아요. 교체는 실행 취소할 수 있어요.</small>
      </div>
    </details>
  )
}

const Clip = memo(function Clip({ notes }: { notes: Note[] }) {
  const pitches = notes.map((n) => n.midiNote)
  const low = Math.min(...pitches),
    high = Math.max(...pitches)
  return (
    <svg aria-hidden="true" viewBox="0 0 128 28" preserveAspectRatio="none">
      {[32, 64, 96].map((x) => (
        <path key={x} d={'M' + x + ' 0v28'} stroke="currentColor" opacity=".18" />
      ))}
      {notes.map((n) => (
        <rect
          key={n.startBeat + '-' + n.midiNote}
          x={n.startBeat * 32 + 1}
          y={high === low ? 12 : 2 + (20 * (high - n.midiNote)) / (high - low)}
          width={n.lengthBeats * 32 - 2}
          height="4"
          rx="1.5"
        />
      ))}
    </svg>
  )
})

function InstrumentPicker({
  label,
  value,
  locked = false,
  onChange,
}: {
  label: string
  value: Instrument
  locked?: boolean
  onChange: (value: Instrument) => void
}) {
  return (
    <label>
      {label}
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value as Instrument)}>
        {Object.entries(instrumentGroups).map(([group, ids]) => (
          <optgroup key={group} label={group}>
            {ids.map((id) => (
              <option key={id} value={id} disabled={locked && isKit(id) !== isKit(value)}>
                {instrumentNames[id]}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </label>
  )
}

function FillBar({
  chord,
  setChord,
  track,
  fill,
  play,
}: {
  chord: string
  setChord: (name: string) => void
  track: MusicTrack
  fill: (notes: Note[]) => void
  play: (notes: Note[]) => void
}) {
  const [style, setStyle] = useState<keyof typeof patterns>(
    isBass(track.instrument)
      ? 'bass'
      : ['pad', 'strings', 'choir'].includes(track.instrument)
        ? 'chord'
        : 'tune',
  )
  const [beat, setBeat] = useState<keyof typeof drumPatterns>('walk')
  const kit = isKit(track.instrument)
  const generate = () => (kit ? percussion(beat) : pattern(style, chord))
  return (
    <div className="artRow musicFill">
      {kit ? (
        <label>
          드럼 패턴
          <select
            aria-label="드럼 패턴"
            value={beat}
            onChange={(e) => setBeat(e.target.value as typeof beat)}
          >
            {Object.entries(drumPatterns).map(([key, p]) => (
              <option key={key} value={key}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <>
          <label>
            코드
            <select aria-label="코드" value={chord} onChange={(e) => setChord(e.target.value)}>
              {chordNames.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label>
            연주 패턴
            <select
              aria-label="연주 패턴"
              value={style}
              onChange={(e) => setStyle(e.target.value as typeof style)}
            >
              {Object.entries(patterns).map(([key, name]) => (
                <option key={key} value={key}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        </>
      )}
      <button onClick={() => play(generate())}>패턴 듣기</button>
      <button onClick={() => fill(generate())}>이 칸에 패턴 적용</button>
      <small>
        {kit ? (
          '한 박을 네 칸으로 쪼개서 리듬을 바꿔 보세요.'
        ) : (
          <>
            민트색 건반은 {chord} 코드의{' '}
            {chordPitches(chord)
              .map((p) => ['도', '도♯', '레', '레♯', '미', '파', '파♯', '솔', '솔♯', '라', '시♭', '시'][p])
              .join('·')}
            예요. 이 음들로 가락을 만들어 보세요.
          </>
        )}
      </small>
    </div>
  )
}

// Only update the two playheads. The keyboard, selected cell and drag stay mounted.
function usePlayhead(playing: Music | undefined, player: EffectAudio, bar: number) {
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = root.current!
    if (!playing) return
    let frame = 0,
      last = -1
    function tick() {
      if (!playing) return
      const start = playing.introOnce ? 0 : playing.loopStartBeat
      const step = Math.floor((start + player.progress() * (playing.loopEndBeat - start)) * 4)
      if (step !== last) {
        el.style.setProperty('--song-head', String((step * 100) / (beatsIn(playing) * 4)) + '%')
        el.style.setProperty(
          '--step-head',
          Math.floor(step / 16) === bar ? String(((step % 16) * 100) / 16) + '%' : '-100%',
        )
        last = step
      }
      frame = requestAnimationFrame(tick)
    }
    tick()
    return () => {
      cancelAnimationFrame(frame)
      el.style.removeProperty('--song-head')
      el.style.removeProperty('--step-head')
    }
  }, [playing, player, bar])
  return root
}

export function MusicEditor({
  score,
  doc,
  apply,
  gesture,
  view,
  play,
  playing,
  scope,
  player,
}: {
  score?: string
  doc: Music
  apply: (song: Music) => void
  gesture: { current: (() => void) | undefined }
  view: MusicGridView
  play: PlaySong
  playing?: Music
  scope?: MusicPreview
  player: EffectAudio
}) {
  const tracks = useMemo(() => musicTracks(doc), [doc])
  const bars = doc.bars ?? 1
  const [selection, setSelection] = useState({ row: view.track ?? 0, col: view.bar ?? 0 })
  const row = Math.min(selection.row, tracks.length - 1),
    bar = Math.min(selection.col, bars - 1)
  const track = tracks[row]
  const [selectionRange, setRange] = useState<BarRange>()
  const range =
    selectionRange && selectionRange.end <= bars && bar >= selectionRange.start && bar < selectionRange.end
      ? selectionRange
      : { start: bar, end: bar + 1 }
  const [zoom, setZoom] = useState(view.zoom ?? 68)
  const clips = useMemo(
    () =>
      tracks.map((t) => {
        const cells = Array.from({ length: bars }, () => [] as Note[])
        for (const n of t.notes) cells[Math.floor(n.startBeat / 4)].push({ ...n, startBeat: n.startBeat % 4 })
        return cells
      }),
    [tracks, bars],
  )
  const suggestions = useMemo(
    () =>
      Array.from({ length: bars }, (_, i) =>
        suggestChord(
          tracks.map((t, k) => ({ ...t, notes: clips[k][i] })),
          0,
        ),
      ),
    [bars, tracks, clips],
  )
  const [choice, choose] = useState<{ bar: number; chord: string }>()
  const chord = choice?.bar === bar ? choice.chord : (suggestions[bar] ?? 'C')
  const [adding, setAdding] = useState<Instrument>('piano')
  const [clipboard, setClipboard] = useState<{ kit: boolean; notes: Note[] }>()
  const [gridVersion, resetGrid] = useState(0)
  const root = usePlayhead(playing, player, bar)
  const selectionBar = useRef<HTMLDivElement>(null)
  const map = useRef<HTMLDivElement>(null)
  // Keep the chosen column beside the frozen track labels, even when switching from the score.
  useLayoutEffect(() => {
    const scroller = map.current!
    const reveal = () => {
      const cell = scroller.querySelector<HTMLElement>('.songClip[aria-pressed="true"]')!
      const left = scroller.querySelector('.trackName')!.getBoundingClientRect().right + 4
      const right = scroller.getBoundingClientRect().right - 10
      const rect = cell.getBoundingClientRect()
      const headers = scroller.querySelector('.barHead')!.getBoundingClientRect().bottom
      if (rect.top < headers) scroller.scrollTop += rect.top - headers
      if (rect.bottom > scroller.getBoundingClientRect().bottom)
        scroller.scrollTop += rect.bottom - scroller.getBoundingClientRect().bottom
      if (rect.left < left) scroller.scrollLeft -= left - rect.left
      else if (rect.right > right) scroller.scrollLeft += rect.right - right
    }
    reveal()
    const observer = new ResizeObserver(reveal)
    observer.observe(scroller)
    return () => observer.disconnect()
  }, [bar, row, bars, zoom])
  useLayoutEffect(() => {
    const dock = selectionBar.current!
    const studio = root.current!
    const resize = () => studio.style.setProperty('--selection-height', dock.offsetHeight + 'px')
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(dock)
    return () => observer.disconnect()
  }, [root])
  function jump(selector: string) {
    const target = root.current?.querySelector<HTMLElement>(selector)
    target?.scrollIntoView({ block: 'start' })
    target?.focus({ preventScroll: true })
  }
  const local = useMemo(() => ({ ...arrange(doc, [track]), notes: barNotes(track, bar) }), [doc, track, bar])
  const kit = isKit(track.instrument)
  const slice = { ...doc, introOnce: undefined, loopStartBeat: 4 * bar, loopEndBeat: 4 * (bar + 1) }
  const muted = !hasAudibleNotes(doc)
  const pending = useRef<{ midi: number; velocity?: number } | undefined>(undefined)
  useEffect(() => {
    if (pending.current !== undefined) {
      play(oneNote(doc, track.instrument, pending.current.midi, pending.current.velocity))
      pending.current = undefined
    }
  }, [doc, track, play])
  function select(index: number, col: number) {
    if (gesture.current) return
    if (
      (scope?.bar !== undefined && scope.bar !== col) ||
      (scope?.track !== undefined && scope.track !== index)
    )
      player.stop()
    if (col !== bar) setRange(undefined)
    if (col !== bar) choose(undefined)
    view.bar = col
    view.track = index
    view.octave = undefined
    view.cell = undefined
    setSelection({ row: index, col })
  }
  function selectRange(next: BarRange) {
    if (gesture.current) return
    select(row, next.start)
    setRange(next)
  }
  function pick(i: number, col: number, extend: boolean) {
    if (!extend) {
      select(i, col)
      setRange(undefined)
      return
    }
    select(i, bar)
    setRange({ start: Math.min(bar, col), end: Math.max(bar, col) + 1 })
  }
  function update(next: MusicTrack) {
    apply(
      arrange(
        doc,
        tracks.map((t, i) => (i === row ? next : t)),
      ),
    )
  }
  function fill(notes: Note[], reset = true) {
    update(replaceBar(track, bar, notes))
    if (reset) {
      select(row, bar)
      resetGrid((v) => v + 1)
    }
  }
  function append(t: MusicTrack) {
    apply(arrange(doc, [...tracks, t]))
    select(tracks.length, bar)
  }
  function changeBars(action: Parameters<typeof editBar>[2]) {
    setRange(undefined)
    apply(editBar(doc, bar, action))
    select(row, action === 'remove' ? Math.min(bar, bars - 2) : bar + 1)
  }
  return (
    <div className="musicStudio" ref={root} style={voiceStyle(row)}>
      <MusicLesson
        doc={doc}
        play={play}
        replace={(song) => {
          apply(song)
          select(0, 0)
          resetGrid((v) => v + 1)
        }}
      />
      <div className="artRow arrangementHeading">
        <strong>
          편곡표 · {tracks.length}트랙 × {bars}마디
        </strong>
        <span>
          {tracks.reduce((sum, t) => sum + t.notes.length, 0)}음 · {doc.introOnce && '인트로 1회 + '}
          {(((doc.loopEndBeat - doc.loopStartBeat) * 60) / doc.bpm).toFixed(2)}초 반복
        </span>
        <div className="zoomTools">
          <button
            aria-label="편곡표 축소"
            disabled={zoom <= 40}
            onClick={() => setZoom((view.zoom = Math.max(40, zoom - 24)))}
          >
            −
          </button>
          <span>확대 {Math.round((zoom / 68) * 100)}%</span>
          <button
            aria-label="편곡표 확대"
            disabled={zoom >= 164}
            onClick={() => setZoom((view.zoom = Math.min(164, zoom + 24)))}
          >
            ＋
          </button>
        </div>
      </div>
      <SongForm
        song={doc}
        range={range}
        select={selectRange}
        commit={(song, next) => {
          apply(song)
          selectRange(next)
          choose(undefined)
          resetGrid((v) => v + 1)
        }}
        preview={() =>
          play(
            { ...doc, introOnce: undefined, loopStartBeat: range.start * 4, loopEndBeat: range.end * 4 },
            { label: range.start + 1 + '–' + range.end + '마디 재생 중' },
          )
        }
      />
      {muted && <p className="warning">반복 구간이 무음이에요. 음표와 트랙의 음량·음소거를 확인하세요.</p>}
      <p className="mapHelp">
        악기와 마디가 만나는 칸을 누르면 아래 악보가 바뀌어요. Shift를 누르고 다른 마디를 누르면 구간을
        선택해요.
      </p>
      <div className="songScroll" ref={map}>
        <div
          className="songMap"
          style={{ minWidth: 155 + bars * zoom, width: zoom > 68 ? (100 * zoom) / 68 + '%' : undefined }}
        >
          {doc.sections && (
            <div className="formLine">
              <small>구간 선택 →</small>
              <div style={{ gridTemplateColumns: 'repeat(' + bars + ', minmax(0,1fr))' }}>
                {doc.sections.map((s) => (
                  <button
                    key={s.start}
                    title={s.name + ' · ' + (s.start + 1) + '–' + s.end + '마디'}
                    style={{ gridColumn: s.start + 1 + ' / ' + (s.end + 1) }}
                    onClick={() => selectRange(s)}
                    aria-pressed={range.start === s.start && range.end === s.end}
                  >
                    {s.name}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="songLine barHead">
            <small>트랙 ↓ 　마디 →</small>
            <div className="songBars">
              {Array.from({ length: bars }, (_, b) => (
                <button
                  key={b}
                  aria-pressed={b === bar}
                  data-in-range={b >= range.start && b < range.end}
                  onClick={(e) => pick(row, b, e.shiftKey)}
                >
                  {b + 1}마디{' '}
                  {zoom >= 64 && suggestions[b] && <span title="어울리는 코드">{suggestions[b]}</span>}
                </button>
              ))}
            </div>
          </div>
          {tracks.map((t, i) => (
            <div
              className="songLine"
              style={voiceStyle(i)}
              key={i}
              data-muted={!trackOn(t)}
              data-selected={row === i}
            >
              <div className="trackName">
                <button
                  title={t.muted ? '음소거 해제' : '음소거'}
                  aria-label={i + 1 + '번 트랙 음소거'}
                  aria-pressed={!!t.muted}
                  onClick={() =>
                    apply(
                      arrange(
                        doc,
                        tracks.map((v, k) => (k === i ? { ...t, muted: !t.muted } : v)),
                      ),
                    )
                  }
                >
                  {t.muted ? <VolumeX /> : <Volume2 />}
                </button>
                <button aria-pressed={row === i} onClick={() => select(i, bar)}>
                  {i + 1} · {instrumentNames[t.instrument]}
                </button>
              </div>
              <div className="songBars">
                {Array.from({ length: bars }, (_, b) => {
                  const notes = clips[i][b]
                  return (
                    <button
                      key={b}
                      className="songClip"
                      title={
                        instrumentNames[t.instrument] + ' · ' + (b + 1) + '마디 · ' + notes.length + '음'
                      }
                      aria-label={i + 1 + '번 트랙 ' + (b + 1) + '마디'}
                      aria-pressed={row === i && b === bar}
                      data-column={b >= range.start && b < range.end}
                      data-outside={
                        b * 4 >= doc.loopEndBeat || (!doc.introOnce && (b + 1) * 4 <= doc.loopStartBeat)
                      }
                      data-intro={doc.introOnce && (b + 1) * 4 <= doc.loopStartBeat}
                      onClick={(e) => pick(i, b, e.shiftKey)}
                    >
                      {notes.length ? <Clip notes={notes} /> : <span className="emptyClip">＋</span>}
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
      <div ref={selectionBar} className="artRow selectionDock" role="group" aria-label="현재 편집 위치">
        <strong>편집 중</strong>
        <select aria-label="편집 트랙" value={row} onChange={(e) => select(Number(e.target.value), bar)}>
          {tracks.map((t, i) => (
            <option key={i} value={i}>
              {i + 1}번 트랙 · {instrumentNames[t.instrument]}
            </option>
          ))}
        </select>
        <select aria-label="편집 마디" value={bar} onChange={(e) => select(row, Number(e.target.value))}>
          {Array.from({ length: bars }, (_, b) => (
            <option key={b} value={b}>
              {b + 1}마디
            </option>
          ))}
        </select>
        <span className="selectedClip" aria-hidden="true">
          <Clip notes={local.notes} />
        </span>
        <span className="selectionCount" aria-live="polite" aria-atomic="true">
          <span className="selectionContext">
            {row + 1}번 트랙 {instrumentNames[track.instrument]} {bar + 1}마디{' '}
          </span>
          {local.notes.length ? local.notes.length + '음' : '빈 칸'}
        </span>
        <button
          disabled={!local.notes.length || track.gainPercent === 0}
          onClick={() =>
            play(
              arrange(slice, [{ ...track, muted: false, notes: track.notes.filter((n) => inBar(n, bar)) }]),
              { track: row, bar, label: row + 1 + '번 트랙 · ' + (bar + 1) + '마디만 재생 중' },
            )
          }
        >
          <Play />이 칸만 듣기
        </button>
      </div>
      <div className="artRow scopeLinks">
        <button onClick={() => jump('.musicScroll')}>
          악보 열기 <small>이 칸</small> ↓
        </button>
        <button onClick={() => jump('.trackScope')}>
          트랙 설정 <small>모든 마디</small> ↓
        </button>
        <button onClick={() => jump('.barScope')}>
          마디 설정 <small>모든 트랙</small> ↓
        </button>
      </div>
      <div className="artRow cellActions">
        <strong>이 칸의 음표</strong>
        <button disabled={!local.notes.length} onClick={() => setClipboard({ kit, notes: local.notes })}>
          음표 복사
        </button>
        <button
          disabled={!clipboard || clipboard.kit !== kit}
          onClick={() => clipboard && fill(clipboard.notes)}
        >
          붙여넣기
        </button>
        <button
          disabled={!local.notes.length}
          onClick={() =>
            fill(
              local.notes.map((n) => ({ ...n, startBeat: 4 - n.startBeat - n.lengthBeats })),
              false,
            )
          }
        >
          음표 순서 뒤집기
        </button>
        <button disabled={!local.notes.length} onClick={() => fill([])}>
          칸 비우기
        </button>
      </div>
      <FillBar
        chord={chord}
        setChord={(chord) => choose({ chord, bar })}
        key={track.instrument}
        track={track}
        fill={fill}
        play={(notes) =>
          play({
            ...arrange(doc, [{ instrument: track.instrument, notes }]),
            sections: undefined,
            introOnce: undefined,
            bars: 1,
            loopStartBeat: 0,
            loopEndBeat: 4,
          })
        }
      />
      <MusicGrid
        highlight={kit ? [] : chordPitches(chord)}
        key={[row, bar, track.instrument, gridVersion].join('-')}
        doc={local}
        gesture={gesture}
        view={view}
        bar={bar}
        audition={(midi, after, velocity) => {
          if (after) pending.current = { midi, velocity }
          else play(oneNote(doc, track.instrument, midi, velocity))
        }}
        commit={(next) => {
          if (next.notes !== local.notes) fill(next.notes, false)
          else
            apply({
              ...doc,
              introOnce: next.loopStartBeat ? doc.introOnce : undefined,
              loopStartBeat: next.loopStartBeat,
              loopEndBeat: next.loopEndBeat,
            })
        }}
      />
      <section className="trackScope" tabIndex={-1} aria-label="트랙 설정">
        <div className="artRow scopeTitle">
          <strong>
            {row + 1}번 트랙 · {instrumentNames[track.instrument]}
          </strong>
          <span>이 트랙의 모든 마디에 적용</span>
        </div>
        <div className="artRow musicMix" key={row}>
          <InstrumentPicker
            label="악기"
            value={track.instrument}
            locked={!!track.notes.length}
            onChange={(instrument) => {
              select(row, bar)
              update({ ...track, instrument })
            }}
          />
          <button
            type="button"
            title={guide[track.instrument]}
            onClick={() => play(audition(doc, track.instrument))}
          >
            <Play />
            음색 듣기
          </button>
          <NumberField
            label="음량 (%)"
            value={track.gainPercent ?? 100}
            rule={{
              min: 0,
              max: 100,
              step: 1,
              accepts: (n) => Number.isInteger(n) && n >= 0 && n <= 100,
              message: '0–100 사이 정수',
            }}
            save={(gainPercent) => update({ ...track, gainPercent })}
          />
          <button
            disabled={!track.notes.length || track.gainPercent === 0}
            onClick={() =>
              play(
                {
                  ...arrange(doc, [{ ...track, muted: false }]),
                  introOnce: undefined,
                  loopStartBeat: 0,
                  loopEndBeat: beatsIn(doc),
                },
                { track: row, label: row + 1 + '번 트랙 · 모든 마디 재생 중' },
              )
            }
          >
            이 트랙만 듣기
          </button>
          {!kit &&
            [-1, 1].map((delta) => (
              <button
                key={delta}
                disabled={
                  !track.notes.length ||
                  track.notes.some((n) => n.midiNote + delta < 0 || n.midiNote + delta > 127)
                }
                onClick={() =>
                  update({
                    ...track,
                    notes: track.notes.map((n) => ({ ...n, midiNote: n.midiNote + delta })),
                  })
                }
              >
                {delta > 0 ? '반음 올리기' : '반음 내리기'}
              </button>
            ))}
        </div>
        <p>{guide[track.instrument]}</p>
        <div className="artRow">
          <InstrumentPicker label="새 악기" value={adding} onChange={setAdding} />
          <button type="button" onClick={() => play(audition(doc, adding))}>
            <Play />새 악기 듣기
          </button>
          <button
            disabled={tracks.length >= maxTracks}
            onClick={() => append({ instrument: adding, notes: [], gainPercent: 55 })}
          >
            트랙 추가
          </button>
          <button disabled={tracks.length >= maxTracks} onClick={() => append({ ...track })}>
            트랙 복제
          </button>
          <button
            disabled={tracks.length === 1}
            onClick={() => {
              apply(
                arrange(
                  doc,
                  tracks.filter((_, i) => i !== row),
                ),
              )
              select(Math.min(row, tracks.length - 2), bar)
            }}
          >
            트랙 삭제
          </button>
          <small>최대 {maxTracks}트랙</small>
          <small className="instrumentTip">
            <strong>{instrumentNames[adding]}</strong> · {guide[adding]}{' '}
            {isKit(adding) ? '같은 리듬' : '같은 가락'}으로 비교할 수 있어요.
          </small>
        </div>
      </section>
      <BeatCheck
        doc={doc}
        score={score}
        bar={bar}
        jump={(n) => select(row, n)}
        listen={(clicks) => play(slice, { bar, clicks, label: bar + 1 + '마디 · 판정음과 합주' })}
      />
      <section className="barScope" tabIndex={-1} aria-label="마디 설정">
        <div className="artRow scopeTitle">
          <strong>{bar + 1}마디 · 합주</strong>
          <span>모든 트랙에 적용</span>
        </div>
        <div className="artRow">
          <button onClick={() => play(slice, { bar, label: bar + 1 + '마디 · 합주 재생 중' })}>
            이 마디 듣기
          </button>
          <button onClick={() => apply(slice)}>이 마디만 반복</button>
          <button
            onClick={() =>
              apply({ ...doc, introOnce: undefined, loopStartBeat: 0, loopEndBeat: beatsIn(doc) })
            }
          >
            전체 반복
          </button>
        </div>
        <div className="artRow">
          <button disabled={bars >= maxBars} onClick={() => changeBars('add')}>
            빈 마디 추가
          </button>
          <button disabled={bars >= maxBars} onClick={() => changeBars('duplicate')}>
            마디 복제
          </button>
          <button disabled={bars === 1} onClick={() => changeBars('remove')}>
            마디 삭제
          </button>
          <small>최대 {maxBars}마디</small>
        </div>
      </section>
    </div>
  )
}
